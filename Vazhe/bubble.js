/* The popup lives outside YouTube's text nodes, so moving across words never reflows a caption. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  const px=x=>Math.round(x*2)/2+'px';
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  let loading;
  function prepareFonts() {
    if (loading) return loading;
    if (V.preview || !V.api?.runtime?.getURL) return Promise.resolve();
    loading=Promise.allSettled([['Vazhe Persian','vazirmatn'],['Vazhe Sans','dm-sans']].map(async ([name,file])=>{
      const src=V.api.runtime.getURL('fonts/'+file+'.woff2');
      const face=new FontFace(name,'url("'+src+'") format("woff2")',{weight:'100 900',display:'swap'});
      document.fonts.add(face);
      await face.load();
    }));
    return loading;
  }
  let cjk=false;
  function supportCJK(target) {
    if (cjk || (target!=='zh' && target!=='ja') || V.preview || !V.api?.runtime?.getURL) return;
    cjk=true;
    // Leave these faces unloaded when the computer already has suitable glyphs.
    for (const code of ['zh','ja']) {
      const src=V.api.runtime.getURL('fonts/'+code+'.woff2');
      const face=new FontFace('Vazhe '+code,'url("'+src+'") format("woff2")',{weight:'400 800',display:'swap'});
      document.fonts.add(face);
    }
  }
  const css=[
    ':host{all:initial;direction:ltr;color-scheme:light;pointer-events:none!important}',
    '*,*::before,*::after{box-sizing:border-box;pointer-events:none!important;user-select:none}',
    '[hidden]{display:none!important}',
    '.focus{position:absolute;border-radius:4px;background:rgba(255,208,100,.21);box-shadow:inset 0 -2px #ffcf70}',
    '.card{--paper:#fffef9;--ink:#123e38;--quiet:#566961;--fa:21px;position:absolute;width:max-content;min-width:min(104px,95vw);',
      'max-width:min(340px,calc(100vw - 16px));padding:10px 16px 9px;border-radius:14px;overflow:visible;',
      'font:500 14px/1.35 "Vazhe Sans",Arial,sans-serif;background:var(--paper);color:var(--ink);text-align:center;',
      'box-shadow:0 0 0 1px rgba(2,26,25,.09),0 4px 13px rgba(0,10,9,.2),0 14px 36px rgba(0,16,16,.19);',
      'overflow-wrap:anywhere;white-space:normal;text-shadow:none;letter-spacing:normal;text-transform:none;isolation:isolate}',
    '.card::before{content:"";position:absolute;z-index:-1;left:var(--tip,50%);bottom:-6px;width:13px;height:13px;',
      'background:var(--paper);border-radius:0 0 3px 0;transform:translateX(-50%) rotate(45deg)}',
    '.card.below::before{bottom:auto;top:-6px;border-radius:3px 0 0 0}',
    '.heading{font-size:15px;line-height:1.3;color:#11705d;font-weight:750}',
    '.lemma{font-weight:550;color:var(--quiet);font-size:13px}',
    '.pronunciation{font:normal 14px/1.45 "Segoe UI",Arial,sans-serif;color:var(--quiet);margin:2px 0 0}',
    '.meaning,.idiom-fa{font:650 var(--fa)/1.55 "Vazhe Persian",Tahoma,Arial,sans-serif;color:#102c29;direction:rtl;unicode-bidi:isolate;margin-top:2px;text-wrap:balance}',
    '.meaning[dir=ltr],.idiom-fa[dir=ltr]{direction:ltr;font-family:"Vazhe Sans","Segoe UI","PingFang SC","Microsoft YaHei","Yu Gothic UI","Hiragino Sans","Meiryo","Noto Sans CJK JP","Noto Sans CJK SC",Arial,sans-serif;line-height:1.4}',
    '.meaning[lang=ja],.idiom-fa[lang=ja]{font-family:"Yu Gothic UI","Hiragino Sans",Meiryo,"Noto Sans CJK JP","Vazhe ja","Vazhe zh",sans-serif}',
    '.meaning[lang=zh-Hans],.idiom-fa[lang=zh-Hans]{font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC","Vazhe zh","Vazhe ja",sans-serif}',
    '.meaning.missing{font-size:max(15px,calc(var(--fa) - 4px));color:var(--quiet);font-weight:500}',
    '.idiom{margin:7px -3px 0;padding-top:7px;border-top:1px solid #d5e4dc}',
    '.idiom-en{font-size:14px;color:#11705d;line-height:1.4;font-weight:700;display:block}',
    '.idiom-fa{font-size:calc(var(--fa) - 2px);font-weight:550;margin:0}',
    '.hint{display:flex;align-items:center;justify-content:center;gap:5px;margin:5px -3px 0;color:#176f5c;font:650 12px/1.4 "Vazhe Sans",Arial,sans-serif}',
    '.hint::before{content:"";width:10px;height:10px;background:currentColor;clip-path:polygon(18% 3%,94% 50%,18% 97%)}',
    '.hint[lang=fa]{font:600 13px/1.5 "Vazhe Persian",Tahoma,sans-serif}',
    '.card.compact{padding:7px 12px 5px;border-radius:11px}.compact .heading{font-size:13px}',
    '.compact .meaning{line-height:1.45}.compact .idiom{margin-top:4px;padding-top:4px}',
    '.card.toolbar{padding:5px 11px 4px;line-height:1.25}',
    '.toolbar .heading,.toolbar .pronunciation{display:inline-block;vertical-align:middle}',
    '.toolbar .pronunciation{margin:0 0 0 7px;font-size:13px;line-height:1.3}',
    '.toolbar .meaning[dir=ltr]{line-height:1.17}',
    '.toolbar .meaning[lang=zh-Hans],.toolbar .meaning[lang=ja]{line-height:1.28}',
    '@media (forced-colors:active){.card{outline:2px solid CanvasText}.focus{outline:2px solid Highlight}}'
  ].join('');
  class Bubble {
    constructor() {
      const host=document.createElement('div');
      host.setAttribute('data-vazhe','');
      host.setAttribute('translate','no');
      host.setAttribute('aria-hidden','true');
      // A manual popover stays in the viewport coordinate space, even for transformed players.
      host.setAttribute('popover','manual');
      host.style.cssText='all:initial!important;position:fixed!important;display:block!important;inset:0 auto auto 0!important;width:0!important;height:0!important;overflow:visible!important;pointer-events:none!important;z-index:2147483647!important;color-scheme:light!important;direction:ltr!important;';
      this.host=host;
      const root=host.attachShadow({mode:'open'});
      const create=(tag,cls,parent,lang)=>{
        const node=document.createElement(tag);
        if (cls) node.className=cls;
        if (lang) {node.lang=lang;node.dir=lang==='fa'?'rtl':'ltr';}
        parent.appendChild(node);return node;
      };
      create('style','',root).textContent=css;
      this.focus=create('span','focus',root);
      this.card=create('section','card',root,'en');
      this.card.setAttribute('role','tooltip');
      const heading=create('div','heading',this.card);
      this.word=create('span','word',heading);
      this.lemma=create('span','lemma',heading);
      this.ipa=create('div','pronunciation',this.card);
      this.meaning=create('div','meaning',this.card,'fa');
      this.phrase=create('div','idiom',this.card);
      this.label=create('div','idiom-en',this.phrase,'en');
      this.translation=create('div','idiom-fa',this.phrase,'fa');
      this.hint=create('div','hint',this.card);
      this.visible=false;
      this.box=null;
      this.resize=new ResizeObserver(()=>{
        if (this.visible && this.box) this.place(this.box);
      });
    }
    attach() {
      const root=document.fullscreenElement || document.documentElement;
      if (this.host.parentElement!==root) root.appendChild(this.host);
      if (!this.host.matches(':popover-open')) {
        try {this.host.showPopover();} catch { /* fixed-position fallback */ }
      }
    }
    show(data,box,config) {
      supportCJK(config.target);
      this.attach();
      this.word.textContent=data.word;
      this.lemma.textContent=data.lemma?'  →  '+data.lemma:'';
      this.ipa.textContent=data.ipa?'/'+data.ipa+'/':'';
      this.ipa.hidden=!data.ipa;
      V.outputLanguage(this.meaning,config.target);
      V.outputLanguage(this.translation,config.target);
      this.meaning.textContent=data.meaning||V.miss(config.target);
      this.meaning.classList.toggle('missing',data.missing);
      this.phrase.hidden=!data.phrase;
      this.label.textContent=data.phrase?.text||'';
      this.translation.textContent=data.phrase?.meaning||'';
      this.hint.hidden=!config.examples || innerHeight<310;
      this.hint.lang=config.ui;
      this.hint.dir=config.ui==='fa'?'rtl':'ltr';
      this.hint.textContent=config.ui==='fa'?'کلیک برای مثال و ذخیره':'Click to watch or save';
      this.card.style.setProperty('--fa',px(config.size));
      // A native player can otherwise consume a click before Firefox dispatches
      // it to the page. Only the highlighted word is a click target, and only
      // in the optional site adapter. YouTube keeps its original hit testing.
      if (V.web) {
        this.focus.style.setProperty('pointer-events',config.examples?'auto':'none','important');
        this.focus.style.cursor=config.examples?'pointer':'default';
      }
      this.card.classList.toggle('compact',innerWidth<=460 || innerHeight<=320);
      this.visible=true;
      this.resize.observe(this.card);
      this.place(box);
    }
    place(box) {
      this.box=box;
      const {word,block}=box;
      const focus=this.focus.style;
      focus.left=px(word.left-1); focus.top=px(word.top-1);
      focus.width=px(word.width+2); focus.height=px(word.height+2);
      const viewport=window.visualViewport;
      const x=viewport?.offsetLeft||0, y=viewport?.offsetTop||0;
      const width=viewport?.width || document.documentElement.clientWidth || innerWidth;
      const height=viewport?.height || innerHeight;
      const margin=8, gap=13, center=word.left+word.width/2;
      const {width:w,height:h}=this.card.getBoundingClientRect();
      const left=clamp(center-w/2,x+margin,x+width-w-margin);
      let above=Math.min(word.top,block.top)-h-gap, below=Math.max(word.bottom,block.bottom)+gap;
      // Limit the gap for very tall rolling captions, while preserving a full readable line.
      if (word.top-block.top>Math.max(100,3.5*word.height)) above=word.top-h-gap;
      if (block.bottom-word.bottom>Math.max(100,3.5*word.height)) below=word.bottom+gap;
      // Keep the optional Persian line readable on hover. It may be dragged
      // above or below the English cue, including while playback is paused.
      const line=V.lineHost;
      if(line?.isConnected && !line.hidden){
        const r=line.getBoundingClientRect();
        if(r.left<left+w && r.right>left){
          if (above+h>r.top-3 && above<r.bottom+3)above=r.top-h-gap;
          if (below+h>r.top-3 && below<r.bottom+3)below=r.bottom+gap;
        }
      }
      this.lineVersion=V.lineVersion;
      const low=above<y+margin && (below+h<=y+height-margin || word.top<y+height/2);
      if (low && below+h>y+height-margin) below=word.bottom+gap;
      if (!low && above<y+margin) above=word.top-h-gap;
      const top=clamp(low?below:above,y+margin,y+height-h-margin);
      this.card.classList.toggle('below',low);
      this.card.style.left=px(left);this.card.style.top=px(top);
      this.card.style.setProperty('--tip',px(clamp(center-left,16,w-16)));
    }
    hide() {
      this.visible=false;
      this.box=null;
      this.resize.disconnect();
      if (this.host.isConnected) {
        if (this.host.matches(':popover-open')) this.host.hidePopover();
        this.host.remove();
      }
    }
  }
  Object.assign(V,{Bubble,prepareFonts});
})();
