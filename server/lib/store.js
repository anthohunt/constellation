"use strict";
// Comptes des lecteurs, propriétaires des veilles et leurs profils, runs publiées.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { OWNERS, ROOT, RUNS, SILO, SILO_GID, SILO_UID } = require("./config");
const { SLUG, loadJSON, saveJSON } = require("./util");

// --- Owners / profils -------------------------------------------------------

function listOwners() {
  try { return fs.readdirSync(OWNERS).filter(d => fs.existsSync(path.join(OWNERS, d, "profile.json"))); }
  catch (e) { return []; }
}
function ownerProfile(owner) { return loadJSON(path.join(OWNERS, owner, "profile.json"), null); }
// Recopie les artefacts que la pipeline lit dans le silo owner, avec les droits de l'agent
// (le conteneur ecrit en root ; sans chown, la run ne peut plus rien ecrire a cote).
function mirrorSilo(owner, files) {
  if (!SILO) return { ok: false, raison: "SILO non monte" };
  try {
    const dir = path.join(SILO, owner);
    for (const [rel, body] of Object.entries(files)) {
      const f = path.join(dir, rel);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, body);
      try { fs.chownSync(f, SILO_UID, SILO_GID); } catch (e) {}
    }
    for (const d of [dir, path.join(dir, "preferences")]) { try { fs.chownSync(d, SILO_UID, SILO_GID); } catch (e) {} }
    return { ok: true, dir };
  } catch (e) { return { ok: false, raison: e.message || String(e) }; }
}

// --- Comptes utilisateurs (auth email + mot de passe) ----------------------
// Un compte = une veille. Identité = email ; owner = SLUG(email) (unique).
const ACCOUNTS = path.join(ROOT, "accounts");
const acctFile = key => path.join(ACCOUNTS, SLUG(key) + ".json");
const accountByEmail = email => loadJSON(acctFile(email), null);          // fichier = SLUG(email).json
const accountByOwner = owner => loadJSON(path.join(ACCOUNTS, owner + ".json"), null); // owner === SLUG(email)
function saveAccount(a) { saveJSON(acctFile(a.email), a); }

