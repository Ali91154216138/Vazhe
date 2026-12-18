/* Optional sites only. Read text drawn inside the visible player. Never query
   a stream, subtitle URL, transcript, image, or private player API. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  if(V.playerText)return;
  const player='pjsdiv.pjscssed,pjsdiv[id^="oframe"],.video-js,video-js,.plyr,.jwplayer,.able-vidcap-container,.shaka-video-container,.dplayer,.artplayer-app,.fp-player,.mejs__container,media-player,media-controller,[data-media-player],[data-shaka-player-container],.xgplayer';
  const block='button,a[href],textarea,select,input,option,summary,[role="slider"],[role="menu"],[role="menuitem"],[role="listbox"],[role="option"],[role="tooltip"],[contenteditable="true"],[data-vazhe],[data-vazhe-subtitle],[data-vazhe-track],[data-vazhe-examples],[data-vazhe-pick]';
  const excluded='script,style,noscript,template,svg,canvas,iframe,object,video,audio,[hidden],'+block;
  const ui=/(?:^|[\s_-])(?:control(?:s|bar)?|menu|options?|settings?|buttons?|btn|progress|timeline|slider|tooltip|title|chapter|thumb(?:nail)?|logo|brand|watermark|poster|loader|spinner|buffer(?:ing)?|toast|message|error|warning|playlist|teaser|banner|ad(?:s|vert|vertisement)?|promo|skip|countdown|seek|preview|popup|popover|info|time(?:r|stamp)?|promoted|quality|speed|volume|notification|transcript)(?:$|[\s_-])/i;
  const named=/(?:caption|sub[-_]?title|timed[-_]?text|(?:^|[\s_-])(?:vtt|cue|cc[-_]?text|subs)(?:$|[\s_-]))/i;
  const labels=/^(?:(?:click|tap|press|swipe|sign in) (?:here|to|for|anywhere)|(?:skip|close) (?:ad|intro|opening|recap|credits)|ad(?:vertisement)? \d|(?:auto|subtitles?|captions?|audio|english|closed captions|settings?|next episode|picture.in.picture|full ?screen|playback speed|play|pause|muted?|unmute|loading|buffering|replay|live|hd|[\d.: /]+(?:p|x|s|mb|kb|kbps))\s*[.…]*$)/i;
  const language=lang=>!lang || /^(?:en(?:g|glish)?|und)(?:[-_ .([]|$)/i.test(lang.trim());
  const visible=el=>el?.isConnected && (!el.checkVisibility || el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}));
  const inside=(r,x,y,pad=2)=>x>=r.left-pad && x<=r.right+pad && y>=r.top-pad && y<=r.bottom+pad;
  const name=el=>[el.localName,el.id,el.getAttribute('class'),el.getAttribute('part'),el.getAttribute('data-testid')].join(' ');
  const parent=el=>el?.parentElement||el?.getRootNode()?.host;
  const isPlayerJS=el=>el.matches(':is(pjsdiv,[id^="pjs_"]):is([id$="_subtitle"],[id$="_subtitles"])');
  const dimensions=new WeakMap();
  // Some players stretch the outer caption layer across the entire screen.
  // Use the actual ink as the anchor for both hovering and the Persian line.
  function ink(el,point,info){
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const range=document.createRange();
    let node,left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,count=0,hit=!point;
    let prior=null,text='';
    while((node=walk.nextNode())){
      if(++count>150)return null;
      let parent=node.parentElement;
      if(!parent || parent.closest('rt,script,style,[hidden]'))continue;
      while(parent && getComputedStyle(parent).display==='contents')parent=parent.parentElement;
      if(!visible(parent))continue;
      range.selectNodeContents(node);
      const rects=range.getClientRects();
      if(info && rects.length){
        const first=rects[0];
        if(prior && !/\s$/.test(text) && !/^\s/.test(node.data) &&
           (first.top>=prior.bottom-2 || first.left>prior.right+1.5))text+=' ';
        text+=node.data;prior=rects[rects.length-1];
      }
      if(!node.data.trim())continue;
      for(const r of rects){
        if(r.width<=0 || r.height<=0)continue;
        if(!hit && inside(r,point.x,point.y,4))hit=true;
        left=Math.min(left,r.left);top=Math.min(top,r.top);
        right=Math.max(right,r.right);bottom=Math.max(bottom,r.bottom);
      }
    }
    if(!hit || right<=left || bottom<=top)return null;
    if(info)info.text=text.replace(/\s+/g,' ').trim();
    return new DOMRect(left,top,right-left,bottom-top);
  }
  function bounds(el){
    if(!dimensions.has(el))return el.getBoundingClientRect();
    const {box,base}=dimensions.get(el);
    const now=el.getBoundingClientRect();
    if(base.width!==now.width || base.height!==now.height || !now.width || !now.height)return ink(el)||now;
    if(now.x===base.x && now.y===base.y)return box;
    return new DOMRect(box.x+now.x-base.x,box.y+now.y-base.y,box.width,box.height);
  }
  function readable(el){
    return visible(el) || (el?.isConnected && getComputedStyle(el).display==='contents' && !!ink(el));
  }
  function goodBox(box,r,known){
    if(!box || box.width<1 || box.height<5 || box.height>Math.max(94,r.height*.6) || box.width>r.width*1.15)return false;
    const cx=box.left+box.width/2,cy=box.top+box.height/2;
    // Able Player draws its own caption strip just beneath the video.
    return cx>=r.left && cx<=r.right && cy>=r.top-3 && (cy<=r.bottom || known && box.top<=r.bottom+22);
  }
  function measure(el,r,point,known){
    if(el.closest('[hidden],'+block) || el.matches('[role=button]') || !readable(el) ||
       el.querySelector('button,a[href],input,select,video,iframe,[role="menuitem"]'))return null;
    const b=el.getBoundingClientRect();
    if(b.width && b.height && (b.right<r.left || b.bottom<r.top-6 || b.left>r.right || b.top>r.bottom+24))return null;
    const lang=el.getAttribute('lang') || el.querySelector('[lang]')?.getAttribute('lang');
    if(!language(lang))return null;
    const text=(el.innerText||'').replace(/\s+/g,' ').trim();
    if(!text || text.length>700 || !/[a-z]/i.test(text))return null;
    const info={},box=ink(el,point,info);
    if(!goodBox(box,r,known))return null;
    dimensions.set(el,{box,base:el.getBoundingClientRect(),text:info.text});
    return {el,box,text};
  }
  function tight(el,r) {
    const b=el.getBoundingClientRect();
    return b.width>=r.width*.75 && b.height>=r.height*.68 && b.width<=r.width*1.45+40 && b.height<=r.height*1.45+64 &&
      Math.abs((b.left+b.right-r.left-r.right)/2)<r.width*.28 && Math.abs((b.top+b.bottom-r.top-r.bottom)/2)<r.height*.35;
  }
  function contexts(video,r,shadows) {
    let watch=null,scope=null,el=video,levels=0;
    const scopes=new Set();
    while(el && levels++<8){
      const root=el.parentNode;
      if(root?.host)scopes.add(root);
      el=parent(el);
      if(!el || el===document.documentElement)break;
      if(el===document.body){
        if(!scope && !scopes.size && levels<=2)scope=el;
        break;
      }
      const specific=el.matches(player);
      const fit=specific||tight(el,r);
      if(fit){watch=el;scope=el;}
      else if(scope && el.clientHeight>r.height*1.6+100)break;
      else if(!scope && levels<=2)scope=el;
      if(specific)break;
    }
    if(scope)scopes.add(scope);
    // Shadow DOM boundaries cannot be crossed by querySelectorAll.
    for(const root of shadows||[]){
      let node=root.host;
      for(let i=0;node && i<6;i++,node=node.getRootNode()?.host){
        if([...scopes].some(area=>area!==document.body && area.contains(node))){scopes.add(root);break;}
      }
    }
    return {scopes:[...scopes],watch:watch||video.parentElement,special:!!video.closest('pjsdiv.pjscssed,pjsdiv[id^="oframe"]')};
  }
  // A manual choice persists only a coarse position and layout signature.
  // No caption, URL, class name, file, or program identifier is saved.
  function pattern(el,scope){
    const path=[];
    for(let i=0;el && el!==scope && i<4;i++,el=el.parentElement){
      const tag=/^(?:div|p|span|i|b|em|strong|font|pjsdiv)$/.test(el.localName)?el.localName:'other';
      path.push(tag+':'+getComputedStyle(el).position);
    }
    return path.join('/');
  }
  const ratio=(b,r)=>(b.top+b.height/2-r.top)/r.height;
  function unknown(scope,video,r,options,items,seen){
    if(scope===document.body && document.body.children.length>24)return;
    const {hint,point}=options;
    const queue=Array.from(scope.children).slice(0,200);
    for(let i=0;i<queue.length && i<400;i++){
      const item=queue[i];
      if(item.matches(excluded) || item.matches('nav,aside,header,footer,form') && !item.contains(video))continue;
      const id=name(item);
      if(ui.test(id) && !item.contains(video) && !((point || hint || named.test(id)) &&
         !/menu|button|option|control|title[-_]bar|settings|toggle|(?:^|[-_\s])(?:btn|ad|ads|promo|skip|sponsor)\b/i.test(id)))continue;
      if(item.childElementCount && queue.length<400)queue.push(...Array.from(item.children).slice(0,400-queue.length));
      if(item.contains(video) || item.matches('[role=button]') || !Array.from(item.childNodes).some(n=>n.nodeType===3 && /[a-z]/i.test(n.data)))continue;
      let el=item,semantic=named.test(id),lift=0,overlay=false;
      for(let a=item;a && a!==scope && lift++<7;a=a.parentElement){
        if(a.matches(excluded) || a.contains(video))break;
        if(a.matches('[role=button]')){el=null;break;}
        const style=getComputedStyle(a);
        if(style.position==='absolute'||style.position==='fixed')overlay=true;
        if(named.test(name(a)))semantic=true;
        // Keep inline emphasis, per-word spans and BRs within a single cue.
        if(a!==item && a.childElementCount<=90 && a.textContent.length<=700 &&
          !a.querySelector('video,iframe,button,a[href],input,[role=button],[role=menu],canvas') &&
          (a.clientHeight<=Math.max(94,r.height*.5) || semantic && named.test(name(a))))el=a;
        if(overlay && a.clientHeight>r.height*.6)break;
      }
      if(!el || seen.has(el))continue;
      seen.add(el);
      const match=measure(el,r,point,false);
      if(!match)continue;
      const {box,text}=match;
      const y=ratio(box,r),x=(box.left+box.width/2-r.left)/r.width;
      const pos=Math.round(y*20),layout=pattern(el,scope);
      const saved=hint && hint.layout===layout && Math.abs(hint.pos-pos)<=4;
      if(!point && (labels.test(text) || /(?:https?:\/\/|www\.|\w+\.(?:com|net|org|tv)\b)/i.test(text)))continue;
      if(!point && !saved){
        if(!semantic && ui.test(id))continue;
        if(!semantic){
          // Unnamed overlays need several independent visual signals.
          const style=getComputedStyle(item);
          if(!overlay || y<.51 || y>.956 || Math.abs(x-.5)>.16 || parseFloat(style.fontSize)<12 ||
             style.cursor==='pointer' || style.textAlign!=='center' && style.pointerEvents!=='none' && style.textShadow==='none')continue;
          if(!/\s|[!?….,]/.test(text) && style.pointerEvents!=='none')continue;
        }else if(!overlay && (y<.12 || y>.96 || Math.abs(x-.5)>.28))continue;
      }
      items.push({...match,layout,pos,score:(saved?100:0)+(semantic?15:0)+(overlay?2:0)-Math.abs(y-.79)-Math.abs(x-.5),saved});
    }
  }
  function find(video,r,known,options={}){
    const ctx=contexts(video,r,options.shadows);
    const {point,hint}=options;
    let roots=[],kind='',profile;
    if(!point && !hint){
      const set=new Set();
      for(const scope of ctx.scopes)for(const el of scope.querySelectorAll(known)){
        if(!el.contains(video) && measure(el,r,null,true))set.add(el);
      }
      const all=[...set];
      roots=all.filter(a=>!all.some(b=>b!==a && a.contains(b)));
      if(roots.length)kind=roots.some(isPlayerJS)?'playerjs':'dom';
      // PlayerJS gap with CC hidden. Do not classify its unlabelled menu as a caption.
      if(roots.length || ctx.special || options.knownOnly)return {...ctx,kind,roots};
    }
    const items=[],seen=new Set();
    for(const scope of ctx.scopes)unknown(scope,video,r,options,items,seen);
    items.sort((a,b)=>b.score-a.score);
    if(items.length && (!hint || point || items[0].saved)){
      const best=items[0];
      roots=items.filter(e=>e.layout===best.layout && Math.abs(e.pos-best.pos)<=3).map(e=>e.el);
      kind=best.saved?'picked':'overlay';
      profile={layout:best.layout,pos:best.pos};
    }
    if(hint && !point && !roots.length)return find(video,r,known,{...options,hint:null});
    return {...ctx,kind,roots,profile};
  }
  const textOf=el=>dimensions.get(el)?.text||el.innerText||el.textContent||'';
  V.playerText={find,inside,block,language,visible,readable,bounds,ink,textOf};
})();
