"use strict";
// Petits outils communs : fichiers JSON, échappement HTML, lecture des formulaires, réponses.
const fs = require("fs");
const path = require("path");

function parseForm(req, cb) {
  let b = ""; req.on("data", c => { b += c; if (b.length > 1e5) req.destroy(); });
  req.on("end", () => {
    const out = {};
    for (const kv of b.split("&")) {
      const i = kv.indexOf("="); if (i < 0) continue;
      try { out[decodeURIComponent(kv.slice(0, i).replace(/\+/g, " "))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " ")); } catch (e) {}
    }
    cb(out);
  });
}

const loadJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
const saveJSON = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));


const SLUG = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

const CT = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png" };

function send(res, code, ct, body) { res.writeHead(code, { "content-type": ct, "cache-control": "no-store" }); res.end(body); }

module.exports = { CT, SLUG, esc, loadJSON, parseForm, saveJSON, send };
