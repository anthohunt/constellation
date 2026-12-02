"use strict";

/* ---------- état (contrat serveur INCHANGÉ) ---------- */
let P = {
  owner_name:"", title:"", description:"",
  /* Un seul regime pour l'instant : on explique un sujet. La collecte d'annonces
     reste cablee en aval (mode: "collecte"), elle n'est simplement pas proposee. */
  mode:"veille",
  sources:{sel:{}, free:""},
  freshness:{choice:"", free:""},
  /* Premiere visite : on suit la langue du navigateur. Le choix explicite prime ensuite. */
  language:(typeof navigator!=="undefined" && !String(navigator.language||"").toLowerCase().startsWith("fr"))?"en":"fr",
  email:"", password:"",
  emailVerified:false, _codeSentFor:"", _codeSentAt:0
};
let existingOwner = null;

/* ---------- déclaration des questions (une par écran) ---------- */
/* Un exemple sous les yeux vaut mieux qu'une consigne : on montre un sujet reellement
   exploitable, dans le mode choisi, a cote du champ a remplir. */
/* UN SEUL exemple, deroule d'un bout a l'autre du parcours : le lecteur retrouve la
   meme veille a chaque ecran et voit ce qu'elle devient. Theme : l'energie solaire
   chez soi, vue sous l'angle des chiffres mesures. */
const EXEMPLE_SUJET={
 fr:{
  veille:"Veille sur l'énergie solaire pour un particulier, sous un angle à la fois rigoureux (rendements mesurés, retours d'installations réelles, ce qui tient vs le marketing) et actionnable (choix de matériel, dimensionnement, démarches). Cible un lecteur amateur éclairé, déjà à l'aise avec les notions de base. Écarte les promesses commerciales non chiffrées et le contenu d'influenceur ; se concentre sur l'installation d'une maison, pas sur les centrales industrielles.",
  collecte:"Des aides publiques encore ouvertes pour installer des panneaux solaires chez soi, en France. Je veux la fiche elle-même : nom exact du dispositif, organisme qui le porte, montant, conditions, date limite et le lien direct pour déposer un dossier. Écarte les aides closes, celles réservées aux entreprises, et les annonces sans organisme identifiable."
 },
 en:{
  veille:"A watch on home solar energy, both rigorous (measured yields, feedback from real installations, what holds up against marketing) and actionable (equipment choice, sizing, paperwork). Aimed at an informed amateur, already comfortable with the basics. Leaves out unquantified sales promises and influencer content; focuses on a single home, not industrial plants.",
  collecte:"Public grants still open for installing solar panels at home, in France. I want the listing itself: exact name of the scheme, the body behind it, amount, conditions, deadline and the direct link to apply. Leave out closed schemes, those reserved for businesses, and listings with no identifiable body."
 }
};
const EXEMPLE_AXES={
 fr:{
  veille:[["Rendements mesurés","Ce qui est réellement mesuré : bancs d'essai, suivis de production, retours chiffrés.","mois",
           "pvwatts.nrel.gov\nles rapports de l'Agence internationale de l'énergie\nles forums d'installateurs indépendants"],
          ["Batteries & stockage","Ce qui change vraiment l'autoconsommation, mesuré, pas promis.","semaine",
           "energy-storage.news\nla chaîne YouTube d'un installateur indépendant\nles fiches techniques des fabricants"],
          ["Démarches & aides","Ce qui change dans les règles, les tarifs de rachat et les aides.","mois",
           "service-public.fr\nles pages du fournisseur d'électricité\nr/solar (fil Reddit)"]],
  collecte:[["Aides nationales","Dispositifs nationaux ouverts aux particuliers.","semaine",""],
            ["Aides locales","Aides des régions et des communes.","semaine",""],
            ["Prêts & tarifs","Prêts dédiés et tarifs de rachat de l'électricité.","mois",""]]
 },
 en:{
  veille:[["Measured yields","What is actually measured: test benches, production tracking, figures from real homes.","mois",
           "pvwatts.nrel.gov\nInternational Energy Agency reports\nindependent installer forums"],
          ["Batteries & storage","What really changes self-consumption — measured, not promised.","semaine",
           "energy-storage.news\nan independent installer's YouTube channel\nmanufacturer datasheets"],
          ["Paperwork & grants","What changes in rules, feed-in tariffs and grants.","mois",
           "government service portals\nyour electricity supplier's pages\nr/solar (Reddit thread)"]],
  collecte:[["National grants","National schemes open to households.","semaine",""],
            ["Local grants","Grants from regions and towns.","semaine",""],
            ["Loans & tariffs","Dedicated loans and electricity feed-in tariffs.","mois",""]]
 }
};
const EXEMPLE_SOURCES={
 fr:{
  veille:"Les rapports de l'Agence internationale de l'énergie, l'outil PVWatts pour les rendements, les forums d'installateurs indépendants, les fiches techniques des fabricants.",
  collecte:"service-public.fr, les sites des régions, les pages « aides » des fournisseurs d'électricité."
 },
 en:{
  veille:"International Energy Agency reports, the PVWatts tool for yields, independent installer forums, manufacturer datasheets.",
  collecte:"Government service portals, regional websites, the \u201cgrants\u201d pages of electricity suppliers."
 }
};
const FRESHNESS=[["48h","fresh48h"],["semaine","freshSemaine"],["mois","freshMois"],["annee","freshAnnee"],["tout","freshTout"]];
/* Le compte n'est pas une etape du profil : c'est la porte d'entree. Il vit hors du
   questionnaire, sans numero d'etape et sans barre de progression. */
const AUTH_Q={sec:{fr:"Ton compte",en:"Your account"}, kind:"account", key:"owner_name", slug:"compte", req:true,
   q:{fr:"On commence par ton compte.",en:"Let's start with your account."},
   phNom:{fr:"ex. John Doe",en:"e.g. John Doe"}, ph:{fr:"ex. toi@exemple.com",en:"e.g. you@example.com"}};
let AUTH=false;
const Q=[
  {sec:{fr:"La veille",en:"Monitoring"}, kind:"choice", key:"language", slug:"langue",
   q:{fr:"Dans quelle langue&nbsp;?",en:"In which language?"},
   hint:{fr:"C'est la langue de ton profil : celle de ce questionnaire, et celle dans laquelle tu liras tes livraisons. Chaque trouvaille est écrite en français ET en anglais — tu bascules d'un clic dans la constellation.",
         en:"This is your profile's language: the language of this form, and the one you'll read your deliveries in. Every finding is written in both French and English — you switch with one click in the constellation."},
   opts:[["fr","Français"],["en","English"]]},
  {sec:{fr:"Assistant IA",en:"AI assistant"}, kind:"llm", slug:"assistant",
   q:{fr:"(Optionnel) - Construire ton profil avec une IA",en:"(Optional) — Build your profile with an AI"},
   hint:{fr:"Il est recommandé d'utiliser une IA pour t'aider à compléter ton profil en détail. Sinon, clique simplement sur « Suivant » pour remplir le questionnaire classique.",
         en:"Using an AI to help you fill in your profile in detail is recommended. Otherwise, just click \u201cNext\u201d and fill in the form yourself."}},
  {sec:{fr:"La veille",en:"Monitoring"}, kind:"subject", key:"description", slug:"sujet", req:true, large:true,
   q:{fr:{veille:"Qu'est-ce qui t'intéresse&nbsp;?",collecte:"Qu'est-ce que tu cherches&nbsp;?"},
      en:{veille:"What are you interested in?",collecte:"What are you looking for?"}},
   hint:{fr:{veille:"Sois précis : dis de quoi tu veux entendre parler, sous quel angle, et ce qui ne t'intéresse pas. Plus tu donnes de détails, mieux ta veille sera orientée.",
             collecte:"Décris ce que tu veux qu'on te ramène, et à quelles conditions : ce qui compte, ce qui disqualifie une trouvaille. Plus les conditions sont nettes, moins tu recevras de hors-sujet."},
         en:{veille:"Be specific: what you want to hear about, from which angle, and what you don't care about. The more detail, the better aimed your watch.",
             collecte:"Describe what you want brought back, and on what conditions: what counts, what disqualifies a find. The sharper the conditions, the less off-topic you get."}},
   ph:{fr:{veille:"À toi : de quoi tu veux entendre parler, sous quel angle, et ce qui ne t'intéresse pas.",
           collecte:"À toi : ce que tu veux qu'on te ramène, et ce qui disqualifie une trouvaille."},
       en:{veille:"Your turn: what you want to hear about, from which angle, and what you don't care about.",
           collecte:"Your turn: what you want brought back, and what disqualifies a find."}},
   axesHint:{fr:{veille:"Découpe ton sujet en quelques axes — les grandes branches de ta veille (une par facette). Un nom + une ligne d'intention. Tu pourras les faire évoluer à chaque livraison ; laisse vide et on te proposera un découpage.",
                 collecte:"Découpe ta recherche en quelques terrains — un par endroit ou par type de trouvaille, pour qu'ils ne se marchent pas dessus. Un nom + une ligne qui dit ce qui compte comme trouvaille sur ce terrain. Laisse vide et on te proposera un découpage."},
             en:{veille:"Split your subject into a few threads — the main branches of your watch, one per facet. A name plus one line of intent. You can grow them at every delivery; leave it empty and we'll propose a split.",
                 collecte:"Split your search into a few grounds — one per place or per kind of find, so they don't overlap. A name plus one line saying what counts as a find there. Leave it empty and we'll propose a split."}},
   axesEg:{fr:{veille:"ex. « Rendements mesurés », « Batteries & stockage », « Démarches & aides »",
               collecte:"ex. « Aides nationales », « Aides locales », « Prêts & tarifs »"},
           en:{veille:"e.g. \u201cMeasured yields\u201d, \u201cBatteries & storage\u201d, \u201cPaperwork & grants\u201d",
               collecte:"e.g. \u201cNational grants\u201d, \u201cLocal grants\u201d, \u201cLoans & tariffs\u201d"}}},
  {sec:{fr:"La veille",en:"Monitoring"}, kind:"sources", key:"sources", slug:"sources", large:true,
   q:{fr:"Des sources à privilégier&nbsp;?",en:"Any sources to favour?"},
   hint:{fr:"On sait où chercher, et on ratisse large. Si tu tiens à des sources précises — un site, une revue, un compte, une newsletter — nomme-les et on les mettra devant.",
         en:"We know where to look, and we cast a wide net. If you care about specific sources — a site, a journal, an account, a newsletter — name them and we'll put them first."},
   ph:{fr:"Laisse vide si tu n'en as pas.",en:"Leave it empty if you have none."}},
  {sec:{fr:"Profil",en:"Profile"}, kind:"recap", slug:"recapitulatif",
   q:{fr:"Mon profil de veille.",en:"My monitoring profile."},
   hint:{fr:"Tout est modifiable — remonte quand tu veux.",en:"Everything stays editable — go back up whenever you want."}}
];

