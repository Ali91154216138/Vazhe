/* The complete query runs on the device. Only a play gesture sets a network URL on a video. */
(() => {
  'use strict';
  const V=globalThis.Vazhe,lib=globalThis.VazheLibrary;
  const $=id=>document.getElementById(id);
  const labels={
    en:{
      ready:'Play this line',playing:'Pause',loading:'Loading clip…',paused:'Continue',ended:'Replay',error:'Try again',
      hard:'Mark as hard',save:'Save to Hard Words',saved:'Saved',remove:'Remove from Hard Words',saveError:'Save failed · Retry',
      shuffle:'Shuffle',reshuffle:'Shuffle examples',loadMore:'Show more lines',
      network:'Clip unavailable. Retry or choose another line.',timeout:'This clip is slow to load. Try another line.',
      blocked:'Click again to allow playback.',timing:'The video has changed. Choose another line.',
      examples:'Examples',all:'All videos',dialogue:'Dialogue',park:'Nature',space:'Space',lecture:'Lectures',
      tracks:{dialogue:'VOA Learning English',park:'National Park Service',space:'NASA',lecture:'MIT OpenCourseWare'},
      related:'Other forms',close:'Close examples',resume:'Close and resume',back:'Back to previous word',
      more:'More examples on YouGlish',none:'No exact clip here yet',empty:'Try this word on YouGlish or choose another word in the caption.',
      unavailable:'The clip library did not load. Reload the extension and the YouTube tab.',
      external:'Look up on YouGlish',volume:'Mute',muted:'Unmute',speed:'Playback speed',filter:'Filter by type',
      prev:'Play previous line',next:'Play next line',source:'Open the original video page',license:'Video sources and licenses',cancel:'Cancel loading'
    },
    fa:{
      ready:'پخش این جمله',playing:'مکث',loading:'در حال بارگذاری…',paused:'ادامه',ended:'پخش دوباره',error:'تلاش دوباره',
      hard:'واژهٔ سخت',save:'افزودن به واژه‌های سخت',saved:'ذخیره شد',remove:'حذف از واژه‌های سخت',saveError:'تلاش دوباره',
      shuffle:'تصادفی',reshuffle:'ترتیب تصادفی مثال‌ها',loadMore:'مثال‌های بیشتر',
      network:'ویدیو در دسترس نیست. دوباره امتحان کنید یا مثال دیگری را انتخاب کنید.',timeout:'بارگذاری طول کشید. مثال دیگری را امتحان کنید.',
      blocked:'برای پخش دوباره کلیک کنید.',timing:'این ویدیو تغییر کرده است. مثال دیگری را انتخاب کنید.',
      examples:'مثال‌ها',all:'همهٔ ویدیوها',dialogue:'گفت‌وگو',park:'طبیعت',space:'فضا',lecture:'کلاس درس',
      tracks:{dialogue:'آموزش انگلیسی صدای آمریکا',park:'پارک‌های ملی آمریکا',space:'ناسا',lecture:'آموزش آزاد MIT'},
      related:'شکل‌های دیگر واژه',close:'بستن مثال‌ها',resume:'بستن و ادامهٔ پخش',back:'بازگشت به واژهٔ قبلی',
      more:'مثال‌های بیشتر در YouGlish',none:'هنوز برای این واژه مثالی نداریم',empty:'این واژه را در YouGlish جست‌وجو کنید یا واژهٔ دیگری از زیرنویس را انتخاب کنید.',
      unavailable:'فهرست مثال‌ها بارگذاری نشد. افزونه و صفحهٔ یوتیوب را دوباره بارگذاری کنید.',
      external:'جست‌وجو در YouGlish',volume:'قطع صدا',muted:'وصل صدا',speed:'سرعت پخش',filter:'انتخاب نوع ویدیو',
      prev:'پخش مثال قبلی',next:'پخش مثال بعدی',source:'مشاهدهٔ ویدیوی اصلی',license:'منابع و مجوزهای ویدیوها',cancel:'لغو بارگذاری'
    }
  };
  const label=(el,s)=>{el.title=s;el.setAttribute('aria-label',s);};
  const symbol=(el,name)=>el.querySelector('use').setAttribute('href','#'+name);
  const svgNS='http://www.w3.org/2000/svg';
  function append(parent,tag,cls='',text='') {
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    parent.append(el);
    return el;
  }
  function icon(name) {
    const svg=document.createElementNS(svgNS,'svg'),use=document.createElementNS(svgNS,'use');
    svg.setAttribute('width','18');svg.setAttribute('height','18');svg.setAttribute('aria-hidden','true');
    svg.append(use);symbol(svg,name);
    return svg;
  }
  const own=(obj,key)=>Object.hasOwn(obj,key)?obj[key]:undefined;
  const clock=n=>'0:'+n.toFixed(1).padStart(4,'0');
  const history=[];
  let port,config,t,fa,number,current,results=[],visible=[],position=-1,tip,revision=0;
  let buttons=[];
  let review=null;
  let collection=false,request=0,firstKey='',recent=[],localMixes=new Map();
  const clip=new V.Clip($('media'),showState,(at,total)=>{
    $('progress').style.width=Math.min(100,at/total*100)+'%';
    const elapsed=clock(at),length=clock(total);
    if($('elapsed').textContent!==elapsed)$('elapsed').textContent=elapsed;
    if($('length').textContent!==length)$('length').textContent=length;
  });
  function showState(state) {
    $('player').dataset.state=state;
    $('action').textContent=t[state];
    const isLoading=state==='loading',isError=state==='error';
    const action=isLoading?t.cancel:t[state];
    label($('screen'),action);label($('toggle'),action);
    $('spinner').hidden=!isLoading;
    $('big').toggleAttribute('hidden',isLoading);
    $('error').hidden=!isError;
    $('error').textContent=isError?t[clip.error]:'';
    const name=state==='playing'||isLoading?'pause':state==='ended'||isError?'replay':'play';
    for(const id of ['toggle','big'])symbol($(id),name);
    const button=buttons[position];
    if(button)symbol(button,clip.active?'sound':name==='replay'?'replay':'play');
  }
  // Only parse the relevant local index page. The path is formed exclusively
  // from this fixed alphabet, never from a subtitle or an external URL.
  const pages=new Map();
  function pageFor(word) {
    const initial=/^[a-z]/.test(word)?word[0]:'other';
    const band=(lib.shards?.[initial]||[]).filter(start=>word>=start).length;
    const letter=initial+(band||'');
    if(!pages.has(letter))pages.set(letter,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='index/'+letter+'.js';
      script.onload=()=>{script.remove();resolve(lib.pages[letter]);};
      script.onerror=()=>{pages.delete(letter);script.remove();reject(new Error('Missing index page'));};
      document.head.append(script);
    }));
    return pages.get(letter);
  }
  async function matches(data) {
    const key=V.normalize(data.word);
    if(!lib || key.length>64)return [];
    const found=[],seen=new Set();
    async function include(word,extra) {
      const entries=extra||own(await pageFor(word),word)||[];
      for(const [index,begin,finish,text] of entries) {
        const id=index+'-'+begin;
        if(seen.has(id))continue;
        const [kind,title,source,page,url]=lib.videos[index]||globalThis.VazheReviewClips.videos[index-lib.videos.length];
        const tokens=V.tokens(text);
        if(!tokens.some(token=>token.key===word))continue;
        seen.add(id);
        found.push({word,related:word!==key,tokens,kind,title,source,page,url,id:index,start:begin/1000,end:finish/1000,text});
      }
    }
    await include(key);
    if(review){
      // These excerpts were checked separately for the NGSL deck. A spoken
      // word such as "laughter" must never match a non-speech caption tag.
      const additions=own(globalThis.VazheReviewClips.lines,key)||[];
      for(const [spelling,...entry] of additions)await include(spelling,[entry]);
    }
    if(found.length<8) {
      // Don't guess by substring or trim arbitrary suffixes. Use the dictionary's
      // known inflections or the lemma already verified by the caption reader.
      const base=data.lemma || own(V.forms,key);
      const related=new Set();
      if(base && base!==key) related.add(base);
      for(const form of Object.keys(V.forms)) {
        if(V.forms[form]===(base||key) && form!==key) related.add(form);
      }
      for(const form of related){
        if(found.length>=32)break;
        await include(form);
      }
    }
    return found;
  }
  function fillLine(parent,item,interactive) {
    parent.replaceChildren();
    let cursor=0;
    item.tokens.forEach((token,index)=>{
      parent.append(item.text.slice(cursor,token.start));
      const hit=token.key===item.word;
      if (hit)append(parent,'mark','',token.word);
      else if(!interactive)parent.append(token.word);
      else {
        const el=append(parent,'button','term',token.word);
        const data=V.lookup(item.tokens,index,config);
        data.context={tokens:item.tokens,index,example:{line:item.text,url:item.url,at:item.start}};
        el.setAttribute('aria-label',token.word+(data.meaning?' · '+data.meaning:''));
        const hint=()=>{
          tip??=new V.Bubble();
          const word=el.getBoundingClientRect();
          tip.show(data,{word,block:word},config);
        };
        el.addEventListener('pointerenter',hint);
        el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))hint();});
        for(const event of ['blur','pointerleave'])el.addEventListener(event,()=>tip?.hide());
        el.addEventListener('click',()=>{
          if(history.length>=25)history.shift();
          history.push({data:current,index:position,filter:$('kind').value,results});
          render(data);
        });
      }
      cursor=token.end;
    });
    parent.append(item.text.slice(cursor));
  }
  function back() {
    const last=history.pop();
    if(last)render(last.data,last.index,last.filter,last.results);
  }
  function saved(on,error=false){
    const button=$('hard');
    button.disabled=false;
    if (!error) button.setAttribute('aria-pressed',String(on));
    button.querySelector('span').textContent=error?t.saveError:on?t.saved:t.hard;
    label(button,error?t.saveError:on?t.remove:t.save);
  }
  function lineTranslation() {
    const item=visible[position],el=$('lineFa');
    request++;
    el.hidden=true;
    el.textContent='';
    if (!config.subtitles || !collection || !item)return;
    el.style.setProperty('--subtitle-size',config.subtitleSize+'px');
    port.postMessage({type:'line',text:item.text,request});
  }
  function remember(items) {
    const key=V.normalize(current.word);
    const ids=items.map(i=>i.id);
    localMixes.set(key,[...new Set([...ids,...(localMixes.get(key)||[])])].slice(0,24));
    port.postMessage({type:'seen',key,ids});
  }
  function rotate(found,key,avoid) {
    const last=localMixes.get(key)||(firstKey===key?recent:[]);
    return V.rotate(found,last,avoid);
  }
  function choose(index,play=true,scroll=false) {
    if(!visible[index])return;
    if(index===position) {
      if(play)clip.play(true);
      return;
    }
    tip?.hide();
    const old=buttons[position];
    if(old) {
      old.classList.remove('current');
      old.removeAttribute('aria-current');
      symbol(old,'play');
    }
    if(!buttons[index])appendRows(index);
    position=index;
    const item=visible[index],btn=buttons[index];
    btn.classList.add('current');
    btn.setAttribute('aria-current','true');
    if(scroll)btn.scrollIntoView({block:'nearest'});
    $('prev').disabled=index===0;
    $('nextClip').disabled=index===visible.length-1;
    $('nav').hidden=visible.length===1;
    fillLine($('line'),item,true);
    lineTranslation();
    $('captions').scrollTop=0;
    if(play)remember([item]);
    $('line').classList.toggle('long',item.text.length>85);
    $('line').scrollTop=0;
    $('source').href=item.page;
    const credit=item.source+' · '+item.title;
    $('source').title=t.source+' · '+credit;
    $('source').setAttribute('aria-label',t.source+' · '+credit);
    $('title').textContent=t.tracks[item.kind]+' · '+item.title;
    clip.select(item);
    if(review){
      $('media').style.removeProperty('--still');
      globalThis.VazhePoster(item.id).then(poster=>{
        if(poster && item===visible[position])$('media').style.setProperty('--still','url("'+poster+'")');
      });
    }
    if(play)clip.play();
  }
  function list(index=0) {
    const filter=$('kind').value;
    visible=results.filter(r=>filter==='all'||r.kind===filter);
    const rows=$('rows');
    rows.replaceChildren();
    rows.scrollTop=0;
    buttons=[];
    position=-1;
    $('count').textContent=number.format(visible.length);
    const total=number.format(visible.length),videos=number.format(new Set(visible.map(i=>i.id)).size);
    label($('count'),fa?total+' مثال از '+videos+' ویدیو':total+' '+(total==='1'?'line':'lines')+' from '+videos+' '+(videos==='1'?'video':'videos'));
    $('shuffle').hidden=visible.length<2;
    appendRows(index);
    choose(index,false,index>0);
    remember(visible.slice(0,Math.min(5,Math.max(1,Math.floor(visible.length/3)))));
  }
  function appendRows(required=0) {
    const rows=$('rows');
    rows.querySelector('.load-more')?.remove();
    const end=Math.min(visible.length,Math.max(buttons.length+32,required+1));
    for(let i=buttons.length;i<end;i++) {
      const item=visible[i];
      if(item.related && !visible[i-1]?.related) {
        append(rows,'p','related',t.related);
      }
      const row=append(rows,'div');
      row.setAttribute('role','listitem');
      const btn=append(row,'button','row');
      buttons.push(btn);
      const indicator=append(btn,'span','indicator');
      if(review)globalThis.VazhePoster(item.id).then(poster=>{
        if(!poster || !btn.isConnected)return;
        const image=append(indicator,'img');
        image.alt='';image.loading='lazy';image.decoding='async';
        image.addEventListener('error',()=>{image.remove();btn.classList.remove('pictured');});
        image.src=poster;
        btn.classList.add('pictured');
      });
      indicator.append(icon('play'));
      const body=append(btn,'span');
      const line=append(body,'span','excerpt');
      line.lang='en';line.dir='ltr';
      fillLine(line,item,false);
      const meta=append(body,'span','meta');
      append(meta,'span','',t.tracks[item.kind]);
      append(meta,'b','',number.format(item.end-item.start)+(fa?' ثانیه':' s'));
      btn.title=item.title;
      btn.addEventListener('click',()=>choose(i,true));
    }
    if(buttons.length<visible.length){
      const more=append(rows,'button','load-more',t.loadMore);
      more.addEventListener('click',()=>{
        const next=buttons.length;
        appendRows();
        buttons[next]?.focus({preventScroll:true});
        buttons[next]?.scrollIntoView({block:'nearest'});
      });
    }
  }
  function putMeaning(data) {
    const node=$('meaning');
    V.outputLanguage(node,config.target);
    node.hidden=!data.meaning;
    node.textContent=node.title=data.meaning||'';
  }
  let newest,rootWord;
  function translate(data) {
    // When the user changes languages, retain the original sentence sense
    // and any words visited inside the player. Leave playback untouched.
    if (!data.context) return rootWord||data;
    const {tokens,index}=data.context;
    const next=V.lookup(tokens,index,config);
    return {...next,context:data.context};
  }
  async function changeLanguage(message) {
    if (!V.validTarget(message.target)) return;
    newest=message;
    if (!await V.loadTarget(message.target) || newest!==message) return;
    config.target=message.target;
    rootWord=message.data;
    tip?.hide();
    if (current) {
      current=translate(current);
      putMeaning(current);
      if (visible[position]) fillLine($('line'),visible[position],true);
    }
  }
  async function render(data,index=0,filter='all',prior=null) {
    tip?.hide();
    clip.release();
    const generation=++revision;
    let found=null;
    try { found=prior||rotate(await matches(data),V.normalize(data.word)); }catch { /* Show recovery instructions below. */ }
    if(generation!==revision)return;
    if (data.target!==config.target) data=translate(data);
    current=data;
    results=found||[];
    $('back').hidden=!history.length;
    document.querySelector('.logo').hidden=!!history.length;
    $('word').textContent=data.word;
    $('word').title=data.word;
    const showScene=review?.personal && !history.length;
    $('heardBox').hidden=!showScene;
    if(showScene){
      if(results.length)$('browse').prepend($('heardBox'));
      else $('heardEmpty').append($('heardBox'));
      $('heard').disabled=!review.available;
      $('heard').querySelector('span').textContent=(fa?'کجا شنیدم؟':'Where I heard it')+(review.time?' · '+review.time:'');
      $('heardLine').textContent=review.line || (fa?'جمله‌ای ذخیره نشده است.':'No saved subtitle for this card.');
    }
    $('hard').hidden=!collection || data.word.length>96;
    saved(false);
    if (!$('hard').hidden) {
      $('hard').disabled=true;
      port.postMessage({type:'study',word:data.word,context:data.context?{index:data.context.index,example:data.context.example}:null});
    }
    $('pron').hidden=!data.ipa;
    $('pron').textContent=data.ipa?'/'+data.ipa+'/':'';
    putMeaning(data);
    $('empty').hidden=!!results.length;
    $('columns').hidden=!results.length;
    $('emptyTitle').textContent=t.none;
    $('emptyInfo').textContent=lib&&found?t.empty:t.unavailable;
    for (const el of document.querySelectorAll('.external')) {
      el.href='https://youglish.com/pronounce/'+encodeURIComponent(V.normalize(data.word).slice(0,80))+'/english';
      el.querySelector('span').textContent=results.length?t.more:t.external;
    }
    if(results.length) {
      const types=[...new Set(results.map(r=>r.kind))];
      $('filter').hidden=types.length<2;
      $('kind').replaceChildren();
      for (const k of ['all',...types]) $('kind').add(new Option(t[k],k));
      $('kind').value=filter;
      list(index);
    }else{visible=[];position=-1;buttons=[];}
    $('panel').hidden=false;
  }
  function close() {
    tip?.hide();
    clip.release();
    port?.postMessage('close');
  }
  function setMute() {
    clip.mute(!clip.muted);
    label($('volume'),clip.muted?t.muted:t.volume);
    symbol($('volume'),clip.muted?'muted':'ear');
  }
  $('exit').addEventListener('click',close);
  $('heard').addEventListener('click',e=>{
    if(e.isTrusted && review?.available && !history.length){clip.stop();port.postMessage('revisit');}
  });
  $('back').addEventListener('click',back);
  $('hard').addEventListener('click',e=>{
    if (!e.isTrusted || !current || !collection) return;
    const button=$('hard');
    button.disabled=true;
    port.postMessage({type:'study',word:current.word,set:button.getAttribute('aria-pressed')!=='true'});
  });
  $('shuffle').addEventListener('click',()=>{
    const filter=$('kind').value;
    const prior=visible[position];
    const subset=rotate(visible,V.normalize(current.word),prior);
    let i=0;
    results=results.map(r=>filter==='all'||filter===r.kind?subset[i++]:r);
    list();
  });
  $('rows').addEventListener('scroll',()=>{
    const host=$('rows');
    if(buttons.length<visible.length && host.scrollTop+host.clientHeight>host.scrollHeight-70)appendRows();
  },{passive:true});
  $('kind').addEventListener('change',()=>list());
  $('toggle').addEventListener('click',()=>clip.toggle());
  $('screen').addEventListener('click',()=>clip.toggle());
  $('prev').addEventListener('click',()=>choose(position-1,true,true));
  $('nextClip').addEventListener('click',()=>choose(position+1,true,true));
  $('volume').addEventListener('click',setMute);
  $('speed').addEventListener('click',()=>{
    const speeds=[1,.75,.5,1.25];
    clip.speed(speeds[(speeds.indexOf(clip.rate)+1)%speeds.length]);
    $('speed').textContent=clip.rate+'×';
    label($('speed'),t.speed+' · '+clip.rate+'×');
  });
  $('line').addEventListener('scroll',()=>tip?.hide());
  window.addEventListener('resize',()=>tip?.hide());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clip.stop();});
  window.addEventListener('pagehide',()=>clip.release());
  document.addEventListener('click',e=>{
    if (e.target===document.body)close();
    if (e.target.closest('a'))clip.stop();
  });
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select'))return;
    if(e.key==='Escape') {e.preventDefault();close();return;}
    if(e.key==='Backspace'&&history.length) {e.preventDefault();back();return;}
    if(!visible.length)return;
    if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const advance=e.key==='ArrowRight'||e.key==='ArrowDown';
      const old=position;
      choose(position+(advance?1:-1),true,true);
      if(position!==old && e.target.closest('.row'))buttons[position].focus({preventScroll:true});
    } else if(e.key===' ' && (!e.target.matches('a,button') || e.target.matches('.row.current'))){
      e.preventDefault();if(!e.repeat)clip.toggle();
    }
  });
  window.addEventListener('message',event=>{
    if (port || event.data?.type!=='vazhe-examples' || !event.ports?.length || window.parent===window || event.source!==window.parent) return;
    const fileGuide=location.protocol==='file:' && event.origin==='null';
    if (!fileGuide && event.origin!==location.origin && !/^https?:\/\/[^/]+$/.test(event.origin))return;
    const {data,config:raw,resume}=event.data;
    if(event.origin===location.origin && event.data.review){
      review=event.data.review;
      $('panel').classList.add('review');
      $('speed').hidden=true;
    }
    if(typeof data?.word!=='string' || !data.word.length || data.word.length>256)return;
    // This view receives no storage access through the page. Only an extension
    // content script owns the other end of a port capable of making a real save.
    collection=event.data.installed===true;
    firstKey=V.normalize(data.word);
    recent=Array.isArray(event.data.recent)?event.data.recent.slice(0,24):[];
    port=event.ports[0];
    port.onmessage=e=>{
      if(e.data==='stop')clip.stop();
      else if (e.data?.type==='translate')changeLanguage(e.data);
      else if(e.data?.type==='saved' && e.data.word===current?.word)saved(e.data.on,e.data.error);
      else if(e.data?.type==='subtitles') {
        const was=config.subtitles;
        config=V.settings({...config,subtitles:e.data.on,subtitleSize:e.data.size});
        $('lineFa').style.setProperty('--subtitle-size',config.subtitleSize+'px');
        if(was!==config.subtitles)lineTranslation();
      }else if(e.data?.type==='line' && e.data.request===request && config.subtitles && e.data.text) {
        $('lineFa').textContent=e.data.text;
        $('lineFa').hidden=false;
      }
    };
    config=V.settings(raw);
    t=labels[config.ui];fa=config.ui==='fa';
    number=new Intl.NumberFormat(fa?'fa-IR':'en-US',{maximumFractionDigits:1});
    document.documentElement.lang=config.ui;
    document.documentElement.dir=fa?'rtl':'ltr';
    for(const [id,value] of Object.entries({exit:resume?t.resume:t.close,back:t.back,kind:t.filter,volume:t.volume,speed:t.speed,prev:t.prev,nextClip:t.next})){
      label($(id),value+(id==='exit'?' · Esc':''));
    }
    $('listLabel').textContent=t.examples;
    $('shuffle').querySelector('span').textContent=t.shuffle;
    label($('shuffle'),t.reshuffle);
    label($('credits'),t.license);
    rootWord=data;
    V.loadTarget(config.target).then(()=>render(data)).then(()=>port.postMessage('ready'));
  });
})();