// Secret de session comptes : env prioritaire, sinon persistant dans /data
// (indépendant de l'auth admin, qui elle peut rester OFF).
let ACCT_SECRET = process.env.SESSION_SECRET || "";
if (!ACCT_SECRET) {
  const sf = path.join(ROOT, ".session-secret");
  try { ACCT_SECRET = fs.readFileSync(sf, "utf8").trim(); } catch (e) {}
  if (!ACCT_SECRET) {
    ACCT_SECRET = crypto.randomBytes(32).toString("hex");
    try { fs.mkdirSync(ROOT, { recursive: true }); fs.writeFileSync(sf, ACCT_SECRET); } catch (e) {}
  }
}
const ACCT_COOKIE = "veille_acct", ACCT_MAXAGE = 60 * 24 * 3600;
const acctSign = v => crypto.createHmac("sha256", ACCT_SECRET).update(v).digest("hex");
function acctCookie(owner) {
  const payload = `${owner}|${Date.now() + ACCT_MAXAGE * 1000}`;
  const tok = Buffer.from(payload).toString("base64url") + "." + acctSign(payload);
  return `${ACCT_COOKIE}=${tok}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${ACCT_MAXAGE}`;
}
const acctClear = `${ACCT_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
function currentOwner(req) {
  const raw = (req.headers.cookie || "").split(/;\s*/).find(c => c.startsWith(ACCT_COOKIE + "="));
  if (!raw) return null;
  const token = raw.slice(ACCT_COOKIE.length + 1), dot = token.lastIndexOf(".");
  if (dot < 0) return null;
  let payload; try { payload = Buffer.from(token.slice(0, dot), "base64url").toString("utf8"); } catch (e) { return null; }
  const sig = token.slice(dot + 1), expc = acctSign(payload);
  if (sig.length !== expc.length) return null;
  try { if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expc))) return null; } catch (e) { return null; }
  const parts = payload.split("|");
  if (!(Number(parts[1]) > Date.now())) return null;
  return parts[0] || null;
}
function hashPw(pw) { const salt = crypto.randomBytes(16); return salt.toString("hex") + ":" + crypto.scryptSync(String(pw), salt, 32).toString("hex"); }
function verifyPw(pw, stored) {
  if (!stored || !String(stored).includes(":")) return false;
  const [sh, hh] = String(stored).split(":"); let salt, exp, got;
  try { salt = Buffer.from(sh, "hex"); exp = Buffer.from(hh, "hex"); } catch (e) { return false; }
  try { got = crypto.scryptSync(String(pw), salt, exp.length); } catch (e) { return false; }
  return got.length === exp.length && crypto.timingSafeEqual(got, exp);
}
// emails vérifiés récemment (autorise le signup) — en mémoire, courte durée
const verifiedEmails = {};

/** Le COMPTE proprietaire d'une veille — l'adresse inscrite sur la plateforme.
 *  Une veille appartient a un compte ; un compte en porte plusieurs. Le fichier
 *  de compte fait foi ; s'il n'existe pas (silo cree a la main hors plateforme),
 *  on rend null et l'appelant garde ce qui etait deja pose. */
function compteDuOwner(owner) {
  try {
    const a = JSON.parse(fs.readFileSync(path.join(ACCOUNTS, owner + ".json"), "utf8"));
    if (a && a.email) return { compte: a.email, compte_nom: a.name || a.email };
  } catch (e) { /* pas de compte pour cet owner : rien a poser */ }
  return null;
}

// Dérive les 3 artefacts pipeline (run-config.json, profile.md, subject.md) depuis l'état brut du wizard.
function deriveArtifacts(owner, p) {
  const today = new Date().toISOString().slice(0, 10);
  // Tout finding est ecrit en FR ET en EN : ce champ dit seulement dans quelle langue
  // la constellation s'ouvre par defaut, pas dans quelle langue on ecrit.
  const langCode = (p.language === "en") ? "en" : "fr";
  // Deux façons de chercher : une VEILLE suit un sujet et l'explique, une COLLECTE
  // ramène des éléments précis. Le mode commande le reste du brief.
  const mode = (p.mode === "collecte") ? "collecte" : "veille";
  // Le niveau du lecteur ne se demande plus : la façon dont il décrit son sujet le dit
  // déjà. L'aval doit lire l'absence, pas une valeur inventée.
  const fam = null;
  // Les types de sources ne se demandent plus : la chasse va ou il faut. Ne reste que
  // ce a quoi le lecteur tient, ecrit en clair.
  const S = (p.sources && typeof p.sources === "object") ? p.sources : { free:"" };
  const sourcesPref = String(S.free || "").trim();
  const F = (p.freshness && typeof p.freshness === "object") ? p.freshness : { choice:"", free:"" };
  const FR = {"48h":"dernières 48h","semaine":"cette semaine","mois":"ce mois","annee":"cette année","tout":"sans limite"};
  // Axes définis par l'utilisateur, avec fraîcheur PAR AXE (fallback : fraîcheur globale, sinon non précisé).
  // Un chasseur = son axe + sa fraicheur, rien d'autre : aucun quota de sortie ne se pose ici,
  // la chasse est tenue par un budget d'EFFORT (cf. skill veille-launch-researcher).
  const A = Array.isArray(p.axes) ? p.axes.filter(a => a && String(a.name || "").trim()) : [];
  const axFreshLabel = a => (a.fresh ? (FR[a.fresh] || a.fresh) : (F.choice ? (FR[F.choice] || F.choice) : "non précisé"));
  const axesConfig = A.map(a => ({ name: String(a.name).trim(), desc: String(a.desc || "").trim(), freshness: a.fresh || F.choice || "", sources: String(a.sources || "").trim() }));
  const axesList = A.map(a => `- **${String(a.name).trim()}**${a.desc ? ` — ${String(a.desc).trim()}` : ""} · fraîcheur : ${axFreshLabel(a)}${String(a.sources || "").trim() ? "\n  · sources tenues sur cet axe : " + String(a.sources).trim().split(/\n+/).map(x => x.trim()).filter(Boolean).join(" · ") : ""}`);
  const eventAnchor = F.free ? `Repère événementiel commun : « ${F.free} »` : "";

  // Un seul livrable : la constellation web. C'est elle qu'on lit et qu'on note ;
  // rien d'autre ne se demande, donc rien d'autre ne se declare.
  const deliverables = [{ format: "mindmap", mediums: ["web"], structure: "par axes", length: "n/a" }];
  const livrablesLabel = { mindmap: "constellation web" };

  // Le nom de la veille (watch) sert de cle aux fichiers d'accumulation (deck, memoire) :
  // il ne se renomme jamais tout seul, sinon la run suivante repart sans son historique.
  const ancien = (SILO ? loadJSON(path.join(SILO, owner, "run-config.json"), null) : null)
    || loadJSON(path.join(OWNERS, owner, "run-config.json"), null);
  const watch = (ancien && ancien.subject_default) ? ancien.subject_default : (SLUG(p.title || owner) || owner);

  const runConfig = {
    owner,
    email: p.email || "",
    deliverables,                                            // formats declares par le lecteur — la publication les assemble
    language: langCode,                                      // langue de LECTURE par defaut ; chaque finding est ecrit FR + EN
    mode,                                                    // "veille" (comprendre un sujet) | "collecte" (ramener des éléments)
    familiarity: fam,
    sources: { types: {}, free: sourcesPref },
    axes: axesConfig,                                        // un axe = son intention + sa fraicheur
    freshness: { choice: F.choice || "", free: F.free || "", byAxis: true },
    accumulation: "cumulative",                              // les livraisons s'empilent
    subject_default: watch,
    updated: today
  };

  // Regles par axe : au premier tour, la description que le lecteur a ecrite de son axe EST
  // la regle. La chasse exige qu'une requete ait vise chaque regle ; sans ce depart, aucune
  // premiere run ne peut passer sa verification. Le feedback les affine ensuite.
  const STOP = new Set(("alors aussi avec avoir cela cette celui chaque comme dans depuis deux dont elle entre etre faire fait leur leurs mais meme moins notre plus pour pres quand quelle quels sans selon sous sur tout tous toute toutes tres vers etc les des une aux qui que quoi ceux").split(" "));
  const motsCles = s => Array.from(new Set(String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w)))).slice(0, 6);
  // Ce que le feedback a induit d'une notation reelle prime : on ne SEME que les axes qui
  // n'ont encore aucune regle. Ecraser une regle induite ferait repartir la chasse a l'aveugle.
  const ancienRegles = (SILO ? loadJSON(path.join(SILO, owner, "preferences", "regles-axes.json"), null) : null)
    || loadJSON(path.join(OWNERS, owner, "preferences", "regles-axes.json"), null) || {};
  const axesRegles = Object.assign({}, (ancienRegles.axes && typeof ancienRegles.axes === "object") ? ancienRegles.axes : {});
  let semees = 0;
  for (const a of axesConfig) {
    if (Array.isArray(axesRegles[a.name]) && axesRegles[a.name].length) continue;
    semees++;
    axesRegles[a.name] = [{
      regle: a.desc || `Sur l'axe « ${a.name} », une piste monte si elle releve de ce que cet axe designe.`,
      sens: "cadre",
      mots_cles: motsCles(a.name + " " + a.desc),
      statut: "validee",
      preuve: { detail: "mots du lecteur, poses dans son profil — jamais induite d'un classement" },
      valide_le: today,
      valide_par: "profil (mots du lecteur)"
    }];
  }
  const reglesAxes = {
    watch,
    maj: semees ? today : (ancienRegles.maj || today),
    protocole: "une regle vient soit du profil (les mots du lecteur, au depart), soit du feedback (induite d'une notation reelle et gardee si elle retrouve les classements). Le profil ne remplace jamais une regle induite.",
    axes: axesRegles
  };

  const profileMd = `<!-- généré par le wizard veille le ${today} — owner: ${owner} -->
# Profil de veille — ${p.title || owner}

**Contact** : ${p.email || "(non fourni)"}
**Ce qu'on cherche** : ${mode === "collecte" ? "une COLLECTE — ramener des éléments précis, complets et vérifiables" : "une VEILLE — suivre un sujet dans la durée et en tirer ce qu'il faut retenir"}
**Profondeur technique** : elle se déduit de la description ci-dessous — c'est la façon dont le lecteur parle de son sujet qui dit à quel niveau lui écrire. Le ton reste clair dans tous les cas.

## De quoi parle cette veille
${p.description ? p.description : "(pas de description libre)"}

## Sources
${sourcesPref ? `Le lecteur tient à ces sources — les mettre devant, sans s'y limiter : ${sourcesPref}` : "Aucune source imposée : la chasse va où il faut."}

