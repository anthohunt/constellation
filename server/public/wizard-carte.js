/* ============ CHAMP DE CONSTELLATIONS — fond de la page d'accueil ============
   Une constellation principale (sujet libellé, axes, signaux) + des constellations
   secondaires réparties en profondeur, chacune réduite à son sujet.
   Tout est génératif : aucune donnée de veille n'est chargée ici.        */
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

/* Libellés d'illustration : des SUJETS et des THÈMES, jamais des faits datés —
   une vitrine ne doit pas afficher un signal qui n'existe pas. */
const AXES_L={
 fr:[
  {t:'Modèles & outils', sig:['Licences open-source','Coût d\'inférence','Contextes longs']},
  {t:'Adoption métier',  sig:['Copilotes en production','Retours d\'usage','Conduite du changement']},
  {t:'Cadre & risques',  sig:['Réglementation','Souveraineté des données','Sécurité des agents']},
  {t:'Marché',           sig:['Financements','Consolidation','Tarification']},
  {t:'Recherche',        sig:['Publications','Évaluations','Reproductibilité']}
 ],
 en:[
  {t:'Models & tools',   sig:['Open-source licences','Inference cost','Long contexts']},
  {t:'Adoption at work', sig:['Copilots in production','Field feedback','Change management']},
  {t:'Rules & risks',    sig:['Regulation','Data sovereignty','Agent security']},
  {t:'Market',           sig:['Funding','Consolidation','Pricing']},
  {t:'Research',         sig:['Publications','Evaluations','Reproducibility']}
 ]};
let AXES=AXES_L.fr;
/* Deuxième plan = la livraison précédente : d'autres thèmes, pour montrer
   que chaque livraison a son contenu et que les cartes s'empilent. */
const AXES_AVANT_L={
 fr:[['Quantification','Fenêtres de contexte'],['Pilotes internes','Formation des équipes'],
     ['Audits','Traçabilité'],['Levées de fonds','Rachats'],['Prépublications','Jeux de test']],
 en:[['Quantisation','Context windows'],['Internal pilots','Team training'],
     ['Audits','Traceability'],['Funding rounds','Acquisitions'],['Preprints','Test sets']]};
let AXES_AVANT=AXES_AVANT_L.fr;
/* sujets inventés, à titre d'illustration */
/* Un sujet par constellation, tous distincts : avec une liste courte le meme
   nom ressortait plusieurs fois a l'ecran. Volontairement varies et concrets —
   c'est ce qui illustre « le sujet de ton choix » mieux que des noms de secteurs. */
/* Un sujet par constellation, tous distincts : avec une liste courte le meme
   nom ressortait plusieurs fois a l'ecran. Volontairement varies et concrets —
   c'est ce qui illustre « le sujet de ton choix » mieux que des noms de secteurs. */
