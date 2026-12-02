// Le site démarre, sert ses pages, garde la console fermée sur le mot de passe d'exemple
// et range les signalements. Lancé par `node --test tests/`.
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { spawn } = require("node:child_process");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");

const SERVER = path.join(__dirname, "..", "server", "server.js");
const serveurs = [];

function demarrer(env) {
  return new Promise((resolve, reject) => {
    const port = 18400 + Math.floor(Math.random() * 500);
    const data = fs.mkdtempSync(path.join(os.tmpdir(), "constellation-site-"));
    const p = spawn(process.execPath, [SERVER], { env: { PATH: process.env.PATH, DATAROOT: data, PORT: String(port), AXES_BACKEND: "off", ...env } });
    let log = "";
    const t = setTimeout(() => reject(new Error("le serveur n'a pas démarré : " + log)), 5000);
    p.stdout.on("data", d => { log += d; if (/Constellation server on/.test(log)) { clearTimeout(t); resolve({ url: "http://127.0.0.1:" + port, data, log: () => log }); } });
    p.stderr.on("data", d => { log += d; });
    serveurs.push({ p, data });
  });
}
after(() => { for (const s of serveurs) { s.p.kill(); fs.rmSync(s.data, { recursive: true, force: true }); } });

let site, exemple;
before(async () => {
  site = await demarrer({ ADMIN_PASS: "un-vrai-mot-de-passe" });
  exemple = await demarrer({ ADMIN_PASS: "change-me" });
});

test("les pages publiques répondent", async () => {
  for (const u of ["/", "/wizard", "/profil", "/constellation.html", "/signaler.js", "/logo.png"]) {
    const r = await fetch(site.url + u);
    assert.strictEqual(r.status, 200, u);
  }
  assert.strictEqual((await fetch(site.url + "/nexiste-pas")).status, 404);
});

test("three.js et la carte d'exemple sont servis depuis leur unique copie", async () => {
  const v = await fetch(site.url + "/vendor/three.module.js");
  assert.strictEqual(v.status, 200);
  const d = await (await fetch(site.url + "/constellation-data.json")).json();
  assert.strictEqual(d.nodes.length, 9);
  assert.strictEqual((await fetch(site.url + "/vendor/..%2fserver.js")).status, 404);
});

test("la console demande un mot de passe et l'accepte", async () => {
  assert.strictEqual((await fetch(site.url + "/admin")).status, 401);
  const h = { authorization: "Basic " + Buffer.from("admin:un-vrai-mot-de-passe").toString("base64") };
  assert.strictEqual((await fetch(site.url + "/admin", { headers: h })).status, 200);
  const faux = { authorization: "Basic " + Buffer.from("admin:faux").toString("base64") };
  assert.strictEqual((await fetch(site.url + "/admin", { headers: faux })).status, 401);
});

test("le mot de passe d'exemple n'ouvre pas la console", async () => {
  const h = { authorization: "Basic " + Buffer.from("admin:change-me").toString("base64") };
  assert.strictEqual((await fetch(exemple.url + "/admin", { headers: h })).status, 401);
  assert.match(exemple.log(), /valeur d'exemple/);
});

test("un signalement est écrit sur disque", async () => {
  const r = await fetch(site.url + "/api/signalement", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ nom: "Test", message: "Le bouton ne répond pas", page: "/profil" }) });
  assert.strictEqual(r.status, 200);
  const lignes = fs.readFileSync(path.join(site.data, "signalements.jsonl"), "utf8").trim().split("\n");
  assert.strictEqual(JSON.parse(lignes.pop()).message, "Le bouton ne répond pas");
});

test("les axes se proposent sans modèle quand aucun n'est réglé", async () => {
  const r = await fetch(site.url + "/api/suggest-axes", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ desc: "énergie solaire domestique : batteries, aides, rendements" }) });
  const j = await r.json();
  assert.ok(Array.isArray(j.axes) && j.axes.length >= 3);
});