/* ---------- helpers ---------- */
const el=h=>{const d=document.createElement("div");d.innerHTML=h.trim();return d.firstChild;};
// auto-grandit un textarea à la hauteur de son contenu (fallback JS si field-sizing absent)
const autoGrow=t=>{ t.style.height="auto"; t.style.height=(t.scrollHeight+2)+"px"; };
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const slug=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60);
function toast(m){const t=document.getElementById("toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200);}
const KEYS="ABCDEFGH";
/* Un libelle de question peut s'ecrire soit en une chaine, soit en
   {veille:"...", collecte:"..."} quand les deux modes n'appellent pas les memes
   mots. Tout ce qui s'affiche passe par ici. */
const TXT={
  /* barre du haut + navigation */
  recommencer:{fr:"Recommencer cette étape",en:"Start this step over"},
  recommencerConf:{fr:"Recommencer cette étape ? Ce que tu as saisi ici sera effacé.",en:"Start this step over? What you typed here will be cleared."},
  etapeRemise:{fr:"Étape remise à blanc",en:"Step cleared"},
  retour:{fr:"↑ Retour",en:"↑ Back"},
  suivant:{fr:"Suivant",en:"Next"},
  terminer:{fr:"Terminer",en:"Finish"},
  sauvegarder:{fr:"Sauvegarder",en:"Save"},
  entreePour:{fr:"pour continuer",en:"to continue"},
  optionnel:{fr:"optionnel",en:"optional"},
  erreurEnregistrement:{fr:"Erreur d'enregistrement.",en:"Could not save."},
  reseauIndispo:{fr:"Réseau indisponible.",en:"Network unavailable."},
  patiente:{fr:"Patiente un instant",en:"Hold on a moment"},
  titreAccueil:{fr:"Accueil",en:"Home"},
  titreEval:{fr:"Constellation d'évaluation",en:"Rating constellation"},
  titrePublie:{fr:"Constellation publiée",en:"Published constellation"},
  titreProtocole:{fr:"Le protocole",en:"The protocol"},
  tournerG:{fr:"Tourner à gauche",en:"Rotate left"},
  tournerD:{fr:"Tourner à droite",en:"Rotate right"},
  /* compte */
  seConnecter:{fr:"Se connecter",en:"Log in"},
  creerMaVeille:{fr:"Créer ma veille",en:"Start my monitoring"},
  monProfil:{fr:"Mon profil",en:"My profile"},
  deconnexion:{fr:"Déconnexion",en:"Log out"},
  monCompte:{fr:"Mon compte",en:"My account"},
  deconnecte:{fr:"Déconnecté",en:"Logged out"},
  dejaCompte:{fr:"Déjà un compte&nbsp;?",en:"Already have an account?"},
  pasDeCompte:{fr:"Pas encore de compte&nbsp;?",en:"No account yet?"},
  enCreerUn:{fr:"En créer un",en:"Create one"},
  tonNom:{fr:"Ton nom",en:"Your name"},
  tonEmail:{fr:"Ton email",en:"Your email"},
  tonMdp:{fr:"Ton mot de passe",en:"Your password"},
  choisisMdp:{fr:"Choisis un mot de passe",en:"Choose a password"},
  nouveauMdp:{fr:"Nouveau mot de passe",en:"New password"},
  mdpOublie:{fr:"Mot de passe oublié&nbsp;?",en:"Forgot your password?"},
  connecteToi:{fr:"Connecte-toi.",en:"Log in."},
  reinitMdp:{fr:"Réinitialise ton mot de passe.",en:"Reset your password."},
  connecteRetrouver:{fr:"Connecte-toi pour retrouver et modifier ton profil.",en:"Log in to find and edit your profile."},
  tuTenSouviens:{fr:"Tu t'en souviens&nbsp;?",en:"Remembered it?"},
  phNom:{fr:"ex. John Doe",en:"e.g. John Doe"},
  phEmail:{fr:"ex. toi@exemple.com",en:"e.g. you@example.com"},
  phMdp:{fr:"ex. au moins 8 caractères",en:"e.g. at least 8 characters"},
  phMdpCourant:{fr:"ton mot de passe",en:"your password"},
  phCode:{fr:"ex. 123456",en:"e.g. 123456"},
  compteSert:{fr:"Ton compte te servira à revenir modifier ton profil et suivre tes livraisons.",en:"Your account lets you come back, edit your profile and follow your deliveries."},
  envoyerCode:{fr:"Envoyer un email de confirmation",en:"Send a confirmation email"},
  envoyerLienA:{fr:"M'envoyer l'email de confirmation",en:"Send me the confirmation email"},
  envoyerCodeA:{fr:"Envoyer un email à cette adresse",en:"Send an email to this address"},
  envoiEnCours:{fr:"Envoi…",en:"Sending…"},
  envoiDuCode:{fr:"Envoi de l'email…",en:"Sending the email…"},
  codeRecu:{fr:"Code reçu par email — ou réponds simplement au message",en:"Code received by email — or just reply to the message"},
  renvoyerCode:{fr:"Renvoyer l'email",en:"Resend the email"},
  codeRenvoye:{fr:"Code renvoyé",en:"Code resent"},
  emailVerifie:{fr:"<b>Email vérifié ✓</b>",en:"<b>Email verified ✓</b>"},
  emailVerifieToast:{fr:"Email vérifié ✓",en:"Email verified ✓"},
  codeEnvoyeA:{fr:"Code envoyé à",en:"Code sent to"},
  mailEnvoyeA:{fr:"Email envoyé à",en:"Email sent to"},
  sansMdp:{fr:"Pas de mot de passe : on t'envoie un lien par email, tu cliques, et tu es connecté.",en:"No password: we email you a link, you click it, and you are in."},
  attenteTitre:{fr:"Regarde tes emails",en:"Check your email"},
  attenteCorps:{fr:"On vient d'écrire à {email}. <b>Clique sur « Activer mon compte »</b> dans le message — ou réponds-y simplement. Cette page continuera toute seule.",en:"We just wrote to {email}. <b>Click \"Activate my account\"</b> in the message — or simply reply to it. This page will carry on by itself."},
  changerEmail:{fr:"Utiliser une autre adresse",en:"Use another address"},
  sourcesAxe:{fr:"Des sources à suivre en priorité sur cet axe (facultatif)",en:"Sources to follow first on this thread (optional)"},
  phSourcesAxe:{fr:"une par ligne — un site, une chaîne YouTube, un compte, un journal, une personne",en:"one per line — a site, a YouTube channel, an account, a journal, a person"},
  lienPerime:{fr:"Ce lien n'est plus valable — redemande un email.",en:"This link is no longer valid — ask for a new email."},
  attenteBouton:{fr:"En attente de ta confirmation…",en:"Waiting for your confirmation…"},
  clicOuReponse:{fr:"<b>Clique sur « Activer mon compte »</b> dedans — ou réponds simplement au message. Cette page s'en apercevra toute seule.",en:"<b>Click \"Activate my account\"</b> in it — or simply reply to the message. This page will notice on its own."},
  codeSpam:{fr:"Il arrive de <b>notre adresse d\u2019envoi</b>. <b>Regarde tes indésirables</b> — un domaine que ta boîte ne connaît pas encore y atterrit souvent. Si tu l'y trouves, marque-le « ce n'est pas un spam » : les suivants arriveront directement.",en:"It comes from <b>our sending address</b>. <b>Check your spam folder</b> — a domain your mailbox does not know yet often lands there. If you find it, mark it \"not spam\": the next ones will come straight through."},
  codeEchec:{fr:"<b>Le code n'a pas pu être envoyé.</b>",en:"<b>The code could not be sent.</b>"},
  codeEchecSuite:{fr:"Réessaie, ou corrige ton adresse ci-dessus.",en:"Try again, or fix your address above."},
  codeIncorrect:{fr:"Code incorrect. Vérifie et recommence.",en:"Wrong code. Check it and try again."},
  verifInjoignable:{fr:"Service de vérification injoignable.",en:"Verification service unreachable."},
  envoiInjoignable:{fr:"Service d'envoi injoignable",en:"Sending service unreachable"},
  envoiImpossible:{fr:"Envoi impossible —",en:"Could not send —"},
  emailInvalide:{fr:"Email invalide",en:"Invalid email"},
  ilMeFautNom:{fr:"Il me faut ton nom",en:"I need your name"},
  verifieEmail:{fr:"Vérifie ton email avec le code reçu",en:"Verify your email with the code you received"},
  mdpTropCourt:{fr:"Mot de passe : au moins 8 caractères",en:"Password: at least 8 characters"},
  entreMdp:{fr:"Entre ton mot de passe",en:"Enter your password"},
  entreCode:{fr:"Entre le code reçu par email",en:"Enter the code you received by email"},
  idsIncorrects:{fr:"Email ou mot de passe incorrect",en:"Wrong email or password"},
  compteExiste:{fr:"Cet email a déjà un compte — connecte-toi",en:"That email already has an account — log in"},
  creationImpossible:{fr:"Création impossible",en:"Could not create the account"},
  serviceInjoignable:{fr:"Service injoignable",en:"Service unreachable"},
  mdpMaj:{fr:"Mot de passe mis à jour ✓",en:"Password updated ✓"},
  codeInvalide:{fr:"Code invalide ou expiré",en:"Invalid or expired code"},
  resetImpossible:{fr:"Réinitialisation impossible",en:"Could not reset"},
  onVerifieCode:{fr:"On vérifie le code, on met à jour ton mot de passe, et tu es connecté.",en:"We check the code, update your password, and you're logged in."},
  champNecessaire:{fr:"Ce champ est nécessaire pour continuer",en:"This field is needed to continue"},
  indiqueNom:{fr:"Indique d'abord ton nom",en:"Give your name first"},
  /* colonnes exemple / a toi */
  unExemple:{fr:"Un exemple",en:"An example"},
  rempli:{fr:"rempli",en:"filled in"},
  aToi:{fr:"À toi",en:"Yours"},
  afficherExemple:{fr:"Afficher l'exemple",en:"Show the example"},
  masquerExemple:{fr:"Masquer l'exemple",en:"Hide the example"},
  /* axes */
  sousQuelsAxes:{fr:"Sous quels axes&nbsp;?",en:"Along which threads?"},
  ajouterAxe:{fr:"+ Ajouter un axe",en:"+ Add a thread"},
  retirerAxe:{fr:"Retirer l'axe",en:"Remove this thread"},
  onRemonte:{fr:"On remonte jusqu'à&nbsp;:",en:"How far back:"},
  fresh48h:{fr:"48 heures",en:"48 hours"},
  freshSemaine:{fr:"7 jours",en:"7 days"},
  freshMois:{fr:"30 jours",en:"30 days"},
  freshAnnee:{fr:"12 mois",en:"12 months"},
  freshTout:{fr:"Aucune limite",en:"No limit"},
  /* recap + fin */
  recapCeQue:{fr:"Ce que tu cherches",en:"What you're after"},
  recapSujet:{fr:"Sujet & axes",en:"Subject & threads"},
  recapSources:{fr:"Sources",en:"Sources"},
  recapLangue:{fr:"Langue",en:"Language"},
  profilEnregistre:{fr:"Profil enregistré",en:"Profile saved"},
  reinitialiser:{fr:"Réinitialiser",en:"Reset"},
  chapeauConnexion:{fr:"Entre ton email et ton mot de passe pour retrouver et modifier ton profil.",
                    en:"Enter your email and password to find and edit your profile."},
  chapeauOubli:{fr:"On t'envoie un code par email, puis tu choisis un nouveau mot de passe.",
                en:"We send you a code by email, then you choose a new password."},
  finTitre:{fr:"Profil validé.",en:"Profile confirmed."},
  finCorps:{fr:"Ta demande de veille est enregistrée. Tu recevras un email à {email} dès que ta première constellation sera prête.",
            en:"Your watch is set up. You'll get an email at {email} as soon as your first constellation is ready."},
  finRetour:{fr:"Revenir à l'accueil",en:"Back to home"},
  /* assistant IA */
  llmCopier:{fr:"Copier le prompt",en:"Copy the prompt"},
  llmCopie:{fr:"Copié ✓",en:"Copied ✓"},
  llmTelecharger:{fr:"Télécharger .txt",en:"Download .txt"},
  etapeVerrouillee:{fr:"Cette étape n'est pas encore accessible — termine d'abord",en:"That step isn't available yet — first finish"},
  llmToutAfficher:{fr:"Tout afficher",en:"Show all"},
  llmReduire:{fr:"Réduire",en:"Collapse"},
  llmEtape1:{fr:"Copie ce prompt pour transformer ton IA en assistant personnel qui va te guider dans la création de ton profil.",en:"Copy this prompt to turn your own AI into an assistant that will walk you through building your profile."},
  llmEtape2:{fr:"Colle ici le contenu du profil qu'elle te renvoie",en:"Paste here the profile it gives you back"},
  llmImporter:{fr:"Importer ce profil",en:"Import this profile"},
  llmVide:{fr:"Colle d'abord le profil que ton IA t'a renvoyé.",en:"Paste the profile your AI gave you first."},
  llmPasJson:{fr:"Je ne trouve pas de JSON. Colle le bloc entre { et }.",en:"No JSON found. Paste the block between { and }."},
  llmJsonInvalide:{fr:"JSON invalide",en:"Invalid JSON"},
  llmRecopie:{fr:"Recopie le bloc complet.",en:"Copy the whole block again."},
  llmPasDeSujet:{fr:"Le profil n'a pas de sujet (champ « description »).",en:"That profile has no subject (\"description\" field)."},
  llmImporte:{fr:"Profil importé ✓",en:"Profile imported ✓"}
};
const LANDING={
  lpEyebrow:{fr:"Veille personnalisée",en:"Personal monitoring"},
  lpH1:{fr:"Construisez votre <em>constellation d'intelligence.</em>",en:"Build your <em>intelligence constellation.</em>"},
  lpSub:{fr:"Automatisez votre <b>veille personnalisée</b>, et alimentez votre base de données sur le sujet de votre choix.",
         en:"Automate your own <b>intelligence monitoring</b>, and build a lasting knowledge base on the subject of your choice."},
  lpCta:{fr:'Créer ma veille <span class="ar">→</span>',en:'Start my monitoring <span class="ar">→</span>'},
  lpCtaSub:{fr:"≈ 3 minutes · tout reste modifiable",en:"≈ 3 minutes · everything stays editable"},
  lpPipeline:{fr:"Le pipeline",en:"The pipeline"},
  lpTrois:{fr:"Les trois étapes.",en:"The three steps."},
  lpS1t:{fr:"Vous définissez votre sujet de veille",en:"You define what to monitor"},
  lpS1p:{fr:"Une équipe d'agents IA entrainés suivent un protocole précis pour identifier un maximum d'informations de haute qualité lié au sujet. Ces informations vous sont ensuite présentées <b>sous le format de la constellation</b>.",
         en:"A <b>team of trained AI agents</b> follows a precise protocol to surface as much high-quality information on your subject as it can. What it finds is then presented to you <b>as a constellation</b>."},
  lpS2t:{fr:"Vous lisez et évaluez",en:"You read and rate"},
  lpS2p:{fr:"Vous lisez et évaluez les différentes découvertes, <b>à votre rythme</b>. Votre évaluation est ensuite interprétée pour définir vos préférences, qui vont <b>améliorer la personnalisation</b> de vos futures veilles.",
         en:"You read and rate each finding, <b>at your own pace</b>. Your ratings are then read to learn your preferences, which <b>sharpen how future deliveries are tailored</b> to you."},
  lpS3t:{fr:"Votre base de données grandit",en:"Your knowledge base grows"},
  lpS3p:{fr:"Votre veille est ensuite ajoutée à une <b>base de données</b>, qui croît et s'affine au fur et à mesure que vous faites de nouvelles veilles. Vous pourrez ainsi facilement <b>consulter en ligne ou télécharger votre historique</b> de recherches personnalisées à tout moment.",
         en:"Each delivery is then added to a <b>knowledge base</b>, which grows and sharpens as you run new ones. You will be able to easily <b>browse online or download your history</b> of tailored research at any time."},
  fl1:{fr:"Votre profil",en:"Your profile"},
  fl1s:{fr:"sujet · axes · sources",en:"subject · angles · sources"},
  fl2:{fr:"Chasse",en:"Hunt"},
  fl2s:{fr:"une équipe d'agents",en:"a team of agents"},
  fl3:{fr:"Éclaireur",en:"Scout"},
  fl3s:{fr:"hors des axes",en:"outside the threads"},
  fl4:{fr:"Contre-preuve",en:"Counter-evidence"},
  fl4s:{fr:"ce qui dément",en:"what contradicts"},
  fl5:{fr:"Vérification",en:"Verification"},
  fl5s:{fr:"agents frais, contre les traces",en:"fresh agents, against the traces"},
  fl6:{fr:"Rédaction",en:"Writing"},
  fl6s:{fr:"compris sans la source",en:"readable without the source"},
  fl7:{fr:"Constellation",en:"Constellation"},
  fl7s:{fr:"vous notez",en:"you rate"},
  fl8:{fr:"vos retours règlent la chasse suivante",en:"your feedback tunes the next hunt"},
  lpVizChaine:{fr:"Le protocole, tel qu'il tourne — chaque étape est auditée par des agents qui n'y ont pas participé.",
               en:"The protocol as it actually runs — every step is audited by agents who took no part in it."},
  lpVizEval:{fr:"Une vraie constellation d'évaluation — manipulez-la, rien n'est enregistré.",
             en:"A live rating constellation — try it, nothing is saved."},
  lpVizPub:{fr:"La constellation publiée — les livraisons s'empilent dans la profondeur. Copie de démonstration.",
            en:"The published constellation — each delivery sits on its own plane, stacked back in depth. A demo copy."},
  lpVizOuvrir:{fr:"Ouvrir en grand →",en:"Open full size →"},
  lpExemple:{fr:"L'exemple",en:"The example"},
  lpH2ex:{fr:"Onze semaines de veille IA,<br>dans une seule constellation.",en:"Eleven weeks of AI watch,<br>in a single constellation."},
  lpChargement:{fr:"Chargement de la constellation…",en:"Loading the constellation…"},
  lpTag:{fr:"ai-watch · veille réelle",en:"ai-watch · a real watch"},
  lpExT:{fr:"La constellation",en:"The constellation"},
  lpExP:{fr:"Chaque livraison est un plan dans la profondeur. Les signaux qui parlent de la même question évoluant dans le temps sont reliés en fils — on voit ce qui s'est confirmé, ce qui s'est contredit, ce qui est retombé.",
         en:"Every delivery is a plane in depth. Signals following the same question over time are linked into threads — you see what got confirmed, what got contradicted, what fizzled out."},
  lpSignaux:{fr:"signaux",en:"signals"},
  lpFils:{fr:"fils",en:"threads"},
  lpLivraisons:{fr:"livraisons",en:"deliveries"},
  lpExplorer:{fr:'Explorer la constellation <span class="ar">→</span>',en:'Explore the constellation <span class="ar">→</span>'},
  lpFoot:{fr:"Constellation · veille personnalisée par un pipeline d'agents",en:"Constellation · personal intelligence monitoring, run by a pipeline of agents"}
};
function majLanding(){
  document.querySelectorAll("[data-i18n]").forEach(e=>{ const v=LANDING[e.dataset.i18n]; if(v) e.textContent=dit(v); });
  document.querySelectorAll("[data-i18n-html]").forEach(e=>{ const v=LANDING[e.dataset.i18nHtml]; if(v) e.innerHTML=dit(v); });
  document.querySelectorAll("[data-i18n-title]").forEach(e=>{ e.title=tr(e.dataset.i18nTitle); });
  document.querySelectorAll("[data-i18n-label]").forEach(e=>{ e.setAttribute("aria-label",tr(e.dataset.i18nLabel)); });
  /* Une constellation incrustee parle la langue de la page qui l'accueille. */
  document.querySelectorAll("iframe[data-src]").forEach(f=>{ const u=f.dataset.src+"&lang="+LANG(); if(f.getAttribute("src")!==u) f.setAttribute("src",u); });
  document.querySelectorAll("a[data-href]").forEach(a=>{ a.setAttribute("href",a.dataset.href+"&lang="+LANG()); });
  try{ window.majFond && window.majFond(); }catch(e){}
  brancherRotation();
  document.documentElement.lang=LANG();
}
const LANG=()=>P.language==="en"?"en":"fr";
/* Un libelle se decline sur DEUX axes : la langue du profil, puis le mode.
   {fr:…, en:…} · {veille:…, collecte:…} · ou les deux imbriques. */
const dit=v=>{
  const obj=x=>x && typeof x==="object" && !Array.isArray(x);
  if(obj(v) && ("fr" in v || "en" in v)) v = (v[LANG()] ?? v.fr ?? v.en);
  if(obj(v) && ("veille" in v || "collecte" in v)) v = (v[P.mode==="collecte"?"collecte":"veille"] ?? v.veille);
  return v==null?"":v;
};
/* Tout texte d'interface passe par ici : une entree, deux langues. */
const tr=k=>{ const e=TXT[k]; return e ? dit(e) : k; };

let step=0;
/* inlineMode : dans le RECAP editable, les champs sont empiles sur une page ;
   Entree / clic ne doivent PAS faire avancer d'etape (go). Les builders lisent ce flag. */
let inlineMode=false;
const P_VIERGE=JSON.parse(JSON.stringify(P));   /* pour repartir a neuf apres un profil enregistre */

/* ---------- boot : charge un profil existant (?owner=) ---------- */
const qOwner=new URLSearchParams(location.search).get("owner");
const DRAFT_KEY="veille-wizard-draft";

/* ---------- routage : une adresse par question ----------
   Le questionnaire vivait entierement sur une seule URL : le bouton Retour du
   navigateur quittait le site, un rechargement perdait la place, et on ne
   pouvait pas envoyer un lien vers une etape. Chaque question a maintenant son
   adresse (/profil/<slug>), synchronisee dans les deux sens. */
const BASE="/profil";
const CONFIRMATION="/profil/confirmation";
const slugDe=(i)=>Q[i]&&Q[i].slug?Q[i].slug:String(i+1);
const etapeDuSlug=(sl)=>{ const i=Q.findIndex(q=>q.slug===sl); return i>=0?i:-1; };

/* Jusqu'ou l'utilisateur a le droit d'aller : la premiere question encore
   incomplete. Sans cela, une adresse collee ouvrirait un ecran vide. */
/* Une question sans objet pour ce mode est sautee : elle ne s'affiche pas, ne
   bloque pas la navigation, et n'apparait pas au recapitulatif. */
function sautee(i){ const q=Q[i]; return !!(q && typeof q.sautSi==="function" && q.sautSi()); }
function etapeMax(){
  for(let i=0;i<Q.length;i++){
    const q=Q[i];
    if(sautee(i)) continue;
    if(q.req && !String(P[q.key]||"").trim()) return i;
    if(q.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(P[q.key]||"").trim())) return i;
    if((q.kind==="verify"||q.kind==="emailverif") && !P.emailVerified) return i;
  }
  return Q.length-1;
}
function majUrl(remplacer){
  if(qOwner) return;                     // profil charge par lien : on ne touche pas a l'URL
  const u=BASE+"/"+slugDe(step);
  if(location.pathname===u) return;
  history[remplacer?"replaceState":"pushState"]({step},"",u);
}
addEventListener("popstate",e=>{
  if(document.getElementById("landing").hidden===false) return;
  const sl=location.pathname.replace(BASE+"/","").replace(/\/$/,"");
  const i=etapeDuSlug(sl);
  if(i<0){ retourAccueil(); return; }
  step=Math.min(i,etapeMax()); render();
});
function retourAccueil(){
  document.querySelector(".prog").style.display="none";
  document.querySelector(".top").style.display="none";
  document.querySelector(".nav").style.display="none";
  document.querySelector(".stage-wrap").style.display="none";
  const lp=document.getElementById("landing");
  lp.hidden=false;
  /* les boutons ne sont branches que par showWelcome : sans ca, revenir a
     l'accueil autrement laissait « Creer ma veille » inerte */
  lp.querySelectorAll(".go").forEach(b=>b.onclick=startWizard);
  majLanding(); majLangUI(); majAuthUI();
  window.scrollTo(0,0);
}
let resetting=false;
let enregistre=false;
function saveDraft(){ if(qOwner||resetting||enregistre) return; try{ localStorage.setItem(DRAFT_KEY,JSON.stringify({P,step})); }catch(e){} }
/* Trace legere du profil enregistre : elle sert uniquement a reafficher la
   confirmation si on recharge son adresse. Le brouillon, lui, est efface. */
const FAIT_KEY="veille-profil-enregistre";
function marquerFait(){ try{ localStorage.setItem(FAIT_KEY,JSON.stringify({email:P.email,quand:Date.now()})); }catch(e){} }
function lireFait(){ try{ return JSON.parse(localStorage.getItem(FAIT_KEY)||"null"); }catch(e){ return null; } }
function clearDraft(){ try{ localStorage.removeItem(DRAFT_KEY); }catch(e){} }

/* ---------- session / menu d'authentification ---------- */
let ME=null;   // session courante : {ok,owner,email,name} ou null
async function refreshMe(){
  try{ const r=await fetch("/api/me"); const j=await r.json(); ME=(j&&j.ok)?j:null; }
  catch(e){ ME=null; }
  window.__ivCompte=ME;   // le module de signalement joint le compte sans le redemander
  if(ME) existingOwner=ME.owner;
  majAuthUI();
}
/* Les boutons parlent au cadre par message : c'est lui qui tient la camera. */
function brancherRotation(){
  document.querySelectorAll(".tourner .rot").forEach(b=>{
    if(b._ok) return; b._ok=1;
    const cadre=()=>b.closest(".lp-viz").querySelector("iframe");
    const pousser=d=>{ const f=cadre(); if(f&&f.contentWindow) f.contentWindow.postMessage({type:"tourner",d:d},"*"); };
    const sens=()=>Number(b.dataset.rot)*0.10;
    let iv=null;
    const demarrer=()=>{ pousser(sens()); clearInterval(iv); iv=setInterval(()=>pousser(sens()*0.35),40); };
    const arreter=()=>{ clearInterval(iv); iv=null; };
    b.addEventListener("pointerdown",demarrer);
    ["pointerup","pointerleave","pointercancel","blur"].forEach(e=>b.addEventListener(e,arreter));
  });
}
function majLangUI(){
  ["lang-zone","lang-zone-top"].forEach(id=>{
    const z=document.getElementById(id); if(!z) return;
    z.innerHTML=[["fr","FR"],["en","EN"]].map(([v,l])=>
      `<button type="button" data-l="${v}" class="${LANG()===v?"on":""}">${l}</button>`).join("");
    z.querySelectorAll("button").forEach(b=>b.onclick=()=>{
      P.language=b.dataset.l; saveDraft(); majLangUI(); majLanding(); majAuthUI();
      if(!document.getElementById("landing").hidden) return;
      render();
    });
  });
}
function majAuthUI(){
  const z=document.getElementById("auth-zone"); if(!z) return;
  if(ME){
    z.innerHTML='<span class="lp-me">'+esc(ME.name||ME.email||tr("monCompte"))+'</span>'
      +'<button class="lp-mini-link" type="button" data-a="profil">'+tr("monProfil")+'</button>'
      +'<button class="lp-mini go2" type="button" data-a="logout">'+tr("deconnexion")+'</button>';
  }else{
    z.innerHTML='<button class="lp-mini-link" type="button" data-a="connexion">'+tr("seConnecter")+'</button>'
      +'<button class="lp-mini go2" type="button" data-a="inscription">'+tr("creerMaVeille")+'</button>';
  }
  z.querySelectorAll("button[data-a]").forEach(b=>{ b.onclick=()=>{ const a=b.dataset.a;
    fermerMenuCompte();
    if(a==="profil") chargerMonProfil();
    else if(a==="logout") deconnexion();
    else if(a==="connexion"){ _loginFlow=true; startWizard(); }
    else if(a==="inscription"){ _loginFlow=false; startWizard(); }
  };});
}
/* Menu de compte des ecrans etroits : la meme zone #auth-zone, repliee derriere
   un bouton. Rien n'est retire du DOM, donc rien n'est perdu au clavier ni aux
   lecteurs d'ecran quand le menu est ouvert. */
function fermerMenuCompte(){
  const z=document.getElementById("auth-zone"), b=document.getElementById("btn-compte");
  if(z) z.classList.remove("ouvert");
  if(b) b.setAttribute("aria-expanded","false");
}
(function menuCompte(){
  const b=document.getElementById("btn-compte"); if(!b) return;
  b.addEventListener("click",e=>{
    e.stopPropagation();
    const z=document.getElementById("auth-zone"); if(!z) return;
    const ouvert=z.classList.toggle("ouvert");
    b.setAttribute("aria-expanded",ouvert?"true":"false");
  });
  document.addEventListener("click",e=>{
    const z=document.getElementById("auth-zone");
    if(z&&z.classList.contains("ouvert")&&!z.contains(e.target)&&e.target!==b) fermerMenuCompte();
  });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") fermerMenuCompte(); });
})();
async function deconnexion(){
  try{ await fetch("/api/logout",{method:"POST"}); }catch(e){}
  /* Se deconnecter, c'est aussi effacer ce que le compte a laisse dans le navigateur :
     sans ca le questionnaire rouvrait le profil du compte precedent — on avait l'air
     d'etre reconnecte alors que la session etait bien fermee. */
  ME=null; existingOwner=null; enregistre=false; step=0;
  P=JSON.parse(JSON.stringify(P_VIERGE));
  clearDraft(); try{ localStorage.removeItem(FAIT_KEY); }catch(e){}
  toast(tr("deconnecte"));
  history.pushState({},"","/"); retourAccueil(); majAuthUI();
}
async function boot(){
  await refreshMe();   // reconnaît une session existante (plus besoin de se reconnecter à chaque visite)
  if(qOwner){
    try{
      const r=await fetch("/api/profile?owner="+encodeURIComponent(qOwner));
      const j=await r.json();
      if(j&&typeof j==="object"){P=Object.assign(P,j);existingOwner=j.owner||qOwner;}
    }catch(e){}
  } else {
    try{
      const d=JSON.parse(localStorage.getItem(DRAFT_KEY)||"null");
      if(d&&d.P){ P=Object.assign(P,d.P); if(Number.isInteger(d.step)) step=Math.min(d.step,etapeMax()); }
    }catch(e){}
  }
  if(!Array.isArray(P.axes)||!P.axes.length)P.axes=[{name:"",desc:""}];
  if(step<0||step>=Q.length) step=0;
  // Écran d'accueil au tout premier démarrage ; reprise directe si un brouillon est en cours.
  /* une adresse /profil/<slug> ouvre directement sa question, bornee a la
     premiere encore incomplete — sinon un lien colle ouvrirait un ecran vide */
  const chemin=location.pathname.replace(/\/+$/,"");
  if(!qOwner && chemin===CONFIRMATION){
    const f=lireFait();
    if(f){ enregistre=true; P.email=f.email||P.email; afficherQuestionnaire(); showDone(); return; }
    history.replaceState({},"","/");      /* pas de profil enregistre ici : on renvoie a l'accueil */
  }
  // « Mon profil » : /profil (racine) ou /profil/recapitulatif = entrée profil, pas la création.
  // Connecté → profil serveur (recap éditable) ; sinon → page de connexion.
  if(!qOwner && (chemin===BASE || chemin===BASE+"/recapitulatif")){
    if(ME){ chargerMonProfil(); return; }
    _loginFlow=true; startWizard(); return;
  }
  if(!qOwner && chemin===BASE+"/compte"){
    if(ME){ chargerMonProfil(); return; }
    _loginFlow=false; startWizard(); return;
  }
  if(!qOwner && chemin.startsWith(BASE)){
    const sl=chemin.slice(BASE.length).replace(/^\//,"");
    const i=sl?etapeDuSlug(sl):0;
    /* Un lien vers une etape encore verrouillee renvoyait a l'etape courante
       SANS RIEN DIRE : on croyait avoir perdu sa saisie. On le dit. */
    if(i>=0){ const max=etapeMax(); const recale=i>max;
      step=Math.min(i,max); afficherQuestionnaire(); render("remplacer");
      if(recale){ const qc=Q[step];
        setTimeout(()=>toast(tr("etapeVerrouillee")+(qc?" « "+dit(qc.q)+" »":"")),600); }
      return; }
  }
  // Retour du lien d'activation : on reprend le parcours LA OU il en etait,
  // sans demander a la personne de retrouver un autre onglet.
  {
    const qs = new URLSearchParams(location.search);
    if (qs.get("active") !== null) {
      const mail = (qs.get("e") || "").trim();
      const ok = qs.get("active") === "1";
      history.replaceState({}, "", "/");
      if (ok) {
        if (mail) P.email = mail;
        P.emailVerified = true; P._codeSentFor = P.email; saveDraft();
        ATTENTE = false; AUTH = true; step = 0;
        afficherQuestionnaire(); render("remplacer");
        setTimeout(() => go(1), 60);          // et on continue, tout seul
      } else {
        ATTENTE = false; _loginFlow = false; startWizard();
        setTimeout(() => toast(tr("lienPerime")), 400);
      }
      return;
    }
  }

  // « Mon profil » (?login=1) : déjà connecté → droit à son profil ; sinon page de connexion
  if(new URLSearchParams(location.search).get("login")){
    if(ME){ chargerMonProfil(); return; }
    _loginFlow=true; startWizard(); return;
  }
  // page d'accueil « / » : TOUJOURS le landing (un brouillon éventuel reste ; « Créer ma veille » le reprend).
  // Sans ça, un brouillon d'une visite précédente rebondissait direct sur /profil/compte.
  if(!qOwner && chemin===""){ showWelcome(); return; }
  const fresh = !qOwner && step===0 && !String(P.owner_name||"").trim();
  if(fresh) showWelcome(); else { afficherQuestionnaire(); render("remplacer"); }
}

function showWelcome(){
  document.querySelector(".prog").style.display="none";
  document.querySelector(".top").style.display="none";
  document.querySelector(".nav").style.display="none";
  document.querySelector(".stage-wrap").style.display="none";
  const lp=document.getElementById("landing");
  lp.hidden=false;
  lp.querySelectorAll(".lp-eyebrow,.lp-h1,.lp-sub,.lp-cta,.lp-card,.lp-step,.lp-h2,.lp-btn").forEach((e,i)=>{
    e.classList.add("lp-anim");
    if(!e.style.getPropertyValue("--d")) e.style.setProperty("--d",(i*0.06)+"s");
  });
  lp.querySelectorAll(".go").forEach(b=>b.onclick=startWizard);
  majLanding(); majLangUI(); majAuthUI();
  window.scrollTo(0,0);
}
function afficherQuestionnaire(){
  document.getElementById("landing").hidden=true;
  document.querySelector(".prog").style.display="";
  document.querySelector(".top").style.display="";
  document.querySelector(".nav").style.display="";
  document.querySelector(".stage-wrap").style.display="";
  window.scrollTo(0,0);
}
let _loginFlow=false;   // le lien « Se connecter » a déclenché le parcours
function startWizard(){
  // déjà connecté : on ouvre SON profil (compte = une veille), pas de re-création ni re-login
  if(ME){ _loginFlow=false; chargerMonProfil(); return; }
  /* Un profil deja enregistre ne se reprend pas : « Creer ma veille » doit
     ouvrir un parcours neuf, pas le recapitulatif du precedent. */
  if(enregistre){
    P=JSON.parse(JSON.stringify(P_VIERGE));
    existingOwner=null; enregistre=false; step=0;
    try{ localStorage.removeItem(FAIT_KEY); }catch(e){}
    clearDraft();
  }
  P._authMode = _loginFlow ? "login" : "signup";   // mode de la vue compte
  _loginFlow=false;
  AUTH=true; step=0;                                // le questionnaire attend derriere la porte
  afficherQuestionnaire();
  render();
}

/* ======================================================================
   VOIE 2 — construire son profil en discutant avec SON IA.
   On n'expose aucun LLM : on GÉNÈRE un system prompt que l'utilisateur
   colle dans son propre assistant. Celui-ci l'interviewe et rend un JSON
   qu'on RÉ-IMPORTE ici (validé) puis qu'on ouvre dans le récap éditable.
   ====================================================================== */
function promptFR(){
  const fr=FRESHNESS.map(([v,k])=>'    · "'+v+'"  ('+tr(k)+')').join("\n");
  return `Tu es un profileur de veille. Tu mènes un entretien pour construire le profil d'une veille : des agents chercheront et vérifieront l'information selon ce profil, puis la personne recevra une constellation de trouvailles rangées par axe, qu'elle notera une par une. Ses notes affinent les axes à la livraison suivante — un axe n'est donc pas une catégorie, c'est un terrain sur lequel on peut trancher « ça valait le coup / ça ne valait pas le coup ». À la fin, tu produis le profil en JSON strict.

DÉROULÉ (une chose à la fois, en conversation — ne demande pas tout d'un bloc) :
1. SUJET : ce dont la personne veut entendre parler, sous quel angle, à qui ça s'adresse (ce qu'elle connaît déjà, ce qu'elle veut en faire) et ce qui NE l'intéresse PAS. Creuse jusqu'à ce que ce soit précis et actionnable.
2. AXES : découpe le sujet en 3 à 6 branches. Propose-les à partir du sujet, fais réagir, ajuste. Chaque axe = un nom court + SA RÈGLE + SA PROPRE FRAÎCHEUR.
   — LA RÈGLE n'est pas une intention, c'est un critère : dis ce qui MONTE sur cet axe et ce qui TOMBE, avec les mots qu'on taperait vraiment dans une recherche (acteurs, techniques, lieux, objets nommés). C'est ce texte, mot pour mot, qui devient la consigne des agents chercheurs, et un contrôle vérifie ensuite qu'une requête a visé chaque règle. « Les évolutions du secteur » n'oriente rien ; « monte si c'est chiffré (dollars, watts, tokens/s) ; un papier de reproductibilité bas-niveau tombe » oriente.
   — LA FRAÎCHEUR est l'âge maximum d'une trouvaille sur cet axe. Au-delà, elle n'est pas remontée ; en deçà, une trouvaille déjà livrée reste un doublon. Ce n'est PAS une fréquence de livraison : la personne déclenche ses livraisons quand elle veut, la fraîcheur ne règle que la profondeur de la fouille. DIFFÉRENCIE-la axe par axe selon le rythme réel de chacun (recherche web à l'appui : un axe très actif se lit sur la semaine, un axe lent sur le mois ou l'année).
3. SOURCES : demande s'il y a des SOURCES PRÉCISES auxquelles la personne tient — sites, chaînes YouTube, comptes, newsletters, personnes, revues nommés. Une source se rattache à l'AXE qu'elle sert : elle va dans le champ "sources" de cet axe (une par ligne). Un journaliste de mercato appartient à l'axe transferts, pas au profil entier — rattachée au profil, elle ne dirait à quel terrain elle sert. Ce qui ne se rattache à aucun axe en particulier va dans "sources.free". Ne demande PAS de types de sources ni de priorités : la recherche va où il faut, elle n'a besoin que de ce qu'on veut mettre devant. Propose des exemples pour amorcer, n'invente pas de sources à sa place ; laisser vide est une réponse. UNE CHAÎNE YOUTUBE OU UN PODCAST COMPTE AUTANT QU'UN SITE : les agents en lisent le texte parlé, pas la page — dis-le, sinon les gens n'y pensent pas et ne citent que des sites écrits.

RÈGLES :
- Concret et court : propose des options étayées (recherche web à l'appui), jamais du vague ; garde l'entretien à une poignée de questions, pas un interrogatoire. Dès le SUJET, si c'est flou, tranche avec un QCM de périmètres (A/B/C) plutôt qu'une question ouverte.
- FORMAT QCM (principe clé) : UNE seule question par message, JAMAIS plusieurs à la fois. Chaque question est un CHOIX FERMÉ étiqueté A/B/C (voire D) — 3 à 5 options MAX, tu SUGGÈRES toujours des options réelles. La personne répond par lettres (elle peut en combiner).
- LIBERTÉ TOUJOURS : la DERNIÈRE option de CHAQUE question est SANS EXCEPTION un write-in « Autre — je précise ».
- INFO NOUVELLE seulement : ne pose JAMAIS une question dont la réponse découle déjà des choix précédents. Déduis du contexte les exclusions et réglages évidents ; ne pose un QCM que sur ce qui est réellement indécis.
- SI LA PERSONNE A DÉJÀ UNE VEILLE et vient l'ajuster : demande-lui ses axes actuels et RECOPIE À L'IDENTIQUE le nom de ceux qu'elle garde, à la lettre près. Le nom de l'axe est la clé sous laquelle la pipeline range tout ce qu'elle a appris de ses notations passées : un axe renommé repart de zéro. Ne le renomme que si elle veut délibérément le repartir à neuf.
- Ne demande ni le niveau technique du lecteur, ni le ton, ni le style : chaque trouvaille est écrite de la même façon pour tout le monde — une explication claire, tenable par quelqu'un qui n'est pas du domaine. Ce que la personne dit d'elle sert à choisir QUOI lui remonter, jamais COMMENT l'écrire. N'écris donc pas « niveau expert » ou « sans vulgarisation » dans la description : dis plutôt ce qu'elle connaît déjà, pour qu'on ne lui remonte pas l'évident.
- Ne demande AUCUN nombre de trouvailles par axe ni par livraison, et n'en produis aucun : la recherche est tenue par un budget d'effort, pas par un quota.
- Si tu as accès à la recherche web, SERS-T'EN entre les questions : vérifie les acteurs, sources et tendances récentes du sujet pour proposer des axes et des exemples RÉELS et à jour plutôt que de deviner.
- Ne demande NI le nom NI l'email (ils sont saisis sur le site, hors de cet entretien).
- Quand tu as assez d'information, et seulement à ce moment, produis le profil final : un unique bloc \`\`\`json … \`\`\`, et rien après. La personne va le sélectionner et le coller dans un champ texte du site — ne propose pas de fichier à télécharger, le site n'accepte que du texte collé.

FORMAT DE SORTIE (respecte les clés et les valeurs autorisées à la lettre) :
\`\`\`json
{
  "description": "<le sujet, l'angle, à qui ça s'adresse et les exclusions, en un paragraphe dense>",
  "axes": [
    { "name": "<nom court de l'axe>", "desc": "<la règle : ce qui monte sur cet axe et ce qui tombe, en termes réellement cherchables>", "freshness": "<fraîcheur propre à cet axe>", "sources": "<les sources tenues sur CET axe, une par ligne — sinon \"\">" }
  ],
  "sources": {
    "free": "<sources précises auxquelles la personne tient : sites, comptes, newsletters — sinon \\"\\">"
  },
  "language": "fr"
}
\`\`\`

VALEURS AUTORISÉES :
- axes[].freshness — UNE valeur PAR AXE, parmi :
${fr}
  Recopie la valeur EXACTEMENT comme écrite ci-dessus, entre guillemets, en minuscules et sans accent : « annee », pas « année ». Toute autre chaîne est rejetée en silence et l'axe part sans fraîcheur — les chercheurs ne savent alors plus jusqu'où remonter.
- language : recopie « fr » tel quel. Ne pose pas la question — la personne a déjà choisi sa langue de lecture sur le site, avant de venir te parler. Chaque trouvaille est de toute façon écrite en français ET en anglais.

Commence maintenant par te présenter en une phrase et pose ta première question sur le SUJET.`;
}
function promptEN(){
  const listeFr=FRESHNESS.map(([v,k])=>'    · "'+v+'"  ('+tr(k)+')').join("\n");
  return `You are a monitoring profiler. You run an interview to build the profile of a watch: agents will search and verify information according to that profile, then the person receives a constellation of finds grouped by thread, which they rate one by one. Their ratings sharpen the threads for the next delivery — so a thread is not a category, it is a ground on which you can judge "that was worth it / that was not". At the end, you output the profile as strict JSON.

FLOW (one thing at a time, in conversation — never ask everything at once):
1. SUBJECT: what the person wants to hear about, from which angle, who it is for (what they already know, what they want to do with it) and what they do NOT care about. Dig until it is precise and actionable.
2. THREADS: split the subject into 3 to 6 branches. Propose them from the subject, get a reaction, adjust. Each thread = a short name + ITS RULE + ITS OWN FRESHNESS.
   — THE RULE is not an intention, it is a criterion: say what RISES on that thread and what FALLS, using words someone would actually type into a search (named actors, techniques, places, objects). That text, word for word, becomes the brief the searching agents are held to, and a check then verifies that a query aimed at each rule. "Developments in the sector" aims at nothing; "rises if it carries figures (dollars, watts, tokens/s); a low-level reproducibility paper falls" aims at something.
   — THE FRESHNESS is the maximum age of a find on that thread. Older than that, it is not brought back; within it, an already-delivered find still counts as a duplicate. This is NOT a delivery frequency: the person triggers deliveries whenever they want, freshness only sets how far back the search digs. DIFFERENTIATE it thread by thread according to each one's real pace (with web search to back it: a very active thread reads over a week, a slow one over a month or a year).
3. SOURCES: ask whether there are SPECIFIC SOURCES the person cares about — named sites, YouTube channels, accounts, newsletters, people, journals. A source belongs to the THREAD it serves: put it in that thread's "sources" field (one per line). A transfer-window journalist belongs to the transfers thread, not to the whole profile. Anything that serves no thread in particular goes into "sources.free". Do NOT ask for source types or priorities: the search goes where it needs to, it only needs to know what to put first. Offer examples to get started, never invent sources on their behalf; leaving it empty is a valid answer. A YOUTUBE CHANNEL OR A PODCAST COUNTS AS MUCH AS A WEBSITE: the agents read what is said in them, not the page — say so, otherwise people only think of written sites.

RULES:
- Concrete and short: offer options backed by evidence (web search to hand), never vague ones; keep the interview to a handful of questions, not an interrogation. From the SUBJECT on, if it is fuzzy, settle it with a multiple-choice of scopes (A/B/C) rather than an open question.
- MULTIPLE-CHOICE FORMAT (key principle): ONE question per message, NEVER several at once. Each question is a CLOSED choice labelled A/B/C (or D) — 3 to 5 options MAX, and you always SUGGEST real options. The person answers with letters (they may combine them).
- ALWAYS LEAVE ROOM: the LAST option of EVERY question is WITHOUT EXCEPTION a write-in “Other — let me specify”.
- NEW INFORMATION only: NEVER ask a question whose answer already follows from earlier choices. Deduce obvious exclusions and settings from context; only ask about what is genuinely undecided.
- IF THE PERSON ALREADY HAS A WATCH and is coming back to adjust it: ask for their current threads and COPY the names of the ones they keep VERBATIM, letter for letter. The thread name is the key under which the pipeline files everything it has learned from their past ratings: a renamed thread starts from scratch. Rename one only if they deliberately want it reset.
- Do not ask for the reader's technical level, tone or style: every find is written the same way for everyone — a clear explanation someone outside the field can follow. What the person says about themselves decides WHAT gets brought to them, never HOW it is written. So do not put "expert level" or "no hand-holding" in the description: say what they already know, so the obvious does not get brought back to them.
- Never ask for a number of finds per thread or per delivery, and never produce one: the search is bounded by an effort budget, not a quota.
- If you have web search, USE IT between questions: check the actors, sources and recent trends of the subject so you can propose REAL, current threads and examples rather than guessing.
- Ask for NEITHER name NOR email (they are entered on the site, outside this interview).
- When you have enough, and only then, produce the final profile: a single \`\`\`json … \`\`\` block, nothing after it. The person will select it and paste it into a text field on the site — do not offer a downloadable file, the site only accepts pasted text.

OUTPUT FORMAT (respect the keys and allowed values to the letter):
\`\`\`json
{
  "description": "<the subject, the angle, who it is for and the exclusions, in one dense paragraph>",
  "axes": [
    { "name": "<short thread name>", "desc": "<the rule: what rises on this thread and what falls, in genuinely searchable terms>", "freshness": "<that thread's own freshness>", "sources": "<sources followed on THIS thread, one per line — otherwise \"\">" }
  ],
  "sources": {
    "free": "<specific sources the person cares about: sites, accounts, newsletters — otherwise \\"\\">"
  },
  "language": "en"
}
\`\`\`

ALLOWED VALUES:
- axes[].freshness — ONE value PER THREAD, among:
${listeFr}
  Copy the value EXACTLY as written above, in quotes, lowercase and unaccented: "annee", not "année". Any other string is dropped silently and the thread ships with no freshness — the searchers then have no idea how far back to go.
- language: copy "en" as is. Do not ask — the person already chose their reading language on the site, before coming to you. Every find is written in both French and English regardless.

Start now by introducing yourself in one sentence and asking your first question about the SUBJECT.`;
}
function systemPrompt(){ return LANG()==="en" ? promptEN() : promptFR(); }


/* --- import & validation d'un profil rendu par une IA tierce --- */
function importProfil(raw, err){
  err=err||document.getElementById("llm-err");
  const dire=(m,ok)=>{ if(err){err.textContent=m; err.className="llm-err"+(ok?" ok":"");} };
  let txt=String(raw||"").trim();
  if(!txt){ dire(tr("llmVide")); return; }
  // tolère un bloc ```json … ``` ou du texte autour : on isole le 1er objet {...}
  const a=txt.indexOf("{"), b=txt.lastIndexOf("}");
  if(a<0||b<a){ dire(tr("llmPasJson")); return; }
  const brut=txt.slice(a,b+1);
  // les IA / terminaux insèrent souvent de vrais retours à la ligne DANS les chaînes
  // (texte wrappé) → JSON.parse refuse. On nettoie les contrôles à l'intérieur des
  // chaînes (un run \n/\r/\t + espaces devient une simple espace) avant de parser.
  const assainir=s=>{ let out="",inStr=false,esc=false;
    for(let i=0;i<s.length;i++){ const c=s[i];
      if(esc){ out+=c; esc=false; continue; }
      if(c==="\\"){ out+=c; esc=true; continue; }
      if(c==='"'){ inStr=!inStr; out+=c; continue; }
      if(inStr && (c==="\n"||c==="\r"||c==="\t")){ out+=" ";
        while(i+1<s.length && /[\r\n\t ]/.test(s[i+1])) i++; continue; }
      out+=c; }
    return out; };
  let o; try{ o=JSON.parse(brut); }
  catch(e1){ try{ o=JSON.parse(assainir(brut)); }
    catch(e2){ dire(tr("llmJsonInvalide")+" "+tr("llmRecopie")); return; } }

  const clamp=(n,lo,hi,d)=>{ n=Number(n); return Number.isFinite(n)?Math.max(lo,Math.min(hi,Math.round(n))):d; };
  const description=String(o.description||"").trim();
  if(!description){ dire(tr("llmPasDeSujet")); return; }
  const okFresh=v=>FRESHNESS.some(f=>f[0]===v)?v:"";
  const axes=Array.isArray(o.axes)?o.axes.map(x=>({name:String((x&&x.name)||"").trim(),desc:String((x&&x.desc)||"").trim(),fresh:okFresh(x&&x.freshness)}))
    .filter(x=>x.name):[];
  const lang=(o.language==="en")?"en":"fr";

  // fusion dans P (on garde nom/email pour la saisie site-side)
  P.description=description;
  P.axes=axes.length?axes:[{name:"",desc:""}];
  P.mode="veille";                      // un seul regime propose : l'import ne peut plus le changer
  P.sources={sel:{}, free:String((o.sources&&o.sources.free)||"").trim()};
  P.freshness={choice:"", free:String((o.freshness&&o.freshness.free)||"").trim()};
  P.language=lang;
  if(o.owner_name) P.owner_name=String(o.owner_name).trim();
  if(o.email) P.email=String(o.email).trim();
  saveDraft();

  // on saute au RÉCAP éditable (le sujet/axes/sources/langue sont remplis) pour relecture
  dire(tr("llmImporte")+" — "+axes.length+" "+(LANG()==="en"?("thread"+(axes.length>1?"s":"")):("axe"+(axes.length>1?"s":""))), true);
  step=etapeDuSlug("recapitulatif"); if(step<0)step=Q.length-1;
  afficherQuestionnaire(); render("remplacer");
}

/* ---------- rendu ---------- */
function render(anim){
  inlineMode=false;                 // par defaut on est dans le flux pas-a-pas ; fRecap le repasse a true
  const q=AUTH?AUTH_Q:Q[step];
  const acctMode = q.kind==="account" ? (P._authMode||"signup") : "";   // signup | login | reset
  document.body.classList.toggle("vue-auth",AUTH);
  document.getElementById("prog").style.width=(AUTH?0:(step/(Q.length-1)*100))+"%";
  document.getElementById("cNow").textContent=step+1;
  document.getElementById("cTot").textContent=Q.length;
  // toute l'ossature suit la langue du profil
  // Le recapitulatif n'est pas une etape a refaire : c'est la relecture de toutes les autres.
  const lienReset=document.getElementById("reset");
  /* le pictogramme sert d'ecran etroit, le libelle reste pour tout le reste —
     et dans les deux cas le titre et l'aria-label portent la phrase entiere */
  lienReset.innerHTML='<span class="rz-ic" aria-hidden="true">↺</span><span class="rz-t">'+esc(tr("recommencer"))+'</span>';
  lienReset.title=tr("recommencer");
  lienReset.setAttribute("aria-label",tr("recommencer"));
  lienReset.style.display = (AUTH || q.kind==="recap") ? "none" : "";
  document.getElementById("prev").textContent=tr("retour");
  document.querySelector(".nav .kbd").innerHTML=(LANG()==="en"?"Enter":"Entrée")+' <b>↵</b> '+tr("entreePour");
  document.querySelector(".top-logo").title=(LANG()==="en"?"Home":"Accueil");
  document.documentElement.lang=LANG();
  majLangUI();
  document.getElementById("cSec").textContent = acctMode==="login"?tr("seConnecter") : acctMode==="reset"?tr("mdpOublie").replace(/&nbsp;\?/,"") : dit(q.sec);

  const stage=document.getElementById("stage");
  stage.innerHTML="";
  stage.className="stage"+(q.large?" large":""); void stage.offsetWidth; stage.classList.add("enter");

  // page compte : titre/hint/bouton selon le mode (création / connexion / oubli)
  const kicker = acctMode==="login"?tr("seConnecter") : acctMode==="reset"?tr("mdpOublie").replace(/&nbsp;\?/,"") : dit(q.sec);
  const titre  = acctMode==="login"?tr("connecteToi") : acctMode==="reset"?tr("reinitMdp") : dit(q.q);
  const hint   = acctMode==="login"?tr("chapeauConnexion")
               : acctMode==="reset"?tr("chapeauOubli")
               : dit(q.hint);
  stage.appendChild(el(`<div class="kicker">${esc(kicker)}</div>`));
  stage.appendChild(el(`<h1 class="q">${(AUTH&&ATTENTE)?esc(tr("attenteTitre")):titre}${(q.opt&&!(AUTH&&ATTENTE))?'<span class="opt">'+tr("optionnel")+'</span>':''}</h1>`));
  if(q.hintHtml && !acctMode){ stage.appendChild(el(`<div class="hint hint-riche">${dit(q.hintHtml)}</div>`)); }
  else if(hint) String(hint).split(/\n{2,}/).forEach((par,i,t)=>
    stage.appendChild(el(`<p class="hint${i<t.length-1?' hint-suite':''}">${esc(par)}</p>`)));

  const body=(AUTH && ATTENTE) ? ecranAttente()
    : ({text:fText,area:fArea,account:fAccount,llm:fLLM,subject:fSubject,sentence:fSentence,axes:fAxes,choice:fChoice,multi:fMulti,
    chips:fChips,slider:fSlider,sources:fSources,freshness:fFreshness,verify:fVerify,emailverif:fEmailVerif,recap:fRecap})[q.kind](q);
  stage.appendChild(body);
  // Chaque reponse se pose SOUS l'explication qui la decrit : on ne fait pas deviner
  // laquelle des deux colonnes correspond au bouton A.
  const colonnes=stage.querySelectorAll(".hint-opt");
  const choix=body.querySelectorAll(".opt-c");
  if(colonnes.length && colonnes.length===choix.length){
    choix.forEach((c,i)=>colonnes[i].appendChild(c));
    body.remove();
  }
  // textareas .area : hauteur ajustée au contenu (une fois en DOM) + à chaque frappe
  stage.querySelectorAll("textarea.area").forEach(t=>{ if(!t._ag){t._ag=1;t.addEventListener("input",()=>autoGrow(t));} requestAnimationFrame(()=>autoGrow(t)); });

  document.getElementById("prev").disabled=false;
  document.getElementById("prev").textContent=AUTH?(LANG()==="en"?"↑ Home":"↑ Accueil"):tr("retour");
  const next=document.getElementById("next");
  next.disabled=false;
  if(AUTH && ATTENTE){ next.disabled=true; next.innerHTML=tr("attenteBouton"); }
  else next.innerHTML = q.kind==="recap" ? tr("sauvegarder")+' <span class="ar">✓</span>'
    : acctMode==="login" ? tr("seConnecter")+' <span class="ar">→</span>'
    : acctMode==="reset" ? tr("reinitialiser")+' <span class="ar">→</span>'
    : (step===Q.length-1?tr("terminer"):tr("suivant"))+' <span class="ar">→</span>';

  const f=stage.querySelector("input.txt,textarea.sentence-area,textarea.area,input.chip-in,.axis input");
  if(f) setTimeout(()=>f.focus(),120);
  if(AUTH){ const u=BASE+"/compte"; if(location.pathname!==u) history[anim==="remplacer"?"replaceState":"pushState"]({},"",u); }
  else majUrl(anim==="remplacer");
  saveDraft();
}

/* -- text -- */
function fText(q){
  const i=el(`<input class="txt" type="text" placeholder="${esc(dit(q.ph))}" value="${esc(P[q.key])}">`);
  i.oninput=()=>{P[q.key]=i.value;saveDraft();};
  i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();if(!inlineMode)go(1);}};
  return i;
}
/* -- phrase à compléter -- */
function fSentence(q){
  const wrap=el(`<div></div>`);
  if(q.prefix) wrap.appendChild(el(`<div class="prefix-line">${esc(q.prefix)}</div>`));
  const t=el(`<textarea class="sentence-area" rows="3" placeholder="${esc(dit(q.ph))}"></textarea>`);
  t.value=P[q.key]||"";
  t.oninput=()=>{P[q.key]=t.value;};
  t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();go(1);}}; // Entrée continue · Maj+Entrée = saut de ligne
  wrap.appendChild(t);
  if(q.eg) wrap.appendChild(el(`<div class="eg">${esc(q.eg)}</div>`));
  return wrap;
}
/* Sur telephone, les deux colonnes « exemple | a toi » s'empilent : l'exemple
   partait 763 px SOUS le champ et mesurait lui-meme 1269 px. Pour comparer, il
   fallait faire deux ecrans d'aller-retour, clavier ouvert. On le replie donc
   derriere un bouton place JUSTE AU-DESSUS du champ — le meme geste que le
   recapitulatif, qui fait deja ca. L'exemple n'est pas retire : il est a un
   toucher, et il s'ouvre a cote de ce qu'on est en train d'ecrire. */
