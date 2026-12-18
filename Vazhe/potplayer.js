/* A one-click handoff from a public YouTube video to Vazhe for Windows.
   Also loaded by the extension worker, which validates every request. */
(() => {
  'use strict';
  const api=globalThis.chrome;
  if(!api?.runtime?.id)return;
  const trustedPage=u=>u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
    ['www.youtube.com','m.youtube.com','youtube.com'].includes(u.hostname);
  const fromUrl=value=>{
    try{
      const u=new URL(value);
      if(!trustedPage(u))return '';
      const id=u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
      return typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:'';
    }catch{return '';}
  };
  const maxSeconds=604800;
  async function tabVideo(tab){
    if(!Number.isInteger(tab?.id)||!tab.active)return '';
    if(tab.url)return fromUrl(tab.url);
    const page=await api.tabs.sendMessage(tab.id,{type:'vazhe:pot-id'},{frameId:0}).catch(()=>null);
    return /^[A-Za-z0-9_-]{11}$/.test(page?.id||'')?page.id:'';
  }
  const ok=status=>status==='accepted'||status==='already';
  if(typeof document==='undefined'){
    const pending=new Set();
    async function deliver(message,sender){
      let tab;
      const popup=sender.url===api.runtime.getURL('popup.html');
      if(popup)[tab]=await api.tabs.query({active:true,currentWindow:true});
      else{
        if(sender.frameId!==0||!sender.tab?.active||!Number.isInteger(sender.tab.id)||
           !trustedPage(new URL(sender.url))||typeof message.id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(message.id))return 'invalid';
        tab=await api.tabs.get(sender.tab.id);
      }
      // On same-document navigation sender.url may still be YouTube's
      // home page. Verify the top origin, the current tab URL if visible,
      // and the current video returned by the same isolated document.
      const visible=tab?.url||sender.tab?.url;
      const id=popup?await tabVideo(tab):visible?fromUrl(visible):message.id;
      if(!id||id!==message.id||!tab.active)return 'invalid';
      if(pending.has(tab.id))return 'busy';
      pending.add(tab.id);
      let complete;
      try {
        const to=(!popup&&sender.documentId)?{documentId:sender.documentId}:{frameId:0};
        const page=(type)=>api.tabs.sendMessage(tab.id,{type,id},to).catch(()=>null);
        const current=await page('vazhe:pot-position');
        if(current?.changed||(!popup&&current?.id!==id))return 'invalid';
        complete=()=>page('vazhe:pot-restore');
        const seconds=Number.isInteger(current?.seconds)&&current.seconds>=0&&current.seconds<=maxSeconds?current.seconds:0;
        const result=await api.runtime.sendNativeMessage('com.vazhe.potplayer',{action:'play',videoId:id,seconds});
        if(ok(result?.status))complete=()=>page('vazhe:pot-commit');
        return result?.status||'unavailable';
      }catch{return 'unavailable';}
      finally{await complete?.();pending.delete(tab.id);}
    }
    api.runtime.onMessage.addListener((message,sender,reply)=>{
      if(sender.id!==api.runtime.id||message?.type!=='vazhe:potplayer')return false;
      // A new popup can be running alongside an older, cached worker.
      // A readiness check must never pause a video or launch Windows.
      if(message.check===true){
        if(sender.url===api.runtime.getURL('popup.html'))reply({status:'ready'});
        return false;
      }
      deliver(message,sender).then(status=>reply({status}),()=>reply({status:'unavailable'}));
      return true;
    });
    return;
  }
  if(window!==window.top||!/^Win/i.test(navigator.userAgentData?.platform||navigator.platform))return;
  // Only offer in-popup recovery where it has been verified. Chrome can
  // leave an unpacked extension inactive after it tries to reload itself.
  const inPopup=location.protocol==='chrome-extension:';
  const canReload=/\bEdg\//.test(navigator.userAgent)&&(!inPopup||typeof api.runtime.reload==='function');
  const locale={
    en:{
      open:'Open in PotPlayer',hint:'Open in PotPlayer with English subtitles',loading:'Opening Vazhe…',
      accepted:'Vazhe is preparing the video and English subtitles.',already:'Back in PotPlayer',
      stale:'Open Vazhe in the browser toolbar, choose “Reload Vazhe”, then refresh YouTube.',
      manual:'Open Extensions → Manage extensions. Click the reload arrow on Vazhe, then refresh YouTube. No need to remove Vazhe.',
      reload:'Reload Vazhe',reloadHint:'Vazhe needs to reload. Afterward, refresh the YouTube tab. Your saved words will stay in place.',
      unavailable:'Open Vazhe for Windows. In How to use, connect the extension folder, then try again.',
      invalid:'Open a YouTube video and try again.',busy:'Vazhe is busy. Finish the open lesson or wait for the video to load.',
      connected:'Disconnect the current movie in Vazhe first.',missing:'Select the PotPlayer program in Vazhe for Windows.',
      disabled:'Turn on Vazhe for Windows and try again.',error:'Reload this YouTube tab and try again.'
    },
    fa:{
      open:'پخش در PotPlayer',hint:'پخش در PotPlayer با زیرنویس انگلیسی',loading:'در حال باز کردن واژه…',
      accepted:'واژه در حال آماده‌سازی ویدیو و زیرنویس انگلیسی است.',already:'بازگشت به PotPlayer',
      stale:'در نوار ابزار مرورگر روی واژه و سپس «بارگذاری دوبارهٔ واژه» بزنید. بعد صفحهٔ یوتیوب را تازه کنید.',
      manual:'در بخش مدیریت افزونه‌ها (Manage extensions)، روی پیکان بارگذاری دوبارهٔ واژه بزنید. سپس یوتیوب را تازه کنید. نیازی به حذف واژه نیست.',
      reload:'بارگذاری دوبارهٔ واژه',reloadHint:'واژه به بارگذاری دوباره نیاز دارد. سپس صفحهٔ یوتیوب را تازه کنید. واژه‌های ذخیره‌شده باقی می‌مانند.',
      unavailable:'واژهٔ ویندوز را باز کنید. از بخش «راهنما» پوشهٔ افزونه را متصل کنید و دوباره تلاش کنید.',
      invalid:'یک ویدیو در یوتیوب باز کنید و دوباره تلاش کنید.',busy:'واژه مشغول است. مثال‌های باز را ببندید یا منتظر آماده شدن ویدیو بمانید.',
      connected:'ابتدا اتصال فیلم کنونی را در واژه قطع کنید.',missing:'در واژهٔ ویندوز فایل برنامهٔ PotPlayer را انتخاب کنید.',
      disabled:'واژه را در ویندوز فعال کنید و دوباره تلاش کنید.',error:'صفحهٔ یوتیوب را دوباره بارگذاری کنید.'
    }
  };
  if(!canReload)for(const item of Object.values(locale))item.stale=item.manual;
  let t=locale.en,locked=false,timeout=0;
  const noListener=e=>/receiving end does not exist|could not establish connection/i.test(e?.message||'');
  const send=async(id,show)=>{
    if(!id||locked)return;
    locked=true;show('loading');
    try{
      const response=await api.runtime.sendMessage({type:'vazhe:potplayer',id});
      if(!response?.status)show('stale');
      else show(Object.hasOwn(t,response.status)?response.status:'error');
    }catch(e){show(noListener(e)?'stale':'error');}
    finally{locked=false;}
  };
  if(inPopup){
    const root=document.getElementById('potControl'),button=document.getElementById('potOpen');
    if(!button||!root)return;
    const status=document.getElementById('potStatus');
    let repair=false;
    const wording=()=>{
      t=document.documentElement.lang==='fa'?locale.fa:locale.en;
      button.querySelector('span').textContent=repair?t.reload:t.open;button.title=repair?t.reload:t.hint;
      if(repair)status.textContent=canReload?t.reloadHint:t.manual;
    };
    const show=key=>{
      if(key==='stale'){
        repair=true;
        if(!canReload)button.style.display='none';
        button.querySelector('svg')?.setAttribute('display','none');
        wording();
      }else status.textContent=t[key];
      status.hidden=false;
      status.dataset.state=(key==='loading'||ok(key))?'ok':'error';
      button.disabled=key==='loading';
    };
    new MutationObserver(wording).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    api.tabs.query({active:true,currentWindow:true}).then(async([tab])=>{
      // A click inside a content script does not grant activeTab. Chrome
      // may redact Tab.url, but MessageSender.url identifies the frame.
      // Confirm the same video is still open in that top-level document.
      const id=await tabVideo(tab);if(!id)return;
      // The previous PotPlayer worker returns "invalid" for a request
      // without an ID. That is also a valid sign that it is listening.
      try{
        const reply=await api.runtime.sendMessage({type:'vazhe:potplayer',check:true});
        if(!reply?.status)show('stale');
      }catch(e){if(noListener(e))show('stale');}
      wording();root.hidden=false;
      button.addEventListener('click',event=>{
        if(!event.isTrusted)return;
        if(repair){if(canReload)api.runtime.reload();return;}
        send(id,show);
      });
    }).catch(()=>{});
    return;
  }
  const player=()=>document.querySelector('ytd-reel-video-renderer[is-active] #movie_player, ytd-reel-video-renderer[is-active] .html5-video-player')||
    document.getElementById('movie_player')||document.querySelector('.html5-video-player');
  const currentVideo=el=>el?.querySelector('video.html5-main-video,video.video-stream,video');
  // Hold playback at the timestamp we send. Undo only our own pause
  // when Windows is unavailable and the user hasn't changed the video.
  let hold=null;
  function release(restore){
    const last=hold;hold=null;
    if(!last)return;
    clearTimeout(last.timeout);last.controller.abort();
    const video=last.video;
    if(restore&&last.id===fromUrl(location.href)&&video===currentVideo(player())&&
       video.isConnected&&video.paused&&!video.ended&&video.currentSrc===last.src&&
       Math.abs(video.currentTime-last.time)<0.5)video.play().catch(()=>{});
  }
  api.runtime.onMessage.addListener((m,sender,reply)=>{
    if(sender.id===api.runtime.id&&m?.type==='vazhe:pot-id'){
      reply({id:fromUrl(location.href)});return false;
    }
    if(sender.id!==api.runtime.id||!['vazhe:pot-position','vazhe:pot-commit','vazhe:pot-restore'].includes(m?.type))return false;
    if(!m.id||m.id!==fromUrl(location.href)){reply({changed:true});return false;}
    if(m.type!=='vazhe:pot-position'){
      if(hold?.id===m.id)release(m.type==='vazhe:pot-restore');
      reply({id:m.id});return false;
    }
    const el=player(),video=currentVideo(el);
    const ads=el?.matches('.ad-showing,.ad-interrupting');
    const active=!ads&&video&&!video.ended,seconds=active?Math.floor(video.currentTime)||0:0;
    if(active&&!video.paused){
      release(false);
      const controller=new AbortController();
      hold={video,controller,id:m.id,src:video.currentSrc,time:video.currentTime,timeout:setTimeout(()=>release(true),30000)};
      for(const name of ['play','seeking','emptied','loadstart','ended'])
        video.addEventListener(name,()=>release(false),{signal:controller.signal});
      video.pause();
    }
    reply({id:m.id,seconds});return false;
  });
  const host=document.createElement('span');
  host.setAttribute('data-vazhe-potplayer','');
  const shadow=host.attachShadow({mode:'closed'});
  const style=document.createElement('style');
  style.textContent=[
    ':host{display:inline-flex!important;flex:0 0 auto!important;align-items:center!important;align-self:center!important;height:36px!important;position:relative!important;box-sizing:border-box!important;margin:0 6px!important;vertical-align:middle!important;pointer-events:auto!important;direction:ltr!important;z-index:1}',
    'button{display:flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 10px;border-radius:18px;white-space:nowrap;cursor:pointer;background:#191b1dc9;color:white;border:1px solid #ffffff35;box-sizing:border-box;font:600 13px/1 Arial,sans-serif}',
    'button:hover,button:focus-visible{background:#075e50;border-color:#73e4c3}button:focus-visible{outline:2px solid white;outline-offset:2px}',
    'i{display:grid;place-items:center;width:17px;height:17px;border-radius:5px;background:#ffca3c}i:after{content:"";border:5px solid transparent;border-right:0;border-left:7px solid #282012;margin-left:2px}',
    'button:disabled{opacity:.7;cursor:progress}:host([data-small]) button{padding:0 7px}:host([data-small]) span{display:none}',
    ':host([data-floating]){position:absolute!important;right:10px!important;top:10px!important;z-index:60!important}',
    ':host([data-metadata]){float:right!important;margin:0 0 0 8px!important;height:29px!important}:host([data-metadata]) button{height:28px;background:#105944}'
  ].join('');
  const button=document.createElement('button');
  button.type='button';
  const icon=document.createElement('i'),label=document.createElement('span');
  icon.setAttribute('aria-hidden','true');label.textContent='PotPlayer';label.translate=false;
  button.append(icon,label);shadow.append(style,button);
  const notice=document.createElement('div'),note=notice.attachShadow({mode:'closed'}),text=document.createElement('div');
  const noticeStyle=document.createElement('style');
  noticeStyle.textContent=':host{position:absolute!important;z-index:2147483646!important;inset:12% 4% auto!important;display:flex!important;justify-content:center!important;pointer-events:none!important}div{color:white;background:rgba(12,40,38,.96);border-radius:12px;max-width:410px;padding:11px 18px;font:500 15px/1.65 "Segoe UI",Tahoma,sans-serif;text-align:center;box-shadow:0 5px 18px #0003}';
  text.setAttribute('role','status');note.append(noticeStyle,text);
  function show(key){
    clearTimeout(timeout);button.disabled=key==='loading';
    text.dir=t===locale.fa?'rtl':'ltr';text.textContent=t[key];
    const el=player();if(el)el.append(notice);
    timeout=setTimeout(()=>notice.remove(),ok(key)?3400:9000);
  }
  function words(language){
    t=language==='fa'?locale.fa:locale.en;
    button.title=button.ariaLabel=t.hint;
  }
  words('en');
  api.storage.local.get('ui').then(({ui})=>words(ui)).catch(()=>{});
  api.storage.onChanged.addListener((change,area)=>{if(area==='local'&&change.ui)words(change.ui.newValue);});
  for(const name of ['pointerdown','pointerup','mousedown','mouseup','dblclick','keydown','keyup'])
    button.addEventListener(name,event=>event.stopPropagation());
  button.addEventListener('click',event=>{
    event.stopPropagation();
    if(!event.isTrusted||!navigator.userActivation.isActive||document.hidden)return;
    send(fromUrl(location.href),show);
  });
  let last='',observed=null,pending=0;
  const size=()=>host.toggleAttribute('data-small',!host.hasAttribute('data-metadata')&&(observed?.clientWidth||0)<760);
  const resize=new ResizeObserver(size);
  function place(){
    pending=0;
    if(!api.runtime?.id){host.remove();notice.remove();clearInterval(timer);resize.disconnect();return;}
    const id=fromUrl(location.href);
    if(last!==id){last=id;notice.remove();}
    const el=id?player():null;
    if(!el){host.remove();resize.disconnect();observed=null;return;}
    if(el!==observed){resize.disconnect();observed=el;resize.observe(el);}
    const controls=el.querySelector('.ytp-chrome-controls .ytp-right-controls');
    const heading=!document.fullscreenElement&&document.querySelector('ytd-watch-metadata #title');
    const parent=controls||heading||el;
    host.toggleAttribute('data-floating',parent===el);
    host.toggleAttribute('data-metadata',parent===heading);
    if(host.parentElement!==parent)parent.prepend(host);
    size();
  }
  function schedule(){if(!pending)pending=requestAnimationFrame(place);}
  const timer=setInterval(()=>{if(!document.hidden&&(!host.isConnected||last!==fromUrl(location.href)||host.hasAttribute('data-floating')))schedule();},1200);
  for(const name of ['yt-navigate-finish','yt-page-data-updated','yt-player-updated','fullscreenchange','visibilitychange'])
    document.addEventListener(name,schedule,true);
  window.addEventListener('popstate',schedule);
  document.addEventListener('loadedmetadata',schedule,true);
  schedule();
})();
