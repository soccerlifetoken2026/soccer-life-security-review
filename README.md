# Soccer Life (SLF) — Smart Contract Security Review

**Transparency is our identity.**

This public repository is the evidence and source-publication workspace for the Soccer Life (SLF) smart-contract security review.

## Repository status

This repository has been created as a public repository. The initial documentation records the automated analyses completed to date. The two Solidity source files are now published under `contracts/`. Their GitHub Git-blob SHA-1 values were checked against locally computed Git-blob hashes for the uploaded files, and their SHA-256 fingerprints match the project-recorded values below.

## Scope and limitations

- The analyses documented here are automated tools and local test evidence.
- Automated analysis is not a professional manual audit, certification, or guarantee that the contracts are free of vulnerabilities.
- Results apply only to the exact source versions and settings identified in the evidence documents.
- No mainnet deployment, presale launch, or production authorization is implied.
- Legal review and any required exchange or third-party review remain separate.

## Verified source fingerprints

| File | SHA-256 |
|---|---|
| `SoccerLife.sol` | `ae86de729845897325bd055953e448da9729493b2c1110a82e7245249f506184` |
| `SoccerLifePresale.sol` | `a768def573b7ed13dc93c353596eb9b176a228369dca41780ee8ecfe3ae75b33` |

These fingerprints are recorded from the project's prior local verification. They must be recomputed against the files uploaded to this repository.

## Analyses recorded

- Hardhat test suite: 154 passing, 0 failing (evidence log dated 2026-12-02).
- Echidna: 50,000 calls; six properties passed (evidence package dated 2026-12-09).
- Slither: 55 findings across 33 contracts and 102 detectors; findings are documented and triaged, not represented as all fixed.
- Mythril v0.24.8: analysis completed successfully with no issues reported for the analyzed presale contract under the recorded settings.
- SmartContract.us scanner: results and interpretation are documented separately; scanner warnings include items requiring contextual interpretation.

See [Automated analysis summary](reports/AUTOMATED_ANALYSIS_SUMMARY.md).

## Reproducibility and change control

Every published source release should include:
1. exact Solidity files and SHA-256 manifest;
2. compiler and dependency versions;
3. optimizer and EVM settings;
4. test and static-analysis commands;
5. raw reports or logs where redistribution is permitted;
6. a clear record of unresolved findings and limitations.

Any source change after an analysis invalidates the claim that the earlier analysis covers the changed source until the relevant checks are rerun.

## Contact

For project information, use the official website: https://soccerlife.eu
