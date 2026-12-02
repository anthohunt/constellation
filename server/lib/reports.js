"use strict";
// Signalements des lecteurs : écrits d'abord sur disque, puis envoyés par mail si REPORT_TO est réglé.
const fs = require("fs");
const path = require("path");
const { ROOT } = require("./config");
const { esc, send } = require("./util");

// --- Signalements : le canal de retour des testeurs ---
// Le module cote page ne demande qu'un nom et un message ; tout le contexte (page exacte,
// langue, navigateur, taille d'ecran, compte connecte) arrive avec, sans être demande.
// Un signalement qui se perd est pire que pas de canal du tout : on écrit d'abord sur
// disque, la notification par mail n'est qu'un bonus qui a le droit d'échouer.
const SIGNALEMENTS = path.join(ROOT, "signalements.jsonl");
const REPORT_TO = (process.env.REPORT_TO || "").trim();
// Garde-fou par IP, pas un anti-spam : le canal reste ouvert sans compte, il ne doit
// simplement pas pouvoir servir de robinet.
const signalHist = {};
function signalementAutorise(ip) {
  const now = Date.now(), h = signalHist[ip] || (signalHist[ip] = []);
  while (h.length && now - h[0] > 3600e3) h.shift();
  if (h.length >= 20) return false;                          // 20 par heure
  if (h.length && now - h[h.length - 1] < 8000) return false; // 8 s entre deux
  h.push(now); return true;
}
function htmlSignalement(s) {
  const l = (k, v) => v ? `<tr><td style="color:#8a857a;padding:2px 12px 2px 0;white-space:nowrap">${esc(k)}</td><td>${esc(v)}</td></tr>` : "";
  return `<div style="font-family:sans-serif;color:#181712;line-height:1.5">`
    + `<p style="margin:0 0 10px"><strong>${esc(s.nom)}</strong> signale quelque chose.</p>`
    + `<blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #0d9488;background:#f6f4f0;white-space:pre-wrap">${esc(s.message)}</blockquote>`
    + `<table style="font-size:13px;border-collapse:collapse">`
    + l("page", s.page) + l("titre", s.titre) + l("langue", s.lang) + l("ecran", s.ecran)
    + l("compte", s.compte) + l("navigateur", s.ua) + l("quand", s.ts)
    + `</table></div>`;
}
function lireSignalements() {
  let brut = ""; try { brut = fs.readFileSync(SIGNALEMENTS, "utf8"); } catch (e) { return []; }
  return brut.split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } })
    .filter(Boolean).reverse();                               // le plus recent en haut
}
function pageSignalements(res) {
  const rows = lireSignalements().map(s => {
    const meta = [s.lang, s.ecran, s.compte].filter(Boolean).join(" · ");
    return `<article><header><strong>${esc(s.nom)}</strong>`
      + `<span class="q">${esc((s.ts || "").replace("T", " ").slice(0, 16))}</span></header>`
      + `<p class="msg">${esc(s.message)}</p>`
      + `<p class="ctx"><a href="${esc(s.page)}">${esc(s.page)}</a>${meta ? " — " + esc(meta) : ""}</p>`
      + `<p class="ua">${esc(s.ua || "")}</p></article>`;
  }).join("");
  send(res, 200, "text/html; charset=utf-8",
    `<!doctype html><meta charset="utf-8"><title>Signalements</title>`
    + `<style>body{font:15px/1.55 system-ui,sans-serif;max-width:780px;margin:44px auto;padding:0 20px;color:#222}`
    + `h1{font-size:22px;margin:0 0 4px}.sub{color:#888;font-size:13px;margin:0 0 26px}`
    + `article{border:1px solid #e6e3dc;border-radius:10px;padding:14px 16px;margin:0 0 14px;background:#fdfcfa}`
    + `header{display:flex;justify-content:space-between;align-items:baseline;gap:12px}`
    + `.q{color:#8a857a;font-size:12.5px;white-space:nowrap}`
    + `.msg{white-space:pre-wrap;margin:8px 0 10px}`
    + `.ctx{font-size:12.5px;color:#6f6a60;margin:0}.ctx a{color:#0f766e}`
    + `.ua{font-size:11px;color:#b3aea3;margin:4px 0 0;word-break:break-all}`
    + `a.back{color:#0f766e;font-weight:600;text-decoration:none;font-size:13px}</style>`
    + `<a class="back" href="/admin">&larr; Console</a>`
    + `<h1>Signalements</h1><p class="sub">${lireSignalements().length} message(s) — du plus recent au plus ancien.</p>`
    + (rows || `<p style="color:#888">Aucun signalement pour l'instant.</p>`));
}


module.exports = { REPORT_TO, SIGNALEMENTS, htmlSignalement, pageSignalements, signalementAutorise };
