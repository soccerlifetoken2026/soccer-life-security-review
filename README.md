# Soccer Life (SLF) — Smart Contract Security Review

**Transparency is our identity.**

This public repository is the source-publication and evidence workspace for the Soccer Life (SLF) smart-contract security review.

## Repository status

The two in-scope Solidity source files are published under `contracts/`. Their SHA-256 fingerprints were recomputed from the uploaded source files and the public GitHub contents were fetched back and compared with those files.

A reproducible Hardhat test package is present under `reproducible-test-package/`. The local package was freshly installed, compiled and tested on 13 December 2026: 12 Solidity files compiled and 155 tests passed, with 0 failures. The locally verified package manifest contains 76 entries and excludes `node_modules/`.

**Publication synchronization note:** the current GitHub copy of `reproducible-test-package/MANIFEST.sha256` still contains 45 entries. The two clean-run logs dated 13 December 2026 are present in the local package but have not yet been published to this repository. Therefore, the 76-entry manifest and the new logs must not yet be treated as contents of the current public GitHub package. The package publication is being synchronized separately.

## Scope and limitations

- The evidence includes local automated tests and outputs from automated analysis tools.
- Automated analysis and tests are not a professional manual audit, certification, or guarantee that the contracts are free of vulnerabilities.
- Results apply only to the exact source versions, configurations and bounded tool runs identified in the evidence documents.
- No mainnet deployment, presale launch, or production authorization is implied.
- Legal review and any required exchange or third-party review remain separate.

## Verified source fingerprints

| File | SHA-256 |
|---|---|
| `SoccerLife.sol` | `ae86de729845897325bd055953e448da9729493b2c1110a82e7245249f506184` |
| `SoccerLifePresale.sol` | `a768def573b7ed13dc93c353596eb9b176a228369dca41780ee8ecfe3ae75b33` |

These fingerprints were recomputed from the uploaded files and match the project-recorded values; the published GitHub contents were also checked against the uploaded text.

## Test and analysis evidence

- **Fresh local Hardhat reproduction (2026-12-13):** 155 passing, 0 failing; 12 Solidity files compiled successfully with solc 0.8.28. The local clean-install, compile and test logs are retained in the local reproducible package; they are not yet in the public GitHub copy.
- **Historical Hardhat evidence:** an earlier run recorded 155 passing tests; see the dated evidence records.
- **Echidna:** 50,000 calls; six properties passed (evidence package dated 2026-12-09).
- **Slither:** 55 findings across 33 contracts and 102 detectors; High 1, Medium 10, Low 7, Informational 37. Findings are documented and triaged, not represented as all fixed. The recorded process exit code was 255 even though the generated JSON was recorded as successful with no JSON error.
- **Mythril v0.24.8:** the recorded bounded analysis reported no issues for the analyzed presale contract under its documented settings. This is not proof of absence of vulnerabilities.
- **SmartContract.us scanner:** results and interpretation are documented separately; the USDC issuer blocklist/freezable behavior remains a relevant external dependency risk.
- **Other scanner attempts:** outcomes and limitations are listed in the automated analysis summary and findings register.

See the supporting documents:
- [Automated analysis summary](reports/AUTOMATED_ANALYSIS_SUMMARY.md)
- [Security review scope](docs/SECURITY_SCOPE.md)
- [Findings register](docs/FINDINGS_REGISTER.md)
- [Reproducibility notes](docs/REPRODUCIBILITY.md)
- [Reproducible test package](reproducible-test-package/)
- [Audita free automated audit submission record](docs/AUDITA_SUBMISSION.md)

## Audita free automated review

The project is preparing to submit this public repository for Audita's free automated scan. The offer requires co-marketing (logo on Audita's site and one X post after report delivery). Audita states that the free report is automated with no human review, and that findings are not published without written permission. Any resulting report will be described only as an automated report, not a manual audit or certification.

## Reproducibility and change control

The local test package provides the recorded commands and dependency lockfile needed to reproduce the local Hardhat compile and test run. Its local SHA-256 manifest allows package-file integrity checks. The current public copy has not yet been synchronized with the 76-entry local manifest and the two 13 December logs; see the publication synchronization note above.

Any source change after an analysis invalidates the claim that the earlier analysis covers the changed source until the relevant checks are rerun. Reviewers should verify the source fingerprints and exact repository commit before relying on recorded evidence.

## Contact

For project information, use the official website: https://soccerlife.eu
