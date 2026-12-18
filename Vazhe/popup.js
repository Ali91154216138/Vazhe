(() => {
  'use strict';
  const V=globalThis.Vazhe;
  const find=s=>document.querySelector(s);
  const words=[...document.querySelectorAll('#example button')];
  const tokens=V.tokens(find('#example').textContent);
  const sizes=[18,21,25,29];
  const dict={
    en:{translate:'Translate to',on:'On',off:'Off',power:'Translate YouTube captions',try:'Hover over a word to try it',demo:'Hover to translate · Click for clips',examples:'Click for video examples',pause:'Pause on hover',phrases:'Phrase meanings',ipa:'Pronunciation (IPA)',size:'Translation size',help:'How to use',larger:'Larger',smaller:'Smaller',error:'Couldn’t save preferences. Reopen the extension.'},
    fa:{translate:'ترجمه به',on:'روشن',off:'خاموش',power:'ترجمهٔ زیرنویس یوتیوب',try:'برای امتحان، نشانگر را روی یک واژه ببرید',demo:'برای دیدن مثال، روی یک واژه کلیک کنید',examples:'نمایش مثال ویدیویی با کلیک',pause:'توقف ویدیو روی واژه',phrases:'معنی عبارت‌ها',ipa:'آوانویسی تلفظ (IPA)',size:'اندازهٔ ترجمه',help:'راهنمای استفاده',larger:'بزرگ‌تر',smaller:'کوچک‌تر',error:'تنظیمات ذخیره نشد. افزونه را دوباره باز کنید.'}
  };
  Object.assign(dict.en,{
    power:'Translate English captions',words:'Words',lines:'Subtitles',leitner:'Leitner',review:'Hard Words',size:'Word translation size',
    examples:'Click to watch or save',subtitleSwitch:'Full Farsi subtitles',lineSize:'Farsi text size',
    position:'Position',reset:'Reset position',move:'Drag the Farsi line on the video to move it. Double-click the line to put it back.',
    offline:'Translated on this device. Turn on English captions in the video player.',
    enableSite:'Enable here',disableSite:'Disable here',siteOff:'Include videos on this site',siteOn:'Enabled on this site',
    scope:'Choose this site or an embedded player',playerOff:'Allow this embedded player',playerOn:'Player site enabled',page:'Page',player:'Player',
    siteNo:'Site access was not granted.',siteReload:'Reload the page to start. Some players hide their captions.',
    pending:'One moment…',siteError:'This page does not allow access. Try a regular video page.'
  });
  Object.assign(dict.fa,{
    power:'ترجمهٔ زیرنویس انگلیسی',words:'واژه‌ها',lines:'زیرنویس',leitner:'لایتنر',review:'واژه‌های سخت',size:'اندازهٔ معنی واژه',
    examples:'کلیک برای مثال و ذخیره',subtitleSwitch:'زیرنویس کامل فارسی',lineSize:'اندازهٔ متن فارسی',
    position:'جای زیرنویس',reset:'جای اولیه',move:'برای جابه‌جایی، زیرنویس فارسی را روی ویدیو بکشید. با دوبار کلیک به جای اول برمی‌گردد.',
    offline:'ترجمه روی دستگاه شما انجام می‌شود. زیرنویس انگلیسی ویدیو را روشن کنید.',
    enableSite:'فعال‌سازی',disableSite:'غیرفعال‌سازی',siteOff:'برای ویدیوهای این سایت',siteOn:'در این سایت فعال است',
    scope:'انتخاب سایت یا پخش‌کنندهٔ داخل آن',playerOff:'اجازهٔ دسترسی به پخش‌کننده',playerOn:'پخش‌کننده فعال است',page:'صفحه',player:'پخش‌کننده',
    siteNo:'اجازهٔ دسترسی به سایت داده نشد.',siteReload:'صفحه را دوباره بارگذاری کنید. در بعضی پخش‌کننده‌ها زیرنویس در دسترس نیست.',
    pending:'یک لحظه…',siteError:'دسترسی به این صفحه ممکن نیست. یک صفحهٔ ویدیویی دیگر را امتحان کنید.'
  });
  for(const locale of ['en','fa'])Object.assign(dict[locale],V.sources.labels[locale]);
  let config={...V.options},active=1,lineTab=false,site=null,count=0,toolTab=false;
  let choices=[];
  const tip=new V.Bubble();
  const local=V.api?.storage?.local;
  const show=(index=active)=>{
    active=index;
    if(toolTab){tip.hide();return;}
    if(lineTab){
      tip.hide();
      // Scale only the miniature preview if a large size would crop it.
      const label=find('#lineSample'),width=find('#dual').clientWidth;
      if(width && label.offsetWidth)label.style.transform='scale('+Math.min(1,(width-12)/label.offsetWidth)+')';
      return;
    }
    if (!V.ready(config.target)) {tip.hide();return;}
    const r=words[active].getBoundingClientRect();
    if (!r.width || innerHeight<100) return;
    tip.card.classList.toggle('toolbar',config.ipa||config.size>21);
    const box={word:r,block:r};
    tip.show(V.lookup(tokens,active,config),box,{...config,examples:false});
    // Long dictionary entries may wrap when IPA and a large size are both
    // selected. Fit only this example in the space above the sample word.
    const room=r.top-find('#target').getBoundingClientRect().bottom-16;
    let size=config.size;
    while(size>17 && tip.card.offsetHeight>room){
      size-=2;
      tip.card.style.setProperty('--fa',size+'px');
    }
    if(size!==config.size)tip.place(box);
  };
  function render() {
    const fa=config.ui==='fa',t=dict[config.ui];
    document.documentElement.lang=config.ui;
    document.documentElement.dir=fa?'rtl':'ltr';
    document.querySelectorAll('[data-label]').forEach(el=>el.textContent=t[el.dataset.label]);
    find('#savedCount').hidden=!count;
    find('#savedCount').textContent=count>99?'99+':count.toLocaleString(config.ui);
    toolTab=!!(toolTab && site?.on && config.enabled);
    find('#wordPane').hidden=lineTab || toolTab;
    find('#linePane').hidden=!lineTab || toolTab;
    find('.modes').hidden=toolTab;
    find('#toolPane').hidden=!toolTab;
    find('#wordTab').setAttribute('aria-pressed',String(!lineTab));
    find('#lineTab').setAttribute('aria-pressed',String(lineTab));
    find('#resetPosition').disabled=!config.subtitlePosition;
    find('#subtitleSize').value=config.subtitleSize;
    find('#currentLineSize').value=config.subtitleSize.toLocaleString(config.ui)+(fa?' پیکسل':' px');
    find('#lineSample').style.fontSize=config.subtitleSize+'px';
    if (site) {
      find('#siteRow').hidden=false;
      find('#hostname').textContent=find('#hostname').title=site.name;
      const chooser=find('#siteChoice');
      find('#hostname').hidden=choices.length>1;
      chooser.hidden=choices.length<=1;
      if(!chooser.hidden){
        chooser.setAttribute('aria-label',t.scope);
        chooser.replaceChildren(...choices.map((s,i)=>new Option((s.frame?t.player:t.page)+' · '+s.name,String(i))));
        chooser.value=String(choices.indexOf(site));
        chooser.title=site.name;
      }
      find('#siteStatus').textContent=site.frame?(site.on?t.playerOn:t.playerOff):(site.on?t.siteOn:t.siteOff);
      find('#siteButton').textContent=site.on?t.disableSite:t.enableSite;
      find('#siteButton').classList.toggle('active',site.on);
      displaySource();
    }
    find('#example').classList.toggle('clickable',config.examples && config.enabled);
    if(config.examples && config.enabled)find('[data-label="try"]').textContent=t.demo;
    document.querySelectorAll('.toggle').forEach(el=>el.checked=config[el.id]);
    find('#enabled').setAttribute('aria-label',t.power);
    find('#power-text').textContent=config.enabled?t.on:t.off;
    find('#current-size').value=config.size.toLocaleString(fa?'fa-IR':'en-US');
    find('#smaller').disabled=config.size===sizes[0];
    find('#larger').disabled=config.size===sizes.at(-1);
    for (const id of ['smaller','larger']) find('#'+id).setAttribute('aria-label',t[id]);
    const language=find('#locale span');
    language.lang=fa?'en':'fa';
    language.textContent=fa?'English':'فارسی';
    find('#locale').title=fa?'تغییر زبان منو به انگلیسی':'Show the controls in Farsi';
    V.languageMenu(find('#target'),config);
    const selected=config.target;
    const refresh=()=>{
      if(config.target!==selected)return;
      words.forEach((button,i)=>button.setAttribute('aria-label',tokens[i].word+' — '+V.lookup(tokens,i,config).meaning));
      show();
    };
    if(V.ready(selected))refresh();
    else {
      tip.hide();
      V.loadTarget(selected).then(ok=>{
        if (selected!==config.target)return;
        if(ok)refresh();
        else {
          find('#warning').hidden=false;
          find('#warning').textContent=fa?'واژه‌نامه بارگذاری نشد. افزونه را دوباره بارگذاری کنید.':'Dictionary unavailable. Reload the extension.';
        }
      });
    }
  }
  function save(changes) {
    find('#warning').hidden=true;
    config=V.settings({...config,...changes});
    render();
    if (local) local.set(changes).catch(()=>{
      find('#warning').hidden=false;
      find('#warning').textContent=dict[config.ui].error;
    });
  }
  function warning(key){
    find('#warning').textContent=dict[config.ui][key];
    find('#warning').hidden=false;
  }
  async function currentSite() {
    const api=V.api;
    if (!api?.tabs?.query || !api?.permissions || !local)return;
    try{
      const [tab]=await api.tabs.query({active:true,currentWindow:true});
      const url=new URL(tab.url);
      if(!/^https?:$/.test(url.protocol) || /(^|\.)youtube(?:-nocookie)?\.com$/i.test(url.hostname))return;
      const origin=url.protocol+'//'+url.hostname+'/*';
      const key='site:'+origin;
      const on=(await local.get(key))[key]===true && await api.permissions.contains({origins:[origin]});
      site={id:tab.id,origin,name:url.hostname,on};
      choices=[site];
      if(on)await playerSites(site);
    }catch { /* Extension and protected pages have no site control. */ }
  }
  async function playerSites(main){
    try {
      const {details,hosts}=await V.sources.survey(main);
      main.detail=details.get(main.origin);
      const players=await Promise.all(hosts.map(async origin=>{
        const key='site:'+origin;
        const on=(await local.get(key))[key]===true && await V.api.permissions.contains({origins:[origin]});
        return {id:main.id,origin,name:new URL(origin).hostname,on,frame:true,detail:details.get(origin)};
      }));
      choices=[main,...players];
      site=choices.filter(s=>s.detail?.video).sort((a,b)=>b.detail.score-a.detail.score)[0]||players.find(s=>!s.on)||main;
    }catch{ /* Protected frames can still be opened directly. */ }
  }
  function displaySource(){
    const info=site.detail,t=dict[config.ui];
    find('#siteProbe').hidden=!site.on || !config.enabled;
    const badge=find('#detection'),file=info?.mode==='file';
    badge.classList.toggle('live',!!info?.kind || !!info?.recent || file);
    badge.textContent=!info?.active?t.reload:!info.video?t.noPlayer:file?t.fileReady:
      info.kind==='playerjs'?t.playerjs:info.kind==='picked'?t.selected:info.kind?t.detected:
      info.recent?t.gap:info.playerjs?t.playerWait:t.waiting;
    const button=find('#toolButton');
    button.setAttribute('aria-expanded',String(toolTab));
    button.querySelector('span').textContent=toolTab?t.back:t.tools;
    if(!toolTab)return;
    find('#toolHelp').textContent=!info?.active?t.reopen:!info.video?t.unavailable:file?t.note:t.sourceHint;
    find('#readTrack').hidden=!info?.track || file;
    for(const [id,mode] of [['autoLine','auto'],['pickLine','picked'],['readTrack','track'],['loadLine','file']]){
      find('#'+id).setAttribute('aria-pressed',String((info?.mode||'auto')===mode));
      find('#'+id).disabled=id==='autoLine'?!info?.active:!info?.editable;
    }
    find('#fileInfo').textContent=file?t.fileReady+' · '+info.cues.toLocaleString(config.ui)+' '+t.cueCount:t.fileHint;
    find('#sourceNote').textContent=file?t.fileNote:t.note;
    find('#syncLine').hidden=!file;
    if(file && document.activeElement!==find('#delay'))find('#delay').value=info.offset;
    for(const id of ['earlier','later'])find('#'+id).setAttribute('aria-label',t[id]);
  }
  let updating=false;
  async function refreshSource(){
    const current=site;
    if(updating || !current?.on || !config.enabled || !choices[0]?.on || document.hidden)return;
    updating=true;
    try{
      const {details}=await V.sources.survey(choices[0]);
      if(current!==site)return;
      for(const s of choices)s.detail=details.get(s.origin);
      displaySource();
    }catch{}finally{updating=false;}
  }
  async function control(action,data={},target=site){
    if(!target?.on || target!==site || !target.detail?.active){warning('reopen');return false;}
    const {frameId,nonce}=target.detail;
    find('#warning').hidden=true;
    try{
      const [answer]=await V.api.scripting.executeScript({
        target:{tabId:target.id,frameIds:[frameId]},args:[nonce,action,data],
        func:async(id,action,data)=>{
          const tools=globalThis.Vazhe?.web?.tools;
          if(!tools || !await tools.run(id,action,data))return null;
          return tools.status();
        }
      });
      if(!answer?.result || target!==site)throw Error('Unavailable player');
      target.detail={...answer.result,frameId};displaySource();return true;
    }catch{warning('reopen');return false;}
  }
  find('#toolButton').addEventListener('click',()=>{
    toolTab=!toolTab;find('#warning').hidden=true;render();refreshSource();
  });
  find('#autoLine').addEventListener('click',()=>control('auto'));
  find('#readTrack').addEventListener('click',()=>control('track'));
  find('#pickLine').addEventListener('click',async()=>{if(await control('pick'))window.close();});
  find('#loadLine').addEventListener('click',()=>find('#lineFile').click());
  find('#lineFile').addEventListener('change',async e=>{
    const file=e.target.files[0],target=site;
    e.target.value='';
    if(!file)return;
    try{
      if(file.size>2*1024*1024 || !/\.(?:srt|vtt)$/i.test(file.name))throw Error();
      find('#fileInfo').textContent=dict[config.ui].busy;
      const bytes=await file.arrayBuffer();
      let text=new TextDecoder().decode(bytes);
      if(text.includes('\ufffd'))text=new TextDecoder('windows-1252').decode(bytes);
      const lines=V.sources.parse(text);
      if(!lines.length)throw Error();
      await control('file',{lines},target);
    } catch{warning('fileError');}
    finally{displaySource();}
  });
  const delay=amount=>{
    const offset=Math.min(600,Math.max(-600,Math.round(((Number(find('#delay').value)||0)+amount)*10)/10));
    find('#delay').value=offset;control('offset',{offset});
  };
  find('#delay').addEventListener('change',()=>delay(0));
  find('#earlier').addEventListener('click',()=>delay(-.5));
  find('#later').addEventListener('click',()=>delay(.5));
  find('#siteChoice').addEventListener('change',e=>{site=choices[Number(e.target.value)]||choices[0];toolTab=false;find('#warning').hidden=true;render();refreshSource();});
  find('#siteButton').addEventListener('click',async()=>{
    if(!site)return;
    const button=find('#siteButton'),on=!site.on;
    button.disabled=true;find('#siteChoice').disabled=true;button.textContent=dict[config.ui].pending;
    find('#warning').hidden=true;
    try {
      if (on && !await V.api.permissions.request({origins:[site.origin]})) {warning('siteNo');return;}
      const reply=await V.api.runtime.sendMessage({type:'vazhe:site',tabId:site.id,origin:site.origin,on});
      if(!reply?.ok) {warning('siteError');return;}
      site.on=on;
      if (!site.frame && on)await playerSites(site);
      else if(!site.frame)choices=[site];
      if(on && !reply.active)warning('siteReload');
    } catch {warning('siteError');}
    finally {button.disabled=false;find('#siteChoice').disabled=false;render();if(site.on)refreshSource();}
  });
  find('#wordTab').addEventListener('click',()=>{lineTab=false;render();});
  find('#lineTab').addEventListener('click',()=>{lineTab=true;render();});
  find('#subtitleSize').addEventListener('input',e=>save({subtitleSize:Number(e.target.value)}));
  find('#resetPosition').addEventListener('click',()=>save({subtitlePosition:null}));
  words.forEach((button,i)=>{
    for (const event of ['pointerenter','click','focus']) button.addEventListener(event,()=>show(i));
    button.addEventListener('click',()=>{
      if(config.enabled && config.examples) window.open('guide.html#clips-'+tokens[i].key,'_blank','noopener');
    });

  });
  for(const control of document.querySelectorAll('.toggle')) control.addEventListener('change',()=>save({[control.id]:control.checked}));
  find('#target').addEventListener('change',e=>save({target:e.target.value}));
  find('#locale').addEventListener('click',()=>save({ui:config.ui==='en'?'fa':'en'}));
  find('#smaller').addEventListener('click',()=>save({size:sizes[sizes.indexOf(config.size)-1]}));
  find('#larger').addEventListener('click',()=>save({size:sizes[sizes.indexOf(config.size)+1]}));
  window.addEventListener('resize',()=>show());
  (async()=>{
    if (local) {
      const [settings,items]=await Promise.all([local.get(V.options).catch(()=>V.options),V.study.all().catch(()=>[]),currentSite()]);
      config=V.settings(settings);
      count=items.length;
      V.api.storage.onChanged.addListener((updates,area)=>{
        if(area!=='local')return;
        if (updates.subtitlePosition) {
          config=V.settings({...config,subtitlePosition:updates.subtitlePosition.newValue});render();
        }
        if (Object.keys(updates).some(k=>k.startsWith('hard:')))V.study.all().then(words=>{count=words.length;render();});
      });
    }
    render();
    if(site)setInterval(refreshSource,1450);
    await document.fonts.ready;
    show();
  })();
})();
