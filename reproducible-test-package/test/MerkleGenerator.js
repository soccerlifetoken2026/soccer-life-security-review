import { describe, it, afterEach } from "mocha";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

const PROJECT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const PRIVATE_DIR = path.join(PROJECT, "scripts/merkle/private");
const OUTPUT_DIR = path.join(PROJECT, "scripts/merkle/output");
const GENERATOR = path.join(PROJECT, "scripts/merkle/generate-whitelist.js");

const SUFFIX = `${process.pid}-${Date.now()}`;
const INPUT_NAME = `automated-test-${SUFFIX}.json`;
const OUTPUT_NAME = `automated-test-${SUFFIX}.json`;

const INPUT_PATH = path.join(PRIVATE_DIR, INPUT_NAME);
const OUTPUT_PATH = path.join(OUTPUT_DIR, OUTPUT_NAME);

const CHAIN_ID = "11155111";
const PRESALE = "0x1111111111111111111111111111111111111111";

const WALLETS = [
  "0x4444444444444444444444444444444444444444",
  "0x2222222222222222222222222222222222222222",
  "0x3333333333333333333333333333333333333333"
];

function writeInput(data) {
  fs.mkdirSync(PRIVATE_DIR, { recursive: true });
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(INPUT_PATH, JSON.stringify(data, null, 2));
}

function runGenerator() {
  return spawnSync(
    process.execPath,
    [GENERATOR, INPUT_NAME, OUTPUT_NAME],
    {
      cwd: PROJECT,
      encoding: "utf8"
    }
  );
}

afterEach(() => {
  for (const file of [
    INPUT_PATH,
    OUTPUT_PATH,
    `${OUTPUT_PATH}.tmp`
  ]) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
});

describe("Soccer Life - Merkle whitelist generator", function () {
  it("generates a deterministic root and valid proofs", function () {
    writeInput({
      chainId: CHAIN_ID,
      presaleAddress: PRESALE,
      wallets: WALLETS
    });

    const first = runGenerator();
    assert.equal(first.status, 0, first.stderr);

    const result = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf8"));

    assert.equal(result.walletCount, 3);
    assert.equal(result.chainId, CHAIN_ID);
    assert.equal(result.presaleAddress, PRESALE);

    for (const entry of result.entries) {
      assert.equal(
        StandardMerkleTree.verify(
          result.merkleRoot,
          result.leafTypes,
          [CHAIN_ID, PRESALE, entry.account],
          entry.proof
        ),
        true
      );
    }

    fs.unlinkSync(OUTPUT_PATH);

    const second = runGenerator();
    assert.equal(second.status, 0, second.stderr);

    const repeated = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf8"));
    assert.equal(repeated.merkleRoot, result.merkleRoot);
  });

  it("rejects duplicate wallets", function () {
    writeInput({
      chainId: CHAIN_ID,
      presaleAddress: PRESALE,
      wallets: [WALLETS[0], WALLETS[0]]
    });

    const result = runGenerator();

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Wallet duplicato/);
    assert.equal(fs.existsSync(OUTPUT_PATH), false);
  });

  it("rejects the zero address as a wallet", function () {
    writeInput({
      chainId: CHAIN_ID,
      presaleAddress: PRESALE,
      wallets: ["0x0000000000000000000000000000000000000000"]
    });

    const result = runGenerator();

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /indirizzo zero/i);
    assert.equal(fs.existsSync(OUTPUT_PATH), false);
  });

  it("rejects an invalid chain ID", function () {
    writeInput({
      chainId: "0",
      presaleAddress: PRESALE,
      wallets: [WALLETS[0]]
    });

    const result = runGenerator();

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /chainId/i);
    assert.equal(fs.existsSync(OUTPUT_PATH), false);
  });

  it("rejects an invalid Presale address", function () {
    writeInput({
      chainId: CHAIN_ID,
      presaleAddress: "not-an-address",
      wallets: [WALLETS[0]]
    });

    const result = runGenerator();

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Presale non valido/i);
    assert.equal(fs.existsSync(OUTPUT_PATH), false);
  });
});
