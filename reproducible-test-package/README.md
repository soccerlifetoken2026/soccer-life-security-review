# Soccer Life — Reproducible Smart Contract Test Package

This package directory contains the Soccer Life Solidity contracts,
automated Hardhat tests and supporting Merkle whitelist generator.

## Scope and limitations

This is a reproducible testing package, not a security certification
or an independent professional audit.

The presale contract has not been deployed. Mainnet deployment and
presale launch are not authorized.

The tests run on Hardhat's local development network. They do not
send transactions to Ethereum Mainnet or Sepolia.

## Recorded environment

- Node.js: 22.23.5
- npm: 12.2.3
- Hardhat: 3.22.0
- Solidity: 0.8.28
- OpenZeppelin Contracts: 5.6.1
- Optimizer: enabled, 200 runs
- EVM target: Cancun

## Reproduce the tests

From the local package root:

    npm ci
    npx hardhat compile
    npx hardhat test

The Hardhat configuration contains no public RPC endpoints,
deployment accounts or environment-variable imports.

## Fresh local reproduction — 13 December 2026

The local package was freshly installed, compiled and tested on
13 December 2026.

- Dependency installation: `npm ci` completed; npm reported 0
  vulnerabilities in its dependency audit.
- Installation note: npm reported that the `esbuild` postinstall
  script was blocked by the install-script allowlist. The compile
  and test commands nevertheless completed successfully.
- Compilation: 12 Solidity files compiled successfully with
  solc 0.8.28.
- Automated tests: 155 passing, 0 failing.

The corresponding local logs are:
- `evidence/test-results/hardhat-clean-compile-20261213.log`
- `evidence/test-results/hardhat-clean-test-20261213.log`

The local SHA-256 manifest contains 76 file entries and excludes
`node_modules/`. It includes generated build artifacts and the
Hardhat cache. Its SHA-256 is:

    6c9831b985dde8311ec5e9001732e590913e0e1248d94ddb5758c1f5e0b251ae

Verify the local package files from the package root with:

    sha256sum -c MANIFEST.sha256

The manifest does not hash itself.

**Public GitHub synchronization note:** the manifest currently
published in this repository still contains 45 entries. The two
13 December clean-run logs and the updated 76-entry manifest have
not yet been uploaded to the public repository. The 76-entry
manifest hash above therefore identifies the local package only,
not the current public GitHub copy.

These results demonstrate reproducibility of the local test suite
in the recorded environment. They do not constitute an independent
audit or a guarantee that the contracts are free of vulnerabilities.

## Merkle whitelist generator

The generator is provided under `scripts/merkle/`.

It expects caller-supplied JSON input in a `private/` subdirectory
and writes output under an `output/` subdirectory. Neither private
whitelist data nor generated whitelist output is included here.

## Security analysis limitations

Automated tests and static-analysis tools cannot prove the absence
of vulnerabilities. Independent security review and legal review
remain outstanding.

No deployment, presale launch or production-readiness approval
is granted by this package.

## Fresh clean reproduction — 13 December 2026

A new clean compilation and test execution was performed on 13 December 2026.

- Compilation: 12 Solidity files compiled successfully with solc 0.8.28.
- Automated tests: 155 passing, 0 failing.
- Test execution time: 44 seconds.

The corresponding logs are:
- `evidence/test-results/hardhat-clean-compile-20261213.log`
- `evidence/test-results/hardhat-clean-test-20261213.log`

This execution provides additional reproducibility evidence. It does not constitute an independent security audit or a guarantee that the contracts are free of vulnerabilities.