## Axes & fraîcheur (par axe)
${axesList.length ? axesList.join("\n") : "- (aucun axe défini — à générer à la création)"}${eventAnchor ? `\n\n${eventAnchor}` : ""}

## Livrables
${deliverables.map(d => `- ${livrablesLabel[d.format] || d.format} · ${d.structure} · ${d.mediums.join(", ")}`).join("\n")}
- Mode cumulatif : chaque livraison s'ajoute aux précédentes.
- Lecture par défaut en ${langCode.toUpperCase()} — chaque finding est écrit en français ET en anglais, la constellation bascule d'une langue à l'autre.
- Aucun volume cible : la chasse est tenue par un budget d'effort, pas par un nombre de findings ; tout ce qui est trouvé entre dans la constellation, le tri est humain.
`;
  const subjectMd = `<!-- brief de sourcing généré par le wizard le ${today} — owner: ${owner} -->
# Sujet de veille : ${p.title || owner}

## Mission / périmètre
${p.description ? p.description : "(à préciser)"}

${mode === "collecte" ? `## Ce qu'est une trouvaille
Un élément précis, pas un commentaire sur le domaine. Chaque trouvaille porte : ce que c'est (intitulé exact), qui la propose (nom de l'acteur, jamais un intermédiaire anonyme), où et quand, et le lien direct pour y accéder. Un champ manquant se dit — il ne s'invente pas. Une analyse du marché, une tendance, un chiffre global : hors sujet, quelle que soit sa qualité.

` : `## Ce qu'est une trouvaille
Un signal qui apprend quelque chose sur le sujet, expliqué pour être compris seul, avec sa source.

`}## Axes de chasse (définis par l'utilisateur) + fraîcheur par axe
${axesList.length ? axesList.join("\n") : "(aucun axe fourni — À GÉNÉRER automatiquement à partir du périmètre ci-dessus.)"}${eventAnchor ? `\n\n${eventAnchor}` : ""}

