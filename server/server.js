"use strict";
// Constellation — site web : formulaire de profil, notation, carte 3D, console. Node natif, zéro dépendance.
// Chaque run = /data/runs/<id>/{findings.json,meta.json,config.json}. URL = /r/<id>/.
// Annotations partagées dans /data/annotations.json, structurées run -> fid -> user -> {score,comment,ts}.
// Portail de connexion intégré (page brandée + cookie de session signé HMAC, mot de passe scrypt).
// Les briques vivent dans lib/ (une par sujet) ; ce fichier ne garde que les routes.
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { adminPass, AUTH_ON, AUTH_USER, adminChallenge, adminOK, cookieClear, cookieSet, loginPage, redirect, safeNext, validToken, verifyPassword } = require("./lib/auth");
const { anthropicAxes, claudeAxes, fallbackAxes, groqAxes } = require("./lib/axes");
const { ANN, DEMO_DATA, OWNERS, PORT, PUB, ROOT, RUNS, VENDOR } = require("./lib/config");
const { allowSend, emailCodes, saveCodes, sendCode, sendDirect, sendReadyEmail } = require("./lib/mail");
const { landing, sendFile } = require("./lib/pages");
const { REPORT_TO, SIGNALEMENTS, htmlSignalement, pageSignalements, signalementAutorise } = require("./lib/reports");
const { accountByEmail, accountByOwner, acctClear, acctCookie, compteDuOwner, currentOwner, deriveArtifacts, hashPw, listOwners, listRuns, mirrorSilo, ownerProfile, runMeta, saveAccount, verifiedEmails, verifyPw } = require("./lib/store");
const { SLUG, loadJSON, parseForm, saveJSON, send } = require("./lib/util");

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const p = u.pathname;
  if (p.startsWith("/api/")) console.log(new Date().toISOString(), req.method, p);   // trace requêtes API

  // --- Portail de connexion ---
  if (AUTH_ON) {
    if (p === "/login") {
      if (req.method === "GET") { loginPage(res, 200, safeNext(u.searchParams.get("next")), false); return; }
      if (req.method === "POST") {
        parseForm(req, f => {
          const next = safeNext(f.next);
          if (String(f.user || "") === AUTH_USER && verifyPassword(f.password || "")) redirect(res, next, cookieSet());
          else loginPage(res, 401, next, true);
        });
        return;
      }
      send(res, 405, "text/plain", "method not allowed"); return;
    }
    if (p === "/logout") { redirect(res, "/login", cookieClear()); return; }
    if (!validToken(req)) {
      if (p.startsWith("/api/")) { send(res, 401, "application/json", '{"error":"auth required"}'); return; }
      redirect(res, "/login?next=" + encodeURIComponent(p + (u.search || ""))); return;
    }
  }

  // --- Wizard de profil (page) ---
  // /profil et /profil/<étape> pointent tous vers wizard.html (routage SPA côté client) :
  // sans ça, rafraîchir ou ouvrir un lien direct d'étape renvoyait un 404.
  if (p === "/wizard" || p === "/wizard/" || p === "/setup-profile" || p === "/setup-profile/"
      || p === "/profil" || p === "/profil/" || p.startsWith("/profil/")) {
    sendFile(res, path.join(PUB, "wizard.html"), "text/html; charset=utf-8"); return;
  }

  // --- API owners / profils (admin only) ---
  if (p === "/api/owners" && req.method === "GET") {
    if (!adminOK(req)) { send(res, 401, "application/json", '{"error":"admin only"}'); return; }
    send(res, 200, "application/json", JSON.stringify(listOwners().map(o => {
      const pr = ownerProfile(o) || {};
      return { owner: o, title: pr.title || o, updated: pr.updated || "" };
    })));
    return;
  }
  // --- Vérification email : envoi du code ---
  if (p === "/api/send-code" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on("end", async () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { send(res, 400, "application/json", '{"error":"email invalide"}'); return; }
      const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
      const gate = allowSend(email, ip);
      if (!gate.ok) { send(res, 429, "application/json", JSON.stringify({ error: gate.ip ? "trop de demandes, réessaie plus tard" : "attends un instant avant de redemander un code", wait: gate.wait })); return; }
      const code = String(crypto.randomInt(100000, 1000000));
      emailCodes[email] = { code, exp: Date.now() + 10 * 60 * 1000 };
      saveCodes();
      try {
        const voie = await sendCode(email, code);
        send(res, 200, "application/json", JSON.stringify({ ok: true, voie }));
      } catch (e) {
        send(res, 500, "application/json", JSON.stringify({ error: "envoi impossible", detail: String(e.message || e).slice(0, 140) }));
      }
    });
    return;
  }
  // --- Notification « veille prête » (pipeline, admin only) ---
  if (p === "/api/notify-ready" && req.method === "POST") {
    if (!adminOK(req)) { send(res, 401, "application/json", '{"error":"admin only"}'); return; }
    let b = ""; req.on("data", c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on("end", async () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const email = String(body.email || "").trim();
      const url = String(body.url || "").trim();
      if (!email || !url) { send(res, 400, "application/json", '{"error":"email et url requis"}'); return; }
      try {
        await sendReadyEmail(email, String(body.name || "").trim(), url);
        console.log("[notify-ready] envoyé à " + email + " -> " + url);
        send(res, 200, "application/json", '{"ok":true}');
      } catch (e) {
        send(res, 500, "application/json", JSON.stringify({ error: "envoi impossible", detail: String(e.message || e).slice(0, 140) }));
      }
    });
    return;
  }

  // --- Vérification email : vérif du code ---
  // --- Une REPONSE vaut confirmation (webhook entrant de Brevo) ---
  // --- Entrer sans mot de passe : l'email confirme SUFFIT ---
  // Le lien d'activation (ou une réponse) a déjà prouve que la personne
  // contrôle l'adresse. Exiger un mot de passe en plus n'ajoute aucune preuve,
  // et donne un secret de plus a perdre.
  if (p === "/api/entrer" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on("end", () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const email = String(body.email || "").trim().toLowerCase();
      const nom = String(body.name || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { send(res, 400, "application/json", '{"error":"email invalide"}'); return; }
      const v = verifiedEmails[email];
      if (!(v && v > Date.now())) { send(res, 403, "application/json", '{"error":"email non vérifié"}'); return; }
      const compte = accountByEmail(email);
      try {
        if (compte) {
          delete verifiedEmails[email];
          console.log("[entrer] connexion " + email + " owner=" + compte.owner);
          res.writeHead(200, { "content-type": "application/json", "set-cookie": acctCookie(compte.owner), "cache-control": "no-store" });
          res.end(JSON.stringify({ ok: true, owner: compte.owner, name: compte.name || "", nouveau: false }));
          return;
        }
        if (!nom) { send(res, 400, "application/json", '{"error":"nom requis"}'); return; }
        const owner = SLUG(email);
        const today = new Date().toISOString().slice(0, 10);
        saveAccount({ email, owner, name: nom, passHash: null, verified: true, created: today });
        delete verifiedEmails[email];
        console.log("[entrer] creation owner=" + owner + " email=" + email);
        res.writeHead(200, { "content-type": "application/json", "set-cookie": acctCookie(owner), "cache-control": "no-store" });
        res.end(JSON.stringify({ ok: true, owner, name: nom, nouveau: true }));
      } catch (e) {
        send(res, 500, "application/json", JSON.stringify({ error: String(e.message || e).slice(0, 140) }));
      }
    });
    return;
  }

  // --- Le LIEN d'activation du mail ---
  if (p === "/api/activer" && req.method === "GET") {
    const email = String(u.searchParams.get("e") || "").trim().toLowerCase();
    const t = String(u.searchParams.get("t") || "").trim();
    const rec = emailCodes[email];
    const ok = !!(rec && rec.code === t && Date.now() < rec.exp);
    if (ok) { delete emailCodes[email]; saveCodes(); verifiedEmails[email] = Date.now() + 30 * 60 * 1000;
              console.log("[activer] " + email); }
    // On ne renvoie pas vers « un autre onglet » : le parcours REPREND ici.
    const dest = "/?active=" + (ok ? "1" : "0") + "&e=" + encodeURIComponent(email);
    res.writeHead(302, { "location": dest, "cache-control": "no-store" });
    res.end();
    return;
  }

  if (p === "/api/inbound-reply" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 5e6) req.destroy(); });
    req.on("end", () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const items = Array.isArray(body.items) ? body.items : [body];
      const vus = [];
      for (const it of items) {
        const f = (it && it.from) || {};
        const addr = String(f.address || f.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) continue;
        // On ne confirme que ce qui a été demande : sans code en attente pour
        // cette adresse, une réponse ne prouve rien qu'on ait sollicite.
        if (!emailCodes[addr]) continue;
        delete emailCodes[addr]; saveCodes();
        verifiedEmails[addr] = Date.now() + 30 * 60 * 1000;
        vus.push(addr);
      }
      if (vus.length) console.log("[inbound-reply] confirme par reponse : " + vus.join(", "));
      send(res, 200, "application/json", JSON.stringify({ ok: true, confirmes: vus.length }));
    });
    return;
  }

  // --- Le front demande si l'email a été confirme entre-temps (par réponse) ---
  if (p === "/api/email-confirme" && req.method === "GET") {
    const email = String((u.searchParams.get("email") || "")).trim().toLowerCase();
    const v = verifiedEmails[email];
    send(res, 200, "application/json", JSON.stringify({ ok: !!(v && v > Date.now()) }));
    return;
  }

  if (p === "/api/verify-code" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on("end", () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const email = String(body.email || "").trim().toLowerCase();
      const code = String(body.code || "").trim();
      const rec = emailCodes[email];
      const ok = !!(rec && rec.code === code && Date.now() < rec.exp);
      if (ok) { delete emailCodes[email]; saveCodes(); verifiedEmails[email] = Date.now() + 30 * 60 * 1000; }  // fenêtre de signup
      send(res, 200, "application/json", JSON.stringify({ ok }));
    });
    return;
  }

  // --- Comptes : création (signup) ---
  if (p === "/api/signup" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on("end", () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const name = String(body.name || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { send(res, 400, "application/json", '{"error":"email invalide"}'); return; }
      if (password.length < 8) { send(res, 400, "application/json", '{"error":"mot de passe trop court"}'); return; }
      if (!name) { send(res, 400, "application/json", '{"error":"nom requis"}'); return; }
      if (accountByEmail(email)) { send(res, 409, "application/json", '{"error":"exists"}'); return; }
      const v = verifiedEmails[email];
      if (!(v && v > Date.now())) { send(res, 403, "application/json", '{"error":"email non vérifié"}'); return; }
      const owner = SLUG(email);
      const today = new Date().toISOString().slice(0, 10);
      try {
        saveAccount({ email, owner, name, passHash: hashPw(password), verified: true, created: today });
        delete verifiedEmails[email];
        console.log("[signup] owner=" + owner + " email=" + email);
        res.writeHead(200, { "content-type": "application/json", "set-cookie": acctCookie(owner), "cache-control": "no-store" });
        res.end(JSON.stringify({ ok: true, owner, name }));
      } catch (e) { console.error("[signup] FAIL " + email + " " + (e.message || e)); send(res, 500, "application/json", '{"error":"création impossible"}'); }
    });
    return;
  }

  // --- Comptes : connexion (login) ---
  if (p === "/api/login" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on("end", () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const a = accountByEmail(email);
      if (!a || !verifyPw(password, a.passHash)) { send(res, 401, "application/json", '{"error":"identifiants invalides"}'); return; }
      res.writeHead(200, { "content-type": "application/json", "set-cookie": acctCookie(a.owner), "cache-control": "no-store" });
      res.end(JSON.stringify({ ok: true, owner: a.owner, name: a.name || "" }));
    });
    return;
  }

  // --- Comptes : mot de passe oublié (réinitialisation par code email) ---
  // Flux : le front demande d'abord un code via /api/send-code, puis poste ici
  // {email, code, password}. On vérifie le code (même réserve que verify-code),
  // l'existence du compte, on remplace le hash, et on ouvre une session.
  if (p === "/api/reset-password" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on("end", () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const email = String(body.email || "").trim().toLowerCase();
      const code = String(body.code || "").trim();
      const password = String(body.password || "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { send(res, 400, "application/json", '{"error":"email invalide"}'); return; }
      if (password.length < 8) { send(res, 400, "application/json", '{"error":"mot de passe trop court"}'); return; }
      const rec = emailCodes[email];
      if (!(rec && rec.code === code && Date.now() < rec.exp)) { send(res, 401, "application/json", '{"error":"code invalide ou expiré"}'); return; }
      const a = accountByEmail(email);
      if (!a) { send(res, 404, "application/json", '{"error":"aucun compte pour cet email"}'); return; }
      try {
        a.passHash = hashPw(password);
        saveAccount(a);
        delete emailCodes[email];
        saveCodes();
        console.log("[reset-password] owner=" + a.owner);
        res.writeHead(200, { "content-type": "application/json", "set-cookie": acctCookie(a.owner), "cache-control": "no-store" });
        res.end(JSON.stringify({ ok: true, owner: a.owner, name: a.name || "" }));
      } catch (e) { console.error("[reset-password] FAIL " + email + " " + (e.message || e)); send(res, 500, "application/json", '{"error":"réinitialisation impossible"}'); }
    });
    return;
  }

  // --- Comptes : déconnexion ---
  if (p === "/api/logout" && req.method === "POST") {
    res.writeHead(200, { "content-type": "application/json", "set-cookie": acctClear, "cache-control": "no-store" });
    res.end('{"ok":true}'); return;
  }

  // --- Comptes : qui suis-je (session courante) ---
  if (p === "/api/me" && req.method === "GET") {
    const owner = currentOwner(req);
    if (!owner) { send(res, 200, "application/json", '{"ok":false}'); return; }
    const a = accountByOwner(owner);
    if (!a) { send(res, 200, "application/json", '{"ok":false}'); return; }
    send(res, 200, "application/json", JSON.stringify({ ok: true, owner, email: a.email, name: a.name || "" }));
    return;
  }

  // --- Comptes : email déjà pris ? (bascule signup/login côté front) ---
  if (p === "/api/account-exists" && req.method === "GET") {
    const email = String(u.searchParams.get("email") || "").trim().toLowerCase();
    send(res, 200, "application/json", JSON.stringify({ exists: !!(email && accountByEmail(email)) }));
    return;
  }

  if (p === "/api/profile") {
    // Lecture : la session prime (son propre profil) ; sinon ?owner= réservé à l'admin.
    if (req.method === "GET") {
      const sess = currentOwner(req);
      const owner = sess || (adminOK(req) ? SLUG(u.searchParams.get("owner") || "") : "");
      if (!owner) { send(res, 401, "application/json", '{"error":"connexion requise"}'); return; }
      const pr = ownerProfile(owner);
      if (pr && pr.passHash) delete pr.passHash;   // jamais de hash renvoyé au client
      send(res, 200, "application/json", JSON.stringify(pr)); return;   // null si absent
    }
    if (req.method === "POST") {
      let b = ""; req.on("data", c => { b += c; if (b.length > 2e5) req.destroy(); });
      req.on("end", () => {
        let body; try { body = JSON.parse(b || "{}"); } catch (e) { send(res, 400, "application/json", '{"error":"invalid json"}'); return; }
        const prof = body.profile || {};
        // owner = compte connecté (sécurité : on n'écrase jamais le profil d'un autre).
        // L'admin peut viser un owner explicite pour éditer les profils de démo.
        const sess = currentOwner(req);
        const owner = sess || (adminOK(req) ? SLUG(body.owner || prof.title || "") : "");
        if (!owner) { send(res, 401, "application/json", '{"error":"connexion requise"}'); return; }
        if (!prof.title || !String(prof.title).trim()) { send(res, 400, "application/json", '{"error":"title required"}'); return; }
        const today = new Date().toISOString().slice(0, 10);
        prof.owner = owner; prof.updated = today;
        // Le mot de passe vit dans le COMPTE (pas dans le profil) : on ne le stocke jamais ici.
        delete prof.password;
        // Le hash éventuellement présent sur un ancien profil est laissé tel quel (compat), sinon absent.
        try {
          const { runConfig, profileMd, subjectMd, reglesAxes } = deriveArtifacts(owner, prof);
          // Le nom et le compte vivent dans les DEUX fichiers : le flux lit l'un ou
          // l'autre selon ce qu'il trouve, et une veille sans nom s'affiche en slug.
          const cptOwner = compteDuOwner(owner);
          if (!prof.nom) prof.nom = (prof.title && String(prof.title).trim()) || owner;
          if (cptOwner && !prof.compte) { prof.compte = cptOwner.compte; prof.compte_nom = cptOwner.compte_nom; }
          if (!runConfig.nom) runConfig.nom = prof.nom;
          if (cptOwner && !runConfig.compte) { runConfig.compte = cptOwner.compte; runConfig.compte_nom = cptOwner.compte_nom; }
          saveJSON(path.join(OWNERS, owner, "profile.json"), prof);
          saveJSON(path.join(OWNERS, owner, "run-config.json"), runConfig);
          fs.writeFileSync(path.join(OWNERS, owner, "profile.md"), profileMd);
          fs.writeFileSync(path.join(OWNERS, owner, "subject.md"), subjectMd);
          saveJSON(path.join(OWNERS, owner, "preferences", "regles-axes.json"), reglesAxes);
          // Le silo est le seul endroit ou la pipeline va chercher : y ecrire fait partie de l'enregistrement.
          const silo = mirrorSilo(owner, {
            "profile.json": JSON.stringify(prof, null, 2),
            "run-config.json": JSON.stringify(runConfig, null, 2),
            "profile.md": profileMd,
            "subject.md": subjectMd,
            "preferences/regles-axes.json": JSON.stringify(reglesAxes, null, 2)
          });
          if (!silo.ok) console.error("[profile] SILO NON ECRIT owner=" + owner + " — " + silo.raison);
          console.log("[profile] SAVED owner=" + owner + " title=" + (prof.title || "") + " email=" + (prof.email || "") + " verified=" + !!prof.emailVerified + " silo=" + (silo.ok ? silo.dir : "NON"));
          send(res, 200, "application/json", JSON.stringify({ ok: true, owner, updated: today, silo: !!silo.ok }));
        } catch (e) { console.error("[profile] WRITE FAILED owner=" + owner + " err=" + (e.message || e)); send(res, 500, "application/json", '{"error":"write failed"}'); }
      });
      return;
    }
    send(res, 405, "text/plain", "method not allowed"); return;
  }

  // --- API suggestion d'axes ---
  if (p === "/api/suggest-axes" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 1e5) req.destroy(); });
    req.on("end", async () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const desc = String(body.description || "").slice(0, 2000);
      const existing = Array.isArray(body.existing) ? body.existing.map(x => String(x).slice(0, 80)).filter(Boolean).slice(0, 12) : [];
      const count = Math.min(Math.max(parseInt(body.count, 10) || 5, 1), 6);
      let axes = null, source = "fallback";
      if (desc.trim()) {
        // Backend par défaut = Claude Code headless + WebSearch (abo Max, zéro clé).
        if (process.env.AXES_BACKEND !== "off") {
          try { axes = await claudeAxes(desc, { existing, count }); source = "claude+web"; } catch (e) { axes = null; }
        }
        // Secours si une clé est fournie (dév local hors serveur).
        if (!axes && process.env.GROQ_API_KEY) { try { axes = await groqAxes(desc, process.env.GROQ_API_KEY, { existing, count, search: true }); source = "groq+web"; } catch (e) { axes = null; } }
        if (!axes && process.env.ANTHROPIC_API_KEY) { try { axes = await anthropicAxes(desc, process.env.ANTHROPIC_API_KEY, { existing, count }); source = "anthropic"; } catch (e) { axes = null; } }
      }
      if (!axes) { axes = fallbackAxes(desc).slice(0, count); source = "fallback"; }
      send(res, 200, "application/json", JSON.stringify({ axes, source }));
    });
    return;
  }

  // --- API annotations ---
  if (p === "/api/annotations") {
    if (req.method === "GET") { const run = u.searchParams.get("run") || ""; send(res, 200, "application/json", JSON.stringify(loadJSON(ANN, {})[run] || {})); return; }
    if (req.method === "POST") {
      let b = ""; req.on("data", c => { b += c; if (b.length > 1e6) req.destroy(); });
      req.on("end", () => {
        try {
          const { run, fid, user, score, comment, form, source_score } = JSON.parse(b || "{}");
          if (!run || !fid || !user) { send(res, 400, "application/json", '{"error":"run/fid/user required"}'); return; }
          const db = loadJSON(ANN, {});
          db[run] = db[run] || {}; db[run][fid] = db[run][fid] || {};
          db[run][fid][String(user).slice(0, 80)] = {
            score: (typeof score === "number" && score >= 1 && score <= 10) ? score : null,
            comment: String(comment || "").slice(0, 4000),
            form: String(form || "").slice(0, 4000),
            source_score: (typeof source_score === "number" && source_score >= 1 && source_score <= 5) ? source_score : null,
            ts: new Date().toISOString()
          };
          saveJSON(ANN, db); send(res, 200, "application/json", '{"ok":true}');
        } catch (e) { send(res, 400, "application/json", '{"error":"invalid json"}'); }
      });
      return;
    }
    send(res, 405, "text/plain", "method not allowed"); return;
  }
  if (p === "/api/notation-terminee" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 5e6) req.destroy(); });
    req.on("end", () => {
      try {
        const o = JSON.parse(b || "{}");
        const id = String(o.run || "").replace(/[^a-zA-Z0-9._-]/g, "");
        const dir = path.join(RUNS, id);
        if (!id || !fs.existsSync(dir)) { send(res, 400, "application/json", '{"error":"run inconnu"}'); return; }
        const rec = { done: true, ts: new Date().toISOString(), barre_qualite: (typeof o.barre_qualite === "number" ? o.barre_qualite : null), notes: o.notes || {}, profil_prochaine_run: o.profil_prochaine_run || null };
        fs.writeFileSync(path.join(dir, "notation-terminee.json"), JSON.stringify(rec, null, 2));
        send(res, 200, "application/json", '{"ok":true}');
      } catch (e) { send(res, 400, "application/json", '{"error":"invalid json"}'); }
    });
    return;
  }

  if (p === "/api/export" && req.method === "GET") {
    const run = u.searchParams.get("run");
    const db = loadJSON(ANN, {});
    res.writeHead(200, { "content-type": "application/json", "content-disposition": "attachment; filename=annotations.json" });
    res.end(JSON.stringify(run ? (db[run] || {}) : db, null, 2)); return;
  }
  if (p === "/api/runs" && req.method === "GET") { send(res, 200, "application/json", JSON.stringify(listRuns().map(runMeta))); return; }

  // --- Signalement d'un bug / d'une remarque (ouvert a tous, sans compte) ---
  if (p === "/api/signalement" && req.method === "POST") {
    let b = ""; req.on("data", c => { b += c; if (b.length > 2e4) req.destroy(); });
    req.on("end", () => {
      let body; try { body = JSON.parse(b || "{}"); } catch (e) { body = {}; }
      const nom = String(body.nom || "").trim().slice(0, 80);
      const message = String(body.message || "").trim().slice(0, 4000);
      if (!nom || !message) { send(res, 400, "application/json", '{"error":"nom et message requis"}'); return; }
      const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
      if (!signalementAutorise(ip)) { send(res, 429, "application/json", '{"error":"trop de signalements"}'); return; }
      const ligne = {
        ts: new Date().toISOString(), nom, message,
        page:   String(body.page   || "").slice(0, 400),
        titre:  String(body.titre  || "").slice(0, 200),
        lang:   String(body.lang   || "").slice(0, 5),
        ecran:  String(body.ecran  || "").slice(0, 20),
        compte: String(body.compte || "").slice(0, 160),
        ua:     String(body.ua     || "").slice(0, 300),
        ip
      };
      try { fs.appendFileSync(SIGNALEMENTS, JSON.stringify(ligne) + "\n"); }
      catch (e) {
        console.error("[signalement] ecriture impossible : " + e.message);
        send(res, 500, "application/json", '{"error":"enregistrement impossible"}'); return;
      }
      console.log("[signalement] " + nom + " — " + ligne.page);
      send(res, 200, "application/json", '{"ok":true}');
      // Le mail part après la réponse : le testeur n'attend pas notre serveur de sortie.
      if (REPORT_TO) {
        sendDirect(REPORT_TO, "Signalement de " + nom + " — Constellation", htmlSignalement(ligne))
          .then(r => console.log("[signalement] mail -> " + REPORT_TO + " via " + r.mx))
          .catch(e => console.error("[signalement] mail impossible : " + e.message));
      }
    });
    return;
  }

  // --- Les signalements reçus (console admin) ---
  if (p === "/admin/signalements" || p === "/admin/signalements/") {
    if (!adminOK(req)) { adminChallenge(res); return; }
    pageSignalements(res); return;
  }

  // --- /m/<id>/ : ancienne mindmap autonome -> l'app intégrée (mindmap = écran d'accueil de /r/) ---
  const mm = p.match(/^\/m\/([^/]+)(\/.*)?$/);
  if (mm) {
    const id = mm[1]; // déjà encodé dans l'URL
    res.writeHead(302, { location: "/r/" + id + "/" + (u.search || ""), "cache-control": "no-store" });
    res.end(); return;
  }

  // --- graphe de findings : /g/<id>/ (design v3, Connected Papers) ---
  const mg = p.match(/^\/g\/([^/]+)(\/.*)?$/);
  if (mg) {
    const id = decodeURIComponent(mg[1]); const sub = mg[2] || "/";
    const dir = path.join(RUNS, id);
    if (sub === "/" || sub === "/index.html") { sendFile(res, path.join(PUB, "graph.html"), "text/html; charset=utf-8"); return; }
    if (sub === "/findings.json") { sendFile(res, path.join(dir, "findings.json"), req); return; }
    if (sub === "/links.json") { sendFile(res, path.join(dir, "links.json"), req); return; }
    send(res, 404, "text/plain", "404"); return;
  }

  // --- constellation par-run : /c/<id>/ (surface d évaluation Three.js, bundle self-contained) ---
  const mc = p.match(/^\/c\/([^/]+)(\/.*)?$/);
  if (mc) {
    const id = decodeURIComponent(mc[1]); const dir = path.join(RUNS, id);
    const rel = ((mc[2] || "/").replace(/^\//, "")) || "index.html";
    const target = rel === "index.html" ? "constellation.html" : rel;
    if (target === "constellation.html" || target === "constellation-data.json" || target.indexOf("vendor/") === 0) {
      const fp = path.join(dir, path.normalize(target));
      if (fp.indexOf(dir) === 0 && fs.existsSync(fp)) { sendFile(res, fp, req); return; }
    }
    send(res, 404, "text/plain", "404"); return;
  }

  // --- per-run static : /r/<id>/(index.html|findings.json|config.json) ---
  const mr = p.match(/^\/r\/([^/]+)(\/.*)?$/);
  if (mr) {
    const id = decodeURIComponent(mr[1]); const sub = mr[2] || "/";
    const dir = path.join(RUNS, id);
    if (sub === "/" || sub === "/index.html") { sendFile(res, path.join(PUB, "app.html"), "text/html; charset=utf-8"); return; }
    if (sub === "/findings.json") { sendFile(res, path.join(dir, "findings.json"), req); return; }
    if (sub === "/config.json") {
      const cfg = loadJSON(path.join(dir, "config.json"), { revealPeers: false });
      send(res, 200, "application/json", JSON.stringify({ revealPeers: !!cfg.revealPeers })); return;
    }
    if (sub === "/profile.json") {
      const pf = path.join(dir, "profile.json");
      if (!fs.existsSync(pf)) { send(res, 200, "application/json", "null"); return; }  // pas de profil -> bouton masqué
      sendFile(res, pf, req); return;
    }
    send(res, 404, "text/plain", "404"); return;
  }

  // --- Console admin (protégée) ---
  if (p === "/admin" || p === "/admin/") {
    if (!adminOK(req)) { adminChallenge(res); return; }
    landing(res); return;
  }

  // --- Racine = page produit (landing + wizard), PAS la console ---
  if (p === "/") { sendFile(res, path.join(PUB, "wizard.html"), "text/html; charset=utf-8"); return; }

  // --- static fallback ---
  let fp = path.join(PUB, path.normalize(p).replace(/^(\.\.[/\\])+/, ""));
  if (!fp.startsWith(PUB)) { send(res, 403, "text/plain", "forbidden"); return; }
  if (!fs.existsSync(fp)) {
    // three.js et la carte d'exemple n'existent qu'en un exemplaire dans le dépôt
    if (p.startsWith("/vendor/")) {
      const v = path.join(VENDOR, path.basename(p));
      if (path.dirname(path.normalize(p)) === "/vendor" && fs.existsSync(v)) fp = v;
    } else if (p === "/constellation-data.json" && fs.existsSync(DEMO_DATA)) fp = DEMO_DATA;
  }
  sendFile(res, fp, null, req);
});

if (process.env.ADMIN_PASS && !adminPass())
  console.warn("ADMIN_PASS vaut encore la valeur d'exemple : console /admin fermée. Choisissez un vrai mot de passe dans .env.");
server.listen(PORT, () => console.log("Constellation server on :" + PORT + " (data=" + ROOT + ", auth=" + (AUTH_ON ? "on" : "OFF") + ", admin=" + (adminPass() ? "on" : "OFF") + ")"));

