// Chaque script des pages (inline ou fichier de server/public) doit se lire sans erreur de syntaxe :
// une seule chaîne cassée suffit à rendre tout le formulaire muet.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const PUB = path.join(RACINE, "server", "public");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pages-"));

function verifier(code, module, nom) {
  const f = path.join(tmp, nom.replace(/[^\w.-]/g, "_") + (module ? ".mjs" : ".js"));
  fs.writeFileSync(f, code);
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { assert.fail(nom + " : " + String(e.stderr).split("\n").slice(0, 5).join(" ")); }
}

const pages = [path.join(RACINE, "viewer", "constellation.template.html")]
  .concat(fs.readdirSync(PUB).filter((f) => f.endsWith(".html")).map((f) => path.join(PUB, f)));

for (const page of pages) {
  test("scripts inline de " + path.basename(page), () => {
    const html = fs.readFileSync(page, "utf8");
    const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
    let m, i = 0;
    while ((m = re.exec(html))) {
      i++;
      if (/src=|importmap|json/.test(m[1]) || !m[2].trim()) continue;
      verifier(m[2], /module/.test(m[1]), path.basename(page) + "-" + i);
    }
  });
}

for (const f of fs.readdirSync(PUB).filter((f) => f.endsWith(".js"))) {
  test("fichier " + f, () => {
    const code = fs.readFileSync(path.join(PUB, f), "utf8");
    verifier(code, /\bimport\s.+from\s/.test(code), f);
  });
}

test("les pages ne pointent que vers des fichiers présents", () => {
  const html = fs.readFileSync(path.join(PUB, "wizard.html"), "utf8");
  for (const [, ref] of html.matchAll(/(?:src|href)="\/([\w.-]+\.(?:js|css))"/g)) {
    assert.ok(fs.existsSync(path.join(PUB, ref)), ref + " absent de server/public");
  }
});