## Sources
${sourcesPref ? `À mettre devant, sans s'y limiter : ${sourcesPref}` : "Aucune source imposée — ratisser large, la qualité de la source se juge sur pièce."}

## Calibrage
- Profondeur technique : à déduire du périmètre ci-dessus (vocabulaire, angle, exclusions), jamais d'un curseur. Ton toujours clair.
- Écriture bilingue : chaque finding en français ET en anglais ; lecture par défaut en ${langCode.toUpperCase()}.
`;
  return { runConfig, profileMd, subjectMd, reglesAxes };
}


function listRuns() { try { return fs.readdirSync(RUNS).filter(d => fs.existsSync(path.join(RUNS, d, "findings.json"))); } catch (e) { return []; } }
function runMeta(id) {
  const m = loadJSON(path.join(RUNS, id, "meta.json"), {});
  const cfg = loadJSON(path.join(RUNS, id, "config.json"), { revealPeers: false });
  return { id, owner: m.owner || "", watch: m.watch || "", run: m.run || id, created: m.created || "", revealPeers: !!cfg.revealPeers };
}

module.exports = { accountByEmail, accountByOwner, acctClear, acctCookie, compteDuOwner, currentOwner, deriveArtifacts, hashPw, listOwners, listRuns, mirrorSilo, ownerProfile, runMeta, saveAccount, verifiedEmails, verifyPw };