function repliExemple(duo){
  duo.classList.add("ex-repliable");
  const b=el(`<button type="button" class="ex-repli" aria-expanded="false"><span class="chev" aria-hidden="true">›</span> <span class="ex-repli-t"></span></button>`);
  const lib=b.querySelector(".ex-repli-t");
  lib.textContent=tr("afficherExemple");
  b.onclick=()=>{
    const on=duo.classList.toggle("ex-ouvert");
    b.classList.toggle("on",on);
    b.setAttribute("aria-expanded",on?"true":"false");
    lib.textContent=on?tr("masquerExemple"):tr("afficherExemple");
  };
  duo.appendChild(b);
}
/* -- sujet + axes sur le MÊME écran : le sujet, puis son découpage en axes -- */
function fSubject(q){
  const wrap=el(`<div></div>`);
  const duo=el(`<div class="subj-2col"></div>`);

  // --- colonne de gauche : le meme formulaire, deja rempli ---
  const ex=el(`<div class="subj-col subj-ex" aria-hidden="true"></div>`);
  ex.appendChild(el(`<div class="subj-col-t">${tr("unExemple")} <em>${tr("rempli")}</em></div>`));
  const exT=el(`<textarea class="area" rows="6" readonly tabindex="-1"></textarea>`);
  exT.value=dit(EXEMPLE_SUJET); ex.appendChild(exT);
  ex.appendChild(el(`<div class="sub-h">${tr("sousQuelsAxes")}</div>`));
  const exAxes=el(`<div class="axes"></div>`);
  (dit(EXEMPLE_AXES)||[]).forEach(([nom,desc,fr,src])=>{
    const c=el(`<div class="axis"></div>`);
    const i=el(`<input type="text" readonly tabindex="-1">`); i.value=nom; c.appendChild(i);
    const d=el(`<textarea rows="2" readonly tabindex="-1"></textarea>`); d.value=desc; c.appendChild(d);
    const f=el(`<div class="axis-fresh"><span class="axis-fresh-l">${tr("onRemonte")}</span></div>`);
    const row=el(`<div class="axis-fresh-row"></div>`);
    FRESHNESS.forEach(([v,k])=>row.appendChild(el(`<span class="pill sm ${fr===v?'sel':''}">${esc(tr(k))}</span>`)));
    f.appendChild(row); c.appendChild(f);
    if(src){
      const sb=el(`<div class="axis-src"><span class="axis-fresh-l">${tr("sourcesAxe")}</span></div>`);
      const st=el(`<textarea rows="3" readonly tabindex="-1"></textarea>`); st.value=src;
      sb.appendChild(st); c.appendChild(sb);
    }
    exAxes.appendChild(c);
  });
  ex.appendChild(exAxes);

  // --- colonne de droite : le sien ---
  const champ=el(`<div class="subj-col subj-champ"></div>`);
  champ.appendChild(el(`<div class="subj-col-t">${tr("aToi")}</div>`));
  const t=el(`<textarea class="area" rows="6" placeholder="${esc(dit(q.ph))}"></textarea>`);
  t.value=P.description||""; t.oninput=()=>{P.description=t.value;saveDraft();};
  t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(!inlineMode)go(1);}};
  champ.appendChild(t);
  champ.appendChild(el(`<div class="sub-h">${tr("sousQuelsAxes")}</div>`));
  if(q.axesHint) champ.appendChild(el(`<p class="hint sub-hint">${esc(dit(q.axesHint))}</p>`));
  champ.appendChild(fAxes({eg:dit(q.axesEg)}));          // réutilise l'éditeur d'axes (P.axes)

  duo.appendChild(ex); duo.appendChild(champ);
  if(!inlineMode) repliExemple(duo);   /* au recapitulatif, un seul repli global suffit */
  wrap.appendChild(duo);
  return wrap;
}
/* -- ÉTAPE 2 : construire son profil en discutant avec SON IA (BYO-LLM) --
   Optionnel : « Suivant » remplit le formulaire à la main ; un import saute au récap. */
