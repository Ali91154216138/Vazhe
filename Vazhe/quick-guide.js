(() => {
 'use strict';
 const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
 const doc=document.documentElement, add=(el,event,fn)=>el.addEventListener(event,fn);
 const rtl=()=>doc.lang==='fa', tr=(en,fa)=>rtl()?fa:en, num=n=>n.toLocaleString(tr('en','fa'));
 const langNames={fa:'فارسی',es:'اسپانیایی',it:'ایتالیایی',zh:'چینی ساده',ru:'روسی',ja:'ژاپنی'};
 const captions={
  fa:['حرف تعریف','آسمان','است','زیبا'],es:['el','cielo','es','hermoso'],
  it:['il','cielo','è','bello'],zh:['定冠词','天空','是','美丽的'],
  ru:['артикль','небо','есть','красивое'],ja:['定冠詞','空','です','美しい']
 };
 const sample=all('.caption button'), tip=$('.bubble'), pointer=$('.arrowPointer');
 let word=1;
 function align(){
   const host=$('.caption').getBoundingClientRect(), item=sample[word].getBoundingClientRect();
   if(!host.width||!item.width)return;
   const x=item.left-host.left+item.width/2, margin=tip.offsetWidth/2+8;
   const anchor=Math.max(margin-host.left+$('.trybox .screen').getBoundingClientRect().left,Math.min(x,$('.trybox .screen').getBoundingClientRect().right-host.left-margin));
   tip.style.left=anchor+'px';
   tip.style.setProperty('--pointer',(tip.offsetWidth/2+x-anchor)+'px');
   pointer.style.left=(x+item.width*.08)+'px';
 }
 function demo(i){
   word=i;
   const t=$('#target').value;
   sample.forEach((el,j)=>{el.classList.toggle('selected',i===j);el.setAttribute('aria-pressed',String(i===j))});
   $('.bubble b').textContent=sample[i].textContent.replace('.','');
   const value=$('.bubble span');value.lang=t;value.dir=t==='fa'?'rtl':'ltr';value.textContent=captions[t][i];
   align();
 }
 sample.forEach((btn,i)=>{
   for (const e of ['pointerenter','focus','click'])add(btn,e,()=>demo(i));
   add(btn,'keydown',e=>{
     if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();sample[(i+(e.key==='ArrowRight'?1:3))%4].focus()}
   });
 });
 add($('#target'),'change',()=>demo(word));
 const pages={
  chrome:['chrome://extensions','Chrome','https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked'],
  edge:['edge://extensions','Edge','https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading'],
  firefox:['about:debugging#/runtime/this-firefox','Firefox','https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/']
 };
 let current='chrome',clearMsg;
 function browser(key){
   current=key;const [address,name,url]=pages[key];
   $('.setup').dataset.choice=key;
   all('[data-browser]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.browser===key)));
   $('#address').textContent=address;$('#browserDoc').textContent=name;$('.reference').href=url;
   $('.copy-live').textContent='';
 }
 all('[data-browser]').forEach(b=>add(b,'click',()=>browser(b.dataset.browser)));
 add($('#copy'),'click',async()=>{
   const el=$('#address');let done=false;
   try{await navigator.clipboard.writeText(el.textContent);done=true}catch{
     const range=document.createRange();range.selectNodeContents(el);
     const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
     try{done=document.execCommand('copy')}catch{}
     if(done)sel.removeAllRanges();
   }
   $('.copy-live').textContent=done?tr('Address copied','نشانی کپی شد'):tr('Press Ctrl+C to copy','برای کپی Ctrl+C را بزن');
   clearTimeout(clearMsg);clearMsg=setTimeout(()=>$('.copy-live').textContent='',2400);
 });
 const stage=$('.stage'), lessons=all('.lesson'), narrow=matchMedia('screen and (max-width:850px)');
 let chosen=0;
 function showLesson(index){
   chosen=index;
   lessons.forEach((el,i)=>{el.setAttribute('aria-expanded',String(index===i));el.parentElement.classList.toggle('active',index===i)});
   stage.dataset.stage=String(index);
   if(narrow.matches)lessons[index].parentElement.append(stage);
   else if(stage.parentElement!==$('.walk'))$('.walk').append(stage);
   if(index===3)place();
 }
 lessons.forEach((el,i)=>add(el,'click',()=>{
   showLesson(i);
   if(narrow.matches)el.scrollIntoView({block:'start',behavior:'instant'});
 }));
 add(narrow,'change',()=>showLesson(chosen));
 const viewer=$('#viewer');
 all('.zoom').forEach(btn=>add(btn,'click',()=>{
   const img=btn.querySelector(rtl()?'.fa':'.en');
   const full=viewer.querySelector('img');full.src=img.src;full.alt=img.alt;viewer.showModal();
 }));
 add(viewer,'click',e=>{if(e.target===viewer||e.target.closest('button'))viewer.close()});
 add($('#star'),'click',e=>{const btn=e.currentTarget;btn.setAttribute('aria-pressed',String(btn.getAttribute('aria-pressed')!=='true'))});
 const area=$('#movearea'), line=$('#moveline'), slider=$('#resize');
 let pos=null,grip=null;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 function place(){
   const w=area.clientWidth,h=area.clientHeight;
   $('#pixels').textContent=rtl()?num(Number(slider.value))+' پیکسل':slider.value+' px';
   if(!w||!h)return;
   line.style.fontSize=slider.value+'px';
   if(line.offsetWidth>w-10)line.style.fontSize=(+slider.value*(w-25)/(line.offsetWidth-18))+'px';
   const a=line.offsetWidth/2+3,b=line.offsetHeight/2+3;
   const y0=$('.fixedline').offsetTop-b-7;
   line.style.left=clamp((pos?.x??.5)*w,a,w-a)+'px';
   line.style.top=clamp(pos?pos.y*h:y0,b,h-b)+'px';
 }
 function reset(){pos=null;place()}
 add(line,'pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   line.setPointerCapture(e.pointerId);grip=[e.clientX-line.offsetLeft,e.clientY-line.offsetTop];
 });
 add(line,'pointermove',e=>{
   if(!grip||!line.hasPointerCapture(e.pointerId))return;
   pos={x:(e.clientX-grip[0])/area.clientWidth,y:(e.clientY-grip[1])/area.clientHeight};place();
 });
 add(line,'lostpointercapture',()=>{grip=null});
 add(line,'keydown',e=>{
   if(e.key==='Home'){reset();return}
   const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
   if(!move)return;
   e.preventDefault();const step=e.shiftKey?20:5;
   pos={x:(line.offsetLeft+move[0]*step)/area.clientWidth,y:(line.offsetTop+move[1]*step)/area.clientHeight};place();
 });
 add(line,'dblclick',reset);add($('#restore'),'click',reset);add(slider,'input',place);
 const categories=all('.levels>span');
 const levels=['Hard','Intermediate','Easy','Learned'],levelsFa=['سخت','متوسط','آسان','یادگرفته‌شده'];
 let card={level:0,days:0},prev=null;
 function renderCard(){
   const {level,days}=card;
   categories.forEach((b,i)=>b.classList.toggle('current',i===level));
   $('#count').textContent=tr(days+' / 7 recall days',num(days)+' از ۷ روز یادآوری');
   $('#points').replaceChildren(...Array.from({length:7},(_,i)=>{const dot=document.createElement('i');if(i<days)dot.className='done';return dot}));
   $('#undo').disabled=!prev;
   $('#review-result').textContent=tr('Sample only · '+levels[level],'فقط برای تمرین · '+levelsFa[level]);
 }
 function rate(ok){
   prev=card;
   const days=ok?Math.min(7,card.days+1):0;
   card={days,level:ok?(days===7?3:2):Math.max(0,card.level-1)};
   renderCard();
 }
 add($('#reveal'),'click',e=>e.currentTarget.setAttribute('aria-pressed',String(e.currentTarget.getAttribute('aria-pressed')!=='true')));
 add($('#hit'),'click',()=>rate(true));add($('#miss'),'click',()=>rate(false));
 add($('#undo'),'click',()=>{if(prev){card=prev;prev=null;renderCard()}});
 const originalLabels=Array.from($('#target').options,o=>o.textContent);
 function lang(fa){
   doc.lang=fa?'fa':'en';doc.dir=fa?'rtl':'ltr';
   $('#language').setAttribute('aria-label',fa?'English':'فارسی');
   Array.from($('#target').options).forEach((o,i)=>{o.textContent=fa?langNames[o.value]:originalLabels[i]});
   $('#target').dir=fa?'rtl':'ltr';
   $('.copy-live').textContent='';renderCard();demo(word);place();
   document.fonts.ready.then(()=>{align();place()});
 }
 add($('#language'),'click',()=>lang(!rtl()));
 const navigation=all('nav a');
 function mark(){
  const active=navigation.filter(a=>$(a.hash).getBoundingClientRect().top<=window.innerHeight*.36).pop();
  navigation.forEach(a=>{if(a===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
 }
 add(window,'scroll',mark);add(window,'resize',()=>{align();place();mark()});
 new ResizeObserver(align).observe($('.caption'));
 new ResizeObserver(place).observe(area);
 let opened=[];
 add(window,'beforeprint',()=>{opened=all('details:not([open])');opened.forEach(el=>el.open=true);$('.walk').append(stage);align()});
 add(window,'afterprint',()=>{opened.forEach(el=>el.open=false);showLesson(chosen);align()});
 add($('#print'),'click',()=>window.print());
 doc.classList.remove('no-js');
 browser(/Firefox\//.test(navigator.userAgent)?'firefox':/Edg\//.test(navigator.userAgent)?'edge':'chrome');
 showLesson(0);lang(false);mark();
 if(/^(chrome|moz)-extension:$/.test(location.protocol)){
   const prefs=(globalThis.browser||globalThis.chrome)?.storage?.local;
   let manual=false;
   add($('#language'),'click',()=>{manual=true});
   prefs?.get('ui').then(c=>{if(!manual&&c.ui==='fa')lang(true)}).catch(()=>{});
 }
})();
