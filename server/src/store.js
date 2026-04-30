import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "data.json");

/** @typedef {{ numEns: string, nom: string, nbheures: number, tauxhoraire: number }} Enseignant */
/** @typedef {{ id: number, username: string, password_hash: string }} User */
/** @typedef {{ users: User[], enseignants: Enseignant[] }} DataFile */

function defaultData() {
  return { users: [], enseignants: [] };
}

function readFile() {
  try {
    const raw = fs.readFileSync(dataPath, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed.users) parsed.users = [];
    if (!parsed.enseignants) parsed.enseignants = [];
    return parsed;
  } catch {
    return defaultData();
  }
}

function writeFile(data) {
  fs.mkdirSync(path.dirname(dataPath), { recursive: true });
  fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), "utf8");
}

let cache = readFile();

function persist() {
  writeFile(cache);
}

export function ensureDefaultUser(username, plainPassword) {
  if (cache.users.some((u) => u.username === username)) return;
  const id = cache.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
  const password_hash = bcrypt.hashSync(plainPassword, 10);
  cache.users.push({ id, username, password_hash });
  persist();
}

export function findUserByUsername(username) {
  return cache.users.find((u) => u.username === username) || null;
}

/** @returns {Enseignant[]} */
export function listEnseignants() {
  return [...cache.enseignants].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

export function insertEnseignant(row) {
  if (cache.enseignants.some((e) => e.numEns === row.numEns)) {
    const err = new Error("UNIQUE");
    throw err;
  }
  cache.enseignants.push({ ...row });
  persist();
}

export function updateEnseignant(numEns, patch) {
  const i = cache.enseignants.findIndex((e) => e.numEns === numEns);
  if (i === -1) return false;
  cache.enseignants[i] = { ...cache.enseignants[i], ...patch };
  persist();
  return true;
}

export function deleteEnseignant(numEns) {
  const before = cache.enseignants.length;
  cache.enseignants = cache.enseignants.filter((e) => e.numEns !== numEns);
  const removed = before - cache.enseignants.length;
  if (removed) persist();
  return removed > 0;
}
