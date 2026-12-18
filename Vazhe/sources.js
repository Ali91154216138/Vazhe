/* Popup-only tools for non-YouTube players. No external dependencies.
   Only origins, frame IDs and player status leave the page during discovery. */
(() => {
  'use strict';
  const V=globalThis.Vazhe,$=s=>document.querySelector(s);
  const labels={
    en:{
      playerTrack:'Use the player’s English track',trackHint:'Show a clickable copy of the timed text.',
      gap:'Waiting for the next line',playerWait:'PlayerJS · Waiting for text',
      tools:'Subtitle tools',back:'Back',source:'English subtitles',sourceHint:'Use English CC in the video player. If a line is visible but hovering does nothing, pick it below.',
      automatic:'Detect automatically',autoHint:'Follow the player’s current subtitles.',
      pick:'Pick a line',pickHint:'Click one English line to remember its position on this site. Esc cancels.',
      file:'Open a subtitle file',fileHint:'Use an English SRT or WebVTT file from this device.',
      fileError:'Choose a valid English .srt or .vtt file up to 2 MB.',busy:'Reading subtitles…',delay:'Delay in seconds',
      fileNote:'Use + if the text appears early. Turn off the player’s CC to avoid duplicates. Automatic removes the file.',
      note:'Vazhe keeps file contents in this video tab only. Reloading clears them.',
      detected:'Captions detected',waiting:'Waiting for English CC',noPlayer:'No video in view',selected:'Selected layout',playerjs:'PlayerJS · Captions detected',
      sync:'Timing',earlier:'Show half a second earlier',later:'Show half a second later',fileReady:'Local subtitles',cueCount:'lines',
      unavailable:'Bring the video into view. If it’s embedded, enable its player site above.',reopen:'Refresh the video page and reopen Vazhe.',reload:'Refresh the video page'
    },
    fa:{
      playerTrack:'استفاده از زیرنویس انگلیسی پخش‌کننده',trackHint:'نمایش متن زمان‌بندی‌شده با قابلیت کلیک.',
      gap:'منتظر سطر بعدی',playerWait:'PlayerJS · منتظر زیرنویس',
      tools:'ابزار زیرنویس',back:'بازگشت',source:'زیرنویس انگلیسی',sourceHint:'زیرنویس انگلیسی را در پخش‌کننده روشن کنید. اگر معنی واژه ظاهر نشد، یک سطر را انتخاب کنید.',
      automatic:'تشخیص خودکار',autoHint:'زیرنویس فعلی پخش‌کننده را دنبال می‌کند.',
      pick:'انتخاب یک سطر',pickHint:'روی یک سطر انگلیسی در ویدیو کلیک کنید. جای سطر برای این سایت ذخیره می‌شود. خروج با Esc',
      file:'باز کردن فایل زیرنویس',fileHint:'یک فایل انگلیسی SRT یا WebVTT از دستگاهتان انتخاب کنید.',
      fileError:'یک فایل معتبر انگلیسی با پسوند srt یا vtt تا ۲ مگابایت انتخاب کنید.',busy:'در حال خواندن زیرنویس…',delay:'تأخیر به ثانیه',
      fileNote:'اگر متن زود ظاهر می‌شود، + را بزنید. زیرنویس خود ویدیو را خاموش کنید. با تشخیص خودکار فایل برداشته می‌شود.',
      note:'متن فایل فقط در این زبانه می‌ماند و با بارگذاری مجدد پاک می‌شود.',
      detected:'زیرنویس پیدا شد',waiting:'منتظر زیرنویس انگلیسی',noPlayer:'ویدیو در دید نیست',selected:'جای سطر انتخاب شد',playerjs:'زیرنویس PlayerJS پیدا شد',
      sync:'تنظیم زمان',earlier:'نیم ثانیه زودتر',later:'نیم ثانیه دیرتر',fileReady:'فایل زیرنویس',cueCount:'سطر',
      unavailable:'ویدیو را در دید قرار دهید. اگر پخش‌کننده جداست، سایت آن را در منوی بالا فعال کنید.',reopen:'صفحهٔ ویدیو را بارگیری مجدد کرده و واژه را دوباره باز کنید.',reload:'صفحهٔ ویدیو را تازه کنید'
    }
  };
  // The extension permission is per site. Only show a nested site's hostname
  // after it appears as a visible player-sized frame on an approved page.
  async function survey(main) {
    const probe={args:[main.origin],func:origin=>{
      const info=globalThis.Vazhe?.web?.tools?.status();
      if(!info && location.protocol+'//'+location.hostname+'/*'!==origin)return null;
      const hosts=new Set();
      for(const el of document.querySelectorAll('iframe[src]')){
        if(hosts.size>=6)break;
        const r=el.getBoundingClientRect();
        if(r.width<210 || r.height<100 || r.bottom<1 || r.top>=innerHeight || r.right<1 || r.left>=innerWidth)continue;
        if(el.id.startsWith('pjsfrrs') || el.closest('[hidden],[aria-hidden=true]') || getComputedStyle(el).pointerEvents==='none' ||
           el.checkVisibility && !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
        const name=[el.id,el.className,el.title,el.name].join(' ');
        if(/(?:^|[-_ ])(?:banner|ads?|advert|adslot|promo|tracking|recaptcha|sponsor)(?:$|[-_ ])/i.test(name))continue;
        try{
          const u=new URL(el.src);
          if(!/^https?:$/.test(u.protocol) || /(^|\.)youtube(?:-nocookie)?\.com$/i.test(u.hostname))continue;
          const video=el.hasAttribute('allowfullscreen') || /autoplay|encrypted-media|picture-in-picture|fullscreen/i.test(el.allow) ||
            /embed|play(?:er)?|video|movie|stream|watch/i.test([name,u.pathname,u.hostname].join(' ')) ||
            (r.width>=420 && r.height>=225 && r.width/r.height>=1.24 && r.width/r.height<=2.38);
          const site=u.protocol+'//'+u.hostname+'/*';
          if(video && site!==origin && site!==info?.origin)hosts.add(site);
        }catch{}
      }
      return {info,hosts:[...hosts]};
    }};
    const tabId=main.id;
    let results;
    try{results=await V.api.scripting.executeScript({...probe,target:{tabId,allFrames:true}});}
    catch{results=await V.api.scripting.executeScript({...probe,target:{tabId}});}
    const details=new Map(),hosts=new Set();
    for(const {result,frameId} of results){
      if(!result)continue;
      for(const host of result.hosts)hosts.add(host);
      const info=result.info;
      if(!info)continue;
      if(info.origin!==main.origin && info.video)hosts.add(info.origin);
      if(!details.has(info.origin) || details.get(info.origin).score<info.score)details.set(info.origin,{...info,frameId});
    }
    return {details,hosts:[...hosts].slice(0,8)};
  }
  // Timing and cleanup for plain SubRip and WebVTT. Never turn a file into HTML.
  const stamp=s=>{
    const a=s.replace(',','.').split(':').map(Number);
    if(a.length<2 || a.length>3 || !a.every(Number.isFinite) || a.at(-1)>=60 || (a.length===3 && a[1]>=60))return NaN;
    return a.reduce((total,n)=>total*60+n,0);
  };
  function parse(raw){
    const lines=[],entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',lrm:'',rlm:''};
    const rows=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
    const timing=/^\s*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\s*-->\s*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)(?=\s|$)/;
    for(let i=0;i<rows.length;i++){
      if(/^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(rows[i])){
        while(i+1<rows.length && rows[i+1].trim())i++;
        continue;
      }
      const m=rows[i].match(timing);
      if(!m)continue;
      const start=stamp(m[1]),end=stamp(m[2]);
      let text='';
      while(i+1<rows.length && rows[i+1].trim() && !timing.test(rows[i+1])){
        i++;
        if(/^\d+$/.test(rows[i]) && timing.test(rows[i+1]||''))break;
        if(text.length<4096)text+=(text?'\n':'')+rows[i].trim().slice(0,4096);
      }
      if(!(end>start && end-start<=600))continue;
      text=text.replace(/<br\s*\/?>|\\[nN]/gi,'\n').replace(/<[^>\n]{1,260}>|\{\\[^}\n]{1,260}\}/g,'')
        .replace(/&(amp|lt|gt|quot|apos|nbsp|lrm|rlm|#\d{1,7}|#x[0-9a-f]{1,6});/gi,(_,code)=>{
          if(code[0]!=='#')return entities[code.toLowerCase()]||'';
          const n=code[1].toLowerCase()==='x'?parseInt(code.slice(2),16):Number(code.slice(1));
          return n>=32 && n<=0x10ffff?String.fromCodePoint(n):'';
        }).replace(/[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim();
      if(/[a-z]/i.test(text) && text.length<=700)lines.push([start,end,text]);
      if(lines.length>18000)return [];
    }
    return lines.sort((a,b)=>a[0]-b[0]);
  }
  V.sources={labels,survey,parse};
})();
