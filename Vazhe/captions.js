/* Read only the caption currently drawn by YouTube. A deliberate left click
   opens the local examples library. Hover and ordinary player gestures stay separate. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  if (V.web && (V.webSession || V.web.unavailable))return;
  const playerSelector='.html5-video-player, #movie_player, #player-container-id';
  const captionSelector='.caption-window, .captions-text, .ytp-caption-segment, .ytp-caption-window-container, .caption-visual-line';
  const ignored='.ytp-popup, .ytp-settings-menu, .ytp-contextmenu, .ytp-chrome-controls, .ytp-tooltip, .ytp-ce-element, .ytp-endscreen-content, .ytp-pause-overlay, .ytp-ad-overlay-container, .ytp-caption-settings, .ytp-suggestion-set, .ytp-cued-thumbnail-overlay';
  const contains=(r,x,y,pad=0)=>x>=r.left && x<r.right && y>=r.top-pad && y<r.bottom+pad;
  const same=(a,b)=>a.left===b.left && a.right===b.right && a.top===b.top && a.bottom===b.bottom;
  const listenOpts={capture:true,passive:true};
  const controlsLayer='.ytPlayerControlsContainerHost, .ytmCustomControlHost, .ytmWatchPlayerControlsHost, .ytwPlayerFullscreenControlsHost, .player-controls-content';
  const embedded=!V.web && location.pathname.startsWith('/embed/');
  // YouTube's newer embedded player places a separate control strip OVER the bottom
  // caption. Leave the default cue just above it, without moving any dragged cue.
  let embedStyle=null;
  function avoidEmbedControls(enabled) {
    if (!embedded) return;
    if (!enabled) {embedStyle?.remove();return;}
    if (!embedStyle) {
      embedStyle=document.createElement('style');
      embedStyle.textContent='body:has(.ytPlayerControlsContainerHost) #movie_player.ytp-hide-controls '+
        '.caption-window.ytp-caption-window-bottom[style*="bottom: 2%;"]:is(:not([lang]),[lang|="en"]){bottom:min(31vh,clamp(82px,16vh,114px))!important}';
    }
    if (!embedStyle.isConnected) document.head?.appendChild(embedStyle);
  }

  // In the embed player the hit target can be a transparent sibling covering the video.
  // Use viewport geometry there while leaving all buttons, playback and drag events alone.
  function playerAt(element,x,y) {
    if (V.web) return V.web.at(element,x,y);
    if (!element || element.closest(ignored)) return null;
    const direct=element.closest(playerSelector);
    if (direct) return direct;
    if (!element.closest(controlsLayer) && !embedded) return null;
    if (element.closest('button, input, [role="slider"], [role="menu"], [role="dialog"], a[href]')) return null;
    for (const video of document.querySelectorAll('.html5-video-player, #movie_player')) {
      if (contains(video.getBoundingClientRect(),x,y) && shown(video)) return video;
    }
    return null;
  }

  function blockFrom(node) {
    return node?.closest('.caption-window') || node?.closest('.captions-text') ||
      node?.closest('.caption-visual-line') || node?.closest('.ytp-caption-segment');
  }
  function shown(el) {
    return !!el?.isConnected && (typeof el.checkVisibility!=='function' ||
      el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}));
  }
  // Use live DOM ranges instead of guessing glyph widths. This also works with pointer-events:none.
  function readBlock(root) {
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const spans=[];
    let content='',node,prevLine=null;
    while ((node=walker.nextNode()) && content.length<12000) {
      if (!node.length || !node.parentElement) continue;
      const el=node.parentElement;
      if (el.closest('script, style, rt, [hidden]') || !(V.web?V.web.readable(el):shown(el))) continue;
      const line=el.closest('.caption-visual-line') || (V.web?el.closest('div,p,pjsdiv,[data-vazhe-line]'):null);
      if (spans.length && (line!==prevLine || node.previousSibling?.nodeName==='BR')) content+='\n';
      else if(V.web && spans.length && /[a-z]$/i.test(content) && /^[a-z]/i.test(node.data)){
        // A renderer may put each word in a separate span and use BRs or
        // margins instead of spaces. Keep adjacent styling inside one word.
        const before=document.createRange(),after=document.createRange();
        before.selectNodeContents(spans.at(-1).node);after.selectNodeContents(node);
        const a=Array.from(before.getClientRects()).at(-1),b=after.getClientRects()[0];
        if(a && b && (b.left-a.right>1.5 || b.top>=a.bottom-2))content+=' ';
      }
      prevLine=line;
      spans.push({node,left:content.length,right:content.length+node.length});
      content+=node.data;
    }
    const tokens=V.tokens(content);
    const ranges=[];
    let n=0;
    for (const t of tokens) {
      while (n<spans.length && spans[n].right<=t.start) n++;
      const start=spans[n];
      if (!start) break;
      let last=n;
      while (last+1<spans.length && spans[last].right<t.end) last++;
      const end=spans[last],range=document.createRange();
      range.setStart(start.node,t.start-start.left);
      range.setEnd(end.node,t.end-end.left);
      ranges.push(range);
    }
    return {root,content,tokens,ranges};
  }

  // Playback belongs to this hover only until the person or the player takes control.
  class PauseOnHover {
    constructor(){ this.held=null;this.timer=null;this.suppressed=false; }
    forget() {
      clearTimeout(this.timer);
      this.timer=null;
      this.held?.abort.abort();
      this.held=null;
    }
    cancel() {
      this.suppressed=true;
      this.forget();
    }
    enter(player,enabled) {
      clearTimeout(this.timer);
      this.timer=null;
      if (!enabled) { this.release();return; }
      if (this.held && this.held.player!==player) this.release();
      if (this.held || this.suppressed) return;
      const video=V.videoFor(player);
      if (!video || video.paused || video.ended || video.seeking || video.readyState<2 ||
        player.matches('.ad-showing, .ad-interrupting, .unstarted-mode')) return;
      const abort=new AbortController();
      this.held={video,player,source:video.currentSrc,abort};
      for (const type of ['play','seeking','ended','emptied','loadstart']) {
        video.addEventListener(type,()=>this.cancel(),{signal:abort.signal});
      }
      video.pause();
    }
    leave() {
      this.suppressed=false;
      // Moving across the space between two words shouldn't briefly start the sound.
      if (this.held && !this.timer) this.timer=setTimeout(()=>this.release(),155);
    }
    release() {
      clearTimeout(this.timer);
      this.timer=null;
      if (!this.held || document.hidden) return;
      const {video,source,player}=this.held;
      this.forget();
      if (video.isConnected && V.ownsMedia(player,video) && video.paused && !video.ended &&
          !video.seeking && video.currentSrc===source && !player.matches('.ad-showing,.ad-interrupting')) {
        video.play().catch(()=>{}); // Chrome can restrict autoplay. Leave manual controls alone.
      }
    }
  }
  class CaptionHover {
    constructor(initial=V.options) {
      this.config=V.settings(initial);
      V.web?.configure(this.config.enabled,this.config.examples);
      if(!V.preview||V.previewCaptions)this.lines=new V.SubtitleReader(this.config);
      avoidEmbedControls(this.config.enabled);
      this.bubble=null;this.player=null;this.point=null;this.area=null;
      this.previous=null;this.snapshot=null;this.frame=null;
      this.press=null;this.dialog=null;this.waitForMotion=false;
      this.playback=new PauseOnHover();
      this.mutations=new MutationObserver(changes=>{
        if (!this.point) return;
        if (changes.some(c=>c.type!=='attributes' || c.target.matches('.ytp-caption-segment, .caption-visual-line, .captions-text'))) this.snapshot=null;
        this.updateSoon();
      });
      this.resizer=new ResizeObserver(()=>this.updateSoon());
      this.controller=new AbortController();
      const on=(element,event,fn)=>element?.addEventListener(event,fn,{...listenOpts,signal:this.controller.signal});
      on(window,'pointermove',e=>this.move(e));
      on(window,'pointerover',e=>this.move(e));
      on(window,'pointerout',e=>{if (!e.relatedTarget) this.reset();});
      on(window,'pointercancel',()=>{this.press=null;this.reset();});
      on(window,'pointerdown',e=>this.down(e));
      on(window,'pointerup',()=>{
        const current=this.press;
        if (current) setTimeout(()=>{if(this.press===current) this.press=null;},350);
      });
      window.addEventListener('click',e=>this.click(e),{capture:true,signal:this.controller.signal});
      // Capture also sees blur from the previously focused page element.
      // Only leaving the window should cancel an in-progress caption click.
      on(window,'blur',e=>{if(e.target===window){this.press=null;this.reset();}});
      on(window,'pagehide',()=>{this.playback.cancel();this.reset();});
      on(document,'visibilitychange',()=>{
        if (document.hidden) this.reset();
        else if (!this.point) this.playback.release();
      });
      on(document,'yt-navigate-start',()=>{this.playback.cancel();this.reset();});
      on(window,'keydown',e=>{
        if (e.key==='Escape') {this.press=null;this.dialog?.close();this.reset();}
        if ([' ','k','K','MediaPlayPause','MediaStop','ArrowRight','ArrowLeft','j','J','l','L'].includes(e.key)) {
          if (this.playback.held) this.playback.cancel();
        }
      });
      on(window,'scroll',()=>{ if(this.point && this.player) this.updateSoon(); });
      on(window,'resize',()=>this.updateSoon());
      on(window.visualViewport,'resize',()=>this.updateSoon());
      on(window.visualViewport,'scroll',()=>this.updateSoon());
      on(document,'fullscreenchange',()=>this.reset());
      if(V.web)on(window,'vazhe-caption-change',()=>{
        this.snapshot=null;
        if(this.point)this.updateSoon();
      });
      on(document,'dragstart',()=>{this.press=null;this.reset();});
      this.prime();
      if(initial.enabled && /^(\/watch|\/shorts\/|\/embed\/|\/live\/)/.test(location.pathname)) V.prepareFonts();
    }
    prime() {
      const {target,enabled}=this.config;
      if (!enabled || V.ready(target)) return;
      V.loadTarget(target).then(ok=>{
        if (this.controller.signal.aborted || this.config.target!==target) return;
        if (!ok) {this.reset();this.playback.release();return;}
        this.previous=null;
        this.updateSoon();
      });
    }
    configure(raw) {
      const old=this.config.target;
      this.config=V.settings(raw);
      V.web?.configure(this.config.enabled,this.config.examples);
      this.lines?.configure(this.config);
      this.dialog?.subtitles(this.config);
      if (old!==this.config.target) {
        this.press=null;
        this.previous=null;
        this.bubble?.hide();
        this.dialog?.translate(this.config.target);
      }
      this.prime();
      avoidEmbedControls(this.config.enabled);
      if (!this.config.enabled || !this.config.examples) {this.press=null;this.dialog?.close();}
      if (!this.config.pause) this.playback.release();
      if (!this.config.enabled) this.reset();
      else if (this.point) {this.previous=null;this.updateSoon();}
    }
    disconnect() {
      this.lines?.disconnect();V.web?.disconnect();
      this.controller.abort();this.dialog?.close();this.reset();this.playback.release();
    }
    clear() {
      if (this.previous || this.bubble?.visible) this.bubble?.hide();
      this.previous=null;
      this.playback.leave();
    }
    reset() {
      this.point=null;
      if (this.frame!=null) cancelAnimationFrame(this.frame);
      this.frame=null;
      this.mutations.disconnect();this.resizer.disconnect();
      this.snapshot=null;this.player=null;this.area=null;
      this.clear();
    }
    updateSoon() {
      if (!this.point || this.frame!=null) return;
      this.frame=requestAnimationFrame(()=>{
        this.frame=null;
        this.inspect();
      });
    }
    eligible(e) {
      return this.config.enabled && this.config.examples && !this.dialog && !!V.ExampleDialog &&
        e.isTrusted && e.button===0 && (!e.altKey || (V.study.installed && !V.preview)) && !e.ctrlKey && !e.shiftKey && !e.metaKey &&
        e.target instanceof Element && !e.target.closest('a[href],input,textarea,select,button,[role="slider"],[role="menuitem"]');
    }
    down(e) {
      this.press=null;
      if (this.eligible(e) && e.pointerType!=='touch') {
        const x=e.clientX,y=e.clientY,player=playerAt(e.target,x,y);
        if (player && !player.matches('.ad-showing,.ad-interrupting')) {
          if (player!==this.player) {this.reset();this.watch(player);}
          this.point={x,y};
          this.inspect(e.target);
          const hit=this.previous;
          if (hit) {
            this.press={x,y,player,quick:e.altKey,data:V.lookup(hit.snapshot.tokens,hit.index,this.config),
              source:{tokens:hit.snapshot.tokens,index:hit.index,line:hit.snapshot.content}};
            return;
          }
        }
      }
      if (this.playback.held && !e.target.closest?.(captionSelector) && !e.target.closest?.('[data-vazhe-subtitle]')) this.playback.cancel();
      this.reset();
    }
    click(e) {
      const press=this.press;
      this.press=null;
      // Take the word at pointer-down, even if the next caption arrived while
      // the button was held. Only an explicit Alt-click takes the save shortcut.
      if (!press || !this.eligible(e) || press.quick!==e.altKey || !press.player.isConnected ||
          press.player.matches('.ad-showing,.ad-interrupting') ||
          Math.hypot(e.clientX-press.x,e.clientY-press.y)>6) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if(press.quick) {
        const {word}=press.data;
        const details=V.study.context(word,press.source,V.videoFor(press.player));
        const fa=this.config.ui==='fa';
        const show=ok=>{
          const host=document.createElement('div');
          host.style.cssText='all:initial;position:fixed;pointer-events:none;z-index:2147483647;top:8%;left:50%;transform:translateX(-50%);';
          const tip=document.createElement('div');
          tip.style.cssText='font:600 16px/1.6 "Vazhe Sans","Vazhe Persian",Tahoma,sans-serif;color:white;background:#124939;border-radius:12px;padding:8px 16px;box-shadow:0 4px 20px #0002';
          tip.setAttribute('role','status');tip.dir=fa?'rtl':'ltr';
          tip.textContent=ok?(fa?'در واژه‌های من ذخیره شد':'Saved to My Words'):(fa?'ذخیره نشد':'Couldn’t save word');
          host.attachShadow({mode:'closed'}).append(tip);
          (document.fullscreenElement||document.documentElement).append(host);
          setTimeout(()=>host.remove(),1500);
        };
        V.study.save(word,true,Date.now(),details).then(show,()=>show(false));
        return;
      }
      this.open(press.player,press.data,press.source);
    }
    open(player,data,source) {
      if (this.dialog || !this.config.enabled || !this.config.examples || !V.ExampleDialog || !data) return;
      const held=this.playback.held;
      this.playback.forget();
      this.reset();
      this.lines?.clear();
      this.dialog=new V.ExampleDialog({player,data,source,held,config:this.config,onClose:()=>{
        // Removing the frame can put the stationary pointer back over the same
        // word. Wait for actual movement before arming pause-on-hover again.
        this.dialog=null;this.press=null;this.waitForMotion=true;this.reset();
        this.lines?.soon();
      }});
    }
    move(e) {
      if (this.dialog || !this.config.enabled || e.pointerType==='touch' || !(e.target instanceof Element)) return;
      if (this.waitForMotion) {
        if (e.type!=='pointermove' || (!e.movementX && !e.movementY)) return;
        this.waitForMotion=false;
      }
      if (this.press) {
        if (Math.hypot(e.clientX-this.press.x,e.clientY-this.press.y)>6) this.press=null;
        else if (e.buttons) return;
      }
      if (e.buttons) {if (this.point) this.reset();return;}
      const player=playerAt(e.target,e.clientX,e.clientY);
      if (!player) {
        if (this.point) this.reset();
        return;
      }
      if (this.player!==player || !this.area?.isConnected) {
        if (this.player!==player && this.player) this.reset();
        this.watch(player);
      }
      this.point={x:e.clientX,y:e.clientY};
      // Coalesce high-rate mouse events, while looking up actual caption targets immediately.
      if (V.web || e.target.closest(captionSelector) || embedded || this.previous) this.inspect(e.target);
      else this.updateSoon();
    }
    watch(player) {
      this.mutations.disconnect();this.resizer.disconnect();
      this.player=player;this.snapshot=null;
      this.area=V.web?.area(player) || player.querySelector('.ytp-caption-window-container') || player.querySelector('.caption-window')?.parentElement || player;
      this.mutations.observe(this.area,{subtree:true,childList:true,characterData:true,attributes:this.area!==player,
        ...(this.area===player?{}:{attributeFilter:['style','class','hidden','lang','dir']})});
      this.resizer.observe(player);
      if (this.area!==player) this.resizer.observe(this.area);
      V.prepareFonts();
    }
    inspect(target=null) {
      const point=this.point, player=this.player;
      if (!point || !this.config.enabled || !V.ready(this.config.target)) return;
      if (!player?.isConnected || document.hidden) {this.reset();return;}
      const {x,y}=point;
      const under=target || document.elementFromPoint(x,y);
      if (playerAt(under,x,y)!==player) {this.reset();return;}
      if (!this.area?.isConnected || (V.web && this.area!==V.web.area(player)) ||
          (this.area===player && player.querySelector('.ytp-caption-window-container'))) this.watch(player);
      const at=blockFrom(under);
      let roots;
      if (V.web)roots=V.web.blocks(player);
      else if (at) roots=[at];
      else {
        roots=this.area.querySelectorAll('.caption-window');
        if (!roots.length) roots=this.area.querySelectorAll('.captions-text');
        if (!roots.length) roots=this.area.querySelectorAll('.ytp-caption-segment');
      }
      for (const root of roots) {
        const block=V.web?V.web.bounds(root):root.getBoundingClientRect();
        if (!contains(block,x,y,2) || !(V.web?V.web.readable(root):shown(root))) continue;
        const lang=root.getAttribute('lang') || root.querySelector('[lang]')?.getAttribute('lang');
        if (lang && !(V.web?V.playerText.language(lang):/^(en(?:g)?|und)(?:[-_]|$)/i.test(lang))) continue;
        if (this.snapshot?.root!==root) this.snapshot=readBlock(root);
        const snapshot=this.snapshot;
        if (this.previous?.snapshot===snapshot) {
          const current=snapshot.ranges[this.previous.index];
          for (const word of current.getClientRects()) {
            if (word.width<=0 || !contains(word,x,y,1)) continue;
            if (!same(this.previous.word,word) || !same(this.previous.block,block) || this.bubble.lineVersion!==V.lineVersion) {
              this.bubble.place({word,block});
              this.previous.word=word;this.previous.block=block;
            }
            this.updateSoon();
            return;
          }
        }
        for (let i=0;i<snapshot.ranges.length;i++) {
          for (const word of snapshot.ranges[i].getClientRects()) {
            if (word.width<=0 || !contains(word,x,y,1)) continue;
            const data=V.lookup(snapshot.tokens,i,this.config);
            if (!data) continue;
            if(!this.bubble) this.bubble=new V.Bubble();
            this.bubble.show(data,{word,block},this.config);
            this.previous={index:i,snapshot,word,block};
            this.playback.enter(player,this.config.pause);
            // Track YouTube's animated caption position and replaced cue nodes only during a hover.
            this.updateSoon();
            return;
          }
        }
      }
      this.clear();
    }
  }
  V.CaptionHover=CaptionHover;
  if (V.preview) return;
  const controller=new CaptionHover(V.web?{...V.options,enabled:false}:V.options);
  if(V.web)V.webSession=controller;
  // Hovering never creates a history entry. Scenes are saved only on request.
  // Apply a change that arrives during startup after the initial storage snapshot.
  const siteKey=V.web?'site:'+V.web.origin:null;
  const preferences=siteKey?{...V.options,[siteKey]:false}:{...V.options};
  let pending={};
  function apply(next){
    Object.assign(preferences,next);
    controller.configure({...preferences,enabled:preferences.enabled && (!siteKey || preferences[siteKey]===true)});
  }
  V.api.storage.local.get(preferences).then(o=>apply({...o,...pending})).catch(()=>{}).finally(()=>{pending=null;});
  V.api.storage.onChanged.addListener((changes,area)=>{
    if (area!=='local') return;
    const updated={};
    for (const name of Object.keys(preferences)) if (changes[name]) {
      updated[name]=changes[name].newValue;
      if (pending) pending[name]=updated[name];
    }
    if(Object.keys(updated).length)apply(updated);
  });
})();
