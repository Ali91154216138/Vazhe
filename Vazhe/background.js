/* Only local model files are read. The worker has no external translation host.
   Non-YouTube scripts are registered one site at a time, after a user gesture. */
'use strict';
if (typeof importScripts==='function') importScripts('potplayer.js','leitner-core.js','leitner-store.js','offline/bergamot.js','offline/translator.js');
(() => {
  const api=globalThis.browser?.runtime?.getURL?globalThis.browser:globalThis.chrome;
  const ext=api.runtime.getURL('');
  const scripts=['lexicon.js','targets.js','language.js','bubble.js','study.js','dialog.js','subtitles.js','site-reader.js','sites.js','site-tools.js','captions.js'];
  const isInternal=sender=>sender.url?.startsWith(ext);
  const allowedSite=url=>{
    try {
      const {protocol,hostname}=new URL(url);
      if (!/^https?:$/.test(protocol) || !hostname || /(^|\.)youtube(?:-nocookie)?\.com$/i.test(hostname)) return null;
      return protocol+'//'+hostname+'/*';
    } catch {return null;}
  };
  const siteKey=origin=>'site:'+origin;
  async function identifier(origin) {
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(origin));
    return 'vazhe-'+Array.from(new Uint8Array(bytes,0,12),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function register(origin) {
    const id=await identifier(origin);
    const [old]=await api.scripting.getRegisteredContentScripts({ids:[id]});
    const registration={id,matches:[origin],js:scripts,allFrames:true,matchOriginAsFallback:true,
      persistAcrossSessions:true,runAt:'document_idle'};
    // An existing 4.0 install may still have the previous script list.
    if(!old)await api.scripting.registerContentScripts([registration]);
    else if(!old.matchOriginAsFallback || old.js?.join()!==scripts.join()){
      await api.scripting.updateContentScripts([registration]);
    }
    await api.storage.local.set({[siteKey(origin)]:true});
  }
  async function remove(origin) {
    await api.storage.local.remove([siteKey(origin),'pick:'+origin]);
    const id=await identifier(origin);
    if ((await api.scripting.getRegisteredContentScripts({ids:[id]})).length) {
      await api.scripting.unregisterContentScripts({ids:[id]});
    }
  }
  async function startNow(tabId,origin) {
    // Discover only the frame IDs on the approved origin. Some browsers reject
    // allFrames if another frame lacks a grant. The top frame still works.
    const probe={func:()=>{
      const u=/^https?:$/.test(location.protocol)?location:new URL(globalThis.origin);
      return {site:u.protocol+'//'+u.hostname+'/*',already:!!globalThis.Vazhe?.webSession};
    }};
    let frames;
    try {frames=await api.scripting.executeScript({...probe,target:{tabId,allFrames:true}});}
    catch {frames=await api.scripting.executeScript({...probe,target:{tabId}});}
    const same=frames.filter(r=>r.result?.site===origin);
    if (!same.length) return false;
    const ids=same.filter(r=>!r.result.already).map(r=>r.frameId);
    if (ids.length) await api.scripting.executeScript({target:{tabId,frameIds:ids},files:scripts});
    return true;
  }
  async function setSite({tabId,origin,on}) {
    if (typeof on!=='boolean' || (on && !Number.isInteger(tabId)) || !origin || origin!==allowedSite(origin)) return {ok:false};
    if (!on) {
      await remove(origin);
      await api.permissions.remove({origins:[origin]}).catch(()=>{});
      return {ok:true};
    }
    if (!await api.permissions.contains({origins:[origin]})) return {ok:false};
    await register(origin);
    return {ok:true,active:await startNow(tabId,origin).catch(()=>false)};
  }
  // Also respect revocations made in the browser's own extensions settings.
  async function syncSites() {
    const saved=await api.storage.local.get(null);
    for (const key of Object.keys(saved)) {
      if (!key.startsWith('site:')) continue;
      const origin=key.slice(5);
      if (!origin || allowedSite(origin)!==origin) continue;
      if (await api.permissions.contains({origins:[origin]})) await register(origin);
      else await remove(origin);
    }
  }
  // A second click can arrive while the browser is reporting a revocation.
  // Keep reconciliation ordered with the user's explicit changes.
  let siteQueue=Promise.resolve();
  function queueSite(job){
    const task=siteQueue.then(job);
    siteQueue=task.catch(()=>{});
    return task;
  }
  const sync=()=>queueSite(syncSites);
  api.permissions.onRemoved.addListener(sync);
  api.runtime.onStartup.addListener(sync);
  api.runtime.onInstalled.addListener(sync);

  // One lazy engine for all tabs. Warm it while the English track loads.
  let engine=null,worker=null,counter=0,idle=null;
  const pending=new Map();
  function release(){
    clearTimeout(idle);worker?.terminate();worker=null;engine=null;
    for(const task of pending.values()) task.reject(new Error('Engine restarted'));
    pending.clear();
  }
  function translateFirefox(text) {
    if (!worker) {
      worker=new Worker(ext+'offline/worker.js');
      worker.onerror=release;
      worker.onmessage=({data})=>{
        const task=pending.get(data.id);
        pending.delete(data.id);
        if (data.error) task?.reject(new Error('Offline translation failed'));
        else task?.resolve(data.result);
      };
    }
    return new Promise((resolve,reject)=>{
      const id=++counter;
      pending.set(id,{resolve,reject});
      worker.postMessage({id,text});
    });
  }
  async function translate(text) {
    if (typeof text!=='string' || text.length>700 || /[\u0000-\u0008]/.test(text)) return {error:true};
    clearTimeout(idle);idle=setTimeout(release,60000);
    try {
      if (typeof document!=='undefined') return {text:await translateFirefox(text)};
      engine??=createPersianModel(async file=>{
        const response=await fetch(ext+'offline/'+file);
        if (!response.ok) throw new Error('Missing bundled file');
        return response.arrayBuffer();
      });
      const run=await engine;
      if (!text) {run('Hello.');return {text:''};}
      return {text:run(text)};
    } catch {release();return {error:true};}
  }
  api.runtime.onMessage.addListener((message,sender,reply)=>{
    if (sender.id!==api.runtime.id) return false;
    let job;
    if (message?.type==='vazhe:translate') job=translate(message.text);
    else if (message?.type==='vazhe:site' && isInternal(sender)) job=queueSite(()=>setSite(message));
    else return false;
    job.then(reply,()=>reply({error:true}));
    return true;
  });
})();
