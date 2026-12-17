import { preview, meetsMinimumCohort } from "./core.js";

const values = [40, 70, 30, 90];
const members = ["A", "B", "C", "D"];
const minimum = 2;
let history = [];
let selectedMask = 0;
let latest = null;
let importedMode = false;
let reviewedRequest = null;

const byId = (id) => document.getElementById(id);
const cohortGrid = byId("cohort-grid");
const historyList = byId("history-list");

function memberNames(mask) {
  return members.filter((_, i) => mask & (1 << i)).join(" · ");
}

function total(mask) {
  return values.reduce((sum, value, i) => sum + ((mask & (1 << i)) ? value : 0), 0);
}

function paintCohorts() {
  cohortGrid.replaceChildren();
  members.forEach((name, i) => {
    const button = document.createElement("button");
    const mask = 1 << i;
    button.type = "button";
    button.className = "cohort-card";
    button.setAttribute("aria-pressed", String(Boolean(selectedMask & mask)));
    const label = document.createElement("span");
    label.className = "name";
    label.textContent = `Person ${name}`;
    const amount = document.createElement("span");
    amount.className = "value";
    amount.textContent = importedMode ? "public slot" : `demo ${values[i]}`;
    button.append(label, amount);
    button.addEventListener("click", () => {
      selectedMask ^= mask;
      if (importedMode && reviewedRequest) reviewedRequest.mask = selectedMask;
      paintCohorts();
      paintPreview();
    });
    cohortGrid.append(button);
  });
  const count = members.filter((_, i) => selectedMask & (1 << i)).length;
  byId("selection-count").textContent = `${count} selected`;
  byId("add-button").disabled = count < minimum;
}

function paintHistory() {
  historyList.replaceChildren();
  history.forEach((release, index) => {
    const row = document.createElement("li");
    const number = document.createElement("span");
    number.className = "release-index";
    number.textContent = String(index + 1).padStart(2, "0");
    const group = document.createElement("span");
    group.className = "release-mask";
    group.textContent = memberNames(release.mask);
    const sum = document.createElement("span");
    sum.className = "release-total";
    sum.textContent = importedMode ? "public release" : `sum ${total(release.mask)}`;
    row.append(number, group, sum);
    historyList.append(row);
  });
  byId("history-count").textContent = `${history.length} release${history.length === 1 ? "" : "s"}`;
  byId("empty-history").hidden = history.length > 0;
  document.querySelector(".history-title span:first-child").textContent = importedMode ? "Imported public history" : "Published history";
}

function paintPreview() {
  const valid = selectedMask !== 0;
  byId("publish-button").disabled = true;
  byId("publish-button").hidden = importedMode;
  byId("add-button").hidden = importedMode;
  byId("export-button").disabled = !latest || !reviewedRequest;
  byId("witness-box").hidden = true;
  byId("safe-alternative").hidden = true;
  if (!valid) {
    latest = null;
    byId("export-button").disabled = true;
    byId("publish-label").textContent = "Record in rehearsal";
    byId("result-title").textContent = "Pick a cohort to begin";
    byId("result-summary").textContent = "The checker tests whether your public sums, taken together, can isolate any individual contribution.";
    byId("naive-result").textContent = "—";
    byId("history-result").textContent = "Waiting";
    byId("history-result").className = "";
    return;
  }
  const cohortCount = members.filter((_, i) => selectedMask & (1 << i)).length;
  const naivePass = meetsMinimumCohort(selectedMask, minimum);
  latest = preview({ history, mask: selectedMask, scope: "public" });
  byId("export-button").disabled = !reviewedRequest;
  byId("naive-result").textContent = naivePass ? `Pass · ${cohortCount} people` : `Block · need ${minimum}`;
  byId("history-result").textContent = latest.allowed ? "Pass · no isolation found" : `Block · ${latest.exposed.length} isolated`;
  byId("history-result").className = latest.allowed ? "good" : "bad";
  byId("result-title").textContent = latest.allowed ? "No isolation in this model" : "This sum reveals an individual";
  byId("result-summary").textContent = latest.redundant
    ? "This public sum is already implied by the recorded release history. The gate rejects a redundant release so it does not spend gas for an already-known total."
    : latest.allowed
      ? "No exact single-person equation was found in the recorded releases under this model."
      : "The release history contains an exact equation for at least one member, regardless of the cohort-size rule.";
  if (!latest.allowed) {
    const witness = latest.exposed[0];
    const terms = witness.terms.map((term) => {
      const release = term.proposed ? { mask: selectedMask } : history[Number(term.releaseIndex)];
      const cohort = release ? memberNames(release.mask) : "unknown cohort";
      return importedMode ? `${term.coefficient} × public sum(${cohort})` : `${term.coefficient} × sum(${cohort}) [${total(release.mask)}]`;
    });
    byId("witness-text").textContent = importedMode
      ? `${terms.join(" + ")} = Person ${witness.slot}`
      : `${terms.join(" + ")} = Person ${witness.slot} (${values[witness.slotIndex]})`;
    byId("witness-box").hidden = false;
    const alternative=preview({history,mask:12,scope:'public'});
    byId("safe-alternative").hidden = !alternative.allowed||alternative.redundant;
  }
  byId("publish-button").disabled = importedMode || !latest.allowed || !naivePass || latest.redundant;
  byId("publish-label").textContent = latest.redundant ? "Already implied by history" : "Record in rehearsal";
  byId("export-button").disabled = !reviewedRequest;
}

