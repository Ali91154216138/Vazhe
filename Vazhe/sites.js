/* Optional player adapter for individual, user-approved sites only.
   Use what the player exposes. Never request a transcript or scrape page text. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  if(V.web || /(^|\.)youtube(?:-nocookie)?\.com$/i.test(location.hostname))return;
  let origin;
  try{
    const u=/^https?:$/.test(location.protocol)?location:new URL(globalThis.origin);
    if(/^https?:$/.test(u.protocol) && u.hostname && !/(^|\.)youtube(?:-nocookie)?\.com$/i.test(u.hostname))
      origin=u.protocol+'//'+u.hostname+'/*';
  }catch{}
  // PlayerJS uses an invisible, same-size about:blank frame to track resizing.
  if(!origin || window.frameElement?.id?.startsWith('pjsfrrs')){V.web={unavailable:true};return;}
  const T=V.playerText;
  const displays=[
    // PlayerJS gives only the subtitle layer a stable name. Its other
    // pjsdiv elements are menus, timers, an iframe resizer and controls.
    '[id^="pjs_"][id$="_subtitle"]','[id^="pjs_"][id$="_subtitles"]',
    'pjsdiv[id$="_subtitle"]','pjsdiv[id$="_subtitles"]',
    '.jw-captions-window','.xgplayer-subtitles','xg-text-track','.xg-text-track',
    '.dmp_Captions','.pxp-captions','.flowplayer-captions','.mejs-captions-text','.mejs__captions-text',
    '.vds-captions','media-captions-display','.vime-caption','.vime-captions','.vg-captions',
    '.webvtt-container','.webvtt-cue-display','.vtt-cue-container','.subtitles-container',
    '[data-cue]','[data-captions-display]','[part~="cue"]','[part~="captions-display"]',
    '.vjs-text-track-display','.plyr__captions','.jw-text-track-display','.jw-captions','.able-captions',
    '.shaka-text-container','.shaka-text-cue','.vp-captions','.vp-captions-wrapper',
    '.bmpui-ui-subtitle-overlay','.bmpui-ui-subtitle-label','.mejs__captions-layer','.mejs-captions-layer',
    '.dplayer-subtitle','.art-subtitle','.fluid_subtitles_container','.clappr-subtitles',
    '.fp-captions','.am-subtitle','.vime-captions','.vidstack-captions','media-captions',
    '[data-media-captions]','[data-part="captions"]','[data-testid="captions"]',
    '[data-a-target="player-overlay-closed-captions"]','.player-timedtext','.player-timedtext-text-container',
    '.atvwebplayersdk-captions-text','.dss-subtitle-renderer-container','.webvtt-cue',
    '.vtt-cue','.vjs-text-track-cue','.caption-window','.captions-text','.video-captions','.video-subtitles',
    '.subtitle-overlay','.captions-overlay','.caption-overlay','.subtitle-text','.caption-text',
    '[data-caption-text]','[data-subtitle-text]','[data-video-captions]','[data-video-subtitles]'
  ].join(',');
  const {language:isEnglish,visible,inside}=T;
  const prohibited=T.block.split(',').filter(rule=>!['[data-vazhe]','[data-vazhe-track]'].includes(rule)).join(',');
  let shadows=[],hint=null;
  const clean=t=>t.replace(/\r/g,'').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n').trim();
  function cueText(cue) {
    // Read text nodes only. Never insert player-supplied WebVTT markup.
    try {
      const fragment=cue.getCueAsHTML();
      for(const n of fragment.querySelectorAll('br'))n.replaceWith('\n');
      for(const n of fragment.querySelectorAll('rt'))n.remove();
      return clean(fragment.textContent);
    }catch{return typeof cue.text==='string'?clean(cue.text.replace(/<[^>]*>/g,'')):'';}
  }
  function englishTrack(track){
    if(track.kind!=='captions' && track.kind!=='subtitles')return false;
    if(track.language)return isEnglish(track.language);
    if (track.label && /(?:español|spanish|français|french|italiano|russian|chinese|german|deutsch|arabic|farsi|persian|日本語|中文|فارسی)/i.test(track.label))return false;
    return true;
  }
  function hiddenTrack(video){
    // Some canvas players keep an English TextTrack active in hidden mode.
    // Read it only on explicit selection. Never turn on or fetch a track.
    return Array.from(video.textTracks||[]).find(t=>t.mode==='hidden' && englishTrack(t) &&
      (t.cues?.length || t.activeCues?.length) &&
      (t.language && !/^und/i.test(t.language) || /\b(?:english|eng|en)\b/i.test(t.label||'')));
  }
  const currentText=track=>[...new Set(Array.from(track.activeCues||[],cueText).filter(Boolean))].join('\n');
  function domBlocks(video,rect,options){
    return T.find(video,rect,displays,{shadows,hint,...options});
  }
  const overlayCSS=[
    ':host{all:initial!important;display:flex!important;box-sizing:border-box!important;position:fixed!important;',
    'inset:auto!important;left:var(--left)!important;top:var(--top)!important;width:var(--width)!important;height:0!important;',
    'align-items:flex-end!important;justify-content:center!important;overflow:visible!important;pointer-events:none!important;',
    'z-index:2147483640!important;visibility:visible!important;margin:0!important;padding:0!important;border:0!important;',
    'background:transparent!important;transform:none!important;transition:none!important;opacity:1!important;animation:none!important;max-width:none!important}',
    ':host::backdrop{pointer-events:none;background:none}',
    'div{display:block;flex:none;max-width:94%;width:max-content;white-space:pre-line;text-wrap:balance;color:white;',
    'background:#03090ad9;text-shadow:0 1px 2px black;overflow-wrap:anywhere;border-radius:.2em;',
    'box-sizing:border-box;padding:.06em .36em;pointer-events:none;text-align:center;direction:ltr;',
    'font:570 var(--font,22px)/1.32 "Vazhe Sans","Segoe UI",Arial,sans-serif}',
    ':host([data-click]) div{pointer-events:auto;cursor:pointer;user-select:none}'
  ].join('');
  class TrackDisplay {
    constructor(video){
      this.video=video;
      const host=this.host=document.createElement('div');
      host.dataset.vazheTrack='';host.setAttribute('translate','no');
      host.setAttribute('aria-hidden','true');
      if(host.showPopover)host.setAttribute('popover','manual');
      const shadow=host.attachShadow({mode:'open'});
      const style=document.createElement('style');style.textContent=overlayCSS;
      const box=this.box=document.createElement('div');
      box.dataset.vazheLine='';box.lang='en';box.dir='ltr';
      shadow.append(style,box);
      const hide=this.hide=document.createElement('style');
      hide.textContent='video[data-vazhe-native]::cue{color:transparent!important;background-color:transparent!important;text-shadow:none!important;opacity:0!important}';
      const root=video.getRootNode();
      (root===document?document.head||document.documentElement:root).append(hide);
      video.setAttribute('data-vazhe-native','');
      document.documentElement.append(host);
      V.prepareFonts();
    }
    draw(text,rect) {
      this.host.toggleAttribute('data-click',clickable);
      if(!this.host.isConnected)document.documentElement.append(this.host);
      if(this.box.textContent!==text)this.box.textContent=text;
      if(this.host.hasAttribute('popover') && !this.host.matches(':popover-open')) {
        try {this.host.showPopover();}catch{this.host.removeAttribute('popover');}
      }
      const set=(name,n)=>{
        const value=Math.round(n)+'px';
        if(this.host.style.getPropertyValue(name)!==value)this.host.style.setProperty(name,value);
      };
      const size=Math.round(Math.min(43,Math.max(14,Math.min(rect.height*.054,rect.width*.032))));
      const offset=Math.min(rect.height*.27,Math.max(this.video.controls?51:22,rect.height*.115));
      set('--font',size);set('--left',rect.left);set('--width',rect.width);set('--top',rect.bottom-offset);
    }
    remove(){
      this.video.removeAttribute('data-vazhe-native');this.hide.remove();this.host.remove();
    }
  }
  // Some Able Player pages draw an English track below an embedded YouTube
  // player. Its captions live on the approved parent page. Use only an
  // explicitly API-enabled embed for playback, without entering its frame.
  const playerFrames='.able-vidcap-container .able-media-container > iframe[src]';
  function embeddedOrigin(frame){
    try{
      const url=new URL(frame.src);
      if(url.protocol==='https:' && /^(?:www\.)?youtube(?:-nocookie)?\.com$/.test(url.hostname) &&
         url.pathname.startsWith('/embed/') && url.searchParams.get('enablejsapi')==='1' &&
         url.searchParams.get('origin')===location.origin)return url.origin;
    }catch{}
    return null;
  }
  class EmbeddedMedia extends EventTarget {
    constructor(frame){
      super();
      this.frame=frame;this.requested=0;
      this.scope=frame.closest('.able-wrapper,.able');
      this.status=this.scope?.querySelector('.able-status');
      this.playing=this.isPlaying();
      this.observe=new MutationObserver(()=>{
        const playing=this.isPlaying();
        if(!playing)this.requested=0;
        if(!this.playing && playing)this.dispatchEvent(new Event('play'));
        this.playing=playing;
      });
      if(this.status)this.observe.observe(this.status,{childList:true,characterData:true,subtree:true});
    }
    get currentSrc(){return this.frame.src;}
    get isConnected(){return this.frame.isConnected;}
    get readyState(){return this.status?.isConnected?3:0;}
    get paused(){return this.requested>performance.now() || !this.isPlaying();}
    get ended(){return /^(ended|stopped)$/i.test(this.status?.textContent?.trim()||'');}
    isPlaying(){
      return /^playing$/i.test(this.status?.textContent?.trim()||'') ||
        !!this.scope?.querySelector('.able-button-handler-play .able-icon-pause');
    }
    command(name){
      const origin=embeddedOrigin(this.frame);
      if(!origin || !this.isConnected)return;
      // Only two fixed transport commands. No word or caption is included.
      this.frame.contentWindow?.postMessage(JSON.stringify({event:'command',func:name,args:[]}),origin);
    }
    pause(){
      if(this.paused)return;
      this.requested=performance.now()+900;
      this.command('pauseVideo');
    }
    async play(){
      if(!this.paused || this.ended)return;
      this.requested=0;
      this.command('playVideo');
    }
    disconnect(){this.observe.disconnect();}
  }
  class VideoState {
    constructor(video,notify){
      this.video=video;this.notify=notify;this.roots=[];this.tracks=new Set();
      this.abort=new AbortController();
      this.on=(node,event)=>node.addEventListener(event,()=>this.schedule(),{signal:this.abort.signal,passive:true});
      for(const event of ['playing','pause','seeking','seeked','loadstart','loadedmetadata','emptied','ended'])this.on(video,event);
      if(video.localName==='iframe')this.embedded=true;
      else for(const event of ['addtrack','removetrack','change'])this.on(video.textTracks,event);
      this.resize=new ResizeObserver(()=>this.schedule());this.resize.observe(video);
      this.mutations=new MutationObserver(changes=>{
        // The clock, progress bar and animated controls are not cue changes.
        if(changes.some(c=>c.type!=='attributes' || this.roots.some(n=>n===c.target || n.contains(c.target) || c.target.contains(n)) ||
           c.target.matches(displays)))this.schedule();
      });
      this.scan();
    }
    schedule(){
      if(this.frame || this.abort.signal.aborted)return;
      this.frame=requestAnimationFrame(()=>{this.frame=0;this.scan();});
    }
    watch(areas) {
      const next=areas.filter(a=>a && a!==document.body && a!==document.documentElement);
      if(next.length===this.watching?.length && next.every((a,i)=>a===this.watching[i]))return;
      this.mutations.disconnect();this.watching=next;
      for(const el of next)this.mutations.observe(el,{subtree:true,childList:true,characterData:true,
        attributes:true,attributeFilter:['class','hidden','lang','style']});
    }
    assign(roots,area,kind=''){
      this.kind=kind;
      if(roots.length)this.lastCue=performance.now();
      if(!roots.length && !this.roots.length){this.area=area||this.video;return;}
      const text=roots.map(T.textOf).join(' ');
      const changed=text!==this.text || roots.length!==this.roots.length || roots.some((n,i)=>n!==this.roots[i]);
      this.area=area||this.video;this.roots=roots;this.text=text;
      if(changed)this.notify();
    }
    clearTrack(){
      this.native?.remove();this.native=null;
    }
    scan(){
      const video=this.video,rect=video.getBoundingClientRect();
      if(!visible(video) || document.hidden || video.ended || video.seeking || rect.width<95 || rect.height<50 ||
        rect.bottom<0 || rect.right<0 || rect.left>innerWidth || rect.top>innerHeight){
        this.clearTrack();this.assign([]);return;
      }
      if(this.embedded){
        const player=video.closest('.able-vidcap-container');
        if(!player || !embeddedOrigin(video)){this.assign([]);return;}
        if(!this.media?.status?.isConnected){
          this.media?.disconnect();
          this.media=new EmbeddedMedia(video);
        }
        this.watch([player]);
        const roots=domBlocks(video,rect,{knownOnly:true,hint:null}).roots.filter(r=>player.contains(r) && r.closest('.able-captions'));
        this.assign(roots,roots[0]||player,roots.length?'dom':'');
        return;
      }
      const tracks=Array.from(video.textTracks);
      for(const track of tracks) {
        if(this.tracks.has(track))continue;
        this.tracks.add(track);this.on(track,'cuechange');
      }
      const provided=V.web.tools?.cueFor(video);
      if(provided!=null){
        if(!provided.text || !/[a-z]/i.test(provided.text)){this.clearTrack();this.assign([]);return;}
        this.native??=new TrackDisplay(video);
        this.native.draw(provided.text,rect);
        this.assign([this.native.box],this.native.box,provided.type);
        return;
      }
      const showing=tracks.filter(t=>t.mode==='showing' && (t.kind==='subtitles'||t.kind==='captions'));
      if(showing.length && !showing.some(englishTrack)){
        this.clearTrack();this.assign([]);return;
      }
      const result=domBlocks(video,rect,{knownOnly:showing.length>0});
      this.watch(result.scopes);
      if(result.roots.length){
        this.clearTrack();this.assign(result.roots,result.roots[0],result.kind);return;
      }
      // A native cue has no DOM ranges. Draw an equivalent hit-testable line
      // and hide just the native ink while it is present. Never toggle CC,
      // change a track's mode, or remove any original subtitles.
      const track=showing.find(englishTrack);
      const text=track && currentText(track);
      if(!text || text.length>700 || !/[A-Za-z]/.test(text)) {
        this.clearTrack();this.assign([]);return;
      }
      this.native??=new TrackDisplay(video);
      this.native.draw(text,rect);
      this.assign([this.native.box],this.native.box,'native');
    }
    disconnect(){
      this.abort.abort();this.mutations.disconnect();this.resize.disconnect();this.media?.disconnect();
      V.web.tools?.forget(this.video);
      cancelAnimationFrame(this.frame);this.clearTrack();
    }
  }
  const states=new Map();
  let ready=false,timer,rootObserver,abort,discovery,clickable=true;
  const notify=()=>window.dispatchEvent(new Event('vazhe-caption-change'));
  const scan=()=>{for(const state of states.values())state.schedule();};
  const siteShadow=el=>el.shadowRoot && !el.matches('[data-vazhe],[data-vazhe-track],[data-vazhe-subtitle],[data-vazhe-pick],[data-vazhe-examples]');
  function discover(){
    const roots=[document],found=new Set();
    for(const scope of roots){
      for(const v of scope.querySelectorAll('video'))found.add(v);
      for(const f of scope.querySelectorAll(playerFrames))if(embeddedOrigin(f))found.add(f);
      // Open shadow trees are common in modern media players.
      for(const el of scope.querySelectorAll('*')) {
        if(siteShadow(el))roots.push(el.shadowRoot);
      }
    }
    const fresh=roots.slice(1);
    if(shadows.length!==fresh.length || fresh.some((node,i)=>shadows[i]!==node)){
      shadows=fresh;
      rootObserver.disconnect();
      for(const root of [document.documentElement,...shadows])rootObserver.observe(root,{childList:true,subtree:true});
      scan();
    }
    for(const [v,state] of states)if(!found.has(v)){state.disconnect();states.delete(v);notify();}
    for(const video of found)if(!states.has(video))states.set(video,new VideoState(video,notify));
  }
  function later(){
    if(discovery || !ready)return;
    discovery=setTimeout(()=>{discovery=0;discover();},90);
  }
  function configure(on,examples=true){
    if(clickable!==examples){
      clickable=examples;
      for(const state of states.values())state.native?.host.toggleAttribute('data-click',clickable);
    }
    if(on===ready)return;
    if(!on){disconnect();return;}
    ready=true;
    abort=new AbortController();
    rootObserver=new MutationObserver(changes=>{
      if(changes.some(c=>[...c.addedNodes,...c.removedNodes].some(el=>el.nodeType===1 &&
         (el.localName==='video' || el.localName==='iframe' || siteShadow(el) || el.querySelector('video,'+playerFrames)))))later();
    });
    rootObserver.observe(document.documentElement,{childList:true,subtree:true});
    for(const type of ['resize','scroll','fullscreenchange','visibilitychange','pageshow'])window.addEventListener(type,scan,{capture:true,passive:true,signal:abort.signal});
    for(const type of ['play','loadedmetadata'])window.addEventListener(type,e=>{if(!states.has(e.target))later();},{capture:true,passive:true,signal:abort.signal});
    discover();
    let tick=0;
    timer=setInterval(()=>{
      if(document.hidden)return;
      for(const [v,s] of states){if(!v.isConnected)later();else s.schedule();}
      if(++tick%16===0 && (!states.size || shadows.length))later();
    },460);
  }
  function disconnect(){
    ready=false;clearInterval(timer);clearTimeout(discovery);discovery=0;
    abort?.abort();rootObserver?.disconnect();
    for(const state of states.values())state.disconnect();
    states.clear();shadows=[];V.web.tools?.stop();
  }
  V.web={
    origin,hiddenTrack,currentText,bounds:T.bounds,readable:T.readable,
    get active(){return ready;},
    setHint(next){hint=next;scan();},
    find:(video,point)=>domBlocks(video,video.getBoundingClientRect(),{point,hint:null}),
    configure,disconnect,candidates:()=>[...states.values()],
    frameMedia:video=>states.get(video)?.media,
    area:video=>states.get(video)?.area||video,blocks:video=>states.get(video)?.roots||[],
    at(element,x,y){
      if(!ready || !element || V.web.tools?.picking)return null;
      // Able Player puts a transparent full-size play button on top of the
      // caption strip. Only accept points inside the measured caption below.
      const control=element.closest(prohibited);
      if(control && !control.matches('.able-big-play-button,button'))return null;
      for(const [video,state] of states) {
        if(!video.isConnected || !state.roots.length)continue;
        const active=state.roots.find(root=>inside(T.bounds(root),x,y,4) && T.readable(root));
        if(!active)continue;
        if(control && !control.matches('.able-big-play-button')){
          const b=control.getBoundingClientRect(),r=video.getBoundingClientRect();
          if(b.width<r.width*.87 || b.height<r.height*.87 || control.innerText.trim())continue;
        }
        if(!active.contains(element) && !element.contains(active) && !element.contains(video) && element!==video &&
           !element.closest('[data-vazhe],[data-vazhe-track],.able-big-play-button')){
          // Don't steal clicks on a CC menu or a floating control that the
          // player opens over the words. Keep transparent play surfaces usable.
          if(element.closest('[role=dialog],[aria-modal=true],[role=menuitem],[role=listbox]'))continue;
          const b=element.getBoundingClientRect(),r=video.getBoundingClientRect();
          if((b.width<r.width*.8 || b.height<r.height*.8) &&
             (element.closest('[role=button],pjsdiv[id*="_control_"]') || getComputedStyle(element).cursor==='pointer' ||
              Array.from(element.childNodes).some(n=>n.nodeType===3 && n.data.trim())))continue;
        }
        return video;
      }
      return null;
    }
  };
})();
