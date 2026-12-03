/* Local-only progressive enhancement. All copy exists in the HTML. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 767px)');
  const root = document.documentElement;
  const toggle = $('.motion-toggle');
  const scenes = $$('.scene');
  const chapters = $$('.chapter');
  const clamp = n => Math.max(0, Math.min(1, n));
  const lerp = (a, b, p) => a + (b - a) * p;
  const smooth = p => { p = clamp(p); return p * p * (3 - 2 * p); };
  let userStopped = false, cleanup = () => {}, loadedOnce = false;
  const media = scenes.map(el => ({el, video: el.querySelector('video'), ready:false, attempted:false, target:0}));

  // Keep all schedule copy readable without JavaScript or animation.
  const shiftChart = $('.shift-chart');
  const shiftList = $('.shift-tabs');
  const shiftTabs = $$('.shift-tabs button');
  const shiftPanels = $$('.shift-panel');
  function selectShift(index, focus = false) {
    shiftTabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      shiftPanels[i].hidden = i !== index;
    });
    if (focus) shiftTabs[index].focus();
    window.ScrollTrigger?.refresh();
  }
  if (shiftList && shiftTabs.length) {
    shiftList.setAttribute('role', 'tablist');
    shiftTabs.forEach((tab, index) => {
      tab.setAttribute('role', 'tab');
      shiftPanels[index].setAttribute('role', 'tabpanel');
      shiftPanels[index].setAttribute('aria-labelledby', tab.id);
      shiftPanels[index].tabIndex = 0;
      tab.addEventListener('click', () => selectShift(index));
      tab.addEventListener('keydown', event => {
        let next = index;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % shiftTabs.length;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + shiftTabs.length - 1) % shiftTabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = shiftTabs.length - 1;
        else return;
        event.preventDefault();
        selectShift(next, true);
      });
    });
    selectShift(1);
    shiftChart.hidden = false;
  }

  // Missing, invalid or undecodable MP4 files leave the still visible.
  function loadVideo(item) {
    if (item.attempted || reduce.matches || userStopped) return;
    item.attempted = true;
    const video = item.video;
    const size = mobile.matches ? 'sp' : 'pc';
    let fallback = false;
    const fail = () => {
      item.ready = false;
      item.el.classList.remove('video-ready');
      if (size === 'sp' && !fallback) { fallback = true; video.src = `assets/video/s${item.el.dataset.scene}-pc.mp4`; video.load(); }
    };
    video.addEventListener('error', fail);
    video.addEventListener('loadeddata', () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        item.ready = true;
        if (!reduce.matches && !userStopped) item.el.classList.add('video-ready');
      }
    });
    video.preload = 'auto';
    video.src = `assets/video/s${item.el.dataset.scene}-${size}.mp4`;
    video.load();
  }

  function loader() {
    if (loadedOnce) return;
    loadedOnce = true;
    const curtain = $('.loader');
    const images = scenes.map(s => s.querySelector('img'));
    let done = 0, current = 0, raf = 0, closed = false;
    curtain.classList.add('active');
    const end = () => {
      if (closed) return;
      closed = true; cancelAnimationFrame(raf);
      curtain.classList.add('leaving');
      setTimeout(() => curtain.classList.remove('active'), 1250);
    };
    images.forEach(img => {
      if (img.complete) done++;
      else { const finish = () => done++; img.addEventListener('load', finish, {once:true}); img.addEventListener('error', finish, {once:true}); }
    });
    const frame = () => {
      current += ((done / images.length) * 100 - current) * .1;
      $('.load-number').textContent = String(Math.round(current)).padStart(2, '0');
      if (current > 99.5 || reduce.matches || userStopped) end();
      else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    setTimeout(end, 4500); // Broken image/network must never trap the visitor.
  }

  function start() {
    cleanup();
    if (reduce.matches || userStopped || !window.gsap || !window.ScrollTrigger) return;
    const {gsap, ScrollTrigger} = window;
    gsap.registerPlugin(ScrollTrigger);
    root.classList.add('motion');
    toggle.hidden = false;
    toggle.textContent = '動きを止める';
    toggle.setAttribute('aria-pressed', 'false');
    const small = mobile.matches;
    const state = {progress:0};
    let progress = 0, frameId = 0, last = performance.now();
    const lenis = window.Lenis ? new window.Lenis({lerp:.1, smoothWheel:true, syncTouch:false, anchors:false}) : null;
    if (lenis) lenis.on('scroll', ScrollTrigger.update);
    const seq = [0, 1, 2, 3, 1, 4];
    const windowEl = $('.window-scene');
    const path = $('.blueprint path');
    const pathLength = path.getTotalLength();
    path.style.strokeDasharray = pathLength;
    // A single pinned stage spans the hero through chapter 4.
    const context = gsap.context(() => {
      gsap.to(state, {progress:5.999, ease:'none', scrollTrigger:{trigger:'.story', start:'top top', end:() => `+=${innerHeight * (small ? 8.5 : 10)}`, pin:'.stage', scrub:true, anticipatePin:1, invalidateOnRefresh:true}});
      if (!small && $('.day-track')) {
        const track = $('.day-track');
        gsap.to(track, {x:() => -Math.max(0, track.scrollWidth - innerWidth + innerWidth * .12), ease:'none', scrollTrigger:{trigger:'.daily', start:'top top', end:() => `+=${innerWidth * 1.15}`, pin:true, scrub:true, invalidateOnRefresh:true}});
      }
      gsap.to('.day-sky', {backgroundColor:'#b8c1af', ease:'none', scrollTrigger:{trigger:'.daily', start:'top 75%', end:'bottom top', scrub:true}});
      gsap.to('.sun', {x:small ? -90 : -450, y:180, scale:.6, ease:'none', scrollTrigger:{trigger:'.daily', start:'top bottom', end:'bottom top', scrub:true}});
      gsap.from('.unfold span', {y:40, opacity:0, stagger:.2, duration:1.2, ease:t => bezier(t), scrollTrigger:{trigger:'.invitation-copy', start:'top 80%'}});
      gsap.fromTo('.team-photo img', {scale:1.15,yPercent:-3}, {scale:1,yPercent:3,ease:'none',scrollTrigger:{trigger:'.invitation',start:'top bottom',end:'bottom top',scrub:true}});
    });
    // Same long-tail cubic-bezier as CSS: (.36,.14,0,1).
    function bezier(x) {
      let lo=0, hi=1, t=x;
      for(let i=0;i<12;i++){t=(lo+hi)/2;const bx=3*(1-t)*(1-t)*t*.36+t*t*t;if(bx<x)lo=t;else hi=t;}
      return 3*(1-t)*(1-t)*t*.14+3*(1-t)*t*t+t*t*t;
    }
    const geometries = small
      ? [[4,12,92,40],[6,12,88,39],[4,12,92,39],[4,12,92,39],[5,12,90,40],[4,12,92,40]]
      : [[42,14,54,74],[49,15,45,70],[8,17,46,69],[7,18,47,65],[6,13,49,76],[44,18,52,64]];
    const cameras = small
      ? [[1.25,1.06,-3,2,-1],[1.22,1.04,3,-3,1],[1.15,1.38,-2,2,-1],[1.02,1.05,0,0,0],[1.3,1.06,3,-2,1],[1.03,1,0,0,0]]
      : [[1.5,1.1,-6,5,-3],[1.4,1.04,6,-5,2.5],[1.12,1.58,-4,5,-2],[1.06,1.14,0,1,0],[1.5,1.07,5,-4,2],[1.12,1.02,2,0,-.6]];
    let cameraProgress = 0;
    function render(now) {
      frameId = requestAnimationFrame(render);
      if (document.hidden) {last=now;return;}
      if (lenis) lenis.raf(now);
      const dt = Math.min(64, now-last); last=now;
      const alpha=1-Math.pow(1-.1,dt/(1000/60));
      progress = lerp(progress,state.progress,alpha);
      cameraProgress = lerp(cameraProgress,progress,alpha);
      // 補間の誤差で progress がわずかに負になると geometries[-1] を読んで落ちるので 0〜5 に収める
      const phase=Math.max(0,Math.min(5,Math.floor(progress)||0));
      const local=progress-phase;
      const reveal=smooth(local/.28);
      const next=seq[phase], previous=seq[Math.max(0,phase-1)];
      scenes.forEach((el,i)=>{
        const visible = i===next || (reveal<1 && i===previous);
        el.style.visibility=visible?'visible':'hidden';
        el.style.opacity='1'; el.style.zIndex=i===next?'2':'1';
        el.style.clipPath='none';
        if(visible) loadVideo(media[i]);
      });
      const active=scenes[next];
      if(phase>0 && reveal<1){
        if(phase===1) active.style.clipPath=`inset(${(1-reveal)*48}% ${(1-reveal)*35}% round 35% 0 30% 0)`;
        else if(phase===2) active.style.clipPath=`inset(0 ${(1-reveal)*100}% 0 0)`;
        else if(phase===3) active.style.clipPath=`circle(${reveal*145}% at 43% 42%)`;
        else if(phase===4) active.style.clipPath=`inset(${(1-reveal)*50}% 0 ${(1-reveal)*50}% 0)`;
        else active.style.opacity=String(reveal);
      }
      const g0=geometries[Math.max(0,phase-1)], g1=geometries[phase];
      const gp=phase===0?1:smooth(local/.7);
      ['left','top','width','height'].forEach((key,j)=>windowEl.style[key]=`${lerp(g0[j],g1[j],gp)}%`);
      windowEl.style.clipPath=`inset(0 round ${small?70:lerp(115,35,smooth(local))}px 3px ${small?55:90}px 3px)`;
      for(const index of new Set([next,previous])) {
        const phaseFor=index===next?phase:Math.max(0,phase-1);
        const c=cameras[phaseFor];
        const p=clamp(cameraProgress-phaseFor);
        const transform=`translate3d(${lerp(c[2],c[3],p)}%,${lerp(2,-2,p)}%,0) scale(${lerp(c[0],c[1],p)}) rotate(${c[4]*(1-p)}deg)`;
        const item=media[index];
        item.el.querySelector('picture').style.transform=transform;
        item.video.style.transform=transform;
        if(item.ready && !item.video.seeking && !reduce.matches){
          const duration=item.video.duration;
          item.target=clamp(p)*Math.max(0,duration-.06);
          if(Number.isFinite(duration) && Math.abs(item.video.currentTime-item.target)>.035){try{item.video.currentTime=item.target;}catch{/* Keep poster on unsupported seek. */}}
        }
      }
      const chapterIndex=phase<=2?phase:phase===3?2:phase===4?3:4;
      chapters.forEach((el,i)=>{
        const show=i===chapterIndex;
        const entering=phase===0||phase===3?1:(phase===2||phase===5)&&!small?smooth((local-.62)/.2):smooth(local/.22);
        el.style.visibility=show?'visible':'hidden'; el.style.opacity=show?String(entering):'0';
        el.style.transform=`translateY(${show?(1-entering)*24:24}px)`;
        el.inert=!show;
      });
      $('.story-counter').textContent=`0${chapterIndex} — 04`;
      $('.story-progress i').style.transform=`scaleX(${progress/5.999})`;
      $('.blueprint').style.opacity=phase===0?String(1-clamp(local)):'0';
      path.style.strokeDashoffset=pathLength*(1-clamp(progress*1.7+.15));
      if(chapterIndex===1){
        $$('[data-count]').forEach((el,i)=>{const n=Number(el.dataset.count); const v=Math.round(n*smooth((local-i*.065)/.45)); el.textContent=el.dataset.sep==='no'?String(v):v.toLocaleString('en-US');});
        $$('.town i').forEach((el,i)=>{el.style.transform=`scaleY(${smooth((local-i*.07)/.4)})`;el.style.transformOrigin='bottom';});
      }
      if(chapterIndex===4 && !small) $('.future-track').style.transform=`translateX(${-smooth((local-.25)/.6)*290}px)`;
    }
    const magnet=$('.round-entry');
    const move=e=>{if(e.pointerType!=='mouse'||small)return;const r=magnet.getBoundingClientRect();gsap.to(magnet,{x:(e.clientX-r.left-r.width/2)*.12,y:(e.clientY-r.top-r.height/2)*.12,duration:.6,ease:bezier});};
    const leave=()=>gsap.to(magnet,{x:0,y:0,duration:.6,ease:bezier});
    magnet.addEventListener('pointermove',move);magnet.addEventListener('pointerleave',leave);
    frameId=requestAnimationFrame(render);
    loader();
    ScrollTrigger.refresh();
    cleanup=()=>{
      cancelAnimationFrame(frameId); context.revert(); lenis?.destroy();
      root.classList.remove('motion');
      magnet.removeEventListener('pointermove',move);magnet.removeEventListener('pointerleave',leave);gsap.killTweensOf(magnet);
      [windowEl,magnet,...chapters,...scenes,...$$('.scene picture'),...$$('.scene video'),...$$('.town i'),$('.future-track'),$('.blueprint'),path].forEach(el=>el.removeAttribute('style'));
      chapters.forEach(el=>el.inert=false);
      $$('[data-count]').forEach(el=>el.textContent=el.dataset.sep==='no'?el.dataset.count:Number(el.dataset.count).toLocaleString('en-US'));
      media.forEach(item=>{item.video.pause();item.el.classList.remove('video-ready');});
      cleanup=()=>{};
    };
    media.filter(item=>item.ready).forEach(item=>item.el.classList.add('video-ready'));
  }
  toggle.addEventListener('click',()=>{
    userStopped=!userStopped;
    const y=scrollY;
    start();
    toggle.textContent=userStopped?'動きを再開する':'動きを止める';
    toggle.setAttribute('aria-pressed',String(userStopped));
    if(userStopped) window.scrollTo(0,Math.min(y,document.documentElement.scrollHeight-innerHeight));
  });
  reduce.addEventListener('change',()=>{start();toggle.hidden=reduce.matches;});
  mobile.addEventListener('change',start);
  // Native anchors remain keyboard accessible and work even without JS.
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]');if(!a)return;
    const target=document.getElementById(a.hash.slice(1));if(!target)return;
    e.preventDefault();
    if(a.hash==='#home'){window.scrollTo({top:0,behavior:'instant'});return;}
    // Target coordinates are recalculated after pinning, never hardcoded.
    target.scrollIntoView({behavior:'instant',block:'start'});
    if(target.hasAttribute('tabindex'))target.focus({preventScroll:true});
    history.replaceState(null,'',a.hash);
  });
  try { start(); } catch(error) { cleanup();root.classList.remove('motion');chapters.forEach(el=>{el.inert=false;el.removeAttribute('style');});$('.loader').classList.remove('active');console.error('Motion fallback:',error); }
})();
