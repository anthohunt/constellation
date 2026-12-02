/* ============ CIEL — canvas génératif, zéro donnée chargée ============ */
(function(){
  const c=document.getElementById("sky"),x=c.getContext("2d");
  let W,H,stars=[],raf=null;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  function seed(){
    const L=document.documentElement.clientWidth, H2=document.documentElement.clientHeight;
    W=c.width=L*devicePixelRatio; H=c.height=H2*devicePixelRatio;
    c.style.width=L+"px"; c.style.height=H2+"px";
    const n=Math.round(L*H2/9000); stars=[];
    for(let i=0;i<n;i++) stars.push({
      x:Math.random()*W, y:Math.random()*H,
      r:(Math.random()*1.1+.3)*devicePixelRatio,
      a:Math.random()*.5+.12, s:Math.random()*.0009+.0002, p:Math.random()*6.28
    });
  }
  /* dessine une fois : un scintillement permanent coutait 60 passes de
     dessin par seconde en canvas 2D pour un gain visuel nul */
  function draw(){
    x.clearRect(0,0,W,H);
    for(const s of stars){
      x.globalAlpha=s.a; x.fillStyle="#cfe0ff";
      x.beginPath(); x.arc(s.x,s.y,s.r,0,6.283); x.fill();
    }
    x.globalAlpha=1;
  }
  function start(){ if(raf)cancelAnimationFrame(raf); seed(); draw(); }
  addEventListener("resize",start); start();
})();

/* ============ APERÇU — la VRAIE constellation, cadrée en vitrine, chargée au scroll ============ */
(function(){
  const viz=document.querySelector(".lp-ex-viz"); if(!viz) return;
  let charge=false;
  const io=new IntersectionObserver(es=>{
    for(const e of es){
      if(!e.isIntersecting||charge) continue;
      charge=true; io.disconnect();
      const f=document.createElement("iframe");
      f.src="/constellation.html?embed=1";
      f.setAttribute("tabindex","-1");
      f.setAttribute("aria-hidden","true");
      f.setAttribute("scrolling","no");
      f.addEventListener("load",()=>{
        f.classList.add("on");
        const ph=viz.querySelector(".lp-ex-ph"); if(ph) ph.remove();
      });
      viz.insertBefore(f,viz.firstChild);
    }
  },{rootMargin:"320px"});
  io.observe(viz);

  /* la vitrine tournait meme hors ecran et volait des images au fond */
  new IntersectionObserver(es=>{
    for(const e of es){
      const f=viz.querySelector("iframe");
      if(f&&f.contentWindow) f.contentWindow.postMessage(e.isIntersecting?"reprise":"pause","*");
    }
  },{threshold:0}).observe(viz);
})();

/* ---- ancien aperçu canvas, remplacé par la vraie constellation ---- */
(function(){
  const c=document.getElementById("exviz"); if(!c) return;
  const x=c.getContext("2d");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TEINTES=["#7fb0ff","#6ee7c9","#ffb877","#b8a4ff","#ff9ec7"];
  let W,H,plans=[],raf=null,t0=null;

  function seed(){
    const r=c.getBoundingClientRect();
    W=c.width=r.width*devicePixelRatio; H=c.height=r.height*devicePixelRatio;
    plans=[];
    // 7 livraisons = 7 plans, chacun avec ses axes et ses signaux
    for(let p=0;p<7;p++){
      const noeuds=[];
      for(let a=0;a<5;a++){
        const ang=(a/5)*6.283+p*.22, rad=.20+ (a%2)*.06;
        noeuds.push({ang,rad,axe:true,teinte:TEINTES[a]});
        const n=2+((p+a)%3);
        for(let s=0;s<n;s++){
          noeuds.push({ang:ang+(s-(n-1)/2)*.30, rad:rad+.13+Math.random()*.10,
                       axe:false, teinte:TEINTES[a], br:Math.random()});
        }
      }
      plans.push({z:p,noeuds});
    }
  }
  function draw(ts){
    if(t0===null) t0=ts;
    const t=(ts-t0)/1000;
    x.clearRect(0,0,W,H);
    const cx=W*.5, cy=H*.46, defile=reduce?2.2:((t*.16)%7);

    for(let i=plans.length-1;i>=0;i--){
      const p=plans[i];
      // profondeur : le plan avance vers l'observateur puis reboucle
      let d=p.z-defile; if(d<-1.2) d+=7;
      const persp=1/(1+d*.42);            // échelle perspective
      if(persp<=.06) continue;
      const fade=Math.min(1,Math.max(0,(persp-.10)*2.6))*Math.min(1,(7-d)/3.2);
      const ech=Math.min(W,H)*persp;

      // liens axe → signaux
      x.lineWidth=Math.max(.5,persp*1.5*devicePixelRatio);
      let axeCourant=null;
      for(const n of p.noeuds){
        const nx=cx+Math.cos(n.ang)*n.rad*ech, ny=cy+Math.sin(n.ang)*n.rad*ech;
        if(n.axe){ axeCourant={nx,ny,teinte:n.teinte};
          x.globalAlpha=fade*.22; x.strokeStyle=n.teinte;
          x.beginPath(); x.moveTo(cx,cy); x.lineTo(nx,ny); x.stroke();
        } else if(axeCourant){
          x.globalAlpha=fade*.13; x.strokeStyle=axeCourant.teinte;
          x.beginPath(); x.moveTo(axeCourant.nx,axeCourant.ny); x.lineTo(nx,ny); x.stroke();
        }
      }
      // billes
      for(const n of p.noeuds){
        const nx=cx+Math.cos(n.ang)*n.rad*ech, ny=cy+Math.sin(n.ang)*n.rad*ech;
        const r=(n.axe?3.1:1.5+(n.br||0)*1.5)*persp*devicePixelRatio*1.7;
        if(r<.25) continue;
        const halo=x.createRadialGradient(nx,ny,0,nx,ny,r*4.5);
        halo.addColorStop(0,n.teinte); halo.addColorStop(1,"rgba(0,0,0,0)");
        x.globalAlpha=fade*.30; x.fillStyle=halo;
        x.beginPath(); x.arc(nx,ny,r*4.5,0,6.283); x.fill();
        x.globalAlpha=fade; x.fillStyle=n.axe?"#ffffff":n.teinte;
        x.beginPath(); x.arc(nx,ny,r,0,6.283); x.fill();
      }
      // cœur du plan
      x.globalAlpha=fade*.9; x.fillStyle="#dbe9ff";
      x.beginPath(); x.arc(cx,cy,Math.max(.6,3.4*persp*devicePixelRatio),0,6.283); x.fill();
    }
    x.globalAlpha=1;
    if(!reduce) raf=requestAnimationFrame(draw);
  }
  function start(){ if(raf)cancelAnimationFrame(raf); t0=null; seed(); raf=requestAnimationFrame(draw); }

  // ne tourne que quand la carte est à l'écran
  const io=new IntersectionObserver(es=>{
    for(const e of es){
      if(e.isIntersecting) start();
      else if(raf){ cancelAnimationFrame(raf); raf=null; }
    }
  },{threshold:.05});
  io.observe(c);
  addEventListener("resize",()=>{ if(raf) start(); });
})();
