/* The personal review page never needs a network request to list, filter or
   open a word. It uses the same player as the subtitle window. */
(() => {
  'use strict';
  const V=globalThis.Vazhe,$=id=>document.getElementById(id);
  const labels={
    en:{how:'How to use',title:'Hard Words',intro:'Choose a word to hear it in different videos.',random:'Random word',translate:'Translate to',new:'Newest first',old:'Oldest first',az:'A to Z',search:'Search words or meanings',sort:'Sort words',play:'Video examples',remove:'Remove from Hard Words',tag:'Hard word',empty:'Save a word as you watch',instructions:'Click an English subtitle word and select the star. Your saved words will appear here.',try:'Try a sample word',private:'Saved only in this browser profile.',undo:'Undo',removed:'Removed',none:'No words match your search.',problem:'Couldn’t update the list. Please reopen Hard Words.',install:'Open Hard Words from the installed extension to see saved words.'},
    fa:{how:'راهنما',title:'واژه‌های سخت',intro:'یک واژه را انتخاب کنید تا آن را در ویدیوهای مختلف بشنوید.',random:'واژهٔ تصادفی',translate:'ترجمه به',new:'جدیدترین',old:'قدیمی‌ترین',az:'الفبایی',search:'جست‌وجوی واژه یا معنی',sort:'مرتب‌سازی واژه‌ها',play:'مثال‌های ویدیویی',remove:'حذف از واژه‌های سخت',tag:'واژهٔ سخت',empty:'هنگام تماشا واژه‌ای را ذخیره کنید',instructions:'روی یک واژه در زیرنویس انگلیسی کلیک کنید و ستاره را بزنید. واژه‌های ذخیره‌شده در اینجا نشان داده می‌شوند.',try:'امتحان با یک واژه',private:'فقط در همین نمایهٔ مرورگر ذخیره می‌شود.',undo:'برگرداندن',removed:'حذف شد',none:'واژه‌ای پیدا نشد.',problem:'فهرست به‌روزرسانی نشد. بخش واژه‌های سخت را دوباره باز کنید.',install:'برای دیدن واژه‌های ذخیره‌شده، بخش واژه‌های سخت را از داخل افزونه باز کنید.'}
  };
  const local=V.api?.storage?.local;
  Object.assign(labels.en,{backup:'Export list',restore:'Import list',imported:'New words added',badFile:'Choose a valid Vazhe Hard Words export file.'});
  Object.assign(labels.fa,{backup:'خروجی گرفتن',restore:'وارد کردن فهرست',imported:'تعداد واژه‌های تازه',badFile:'یک فایل معتبر از واژه‌های سخت را انتخاب کنید.'});
  let options=V.options,t=labels.en,items=[],visible=[],dialog=null,last=null,timer,lastOpen='',generation=0;
  const status=(message=t.problem)=>{$('warning').textContent=message;$('warning').hidden=false;};
  function open(record) {
    if (!record||dialog)return;
    const tokens=V.tokens(record.word);
    lastOpen=record.word;
    dialog=new V.ExampleDialog({player:$('cards'),data:V.lookup(tokens,0,options),source:{tokens,index:0},
      config:options,onClose:()=>{dialog=null;}});
  }
  async function remove(record){
    try {
      await V.study.save(record.word,false);
      clearTimeout(timer);
      last=record;
      $('toast').querySelector('span').textContent=t.removed+' · '+record.word;
      $('toast').hidden=false;
      timer=setTimeout(()=>{$('toast').hidden=true;last=null;},7000);
    } catch {status();}
  }
  function card(record) {
    const node=$('wordCard').content.cloneNode(true);
    const word=node.querySelector('b');
    word.title=word.textContent=record.word;
    const meaning=node.querySelector('.translation');
    V.outputLanguage(meaning,options.target);
    meaning.title=meaning.textContent=record.meaning||V.miss(options.target);
    node.querySelector('.listen span').textContent=t.play;
    node.querySelector('.open').addEventListener('click',()=>open(record));
    const drop=node.querySelector('.unstar');
    drop.title=t.remove+' · '+record.word;
    drop.setAttribute('aria-label',drop.title);
    drop.addEventListener('click',()=>remove(record));
    return node;
  }
  const query=s=>s.toLocaleLowerCase().normalize('NFKD').replace(/[\p{M}\u200c]+/gu,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
  function render() {
    const q=query($('search').value.trim()),order=$('order').value;
    $('count').textContent=items.length.toLocaleString(options.ui);
    $('tools').hidden=!items.length;
    $('empty').hidden=!!items.length;
    $('surprise').hidden=items.length<2;
    $('transfer').hidden=!local;
    $('download').hidden=!items.length;
    visible=items.filter(r=>!q || query(r.word+' '+r.meaning).includes(q));
    visible.sort((a,b)=>order==='az'?a.word.localeCompare(b.word,'en',{sensitivity:'base'}):order==='new'?b.time-a.time:a.time-b.time);
    $('matches').textContent=visible.length || !items.length?'':t.none;
    $('surprise').disabled=!visible.length;
    const fragment=document.createDocumentFragment();
    for(const row of visible)fragment.append(card(row));
    $('cards').replaceChildren(fragment);
  }
  async function refresh() {
    const token=++generation;
    try{
      const [settings,words]=await Promise.all([local?local.get(V.options):V.options,V.study.all()]);
      const next=V.settings(settings);
      const ready=await V.loadTarget(next.target);
      if (generation!==token)return;
      if (!ready) {status();return;}
      if (dialog && next.target!==options.target)dialog.translate(next.target);
      if (dialog)dialog.subtitles(next);
      options=next;t=labels[options.ui];
      const fa=options.ui==='fa';
      document.documentElement.lang=options.ui;
      document.documentElement.dir=fa?'rtl':'ltr';
      document.title=t.title+' · Vazhe';
      document.querySelectorAll('[data-label]').forEach(el=>el.textContent=t[el.dataset.label]);
      const language=$('locale').querySelector('span');
      language.lang=fa?'en':'fa';language.textContent=fa?'English':'فارسی';
      $('search').placeholder=t.search;
      $('search').setAttribute('aria-label',t.search);
      $('target').setAttribute('aria-label',t.translate);
      $('order').setAttribute('aria-label',t.sort);
      $('cards').setAttribute('aria-label',t.title);
      V.languageMenu($('target'),options);
      items=words.map(r=>({...r,meaning:V.lookup(V.tokens(r.word),0,options)?.meaning||''}));
      if(!items.length)$('search').value='';
      render();
      if(!local)status(t.install);
    }catch {status();}
  }
  $('search').addEventListener('input',render);
  // A portable copy is opt-in and contains just the selected words and dates.
  // Import merges new entries only, with no external requests or permissions.
  $('download').addEventListener('click',()=>{
    const words=items.map(({word,time})=>({word,time}));
    const data=JSON.stringify({format:'vazhe-words',version:1,words},null,2);
    const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
    const link=document.createElement('a');
    link.download='Vazhe-Hard-Words.json';link.href=url;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  $('upload').addEventListener('click',()=>$('file').click());
  $('file').addEventListener('change',async()=>{
    const file=$('file').files[0];
    $('file').value='';
    if(!file || !local)return;
    $('warning').hidden=true;$('transferStatus').textContent='';
    try {
      if(file.size>4*1024*1024)throw new Error('Too large');
      const parsed=JSON.parse(await file.text());
      if(parsed.format!=='vazhe-words'||parsed.version!==1||!Array.isArray(parsed.words)||parsed.words.length>20000)throw new Error('Bad format');
      const batch={};
      for(const row of parsed.words){
        if(!V.study.valid(row?.word)||!Number.isSafeInteger(row.time)||row.time<0)throw new Error('Bad entry');
        batch[V.study.key(row.word)]={word:row.word,time:row.time};
      }
      const existing=await local.get(Object.keys(batch));
      for(const k of Object.keys(existing))delete batch[k];
      const n=Object.keys(batch).length;
      if(n)await local.set(batch);
      $('transferStatus').textContent=t.imported+' · '+n.toLocaleString(options.ui);
    }catch {status(t.badFile);}
  });
  $('order').addEventListener('change',render);
  $('target').addEventListener('change',()=>local?.set({target:$('target').value}).catch(()=>status()));
  $('locale').addEventListener('click',()=>local?.set({ui:options.ui==='en'?'fa':'en'}).catch(()=>status()));
  $('surprise').addEventListener('click',()=>{
    const pool=visible.length>1?visible.filter(x=>x.word!==lastOpen):visible;
    open(pool[Math.floor(Math.random()*pool.length)]);
  });
  $('undo').addEventListener('click',async()=>{
    const prior=last;
    clearTimeout(timer);last=null;$('toast').hidden=true;
    if(prior && !await V.study.has(prior.word))await V.study.save(prior.word,true,prior.time).catch(()=>status());
  });
  if(local)V.api.storage.onChanged.addListener((changes,area)=>{
    if(area==='local' && Object.keys(changes).some(k=>k.startsWith('hard:')||Object.hasOwn(V.options,k)))refresh();
  });
  refresh();
})();
