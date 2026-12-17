# Research gate decision

**Decision: GO for the narrow testnet demonstration.** Do not describe the linear algebra as novel, generalize the guarantee, or characterize inspected projects' behavior as vulnerabilities.

## Why proceed

Public repo inspection found an actionable workflow gap in an emerging financial privacy pattern:

- Confidential Creator Payroll accumulates encrypted creator lifetime earnings and offers a function to make the current cumulative total public. Its source has no release-history gate for repeated publication. Separate run-total auditor disclosure is scoped by run.
- VeilBooks grants auditors encrypted gross and withheld payroll totals per epoch. Its public solvency attestation reveals a boolean rather than those amounts. The inspected tests check access boundaries within an epoch, not composition across epochs.
- CMTAT Confidential documents the already-known sequential-publication differencing issue for total supply, so this is not a new general privacy problem or new math.

This supports a focused pre-release rehearsal: model public and recipient-scoped exact additive cohort totals, then show an exact witness if known releases span an individual slot. The demo uses its own synthetic A–D values and makes no allegation about anyone's intent or consent.

## Demonstrated evidence

- The core is an exact rational JavaScript preview with no plaintext amounts. Core tests pass five groups and compare all 32,768 prior subsets of 15 masks against all 15 proposed masks (491,520 combinations) using an independent rank oracle.
- The EVM suite passes 65 vectors, including two invalid-mask rejections.
- A BSC testnet contract is deployed at `0x905de015D8D91aa1fa7a8bCB65ef006f99c7B6e8` on chain 97. The recorded script initialized four encrypted synthetic slots, released and publicly decrypted AB=110, BC=100, CD=120 through the Zama relayer, and observed the expected AC rejection after AB and BC. See `demo-evidence.json`.
- This is a scripted, faucet-funded testnet proof of the current demo path. The local browser frontend is a read-only rehearsal interface, not a wallet-connected app, and has not been submitted or published.

## Limits and remaining work

The model assumes four fixed slots and exact additive sums with complete history and accurate recipient scopes. It detects exact linear isolation under those assumptions. It does not account for unrecorded releases, outside facts, changed membership, noise, nonlinear outputs, timing, recipient collusion outside configured scopes, or all possible inference attacks. This is not a privacy guarantee or a production-ready enforcement layer.

The FHE stack uses `@fhevm/solidity` 0.13.4 and deprecated `@zama-fhe/relayer-sdk` 0.4.5 on BSC testnet. Upgrade and compatibility work, broader threat modeling, and independent contract review are required before any production use. The deployed testnet run is not a mainnet deployment. No project submission or external publication has been made.

## Budget and downside

- Upfront budget: $0. User funds committed: $0. Real funds spent: $0. Faucet: 0.1 tBNB; recorded testnet transaction fees: 0.0002718791 tBNB, including the expected failed AC transaction.
- Measured net earnings: $0. Estimated earnings per 30 days: uncertain; planning allowance $0. No prize probability is inferred.
- Risk of losing user funds: $0 for the recorded faucet-funded testnet scope. The testnet deployment and code are not production assurances.
- Main downside: unpaid time and non-selection.

This remains a research/demo priority and does not qualify for an earnings ranking.
