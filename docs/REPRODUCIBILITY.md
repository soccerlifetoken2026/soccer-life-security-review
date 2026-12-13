# Reproducibility Notes — Soccer Life (SLF)

## Package and publication status

A reproducible Hardhat test package is maintained under `reproducible-test-package/`. The local package contains the Solidity sources, tests, package manifest and lockfile, Hardhat configuration, Merkle whitelist generator, evidence logs and SHA-256 manifest.

The local manifest contains 76 entries, excludes `node_modules/`, and includes generated build artifacts and the Hardhat cache.

**The public GitHub copy is not yet fully synchronized with the local package.** Its current `reproducible-test-package/MANIFEST.sha256` contains 45 entries. The two clean-run logs dated 13 December 2026 and the updated 76-entry manifest have not yet been published. The 76-entry manifest hash below therefore identifies the local package manifest only; it is not the hash of the manifest currently published on GitHub.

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

## Historical evidence

Earlier dated logs are retained in the local package. They are historical records and should not be confused with the fresh 13 December reproduction.

## Merkle whitelist generator

The generator is provided under `scripts/merkle/`. It expects caller-supplied JSON input in a `private/` subdirectory and writes output under an `output/` subdirectory. Neither private whitelist data nor generated whitelist output is included in the package.

## Limitations

This local package demonstrates that the included test suite can be installed, compiled and executed in the recorded environment. It does not prove the absence of vulnerabilities, establish complete test coverage, or replace independent security review.

The separate Slither, Mythril, Echidna and third-party scanner results have their own scope and limitations; see the findings register and automated analysis summary.

The presale contract has not been deployed. No mainnet deployment, presale launch or production-readiness approval is granted by this package. Legal review and any required independent security review remain outstanding.
