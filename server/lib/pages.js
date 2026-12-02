"use strict";
// Fichiers statiques, extrait PostHog soumis au consentement, page des runs.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { listOwners, listRuns, ownerProfile, runMeta } = require("./store");
const { CT, esc, send } = require("./util");

// ── POSTHOG : analytics + session replay, derrière un bandeau de consentement ─
// Injecte dans TOUTE page HTML servie (home, wizard, constellations publiées et
// d évaluation) — sendFile est leur passage commun, donc une page nouvelle est
// instrumentee sans qu on y pense.
//
// RIEN NE PART SANS ACCORD : opt_out_capturing_by_default coupe la capture au
// chargement ; seul le clic sur « Accepter » appelle opt_in_capturing(). Le
// replay filme l ecran d un tiers — donnée personnelle, d ou le Cloud EU et le
// masquage des saisies.
//
// Sans POSTHOG_KEY, rien n est injecte : poser la clé suffit a tout activer.
const POSTHOG_KEY = process.env.POSTHOG_KEY || "";
const POSTHOG_HOST = process.env.POSTHOG_HOST || "https://eu.i.posthog.com";

function posthogSnippet() {
  if (!POSTHOG_KEY) return "";
  return `
<script>
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
posthog.init('${POSTHOG_KEY}', {
  api_host: '${POSTHOG_HOST}',
  person_profiles: 'identified_only',
  // Le coeur du dispositif : aucune capture, aucun replay, tant que le bandeau
  // n a pas recu un clic. Le choix est memorise par PostHog lui-meme.
  opt_out_capturing_by_default: true,
  session_recording: { maskAllInputs: true, maskTextSelector: '[data-ph-mask]' }
});
(function(){
  // Le bandeau. Il ne s affiche que si le choix n a jamais ete fait : PostHog
  // garde la reponse, donc un refus ne se redemande pas a chaque page.
  // Le choix se lit dans NOTRE marqueur, jamais dans has_opted_out_capturing() :
  // opt_out_capturing_by_default met ce dernier a true des le depart, sans que
  // personne ait rien choisi. S'y fier fait sauter le bandeau — et le bug est
  // intermittent, puisqu'il depend de la vitesse de chargement d'array.js.
  var CLE = 'ph-consent-constellation';
  function pret(){
    // Les demonstrations de la page d accueil sont ces memes pages, incrustees en
    // iframe. Un bandeau de consentement y apparaitrait PAR-DESSUS la demonstration,
    // en double avec celui de la page hote — qui est le seul a compter.
    try {
      var q0 = new URLSearchParams(location.search);
      if (q0.get('embed') === '1' || q0.get('face') === '1' || window.top !== window.self) return;
    } catch(e) { return; }
    var choix = null;
    try { choix = localStorage.getItem(CLE); } catch(e) {}
    if (choix === 'oui') { try { posthog.opt_in_capturing(); } catch(e) {} return; }
    if (choix === 'non') return;
    var d = document.createElement('div');
    d.id = 'ph-consent';
    d.setAttribute('role','dialog');
    d.setAttribute('aria-label','Mesure d audience');
    d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483000;'
      + 'display:flex;flex-wrap:wrap;align-items:center;gap:14px;'
      + 'padding:14px 18px calc(14px + env(safe-area-inset-bottom));'
      + 'background:#0e1626;color:#dfe7f5;border-top:1px solid #2b3b59;'
      + 'box-shadow:0 -10px 30px rgba(0,0,0,.45);'
      + 'font:400 13px/1.5 system-ui,-apple-system,Segoe UI,sans-serif';
    // Le produit est bilingue, ET la langue change en cours de visite : un bandeau
    // fige au chargement reste en francais sous une interface passee en anglais.
    // On le reecrit donc a chaque bascule de <html lang>.
    function remplir(){
    var en = (document.documentElement.lang || '').slice(0,2).toLowerCase() === 'en';
    d.innerHTML = '<span style="flex:1 1 260px;min-width:0">'
      + (en ? 'This page can record how you browse it (clicks, moves, scrolling) to improve '
            + 'the interface. The data stays in Europe and input fields are masked. '
            + '<a href="https://posthog.com/privacy" target="_blank" rel="noopener" '
            + 'style="color:#7fb0ff">Learn more</a>'
            : 'Cette page peut enregistrer votre navigation (clics, d&eacute;placements, '
            + 'd&eacute;filement) pour am&eacute;liorer l&rsquo;interface. Les donn&eacute;es '
            + 'restent en Europe et les champs de saisie sont masqu&eacute;s. '
            + '<a href="https://posthog.com/privacy" target="_blank" rel="noopener" '
            + 'style="color:#7fb0ff">En savoir plus</a>')
      + '</span>'
      + '<span style="display:flex;gap:9px;flex:0 0 auto">'
      + '<button id="ph-non" style="cursor:pointer;padding:10px 15px;border-radius:9px;min-height:44px;'
      + 'border:1px solid #3a4a66;background:transparent;color:#b9c8e4;font:600 12.5px system-ui">'
      + (en ? 'Decline' : 'Refuser') + '</button>'
      + '<button id="ph-oui" style="cursor:pointer;padding:10px 17px;border-radius:9px;min-height:44px;'
      + 'border:1px solid #2f6bd8;background:#2f6bd8;color:#fff;font:600 12.5px system-ui">'
      + (en ? 'Accept' : 'Accepter') + '</button>'
      + '</span>';
    brancher();
    }
    document.body.appendChild(d);
    // Le bandeau est en bas, en z-index maximal : sans precaution il recouvre la barre
    // d action de la page (le Suivant du questionnaire, les fleches de livraison de la
    // constellation) et rend le produit inutilisable — surtout sur telephone, ou il
    // mesure 154 px. Il annonce donc sa hauteur, et les barres fixes s en ecartent
    // avec calc(... + var(--ph-bandeau)).
    function mesurer(){ document.documentElement.style.setProperty('--ph-bandeau', d.offsetHeight + 'px'); }
    mesurer();
    if (window.ResizeObserver) { try { new ResizeObserver(mesurer).observe(d); } catch(e) {} }
    window.addEventListener('resize', mesurer);
    function garder(v){ try { localStorage.setItem(CLE, v); } catch(e) {} }
    function partir(){
      window.removeEventListener('resize', mesurer);
      if (obs) { try { obs.disconnect(); } catch(e) {} }
      document.documentElement.style.setProperty('--ph-bandeau', '0px');
      d.remove();
    }
    function brancher(){
      d.querySelector('#ph-oui').onclick = function(){ garder('oui'); try{posthog.opt_in_capturing();}catch(e){} partir(); };
      d.querySelector('#ph-non').onclick = function(){ garder('non'); try{posthog.opt_out_capturing();}catch(e){} partir(); };
    }
    var obs = null;
    remplir();
    mesurer();          // la premiere mesure portait sur un bandeau encore vide
    try {
      obs = new MutationObserver(function(){ remplir(); mesurer(); });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch(e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pret);
  else pret();
})();
</script>
`;
}

