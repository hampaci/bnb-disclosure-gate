# Disclosure Gate: bounded novelty and economics review

## Decision

Proceed only with a narrow, consent driven demo: preview additive payment cohort totals against prior releases and show an exact algebraic witness when the proposed release lets a modeled recipient isolate a slot. The core is an offline JavaScript model over four synthetic slots. It does not read or decrypt payment amounts.

This is not novel linear algebra or a general disclosure control system. Its possible contribution is a focused financial release workflow that distinguishes public history from recipient scoped releases, and checks whether a proposed public release completes knowledge already held by any known recipient.

## Synthetic counterexample

With slots A–D and a minimum cohort size of two, releases for `{A,B}` (mask 3) and `{B,C}` (mask 6) each pass a simple cohort gate. Releasing `{A,C}` (mask 5) next exposes A, B and C exactly:

```text
A = (sum[AB] - sum[BC] + sum[AC]) / 2
B = (sum[AB] + sum[BC] - sum[AC]) / 2
C = (-sum[AB] + sum[BC] + sum[AC]) / 2
```

The preview returns exact rational coefficients for these witnesses. It blocks only modeled exact slot isolation, not every possible privacy risk.

## Comparison evidence

- [Confidential Creator Payroll v2 source](https://github.com/atahucu-ctrl/confidential-creator-payroll/blob/master/contracts/ConfidentialCreatorPayrollV2.sol): `payBatchSettled` stores encrypted run totals; `discloseRunTotal` grants an auditor access per run. `_lifetimeEarned` accumulates per payment, and `makeLifetimeEarnedPublic()` makes the current cumulative total publicly decryptable. The inspected function has no release counter or history check. Its [unit tests](https://github.com/atahucu-ctrl/confidential-creator-payroll/blob/master/test.mjs) cover proof bundles and rate cards, not composition of disclosures.
- [VeilBooks contract](https://github.com/mevlanayalcin/veilbooks/blob/main/src/VeilBooks.sol): `grantBatchAuditorAccess` grants gross and withheld totals for a selected epoch. `requestPublicSolvencyAttestation` makes only the solvency boolean public. Its [tests](https://github.com/mevlanayalcin/veilbooks/blob/main/test/VeilBooks.t.sol) check auditor access boundaries and amount non-disclosure for public solvency, not composition across epochs.
- [CMTAT Confidential](https://github.com/CMTA/CMTAT-Confidential) documents audit finding OZ-L-01: publishing aggregate supply repeatedly can reveal a single intervening mint or burn. It describes an operation-count gate and explains why it was not adopted. That is established prior art and an operational warning, not a discovery by this project.
- [Kanon related work](https://kanonlang.org/docs/related-work/) and differential privacy composition literature establish that release-history accounting is a general prior art area. The demo must make no claim of global novelty.

The repository inspections were read-only and bounded to the linked source files and tests. They do not establish that any user’s disclosures were unintended or unconsented, and this work makes no vulnerability allegation.

## Model and limitations

- Masks 1–15 represent nonempty subsets of four fixed slots A, B, C and D.
- Every release is assumed to be an exact sum over the same fixed population.
- History scopes are labels for recipient knowledge: a recipient sees public releases plus releases tagged to that same scope. A public proposal is checked against every known scoped recipient’s history.
- Exact row-span membership is a sufficient witness for linear reconstruction of one slot. The preview does not model unrecorded releases, collusion not represented by a scope, outside facts, changed membership, noisy totals, nonlinear aggregates, rounding or timing metadata.
- Adding more slots or real recipients requires defining how identities, cohorts and recipient scopes are authenticated and kept current. The four-slot model is a teaching fixture, not a production policy engine.
- An on-chain implementation that enforces a release policy would need separate design, security review and a functioning testnet deployment. This core is not an FHE contract and does not qualify as a Zama track integration by itself.

## Economics and risk

- Budget: $0 upfront; no funds or tokens are committed or exposed.
- Measured net earnings: $0.
- Estimated earnings per 30 days: uncertain; use $0 as the planning allowance. Prize selection is not forecast.
- Risk of losing funds: $0 for the offline synthetic demo.
- Main downside: unpaid development time and non-selection.

This is a research/demo priority, not an earnings leaderboard entry.
