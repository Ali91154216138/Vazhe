/* The controls and the output language are independent. Dictionaries live in
   this extension and are loaded once per language in the current document. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  if(V?.targets && V?.loadTarget)return;
  const api=globalThis.browser?.runtime?.getURL ? globalThis.browser : globalThis.chrome;
  const targets={
    fa:{name:'Farsi',native:'فارسی',label:'فارسی',miss:'در واژه‌نامه پیدا نشد',lang:'fa'},
    es:{name:'Spanish',native:'Español',label:'اسپانیایی',miss:'Sin traducción disponible',lang:'es'},
    it:{name:'Italian',native:'Italiano',label:'ایتالیایی',miss:'Traduzione non disponibile',lang:'it'},
    zh:{name:'Chinese',native:'简体中文',label:'چینی ساده‌شده',miss:'暂无释义',lang:'zh-Hans'},
    ru:{name:'Russian',native:'Русский',label:'روسی',miss:'Нет перевода',lang:'ru'},
    ja:{name:'Japanese',native:'日本語',label:'ژاپنی',miss:'訳が見つかりません',lang:'ja'}
  };
  const validTarget=t=>typeof t==='string' && Object.hasOwn(targets,t);
  const packs=new Map(),tasks=new Map();
  function addPack(code,dictionary,phrases,preferred) {
    if (validTarget(code) && code!=='fa') packs.set(code,{dictionary,phrases,preferred:new Set(preferred)});
  }
  function ready(code) {return code==='fa' || packs.has(code);}
  function loadTarget(code) {
    if (!validTarget(code)) return Promise.resolve(false);
    if (ready(code)) return Promise.resolve(true);
    if (tasks.has(code)) return tasks.get(code);
    const path='translations/'+code+'.js';
    // In a content script, import in the isolated extension world.
    // Local practice files can also run with no web server or installation.
    const load=(V.web || /^https?:$/.test(location.protocol)) && api?.runtime?.getURL
      ? (globalThis.browser?.runtime?.getURL
          ? import(browser.runtime.getURL(path)) : import(chrome.runtime.getURL(path)))
      : new Promise((resolve,reject)=>{
          const script=document.createElement('script');
          script.src=path;
          script.onload=()=>{script.remove();resolve();};
          script.onerror=()=>{script.remove();reject(new Error('Dictionary unavailable'));};
          document.head.appendChild(script);
        });
    const task=load.then(()=>ready(code),()=>false).finally(()=>tasks.delete(code));
    tasks.set(code,task);
    return task;
  }
  function outputLanguage(node,code) {
    node.lang=targets[code].lang;
    node.dir=code==='fa'?'rtl':'ltr';
  }
  function languageMenu(menu,config) {
    if (menu.dataset.locale!==config.ui) {
      menu.dataset.locale=config.ui;
      const rtl=config.ui==='fa';
      const options=Object.entries(targets).map(([code,t])=>{
        const opt=document.createElement('option');
        opt.value=code;
        opt.textContent=rtl ? (code==='fa'?t.native:t.label+' · '+t.native) : t.name+' · '+t.native;
        return opt;
      });
      menu.replaceChildren(...options);
    }
    menu.value=config.target;
  }
  function miss(code) {return targets[code].miss;}
  Object.assign(V,{api,targets,validTarget,addPack,pack:code=>packs.get(code),ready,loadTarget,outputLanguage,languageMenu,miss});
})();
