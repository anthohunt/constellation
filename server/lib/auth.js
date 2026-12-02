"use strict";
// Mur de mot de passe facultatif sur tout le site, et console d'administration (HTTP Basic).
const crypto = require("crypto");
const { SITE_NAME } = require("./config");
const { esc, send } = require("./util");

// --- Auth / session ---
const AUTH_USER   = process.env.AUTH_USER || "admin";
const AUTH_HASH   = process.env.AUTH_HASH || "";        // "saltHex:hashHex" (scrypt, keylen = hash bytes)
const SESSION_SECRET = process.env.SESSION_SECRET || "";
const COOKIE = "veille_sess";
const MAXAGE = 30 * 24 * 3600;                            // 30 jours
const AUTH_ON = !!(AUTH_HASH.includes(":") && SESSION_SECRET);

function verifyPassword(pw) {
  if (!AUTH_HASH.includes(":")) return false;
  const [saltHex, hashHex] = AUTH_HASH.split(":");
  let salt, expected, got;
  try { salt = Buffer.from(saltHex, "hex"); expected = Buffer.from(hashHex, "hex"); } catch (e) { return false; }
  try { got = crypto.scryptSync(String(pw), salt, expected.length); } catch (e) { return false; }
  return got.length === expected.length && crypto.timingSafeEqual(got, expected);
}
const sign = v => crypto.createHmac("sha256", SESSION_SECRET).update(v).digest("hex");
function makeToken() {
  const payload = `${AUTH_USER}|${Date.now() + MAXAGE * 1000}`;
  return Buffer.from(payload).toString("base64url") + "." + sign(payload);
}
function validToken(req) {
  const raw = (req.headers.cookie || "").split(/;\s*/).find(c => c.startsWith(COOKIE + "="));
  if (!raw) return false;
  const token = raw.slice(COOKIE.length + 1);
  const dot = token.lastIndexOf(".");
  if (dot < 0) return false;
  let payload;
  try { payload = Buffer.from(token.slice(0, dot), "base64url").toString("utf8"); } catch (e) { return false; }
  const sig = token.slice(dot + 1), expected = sign(payload);
  if (sig.length !== expected.length) return false;
  try { if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false; } catch (e) { return false; }
  const exp = Number(payload.split("|")[1]);
  return !!exp && Date.now() < exp;
}
const cookieSet   = () => `${COOKIE}=${makeToken()}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${MAXAGE}`;
const cookieClear = () => `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
function redirect(res, loc, cookie) {
  const h = { location: loc, "cache-control": "no-store" };
  if (cookie) h["set-cookie"] = cookie;
  res.writeHead(302, h); res.end();
}
// n'accepte qu'un chemin interne (protection open-redirect)
const safeNext = n => (typeof n === "string" && /^\/(?!\/)/.test(n)) ? n : "/";

function loginPage(res, code, next, error) {
  const nx = esc(next || "/");
  send(res, code, "text/html; charset=utf-8",
`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI Watch — Sign in</title>
<style>
:root{--bg:#0b1020;--card:#121a30;--fg:#e8ecf6;--muted:#8b97b4;--accent:#5b8cff;--accent2:#8b5bff;--line:#26314f;--err:#ff6b7d}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--fg);
 background:radial-gradient(1200px 600px at 15% -10%,#1a2440 0,transparent 55%),radial-gradient(1000px 700px at 110% 20%,#1c1440 0,transparent 50%),var(--bg);
 display:flex;align-items:center;justify-content:center;padding:24px}
.wrap{width:100%;max-width:400px}
.brand{display:flex;align-items:center;gap:12px;margin:0 0 22px 2px}
.logo{width:40px;height:40px;border-radius:11px;background:linear-gradient(135deg,var(--accent),var(--accent2));
 display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;color:#fff;box-shadow:0 8px 24px rgba(91,140,255,.35)}
.brand h1{font-size:19px;margin:0;letter-spacing:.2px}
.brand p{margin:2px 0 0;font-size:12.5px;color:var(--muted)}
.card{background:linear-gradient(180deg,rgba(255,255,255,.03),rgba(255,255,255,0)),var(--card);
 border:1px solid var(--line);border-radius:16px;padding:26px 24px;box-shadow:0 24px 60px rgba(0,0,0,.45)}
.card h2{margin:0 0 4px;font-size:17px}
.sub{margin:0 0 20px;font-size:13px;color:var(--muted)}
label{display:block;font-size:12.5px;color:var(--muted);margin:0 0 6px}
.field{margin-bottom:15px}
input{width:100%;padding:11px 13px;background:#0c122a;border:1px solid var(--line);border-radius:10px;
 color:var(--fg);font-size:14.5px;outline:none;transition:border-color .15s,box-shadow .15s}
input:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(91,140,255,.18)}
button{width:100%;margin-top:6px;padding:12px;border:0;border-radius:10px;cursor:pointer;font-size:15px;font-weight:650;color:#fff;
 background:linear-gradient(135deg,var(--accent),var(--accent2));box-shadow:0 10px 24px rgba(91,140,255,.32);transition:transform .06s,filter .15s}
button:hover{filter:brightness(1.06)}button:active{transform:translateY(1px)}
.err{background:rgba(255,107,125,.1);border:1px solid rgba(255,107,125,.35);color:var(--err);
 font-size:13px;padding:9px 12px;border-radius:9px;margin:0 0 16px}
.foot{margin:18px 2px 0;font-size:11.5px;color:var(--muted);text-align:center}
</style></head><body><div class="wrap">
<div class="brand"><div class="logo">AI</div><div><h1>AI Watch</h1><p>Watch review portal</p></div></div>
<form class="card" method="POST" action="/login">
<h2>Sign in</h2><p class="sub">Restricted access — sign in to continue.</p>
${error ? `<div class="err">Incorrect username or password.</div>` : ""}
<input type="hidden" name="next" value="${nx}">
<div class="field"><label for="u">Username</label>
<input id="u" name="user" autocomplete="username" autofocus spellcheck="false" required></div>
<div class="field"><label for="p">Password</label>
<input id="p" name="password" type="password" autocomplete="current-password" required></div>
<button type="submit">Sign in</button>
</form>
<div class="foot">${esc(SITE_NAME)} · secure session</div>
</div></body></html>`);
}


// --- Console admin : HTTP Basic Auth (indépendant du portail AUTH global) ---
function adminOK(req) {
  const pass = adminPass();
  if (!pass) return false;                          // pas de mot de passe (ou celui d'exemple) -> console fermée
  const user = process.env.ADMIN_USER || "admin";
  const m = /^Basic\s+(.+)$/i.exec(req.headers["authorization"] || "");
  if (!m) return false;
  let dec = ""; try { dec = Buffer.from(m[1], "base64").toString("utf8"); } catch (e) { return false; }
  const i = dec.indexOf(":");
  if (i < 0) return false;
  const userOK = memeTexte(dec.slice(0, i), user), passOK = memeTexte(dec.slice(i + 1), pass);
  return userOK && passOK;
}
// Comparaison à temps constant : on compare des empreintes de même longueur, pour ne
// rien laisser deviner du mot de passe par le temps de réponse.
function memeTexte(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}
// Mot de passe de la console : vide = console fermée ; la valeur d'exemple de .env.example
// est refusée, pour qu'une installation copiée telle quelle n'ouvre pas la console à tous.
const MDP_EXEMPLE = "change-me";
function adminPass() {
  const pass = process.env.ADMIN_PASS || "";
  return pass === MDP_EXEMPLE ? "" : pass;
}
function adminChallenge(res) {
  res.writeHead(401, { "www-authenticate": 'Basic realm="Constellation Console", charset="UTF-8"', "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
  res.end("Authentification requise");
}

module.exports = { adminPass, memeTexte, AUTH_ON, AUTH_USER, adminChallenge, adminOK, cookieClear, cookieSet, loginPage, redirect, safeNext, validToken, verifyPassword };
