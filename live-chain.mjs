import { AbiCoder, Contract, JsonRpcProvider, FetchRequest, getAddress } from "./vendor/ethers.min.js";

const BSC_TESTNET_CHAIN_ID = 97n;
const GATE_ABI = [
  "function owner() view returns (address)",
  "function initialized() view returns (bool)",
  "function releaseCount() view returns (uint256)",
  "function releaseRecord(uint256) view returns (uint8 mask, bytes32 handle)",
  "function preview(uint8) view returns (bool safe, uint8 exposedMask, bool redundant)",
];
const KMS_ABI = [
  "function verifyDecryptionEIP712KMSSignatures(bytes32[] handlesList, bytes decryptedResult, bytes decryptionProof) returns (bool)",
];
const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const HASH_RE = /^0x[0-9a-fA-F]{64}$/;

function requireAddress(value, field) {
  if (typeof value !== "string" || !ADDRESS_RE.test(value)) throw new TypeError(`Invalid ${field}`);
  return getAddress(value);
}

function requireHash(value, field) {
  if (typeof value !== "string" || !HASH_RE.test(value)) throw new TypeError(`Invalid ${field}`);
  return value;
}

function sameHex(a, b) {
  return typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase();
}

/**
 * Read the current BSC testnet contract state and verify recorded evidence.
 * This module has no signer, wallet connection, transaction or key path.
 * `provider` and `kmsAddress` are injectable to make deterministic local tests possible.
 */
export async function verifyLiveChain({
  deployment,
  evidence,
  proof,
  candidateMask = 5,
  provider: suppliedProvider,
  kmsAddress = "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB",
}) {
  if (!deployment || !evidence || !proof) throw new TypeError("Deployment, evidence and proof are required");
  if (deployment.chainId !== 97 || evidence.chainId !== 97 || proof.chainId !== 97) {
    throw new Error("Recorded artifacts do not all target BSC testnet (chain 97)");
  }
  if (!Number.isInteger(candidateMask) || candidateMask < 1 || candidateMask > 15) {
    throw new TypeError("candidateMask must be an integer from 1 through 15");
  }
  const contractAddress = requireAddress(deployment.contractAddress, "deployment contract address");
  if (!sameHex(contractAddress, evidence.contractAddress) || !sameHex(contractAddress, proof.contractAddress)) {
    throw new Error("Deployment, run evidence and decryption proof refer to different contracts");
  }
  if (!Array.isArray(evidence.transactions) || !Array.isArray(evidence.publicDecryptions) || !Array.isArray(proof.handles)) {
    throw new TypeError("Malformed transaction or decryption evidence");
  }
  if (typeof proof.abiEncodedClearValues !== "string" || typeof proof.decryptionProof !== "string") {
    throw new TypeError("Malformed signed decryption proof");
  }

  const rpcRequest=new FetchRequest("https://bsc-testnet-dataseed.bnbchain.org");rpcRequest.timeout=12000;
  const provider = suppliedProvider ?? new JsonRpcProvider(
    rpcRequest,
    97,
    { staticNetwork: true, batchMaxCount: 1, cacheTimeout: 0 },
  );
  const rpcChainId=BigInt(await provider.send('eth_chainId',[]));
  if (rpcChainId !== BSC_TESTNET_CHAIN_ID) throw new Error(`RPC is on chain ${rpcChainId}, expected 97`);
  const network = {chainId:rpcChainId};

  const [code, blockNumber, owner, initialized, releaseCount] = await Promise.all([
    provider.getCode(contractAddress),
    provider.getBlockNumber(),
    new Contract(contractAddress, GATE_ABI, provider).owner(),
    new Contract(contractAddress, GATE_ABI, provider).initialized(),
    new Contract(contractAddress, GATE_ABI, provider).releaseCount(),
  ]);
  if (code === "0x") throw new Error("No contract bytecode at the recorded deployment address");
  if (!initialized) throw new Error("Live DisclosureGate is not initialized");

  const gate = new Contract(contractAddress, GATE_ABI, provider);
  const actualRecords = await Promise.all(Array.from({ length: Number(releaseCount) }, async (_, index) => {
    const [mask, handle] = await gate.releaseRecord(index);
    return { index, mask: Number(mask), handle };
  }));

  const recordedByMask = new Map(evidence.publicDecryptions.map((row) => [Number(row.mask), row]));
  const actualByMask = new Map(actualRecords.map((row) => [row.mask, row]));
  const releaseMatches = [...recordedByMask.entries()].map(([mask, recorded]) => {
    const actual = actualByMask.get(mask);
    return {
      mask,
      recordedHandle: recorded.handle,
      liveHandle: actual?.handle ?? null,
      matches: Boolean(actual && sameHex(recorded.handle, actual.handle)),
    };
  });
  const proofMatches = proof.handles.length === evidence.publicDecryptions.length && proof.handles.every((handle, i) =>
    sameHex(handle, evidence.publicDecryptions[i].handle));
  const clearValues = Array.from(AbiCoder.defaultAbiCoder().decode(
    Array.from({ length: proof.handles.length }, () => "uint128"), proof.abiEncodedClearValues,
  ), (value) => value.toString());
  const recordedValues = evidence.publicDecryptions.map((row) => String(row.value));
  const clearValuesMatch = clearValues.length === recordedValues.length && clearValues.every((value, i) => value === recordedValues[i]);

  let decryptionSignatureValid = false;
  let decryptionSignatureError = null;
  try {
    const kms = new Contract(requireAddress(kmsAddress, "KMS verifier address"), KMS_ABI, provider);
    decryptionSignatureValid = await kms.verifyDecryptionEIP712KMSSignatures.staticCall(
      proof.handles,
      proof.abiEncodedClearValues,
      proof.decryptionProof,
    );
  } catch (error) {
    decryptionSignatureError = String(error?.shortMessage ?? error?.message ?? error).slice(0, 240);
  }

  const receiptChecks = await Promise.all(evidence.transactions.map(async (transaction) => {
    const hash = requireHash(transaction.hash, "evidence transaction hash");
    const receipt = await provider.getTransactionReceipt(hash);
    return {
      label: transaction.label,
      hash,
      expectedSuccess: transaction.successful === true,
      liveStatus: receipt ? Number(receipt.status) : null,
      liveBlock: receipt?.blockNumber ?? null,
      matches: Boolean(receipt && Number(receipt.status) === (transaction.successful ? 1 : 0)),
    };
  }));

  const preview = await gate.preview(candidateMask);
  return {
    chainId: Number(network.chainId),
    blockNumber,
    contractAddress,
    deploymentCodePresent: true,
    owner: getAddress(owner),
    initialized,
    liveReleaseCount: Number(releaseCount),
    liveReleases: actualRecords,
    releaseMatches,
    allRecordedHandlesMatch: releaseMatches.every((row) => row.matches),
    proofMatchesRecordedHandles: proofMatches,
    clearValues,
    clearValuesMatchRecordedDecryptions: clearValuesMatch,
    kmsVerifier: getAddress(kmsAddress),
    decryptionSignatureValid,
    decryptionSignatureError,
    transactionReceipts: receiptChecks,
    allTransactionReceiptsMatch: receiptChecks.every((row) => row.matches),
    candidateMask,
    currentPreview: { safe: preview.safe, exposedMask: Number(preview.exposedMask), redundant: preview.redundant },
    readOnly: true,
  };
}
