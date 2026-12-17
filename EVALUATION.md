# Disclosure Gate: judge guide

[App](https://hampaci.github.io/bnb-disclosure-gate/) · [2:59 captioned video](https://hampaci.github.io/bnb-disclosure-gate/demo-pitch.mp4) · [Walkthrough](https://hampaci.github.io/bnb-disclosure-gate/demo.html) · [X introduction](https://x.com/2zzz2zzz2/status/2133407961389109620)

## Fit to the official Zama criteria

Source: [BNB Privacy Hackathon, Zama brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), checked December 17, 2026. No numerical weights are published for this track.

| Criterion | What a judge can verify | Remaining limit |
|---|---|---|
| Use case | An operator checks a proposed payout report against earlier reports before publishing it. AB + BC + AC passes a size-two rule but reconstructs three individual slots. | Target users are payroll/creator-payout/treasury developers; no interviews or adoption measured. |
| Confidentiality design | Four FHE inputs; encrypted sums; public-decryption permission only for approved aggregate handles. See the disclosure map below. | Exact linear isolation only; not protection against all inference. |
| Functionality | Actual six-transaction BSC testnet run, three real Zama decryptions and an unsafe-release rejection. The browser independently verifies receipts and signed public proof. | Fresh encryption and transactions use the CLI, not a browser wallet flow. |
| User experience | Amount-free mask history import, exact equations, alternative cohort and report export. Live verification needs no wallet or gas. | Four fixed slots and public-only browser/contract; core recipient labels are not a complete access-control system. |
| Mainnet readiness | Locked dependencies, compiler/source, independent rank oracle, EVM differential checks, DOM tests and reproducible commands. | Deprecated SDK adapter and testnet configuration; not ready for production funds. |

## A three-minute review path

1. In the app, load the demonstration: AB and BC history, proposed AC. Inspect the half-sum witness and compare with the size-only baseline.
2. Try CD instead; it passes the modeled linear-isolation check. This does not imply general safety against outside facts or numeric bounds.
3. Use **Live chain verify**. Confirm chain 97, three recorded releases, six receipt statuses and KMS-signed clear values 110/100/120. Current AB/BC/CD history makes a new AC expose all four slots; the earlier teaching triangle exposes three.
4. Open [the contract](https://testnet.bscscan.com/address/0x905de015D8D91aa1fa7a8bCB65ef006f99c7B6e8), [recorded evidence](demo-evidence.json), [proof](decryption-proof.json) and [negative-control record](live-verification.json).

## Disclosure and trust map

| Data or role | Visibility / authority |
|---|---|
| Four synthetic input amounts | Encrypted on-chain; input handles have public-decryption ACL false. The fixture owner knows the chosen plaintexts, which are deliberately documented as synthetic test values. |
| Approved aggregate ciphertexts | Computed with FHE; approved handles become publicly decryptable. Anyone can read the released clear aggregate values. |
| Cohort masks, release timing, owner address, history and transaction metadata | Public. FHE does not hide these metadata. |
| Operator | Initializes once and requests releases. The contract checks public history before authorizing an aggregate. It cannot stop the owner disclosing plaintext elsewhere. |
| Zama protocol | Supplies encryption-input verification and decryption/KMS infrastructure. The browser verifies the saved signed public proof against the configured live verifier. |
| Browser | Rehearses masks and verifies evidence read-only. It does not own keys, encrypt new inputs or enforce release policy. |

The contract enforces one immutable four-slot dataset. An allowed result means only that no individual unit vector is in the recorded exact-sum row span. Outside knowledge, nonnegative bounds, zero totals, nonlinear inference, missing history or changed membership can defeat a broader confidentiality goal. See [novelty and prior art](NOVELTY-REVIEW.md).

## Reproducible checks and production milestones

Use Node 22 and `npm ci --ignore-scripts --no-audit --no-fund`. Run `npm test`, `npm run compile`, `npm run test:evm`, and `npm run test:ui`; `npm start` serves the app. Repository CI runs the same offline checks without keys, faucets or transactions. CI does not prove live relayer availability or production safety.

The following are planned acceptance gates, not shipped features:

1. Replace the deprecated relayer compatibility adapter with a supported SDK; reproduce fresh encrypted inputs, release rejection, permitted aggregate decryption and leaf ACL checks on a supported testnet.
2. Add an owner-connected browser flow with explicit chain checks and before/after receipts. Require the browser preview and transaction to refer to the same dataset and complete on-chain release history.
3. Define production dataset lifecycle, amount/overflow constraints, audience semantics and behavior under outside knowledge. Keep the four-slot limit until a bounded-cost generalization has independent tests.
4. Obtain independent contract/privacy review and operational recovery procedures before any real-funds pilot. No mainnet deployment, asset purchases or paid audit were performed for this entry.

## Budget

$0 upfront and real spending; $0 real funds committed/exposed. Recorded faucet fees: 0.0002718791 tBNB including the failed control. Measured net earnings $0; estimated earnings per 30 days uncertain, $0 planning allowance. Main downside: unpaid time and non-selection. This is a judging evidence map, not an earnings ranking or score prediction.
