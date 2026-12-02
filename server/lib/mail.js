"use strict";
// Codes de vérification et envoi des mails : remise directe signée DKIM, Brevo en secours.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { PORT, ROOT, SITE_NAME } = require("./config");

// --- Vérification email (code OTP via Brevo) --------------------------------
/* Les codes vivaient en memoire : un redemarrage du service les tuait tous a la
   fois, et le visiteur se voyait refuser un code recu deux minutes plus tot. Ils
   sont poses sur disque, relus au demarrage, et les perimes ne reviennent pas. */
const CODES_FILE = path.join(ROOT, "email-codes.json");
const emailCodes = (() => {                       // email -> { code, exp }
  try {
    const brut = JSON.parse(fs.readFileSync(CODES_FILE, "utf-8"));
    const vivants = {}, now = Date.now();
    for (const [mail, rec] of Object.entries(brut)) if (rec && rec.exp > now) vivants[mail] = rec;
    return vivants;
  } catch (e) { return {}; }
})();
function saveCodes() {
  try { fs.writeFileSync(CODES_FILE, JSON.stringify(emailCodes)); } catch (e) {}
}
const sendGuard = { byEmail: {}, byIp: {} };  // anti-abus : cooldown email + plafond IP
function allowSend(email, ip) {
  const now = Date.now();
  const last = sendGuard.byEmail[email] || 0;
  if (now - last < 60 * 1000) return { ok: false, wait: Math.ceil((60000 - (now - last)) / 1000) };
  const hits = (sendGuard.byIp[ip] || []).filter(t => now - t < 3600 * 1000);
  if (hits.length >= 15) return { ok: false, wait: 0, ip: true };
  sendGuard.byEmail[email] = now; hits.push(now); sendGuard.byIp[ip] = hits;
  return { ok: true };
}
// --- Remise DIRECTE au serveur du destinataire ------------------------------
// Certaines passerelles (par exemple celles de grandes organisations) refusent les connexions des IP
// mutualisees des routeurs d'emails : le message est accepte par le routeur puis
// reste bloque en file ("deferred - connection timeout"), sans rebond, donc sans
// alerte. On remet donc nous-memes le message au MX du destinataire, signe DKIM,
// et le routeur ne sert plus que de secours.
const dns = require("dns").promises, net = require("net"), tls = require("tls");
let DKIM_KEY = process.env.DKIM_KEY || "";              // cle privee PEM
if (!DKIM_KEY && process.env.DKIM_KEY_FILE) {
  try { DKIM_KEY = fs.readFileSync(process.env.DKIM_KEY_FILE, "utf8"); }
  catch (e) { console.error("[dkim] cle illisible : " + (e.message || e)); }
}
const DKIM_SELECTOR = process.env.DKIM_SELECTOR || "default";
const MAIL_DOMAIN = (process.env.MAIL_FROM || "noreply@example.org").split("@")[1];
const HELO = process.env.SMTP_HELO || MAIL_DOMAIN;

