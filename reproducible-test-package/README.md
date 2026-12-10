# Soccer Life — Reproducible Smart Contract Test Package

This package contains the Soccer Life Solidity contracts, automated
Hardhat tests and supporting Merkle whitelist generator.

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

From the package root:

    npm ci
    npx hardhat compile
    npx hardhat test

The Hardhat configuration in this package contains no public RPC
endpoints, deployment accounts or environment-variable imports.

## Fresh reproduction — 10 December 2026

The isolated package was freshly compiled and tested on 10 December 2026.

- Compilation: 12 Solidity files compiled successfully with solc 0.8.28.
- Automated tests: 155 passing, 0 failing.
- Test execution time: 44 seconds.

The corresponding execution logs are included in
`evidence/test-results/`.

These results demonstrate reproducibility of this test suite in the
recorded environment. They do not constitute an independent audit
or a guarantee that the contracts are free of vulnerabilities.

## Historical test evidence

The included log records 155 passing tests and 0 failing tests
on 9 December 2026.

That historical result is evidence of the recorded execution.
It is not a guarantee that a fresh environment will produce the
same result. Re-run the commands above to verify independently.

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
