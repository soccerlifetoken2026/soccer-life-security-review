# Soccer Life — Reproducible Smart Contract Test Package

This package contains the Soccer Life Solidity contracts, automated Hardhat tests and supporting Merkle whitelist generator.

## Scope and limitations

This is a reproducible testing package, not a security certification or an independent professional audit.

The presale contract has not been deployed. Mainnet deployment and presale launch are not authorized.

All Hardhat tests run on the local development network. They do not send transactions to Ethereum Mainnet or Sepolia.

## Recorded environment

- Node.js: 22.23.5
- npm: 12.2.3
- Hardhat: 3.22.0
- Solidity: 0.8.28
- OpenZeppelin Contracts: 5.6.1
- Optimizer: enabled, 200 runs
- EVM target: Cancun

## Recorded test evidence

- 13 December 2026: 155 Hardhat tests passed, with 0 failures.
- 22 December 2026: 159 Hardhat tests passed, with 0 failures, including four precision-boundary tests.
- The updated 22 December evidence was published on 23 December 2026. See the dated logs under `evidence/test-results/` and verify package files using `MANIFEST.sha256`.

These are reproducible test results, not an independent security audit or a guarantee that the contracts are free of vulnerabilities.

## Reproduce the tests

From the package root:

    npm ci
    npx hardhat compile
    npx hardhat test

The Hardhat configuration uses the local development network. These commands do not deploy contracts or send transactions to a public network.

## Historical clean reproduction — 13 December 2026

A clean installation, compilation and test execution was performed on 13 December 2026.

- Dependency installation: npm ci completed; npm reported 0 vulnerabilities in its dependency audit.
- Installation note: the esbuild postinstall script was blocked by the install-script allowlist. Compilation and tests nevertheless completed successfully.
- Compilation: 12 Solidity files compiled with solc 0.8.28.
- Automated tests: 155 passing, 0 failing.

Logs:
- evidence/test-results/hardhat-clean-compile-20261213.log
- evidence/test-results/hardhat-clean-test-20261213.log

The public GitHub package synchronization was verified on 13 December 2026. Its manifest contained 76 entries, including the two clean-run logs listed above.

## Fresh clean reproduction — 22 December 2026

A new clean reproduction was performed on 22 December 2026 after removing the local Hardhat cache and generated artifacts.

- Compilation: 12 Solidity files compiled successfully with solc 0.8.28.
- Automated tests: 159 passing, 0 failing.
- Test execution time: 45 seconds.
- The suite includes four precision-boundary tests covering the minimum purchase threshold and USDC rounding.
- The new precision test file is `test/SoccerLifePresale.precision.js`.

Logs:
- evidence/test-results/hardhat-clean-compile-20261222.log
- evidence/test-results/hardhat-clean-test-159-20261222.log

The 22 December test and log additions were published and independently verified on GitHub at commit `c001758ffcec98905db5e3859514de7270a1a6ad`. The SHA-256 manifest contains 79 entries.

The Solidity source files were not modified by this test update. Their recorded SHA-256 fingerprints remain:

- SoccerLife.sol: `ae86de729845897325bd055953e448da9729493b2c1110a82e7245249f506184`
- SoccerLifePresale.sol: `a768def573b7ed13dc93c353596eb9b176a228369dca41780ee8ecfe3ae75b33`

## SHA-256 manifest

The manifest covers package files, including generated build artifacts and the Hardhat cache. It excludes `node_modules/` and does not hash itself.

Verify the files from the package root:

    sha256sum -c MANIFEST.sha256

The manifest is regenerated when package contents change.

## Merkle whitelist generator

The generator is provided under `scripts/merkle/`.

It expects caller-supplied JSON input in a `private/` subdirectory and writes output under an `output/` subdirectory. Neither private whitelist data nor generated whitelist output is included in this package.

## Security analysis limitations

Automated tests and static-analysis tools cannot prove the absence of vulnerabilities. The test suite does not establish complete coverage of all business logic, economic attacks, deployment settings or external dependencies.

Independent security review and legal review remain outstanding. No manual audit, security certification, deployment, presale launch or production-readiness approval is claimed or granted by this package.
