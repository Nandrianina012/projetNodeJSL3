import "dotenv/config";
import express from "express";
import cors from "cors";
import {
  ensureDefaultUser,
  listEnseignants,
  insertEnseignant,
  updateEnseignant as updateEns,
  deleteEnseignant as deleteEns,
} from "./store.js";
import { signToken, verifyToken, authenticateUser } from "./auth.js";

const PORT = Number(process.env.PORT) || 4000;
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

ensureDefaultUser(ADMIN_USER, ADMIN_PASSWORD);

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ ok: false, message: "Identifiants manquants" });
  }
  const user = authenticateUser(String(username), String(password));
  if (!user) {
    return res.status(401).json({ ok: false, message: "Connexion échouée" });
  }
  const token = signToken({ sub: user.id, username: user.username });
  return res.json({ ok: true, message: "Connexion réussie", token, username: user.username });
});

app.use("/api", verifyToken);

function salaireRow(r) {
  return Number(r.nbheures) * Number(r.tauxhoraire);
}

app.get("/api/enseignants", (_req, res) => {
  const rows = listEnseignants();
  const withSalaire = rows.map((r) => ({
    ...r,
    salaire: salaireRow(r),
  }));
  res.json({ ok: true, data: withSalaire });
});

app.post("/api/enseignants", (req, res) => {
  const { numEns, nom, nbheures, tauxhoraire } = req.body || {};
  if (!numEns || !nom || nbheures === undefined || tauxhoraire === undefined) {
    return res.status(400).json({
      ok: false,
      message: "Insertion échouée",
      detail: "Champs requis: numEns, nom, nbheures, tauxhoraire",
    });
  }
  try {
    insertEnseignant({
      numEns: String(numEns),
      nom: String(nom),
      nbheures: Number(nbheures),
      tauxhoraire: Number(tauxhoraire),
    });
    return res.status(201).json({ ok: true, message: "Insertion réussie" });
  } catch (e) {
    if (String(e.message).includes("UNIQUE") || e.message === "UNIQUE") {
      return res.status(409).json({ ok: false, message: "Insertion échouée", detail: "numEns déjà utilisé" });
    }
    return res.status(400).json({ ok: false, message: "Insertion échouée" });
  }
});

app.put("/api/enseignants/:numEns", (req, res) => {
  const numEns = req.params.numEns;
  const { nom, nbheures, tauxhoraire } = req.body || {};
  if (!nom || nbheures === undefined || tauxhoraire === undefined) {
    return res.status(400).json({
      ok: false,
      message: "Modification échouée",
      detail: "Champs requis: nom, nbheures, tauxhoraire",
    });
  }
  const ok = updateEns(String(numEns), {
    nom: String(nom),
    nbheures: Number(nbheures),
    tauxhoraire: Number(tauxhoraire),
  });
  if (!ok) {
    return res.status(404).json({ ok: false, message: "Modification échouée", detail: "Enseignant introuvable" });
  }
  return res.json({ ok: true, message: "Modification réussie" });
});

app.delete("/api/enseignants/:numEns", (req, res) => {
  const numEns = req.params.numEns;
  const ok = deleteEns(String(numEns));
  if (!ok) {
    return res.status(404).json({ ok: false, message: "Suppression échouée", detail: "Enseignant introuvable" });
  }
  return res.json({ ok: true, message: "Suppression réussie" });
});

app.get("/api/bilan", (_req, res) => {
  const rows = listEnseignants();
  if (rows.length === 0) {
    return res.json({
      ok: true,
      data: {
        salaireMin: null,
        salaireMax: null,
        totalSalaires: 0,
        count: 0,
      },
    });
  }
  const salaires = rows.map((r) => Number(r.nbheures) * Number(r.tauxhoraire));
  const totalSalaires = salaires.reduce((a, b) => a + b, 0);
  const salaireMin = Math.min(...salaires);
  const salaireMax = Math.max(...salaires);
  res.json({
    ok: true,
    data: {
      salaireMin,
      salaireMax,
      totalSalaires,
      count: salaires.length,
    },
  });
});

app.listen(PORT, () => {
  console.log(`API Enseignants sur http://localhost:${PORT}`);
});