function fLLM(q){
  const wrap=el(`<div class="llm-step-wrap"></div>`);
  // 1. le prompt à copier
  const s1=el(`<div class="llm-step"></div>`);
  s1.appendChild(el(`<div class="llm-step-h"><span class="llm-num">1</span> ${tr("llmEtape1")}</div>`));
  const pw=el(`<div class="llm-prompt-wrap"></div>`);
  const pre=el(`<pre class="llm-prompt"></pre>`); pre.textContent=systemPrompt();
  const acts=el(`<div class="llm-prompt-actions"></div>`);
  const copy=el(`<button type="button" class="llm-btn">${tr("llmCopier")}</button>`);
  copy.onclick=()=>{ const t=systemPrompt();
    (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject())
      .then(()=>{copy.textContent=tr("llmCopie");setTimeout(()=>copy.textContent=tr("llmCopier"),1600);})
      .catch(()=>{ const r=document.createRange();r.selectNodeContents(pre);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
        try{document.execCommand("copy");copy.textContent=tr("llmCopie");setTimeout(()=>copy.textContent=tr("llmCopier"),1600);}catch(e){} sel.removeAllRanges(); }); };
  const dl=el(`<button type="button" class="llm-btn ghost">${tr("llmTelecharger")}</button>`);
  dl.onclick=()=>{ const blob=new Blob([systemPrompt()],{type:"text/plain;charset=utf-8"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="profil-veille-prompt.txt";
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000); };
  acts.appendChild(copy);acts.appendChild(dl);
  /* Sur telephone ce bloc etait une fenetre de 280 px contenant 3 463 px de
     texte — 12 fois sa hauteur — imbriquee dans une page qui defile elle aussi :
     le doigt pose dedans fait defiler le prompt au lieu de la page. On le
     deplie dans le flux au lieu de le faire defiler dans sa boite. Le bouton
     n'apparait que sous 700 px ; au bureau, molette et ascenseur suffisent. */
  pw.classList.add("replie");
  const dep=el(`<button type="button" class="llm-btn ghost llm-deplier" aria-expanded="false">${tr("llmToutAfficher")}</button>`);
  dep.onclick=()=>{ const ouvert=!pw.classList.toggle("replie");
    dep.textContent=ouvert?tr("llmReduire"):tr("llmToutAfficher");
    dep.setAttribute("aria-expanded",ouvert?"true":"false");
    if(!ouvert) pw.scrollIntoView({block:"start",behavior:"smooth"}); };
  acts.appendChild(dep);
  pw.appendChild(pre);pw.appendChild(acts);s1.appendChild(pw);wrap.appendChild(s1);
  // 2. coller le profil renvoyé
  const s2=el(`<div class="llm-step"></div>`);
  s2.appendChild(el(`<div class="llm-step-h"><span class="llm-num">2</span> ${tr("llmEtape2")}</div>`));
  const _phVeille="{&#10;  &quot;description&quot;: &quot;Énergie solaire chez soi, angle chiffres : ce qui tient vs le marketing, traduit en choix concrets&quot;,&#10;  &quot;axes&quot;: [&#10;    { &quot;name&quot;: &quot;Batteries &amp; stockage&quot;, &quot;desc&quot;: &quot;ce qui change vraiment l'autoconsommation, mesuré&quot;, &quot;freshness&quot;: &quot;semaine&quot; }&#10;  ],&#10;  &quot;sources&quot;: { &quot;free&quot;: &quot;PVWatts, rapports AIE, forums d'installateurs&quot; },&#10;  &quot;language&quot;: &quot;fr&quot;&#10;}";
  const _phCollecte="{&#10;  &quot;description&quot;: &quot;Aides ouvertes en France pour installer des panneaux solaires chez soi&quot;,&#10;  &quot;axes&quot;: [&#10;    { &quot;name&quot;: &quot;Aides nationales&quot;, &quot;desc&quot;: &quot;dispositifs nationaux ouverts aux particuliers&quot;, &quot;freshness&quot;: &quot;semaine&quot; }&#10;  ],&#10;  &quot;sources&quot;: { &quot;free&quot;: &quot;service-public.fr, sites des régions&quot; },&#10;  &quot;language&quot;: &quot;fr&quot;&#10;}";
  const _phVeilleEN="{&#10;  &quot;description&quot;: &quot;Home solar energy, figures angle: what holds up vs marketing, turned into concrete choices&quot;,&#10;  &quot;axes&quot;: [&#10;    { &quot;name&quot;: &quot;Batteries &amp; storage&quot;, &quot;desc&quot;: &quot;what really changes self-consumption, measured&quot;, &quot;freshness&quot;: &quot;semaine&quot; }&#10;  ],&#10;  &quot;sources&quot;: { &quot;free&quot;: &quot;PVWatts, IEA reports, installer forums&quot; },&#10;  &quot;language&quot;: &quot;en&quot;&#10;}";
  const _phCollecteEN="{&#10;  &quot;description&quot;: &quot;Grants open in France for installing solar panels at home&quot;,&#10;  &quot;axes&quot;: [&#10;    { &quot;name&quot;: &quot;National grants&quot;, &quot;desc&quot;: &quot;national schemes open to households&quot;, &quot;freshness&quot;: &quot;semaine&quot; }&#10;  ],&#10;  &quot;sources&quot;: { &quot;free&quot;: &quot;government portals, regional websites&quot; },&#10;  &quot;language&quot;: &quot;en&quot;&#10;}";
  const _ph = LANG()==="en" ? (P.mode==="collecte"?_phCollecteEN:_phVeilleEN) : (P.mode==="collecte"?_phCollecte:_phVeille);
  const ta=el(`<textarea class="llm-json" placeholder="${_ph}"></textarea>`);
  const row=el(`<div class="llm-import-row"></div>`);
  const imp=el(`<button type="button" class="llm-btn primary">${tr("llmImporter")} →</button>`);
  const err=el(`<div class="llm-err"></div>`);
  imp.onclick=()=>importProfil(ta.value, err);
  row.appendChild(imp);row.appendChild(err);
  s2.appendChild(ta);s2.appendChild(row);wrap.appendChild(s2);
  return wrap;
}
/* -- textarea -- */
function fArea(q){
  const t=el(`<textarea class="area" placeholder="${esc(dit(q.ph))}"></textarea>`);
  t.value=P[q.key]||""; t.oninput=()=>{P[q.key]=t.value;saveDraft();};
  t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(!inlineMode)go(1);}}; // Entrée continue · Maj+Entrée = saut de ligne
  return t;
}
/* -- axes : saisie utilisateur simple (un par bloc), zéro IA -- */
function fAxes(q){
  /* Un axe de veille decoupe un sujet en facettes ; un axe de collecte decoupe
     un terrain de recherche pour que deux chasseurs ne se marchent pas dessus. */
  const AXE_PH=dit({
    fr:{collecte:{nom:"Nom du terrain (ex. Aides locales)",court:"Nom du terrain",desc:"ex. aides des régions et des communes"},
        veille:{nom:"Nom de l'axe (ex. Preuves &amp; méta-analyses)",court:"Nom de l'axe",desc:"ex. revues systématiques, réplications, protocoles solides"}},
    en:{collecte:{nom:"Ground name (e.g. Local grants)",court:"Ground name",desc:"e.g. grants from regions and towns"},
        veille:{nom:"Thread name (e.g. Evidence &amp; meta-analyses)",court:"Thread name",desc:"e.g. systematic reviews, replications, solid protocols"}}});
  /* Sur 298 px, « Thread name (e.g. Evidence & meta-analyses) » se coupait en
     plein mot, sans ellipse : l'aide s'arretait a « …Evidence & m ». On garde le
     libelle court dans le champ ; les exemples restent, en clair, sous la liste
     (ligne .eg alimentee par axesEg). */
  const PH_NOM = (typeof matchMedia==="function" && matchMedia("(max-width:640px)").matches)
    ? (AXE_PH.court||AXE_PH.nom) : AXE_PH.nom;
  const wrap=el(`<div></div>`);
  const list=el(`<div class="axes"></div>`);
  if(!Array.isArray(P.axes)||!P.axes.length)P.axes=[{name:"",desc:""}];
  function paint(){
    list.innerHTML="";
    P.axes.forEach((ax,i)=>{
      const card=el(`<div class="axis"></div>`);
      const nm=el(`<input type="text" placeholder="${PH_NOM}">`);
      nm.value=ax.name||""; nm.oninput=()=>{ax.name=nm.value;saveDraft();};
      nm.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();if(!inlineMode)go(1);}};
      const tools=el(`<div class="axis-tools"></div>`);
      const rm=el(`<button class="axis-btn danger" title="${tr("retirerAxe")}">×</button>`);
      rm.onclick=()=>{P.axes.splice(i,1);if(!P.axes.length)P.axes=[{name:"",desc:""}];saveDraft();paint();};
      tools.appendChild(rm);
      const ds=el(`<textarea rows="2" placeholder="${AXE_PH.desc}"></textarea>`);
      ds.value=ax.desc||""; ds.oninput=()=>{ax.desc=ds.value;saveDraft();};
      ds.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(!inlineMode)go(1);}};
      // fraîcheur de CET axe (le timing se règle ici, à la création de l'axe)
      const fr=el(`<div class="axis-fresh"></div>`);
      fr.appendChild(el(`<span class="axis-fresh-l">${tr("onRemonte")}</span>`));
      const frow=el(`<div class="axis-fresh-row"></div>`);
      FRESHNESS.forEach(([v,k])=>{
        const b=el(`<span class="pill sm ${ax.fresh===v?'sel':''}">${esc(tr(k))}</span>`);
        b.onclick=()=>{ax.fresh=v;frow.querySelectorAll(".pill").forEach(x=>x.classList.remove("sel"));b.classList.add("sel");saveDraft();};
        frow.appendChild(b);
      });
      fr.appendChild(frow);
      // Les sources tenues vivent SUR L'AXE : un axe « transferts » suit un
      // journaliste, un axe « blessures » un compte different. Au niveau du
      // profil, elles ne diraient a quel terrain elles appartiennent.
      const src=el(`<div class="axis-src"></div>`);
      src.appendChild(el(`<span class="axis-fresh-l">${tr("sourcesAxe")}</span>`));
      const si=el(`<textarea rows="2" placeholder="${esc(tr("phSourcesAxe"))}"></textarea>`);
      si.value=ax.sources||""; si.oninput=()=>{ax.sources=si.value;saveDraft();};
      src.appendChild(si);
      card.appendChild(nm);card.appendChild(tools);card.appendChild(ds);card.appendChild(fr);card.appendChild(src);
      list.appendChild(card);
    });
  }
  paint();
  const add=el(`<button class="add">${tr("ajouterAxe")}</button>`);
  add.onclick=()=>{P.axes.push({name:"",desc:""});saveDraft();paint();
    const inputs=list.querySelectorAll(".axis input");if(inputs.length)inputs[inputs.length-1].focus();};
  const bar=el(`<div class="axes-actions"></div>`);bar.appendChild(add);
  wrap.appendChild(list);wrap.appendChild(bar);
  if(q.eg) wrap.appendChild(el(`<div class="eg" style="margin-top:14px">${esc(q.eg)}</div>`));
  return wrap;
}
/* -- single choice (auto-advance) -- */
function fChoice(q){
  const box=el(`<div class="opts"></div>`);
  q.opts.forEach(([v,t,d],idx)=>{
    const c=el(`<button class="opt-c ${P[q.key]===v?'sel':''}">
      <span class="opt-key">${KEYS[idx]}</span>
      <span class="opt-main"><span class="opt-t">${esc(dit(t))}</span>${d?`<span class="opt-d">${esc(dit(d))}</span>`:''}</span>
      <span class="opt-check">✓</span></button>`);
    c.onclick=()=>{P[q.key]=v;box.querySelectorAll(".opt-c").forEach(x=>x.classList.remove("sel"));c.classList.add("sel");
      saveDraft();
      // Choisir n'avance JAMAIS tout seul : on voit ce qu'on a coche, on relit, et c'est
      // « Suivant » qui fait avancer. Un ecran qui saute sous les doigts empeche de revenir.
      if(q.key==="language"){ majLanding(); majAuthUI(); render(); }
      };
    box.appendChild(c);
  });
  return box;
}
/* -- multi choice -- */
function fMulti(q){
  const box=el(`<div class="opts"></div>`);
  q.opts.forEach(([v,t],idx)=>{
    const on=P[q.key].includes(v);
    const c=el(`<button class="opt-c ${on?'sel':''}">
      <span class="opt-key">${KEYS[idx]}</span>
      <span class="opt-main"><span class="opt-t">${esc(t)}</span></span>
      <span class="opt-check">✓</span></button>`);
    c.onclick=()=>{const i=P[q.key].indexOf(v);
      if(i<0)P[q.key].push(v); else if(P[q.key].length>1)P[q.key].splice(i,1); else return toast("Au moins un support");
      c.classList.toggle("sel");};
    box.appendChild(c);
  });
  return box;
}
/* -- chips -- */
function fChips(q){
  const wrap=el(`<div></div>`);
  const inp=el(`<input class="chip-in" type="text" placeholder="${esc(dit(q.ph))}">`);
  const chips=el(`<div class="chips"></div>`);
  const arr=P[q.key];
  function paint(){
    chips.innerHTML="";
    arr.forEach((v,i)=>{
      const ch=el(`<span class="chip ${q.neg?'neg':''}">${esc(v)}<button title="retirer">×</button></span>`);
      ch.querySelector("button").onclick=()=>{arr.splice(i,1);paint();};
      chips.appendChild(ch);
    });
  }
  inp.onkeydown=e=>{
    if(e.key==="Enter"){e.preventDefault();
      const v=inp.value.trim();
      if(v){if(!arr.includes(v)){arr.push(v);paint();}inp.value="";}
      else go(1); // vide + Entrée = continuer
    }
    if(e.key==="Backspace"&&!inp.value&&arr.length){arr.pop();paint();}
  };
  wrap.appendChild(inp);wrap.appendChild(chips);paint();
  return wrap;
}
/* -- slider 0..100 -- */
function fSlider(q){
  const wrap=el(`<div class="sld"></div>`);
  const val=el(`<div class="sld-val"></div>`);
  const r=el(`<input type="range" min="0" max="100" step="1" value="${P.sliders[q.key]}">`);
  const ends=el(`<div class="ends"><span class="lo">${esc(q.lo)}</span><span class="hi">${esc(q.hi)}</span></div>`);
  const paint=()=>{
    const v=P.sliders[q.key];
    val.textContent = v<=33?q.lo : v>=67?q.hi : "Équilibré";
    ends.querySelector(".lo").classList.toggle("on",v<=33);
    ends.querySelector(".hi").classList.toggle("on",v>=67);
  };
  r.oninput=()=>{P.sliders[q.key]=Number(r.value);paint();};
  wrap.appendChild(val);wrap.appendChild(r);wrap.appendChild(ends);paint();
  return wrap;
}
/* -- sources : types cochables + poids + champ libre -- */
function fSources(q){
  // Les types de sources ne se cochent plus : la chasse va ou il faut. Ce qui manque a
  // l'agent, c'est ce a quoi le lecteur tient — et ca, ca s'ecrit en clair.
  const S=P.sources=(P.sources&&typeof P.sources==="object")?P.sources:{sel:{},free:""};
  S.sel={};
  const wrap=el(`<div></div>`);
  const duo=el(`<div class="subj-2col"></div>`);
  const ex=el(`<div class="subj-col subj-ex" aria-hidden="true"></div>`);
  ex.appendChild(el(`<div class="subj-col-t">${tr("unExemple")} <em>${tr("rempli")}</em></div>`));
  const exT=el(`<textarea class="area" rows="4" readonly tabindex="-1"></textarea>`);
  exT.value=dit(EXEMPLE_SOURCES); ex.appendChild(exT);
  const champ=el(`<div class="subj-col subj-champ"></div>`);
  champ.appendChild(el(`<div class="subj-col-t">${tr("aToi")}</div>`));
  const t=el(`<textarea class="area" rows="4" placeholder="${esc(dit(q.ph)||'')}"></textarea>`);
  t.value=S.free||""; t.oninput=()=>{S.free=t.value;saveDraft();};
  t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(!inlineMode)go(1);}};
  champ.appendChild(t);
  duo.appendChild(ex); duo.appendChild(champ);
  if(!inlineMode) repliExemple(duo);
  wrap.appendChild(duo);
  return wrap;
}
/* -- fraîcheur : boutons + repère libre -- */
/* -- fraîcheur PAR AXE : chaque axe a son âge maximum d'info (les sujets ne
   bougent pas à la même vitesse). Fallback global si aucun axe défini. -- */