const SUJETS_L={
 fr:["Fret ferroviaire", "Métaux critiques", "Aciers bas carbone", "Verre plat", "Fonderie d'aluminium", "Papeterie recyclée", "Céramiques techniques", "Colles biosourcées", "Roulements industriels", "Câbles sous-marins", "Batteries sodium-ion", "Réseaux de chaleur", "Éolien flottant", "Hydrogène industriel", "Effacement électrique", "Nucléaire civil", "Photovoltaïque agricole", "Stockage gravitaire", "Cépages résistants", "Fermes verticales", "Aquaculture d'eau douce", "Pêche à pied", "Levures de brasserie", "Semences paysannes", "Apiculture urbaine", "Filière laine", "Sols vivants", "Mycélium matériau", "Prothèses imprimées", "Antibiorésistance", "Dépistage néonatal", "Silice au travail", "Télésurveillance cardiaque", "Douleur chronique", "Vaccins ARN vétérinaires", "Déserts médicaux", "Souveraineté du cloud", "Cybersécurité industrielle", "Fibre optique rurale", "Quantique post-classique", "Puces photoniques", "Réparabilité électronique", "Identité numérique", "Modération des plateformes", "Mobilité urbaine", "Rétrofit électrique", "Logistique du dernier kilomètre", "Ports intérieurs", "Voirie perméable", "Zones à faibles émissions", "Vélo cargo", "Autopartage rural", "Rénovation thermique", "Normes incendie ERP", "Béton de chanvre", "Réemploi de matériaux", "Toitures végétalisées", "Amiante en démolition", "Eau & assainissement", "Réutilisation des eaux usées", "Continuité écologique", "Polluants éternels", "Qualité de l'air intérieur", "Trait de côte", "Économie circulaire", "Assurance récolte", "Finance décentralisée", "Immobilier tertiaire", "Fonds de dotation", "Droit du sol lunaire", "Contentieux climatique", "Reprise d'entreprise", "Temps partagé", "Formation professionnelle", "Maladies professionnelles", "Édition indépendante", "Archives sonores", "Jeu vidéo indépendant", "Restauration d'œuvres", "Salles de cinéma", "Podcast documentaire", "Manuels scolaires", "Illettrisme", "Marché de l'occasion vélo", "Seconde main textile", "Consigne du verre", "Vente directe", "Marché du bois", "Épicerie de village", "Spatial commercial", "Débris orbitaux", "Observation de la Terre", "Drones civils", "Reproductibilité scientifique", "Publication ouverte", "Grand âge à domicile", "Aidants familiaux", "Sport & performance", "Tourisme durable", "Habitat partagé", "Bénévolat associatif", "Précarité étudiante"],
 en:["Rail freight", "Critical metals", "Low-carbon steel", "Flat glass", "Aluminium foundry", "Recycled paper mills", "Technical ceramics", "Bio-based adhesives", "Industrial bearings", "Submarine cables", "Sodium-ion batteries", "District heating", "Floating wind", "Industrial hydrogen", "Demand response", "Civil nuclear", "Agrivoltaics", "Gravity storage", "Resistant grape varieties", "Vertical farming", "Freshwater aquaculture", "Shore foraging", "Brewing yeasts", "Farmer seeds", "Urban beekeeping", "Wool supply chain", "Living soils", "Mycelium materials", "Printed prosthetics", "Antibiotic resistance", "Newborn screening", "Silica at work", "Cardiac telemonitoring", "Chronic pain", "Veterinary mRNA vaccines", "Medical deserts", "Cloud sovereignty", "Industrial cybersecurity", "Rural fibre", "Post-classical quantum", "Photonic chips", "Electronics repairability", "Digital identity", "Platform moderation", "Urban mobility", "Electric retrofit", "Last-mile logistics", "Inland ports", "Permeable roads", "Low-emission zones", "Cargo bikes", "Rural car sharing", "Thermal retrofit", "Fire safety codes", "Hempcrete", "Material reuse", "Green roofs", "Asbestos in demolition", "Water & sanitation", "Wastewater reuse", "Ecological continuity", "Forever chemicals", "Indoor air quality", "Shoreline retreat", "Circular economy", "Crop insurance", "Decentralised finance", "Office real estate", "Endowment funds", "Lunar land law", "Climate litigation", "Business succession", "Shared working time", "Vocational training", "Occupational diseases", "Independent publishing", "Sound archives", "Indie video games", "Artwork restoration", "Cinemas", "Documentary podcasts", "School textbooks", "Illiteracy", "Second-hand bike market", "Second-hand textiles", "Glass deposit return", "Direct-to-consumer sales", "Timber market", "Village grocers", "Commercial space", "Orbital debris", "Earth observation", "Civil drones", "Scientific reproducibility", "Open publishing", "Ageing at home", "Family carers", "Sport & performance", "Sustainable tourism", "Shared housing", "Community volunteering", "Student precarity"]};
let SUJETS=SUJETS_L.fr;
/* Le fond est construit une fois : on garde la table des correspondances pour
   retraduire ses etiquettes quand la langue change, sans tout reconstruire. */
const FOND_FR_EN=(()=>{ const m={};
  AXES_L.fr.forEach((a,i)=>{ m[a.t]=AXES_L.en[i].t; a.sig.forEach((g,k)=>{ m[g]=AXES_L.en[i].sig[k]; }); });
  AXES_AVANT_L.fr.forEach((p,i)=>p.forEach((g,k)=>{ m[g]=AXES_AVANT_L.en[i][k]; }));
  SUJETS_L.fr.forEach((t,i)=>{ m[t]=SUJETS_L.en[i]; });
  m["IA en entreprise"]="AI in the enterprise"; m["Ton sujet"]="Your subject"; m["Livraison précédente"]="Previous delivery";
  return m; })();
