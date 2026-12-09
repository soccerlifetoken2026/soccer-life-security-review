# Findings Register — Soccer Life (SLF)

**Record date:** 2026-12-09  
**Status convention:** Open / Contextual review required / Not applicable / Resolved only after evidence and retest.

This register summarizes prior tool output and the project's documented triage. It is not a substitute for raw reports, and no item is marked resolved solely because a scanner interpretation suggests a false positive.

## 1. Slither

Recorded run: 55 findings, 33 contracts, 102 detectors.

| Severity | Count |
|---|---:|
| High | 1 |
| Medium | 10 |
| Low | 7 |
| Informational | 37 |
| **Total** | **55** |

- The Slither process exit code was 255.
- The generated JSON was recorded as successful with `success=true` and no JSON error.
- Finding identifiers were reconciled against the project's report.
- Some findings relate to test mocks or dependencies and require contextual interpretation.
- A production low-level-call finding remains open in the project's triage record.
- Findings are documented, not represented as all fixed.

**Status:** Open / contextual review required. Do not treat the Slither run as a clean scan.

## 2. Mythril

- Version: 0.24.8.
- Target: `SoccerLifePresale`.
- Solidity compiler: 0.8.28.
- Optimizer: enabled, 200 runs.
- EVM target: Cancun.
- Maximum depth: 22.
- Execution timeout: 600 seconds.
- Solver timeout: 10,000 ms.
- On-chain data: disabled.
- Recorded result: analysis completed successfully; no issues detected.

**Status:** No findings reported in this bounded symbolic-execution run. This does not prove the absence of vulnerabilities or complete path coverage.

## 3. SmartContract.us scanner

### Presale contract

Recorded results:
- Deploy readiness: 55 — CONDITIONAL.
- Gas efficiency: 60 — STANDARD.
- One informational gas suggestion.
- One medium non-standard-token risk: USDC blocklist/freezable behavior.

**Triage:** USDC issuer blocklisting/freezing is a genuine external dependency risk. SafeERC20 and the treasury balance-delta check do not override issuer controls. The risk remains relevant and is not marked resolved.

### Token contract

Recorded results:
- Deploy readiness: 55 — CONDITIONAL.
- Gas efficiency: 60 — STANDARD.
- One high reentrancy warning.
- One low missing-event warning.
- Informational gas suggestions.

**Triage:** The project review considers the reentrancy and event warnings likely false positives or incomplete analysis because the token inherits OpenZeppelin ERC-20 behavior and has no custom external-call surface beyond constructor-time minting. This is a project interpretation, not a finding formally cleared by an independent auditor.

## 4. Other scanner attempts

- Audit Forge: pasted-source result 100/100 with zero analysis engines; excluded as meaningful security assurance.
- Hexific: submission failed with server HTTP 500; no report produced.
- SmartContractAuditor.ai: scan attempted; available output appeared incomplete and was not treated as a full contract analysis.

## 5. Resolution policy

A finding may be marked **Resolved** only when:
1. the exact finding and affected source location are identified;
2. a code change or documented non-applicability rationale is recorded;
3. the relevant test or analysis is rerun against the changed source;
4. the new source hash and evidence are recorded.

Do not close findings solely because another scanner did not reproduce them.