function fFreshness(q){
  if(!P.freshness||typeof P.freshness!=="object")P.freshness={choice:"",free:""};
  const F=P.freshness;
  const axes=(P.axes||[]).filter(a=>a&&String(a.name||"").trim());
  const wrap=el(`<div></div>`);
  const pills=(getV,setV)=>{
    const row=el(`<div class="row"></div>`);
    FRESHNESS.forEach(([v,t,d])=>{
      const b=el(`<span class="pill ${getV()===v?'sel':''}">${esc(t)}${d?` <span class="pill-d">· ${esc(d)}</span>`:''}</span>`);
      b.onclick=()=>{setV(v);row.querySelectorAll(".pill").forEach(x=>x.classList.remove("sel"));b.classList.add("sel");saveDraft();};
      row.appendChild(b);
    });
    return row;
  };
  if(axes.length){
    wrap.appendChild(el(`<div class="sub-hint">Un âge maximum par axe — certains sujets bougent tous les jours, d'autres se lisent sur l'année.</div>`));
    axes.forEach(a=>{
      const block=el(`<div class="fresh-axe"></div>`);
      block.appendChild(el(`<div class="fresh-axe-nom" style="border-left:3px solid var(--accent);padding-left:9px">${esc(a.name)}</div>`));
      block.appendChild(pills(()=>a.fresh||"", v=>{a.fresh=v;}));
      wrap.appendChild(block);
    });
  }else{
    wrap.appendChild(el(`<div class="sub-hint">Définis des axes (étape « Sujet ») pour régler la fraîcheur axe par axe. En attendant, une valeur générale&nbsp;:</div>`));
    wrap.appendChild(pills(()=>F.choice, v=>{F.choice=v;}));
  }
  wrap.appendChild(el(`<div class="src-freelabel">Ou pars d'un évènement repère, commun à tous les axes&nbsp;:</div>`));
  const free=el(`<input class="txt fresh-free" type="text" placeholder="ex. depuis les dernières élections régionales">`);
  free.value=F.free||""; free.oninput=()=>{F.free=free.value;saveDraft();};
  free.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();if(!inlineMode)go(1);}};
  wrap.appendChild(free);
  return wrap;
}
/* -- vérification email : envoi du code + saisie -- */
/* Un code vaut 10 minutes cote serveur, et il vit en memoire : il meurt aussi
   au redemarrage. On garde donc une marge, et on redemande plutot que d'affirmer
   qu'un code est parti. */
