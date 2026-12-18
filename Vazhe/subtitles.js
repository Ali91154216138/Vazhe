/* Live English caption → offline Persian line. Keep a small in-memory cache
   only for this document. Discard late replies when the video or cue changes. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  const cache=new Map(),pending=new Map();
  const tidy=text=>text.replace(/[\u200b\u200e\u200f\ufeff]/g,'').replace(/\s+/g,' ').trim();
  function clarify(text) {
    // "Major" after a field of study means a student, not a military rank.
    // Keep the original English intact in the player and the local cache.
    return text.replace(/\b(a|an) (government|political science|biology|chemistry|physics|math(?:ematics)?|engineering|philosophy|history|economics|finance|business|psychology|sociology|art|music|computer science|linguistics|journalism|literature) major\b(?!\s+[a-z]+[a-z]ing\b)/gi,
      (_,article,field)=>article+' '+(field.toLowerCase()==='government'?'political science':field)+' student');
  }
  function polish(text){
    return text.replace(/ي/g,'ی').replace(/ك/g,'ک')
      .replace(/(^|[\s،؛.؟!«])(ن?می) (?=[آ-ی]{2,})/gu,'$1$2‌')
      .replace(/(\p{Script=Arabic}) (های|ها|هایی)(?=[\s،؛.؟!»]|$)/gu,'$1‌$2')
      .replace(/\s+([،.؟!؛])/g,'$1');
  }
  function translate(text){
    const line=tidy(text);
    if (!V.api?.runtime?.sendMessage || line.length>700) return Promise.reject(new Error('No translator'));
    if (cache.has(line))return Promise.resolve(cache.get(line));
    if (pending.has(line))return pending.get(line);
    const task=V.api.runtime.sendMessage({type:'vazhe:translate',text:clarify(line)}).then(reply=>{
      if(typeof reply?.text!=='string')throw new Error('Offline translation unavailable');
      let result=polish(reply.text);
      // “Today” at the end of a line usually means this day. امروز also
      // works figuratively, while امروزه would mean “nowadays” exclusively.
      if(/\btoday[.!?,;:"'”’]*$/i.test(line))result=result.replace(/(^|\s)امروزه(?=[\s،؟.!]|$)/gu,'$1امروز');
      // Avoid decoder loops on short fragments without erasing deliberate repetitions.
      if (!/\b(\w+(?: \w+){1,3})\s+\1\b/i.test(line)) {
        result=result.replace(/(^|\s)([\u0600-\u06ff\u200c]+(?: [\u0600-\u06ff\u200c]+){1,4})(?: \2)+(?=[\s.،!؟]|$)/gu,'$1$2');
      }
      if(line && result){
        cache.set(line,result);
        if(cache.size>96) cache.delete(cache.keys().next().value);
      }
      return result;
    }).finally(()=>pending.delete(line));
    pending.set(line,task);
    return task;
  }
  V.translateLine=translate;
  const limit=(v,min,max)=>Math.max(min,Math.min(v,Math.max(min,max)));
  const onscreen=(r,minWidth=12)=>r && r.width>minWidth && r.height>4 && r.right>0 && r.left<innerWidth && r.bottom>0 && r.top<innerHeight;
  const css=[
    ':host{all:initial!important;display:block!important;box-sizing:border-box!important;position:fixed!important;inset:auto!important;',
    'top:var(--y,0px)!important;left:var(--x,0px)!important;z-index:2147483645!important;direction:rtl!important;',
    'background:transparent!important;border:0!important;padding:0!important;margin:0!important;pointer-events:none!important;',
    'max-width:var(--limit,90vw)!important;width:max-content!important;height:auto!important;overflow:visible!important;opacity:1!important;',
    'max-height:none!important;visibility:visible!important;transform:none!important;transition:none!important;animation:none!important;isolation:isolate!important}',
    ':host([hidden]){display:none!important}',
    ':host::backdrop{background:transparent;pointer-events:none}',
    'button{appearance:none;box-sizing:border-box;display:block;width:100%;margin:0;border:1px solid transparent;',
    'background:rgba(7,14,16,.87);color:#fffdf3;border-radius:.3em;box-shadow:0 2px 6px #08111236;line-height:1.52;',
    'font:600 var(--size,25px)/1.55 "Vazhe Persian",Tahoma,Arial,sans-serif;direction:rtl;unicode-bidi:plaintext;text-align:center;',
    'padding:.02em .54em .08em;cursor:grab;pointer-events:auto;touch-action:none;text-shadow:0 1px 3px #030f12;',
    'overflow-wrap:anywhere;text-wrap:balance;max-height:72vh;overflow:auto;user-select:none;outline:none;scrollbar-width:thin}',
    'button:focus-visible,button:hover{border-color:#c3f4d7;box-shadow:0 0 0 2px #103e38a0}',
    'button:active{cursor:grabbing;background:#061b18e6}button:empty{display:none}'
  ].join('');
  class LineBox {
    constructor(config){
      const host=this.host=document.createElement('div');
      V.lineHost=host;
      host.dataset.vazheSubtitle='';
      host.setAttribute('translate','no');
      host.lang='fa';host.dir='rtl';host.hidden=true;
      if (host.showPopover)host.setAttribute('popover','manual');
      const shadow=host.attachShadow({mode:'open'});
      const style=document.createElement('style');style.textContent=css;
      const button=this.button=document.createElement('button');
      button.type='button';button.lang='fa';button.dir='rtl';
      shadow.append(style,button);
      const stop=e=>e.stopPropagation();
      for(const event of ['click','mousedown','mouseup','touchstart','touchend','contextmenu','wheel'])button.addEventListener(event,stop);
      button.addEventListener('pointerdown',e=>{
        if (e.button!==0 || !e.isPrimary)return;
        e.stopPropagation();
        const r=host.getBoundingClientRect();
        this.drag={id:e.pointerId,dx:e.clientX-r.left-r.width/2,dy:e.clientY-r.top-r.height/2,fromX:e.clientX,fromY:e.clientY,moved:false};
        button.setPointerCapture(e.pointerId);
      });
      button.addEventListener('pointermove',e=>{
        const d=this.drag;
        if (!d || d.id!==e.pointerId)return;
        e.stopPropagation();
        if (!d.moved && Math.hypot(e.clientX-d.fromX,e.clientY-d.fromY)<3)return;
        d.moved=true;
        this.move(e.clientX-d.dx,e.clientY-d.dy);
      });
      const finish=e=>{
        if(!this.drag || this.drag.id!==e.pointerId)return;
        e.stopPropagation();
        const moved=this.drag.moved;
        this.drag=null;
        if(moved)this.save();
        if(this.toHide)this.hide();
      };
      for(const ev of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(ev,finish);
      button.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();this.reset();});
      button.addEventListener('keydown',e=>{
        const steps={ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1]};
        if (e.key==='Home'){e.preventDefault();e.stopPropagation();this.reset();return;}
        if (!Object.hasOwn(steps,e.key))return;
        e.preventDefault();e.stopPropagation();
        const [x,y]=steps[e.key],r=host.getBoundingClientRect(),amount=e.shiftKey?36:8;
        this.move(r.left+r.width/2+x*amount,r.top+r.height/2+y*amount);this.save();
      });
      this.configure(config);
      this.resize=new ResizeObserver(()=>this.place());
      this.resize.observe(button);
      V.prepareFonts();
    }
    configure(config){
      this.config=config;
      if(!this.drag)this.position=config.subtitlePosition;
      this.button.title=config.ui==='fa'?'بکشید تا جابه‌جا شود. با دوبار کلیک به جای اول برمی‌گردد.':'Drag or use arrow keys to move · Double-click or Home to reset';
      this.host.style.setProperty('--size',config.subtitleSize+'px');
      this.place();
    }
    save(){
      V.api?.storage?.local?.set({subtitlePosition:this.position}).catch(()=>{});
    }
    reset(){
      this.position=null;this.place();this.save();
    }
    move(x,y) {
      this.position={x:limit(x/innerWidth,0,1),y:limit(y/innerHeight,0,1)};
      this.place();
    }
    update(text,video,anchor) {
      this.video=video;this.anchor=anchor;
      if (!text){this.hide();return;}
      this.toHide=false;
      const host=this.host;
      if (!host.isConnected)document.documentElement.append(host);
      if (this.button.textContent!==text)this.button.textContent=text;
      if(host.hidden)V.lineVersion=(V.lineVersion||0)+1;
      host.hidden=false;
      if(host.showPopover && !host.matches(':popover-open')){
        try{host.showPopover();}catch{host.removeAttribute('popover');}
      }
      this.place();
    }
    place(){
      const host=this.host;
      if (!this.video?.isConnected || !host.isConnected || host.hidden)return;
      const bounds=this.video.getBoundingClientRect();
      const anchor=(V.web && this.anchor?V.web.bounds(this.anchor):this.anchor?.getBoundingClientRect())||bounds;
      const max=Math.max(96,Math.min(innerWidth-20,Math.max(210,bounds.width*.94)));
      const set=(key,n)=>{
        const value=Math.round(n)+'px';
        if(host.style.getPropertyValue(key)!==value){
          host.style.setProperty(key,value);V.lineVersion=(V.lineVersion||0)+1;
        }
      };
      set('--limit',max);
      const {width,height}=host.getBoundingClientRect();
      let x,y;
      if (this.position){
        x=this.position.x*innerWidth-width/2;
        y=this.position.y*innerHeight-height/2;
      }else{
        x=anchor.left+(anchor.width-width)/2;
        y=anchor.top-7-height;
        if(y<Math.max(5,bounds.top+2) && anchor.bottom+height+8<Math.min(innerHeight,bounds.bottom))y=anchor.bottom+7;
        x=limit(x,Math.max(5,bounds.left+4),bounds.right-width-4);
      }
      set('--x',limit(x,6,innerWidth-width-6));
      set('--y',limit(y,6,innerHeight-height-6));
      if(this.updated!==V.lineVersion){
        this.updated=V.lineVersion;V.onLineMove?.();
      }
    }
    hide(){
      if(this.drag){this.toHide=true;return;}
      if (this.host.hasAttribute('popover') && this.host.matches(':popover-open')) {
        try{this.host.hidePopover();}catch{}
      }
      if(!this.host.hidden){V.lineVersion=(V.lineVersion||0)+1;V.onLineMove?.();}
      this.host.hidden=true;
    }
    dispose(){this.resize.disconnect();this.host.remove();V.lineHost=null;V.lineVersion=(V.lineVersion||0)+1;}
  }
  V.LineBox=LineBox;
  const english=root=>{
    const lang=root.getAttribute('lang')||root.querySelector('[lang]')?.getAttribute('lang')||'';
    return !lang || /^(?:en(?:g|glish)?|und)(?:[-_ .([]|$)/i.test(lang.trim());
  };
  const visible=node=>node?.isConnected && (!node.checkVisibility ||
    node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}));
  function candidates(){
    if(V.previewCaptions) {
      const video=V.previewCaptions;
      return [{video,area:video,roots:[video.querySelector('.caption-window')].filter(Boolean)}];
    }
    if(V.web)return V.web.candidates();
    const list=[];
    for(const video of document.querySelectorAll('.html5-video-player video,#movie_player video,#player-container-id video')) {
      const player=video.closest('.html5-video-player,#movie_player,#player-container-id');
      if(!player || player.matches('.ad-showing,.ad-interrupting,.unstarted-mode') || !visible(video))continue;
      const area=player.querySelector('.ytp-caption-window-container')||player;
      let roots=Array.from(area.querySelectorAll('.caption-window'));
      if(!roots.length)roots=Array.from(area.querySelectorAll('.captions-text'));
      if(!roots.length)roots=Array.from(area.querySelectorAll('.ytp-caption-segment'));
      list.push({video,roots,area});
    }
    return list;
  }
  function activeCue(){
    let best=null,watch=null;
    for(const {video,roots,area} of candidates()){
      if(!video?.isConnected || video.seeking || video.ended || !visible(video))continue;
      const r=video.getBoundingClientRect();
      if(!onscreen(r))continue;
      if(!watch || !video.paused)watch=area;
      const blocks=roots.filter(root=>english(root) && (V.web?
        V.web.readable(root) && onscreen(V.web.bounds(root),0):
        visible(root) && onscreen(root.getBoundingClientRect())));
      if(!blocks.length)continue;
      const lines=blocks.map(node=>tidy(V.web?V.playerText.textOf(node):node.innerText||node.textContent||'')).filter(Boolean);
      const text=[...new Set(lines)].join(' ');
      if(!/[a-z]/i.test(text) || text.length>700)continue;
      const score=(video.paused?1:3)*Math.min(r.height,innerHeight)*Math.min(r.width,innerWidth);
      if(!best || best.score<score)best={text,video,anchor:blocks[0],area,score};
    }
    return {cue:best,area:best?.area||watch};
  }
  class SubtitleReader {
    constructor(config) {
      this.config=config;
      this.enabled=false;
      this.frame=0;
      this.observer=new MutationObserver(()=>this.soon());
      this.configure(config);
    }
    configure(config){
      this.config=config;
      const enabled=config.enabled && config.subtitles;
      if(enabled && !this.enabled)this.start();
      else if(!enabled && this.enabled)this.disconnect();
      if(enabled){
        this.box?.configure(config);
        this.soon();
      }
    }
    start(){
      this.enabled=true;
      this.abort=new AbortController();
      const on=(el,type,fn)=>el?.addEventListener(type,fn,{capture:true,passive:true,signal:this.abort.signal});
      for(const event of ['scroll','resize','pageshow','yt-navigate-finish','vazhe-caption-change'])on(window,event,()=>this.soon());
      for(const event of ['seeked','loadedmetadata','playing','pause','ended','fullscreenchange','visibilitychange'])on(document,event,()=>{
        if(event==='fullscreenchange')this.box?.hide();
        this.soon();
      });
      for(const ev of ['yt-navigate-start','pagehide','seeking','emptied'])on(window,ev,e=>{
        if(e.target?.matches?.('video') && e.target!==this.cue?.video)return;
        this.clear();this.soon();
      });
      // A bounded discovery pass handles SPA player replacement and controls
      // that change visibility via CSS. Text changes use the observer below.
      this.timer=setInterval(()=>{if(!document.hidden)this.soon();},420);
      this.scan();
    }
    soon(){
      if(!this.enabled)return;
      if(document.hidden){this.clear();return;}
      if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.scan();});
    }
    watch(area){
      if(this.area===area)return;
      this.area=area;
      this.observer.disconnect();
      if(!area)return;
      // While waiting for YouTube's CC layer, track child additions only.
      // The seek bar and controls change style continuously during playback.
      const fallback=!V.web && !V.previewCaptions && area.matches?.('.html5-video-player,#movie_player,#player-container-id');
      this.observer.observe(area,fallback?{subtree:true,childList:true}:
        {subtree:true,childList:true,characterData:true,attributes:true,
         attributeFilter:['hidden','lang','aria-hidden','class','style']});
    }
    scan() {
      if(!this.enabled || document.hidden || document.querySelector('[data-vazhe-examples]')){
        this.clear();return;
      }
      const {cue,area}=activeCue();
      this.watch(area);
      if(!cue){
        this.clear();
        if(area && !this.warmed) {
          this.warmed=true;translate('').catch(()=>{});
        }
        return;
      }
      this.warmed=true;
      const same=this.cue?.video===cue.video && this.cue?.text===cue.text;
      const rolling=cue.video===this.cue?.video && cue.text.startsWith(this.cue.text);
      this.cue=cue;
      if(same && this.displayed && this.displayedFor===cue.text){
        this.box?.update(this.displayed,cue.video,cue.anchor);
        return;
      }
      if(!same && !rolling){this.displayed='';this.box?.hide();}
      if(same && (this.busy || this.delay || this.retryAfter>performance.now()))return;
      if(this.busy)return;
      clearTimeout(this.delay);
      // New rolling words can arrive every few frames. Collapse DOM writes,
      // translate at most one line at a time and always take the newest text.
      this.delay=setTimeout(()=>{this.delay=0;this.run();},cache.has(cue.text)?0:rolling?70:22);
    }
    async run(){
      const cue=this.cue;
      if (!this.enabled || !cue || this.busy)return;
      this.busy=true;
      try{
        const translated=await translate(cue.text);
        const next=this.cue;
        if(!this.enabled || !next || next.video!==cue.video || !next.text.startsWith(cue.text) ||
           !next.anchor.isConnected || document.hidden || !translated)return;
        this.box??=new LineBox(this.config);
        this.displayed=translated;this.displayedFor=cue.text;
        this.box.update(translated,next.video,next.anchor);
        this.retryAfter=0;
      }catch{
        this.retryAfter=performance.now()+4000;
        if(this.enabled && this.cue?.text===cue.text){
          this.box??=new LineBox(this.config);
          this.box.update('ترجمه آماده نیست. صفحه را دوباره بارگذاری کنید.',cue.video,cue.anchor);
        }
      }finally{
        this.busy=false;
        if(this.enabled && this.cue && (this.cue.text!==cue.text || this.cue.video!==cue.video))this.run();
      }
    }
    clear(){
      clearTimeout(this.delay);this.delay=0;this.cue=null;this.displayed='';this.displayedFor='';this.box?.hide();
    }
    disconnect(){
      this.enabled=false;this.clear();
      this.abort?.abort();clearInterval(this.timer);
      this.watch(null);cancelAnimationFrame(this.frame);this.frame=0;
      this.box?.dispose();this.box=null;
      this.warmed=false;
    }
  }
  V.SubtitleReader=SubtitleReader;
})();