const canonHeader = (n, v) => n.toLowerCase() + ":" + String(v).replace(/\r?\n/g, "").replace(/[ \t]+/g, " ").trim() + "\r\n";
function canonBody(b) {
  let s = b.replace(/\r?\n/g, "\r\n").split("\r\n").map(l => l.replace(/[ \t]+$/, "")).join("\r\n");
  s = s.replace(/(\r\n)+$/, "");
  return s + "\r\n";
}
function dkimSign(headers, body) {
  if (!DKIM_KEY) return null;
  const bh = crypto.createHash("sha256").update(canonBody(body)).digest("base64");
  const noms = ["from", "to", "subject", "date", "mime-version", "content-type"].filter(n => headers[n] != null);
  let sig = `v=1; a=rsa-sha256; c=relaxed/relaxed; d=${MAIL_DOMAIN}; s=${DKIM_SELECTOR}; `
          + `t=${Math.floor(Date.now() / 1000)}; h=${noms.join(":")}; bh=${bh}; b=`;
  const aSigner = noms.map(n => canonHeader(n, headers[n])).join("") + canonHeader("dkim-signature", sig);
  const b = crypto.createSign("RSA-SHA256").update(aSigner).sign(DKIM_KEY, "base64");
  return "DKIM-Signature: " + sig + b;
}
function dialogue(sock, attendu) {          // lit une reponse SMTP complete
  return new Promise((ok, ko) => {
    let buf = "";
    const fin = () => { sock.removeListener("data", onData); sock.removeListener("error", onErr); };
    const onData = d => {
      buf += d.toString();
      const lignes = buf.split(/\r?\n/).filter(Boolean);
      const last = lignes[lignes.length - 1] || "";
      if (!/^\d{3} /.test(last)) return;                       // reponse multi-lignes en cours
      fin();
      const code = parseInt(last.slice(0, 3), 10);
      if (attendu && !attendu.includes(code)) return ko(new Error("SMTP " + code + " : " + last));
      ok({ code, texte: buf });
    };
    const onErr = e => { fin(); ko(e); };
    sock.on("data", onData); sock.once("error", onErr);
  });
}
async function sendDirect(to, subject, html) {
  const domaine = String(to).split("@")[1];
  const mx = (await dns.resolveMx(domaine)).sort((a, b) => a.priority - b.priority);
  if (!mx.length) throw new Error("aucun MX pour " + domaine);
  const from = process.env.MAIL_FROM || "noreply@example.org";
  const nomAffiche = process.env.MAIL_FROM_NAME || SITE_NAME;
  // Un en-tete ne transporte que de l'ASCII : ce qui ne l'est pas s'encode (RFC 2047),
  // sinon l'accent arrive casse chez le destinataire.
  const enTete = t => /^[\x00-\x7F]*$/.test(t) ? t : "=?UTF-8?B?" + Buffer.from(t, "utf8").toString("base64") + "?=";
  const headers = {
    "from": `${enTete(nomAffiche)} <${from}>`, "to": to, "subject": enTete(subject),
    "date": new Date().toUTCString(), "mime-version": "1.0",
    "content-type": 'text/html; charset="utf-8"'
  };
  const body = html;
  const sig = dkimSign(headers, body);
  const brut = (sig ? sig + "\r\n" : "")
    + Object.entries(headers).map(([n, v]) => n.replace(/(^|-)([a-z])/g, (m, a, b) => a + b.toUpperCase()) + ": " + v).join("\r\n")
    + "\r\n\r\n" + body.replace(/\r?\n/g, "\r\n").replace(/\r\n\./g, "\r\n..");
  let derniere = null;
  for (const cible of mx.slice(0, 3)) {
    let sock;
    try {
      sock = net.createConnection({ host: cible.exchange, port: 25, timeout: 20000 });
      await new Promise((ok, ko) => { sock.once("connect", ok); sock.once("error", ko); sock.once("timeout", () => ko(new Error("timeout"))); });
      await dialogue(sock, [220]);
      sock.write(`EHLO ${HELO}\r\n`); const ehlo = await dialogue(sock, [250]);
      if (/STARTTLS/i.test(ehlo.texte)) {
        sock.write("STARTTLS\r\n"); await dialogue(sock, [220]);
        sock = tls.connect({ socket: sock, servername: cible.exchange, rejectUnauthorized: false });
        await new Promise((ok, ko) => { sock.once("secureConnect", ok); sock.once("error", ko); });
        sock.write(`EHLO ${HELO}\r\n`); await dialogue(sock, [250]);
      }
      sock.write(`MAIL FROM:<${from}>\r\n`); await dialogue(sock, [250]);
      sock.write(`RCPT TO:<${to}>\r\n`); await dialogue(sock, [250, 251]);
      sock.write("DATA\r\n"); await dialogue(sock, [354]);
      sock.write(brut + "\r\n.\r\n"); const fin = await dialogue(sock, [250]);
      sock.write("QUIT\r\n"); sock.end();
      return { ok: true, mx: cible.exchange, reponse: fin.texte.trim().slice(0, 120) };
    } catch (e) {
      derniere = e; try { sock && sock.destroy(); } catch (x) {}
    }
  }
  throw new Error("remise directe impossible : " + (derniere && derniere.message));
}

