"use strict";
// Proposition d'axes au formulaire : Claude Code, Groq ou Anthropic, sinon un découpage sans modèle.
const execFile = require("child_process").execFile;
const path = require("path");

// --- Suggestion d'axes -------------------------------------------------------
// Déduit des axes du sujet SANS LLM : découpe la description en sous-thèmes.
function fallbackAxes(desc) {
  const raw = String(desc || "").replace(/^[^:]{0,40}:\s*/, "");            // enlève un "les news de :" éventuel
  const strip = s => s.replace(/^\s*(l'|le |la |les |des |du |de la |de l'|d'|the )/i, "").trim();
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  let parts = raw.split(/,| et | ou |;|·|\/|\n/).map(s => strip(s.trim()))
    .filter(s => s && s.length > 1 && !/^(etc\.?|…|\.\.\.)$/i.test(s));
  let axes = parts.slice(0, 6).map(s => ({ name: cap(s), desc: "" }));
  if (axes.length <= 1) {                                                     // sujet unique -> sous-angles génériques
    const topic = (axes[0] ? axes[0].name : cap(strip(raw)) || "ce sujet").toLowerCase();
    axes = [
      { name: "Nouveautés & annonces", desc: `Ce qui vient de sortir autour de ${topic}.` },
      { name: "Acteurs & références", desc: "Qui compte, qui fait autorité." },
      { name: "Tendances de fond", desc: "Les dynamiques qui se dessinent." },
      { name: "Analyses & débats", desc: "Points de vue, controverses, décryptages." }
    ];
  }
  return axes;
}
function axesPrompt(desc, existing, count) {
  let p = `Tu prépares une veille sur : "${desc}".\n`
    + `CHERCHE EN LIGNE l'actualité et le paysage récent de ce sujet (acteurs, tendances, sous-thèmes qui bougent), puis appuie-toi sur ce que tu trouves réellement.\n`;
  if (existing && existing.length)
    p += `Axes DÉJÀ retenus (n'en propose AUCUN de similaire) : ${existing.join(" · ")}.\n`
       + `Propose ${count === 1 ? "UN nouvel axe distinct et complémentaire" : count + " nouveaux axes distincts et complémentaires"}.\n`;
  else
    p += `Propose ${count} axes de suivi distincts, concrets et non redondants (un axe = un sous-thème précis, ancré dans ce que tu as trouvé).\n`;
  p += `Chaque axe : un "name" court (2-5 mots), un "desc" d'une phrase (EN FRANÇAIS) qui dit ce qui compte sur cet axe, et une "freshness" parmi "48h" | "semaine" | "mois" | "annee" | "tout" = jusqu'où remonter sur CET axe selon son rythme réel (axe très actif → 48h ou semaine ; axe lent / de niche → mois, annee). Différencie : ne mets pas la même valeur partout. Aucun nombre de trouvailles à viser : la chasse est tenue par un budget d'effort, pas par un quota.\n`
     + `Termine IMPÉRATIVEMENT ta réponse par une ligne "===AXES===" suivie UNIQUEMENT de ce JSON : {"axes":[{"name":"...","desc":"...","freshness":"semaine"}]}`;
  return p;
}
// Extraction robuste du JSON (la recherche web interdit response_format, la sortie contient du texte + citations).
function extractJSON(s) {
  s = String(s || "");
  const mk = s.lastIndexOf("===AXES===");
  if (mk >= 0) s = s.slice(mk + 10);
  const m = s.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch (e) {} }
  const starts = []; for (let i = 0; i < s.length; i++) if (s[i] === "{") starts.push(i);
  for (const st of starts) for (let en = s.length; en > st; en--) if (s[en - 1] === "}") {
    try { return JSON.parse(s.slice(st, en)); } catch (e) {}
  }
  throw new Error("no json");
}
function parseAxes(txt) {
  const parsed = extractJSON(txt);
  const FRESH = ["48h", "semaine", "mois", "annee", "tout"];
  const axes = (parsed.axes || []).filter(a => a && a.name)
    .map(a => ({ name: String(a.name).slice(0, 80), desc: String(a.desc || "").slice(0, 220),
                 freshness: FRESH.includes(a.freshness) ? a.freshness : "" }));
  if (!axes.length) throw new Error("empty");
  return axes.slice(0, 6);
}
// Claude Code backend (abo Max, WebSearch intégré, zéro clé API). Piloté en headless `claude -p`.
function claudePrompt(desc, existing, count) {
  let p = `Utilise IMPERATIVEMENT l'outil WebSearch pour te renseigner sur l'actualite et le paysage recent du sujet d'une veille : "${desc}". Fais au moins une recherche web reelle.\n`;
  if (existing && existing.length)
    p += `Axes deja retenus (n'en propose AUCUN de similaire) : ${existing.join(" · ")}. Propose ${count === 1 ? "UN nouvel axe distinct et complementaire" : count + " nouveaux axes distincts et complementaires"}.\n`;
  else
    p += `Propose ${count} axes de veille distincts, concrets et non redondants, ancres dans ce que tu as trouve.\n`;
  p += `Chaque axe : un "name" court (2-5 mots), un "desc" d'une phrase (FRANCAIS) qui dit ce qui compte sur cet axe, et une "freshness" parmi "48h" | "semaine" | "mois" | "annee" | "tout" = jusqu'ou remonter sur CET axe selon son rythme reel (axe tres actif -> 48h/semaine ; axe lent ou de niche -> mois, annee ; differencie, pas la meme valeur partout). Aucun nombre de trouvailles a viser : la chasse est tenue par un budget d'effort, pas par un quota.\n`
     + `Reponds A LA FIN uniquement avec ce JSON (rien apres) : {"axes":[{"name":"...","desc":"...","freshness":"semaine"}]}`;
  return p;
}
function claudeAxes(desc, opts) {
  opts = opts || {};
  const existing = opts.existing || [], count = opts.count || 5;
  const env = Object.assign({}, process.env,
    { CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR || path.join(require("os").homedir(), ".claude") });
  const model = process.env.CLAUDE_MODEL || "claude-haiku-4-5";
  return new Promise((resolve, reject) => {
    execFile("claude",
      ["-p", claudePrompt(desc, existing, count), "--model", model, "--allowedTools", "WebSearch", "--output-format", "json"],
      { env, timeout: 150000, maxBuffer: 20 * 1024 * 1024, cwd: "/tmp" },
      (err, stdout) => {
        if (err && !stdout) return reject(new Error("claude " + (err.message || "")));
        try {
          const outer = JSON.parse(stdout);
          if (outer.is_error) return reject(new Error("claude result error"));
          resolve(parseAxes(outer.result || "").slice(0, count));
        } catch (e) { reject(e); }
      });
  });
}
// Groq (OpenAI-compatible). search=true -> recherche web intégrée (browser_search, gpt-oss, powered by Exa).
async function groqAxes(desc, key, opts) {
  opts = opts || {};
  const existing = opts.existing || [], count = opts.count || 5, search = opts.search !== false;
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  const body = { model, messages: [{ role: "user", content: axesPrompt(desc, existing, count) }], top_p: 1 };
  if (search) { body.tools = [{ type: "browser_search" }]; body.tool_choice = "required"; body.temperature = 1; body.max_completion_tokens = 4096; }
  else { body.response_format = { type: "json_object" }; body.temperature = 0.5; body.max_tokens = 800; }
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST", headers: { "content-type": "application/json", "authorization": "Bearer " + key },
    body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error("groq " + r.status);
  const j = await r.json();
  return parseAxes(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content).slice(0, count);
}
// Anthropic (secours, sans recherche web).
async function anthropicAxes(desc, key, opts) {
  opts = opts || {};
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5", max_tokens: 700, messages: [{ role: "user", content: axesPrompt(desc, opts.existing || [], opts.count || 5) }] })
  });
  if (!r.ok) throw new Error("anthropic " + r.status);
  const j = await r.json();
  return parseAxes((j.content && j.content[0] && j.content[0].text) || "").slice(0, opts.count || 5);
}


module.exports = { anthropicAxes, claudeAxes, fallbackAxes, groqAxes };