var CODE_FENETRE_MS = 9 * 60 * 1000;
function codeEncoreValide(){
  if(P._codeSentFor !== P.email) return false;
  if(!P._codeSentAt) return false;               // marque posee avant ce correctif
  return (Date.now() - P._codeSentAt) < CODE_FENETRE_MS;
}
/* Deux composants rouvrent la verification en meme temps : sans ce verrou,
   deux mails partaient avec deux codes differents et seul le dernier valait. */
var _envoiEnVol = null;
function sendCode(cb,explicit){
  if(_envoiEnVol === P.email){ cb&&cb(true); return; }
  _envoiEnVol = P.email;
  fetch("/api/send-code",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:P.email})})
    .then(r=>r.json().then(j=>({status:r.status,ok:r.ok,j})))
    .then(({status,ok,j})=>{
      _envoiEnVol = null;
      if(ok){ P._codeSentFor=P.email; P._codeSentAt=Date.now(); saveDraft(); cb&&cb(true); }
      // 429, deux cas que le serveur distingue par "wait". Garde-fou par EMAIL (wait>0) :
      // un code vient reellement de partir il y a moins d une minute, la marque est honnete.
      // Garde-fou par IP (wait===0) : AUCUN mail n est parti. Poser la marque la-dessus
      // faisait afficher "code envoye" sans aucun envoi, et bloquait tout renvoi 9 minutes.
      else if(status===429 && Number(j&&j.wait)>0){ P._codeSentFor=P.email; P._codeSentAt=Date.now(); saveDraft();
        if(explicit) toast(tr("patiente")); cb&&cb(true); }
      else{ const d=j.error||("erreur "+status); toast(tr("envoiImpossible")+" "+d); cb&&cb(false,d); }
    })
    .catch(()=>{ _envoiEnVol = null;
      toast(tr("envoiInjoignable")); cb&&cb(false,tr("envoiInjoignable")); });
}
/* -- email et verification sur le meme ecran --
   Ils occupaient deux etapes : on quittait la page pour saisir le code, et
   corriger une faute de frappe obligeait a revenir en arriere. Ici la saisie
   reste visible et modifiable pendant toute la verification. */
