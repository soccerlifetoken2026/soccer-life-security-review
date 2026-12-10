# Soccer Life (SLF) — Smart Contract Security Review

**Transparency is our identity.**

This public repository is the evidence and source-publication workspace for the Soccer Life (SLF) smart-contract security review.

## Repository status

This repository has been created as a public repository. The initial documentation records the automated analyses completed to date. The two Solidity source files are now published under `contracts/`. The uploaded source files were independently SHA-256 checked, and the published GitHub file contents were fetched back and compared with the uploaded text (accounting for the Files reader's removal of the final newline). Both published files match the uploaded sources.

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

These SHA-256 fingerprints were recomputed from the uploaded files and match the project-recorded values; the published GitHub contents were also checked against the uploaded text.

## Analyses recorded

- Hardhat test suite (historical run, 2026-12-02): 154 passing, 0 failing.
- Fresh reproducible Hardhat run (2026-12-10): 155 passing, 0 failing; 12 Solidity files compiled with solc 0.8.28.
- The fresh test package, reproduction logs, build configuration and SHA-256 manifest are available in [`reproducible-test-package/`](reproducible-test-package/).
- Echidna: 50,000 calls; six properties passed (evidence package dated 2026-12-09).
- Slither: 55 findings across 33 contracts and 102 detectors; findings are documented and triaged, not represented as all fixed.
- Mythril v0.24.8: analysis completed successfully with no issues reported for the analyzed presale contract under the recorded settings.
- SmartContract.us scanner: results and interpretation are documented separately; scanner warnings include items requiring contextual interpretation.

See the supporting documents:
- [Automated analysis summary](reports/AUTOMATED_ANALYSIS_SUMMARY.md)
- [Security review scope](docs/SECURITY_SCOPE.md)
- [Findings register](docs/FINDINGS_REGISTER.md)
- [Reproducibility notes](docs/REPRODUCIBILITY.md)
- [Audita free automated audit submission record](docs/AUDITA_SUBMISSION.md)

## Audita free automated review

The project is preparing to submit this public repository for Audita's free automated scan. The offer requires co-marketing (logo on Audita's site and one X post after report delivery). Audita states that the free report is automated with no human review, and that findings are not published without written permission. The report will be described only as an automated audit, not a manual audit or certification.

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
