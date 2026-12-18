/* Keep Hard Words compatible with previous releases. The separate local
   Leitner store receives a scene only when a word is explicitly marked. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  const area=V.api?.storage?.local;
  const prefix='hard:';
  const valid=word=>{
    if(typeof word!=='string' || !word.length || word.length>96) return false;
    const list=V.tokens(word);
    return list.length===1 && list[0].word===word;
  };
  const key=word=>prefix+V.normalize(word);
  const item=(k,v)=>k?.startsWith(prefix) && valid(v?.word) && key(v.word)===k && Number.isFinite(v.time);
  function observe(update) {
    const fn=(changes,which)=>{
      if(which!=='local') return;
      for(const [k,c] of Object.entries(changes)) {
        if(k.startsWith('lt:my:')){
          // A review in another tab can change the star for this sense.
          const hardKey=prefix+k.slice('lt:my:'.length);
          if(!Object.hasOwn(changes,hardKey))update(hardKey,null);
          continue;
        }
        if(!k.startsWith(prefix))continue;
        if (item(k,c.newValue))update(k,c.newValue);
        else if (item(k,c.oldValue))update(k,null);
      }
    };
    if(area){
      V.api.storage.onChanged.addListener(fn);
      return ()=>V.api.storage.onChanged.removeListener(fn);
    }
    return ()=>{};
  }
  async function all() {
    if (!area) return []; // An uninstalled preview never pretends to be the personal collection.
    return Object.entries(await area.get(null)).filter(([k,v])=>item(k,v)).map(([,v])=>v);
  }
  function context(word,source,video) {
    const tokens=source?.tokens||V.tokens(word);
    const index=source?.index??0;
    const data=V.lookup(tokens,index,{...V.options,target:'fa',phrases:false});
    const fa=source?.fa??(data?.meaning || (V.normalize(word)==='situate'?'قرار دادن؛ مستقر کردن':''));
    if(source?.example)return {fa,example:source.example};
    const line=source?.line||'';
    const page=/^https?:$/.test(location.protocol)?location.href:'';
    const src=video?.frame && /^https?:\/\//i.test(video.currentSrc)?video.currentSrc:page;
    const example=line?{line,url:src,at:Number.isFinite(video?.currentTime)?video.currentTime:null}:null;
    return {fa,example};
  }
  async function request(action,word,details) {
    const answer=await V.api.runtime.sendMessage({type:'vazhe:leitner',action,word,...details});
    if(!answer?.ok)throw new Error('Cannot update this word');
    return answer.on;
  }
  async function has(word,details) {
    if (!area || !valid(word))return false;
    if(details?.example)return request('probe',word,details);
    const k=key(word);
    return item(k,(await area.get(k))[k]);
  }
  async function save(word,on,time=Date.now(),details) {
    if (!area || !valid(word))throw new Error('Cannot save this word');
    const k=key(word);
    if (on && details) return request('mark',word,details);
    // A legacy-list undo only restores its bookmark. It isn't a new recall.
    if (on) await area.set({[k]:{word,time}});
    else await area.remove(k);
    return on;
  }
  V.study={key,valid,all,has,save,observe,context,installed:!!area};
  // A deliberate "Where I heard it" click can revisit a regular HTML5 player
  // on an enabled site. Ignore all other tabs, frames, origins and navigations.
  if (area && globalThis.window && window===window.top && /^https?:$/.test(location.protocol)) {
    V.api.runtime.onMessage.addListener((msg,sender,reply)=>{
      if (msg?.type!=='vazhe:seek-saved' || sender.id!==V.api.runtime.id ||
          !Number.isFinite(msg.at) || msg.at<0 || msg.url!==location.href)return false;
      const start=Date.now();
      function seek(){
        if(location.href!==msg.url || Date.now()-start>16000)return;
        const videos=[...document.querySelectorAll('video')].filter(v=>v.isConnected && !v.closest('[data-vazhe-examples]'));
        videos.sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight);
        const v=videos[0];
        if(!v || v.readyState<1 || !v.seekable.length || v.duration<=msg.at){
          setTimeout(seek,350);
          return;
        }
        try {v.currentTime=msg.at;v.play()?.catch(()=>{});}catch {}
      }
      reply(true);seek();return false;
    });
  }
  V.videoFor=player=>V.web?.frameMedia(player) || (player?.matches('video')?player:player?.querySelector('video.html5-main-video, video.video-stream, video'));
  V.ownsMedia=(player,video)=>player.contains(video instanceof Node?video:video.frame);
  // Within one open document, avoid immediately repeating the same first videos.
  // Store the bounded recent picks in memory only.
  const mixes=new Map();
  V.recent=key=>mixes.get(key)||[];
  V.remember=(key,ids)=>{
    if (typeof key!=='string' || key.length>96 || !Array.isArray(ids))return;
    const last=V.recent(key);
    mixes.delete(key);
    mixes.set(key,[...new Set([...ids.filter(Number.isInteger),...last])].slice(0,24));
    if(mixes.size>32) mixes.delete(mixes.keys().next().value);
  };
})();
