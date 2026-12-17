# BNB Disclosure Gate

[Judge guide: criteria, disclosure map and production milestones](EVALUATION.md) · [Reproducible checks](https://github.com/hampaci/bnb-disclosure-gate/actions/workflows/checks.yml)

[Live app](https://hampaci.github.io/bnb-disclosure-gate/) · [Guided demo](https://hampaci.github.io/bnb-disclosure-gate/demo.html) · [Captioned three-minute pitch](https://hampaci.github.io/bnb-disclosure-gate/demo-pitch.mp4) · [Public source](https://github.com/hampaci/bnb-disclosure-gate)

Disclosure Gate previews whether a proposed confidential payment cohort total, combined with releases already visible to the same audience, would mathematically isolate any of four fixed payment slots. The preview uses exact rational linear algebra and does not need plaintext amounts.

This is a research prototype and testnet demo. It is not a general privacy guarantee, a production policy engine, or a claim that any existing project has a vulnerability.

## How the check works

The synthetic ledger has four slots, A–D. A 4-bit mask from 1 through 15 selects a nonempty cohort: bit 0 is A, bit 1 is B, bit 2 is C, and bit 3 is D. A release is modeled as the exact sum of its selected slots.

The browser preview compares the proposed row with the linear span of prior rows in the relevant disclosure scope. If any unit vector is in that span, the report includes exact rational coefficients that reconstruct the corresponding slot. Negative coefficients and fractions are valid parts of the witness. The same row-span check marks a proposed aggregate redundant when prior releases already determine it.

The public-cohort minimum-size check is shown as a baseline only. For example, `{A,B}` and `{B,C}` each contain two members. Adding `{A,C}` still meets a minimum size of two, but the three totals reveal A, B and C exactly. The history-aware check catches this combination.

### Disclosure scopes

History entries have a `scope`: `public` or a recipient-group label. Every scope sees public releases. A private proposal is evaluated against that group's prior releases; a public proposal is checked against every known group's private history as well, since publication extends the proposed data to those recipients. A scope name represents one audience boundary; it does not identify individuals or model collusion between labels.

The prototype has four fixed slots and exact linear sums. It does not model changing cohort membership, noisy or rounded values, nonlinear calculations, timing, outside facts, unrecorded disclosures, collusion not represented by a scope, or what a recipient already knows. It flags exact algebraic isolation under its assumptions and makes no broader confidentiality promise.

## Current implementation

- `core.js`: no-dependency JavaScript preview with exact `BigInt` rational arithmetic and recipient scopes.
- `contracts/DisclosureGate.sol` and `contracts/GateMath.sol`: Solidity release registry and on-chain span checks using four encrypted values.
- `app.js`, `index.html`, `style.css`, `serve.mjs`: local demo at `http://localhost:4184`.
- `deployment.json`: deployment record for the BNB Smart Chain testnet (chain ID 97).
- `chain-probe.json`: read-only record of the chain configuration probe.
- `demo-evidence.json`: recorded testnet transactions and currently available FHE decryption evidence.

The frontend is a read-only local rehearsal interface: it has no wallet connection and cannot guarantee that an on-chain release matches the preview or that the audience history is complete. A release policy that relies on this check must keep history and scope assignments complete and consistent. The contract interaction is performed by a separate scripted testnet rehearsal, not by the frontend.

The app also has a wallet- and gas-free **Live chain verify** workflow for the recorded BSC testnet deployment. It imports `live-chain.mjs` and makes read-only RPC calls to chain 97 to check chain ID, deployed code, owner, initialization state, current release masks and handles, and all six transaction receipts. It then verifies the saved Zama decryption proof against the live KMS verifier via `eth_call`, including that signed clear values match the recorded handles and decryptions. The browser does not encrypt fresh inputs, request signatures, submit transactions, or change chain state. It verifies evidence for this fixed deployment; it is not a wallet client or an enforcement connection to the UI preview. A live check can fail when RPC/KMS endpoints are unavailable or the deployment changes.

The checked current history is AB (mask 3), BC (6), and CD (12). With that full history, proposing AC (5) now isolates all four slots in the exact-sum model; the three-pair AB/BC/AC teaching example isolates A, B and C. `live-verification.json` also records negative-control rejection of tampered cleartext and a wrong network.

## Run locally

Requires Node.js. Install the package dependencies before running the build and EVM checks; no dependency is required by the core preview itself.

```sh
npm install
node compile.mjs
node --test core.test.js
node evm-test.mjs
node probe-chain.mjs
npm start
```

The test evidence records 65 EVM comparison vectors plus two invalid-mask rejections, and five core test groups. The core suite compares all 32,768 possible prior subsets of the 15 nonempty masks against each of 15 proposed masks (491,520 combinations) with an independent row-rank check, then verifies exact witnesses. DOM interaction tests cover the triangle, alternative, real-history imports, exports, stale-input invalidation, malformed input, rejected plaintext fields, redundant totals and reset. Desktop browser interaction checks and a 390px mobile overflow check passed, including the live verifier. The pitch is a silent, captioned 2:59.6 walkthrough of the actual app. These are synthetic inputs only; no external contracts or user payment amounts are tested.

For real-history review, paste only `{"history":[{"mask":3,"scope":"public"},{"mask":6,"scope":"public"}],"mask":5,"scope":"public"}` into the app. It accepts no amounts or keys and exports the masks, witnesses and assumptions. The browser currently supports public scope only; recipient-group analysis is available through the core JavaScript API described above. All slots must refer to the same fixed payments throughout the supplied history.

## BSC testnet status

The repository records a BSC testnet deployment at `0x905de015D8D91aa1fa7a8bCB65ef006f99c7B6e8` (chain ID 97) and a chain probe. The probe found code at the configured ACL, KMS and input-verifier addresses, and initialized the custom chain-97 FHE configuration with the `@zama-fhe/relayer-sdk` 0.4.5 compatibility adapter. That SDK version is deprecated; the fact that initialization works does not make it a supported or production-ready dependency.

The recorded demo transaction sequence uses only the project's own synthetic encrypted values, funded with faucet testnet BNB. It initializes encrypted values A–D, successfully publishes and decrypts three synthetic cohort totals (AB = 110, BC = 100, CD = 120) using the Zama relayer, and records the expected on-chain rejection of AC after AB and BC. The evidence includes six transactions, including that expected failed transaction; total fees were 0.0002718791 tBNB. The project received 0.1 faucet tBNB and spent $0 in real funds. No mainnet funds or real payment transfers were used. This confirms the scripted BSC testnet encryption, release and public-decryption path for these synthetic fixtures; it does not establish a production guarantee.

The exact compiler and dependency versions are declared in `package.json` and the lockfile. Solidity compilation uses solc 0.8.30 and `@fhevm/solidity` 0.13.4. The FHE configuration and deployed addresses are testnet-specific. Verify current chain and SDK compatibility before relying on them.

The follow-up read-only checks confirm all four individual input handles have public-decryption permission disabled and all three released aggregate handles have it enabled. Static calls reject unauthorized release (`OnlyOwner`), repeat initialization (`AlreadyInitialized`) and redundant publication (`RedundantDisclosure`), with no additional charged fees.

Use `npm run demo` to resume the recorded deployment and verify its results, or reproduce from a new checkout with `node prepare-testnet.mjs`, request free faucet tBNB for that generated test-only address, then run `npm run demo`. Never purchase real BNB for this demo. The main online BNB faucet currently requires an existing mainnet balance; official support may provide test tokens, as it did for this run. The script reuses `.local/testnet-wallet.json` for its own deployment and retains recorded transaction fees across resumes. A shared recorded deployment cannot be controlled without its original ephemeral test key; use a fresh checkout for a new owner-controlled run.

The contract currently enforces public releases for one immutable four-slot dataset. It cannot stop the data owner from disclosing the same information elsewhere or through another contract. Numeric bounds, zero totals, nonlinear relationships and external facts may reveal individual amounts even when no unit-vector witness exists. An allowed result means only that this exact linear-isolation check passed.

Do not publish `.local/`, private keys, environment files, or other local credentials. The repository `.gitignore` excludes `.local/`; retain that exclusion. Never put keys or private data in demo evidence.

## Research and economics

The app premise comes from a bounded comparison of public project code: [Confidential Creator Payroll](https://github.com/atahucu-ctrl/confidential-creator-payroll) has per-run auditor totals and an explicitly public lifetime total; [VeilBooks](https://github.com/mevlanayalcin/veilbooks) grants auditors totals per epoch while its public solvency attestation reveals only a boolean. Neither inspected contract/test surface documents a history-aware composition check. These findings do not establish that any disclosure is unintended or nonconsensual. See [NOVELTY-REVIEW.md](NOVELTY-REVIEW.md) and [DECISION.md](DECISION.md).

Budget is $0 upfront, with no user funds committed or exposed. Measured net earnings are $0; estimated earnings per 30 days are uncertain, with a $0 planning allowance. Risk of losing funds is $0 for the synthetic, faucet-only scope. Main downside is unpaid development time and non-selection. This is a research/demo priority, not an earnings ranking.

## License

Disclosure Gate project code is provided under the BSD 3-Clause Clear License in [`LICENSE`](LICENSE). Third-party dependencies and official Zama/BNB testnet components retain their own licenses and terms; this project license does not relicense them.
