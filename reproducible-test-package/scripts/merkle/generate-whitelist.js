import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { getAddress, isAddress, ZeroAddress } from "ethers";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const PRIVATE_DIR = path.join(ROOT, "private");
const OUTPUT_DIR = path.join(ROOT, "output");

const TYPES = ["uint256", "address", "address"];

function fail(message) {
  console.error(`ERRORE: ${message}`);
  process.exit(1);
}

function safeJsonFilename(name, description) {
  if (
    typeof name !== "string" ||
    name.length === 0 ||
    path.basename(name) !== name ||
    !name.endsWith(".json")
  ) {
    fail(`${description}: usare un semplice nome file .json, senza percorsi.`);
  }
  return name;
}

const [inputArg, outputArg = "whitelist-proofs.json"] =
  process.argv.slice(2);

if (!inputArg || process.argv.length > 4) {
  fail(
    "Uso: node scripts/merkle/generate-whitelist.js input.json [output.json]"
  );
}

const inputName = safeJsonFilename(inputArg, "Input");
const outputName = safeJsonFilename(outputArg, "Output");

const inputPath = path.join(PRIVATE_DIR, inputName);
const outputPath = path.join(OUTPUT_DIR, outputName);

if (!fs.existsSync(inputPath)) {
  fail(`File di input non trovato: ${inputPath}`);
}

let input;
try {
  input = JSON.parse(fs.readFileSync(inputPath, "utf8"));
} catch {
  fail("Il file di input non contiene JSON valido.");
}

if (
  !input ||
  typeof input !== "object" ||
  Array.isArray(input) ||
  Object.keys(input).sort().join(",") !==
    ["chainId", "presaleAddress", "wallets"].sort().join(",")
) {
  fail("Schema non valido: richiesti solo chainId, presaleAddress e wallets.");
}

if (
  typeof input.chainId !== "string" ||
  !/^[1-9][0-9]*$/.test(input.chainId)
) {
  fail("chainId deve essere una stringa numerica positiva, senza decimali.");
}

const chainId = BigInt(input.chainId).toString();

if (!isAddress(input.presaleAddress)) {
  fail("Indirizzo Presale non valido.");
}

const presaleAddress = getAddress(input.presaleAddress);

if (presaleAddress === ZeroAddress) {
  fail("L'indirizzo Presale non può essere zero.");
}

if (!Array.isArray(input.wallets) || input.wallets.length === 0) {
  fail("La lista wallets deve contenere almeno un indirizzo.");
}

const seen = new Set();
const wallets = [];

for (const rawAddress of input.wallets) {
  if (typeof rawAddress !== "string" || !isAddress(rawAddress)) {
    fail(`Indirizzo wallet non valido: ${String(rawAddress)}`);
  }

  const account = getAddress(rawAddress);

  if (account === ZeroAddress) {
    fail("La lista contiene l'indirizzo zero.");
  }

  const normalized = account.toLowerCase();

  if (seen.has(normalized)) {
    fail(`Wallet duplicato: ${account}`);
  }

  seen.add(normalized);
  wallets.push(account);
}

// Ordinamento deterministico, indipendente dall'ordine del file sorgente.
wallets.sort((a, b) =>
  a.toLowerCase().localeCompare(b.toLowerCase())
);

const values = wallets.map(account => [
  chainId,
  presaleAddress,
  account
]);

const tree = StandardMerkleTree.of(values, TYPES);

const entries = wallets.map((account, index) => {
  const proof = tree.getProof(index);

  assert.equal(
    StandardMerkleTree.verify(tree.root, TYPES, values[index], proof),
    true,
    `Verifica proof fallita per ${account}`
  );

  return { account, proof };
});

const result = {
  schemaVersion: 1,
  chainId,
  presaleAddress,
  leafTypes: TYPES,
  leafEncoding: "keccak256(bytes.concat(keccak256(abi.encode(...))))",
  treeFormat: "OpenZeppelin StandardMerkleTree",
  walletCount: entries.length,
  merkleRoot: tree.root,
  entries
};

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const temporaryPath = `${outputPath}.tmp`;
fs.writeFileSync(
  temporaryPath,
  JSON.stringify(result, null, 2) + "\n",
  { flag: "wx" }
);
fs.renameSync(temporaryPath, outputPath);

console.log("===== WHITELIST MERKLE GENERATA =====");
console.log(`Chain ID:       ${chainId}`);
console.log(`Presale:        ${presaleAddress}`);
console.log(`Wallet:         ${entries.length}`);
console.log(`Merkle Root:    ${tree.root}`);
console.log(`Output:         ${outputPath}`);
console.log("Proof verificate: tutte");