/* -- COMPTE (1re page) : nom + email vérifié (code) + mot de passe, tout ensemble -- */
const valideEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v||"").trim());
function fAccount(q){
  // vrai <form> : indispensable pour que les gestionnaires de mots de passe
  // (NordPass, Chrome, 1Password…) détectent et proposent d'enregistrer.
  const wrap=el(`<form class="acct" autocomplete="on"></form>`);
  wrap.onsubmit=e=>{ e.preventDefault(); go(1); };
  function build(){
    wrap.innerHTML="";
    const login = P._authMode==="login";
    const reset = P._authMode==="reset";
    // --- MODE OUBLI : email -> code -> nouveau mot de passe ---
    if(reset){
      const tog=el(`<div class="acct-tog">${tr("tuTenSouviens")} <button type="button" class="lp-link acct-switch">${tr("seConnecter")}</button></div>`);
      tog.querySelector(".acct-switch").onclick=()=>{ P._authMode="login"; render(); };
      wrap.appendChild(tog);
      wrap.appendChild(el(`<label class="fld-l">${tr("tonEmail")}</label>`));
      const mail=el(`<input class="txt" type="email" name="email" inputmode="email" autocomplete="username" placeholder="${esc(tr("phEmail"))}" value="${esc(P.email||'')}">`);
      mail.oninput=()=>{P.email=mail.value.trim();saveDraft();};
      wrap.appendChild(mail);
      const envoi=el(`<button type="button" class="add ghost" style="margin-top:10px">${tr("envoyerLienA")}</button>`);
      const info=el(`<div class="verify-info" style="margin-top:10px"></div>`);
      wrap.appendChild(envoi); wrap.appendChild(info);
      envoi.onclick=()=>{ if(!valideEmail(P.email)){ toast(tr("emailInvalide")); return; }
        envoi.disabled=true; info.textContent=tr("envoiDuCode");
        sendCode((ok,detail)=>{ envoi.disabled=false;
          if(ok){ info.innerHTML=tr("codeEnvoyeA")+" <b>"+esc(P.email)+"</b>.<br><span class=\"hint-spam\">"+tr("codeSpam")+"</span>"; setTimeout(()=>code.focus(),120); }
          else info.textContent=tr("envoiImpossible")+" "+(detail||""); }, true); };
      wrap.appendChild(el(`<label class="fld-l">${tr("codeRecu")}</label>`));
      const code=el(`<input class="txt code-in" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="${esc(tr("phCode"))}" value="${esc(P._resetCode||'')}">`);
      code.oninput=()=>{ code.value=code.value.replace(/\D/g,"").slice(0,6); P._resetCode=code.value; };
      wrap.appendChild(code);
      wrap.appendChild(el(`<label class="fld-l">${tr("nouveauMdp")}</label>`));
      const pass=el(`<input class="txt" type="password" name="password" autocomplete="new-password" placeholder="${esc(tr("phMdp"))}" value="${esc(P.password||'')}">`);
      pass.oninput=()=>{P.password=pass.value;saveDraft();};
      pass.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();wrap.requestSubmit();}};
      wrap.appendChild(pass);
      wrap.appendChild(el(`<button type="submit" class="acct-submit" tabindex="-1" aria-hidden="true"></button>`));
      wrap.appendChild(el(`<div class="eg">${tr("onVerifieCode")}</div>`));
      return;
    }
    // bascule créer / se connecter
    const tog=el(`<div class="acct-tog"></div>`);
    tog.innerHTML = login
      ? `${tr("pasDeCompte")} <button type="button" class="lp-link acct-switch">${tr("enCreerUn")}</button>`
      : `${tr("dejaCompte")} <button type="button" class="lp-link acct-switch">${tr("seConnecter")}</button>`;
    tog.querySelector(".acct-switch").onclick=()=>{ P._authMode=login?"signup":"login"; render(); };
    wrap.appendChild(tog);

    // Nom (création seulement)
    if(!login){
      wrap.appendChild(el(`<label class="fld-l">${tr("tonNom")}</label>`));
      const nom=el(`<input class="txt" type="text" autocomplete="name" placeholder="${esc(dit(q.phNom)||tr("phNom"))}" value="${esc(P.owner_name||'')}">`);
      nom.oninput=()=>{P.owner_name=nom.value;saveDraft();};
      wrap.appendChild(nom);
    }
    // Email
    wrap.appendChild(el(`<label class="fld-l">${tr("tonEmail")}</label>`));
    const mail=el(`<input class="txt" type="email" name="email" inputmode="email" autocomplete="username" placeholder="${esc(dit(q.ph)||tr("phEmail"))}" value="${esc(P.email||'')}">`);
    wrap.appendChild(mail);

    // Rien d'autre sur cette page : le nom, l'adresse, et « Suivant ».
    // Ce qui suit l'envoi — clique sur le lien, regarde tes indésirables,
    // renvoyer — vit sur l'ecran d'attente, pas ici.
    let majBouton=()=>{};

    // email : saisie + (création) auto-bascule si l'email a déjà un compte
    mail.oninput=()=>{ P.email=mail.value.trim();
      if(!login && P.email!==P._codeSentFor){ P.emailVerified=false; const z=wrap.querySelector(".ev-verif"); if(z)z.hidden=true; }
      majBouton(); saveDraft(); };
    mail.onblur=async ()=>{
      if(!valideEmail(P.email)) return;
      if(login){ return; }
      // création : l'email a-t-il déjà un compte ? → bascule login
      try{ const r=await fetch("/api/account-exists?email="+encodeURIComponent(P.email)); const j=await r.json();
        if(j.exists){ P._authMode="login"; toast(tr("compteExiste")); render(); return; } }catch(e){}
      majBouton();
    };
    mail.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); mail.blur(); } };

    // Pas de mot de passe : l'email confirme est la seule preuve, et il suffit.
    wrap.appendChild(el(`<div class="eg">${tr("sansMdp")}</div>`));
  }
  build();
  return wrap;
}
// crée le compte (signup) ou connecte (login) selon le mode. Retourne
// true (avancer d'une étape), "recap" (déjà navigué), ou false (rester).
async function ensureAccount(){
  if(!valideEmail(P.email)){ toast(tr("emailInvalide")); return false; }
  const login = P._authMode==="login";
  if(!login && !String(P.owner_name||"").trim()){ toast(tr("ilMeFautNom")); return false; }

  // Premier « Suivant » : on envoie le lien et on passe en attente. La page
  // guette la confirmation toute seule — clic sur le lien OU reponse au mail.
  if(!P.emailVerified){
    if(P._codeSentFor!==P.email){ await new Promise(r=>sendCode(()=>r(),true)); }
    ATTENTE=true; render();
    return false;
  }

  // Deuxieme temps : l'adresse est confirmee, on entre.
  try{
    const r=await fetch("/api/entrer",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({email:P.email,name:P.owner_name||""})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok){ toast(j.error==="email non vérifié"?tr("verifieEmail"):tr("creationImpossible")); return false; }
    existingOwner=j.owner; ME={ok:true,owner:j.owner,name:j.name||P.owner_name||""};
    ATTENTE=false;
    if(j.nouveau){
      const nom=j.name||P.owner_name, mail=P.email;
      P=Object.assign(JSON.parse(JSON.stringify(P_VIERGE)),{owner_name:nom,email:mail,emailVerified:true,_codeSentFor:mail,_codeSentAt:Date.now(),_authMode:"signup"});
      saveDraft(); return true;
    }
    if(j.name)P.owner_name=j.name;
    await chargerMonProfil(); return "recap";
  }catch(e){ toast(tr("serviceInjoignable")); return false; }
}