function addRelease() {
  if (!latest || !latest.allowed || latest.redundant || importedMode || !meetsMinimumCohort(selectedMask, minimum)) return;
  history = [...history, { mask: selectedMask, scope: "public" }];
  selectedMask = 0;
  paintHistory();
  paintCohorts();
  paintPreview();
}

function loadTriangle() {
  importedMode = false;
  reviewedRequest = null;
  byId("mode-title").textContent = "Illustrative teaching values";
  history = [{ mask: 3, scope: "public" }, { mask: 6, scope: "public" }];
  selectedMask = 5;
  byId("data-note").textContent = "Synthetic example: A=40, B=70, C=30, D=90. AB=110 and BC=100; proposing AC=70 isolates B. These are plaintext teaching values, not FHE ciphertexts.";
  paintHistory();
  paintCohorts();
  paintPreview();
}

function reset() {
  importedMode = false;
  reviewedRequest = null;
  byId("mode-title").textContent = "Illustrative teaching values";
  history = [];
  selectedMask = 0;
  byId("data-note").textContent = "A 4-person example demonstrates differencing. Values are synthetic and are not FHE ciphertexts.";
  paintHistory();
  paintCohorts();
  paintPreview();
}

function reviewImportedHistory() {
  const raw = byId("history-json").value;
  try {
    const request = JSON.parse(raw);
    if (!request || typeof request !== "object" || Array.isArray(request) ||
        Object.keys(request).some((key) => !["history", "mask", "scope"].includes(key)) ||
        !Array.isArray(request.history) || !Number.isInteger(request.mask) || request.mask < 1 || request.mask > 15 ||
        request.scope !== "public" || request.history.some((entry) => !entry || typeof entry !== "object" || Array.isArray(entry) ||
          Object.keys(entry).some((key) => !["mask", "scope"].includes(key)) || !Number.isInteger(entry.mask) || entry.mask < 1 || entry.mask > 15 || entry.scope !== "public")) {
      throw new Error("Use only history entries and a proposal with mask 1–15 and scope public.");
    }
    history = request.history.map(({ mask, scope }) => ({ mask, scope }));
    selectedMask = request.mask;
    importedMode = true;
    reviewedRequest = { history: history.map(({ mask, scope }) => ({ mask, scope })), mask: selectedMask, scope: "public" };
    byId("mode-title").textContent = "Imported public release history";
    byId("data-note").textContent = "No amounts imported. The checker uses only public cohort masks and exact linear relationships among releases.";
    byId("import-message").textContent = "Review ready · public masks only";
    byId("import-message").className = "good";
    paintHistory();
    paintCohorts();
    paintPreview();
  } catch (error) {
    importedMode = true;
    history = [];
    selectedMask = 0;
    latest = null;
    reviewedRequest = null;
    byId("mode-title").textContent = "Imported public release history";
    byId("import-message").textContent = error instanceof SyntaxError ? "Invalid JSON · check the pasted data" : error.message;
    byId("import-message").className = "bad";
    paintHistory();
    paintCohorts();
    paintPreview();
  }
}

