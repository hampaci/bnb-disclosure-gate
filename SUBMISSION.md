# HackQuest entry: BNB Disclosure Gate

**Track:** Zama FHE / Confidential Onchain Finance, BNB Privacy Hackathon

**Pitch**  
Disclosure Gate reviews a proposed financial cohort total against earlier releases visible to the same audience. It detects when exact additive totals would let a recipient solve for an individual slot, then returns the algebraic witness. The project pairs a read-only browser rehearsal and live evidence verifier with a Solidity release registry tested on BNB Smart Chain testnet using Zama FHE.

**Target user**  
A payroll, creator-payout, or treasury operator who wants to publish useful aggregate reports while checking how they combine with known prior reports.

**Problem and novelty**  
A minimum cohort-size rule checks one report at a time. With four fixed slots, publishing AB and BC then AC passes a size-two rule for every report, yet the three totals determine A, B, and C. Disclosure Gate checks the history as a whole and identifies exact slot-reconstruction equations before a release. Its scoped history model includes public releases plus releases labeled for each known recipient group.

The contribution is this focused, history-aware pre-release workflow, a testnet FHE release-registry demonstration, and a browser flow that verifies that deployment's current history and signed decryption evidence through read-only RPC calls. The underlying linear algebra, differencing risk, FHE, and query auditing are established ideas. CMTAT Confidential documents sequential aggregate differencing; the inspected Confidential Creator Payroll and VeilBooks repositories provide useful comparisons: they expose distinct lifetime, per-run, per-epoch, or boolean disclosure paths, while their inspected surfaces do not document this proposed-release composition check. These bounded code observations do not imply a vulnerability, unintended disclosure, or lack of consent. See [NOVELTY-REVIEW.md](NOVELTY-REVIEW.md).

**Zama track fit and implementation**  
Zama FHE is essential to the on-chain demonstration: four encrypted synthetic values are initialized, encrypted cohort sums are formed, and only approved aggregates are publicly decrypted. The contract checks releases against earlier encrypted aggregates. The browser's live verification flow imports the recorded public proof and makes read-only RPC calls to confirm chain 97, deployment state, current release history, six transaction receipts, and the proof's KMS signature and cleartext values. It requires no wallet or gas and does not encrypt new inputs, request signatures, or send transactions. The separate preview accepts masks and scope labels rather than amounts or keys; neither browser flow enforces the contract policy.

**Recorded BSC testnet evidence**  
Contract: [`0x905de015D8D91aa1fa7a8bCB65ef006f99c7B6e8`](https://testnet.bscscan.com/address/0x905de015D8D91aa1fa7a8bCB65ef006f99c7B6e8), BSC chain 97. The recorded sequence contains six transactions: deployment, initialization, releases of AB, BC, a rejected AC release, and release of CD. Zama public decryption returned AB=110, BC=100, CD=120. The four leaf input handles have public-decryption ACL flags false; the three released aggregate handles have them true. The expected failed AC transaction is included in total fees of 0.0002718791 tBNB. These are own synthetic fixtures and faucet-funded testnet results, not real payments or mainnet evidence. [Transaction and decryption record](demo-evidence.json) · [Rejected AC transaction](https://testnet.bscscan.com/tx/0x537ed5d68448303a5453a6c6feb6edeecf315f652d0c547d08271462dd49ffb3).

The browser's live check independently matched the current three-release history and all six receipt statuses against RPC, and verified the signed decryption proof through the configured KMS verifier (`eth_call`). It returned 110/100/120 for the recorded handles; tampered cleartext and a wrong network were rejected. Current chain history is AB, BC, CD, so a new AC proposal would now isolate all four slots in the exact-sum model. The AB/BC/AC teaching example demonstrates isolation of A, B and C at the point before CD was released. See [live-verification.json](live-verification.json). This verifies saved public evidence, not fresh encryption or a new on-chain transaction.

**Run the project**  
With Node.js, run `npm install`, `node compile.mjs`, `node --test core.test.js`, `node evm-test.mjs`, then `npm start` and open `http://localhost:4184`. For the recorded testnet workflow, see README instructions for `npm run demo`; a fresh deployment requires free faucet tBNB. Never purchase real BNB for this demo. The online project source and hosted demo links below are planned and have not been verified or published.

- Planned source: https://github.com/hampaci/bnb-disclosure-gate/
- Planned hosted demo: https://hampaci.github.io/bnb-disclosure-gate/
- Planned walkthrough video: https://hampaci.github.io/bnb-disclosure-gate/demo-pitch.mp4

**AI assistance and license**  
AI assistance was used to research, draft, implement, and review project materials and code. Project code is licensed under the BSD 3-Clause Clear License; dependencies retain their own licenses and terms.

**Limitations**  
This prototype models four fixed slots, exact additive sums, complete recorded history, and configured audience scopes. It does not model changing membership, noisy or rounded values, nonlinear calculations, timing, outside facts, unrecorded disclosures, or unmodeled collusion. It is not a general privacy guarantee, a production policy engine, or a claim of customer adoption. The preview is rehearsal-only; live verification reads public chain state and validates saved proof but cannot enforce policy or initiate an FHE transaction. Fresh encryption and releases remain a scripted testnet CLI workflow. The relayer SDK version used is deprecated. Independent security review and compatibility work are needed before production use.

**Budget and downside**  
Budget: $0 real funds spent; $0 user funds committed or exposed. Measured net earnings: $0. Estimated earnings per 30 days: uncertain; $0 planning allowance. Risk of losing funds: $0 for the faucet-funded synthetic run. Main downside: unpaid time and non-selection. Recorded test fees (including failed AC): 0.0002718791 tBNB from faucet funds. Prize outcomes are not estimated.
