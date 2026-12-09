# Reproducibility Notes — Soccer Life (SLF)

## Source files

The public source files are:
- `contracts/SoccerLife.sol`
- `contracts/SoccerLifePresale.sol`

Their SHA-256 fingerprints are recorded in the root README and `docs/SECURITY_SCOPE.md`.

## Recorded toolchain

- Node.js 22.23.5
- npm 12.2.3
- Hardhat 3.22.0
- Solidity 0.8.28
- OpenZeppelin Contracts 5.6.1
- ethers 6.17.0
- EVM target Cancun
- Optimizer enabled, 200 runs
- Slither 0.11.6 (project virtual environment)
- Mythril 0.24.8 (Docker)
- Echidna (50,000 calls recorded)

## Recorded commands and outcomes

The project records a successful full Hardhat test run:
```bash
npm ci
npx hardhat compile
npx hardhat test
```
Recorded result: 154 passing, 0 failing.

The project also records an Echidna run with 50,000 calls and six properties passing, plus Slither and Mythril outputs described in `docs/FINDINGS_REGISTER.md`.

## Reproducibility limitation

This public repository currently contains the two in-scope Solidity source files and documentation. It does not yet include `package.json`, `package-lock.json`, Hardhat configuration, test files, Echidna harness/configuration, or raw Slither/Mythril evidence. The test outcomes and toolchain details above are project-recorded evidence, but an independent reviewer cannot reproduce the complete test suite from this repository snapshot alone.

Do not treat this repository as a complete reproducible build package until those materials are added and checked for secrets, personal data and irrelevant generated files.