function exportReview() {
  if (!latest || !reviewedRequest) return;
  const report = {
    format: "disclosure-gate-review-v1",
    mode: "public-mask-only",
    request: reviewedRequest,
    analysis: {
      allowed: latest.allowed,
      redundant: latest.redundant,
      exposed: latest.exposed.map(({ slot, coefficients, terms, equation }) => ({ slot, coefficients, terms, equation })),
      assumptions: latest.assumptions,
    },
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = "disclosure-gate-review.json";
  link.click();
  URL.revokeObjectURL(href);
}

async function loadChainEvidence() {
  const [deployment, evidence] = await Promise.all([
    fetch("./deployment.json", { cache: "no-store" }).then((response) => response.ok ? response.json() : null).catch(() => null),
    fetch("./demo-evidence.json", { cache: "no-store" }).then((response) => response.ok ? response.json() : null).catch(() => null),
  ]);
  if (!deployment || !evidence || deployment.chainId !== 97 || evidence.chainId !== 97) return;
  const validAddress = (address) => typeof address === "string" && /^0x[0-9a-fA-F]{40}$/.test(address);
  const validHash = (hash) => typeof hash === "string" && /^0x[0-9a-fA-F]{64}$/.test(hash);
  if (!validAddress(deployment.contractAddress) || !validAddress(deployment.deployer) ||
      !validHash(deployment.deployTransactionHash) || !validAddress(evidence.contractAddress) ||
      deployment.contractAddress.toLowerCase() !== evidence.contractAddress.toLowerCase() ||
      !Array.isArray(evidence.transactions) || !Array.isArray(evidence.publicDecryptions)) return;
  const recordedTx = evidence.transactions.find((tx) => tx && tx.successful === true && validHash(tx.hash));
  if (!recordedTx) return;
  byId("network-label").textContent = "Local rehearsal · BSC testnet run recorded";
  byId("chain-title").textContent = "Recorded BSC testnet run";
  byId("chain-description").textContent = `Deployment ${deployment.contractAddress} on chain 97. ${recordedTx.label || "Successful recorded transaction"}; receipt and contract state have not been independently checked here.`;
  const link = byId("chain-tx-link");
  link.href = `https://testnet.bscscan.com/tx/${recordedTx.hash}`;
  link.hidden = false;
}

byId("add-button").addEventListener("click", addRelease);
byId("publish-button").addEventListener("click", addRelease);
byId("reset-button").addEventListener("click", reset);
byId("demo-button").addEventListener("click", loadTriangle);
byId("import-button").addEventListener("click", reviewImportedHistory);
byId("history-json").addEventListener("input",()=>{reviewedRequest=null;latest=null;byId("export-button").disabled=true;byId("import-message").textContent='Input changed · review again before exporting';});
byId("export-button").addEventListener("click", exportReview);
byId("safe-alternative").addEventListener("click", () => {
  selectedMask = 12;
  if (importedMode && reviewedRequest) reviewedRequest.mask = selectedMask;
  paintCohorts();
  paintPreview();
});
paintHistory();
paintCohorts();
paintPreview();
loadChainEvidence();
byId('live-verify-button').addEventListener('click',async()=>{
  const button=byId('live-verify-button'),status=byId('live-status'),result=byId('live-result');button.disabled=true;result.hidden=true;status.textContent='Checking current BSC contract state, receipts and KMS proof…';
  try{
    const [{verifyLiveChain},deployment,evidence,proof]=await Promise.all([import('./live-chain.mjs'),...['deployment.json','demo-evidence.json','decryption-proof.json'].map(async name=>{const r=await fetch('./'+name,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Missing '+name);return r.json();})]);
    const checked=await verifyLiveChain({deployment,evidence,proof,candidateMask:5});
    const passed=checked.deploymentCodePresent&&checked.initialized&&checked.allRecordedHandlesMatch&&checked.proofMatchesRecordedHandles&&checked.clearValuesMatchRecordedDecryptions&&checked.decryptionSignatureValid&&checked.allTransactionReceiptsMatch;
    if(!passed)throw Error('One or more live evidence checks failed. Do not rely on the saved totals.');
    status.textContent=`Live verification passed · chain 97 · block ${checked.blockNumber} · signed totals ${checked.clearValues.join(', ')}.`;
    const exposed=members.filter((_,i)=>checked.currentPreview.exposedMask&(1<<i)).join(', ');
    result.textContent=`Contract: ${checked.contractAddress}\nLive history: ${checked.liveReleases.map(r=>memberNames(r.mask)).join(' / ')}\nReceipts matched: ${checked.transactionReceipts.length}, including the expected rejected release.\nAggregate ciphertext handles matched: ${checked.releaseMatches.length}.\nKMS signature proof: valid.\nCurrent proposed AC release: ${checked.currentPreview.safe?'no linear isolation found':'blocked; isolates '+exposed}.\nThe current on-chain history also includes CD, so AC would now isolate all four slots. The teaching triangle starts with only AB and BC.\nRead-only checks; no transaction sent.`;
    result.hidden=false;
  }catch(e){status.textContent='Live verification unavailable: '+(e.shortMessage??e.message??'RPC error');}finally{button.disabled=false;}
});
