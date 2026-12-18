/* The view owns only navigation. Opening a clip, selecting a scene, switching
   lists, or revealing a gloss never calls the rating transaction. */
(() => {
  'use strict';
  const V=globalThis.Vazhe,L=globalThis.VazheLeitner,ngsl=globalThis.VazheNGSL,
    labels=globalThis.VazheDeckLabels,$=id=>document.getElementById(id);
  const area=V.api?.storage?.local;
  let config=V.options,t=labels.en,format=new Intl.NumberFormat('en'),state={};
  let deck='my',category=0,query='',review=null,prior=null,sceneIndex=0,revealed=false;
  let model=[],found=[],active=[],byId=new Map(),extras=new Set(),catalog=null;
  let dialog=null,busy=false,reading=false,ready=false,dirty=false,syncTimer,noticeTimer,searchTimer;
  const pending=new Map();
  const fmt=n=>format.format(n);
  const current=()=>review && byId.get(review.ids[review.pos]);
  const scene=card=>card?.examples?.[sceneIndex];
  const identify=c=>({key:c.key,id:c.id,rev:c.rev});
  // Tabs with a video in front can be discarded by the browser. Keep a
  // per-tab bookmark of the view, never a second copy of the card data.
  const placeKey='vazhe-leitner-place';
  function rememberPlace() {
    if(!ready)return;
    try {
      if(!review && !dialog){sessionStorage.removeItem(placeKey);return;}
      sessionStorage.setItem(placeKey,JSON.stringify({deck,category,query,review,
        revealed,sceneIndex,scroll:$('list').scrollTop}));
    } catch {} // Private sessions may block sessionStorage.
  }
  function resumePlace() {
    try {
      const v=JSON.parse(sessionStorage.getItem(placeKey));
      sessionStorage.removeItem(placeKey);
      if(!v || !['my','daily'].includes(v.deck) || !L.levels[v.category] || typeof v.query!=='string')return 0;
      deck=v.deck;category=v.category;query=v.query;
      if(Array.isArray(v.review?.ids) && Number.isInteger(v.review.pos)){
        review=v.review;revealed=!!v.revealed;
        sceneIndex=Number.isInteger(v.sceneIndex) && v.sceneIndex>0?v.sceneIndex:0;
      }
      build();
      return Number.isFinite(v.scroll)?v.scroll:0;
    } catch {return 0;}
  }
  function syncReview(){
    if(!review)return;
    const id=current()?.id;
    if(!id){review=null;revealed=false;sceneIndex=0;return;}
    // Another tab can remove a meaning while this queue is open.
    const ids=review.ids.filter(key=>byId.has(key));
    if(ids.length!==review.ids.length)review={...review,ids,pos:ids.indexOf(id)};
  }
  function label(el,text) {
    el.setAttribute('aria-label',text);
    el.title=text;
  }
  function alertUser(message,error=false) {
    clearTimeout(noticeTimer);
    $('problem').hidden=$('notice').hidden=true;
    const box=$(error?'problem':'notice');
    box.textContent=message;
    box.hidden=false;
    noticeTimer=setTimeout(()=>{box.hidden=true;},error?5500:2300);
  }
  async function request(action,data={}) {
    const response=await V.api.runtime.sendMessage({type:'vazhe:leitner',action,...data});
    if(!response?.ok)throw new Error(response?.error||'storage');
    return response;
  }
  function lookup(word) {
    const tokens=V.tokens(word);
    return V.study.context(word,{tokens,index:0}).fa;
  }
  function applyLabels() {
    const fa=config.ui==='fa';
    document.documentElement.dir=fa?'rtl':'ltr';
    document.documentElement.lang=config.ui;
    t=labels[config.ui];
    document.title=t.leitner+' · Vazhe';
    format=new Intl.NumberFormat(fa?'fa-IR':'en-US');
    for(const el of document.querySelectorAll('[data-t]'))el.textContent=t[el.dataset.t];
    const lang=$('locale').querySelector('span');
    lang.lang=fa?'en':'fa';lang.textContent=fa?'English':'فارسی';
    for(const [id,title] of Object.entries({options:t.backup,helpBtn:t.how,prev:t.prev,next:t.next,edit:t.edit,edited:t.edit}))label($(id),title);
    for(const x of document.querySelectorAll('.x'))label(x,t.close);
    $('categories').setAttribute('aria-label',t.categories);
    $('decks').setAttribute('aria-label',t.decks);
  }
  async function load() {
    state=await area.get(null);
    const missing=[];
    for(const [k,v] of Object.entries(state)){
      if(!k.startsWith('hard:') || !V.study.valid(v?.word) || V.study.key(v.word)!==k ||
          Object.hasOwn(state,L.myKey(v.word)))continue;
      missing.push({word:v.word,fa:lookup(v.word)});
    }
    if(missing.length){
      for(let i=0;i<missing.length;i+=500)await request('seed',{items:missing.slice(i,i+500)});
      state=await area.get(null);
    }
    const next=V.settings({...state,target:'fa'});
    const changed=!ready || config.ui!==next.ui;
    config=next;
    if(changed)applyLabels();
    extras=new Set(state[L.extra]||[]);
    build();
  }
  function build() {
    model=[];
    if(deck==='my'){
      for(const [key,cards] of Object.entries(state))if(key.startsWith(L.my) && Array.isArray(cards)){
        for(const c of cards)model.push({...c,key});
      }
      model.sort((a,b)=>b.added-a.added);
    }else{
      // The optional deck does not materialize thousands of storage records.
      catalog??=ngsl.map((word,i)=>{
        const rank=i+1,key=L.rankKey(rank),fa=lookup(word);
        return {rank,id:key,key,word,fa,index:L.findText(word+' '+fa),...L.fresh()};
      });
      model=catalog.map(c=>({...c,...state[c.key],outside:c.rank>L.start && !extras.has(c.rank)}));
    }
    active=model.filter(c=>!c.outside);
    byId=new Map(model.map(c=>[c.id,c]));
    syncReview();
  }
  function filtered() {
    const q=L.findText(query);
    if(!q)return active.filter(c=>c.level===category);
    const items=model.filter(c=>(c.index||L.findText(c.word+' '+c.fa)).includes(q) ||
      c.rank && String(c.rank)===q);
    const weight=c=>L.findText(c.word)===q?0:L.findText(c.word).startsWith(q)?1:2;
    return items.sort((a,b)=>weight(a)-weight(b));
  }
  function dueCards() {
    const now=Date.now();
    return active.filter(c=>L.isDue(c,now)).sort(L.dueFirst);
  }
  function displayCounts(){
    const counts=[0,0,0,0];
    for(const c of active)counts[c.level]++;
    $('main').dataset.deck=deck;
    for(const id of ['my','daily'])$(id).setAttribute('aria-pressed',String(id===deck));
    for(const el of $('categories').children){
      const n=Number(el.dataset.level);
      el.setAttribute('aria-pressed',String(review?current()?.level===n:!query && n===category));
      el.querySelector('strong').textContent=fmt(counts[n]);
    }
    const placeholder=deck==='daily'?t.search:t.find;
    $('search').placeholder=placeholder;
    $('search').setAttribute('aria-label',placeholder);
    if($('search').value.trim()!==query)$('search').value=query;
    $('catalog').hidden=deck!=='daily' || !!review;
    const left=L.total-active.length;
    if(deck==='daily'){
      $('pool').textContent=left?fmt(active.length)+' / '+fmt(L.total)+' '+t.practice:t.allIn;
      $('expand').hidden=!left;
      $('expand').querySelector('span').textContent=t.addRest+' ('+fmt(left)+')';
    }
    const undo=state[L.undo];
    $('undo').hidden=!undo;
    if(undo){
      const word=undo.before.word||ngsl[Number(undo.key.slice(L.daily.length))-1]||'';
      label($('undo'),t.undo+' · '+word);
    }
  }
  function item(c) {
    const row=$('wordRow').content.firstElementChild.cloneNode(true);
    row.dataset.id=c.id;
    if(c.rank)row.dataset.rank=c.rank;
    const title=row.querySelector('b');
    title.textContent=title.title=c.word;
    const sub=row.querySelector('small'),line=c.examples?.[0]?.line;
    if(c.rank){
      const text=[t.rank+' '+fmt(c.rank)];
      if(c.outside)text.push(t.outside);
      else if(query)text.push(t[L.levels[c.level]]);
      sub.textContent=text.join(' · ');
    }else if(line){
      sub.dir='ltr';sub.lang='en';sub.textContent=sub.title=line;
    }else if(query)sub.textContent=t[L.levels[c.level]];
    else sub.hidden=true;
    const pick=row.querySelector('.pick');
    pick.querySelector('span').textContent=c.outside?t.add:t.review;
    if(c.outside){
      pick.classList.add('add');
      pick.querySelector('use').setAttribute('href','#i-plus');
    }
    label(pick,(c.outside?t.addOne:t.review)+' · '+c.word);
    label(row.querySelector('.word'),c.word+' · '+t.clips);
    return row;
  }
  function showList(scroll){
    const n=found.length;
    $('listTitle').textContent=query?t.results+' ('+fmt(n)+')':t[L.levels[category]];
    $('due').hidden=deck!=='daily'||!!query;
    if(!$('due').hidden)$('due').disabled=!dueCards().length;
    $('reviewAll').hidden=!found.some(c=>!c.outside);
    $('empty').hidden=!!n;
    $('list').hidden=!n;
    const first=!active.length && deck==='my' && !query;
    if(!n){
      $('emptyTitle').textContent=query?t.noMatch:first?t.new:t.empty;
      $('emptyBody').textContent=query?t.tryAgain:first?t.start:t.guide[category];
      $('tryDaily').hidden=!first;
    }
    const chunk=document.createDocumentFragment();
    for(const c of found)chunk.append(item(c));
    $('list').replaceChildren(chunk);
    $('list').scrollTop=scroll;
  }
  function caption(card,line) {
    const box=$('example');
    box.replaceChildren();
    let last=0;
    for(const token of V.tokens(line)){
      if(token.key!==L.normalize(card.word))continue;
      const mark=document.createElement('mark');
      mark.textContent=token.word;
      box.append(line.slice(last,token.start),mark);
      last=token.end;
    }
    box.append(line.slice(last));
    box.scrollTop=0;
  }
  function sceneView(card) {
    const scenes=card.examples||[];
    if(sceneIndex>=scenes.length)sceneIndex=0;
    const s=scene(card),line=s?.line||'';
    $('exampleBlock').hidden=!line && scenes.length<2;
    caption(card,line);
    $('moreScenes').hidden=scenes.length<2;
    $('moreScenes').textContent=t.more+' · '+fmt(sceneIndex+1)+' / '+fmt(scenes.length);
    $('where').hidden=deck!=='my';
    $('where').disabled=!s?.url;
    $('where').title=s?.url?new URL(s.url).hostname:t.unavailable;
    const at=L.when(s?.at);
    $('where').querySelector('span').textContent=t.where+(at?' · '+at:'');
  }
  function answerView(card) {
    $('reveal').hidden=revealed;
    $('translation').hidden=!revealed;
    $('meaning').textContent=card.fa||t.missing;
    $('meaning').title=t.hide;
    $('edit').hidden=deck!=='my';
  }
  function showCard(card) {
    const n=review.ids.length;
    $('card').dataset.id=card.id;
    $('step').hidden=n===1;
    $('position').textContent=fmt(review.pos+1)+' / '+fmt(n);
    $('prev').disabled=review.pos===0;
    $('next').disabled=review.pos===n-1;
    $('badge').textContent=t[L.levels[card.level]];
    $('badge').dataset.level=card.level;
    $('timing').textContent=fmt(card.days.length)+' / '+fmt(7)+' '+t.recall;
    $('headword').textContent=card.word;
    label($('headword'),card.word+' · '+t.clips);
    sceneView(card);
    answerView(card);
  }
  function render(scroll=$('list').scrollTop) {
    displayCounts();
    $('main').hidden=false;
    $('listTitle').hidden=!!review;
    $('back').hidden=!review;
    $('card').hidden=!review;
    if(review){
      for(const k of ['list','empty','reviewAll','due'])$(k).hidden=true;
      showCard(current());
    } else {
      $('step').hidden=true;
      found=filtered();
      showList(scroll);
    }
    ready=true;
  }
  function choose(target=deck,level=0,term='') {
    if(busy)return;
    clearTimeout(searchTimer);
    const changed=target!==deck;
    deck=target;category=level;query=term;review=null;revealed=false;sceneIndex=0;
    if(changed)build();
    render(0);
  }
  function start(cards) {
    if(!cards.length || busy)return;
    review={ids:cards.map(c=>c.id),pos:0,scroll:$('list').scrollTop};
    sceneIndex=0;revealed=false;
    render();
    $('headword').focus({preventScroll:true});
  }
  function step(n) {
    if(busy || !review || !byId.has(review.ids[review.pos+n]))return;
    review.pos+=n;
    sceneIndex=0;revealed=false;
    render();
  }
  function leave() {
    const scroll=review?.scroll??0;
    review=null;sceneIndex=0;revealed=false;
    render(scroll);
    $('list').focus({preventScroll:true});
  }
  function refreshSoon() {
    dirty=true;
    clearTimeout(syncTimer);
    syncTimer=setTimeout(async()=>{
      if(busy || reading || dialog || $('editor').open)return;
      dirty=false;
      // storage.onChanged also reports our own write. Never redraw thousands
      // of rows (or steal focus from the next click) for an applied revision.
      const signature=(k,v)=>k.startsWith(L.my)&&Array.isArray(v)?v.map(c=>c.rev).join(','):
        v?.rev || JSON.stringify(v);
      const applied=pending.size && [...pending].every(([k,v])=>signature(k,v)===signature(k,state[k]));
      pending.clear();
      if(applied)return;
      reading=true;
      try {await load();render();}
      catch {alertUser(t.storage,true);}
      finally{reading=false;if(dirty)refreshSoon();}
    },55);
  }
  async function transaction(job) {
    if(busy || reading)return;
    busy=true;
    try {await job();}
    catch (error) {
      const key=error.message;
      const message=Object.hasOwn(t,key) && typeof t[key]==='string'?t[key]:t.storage;
      const box=document.querySelector('dialog[open] .error');
      if(box)box.textContent=message;
      else alertUser(message,true);
      if(key==='stale'){pending.clear();dirty=true;}
    }finally{busy=false;if(dirty)refreshSoon();}
  }
  function updateProgress(c,next,undo) {
    if(c.rank)state[c.key]=next;
    else state[c.key]=state[c.key].map(row=>row.id===c.id?next:row);
    state[L.undo]=undo;
    Object.assign(c,next);
  }
  function answer(ok) {
    const c=current();
    if(!c)return;
    transaction(async()=>{
      const response=await request('answer',{...identify(c),ok});
      prior={rev:response.next.rev,deck,category,query,review:{...review},sceneIndex,revealed};
      updateProgress(c,response.next,response.undo);
      revealed=false;sceneIndex=0;
      if(review.pos+1<review.ids.length){
        review.pos++;render();
        $('headword').focus({preventScroll:true});
      }else{
        leave();
        alertUser(c.word+' → '+t[L.levels[c.level]]);
      }
    });
  }
  function undo() {
    const last=state[L.undo];
    if(!last)return;
    transaction(async()=>{
      const {key,id,rev}=last;
      const result=await request('undo',{key,id,rev});
      const was=prior?.rev===rev?prior:null;
      deck=key.startsWith(L.my)?'my':'daily';
      category=was?.category??result.next.level;
      query=was?.query||'';
      build();
      updateProgress(byId.get(id),result.next,null);
      review=was?.review||{ids:[id],pos:0,scroll:0};
      sceneIndex=was?.sceneIndex||0;revealed=!!was?.revealed;
      syncReview();
      prior=null;
      render();
      $('headword').focus({preventScroll:true});
      alertUser(t.undone);
    });
  }
  function extend(rank) {
    transaction(async()=>{
      const before=extras.size;
      const {count}=await request('extend',{rank});
      await load();
      render();
      alertUser(t.added+' · '+fmt(count-before));
    });
  }
  function revisit(c,index){
    if(!c.examples?.[index]?.url){alertUser(t.unavailable,true);return;}
    transaction(async()=>{await request('revisit',{...identify(c),index});});
  }
  function open(c,index=0) {
    if(!c || dialog)return;
    const tokens=V.tokens(c.word),saved=c.examples?.[index];
    const data={...V.lookup(tokens,0,config),meaning:c.fa,fa:c.fa,missing:!c.fa};
    dialog=new V.ExampleDialog({player:$('main'),data,config,
      source:{tokens,index:0,fa:c.fa,example:saved},
      review:{personal:!c.rank,line:saved?.line||'',time:L.when(saved?.at),open:saved?.url?()=>revisit(c,index):null},
      onClose:()=>{dialog=null;if(dirty)refreshSoon();}});
  }
  function editForm(){
    const c=current();
    if(!c || c.rank)return;
    $('editLine').textContent=scene(c)?.line||c.word;
    $('edited').value=c.fa;$('split').checked=false;
    $('separate').hidden=c.examples.length<2;
    $('editor').querySelector('.error').textContent='';
    $('editor').showModal();
    $('edited').focus();
  }
  function edit(action) {
    const c=current();
    if(!c || c.rank || action==='remove' && !confirm(t.confirm))return;
    transaction(async()=>{
      await request(action,{...identify(c),fa:$('edited').value,split:$('split').checked,index:sceneIndex});
      $('editor').close();
      if(action==='remove'){
        review=null;revealed=false;
      }else if($('split').checked){sceneIndex=0;revealed=false;}
      await load();render();
      alertUser(action==='remove'?t.removed:t.edited);
    });
  }
  function download(){
    const file={format:'vazhe-leitner',version:1,extra:[...extras],my:[],reviews:[]};
    for(const [key,value] of Object.entries(state)){
      if(key.startsWith(L.my)){
        for(const {rev,id,...card} of value)file.my.push(card);
      }else if(key.startsWith(L.daily) && value.last){
        const {rev,...progress}=value;
        file.reviews.push({...progress,rank:Number(key.slice(L.daily.length))});
      }
    }
    const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));
    const a=document.createElement('a');
    a.href=url;a.download='Vazhe-Leitner-'+L.dateKey(Date.now())+'.json';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function upload(){
    const file=$('file').files[0];$('file').value='';
    if(!file)return;
    transaction(async()=>{
      let data;
      try{if(file.size<=16*1024*1024)data=JSON.parse(await file.text());}catch{}
      if(!data)throw new Error('invalid');
      const {count}=await request('merge',{file:data});
      await load();render();$('backup').close();
      alertUser(t.imported+' · '+fmt(count));
    });
  }
  function bind() {
    const actions={
      my:()=>choose('my'),daily:()=>choose('daily'),tryDaily:()=>choose('daily'),
      reviewAll:()=>start(found.filter(c=>!c.outside)),due:()=>start(dueCards()),
      back:()=>{if(!busy)leave();},prev:()=>step(-1),next:()=>step(1),
      expand:()=>extend('all'),undo,remember:()=>answer(true),forgot:()=>answer(false),
      reveal:()=>{revealed=true;answerView(current());$('meaning').focus({preventScroll:true});},
      meaning:()=>{revealed=false;answerView(current());$('reveal').focus({preventScroll:true});},
      headword:()=>open(current(),sceneIndex),clips:()=>open(current(),sceneIndex),
      moreScenes:()=>{sceneIndex=(sceneIndex+1)%current().examples.length;sceneView(current());},
      where:()=>revisit(current(),sceneIndex),edit:editForm,remove:()=>edit('remove'),
      helpBtn:()=>$('help').showModal(),
      options:()=>{$('backup').querySelector('.error').textContent='';$('backup').showModal();},
      download,upload:()=>$('file').click(),
      locale:()=>transaction(async()=>{await area.set({ui:config.ui==='en'?'fa':'en'});await load();render();})
    };
    for(const [id,fn] of Object.entries(actions))$(id).addEventListener('click',fn);
    $('editForm').addEventListener('submit',e=>{e.preventDefault();edit('edit');});
    $('editor').addEventListener('close',()=>{if(dirty)refreshSoon();});
    $('file').addEventListener('change',upload);
    for(const el of $('categories').children)el.addEventListener('click',()=>choose(deck,Number(el.dataset.level)));
    $('search').addEventListener('input',()=>{
      clearTimeout(searchTimer);
      searchTimer=setTimeout(()=>choose(deck,category,$('search').value.trim()),70);
    });
    $('list').addEventListener('click',e=>{
      const c=byId.get(e.target.closest('article')?.dataset.id);
      if(!c)return;
      if(e.target.closest('.word'))open(c);
      if(e.target.closest('.pick'))c.outside?extend(c.rank):start([c]);
    });
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape' && !dialog && !busy && !document.querySelector('dialog[open]') && document.activeElement!==$('search')){
        if(review)leave();
        else if(query)choose(deck,category);
      }
    });
    window.addEventListener('pagehide',rememberPlace);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){rememberPlace();return;}
      if(!ready || dialog)return;
      if(dirty)refreshSoon();
      if(!$('due').hidden)$('due').disabled=!dueCards().length;
    });
    V.api.storage.onChanged.addListener((changes,scope)=>{
      if(scope!=='local')return;
      for(const [k,change] of Object.entries(changes)){
        if(k.startsWith('lt:')||k.startsWith('hard:')||Object.hasOwn(V.options,k))pending.set(k,change.newValue);
      }
      if(pending.size)refreshSoon();
    });
    setInterval(()=>{if(!document.hidden && !$('due').hidden)$('due').disabled=!dueCards().length;},30000);
  }
  (async()=>{
    if(!area){$('problem').hidden=false;$('problem').textContent=t.install;return;}
    try{bind();reading=true;await load();render(resumePlace());}
    catch{$('problem').hidden=false;$('problem').textContent=t.storage;}
    finally{reading=false;if(dirty)refreshSoon();}
  })();
})();
