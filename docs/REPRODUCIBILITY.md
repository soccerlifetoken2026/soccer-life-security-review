# Reproducibility Notes — Soccer Life (SLF)

## Package and publication status

A reproducible Hardhat test package is maintained under `reproducible-test-package/`. It contains Solidity sources, tests, package manifest and lockfile, Hardhat configuration, the Merkle whitelist generator, evidence logs and SHA-256 manifest.

The first public package synchronization was verified on 13 December 2026. That historical version contained 76 manifest entries and documented 155 passing tests.

A further clean reproduction was completed on 22 December 2026, adding four precision-boundary tests and two new clean-run logs. The updated package, including the 159-test result, was published in commit `c001758ffcec98905db5e3859514de7270a1a6ad`. Publication and the 79-entry SHA-256 manifest, including the new evidence files, were verified on GitHub on 23 December 2026.

## Recorded toolchain

- Node.js 22.23.5
- npm 12.2.3
- Hardhat 3.22.0
- Solidity 0.8.28
- OpenZeppelin Contracts 5.6.1
- ethers 6.17.0
- EVM target Cancun
- Optimizer enabled, 200 runs

Other recorded analysis tools are described separately in `docs/FINDINGS_REGISTER.md`; their results are not part of the Hardhat test reproduction.

## Reproduce the local tests

From the local package root, with the recorded Node.js/npm toolchain:

```bash
npm ci
npx hardhat compile
npx hardhat test
```

The Hardhat configuration targets the local development network. The package README records that it contains no public RPC endpoints, deployment accounts or environment-variable imports. These commands do not deploy contracts or send transactions to Ethereum Mainnet or Sepolia.

## Fresh local reproduction — 13 December 2026

A clean reproduction was run on 13 December 2026 using the local package:

- Dependency installation: `npm ci` completed; npm reported 0 vulnerabilities in the installed dependency audit.
- Installation note: npm reported that the `esbuild` postinstall script was blocked because it was not approved by the install-script allowlist. The subsequent compile and test commands nevertheless completed successfully in this run.
- Compilation: 12 Solidity files compiled successfully with solc 0.8.28.
- Hardhat tests: 155 passing, 0 failing.

The local logs are:
- `evidence/test-results/hardhat-clean-compile-20261213.log`
- `evidence/test-results/hardhat-clean-test-20261213.log`

The local package SHA-256 manifest was regenerated after these logs were added. It contains 76 file entries and its SHA-256 is:

```text
6c9831b985dde8311ec5e9001732e590913e0e1248d94ddb5758c1f5e0b251ae
```

To verify the local package files from the package root:

```bash
sha256sum -c MANIFEST.sha256
```

The manifest excludes itself and `node_modules/`; it includes generated build artifacts and the Hardhat cache from the verified local package state.

## Fresh clean reproduction — 22 December 2026

A clean reproduction was run after removing the local Hardhat cache and generated artifacts:

- Compilation: 12 Solidity files compiled successfully with solc 0.8.28.
- Hardhat tests: 159 passing, 0 failing.
- Test execution time: 45 seconds.
- Four precision-boundary tests passed, including rejection one wei below the minimum purchase threshold, acceptance one wei above it, and USDC rounding.

New local evidence:
- `reproducible-test-package/evidence/test-results/hardhat-clean-compile-20261222.log`
- `reproducible-test-package/evidence/test-results/hardhat-clean-test-159-20261222.log`
- `reproducible-test-package/test/SoccerLifePresale.precision.js`

These additions were published in the reproducible package and remotely verified on GitHub at commit `c001758ffcec98905db5e3859514de7270a1a6ad`; they are included in the 79-entry manifest. The Solidity source contracts were not modified; their SHA-256 fingerprints remain unchanged.

## Historical evidence

Earlier dated logs are retained in the local package. They are historical records and should not be confused with the fresh 13 December reproduction.

## Merkle whitelist generator

The generator is provided under `scripts/merkle/`. It expects caller-supplied JSON input in a `private/` subdirectory and writes output under an `output/` subdirectory. Neither private whitelist data nor generated whitelist output is included in the package.

## Limitations

This local package demonstrates that the included test suite can be installed, compiled and executed in the recorded environment. It does not prove the absence of vulnerabilities, establish complete test coverage, or replace independent security review.

The separate Slither, Mythril, Echidna and third-party scanner results have their own scope and limitations; see the findings register and automated analysis summary.

The presale contract has not been deployed. No mainnet deployment, presale launch or production-readiness approval is granted by this package. Legal review and any required independent security review remain outstanding.
