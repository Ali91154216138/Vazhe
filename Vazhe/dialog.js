/* Own the original pause for the lifetime of the examples window. The player and
   its local index live in an extension document, isolated from the YouTube page. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  const labels={
    en:['Video examples','Close examples','Opening examples…','Couldn’t open the examples. Reload the page and try again.'],
    fa:['نمونه‌های ویدیویی','بستن مثال‌ها','در حال باز کردن مثال‌ها…','مثال‌ها باز نشدند. صفحه را دوباره بارگذاری کنید.']
  };
  const style=[
    ':host{all:initial!important;position:fixed!important;inset:0 auto auto 0!important;width:0!important;height:0!important;z-index:2147483647!important}',
    'dialog{all:initial;position:fixed;inset:0;display:block;overflow:hidden;width:100%;height:100%;max-width:none;max-height:none;padding:0;margin:0;border:0;pointer-events:auto;color-scheme:light;z-index:2147483647}',
    'dialog:not([open]){display:none}dialog::backdrop{background:rgba(3,17,18,.64)}',
    'iframe{position:absolute;display:block;inset:0;width:100%;height:100%;border:0;background:none;outline:0}',
    'section{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#fffef9;border-radius:18px;box-shadow:0 12px 55px #061a1c40;display:flex;align-items:center;gap:18px;',
    'padding:16px 20px;max-width:85vw;width:max-content;font:500 16px/1.55 "Vazhe Sans","Vazhe Persian",Arial,sans-serif;color:#123e38}',
    'section::before{content:"";width:16px;height:16px;border:3px solid #cbe5d6;border-top-color:#0d6858;border-radius:50%;flex:none}',
    '@media(prefers-reduced-motion:no-preference){section::before{animation:vazhe-turn .85s linear infinite}}@keyframes vazhe-turn{to{transform:rotate(360deg)}}',
    'button{background:#e2f2e9;color:#0d6858;border:0;border-radius:50%;width:32px;height:32px;flex:none;cursor:pointer;font:normal 24px/1 Arial}',
    '[hidden]{display:none}'
  ].join('');
  class ExampleDialog {
    constructor({player,data,source,config,held,onClose,review}) {
      this.sourceWord=source||{tokens:V.tokens(data.word),index:0};
      this.config=config;
      this.onClose=onClose;
      this.player=player;
      this.video=V.videoFor(player);
      this.initial=V.study.context(data.word,this.sourceWord,this.video);
      this.abort=new AbortController();
      const {signal}=this.abort;
      const on=(el,type,handler)=>el?.addEventListener(type,handler,{signal});
      const text=labels[config.ui];
      const video=this.video;
      this.page=location.href;
      this.focus=document.activeElement;
      this.source=video?.currentSrc;
      this.resume=!!video && (!video.paused || (held?.video===video && held.source===this.source)) &&
        !video.ended && !video.seeking && !player.matches('.ad-showing,.ad-interrupting,.unstarted-mode');
      if (this.resume && !video.paused) video.pause();
      // If playback or the current video changes externally, don't compete with it.
      for (const type of ['play','seeking','ended','emptied','loadstart']) on(video,type,()=>this.close(false));
      const host=this.host=document.createElement('div');
      host.setAttribute('data-vazhe-examples','');
      host.setAttribute('translate','no');
      const root=host.attachShadow({mode:'closed'});
      const css=document.createElement('style');
      css.textContent=style;
      const dialog=this.dialog=document.createElement('dialog');
      dialog.setAttribute('aria-label',text[0]);
      dialog.lang=config.ui;
      const loading=document.createElement('section');
      loading.dir=config.ui==='fa'?'rtl':'ltr';
      const status=document.createElement('span');
      status.textContent=text[2];
      const exit=document.createElement('button');
      exit.type='button';exit.textContent='×';exit.setAttribute('aria-label',text[1]);
      loading.append(status,exit);
      const frame=document.createElement('iframe');
      frame.title=text[0];
      frame.referrerPolicy='no-referrer';
      frame.tabIndex=0;
      frame.style.visibility='hidden';
      on(exit,'click',()=>this.close());
      on(dialog,'cancel',e=>{e.preventDefault();this.close();});
      on(dialog,'close',()=>this.close());
      on(document,'visibilitychange',()=>{if (document.hidden) this.port?.postMessage('stop');});
      on(document,'fullscreenchange',()=>this.close());
      on(window,'pagehide',()=>this.close(false));
      on(document,'yt-navigate-start',()=>this.close(false));
      this.monitor=setInterval(()=>{
        if (!host.isConnected || !player?.isConnected || location.href!==this.page ||
           (video && (!V.ownsMedia(player,video) || this.source!==video.currentSrc || player.matches('.ad-showing,.ad-interrupting')))) this.close(false);
      },400);
      this.fallback=setTimeout(()=>{status.textContent=text[3];},8000);
      // Only this private port connects the local examples document to the
      // extension. The website never receives a word or a saved-word list.
      this.observe=V.study.observe((key,item)=>{
        if(this.watched && key===V.study.key(this.watched))this.updateStar(this.watched,this.detail);
      });
      try {
        const url=new URL(V.preview ? new URL('examples.html',location.href) : V.api.runtime.getURL('examples.html'));
        on(frame,'load',()=>{
          this.port?.close();
          const {port1,port2}=new MessageChannel();
          this.port=port1;
          port1.onmessage=({data:message})=>{
            if (message==='close') this.close();
            if (message==='revisit' && review?.open) review.open();
            if (message?.type==='study') this.study(message);
            if (message?.type==='seen') V.remember(message.key,message.ids);
            if (message?.type==='line' && this.config.subtitles && this.config.enabled &&
                typeof message.text==='string' && message.text.length<=700) {
              V.translateLine(message.text).then(text=>{
                if (!signal.aborted) port1.postMessage({type:'line',request:message.request,text});
              }).catch(()=>{});
            }
            if (message==='ready' && loading.isConnected) {
              clearTimeout(this.fallback);
              loading.remove();
              if (this.newTarget) this.translate(this.newTarget);
              this.subtitles(this.config);
              frame.style.visibility='visible';
              frame.focus({preventScroll:true});
            }
          };
          frame.contentWindow?.postMessage({type:'vazhe-examples',data,config,resume:this.resume,
            review:review?{personal:review.personal,line:review.line,time:review.time,available:!!review.open}:null,
            installed:V.study.installed,recent:V.recent(V.normalize(data.word))},
            url.protocol==='file:'?'*':url.origin,[port2]);
        });
        frame.src=url.href;
        dialog.append(loading,frame);
        root.append(css,dialog);
        (document.fullscreenElement||document.documentElement).append(host);
        dialog.showModal();
      } catch (error) {
        if(V.preview)console.warn(error.message);
        queueMicrotask(()=>this.close());
      }
    }
    saved(word,on,error=false) {
      if (!this.abort.signal.aborted) this.port?.postMessage({type:'saved',word,on,error});
    }
    async updateStar(word,details,set) {
      try {
        const on=typeof set==='boolean'?await V.study.save(word,set,Date.now(),details):await V.study.has(word,details);
        if (this.watched===word && this.detail===details)this.saved(word,on);
      } catch {if(this.detail===details)this.saved(word,false,true);}
    }
    async study({word,set,context}) {
      if (!V.study.installed || !V.study.valid(word))return;
      if (typeof set==='boolean' && this.watched!==word) return;
      if(typeof set!=='boolean'){
        this.watched=word;
        if(context?.example && typeof context.example.line==='string'){
          const tokens=V.tokens(context.example.line);
          this.detail=tokens[context.index]?.word===word ?
            V.study.context(word,{tokens,index:context.index,example:context.example}) : V.study.context(word);
        }else this.detail=word===this.sourceWord.tokens[this.sourceWord.index]?.word?this.initial:V.study.context(word);
      }
      return this.updateStar(word,this.detail,set);
    }
    subtitles(config) {
      this.config=config;
      this.port?.postMessage({type:'subtitles',on:config.subtitles,size:config.subtitleSize});
    }
    async translate(target) {
      this.newTarget=target;
      if (!await V.loadTarget(target) || this.newTarget!==target || this.abort.signal.aborted) return;
      const {tokens,index}=this.sourceWord;
      const data=V.lookup(tokens,index,{...this.config,target});
      this.port?.postMessage({type:'translate',target,data});
    }
    close(restore=true) {
      if (this.abort.signal.aborted) return;
      this.abort.abort();
      clearTimeout(this.fallback);
      clearInterval(this.monitor);
      this.port?.postMessage('stop');
      this.port?.close();
      this.dialog.close();
      this.host.remove();
      this.onClose();
      const {video,source,player}=this;
      if (!restore || document.hidden || !player?.isConnected || location.href!==this.page) return;
      if (this.focus?.isConnected) this.focus.focus?.({preventScroll:true});
      if (this.resume && video?.isConnected && V.ownsMedia(player,video) && video.paused && !video.ended &&
          !video.seeking && video.currentSrc===source && !player.matches('.ad-showing,.ad-interrupting')) {
        video.play().catch(()=>{});
      }
    }
  }
  V.ExampleDialog=ExampleDialog;
})();