function injecterPosthog(html) {
  const sn = posthogSnippet();
  if (!sn) return html;
  const i = html.indexOf('</head>');
  if (i < 0) return html;                     // pas de <head> : on ne touche a rien
  return html.slice(0, i) + sn + html.slice(i);
}

function sendFile(res, fp, fallbackCT, req) {
  fs.readFile(fp, (e, d) => { if (e) { send(res, 404, "text/plain; charset=utf-8", "404"); return; }
    const ct = CT[path.extname(fp)] || fallbackCT || "application/octet-stream";
    // PostHog s injecte AVANT la compression, sinon le gzip porterait sur un
    // document qui ne contient pas le snippet.
    if (/text\/html/.test(ct) && POSTHOG_KEY) {
      const h = injecterPosthog(d.toString("utf8"));
      d = Buffer.from(h, "utf8");
    }
    const head = { "content-type": ct, "cache-control": "no-store, must-revalidate" };
    // compression a la volée : un bundle de constellation passe de ~950 Ko a ~270 Ko,
    // et les modules Three.js de 2,1 Mo a environ 500 Ko.
    const ae = String((req && req.headers && req.headers["accept-encoding"]) || "");
    const compressible = /json|text|javascript|svg/.test(ct);
    if (compressible && d.length > 4096 && ae.indexOf("gzip") !== -1) {
      zlib.gzip(d, (err, gz) => {
        if (err) { res.writeHead(200, head); res.end(d); return; }
        head["content-encoding"] = "gzip";
        head["vary"] = "accept-encoding";
        res.writeHead(200, head); res.end(gz);
      });
      return;
    }
    res.writeHead(200, head); res.end(d); })
}


function landing(res) {
  const rows = listRuns().map(runMeta).sort((a, b) => (b.created || "").localeCompare(a.created || "")).map(r =>
    `<li><a href="/r/${encodeURIComponent(r.id)}/">${esc(r.owner || r.id)}</a>` +
    `<span class="meta">${esc(r.watch)} · ${esc(r.run)} · ${r.revealPeers ? "peer reviews visible" : "blind"}</span></li>`).join("");
  const profs = listOwners().map(o => { const pr = ownerProfile(o) || {}; return { o, title: pr.title || o, updated: pr.updated || "" }; })
    .sort((a, b) => (b.updated || "").localeCompare(a.updated || "")).map(x =>
    `<li><a href="/wizard?owner=${encodeURIComponent(x.o)}">${esc(x.title)}</a>` +
    `<span class="meta">${esc(x.o)}${x.updated ? " · maj " + esc(x.updated) : ""}</span></li>`).join("");
  send(res, 200, "text/html; charset=utf-8",
    `<!doctype html><meta charset="utf-8"><title>Veille — Console</title>` +
    `<style>body{font:16px/1.5 system-ui,sans-serif;max-width:680px;margin:48px auto;padding:0 20px;color:#222}` +
    `h1{font-size:22px}h2{font-size:15px;color:#475569;margin:30px 0 6px;text-transform:uppercase;letter-spacing:.04em}` +
    `li{margin:10px 0}a{color:#0f766e;text-decoration:none;font-weight:600}.meta{color:#888;font-size:13px;margin-left:8px}` +
    `.top{display:flex;justify-content:space-between;align-items:baseline}.out{font-size:13px;color:#888;text-decoration:none}` +
    `.cta{display:inline-block;margin:8px 0 2px;background:#0d9488;color:#fff;padding:9px 16px;border-radius:8px;font-weight:600}` +
    `.cta:hover{background:#0f766e}</style>` +
    `<div class="top"><h1>Veille — Console</h1><span class="out">admin</span></div>` +
    `<h2>Profils de veille</h2><ul>${profs || "<li>Aucun profil.</li>"}</ul>` +
    `<a class="cta" href="/wizard">+ Nouveau profil</a>` +
    `<h2>Signalements</h2><ul><li><a href="/admin/signalements">Les retours des testeurs</a></li></ul>` +
    `<h2>Runs publiés</h2><ul>${rows || "<li>No run published yet.</li>"}</ul>`);
}


module.exports = { landing, sendFile };