// Le produit est bilingue : le lecteur trouve sa langue dans le meme mail, l'anglais
// sous le francais, et le code une seule fois entre les deux — c'est lui qu'on vient chercher.
function lienActivation(email, code) {
  // Le jeton EST le code, porte par l'URL : rien de nouveau a stocker, et il
  // expire avec lui. Cliquer et repondre menent au meme endroit.
  return BASE_PUBLIQUE + "/api/activer?e=" + encodeURIComponent(email)
       + "&t=" + encodeURIComponent(code);
}

function htmlCode(code, email) {
  const lien = lienActivation(email || "", code);
  return `<div style="font-family:sans-serif;color:#181712;line-height:1.5">`
    + `<p style="margin:0 0 18px">Un seul geste pour confirmer que cette adresse est bien la tienne :</p>`
    + `<p style="margin:0 0 18px"><a href="${lien}" style="display:inline-block;background:#0b6b5f;color:#fff;text-decoration:none;padding:13px 22px;border-radius:8px;font-weight:600">Activer mon compte</a></p>`
    + `<p style="color:#8a857a;font-size:13px;margin:0 0 18px">Le lien expire dans 10 minutes. Si tu n'es pas à l'origine de cette demande, ignore cet email.</p>`
    + `<hr style="border:none;border-top:1px solid #e6e3dc;margin:22px 0">`
    + `<p style="margin:0 0 12px">One click to confirm this address is yours:</p>`
    + `<p style="margin:0 0 12px"><a href="${lien}" style="display:inline-block;background:#0b6b5f;color:#fff;text-decoration:none;padding:13px 22px;border-radius:8px;font-weight:600">Activate my account</a></p>`
    + `<p style="color:#8a857a;font-size:13px;margin:0">The link expires in 10 minutes.</p>`
    + `</div>`;
}
// Remise directe d'abord, routeur d'emails en secours : c'est la seule facon d'atteindre
// une boite dont la passerelle bloque les IP mutualisees des routeurs.
// Un refus TEMPORAIRE (4xx) n'est pas un echec : c'est presque toujours du greylisting —
// le serveur d'en face ecarte le premier contact d'une IP inconnue et attend qu'on repasse.
// On repasse donc, en tache de fond, et le message finit par entrer. Une fois le trio
// (notre IP, l'expediteur, le destinataire) memorise en face, les envois suivants passent tout de suite.
const RETENTATIVES_MS = [45000, 105000, 240000, 420000];
const SUJET_CODE = "Ton code de vérification · Your verification code";
async function sendCode(email, code) {
  const sujet = SUJET_CODE, html = htmlCode(code, email);
  try {
    const r = await sendDirect(email, sujet, html);
    console.log("[code] direct -> " + email + " via " + r.mx);
    return "direct";
  } catch (e) {
    const msg = String(e.message || e);
    const temporaire = /SMTP 4\d\d|timeout|ECONNRESET|ETIMEDOUT/i.test(msg);
    console.error("[code] direct " + (temporaire ? "differe" : "KO") + " pour " + email + " : " + msg);
    if (temporaire) {
      (async () => {
        for (const attente of RETENTATIVES_MS) {
          await new Promise(r => setTimeout(r, attente));
          try { const r = await sendDirect(email, sujet, html); console.log("[code] direct (retentative) -> " + email + " via " + r.mx); return; }
          catch (e2) { console.error("[code] retentative KO : " + (e2.message || e2)); }
        }
        try { await sendBrevoCode(email, code); console.log("[code] secours routeur apres retentatives -> " + email); } catch (e3) {}
      })();
      return "direct-differe";
    }
    await sendBrevoCode(email, code);
    console.log("[code] secours routeur -> " + email);
    return "routeur";
  }
}
// Repondre a ce message vaut confirmation : une reponse est le signal le plus
// fort qu'une boite mail sache lire, et elle prouve la meme chose que le code —
// que la personne controle l'adresse. Le code reste la voie principale : si la
// reponse ne parvient pas, personne n'est bloque.
const BASE_PUBLIQUE = process.env.BASE_PUBLIQUE || ("http://localhost:" + PORT);
const REPLY_ADDR = process.env.REPLY_ADDR || "verif@reply.example.org";