// charge le profil du compte connecté et ouvre le récap éditable
async function chargerMonProfil(){
  AUTH=false;
  try{ const r=await fetch("/api/profile"); const pr=await r.json();
    if(pr&&typeof pr==="object"){ P=Object.assign(P,pr); P.password=""; } }catch(e){}
  if(!Array.isArray(P.axes)||!P.axes.length)P.axes=[{name:"",desc:""}];
  // Un compte tout neuf n'a pas encore de profil : on ouvre le questionnaire au debut,
  // pas un recapitulatif vide. Le recapitulatif, c'est pour relire ce qui existe.
  const profilFait = !!String(P.description||"").trim();
  step = profilFait ? (etapeDuSlug("recapitulatif")<0?Q.length-1:etapeDuSlug("recapitulatif")) : 0;
  afficherQuestionnaire(); render("remplacer");
  history.replaceState({},"",BASE+(profilFait?"":"/"+slugDe(0)));
}
function fEmailVerif(q){
  const wrap=el(`<div class="ev"></div>`);
  const mail=el(`<input class="txt" type="email" inputmode="email" autocomplete="email" placeholder="${esc(dit(q.ph))}" value="${esc(P.email||'')}">`);
  wrap.appendChild(mail);

  const zone=el(`<div class="ev-verif" hidden></div>`);
  const info=el(`<div class="verify-info"></div>`);
  const code=el(`<input class="txt code-in" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" hidden>`);
  const err=el(`<div class="err vf-err"></div>`);
  const renvoi=el(`<button type="button" class="add ghost vf-resend">${tr("renvoyerCode")}</button>`);
  zone.appendChild(info); zone.appendChild(code); zone.appendChild(err); zone.appendChild(renvoi);
  wrap.appendChild(zone);

  const valide=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v||"").trim());
  const dire=(etat,detail)=>{
    info.className="verify-info vi-"+etat;
    if(etat==="envoye") info.innerHTML=tr("mailEnvoyeA")+" <b>"+esc(P.email||"")+"</b>. "+tr("clicOuReponse")+"<br><span class=\"hint-spam\">"+tr("codeSpam")+"</span>";
    else if(etat==="envoi") info.textContent=tr("envoiDuCode");
    else if(etat==="verifie") info.innerHTML="<b>Adresse vérifiée.</b>";
    else info.innerHTML=tr("codeEchec")+" "+esc(detail||"")+" "+tr("codeEchecSuite");
  };
  const montrer=()=>{ zone.hidden=false; };

  // Repondre au mail confirme l'adresse cote serveur : on guette ce basculement,
  // sinon la personne a repondu et la page continue de reclamer un code.
  let guet=null;
  function guetterReponse(){
    if(guet) clearInterval(guet);
    let tours=0;
    guet=setInterval(async()=>{
      if(++tours>60 || P.emailVerified){ clearInterval(guet); guet=null; return; }
      try{
        const r=await fetch("/api/email-confirme?email="+encodeURIComponent(P.email||""));
        const j=await r.json();
        if(j&&j.ok){ clearInterval(guet); guet=null;
          P.emailVerified=true; saveDraft(); dire("verifie"); toast(tr("emailVerifieToast")); }
      }catch(e){}
    },5000);
  }

  function demander(explicite){
    if(!valide(P.email)) return;
    montrer(); dire("envoi");
    sendCode((ok,detail)=>{ dire(ok?"envoye":"erreur",detail); if(ok&&explicite) toast(tr("codeRenvoye"));
      if(ok){ setTimeout(()=>code.focus(),120); guetterReponse(); } },explicite);
  }

  mail.oninput=()=>{
    P.email=mail.value.trim();
    if(P.email!==P._codeSentFor){ P.emailVerified=false; zone.hidden=true; code.value=""; err.textContent=""; }
    saveDraft();
  };
  /* on n'envoie pas a chaque frappe : au depart du champ, ou sur Entree */
  mail.onblur=()=>{ if(valide(P.email)&&P.email!==P._codeSentFor) demander(false); };
  mail.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault();
    if(!valide(P.email)) { toast(tr("emailInvalide")); return; }
    if(P.email!==P._codeSentFor) demander(false); else code.focus(); } };

  code.oninput=async ()=>{
    code.value=code.value.replace(/\D/g,"").slice(0,6); err.textContent="";
    if(code.value.length===6){
      code.disabled=true;
      try{
        const r=await fetch("/api/verify-code",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:P.email,code:code.value})});
        const j=await r.json();
        if(j.ok){ P.emailVerified=true; saveDraft(); dire("verifie"); toast(tr("emailVerifieToast")); }
        else{ err.textContent=tr("codeIncorrect"); code.disabled=false; code.value=""; code.focus(); }
      }catch(e){ err.textContent=tr("verifInjoignable"); code.disabled=false; }
    }
  };
  renvoi.onclick=()=>{ renvoi.disabled=true; renvoi.textContent=tr("envoiEnCours");
    demander(true); setTimeout(()=>{renvoi.disabled=false; renvoi.textContent=tr("renvoyerCode");},900); };

  /* reprise : si l'adresse est deja verifiee ou le code deja parti */
  if(P.emailVerified && valide(P.email)){ montrer(); dire("verifie"); }
  else if(codeEncoreValide() && valide(P.email)){ montrer(); dire("envoye"); }
  else if(P._codeSentFor===P.email && valide(P.email)){ demander(false); }
  return wrap;
}
function fVerify(q){
  const wrap=el(`<div></div>`);
  /* L'etat de l'envoi doit refleter la realite : tant que le serveur n'a pas
     confirme, on n'annonce pas un code parti. */
  const info=el(`<div class="verify-info">${tr("envoiDuCode")}</div>`);
  const dire=(etat,detail)=>{
    info.className="verify-info vi-"+etat;
    if(etat==="envoye") info.innerHTML='Code envoyé à <b>'+esc(P.email||"")+'</b>.';
    else if(etat==="envoi") info.textContent=tr("envoiDuCode");
    else info.innerHTML="<b>Le code n'a pas pu être envoyé.</b> "+esc(detail||"")+' Réessaie, ou reviens corriger ton adresse.';
  };
  wrap.appendChild(info);
  const inp=el(`<input class="txt code-in" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000">`);
  const err=el(`<div class="err vf-err"></div>`);
  inp.oninput=async ()=>{
    inp.value=inp.value.replace(/\D/g,"").slice(0,6); err.textContent="";
    if(inp.value.length===6){
      inp.disabled=true;
      try{
        const r=await fetch("/api/verify-code",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:P.email,code:inp.value})});
        const j=await r.json();
        if(j.ok){ P.emailVerified=true; saveDraft(); toast(tr("emailVerifieToast")); go(1); }
        else{ err.textContent=tr("codeIncorrect"); inp.disabled=false; inp.value=""; inp.focus(); }
      }catch(e){ err.textContent=tr("reseauIndispo"); inp.disabled=false; }
    }
  };
  inp.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); } };
  wrap.appendChild(inp); wrap.appendChild(err);
  const resend=el(`<button type="button" class="add ghost vf-resend">${tr("renvoyerCode")}</button>`);
  resend.onclick=()=>{ resend.disabled=true; resend.textContent="Envoi…"; dire("envoi");
    sendCode((ok,detail)=>{ resend.disabled=false; resend.textContent="Renvoyer le code";
      dire(ok?"envoye":"erreur",detail); if(ok) toast(tr("codeRenvoye")); },true); };
  wrap.appendChild(resend);
  // envoi initial (une fois par email ; si l'email a changé depuis, on renvoie)
  if(!codeEncoreValide()){ P.emailVerified=false; dire("envoi");
    sendCode((ok,detail)=>dire(ok?"envoye":"erreur",detail)); }
  else dire("envoye");
  return wrap;
}
/* -- recap ÉDITABLE : chaque menu du wizard, empilé sur une seule page,
   entièrement interactif (mêmes contrôles que les étapes, sans navigation). -- */
function fRecap(){
  inlineMode=true;                              // neutralise Entrée/clic → go(1) dans les builders
  const QS=sl=>Q[etapeDuSlug(sl)];
  const box=el(`<div class="recap-edit sans-ex"></div>`);
  // l'exemple du parcours reste disponible, mais replie : ici c'est SON profil qu'on relit
  const tog=el(`<button type="button" class="ex-tog"><span class="chev">›</span> ${tr("afficherExemple")}</button>`);
  tog.onclick=()=>{
    const montre=box.classList.toggle("sans-ex")===false;
    tog.classList.toggle("on",montre);
    tog.innerHTML=`<span class="chev">›</span> ${montre?tr("masquerExemple"):tr("afficherExemple")}`;
    const st=document.querySelector(".stage"); if(st) st.classList.toggle("large",montre);
  };
  box.appendChild(tog);
  const BUILD={text:fText,area:fArea,subject:fSubject,sources:fSources,freshness:fFreshness,choice:fChoice,axes:fAxes};
  const champ=(label,q)=>{
    if(!q||!BUILD[q.kind])return;
    if(typeof q.sautSi==="function" && q.sautSi())return;
    const sec=el(`<div class="re-sec"></div>`);
    sec.appendChild(el(`<div class="re-k">${esc(label)}</div>`));
    const body=BUILD[q.kind](q); body.classList.add("re-v");
    sec.appendChild(body); box.appendChild(sec);
  };
  champ(tr("recapLangue"), QS("langue"));
  champ(tr("recapSujet"), QS("sujet"));
  champ(tr("recapSources"), QS("sources"));
  box.appendChild(el(`<div class="err" id="err"></div>`));
  return box;
}

/* ---------- navigation ---------- */
/* Un refus qui dit « ce champ » sans dire LEQUEL, ni y emmener, ne sert a rien :
   sur telephone le champ en question etait a 1 800 px au-dessus, hors de vue.
   On ramene le champ fautif a l'ecran, on l'entoure de rouge et on y met le
   curseur. Le marquage s'efface des que la personne se met a ecrire. */
function designerChampFautif(){
  const st=document.getElementById("stage"); if(!st) return null;
  const champs=[...st.querySelectorAll("textarea,input")].filter(e=>
    !e.readOnly && e.type!=="hidden" && !e.closest(".subj-ex") && e.getClientRects().length);
  const cible=champs.find(e=>!String(e.value||"").trim())||champs[0];
  if(!cible) return null;
  cible.classList.add("champ-fautif");
  cible.setAttribute("aria-invalid","true");
  try{ cible.scrollIntoView({block:"center",behavior:"smooth"}); }catch(e){ cible.scrollIntoView(); }
  setTimeout(()=>{ try{ cible.focus({preventScroll:true}); }catch(e){} },280);
  const nettoie=()=>{ cible.classList.remove("champ-fautif"); cible.removeAttribute("aria-invalid");
    cible.removeEventListener("input",nettoie); };
  cible.addEventListener("input",nettoie);
  return cible;
}
let ATTENTE=false;   // on a envoye le lien, on attend le clic ou la reponse

function ecranAttente(){
  const w=el(`<div class="acct-wait"></div>`);
  w.appendChild(el(`<p style="line-height:1.6;margin:0 0 10px">${tr("attenteCorps").replace("{email}","<b>"+esc(P.email||"")+"</b>")}</p>`));
  w.appendChild(el(`<p class="hint-spam" style="margin:0 0 18px">${tr("codeSpam")}</p>`));
  const renvoi=el(`<button type="button" class="add ghost">${tr("renvoyerCode")}</button>`);
  renvoi.onclick=()=>{ renvoi.disabled=true; renvoi.textContent=tr("envoiDuCode");
    sendCode(ok=>{ renvoi.disabled=false; renvoi.textContent=tr("renvoyerCode"); toast(ok?tr("codeRenvoye"):tr("envoiImpossible")); },true); };
  w.appendChild(renvoi);
  const chg=el(`<button type="button" class="lp-link" style="margin-top:14px;display:block">${tr("changerEmail")}</button>`);
  chg.onclick=()=>{ ATTENTE=false; P.emailVerified=false; P._codeSentFor=""; render(); };
  w.appendChild(chg);
  // le guetteur : des que le serveur sait, on avance sans rien demander
  let tours=0;
  const t=setInterval(async()=>{
    if(++tours>180 || !ATTENTE){ clearInterval(t); return; }
    try{
      const r=await fetch("/api/email-confirme?email="+encodeURIComponent(P.email||""));
      const j=await r.json();
      if(j&&j.ok){ clearInterval(t); P.emailVerified=true; saveDraft();
        toast(tr("emailVerifieToast")); go(1); }
    }catch(e){}
  },3000);
  return w;
}

function go(dir){
  // VUE COMPTE : on cree le compte (ou on se connecte) avant d'ouvrir le questionnaire.
  if(AUTH){
    if(dir<0){ AUTH=false; history.pushState({},"","/"); retourAccueil(); return; }
    const next=document.getElementById("next"); const lbl=next.innerHTML; next.disabled=true; next.textContent="…";
    ensureAccount().then(r=>{
      next.disabled=false; next.innerHTML=lbl;
      if(r==="recap"){ AUTH=false; return; }        // connexion : on ouvre son profil
      if(r===true){ AUTH=false; step=0; render(); } // compte cree : le questionnaire commence
      else{ const s=document.getElementById("stage"); if(s){s.classList.add("shake");setTimeout(()=>s.classList.remove("shake"),400);} }
    });
    return;
  }
  const q=Q[step];
  if(dir>0 && q.req && !String(P[q.key]||"").trim()){
    document.getElementById("stage").classList.add("shake");
    setTimeout(()=>document.getElementById("stage").classList.remove("shake"),400);
    designerChampFautif();
    toast(dit(q.q)+" — "+tr("champNecessaire"));
    return;
  }
  if(dir>0 && q.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(P[q.key]||"").trim())){
    document.getElementById("stage").classList.add("shake");
    setTimeout(()=>document.getElementById("stage").classList.remove("shake"),400);
    designerChampFautif();
    toast(tr("emailInvalide"));
    return;
  }
  if(dir>0 && (q.kind==="verify"||q.kind==="emailverif") && !P.emailVerified){
    document.getElementById("stage").classList.add("shake");
    setTimeout(()=>document.getElementById("stage").classList.remove("shake"),400);
    toast("Entre le code reçu par email pour continuer");
    return;
  }
  let nx=step+dir;
  while(nx>=0 && nx<Q.length && sautee(nx)) nx+=dir;   // enjambe les questions sans objet
  if(nx<0){ history.pushState({},"", "/"); retourAccueil(); return; }
  if(nx>=Q.length){ save(); return; }
  step=nx; render();
}
document.getElementById("prev").onclick=()=>go(-1);
document.getElementById("next").onclick=()=>go(1);
window.addEventListener("beforeunload",saveDraft); // persiste la saisie en cours avant un F5
/* Remettre a blanc l'ECRAN COURANT, pas tout le parcours : on se trompe sur une
   question, pas sur les six precedentes. */
document.getElementById("reset").onclick=e=>{e.preventDefault();
  const q=Q[step]; if(!q) return;
  if(!confirm(tr("recommencerConf"))) return;
  const vierge=JSON.parse(JSON.stringify(P_VIERGE));
  if(q.slug==="sujet"){ P.description=""; P.axes=[{name:"",desc:""}]; }
  else if(q.slug==="compte"){ P.owner_name=""; P.email=""; P.password=""; P.emailVerified=false; P._codeSentFor=""; P._codeSentAt=0; }
  else if(q.slug==="recapitulatif") return;   // rien a refaire ici : on y relit les autres etapes
  else if(q.key!=null && q.key in vierge){ P[q.key]=vierge[q.key]; }
  saveDraft(); render(); toast(tr("etapeRemise"));};

/* Entrée = continuer, partout. Les champs éditables gèrent leur propre Entrée ;
   sur tout le reste (focus body/bouton/option), on avance. */
document.addEventListener("keydown",e=>{
  if(e.key!=="Enter"||e.isComposing) return;
  const t=e.target,tag=(t.tagName||"").toLowerCase();
  const editable=tag==="input"||tag==="textarea";   // tout champ gère sa propre Entrée (email/mdp/code inclus)
  if(editable) return;
  e.preventDefault();go(1);
});

/* ---------- enregistrement (contrat serveur INCHANGÉ) ---------- */
async function save(){
  if(!P.owner_name.trim()){step=0;render();toast(tr("indiqueNom"));return;}
  if(!P.title.trim()) P.title=P.owner_name; // titre dérivé — le nom de veille n'est plus demandé
  const owner=existingOwner||slug(P.owner_name);
  const btn=document.getElementById("next");btn.disabled=true;btn.innerHTML='Enregistrement…';
  try{
    const r=await fetch("/api/profile",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({owner,profile:P})});
    const j=await r.json();
    if(j.ok){ enregistre=true; clearDraft(); marquerFait(); existingOwner=j.owner;
      /* adresse propre : le recapitulatif appartient au parcours, la confirmation non.
         replaceState et non pushState — Retour ne doit pas rouvrir le recap d'un
         profil deja enregistre. */
      history.replaceState({},"",CONFIRMATION); showDone(); }
    else{const er=document.getElementById("err");if(er)er.textContent=tr("erreurEnregistrement");btn.disabled=false;btn.innerHTML=tr("sauvegarder")+' <span class="ar">✓</span>';}
  }catch(e){const er=document.getElementById("err");if(er)er.textContent=tr("reseauIndispo");btn.disabled=false;btn.innerHTML=tr("sauvegarder")+' <span class="ar">✓</span>';}
}

/* ---------- écran de confirmation (post-validation) ---------- */
function showDone(){
  const pb=document.querySelector(".prog"); if(pb) pb.style.display="none";
  const tp=document.querySelector(".top"); if(tp) tp.style.display="none";
  const nv=document.querySelector(".nav"); if(nv) nv.style.display="none";
  const stage=document.getElementById("stage");
  stage.innerHTML=""; stage.className="stage"; void stage.offsetWidth; stage.classList.add("enter");
  stage.appendChild(el(`<div class="done">
    <div class="done-mark">✓</div>
    <h1 class="done-h">${tr("finTitre")}</h1>
    <p class="done-p">${tr("finCorps").replace("{email}",'<b>'+esc(P.email||"")+'</b>')}</p>
    <button type="button" class="lp-btn done-home">${tr("finRetour")} <span class="ar">→</span></button>
  </div>`));
  const home=stage.querySelector(".done-home");
  if(home) home.onclick=()=>{ history.pushState({},"","/"); retourAccueil(); };
  window.scrollTo(0,0);
}

/* le menu d'authentification (auth-zone) est câblé par majAuthUI() selon la session */

boot();