const FOND_EN_FR=Object.fromEntries(Object.entries(FOND_FR_EN).map(([f,e])=>[e,f]));
function majFond(){
  const t=LANG()==="en"?FOND_FR_EN:FOND_EN_FR;
  AXES=AXES_L[LANG()]; AXES_AVANT=AXES_AVANT_L[LANG()]; SUJETS=SUJETS_L[LANG()];
  document.querySelectorAll("#herolab *").forEach(e=>{
    if(e.children.length) return;
    const v=t[e.textContent.trim()]; if(v) e.textContent=v;
  });
}


const cvs=document.getElementById('herogl');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

if(cvs){
  const hote=cvs.parentElement;
  /* un ecran etroit ne tient pas la meme densite : voir le commentaire de taille() */
  const ETROIT = (hote.clientWidth||innerWidth) < 620;
  const PAL=[0x2dd4bf,0x818cf8,0xf472b6,0xfbbf24,0x4ade80,0x38bdf8,0xc084fc,0xfb923c];

  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0x0b1220,6000,19000);
  const cam=new THREE.PerspectiveCamera(42,1.6,1,20000);
  cam.position.set(0,0,1520);
  const rnd=new THREE.WebGLRenderer({canvas:cvs,antialias:true,alpha:true});
  rnd.setPixelRatio(1);   /* recalcule dans taille() selon la hauteur de page */
  const lab=new CSS2DRenderer({element:document.getElementById('herolab')});
  scene.add(new THREE.AmbientLight(0x8fa8d8,.75));
  const key=new THREE.DirectionalLight(0xffffff,1.1); key.position.set(1,1.3,1.4); scene.add(key);

  const etiquette=(txt,cls)=>{
    const d=document.createElement('div'); d.className='hlb '+cls; d.innerHTML=txt;
    return new CSS2DObject(d);
  };
  const halo=(()=>{
    const c=document.createElement('canvas'); c.width=c.height=128;
    const x=c.getContext('2d'), g=x.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.30,'rgba(255,255,255,.45)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g; x.fillRect(0,0,128,128);
    return new THREE.CanvasTexture(c);
  })();
  const bille=(r,coul,ec,seg)=>{
    const g=new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r,seg||16,(seg||16)*0.7),
      new THREE.MeshStandardMaterial({color:coul,emissive:coul,emissiveIntensity:ec*1.15,roughness:.32,metalness:.1})));
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:halo,color:coul,transparent:true,
      opacity:.62,blending:THREE.AdditiveBlending,depthWrite:false}));
    s.scale.setScalar(r*11.5); g.add(s);
    return g;
  };
  const trait=(a,b,coul,op)=>new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([a,b]),
    new THREE.LineBasicMaterial({color:coul,transparent:true,opacity:op}));

  const ASSIETTE=0.08;      /* inclinaison partagee par tout le champ */
  const VIT_ROT=0.0011;     /* une seule vitesse de rotation, un seul sens */
  const monde=new THREE.Group(); scene.add(monde);
  const amas=[];

  /* --- LA CONSTELLATION PRINCIPALE ---
     Elle seule garde des spheres et des libelles detailles : elle est au
     premier plan, c'est elle qu'on lit. Trois plans en profondeur = trois
     livraisons qui s'empilent ; les deux premiers portent leur contenu. */
  function constellationPrincipale(sujet){
    const grp=new THREE.Group();
    const DZ=760, NP=3;
    const signaux=[];
    for(let p=0;p<NP;p++){
      const plan=new THREE.Group(); plan.position.z=-p*DZ; grp.add(plan);
      const proche=1-p*0.30;
      const coeur=bille(p===0?17:12,0xdbe9ff,.9*proche,16); plan.add(coeur);
      if(p===0) coeur.add(etiquette('<i>'+(LANG()==="en"?"Your subject":"Ton sujet")+'</i><b>'+sujet+'</b>','core'));
      /* le plan « livraison precedente » reste dessine (les billes, les traits,
         la profondeur), mais sur ecran etroit ses etiquettes tombaient a 12 px
         de celles du premier plan : deux fois le meme mot l'un sur l'autre. */
      else if(p===1&&!ETROIT) coeur.add(etiquette('<i>'+(LANG()==="en"?"Previous delivery":"Livraison précédente")+'</i>','core avant'));

      for(let a=0;a<5;a++){
        const coul=PAL[a%PAL.length];
        const ang=(a/5)*Math.PI*2+p*0.42;
        const R=300+((a*37+p*53)%90);
        const inc=((a%3)-1)*0.30;
        const pa=new THREE.Vector3(Math.cos(ang)*R,Math.sin(ang)*R*0.78,Math.sin(inc)*150);
        const axe=bille(p===0?8:6,coul,.85*proche,16); axe.position.copy(pa); plan.add(axe);
        if(p===0) axe.add(etiquette(AXES[a].t,'axe'));
        else if(p===1&&!ETROIT) axe.add(etiquette(AXES[a].t,'axe avant'));
        plan.add(trait(new THREE.Vector3(0,0,0),pa,coul,.42*proche));

        const n=3+((a+p)%3);
        for(let s=0;s<n;s++){
          const da=(s-(n-1)/2)*0.26, dr=110+((s*61+a*29)%110);
          const ps=new THREE.Vector3(
            Math.cos(ang+da)*(R+dr), Math.sin(ang+da)*(R+dr)*0.78,
            Math.sin(inc)*150+((s%3)-1)*70);
          const sig=bille(p===0?3.6:2.6,coul,.75*proche,14); sig.position.copy(ps); plan.add(sig);
          /* sur ecran etroit on garde le coeur et les axes, pas les dix signaux :
             a cette echelle ils se chevauchaient les uns les autres */
          if(ETROIT){ /* pas d'etiquette de signal */ }
          else if(p===0&&s<2&&AXES[a].sig[s]) sig.add(etiquette(AXES[a].sig[s],'sig'));
          else if(p===1&&s<2&&AXES_AVANT[a]&&AXES_AVANT[a][s])
            sig.add(etiquette(AXES_AVANT[a][s],'sig avant'));
          plan.add(trait(pa,ps,coul,.24*proche));
          if(p<2) signaux.push({v:ps.clone().add(new THREE.Vector3(0,0,-p*DZ)),coul,p});
        }
      }
    }
    /* les fils : ce qui relie une livraison a la suivante */
    const a0=signaux.filter(s=>s.p===0), a1=signaux.filter(s=>s.p===1);
    for(let i=0;i<7&&a0.length&&a1.length;i++){
      const a=a0[(i*5)%a0.length], b=a1[(i*3)%a1.length];
      const mil=a.v.clone().add(b.v).multiplyScalar(.5);
      mil.x*=1.5; mil.y=mil.y*1.5+200;
      const c=new THREE.QuadraticBezierCurve3(a.v,mil,b.v);
      grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(44)),
        new THREE.LineBasicMaterial({color:a.coul,transparent:true,opacity:.34})));
    }
    return grp;
  }

  const principale=constellationPrincipale(LANG()==="en"?'AI in the enterprise':'IA en entreprise');
  monde.add(principale);
  /* calee sur la ligne du sous-titre : le coeur de la principale et la phrase
     "Automatisez votre veille personnalisee" sont a la meme hauteur. */
  /* sur ecran etroit la colonne de texte prend toute la largeur : la principale
     revient au centre, sinon la moitie de ses etiquettes sortait par la droite. */
  amas.push({g:principale,nx:ETROIT?0.02:0.29,fy:ETROIT?0.172:0.159,principale:true});

  /* ============ LE CHAMP, EN DEUX APPELS DE RENDU ============
     Chaque constellation de fond etait un groupe d'objets : 54 constellations
     faisaient ~216 appels de rendu, ce qui ne passe pas sans carte graphique
     rapide. Tout le champ tient desormais dans UN nuage de points et UN jeu de
     segments. La rotation de chaque constellation sur elle-meme et son
     placement a l'ecran sont calcules dans le shader, a partir de son ancre
     (nx, fy) et de sa profondeur — un redimensionnement ne touche donc que des
     uniformes, jamais la geometrie. */

  function construireChamp(specs){
    const pos=[],rel=[],anc=[],col=[],tai=[],prof=[],pha=[];
    const lp=[],lrel=[],lanc=[],lcol=[],lprof=[],lpha=[];
    const co=new THREE.Color();
    specs.forEach((sp,idx)=>{
      const al=n=>{const v=Math.sin((sp.graine*97.3+n*13.7))*43758.5453; return v-Math.floor(v);};
      const nAxes=3+Math.floor(al(1)*3), e=sp.ech, phase=al(91)*6.283;
      const pousser=(r,c,t)=>{rel.push(r.x,r.y,r.z); anc.push(sp.nx,sp.fy,0);
        col.push(c.r,c.g,c.b); tai.push(t); prof.push(sp.z); pha.push(phase);};
      const segment=(a,b,c)=>{ for(const q of [a,b]){ lrel.push(q.x,q.y,q.z);
        lanc.push(sp.nx,sp.fy,0); lcol.push(c.r,c.g,c.b); lprof.push(sp.z); lpha.push(phase);} };
      co.setHex(0xdbe9ff); pousser(new THREE.Vector3(0,0,0),co,210*e);
      for(let a=0;a<nAxes;a++){
        co.setHex(PAL[(a+sp.graine)%PAL.length]);
        const ang=(a/nAxes)*6.283+al(a+2)*0.5;
        const R=(300+((a*37)%90))*e, inc=((a%3)-1)*0.30;
        const ax=new THREE.Vector3(Math.cos(ang)*R,Math.sin(ang)*R*0.78,Math.sin(inc)*150*e);
        pousser(ax,co,150*e);
        segment(new THREE.Vector3(0,0,0),ax,co);
        const n=2+Math.floor(al(a+7)*3);
        for(let g=0;g<n;g++){
          const da=(g-(n-1)/2)*0.26, dr=(110+((g*61+a*29)%110))*e;
          const sg=new THREE.Vector3(Math.cos(ang+da)*(R+dr),Math.sin(ang+da)*(R+dr)*0.78,
                                     Math.sin(inc)*150*e+((g%3)-1)*70*e);
          pousser(sg,co,86*e);
          segment(ax,sg,co);
        }
      }
    });

    const uniformes={
      temps:{value:0}, camZ:{value:1520}, tanFov:{value:Math.tan(cam.fov*Math.PI/360)},
      ratio:{value:1.6}, hVis:{value:1400}, hChamp:{value:4000},
      assiette:{value:ASSIETTE}, carte:{value:halo}
    };
    const entete=`
      uniform float temps, camZ, tanFov, ratio, hVis, hChamp, assiette;
      attribute vec3 ancre; attribute vec3 rel; attribute float profZ; attribute float phase;
      vec3 placer(){
        float D = camZ - profZ;
        float hV = 2.0 * D * tanFov;
        float wV = hV * ratio;
        vec3 centre = vec3(ancre.x * wV, hVis * 0.5 - ancre.y * hChamp, profZ);
        float a = temps + phase;
        float ca = cos(a), sa = sin(a);
        float cb = cos(assiette), sb = sin(assiette);
        vec3 r = rel;
        r = vec3(r.x, r.y * cb - r.z * sb, r.y * sb + r.z * cb);
        r = vec3(r.x * ca - r.z * sa, r.y, r.x * sa + r.z * ca);
        return centre + r;
      }`;

    const gP=new THREE.BufferGeometry();
    gP.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(rel.length),3));
    gP.setAttribute('rel',new THREE.Float32BufferAttribute(rel,3));
    gP.setAttribute('ancre',new THREE.Float32BufferAttribute(anc,3));
    gP.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    gP.setAttribute('taille',new THREE.Float32BufferAttribute(tai,1));
    gP.setAttribute('profZ',new THREE.Float32BufferAttribute(prof,1));
    gP.setAttribute('phase',new THREE.Float32BufferAttribute(pha,1));
    gP.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
    const mP=new THREE.ShaderMaterial({
      uniforms:uniformes, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader:entete+`
        attribute float taille; varying vec3 vc;
        void main(){ vc=color;
          vec4 mv=modelViewMatrix*vec4(placer(),1.0);
          gl_PointSize=taille*(300.0/max(1.0,-mv.z));
          gl_Position=projectionMatrix*mv; }`,
      fragmentShader:`uniform sampler2D carte; varying vec3 vc;
        void main(){ vec4 t=texture2D(carte,gl_PointCoord);
          if(t.a<0.02) discard;
          gl_FragColor=vec4(vc,1.0)*t; }`,
      vertexColors:true
    });
    const nuage=new THREE.Points(gP,mP);
    nuage.frustumCulled=false;

    const gL=new THREE.BufferGeometry();
    gL.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(lrel.length),3));
    gL.setAttribute('rel',new THREE.Float32BufferAttribute(lrel,3));
    gL.setAttribute('ancre',new THREE.Float32BufferAttribute(lanc,3));
    gL.setAttribute('color',new THREE.Float32BufferAttribute(lcol,3));
    gL.setAttribute('profZ',new THREE.Float32BufferAttribute(lprof,1));
    gL.setAttribute('phase',new THREE.Float32BufferAttribute(lpha,1));
    gL.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
    const mL=new THREE.ShaderMaterial({
      uniforms:uniformes, transparent:true, depthWrite:false,
      vertexShader:entete+`
        varying vec3 vc;
        void main(){ vc=color;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(placer(),1.0); }`,
      fragmentShader:`varying vec3 vc; void main(){ gl_FragColor=vec4(vc,0.24); }`,
      vertexColors:true
    });
    const traits=new THREE.LineSegments(gL,mL);
    traits.frustumCulled=false;
    return {nuage,traits,uniformes};
  }

  /* SEMIS ORGANIQUE — tirage avec rejet, puis relaxation.
     Trois problemes regles ici :
     1. une grille jitteree laisse toujours des rangees visibles ;
     2. le hash a base de sin() utilise jusqu'ici est de mauvaise qualite : sur
        des indices consecutifs il se correle et forme des paquets (la densite
        en bas a droite venait de la) — remplace par un generateur mulberry32 ;
     3. un tirage uniforme laisse malgre tout des zones denses : quelques
        passes de repulsion egalisent les ecarts sans creer d'alignement.
     Graine fixe : le meme champ a chaque visite. */
  function mulberry32(a){ return function(){
    a|=0; a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296; }; }
  const hasard=mulberry32(20260721);
  const NB=92, DIST_MIN=0.150, VERT=1.7;   /* VERT : la page est plus haute que large */
  /* L'espacement n'est pas uniforme : en haut a droite le fond entrait en
     concurrence avec le bouton, le logo et la constellation principale.
     On y ecarte les constellations jusqu'a +60%. */
  const espacement=(nx,fy)=>{
    const versDroite=Math.max(0,Math.min(1,(nx-0.05)/0.70));
    const versHaut  =Math.max(0,Math.min(1,(0.34-fy)/0.42));
    return DIST_MIN*(1+0.60*versDroite*versHaut);
  };
  const X0=-0.82, X1=0.82, Y0=-0.20, Y1=1.20;
  const pts=[];
  let essai=0;
  while(pts.length<NB && essai<NB*300){
    essai++;
    const nx=X0+hasard()*(X1-X0), fy=Y0+hasard()*(Y1-Y0);
    if(fy>0.02 && fy<0.40 && nx>0.02 && nx<0.58) continue;   // place de la principale
    let trop=false;
    const rA=espacement(nx,fy);
    for(const q of pts){
      const dx=nx-q.nx, dy=(fy-q.fy)*VERT;
      const r=Math.max(rA,espacement(q.nx,q.fy));
      if(dx*dx+dy*dy < r*r){ trop=true; break; }
    }
    if(trop) continue;
    pts.push({nx,fy});
  }
  /* relaxation : chaque point s'ecarte de ses voisins trop proches */
  for(let passe=0;passe<6;passe++){
    for(let i=0;i<pts.length;i++){
      let dx=0,dy=0;
      for(let j=0;j<pts.length;j++){
        if(i===j) continue;
        const ax=pts[i].nx-pts[j].nx, ay=(pts[i].fy-pts[j].fy)*VERT;
        const d2=ax*ax+ay*ay;
        const seuil=Math.max(espacement(pts[i].nx,pts[i].fy),espacement(pts[j].nx,pts[j].fy))*1.6;
        if(d2>0 && d2<seuil*seuil){
          const d=Math.sqrt(d2), force=(seuil-d)/d*0.30;
          dx+=ax*force; dy+=ay*force;
        }
      }
      pts[i].nx=Math.max(X0,Math.min(X1,pts[i].nx+dx));
      pts[i].fy=Math.max(Y0,Math.min(Y1,pts[i].fy+dy/VERT));
    }
  }
  const specs=pts.map((pt,i)=>{
    const g=hasard();
    const ech=g>0.86 ? 0.95+hasard()*0.55 : 0.30+g*0.45;
    let nx=pt.nx;
    if(ech>0.9 && Math.abs(nx)<0.34) nx += (nx<0?-1:1)*0.30;   /* les grandes vers les bords */
    return {nx, fy:pt.fy, z:-180-hasard()*1900, ech, graine:i+3,
            sujet:SUJETS[i],   /* un indice unique par constellation */
            libelle: hasard()>0.10 && ech>0.33};
  });
  const champ=construireChamp(specs);
  monde.add(champ.nuage); monde.add(champ.traits);
  specs.forEach(sp=>{
    if(!sp.libelle) return;
    /* 92 sujets sur une colonne de 390 px se recouvriraient : sur ecran etroit
       on ne libelle que les grandes constellations (une douzaine). */
    if(ETROIT && sp.ech<0.95) return;
    const o=new THREE.Object3D(); o.position.z=sp.z;
    o.add(etiquette(sp.sujet,'core loin'));
    monde.add(o);
    amas.push({g:o,nx:sp.nx,fy:sp.fy});
  });

  /* --- cadrage, scroll, parallaxe, boucle --- */
  /* Sur telephone la page est tres haute et tres etroite : le canvas fait
     390 x 2950, soit un rapport de 0,13. Avec la meme largeur de monde qu'au
     bureau, chaque constellation se dessinait quatre fois plus petite — donc
     illisible — ET la camera se retrouvait a 23 000 unites, DERRIERE le plan de
     coupe lointain fixe a 20 000 : tout etait ecrete, le champ ne montrait plus
     que quelques points et pas UNE seule etiquette (mesure : 0 .hlb sur 390 px
     contre 114 sur 1440 px). D'ou les deux corrections ci-dessous :
     une largeur de monde plus courte quand l'ecran est etroit, et une distance
     de coupe + un brouillard qui suivent la camera au lieu d'etre figes. */
  const LARGEUR_MONDE = ETROIT ? 1250 : 2350;
  let hVisible=1400,hChamp=1400;      /* ce qu'on voit horizontalement, en unites de scene */
  function taille(){
    const r=hote.getBoundingClientRect();
    if(!r.width||!r.height) return;
    /* budget de pixels constant quelle que soit la hauteur de page */
    const BUDGET=3.0e6;
    rnd.setPixelRatio(Math.min(devicePixelRatio,Math.max(0.45,Math.sqrt(BUDGET/(r.width*r.height)))));
    rnd.setSize(r.width,r.height,false);
    lab.setSize(r.width,r.height);
    cam.aspect=r.width/r.height;
    /* on recule la camera pour garder la meme largeur visible, quelle que soit
       la hauteur de page — sinon un canvas tres haut retrecit le champ */
    const d=LARGEUR_MONDE/(2*Math.tan(cam.fov*Math.PI/360)*cam.aspect);
    cam.position.z=d;
    /* le plan de coupe et le brouillard se calent sur la distance reelle :
       aux valeurs du bureau (d ~ 7000) on retombe sur 6000 / 19000 / 20000. */
    scene.fog.near=d*0.855; scene.fog.far=d*2.71;
    cam.far=Math.max(20000,d*2.9);
    cam.updateProjectionMatrix();
    hVisible=LARGEUR_MONDE/cam.aspect;   /* le canvas couvre la page entiere */
    hChamp=hVisible;
    const tg=Math.tan(cam.fov*Math.PI/360);
    const U=champ.uniformes;
    U.camZ.value=cam.position.z; U.tanFov.value=tg; U.ratio.value=cam.aspect;
    U.hVis.value=hVisible; U.hChamp.value=hChamp;
    for(const a of amas){
      if(a.nx==null) continue;
      const D=cam.position.z-a.g.position.z;
      const hV=2*D*tg, wV=hV*cam.aspect;
      a.g.position.x=a.nx*wV;
      /* fy est une fraction de la PAGE : on part du haut du champ, pas du centre */
      a.g.position.y=hVisible*0.5-a.fy*hChamp;
    }
  }
  let souris={x:0,y:0}, vise={x:0,y:0};
  if(!reduce) addEventListener('pointermove',e=>{
    vise.x=(e.clientX/innerWidth-.5)*2; vise.y=(e.clientY/innerHeight-.5)*2;
  },{passive:true});
  addEventListener('resize',taille);
  new ResizeObserver(taille).observe(hote);
  new ResizeObserver(taille).observe(document.getElementById('landing'));
  taille();

  let vivant=true;
  new IntersectionObserver(es=>{ for(const e of es) vivant=e.isIntersecting; },{threshold:0})
    .observe(hote);

  /* rotation continue sur elle-même ; en mouvement réduit on ralentit
     de moitié et on coupe la parallaxe, mais on ne fige pas —
     la rotation EST le sujet de cette vitrine. */
  const FREIN=reduce?0.5:1;
  let t=0, trame=0;

  let dernierLab=0, dernierRendu=0, dernierScroll=-1, dernierBord=0;
  /* Le fond se construit apres coup : ses etiquettes se traduisent une fois posees. */
  window.majFond=majFond;
  [80,600,1600,3000].forEach(t=>setTimeout(()=>{ try{ majFond(); }catch(e){} },t));
  (function boucle(){
    requestAnimationFrame(boucle);
    if(!vivant||!hote.clientWidth) return;
    const now=performance.now();
    /* le champ ne depend plus du scroll : une image sur deux suffit */
    if(now-dernierRendu<30) return;
    dernierRendu=now;
    t+=0.0015*FREIN;
    if(!reduce){ souris.x+=(vise.x-souris.x)*.045; souris.y+=(vise.y-souris.y)*.045; }

    champ.uniformes.temps.value=t*0.75;     /* le champ tourne dans le shader */
    principale.rotation.y+=VIT_ROT*1.35*FREIN;
    principale.rotation.x=ASSIETTE-souris.y*0.06;
    cam.position.x=souris.x*45; cam.position.y=-souris.y*30;
    cam.lookAt(cam.position.x*0.5,cam.position.y*0.5,-460);
    rnd.render(scene,cam);
    /* les libelles ne bougent pas assez vite pour meriter 60 Hz */
    if(now-dernierLab>50){ lab.render(scene,cam); dernierLab=now; }
    /* Une etiquette qui touche un bord est tranchee en plein mot (« Forever
       chemicals » commencait hors ecran, « Inference c… » finissait dedans).
       On l'eteint plutot que de la couper. visibility, pas display : le rendu
       CSS2D reecrit display a chaque image, il ne touche pas a visibility.
       Deux passes — toutes les lectures, puis toutes les ecritures — pour ne
       pas declencher un recalcul de mise en page par etiquette. */
    if(now-dernierBord>200){
      dernierBord=now;
      const boite=document.getElementById("herolab"), M=6, aCacher=[];
      const cadre=boite.getBoundingClientRect();
      for(const el of boite.children){
        if(el.style.display==="none"){ aCacher.push([el,""]); continue; }
        const r=el.getBoundingClientRect();
        aCacher.push([el,(r.left<cadre.left+M||r.right>cadre.right-M)?"hidden":""]);
      }
      for(const [el,v] of aCacher) if(el.style.visibility!==v) el.style.visibility=v;
    }
  })();
}