async function sendBrevoCode(email, code) {
  const key = process.env.BREVO_API_KEY;
  if (!key) throw new Error("BREVO_API_KEY manquante");
  const from = process.env.MAIL_FROM || "noreply@example.org";
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "content-type": "application/json", "api-key": key, "accept": "application/json" },
    body: JSON.stringify({
      sender: { name: process.env.MAIL_FROM_NAME || SITE_NAME, email: from },
      to: [{ email }],
      replyTo: { email: REPLY_ADDR, name: process.env.MAIL_FROM_NAME || SITE_NAME },
      subject: SUJET_CODE,
      htmlContent: htmlCode(code, email)
    })
  });
  if (!r.ok) throw new Error("brevo " + r.status + " " + (await r.text()).slice(0, 200));
}

// Notification « ta veille est prête » (appelée par le pipeline via /api/notify-ready).
async function sendReadyEmail(email, name, url) {
  const key = process.env.BREVO_API_KEY;
  if (!key) throw new Error("BREVO_API_KEY manquante");
  const from = process.env.MAIL_FROM || "noreply@example.org";
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "content-type": "application/json", "api-key": key, "accept": "application/json" },
    body: JSON.stringify({
      sender: { name: process.env.MAIL_FROM_NAME || SITE_NAME, email: from },
      to: [{ email }],
      subject: "Ta veille est prête",
      // Une version texte : un message HTML seul est un signal de courrier de masse,
      // et c'est ce qui a envoyé l'invitation du 26/08 en indésirables chez Yahoo.
      textContent: (name ? "Bonjour " + name + "," : "Bonjour,")
        + "\n\nTa veille est prête. Tu peux la consulter ici :\n" + url
        + "\n\nSur chaque fiche, tu peux mettre une note et un commentaire : c'est ce qui affine les prochaines éditions."
        + "\n\nVersion bêta. Tes retours sur la forme (lisibilité, mise en page, navigation) sont bienvenus : réponds simplement à cet email.\n",
      htmlContent: `<div style="font-family:sans-serif;color:#181712;line-height:1.55">`
        + `<p>${name ? "Bonjour " + name + "," : "Bonjour,"}</p>`
        + `<p>Ta veille est prête. Tu peux la consulter ici :</p>`
        + `<p><a href="${url}" style="display:inline-block;background:#0b6b5f;color:#ffffff;text-decoration:none;padding:11px 20px;border-radius:9px;font-weight:600">Ouvrir ma veille</a></p>`
        + `<p style="color:#57534a;font-size:14px">Sur chaque fiche, tu peux mettre une note et un commentaire — c'est ce qui affine les prochaines éditions.</p>`
        + `<p style="color:#8a857a;font-size:13px;border-top:1px solid #e7e3d8;padding-top:12px;margin-top:18px">`
        + `Version bêta — tes retours sur la <b>forme</b> (lisibilité, mise en page, navigation) sont bienvenus : réponds simplement à cet email.</p>`
        + `</div>`
    })
  });
  if (!r.ok) throw new Error("brevo " + r.status + " " + (await r.text()).slice(0, 200));
}


module.exports = { allowSend, emailCodes, saveCodes, sendCode, sendDirect, sendReadyEmail };
