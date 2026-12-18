/* Controls only for the optional, approved site. The extension popup calls
   this object in its own isolated world, never through a page message. */
(() => {
  'use strict';
  const V=globalThis.Vazhe,w=V.web,T=V.playerText;
  if(!w || w.unavailable || w.tools)return;
  const key='pick:'+w.origin;
  const nonce=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  let profile=null,selection=null,source=null,generation=0;
  function setProfile(info){
    generation++;
    profile=info && typeof info.layout==='string' && info.layout.length<=240 &&
      Number.isInteger(info.pos) && info.pos>=0 && info.pos<=20?info:null;
    w.setHint(profile);
  }
  V.api.storage.local.get(key).then(value=>{if(!generation)setProfile(value[key]);}).catch(()=>{});
  V.api.storage.onChanged.addListener((changes,area)=>{
    if(area==='local' && changes[key])setProfile(changes[key].newValue);
  });
  function best(){
    let item=null,score=0;
    for(const state of w.candidates()){
      const v=state.video;
      if(!T.visible(v))continue;
      const r=v.getBoundingClientRect();
      const width=Math.min(r.right,innerWidth)-Math.max(r.left,0),height=Math.min(r.bottom,innerHeight)-Math.max(r.top,0);
      if(width<95 || height<50)continue;
      const s=width*height*((state.media||v).paused?1:1.7)*(state.roots.length?1.5:1);
      if(s>score){score=s;item=state;}
    }
    return {item,score};
  }
  function status(){
    const {item,score}=best();
    const video=item?.video;
    const attached=source && source.video===video;
    return {origin:w.origin,nonce,active:w.active,video:!!item,score,kind:item?.kind||'',
      recent:!!item?.lastCue && performance.now()-item.lastCue<12000,
      playerjs:!!video?.closest('pjsdiv.pjscssed,pjsdiv[id^="oframe"]'),
      mode:attached?source.type:profile?'picked':'auto',picker:!!selection,editable:!!item && !item.embedded,
      track:!!(video && w.hiddenTrack(video)),offset:attached?source.offset:0,cues:attached?source.lines?.length||0:0};
  }
  function cancel(){
    if(!selection)return;
    const current=selection;selection=null;
    current.abort.abort();clearTimeout(current.expire);clearTimeout(current.notice);cancelAnimationFrame(current.frame);
    current.host.remove();
  }
  function picker(state,fa){
    cancel();
    const v=state.video,abort=new AbortController();
    const host=document.createElement('div');
    host.dataset.vazhePick='';host.setAttribute('translate','no');
    host.dir=fa?'rtl':'ltr';host.lang=fa?'fa':'en';
    const root=host.attachShadow({mode:'closed'}),style=document.createElement('style');
    style.textContent=[
      ':host{all:initial!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;background:transparent!important;',
      'pointer-events:none!important;z-index:2147483647!important;display:block!important;overflow:visible!important;opacity:1!important;margin:0!important;border:0!important;padding:0!important}',
      ':host::backdrop{pointer-events:none;background:none}',
      'div{position:fixed;pointer-events:none;box-sizing:border-box}',
      '#label{font:600 14px/1.5 "Segoe UI",Tahoma,sans-serif;color:white;padding:7px 14px;border-radius:12px;',
      'background:#143c36f5;box-shadow:0 2px 10px #001e1270;transform:translateX(-50%);text-align:center;border:1px solid #86dec0}',
      '#spot{outline:2px solid #8ff4c0;background:#4dda9d26;border-radius:5px;box-shadow:0 0 0 4px #062e25a0}'
    ].join('');
    const label=document.createElement('div'),spot=document.createElement('div');
    label.id='label';label.setAttribute('role','status');spot.id='spot';spot.hidden=true;
    const prompt=fa?'روی یک سطر زیرنویس انگلیسی کلیک کنید. خروج با Esc':'Click an English subtitle line · Esc to cancel';
    label.textContent=prompt;
    root.append(style,label,spot);
    if(host.showPopover)host.setAttribute('popover','manual');
    (document.fullscreenElement||document.documentElement).append(host);
    try{host.showPopover?.();}catch{host.removeAttribute('popover');}
    const selectionState=selection={host,abort,expire:setTimeout(cancel,45000)};
    const on=(el,event,fn)=>el.addEventListener(event,fn,{capture:true,signal:abort.signal});
    let pressed=null,point=null;
    function position(){
      if(!v.isConnected || document.hidden || !host.isConnected){cancel();return false;}
      const r=v.getBoundingClientRect();
      const left=Math.max(0,r.left),right=Math.min(innerWidth,r.right);
      label.style.maxWidth=Math.max(126,right-left-18)+'px';
      const top=Math.max(8,r.top+12),bottom=Math.min(innerHeight,r.bottom)-label.offsetHeight-18;
      label.style.left=((left+right)/2)+'px';
      label.style.top=(point && point.clientY<top+label.offsetHeight+16?Math.max(top,bottom):top)+'px';
      return true;
    }
    const hit=e=>{
      if(!e?.isTrusted || !T.inside(v.getBoundingClientRect(),e.clientX,e.clientY) ||
        e.target?.closest?.('button,input,select,textarea,a[href],[role=menu],[role=slider],[data-vazhe-subtitle],[data-vazhe-examples]'))return null;
      const result=w.find(v,{x:e.clientX,y:e.clientY});
      if(!result.profile || !result.roots.length)return null;
      return {profile:result.profile,box:T.bounds(result.roots[0]),x:e.clientX,y:e.clientY};
    };
    function draw(){
      selectionState.frame=0;
      if(!position())return;
      const found=hit(point);spot.hidden=!found;
      if(found){
        const r=found.box;
        Object.assign(spot.style,{left:r.left-5+'px',top:r.top-3+'px',width:r.width+10+'px',height:r.height+6+'px'});
      }
    }
    const update=()=>{if(!selectionState.frame)selectionState.frame=requestAnimationFrame(draw);};
    const consume=e=>{e.preventDefault();e.stopImmediatePropagation();};
    on(window,'keydown',e=>{if(e.key==='Escape'){consume(e);cancel();}});
    on(window,'pagehide',cancel);
    on(document,'visibilitychange',()=>{if(document.hidden)cancel();});
    for(const type of ['resize','scroll','vazhe-caption-change'])on(window,type,update);
    on(window,'pointermove',e=>{point=e;update();});
    on(window,'pointerdown',e=>{
      pressed=e.button===0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey?hit(e):null;
      if(pressed)consume(e);
    });
    for(const event of ['mousedown','mouseup','pointerup'])on(window,event,e=>{if(pressed)consume(e);});
    on(window,'pointercancel',()=>{pressed=null;});
    on(window,'click',async e=>{
      const choice=pressed;pressed=null;
      if(!choice && e.isTrusted && e.button===0 && T.inside(v.getBoundingClientRect(),e.clientX,e.clientY) &&
         !e.target?.closest?.('button,input,select,a[href],[role=button],[role=slider],[role=menu]')){
        label.textContent=fa?'متن قابل خواندن نیست. فایل SRT یا VTT را امتحان کنید. خروج با Esc':'No text here · Try an SRT or VTT file · Esc to cancel';
        clearTimeout(selectionState.notice);
        selectionState.notice=setTimeout(()=>{label.textContent=prompt;},3000);
      }
      if(!choice || !e.isTrusted || Math.hypot(e.clientX-choice.x,e.clientY-choice.y)>7)return;
      consume(e);
      clearTimeout(selectionState.notice);
      dropSource();
      setProfile(choice.profile);
      spot.hidden=true;
      label.textContent=fa?'زیرنویس پیدا شد. نشانگر را روی یک واژه ببرید.':'Line selected · Hover over a word';
      abort.abort();
      clearTimeout(selectionState.expire);
      selectionState.expire=setTimeout(()=>{if(selection===selectionState)cancel();},1150);
      await V.api.storage.local.set({[key]:choice.profile}).catch(()=>{});
    });
    position();
    return true;
  }
  function dropSource(){
    const old=source;source=null;
    if(!old)return;
    clearTimeout(old.timer);old.abort.abort();old.state.schedule();
  }
  function attach(state,lines){
    if(!Array.isArray(lines) || !lines.length || lines.length>18000)return false;
    const until=[];
    let last=-1,latest=0;
    for(const row of lines){
      if(!Array.isArray(row) || row.length!==3)return false;
      const [start,end,text]=row;
      if(!Number.isFinite(start) || !Number.isFinite(end) || start<0 || start<last || end<=start ||
         end-start>600 || typeof text!=='string' || text.length>700)return false;
      last=start;latest=Math.max(latest,end);until.push(latest);
    }
    const {video}=state;
    const abort=new AbortController();
    cancel();dropSource();
    source={video,state,type:'file',lines,until,offset:0,abort,src:video.currentSrc};
    for(const type of ['ratechange','timeupdate','loadstart','emptied'])video.addEventListener(type,()=>{
      if(source?.video!==video)return;
      if(source.src && video.currentSrc!==source.src)dropSource();
      else{source.src=video.currentSrc;state.schedule();}
    },{signal:abort.signal});
    state.schedule();
    return true;
  }
  function cueFor(video){
    if(!source || source.video!==video)return null;
    if(source.type==='track'){
      if(source.track.mode!=='hidden' || !Array.from(video.textTracks).includes(source.track)){
        dropSource();return null;
      }
      return {type:'track',text:w.currentText(source.track).slice(0,700)};
    }
    clearTimeout(source.timer);
    // A seek can move in either direction. Find all overlapping cues and
    // schedule the next boundary independently of the player's update rate.
    const {lines,until,state,offset}=source;
    const time=video.currentTime-offset;
    let lo=0,hi=lines.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(lines[mid][0]<=time)lo=mid+1;else hi=mid;
    }
    let next=lines[lo]?.[0]??Infinity;
    const active=[];
    for(let i=lo-1;i>=0 && until[i]>time && active.length<8;i--){
      if(lines[i][1]<=time)continue;
      active.unshift(lines[i][2]);next=Math.min(next,lines[i][1]);
    }
    if(isFinite(next) && !video.paused && video.playbackRate>0){
      source.timer=setTimeout(()=>state.schedule(),Math.max(12,Math.min(30000,(next-time)*1000/video.playbackRate+3)));
    }
    return {type:'file',text:[...new Set(active)].join('\n').slice(0,700)};
  }
  async function run(id,action,data={}){
    if(id!==nonce || !w.active || !V.webSession)return false;
    const {item}=best();
    if(action==='auto'){
      cancel();dropSource();setProfile(null);
      await V.api.storage.local.remove(key);return true;
    }
    if(!item || item.embedded)return false;
    if(action==='pick')return picker(item,V.webSession.config.ui==='fa');
    if(action==='track'){
      const track=w.hiddenTrack(item.video);
      if(!track)return false;
      cancel();dropSource();
      source={type:'track',state:item,video:item.video,track,offset:0,abort:new AbortController()};
      item.schedule();return true;
    }
    if(action==='file')return attach(item,data.lines);
    if(action==='offset' && source?.video===item.video && Number.isFinite(data.offset) && Math.abs(data.offset)<=600){
      source.offset=data.offset;item.schedule();return true;
    }
    return false;
  }
  w.tools={status,run,cueFor,stop(){cancel();dropSource();},forget(video){if(source?.video===video)dropSource();},
    get picking(){return !!selection && !selection.abort.signal.aborted;}};
})();
