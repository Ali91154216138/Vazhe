/* Pure card rules, shared by the extension page and the single writer in the
   background. Days are local calendar dates. Never derive a date from UTC. */
(() => {
  'use strict';
  const levels=['hard','intermediate','easy','learned'];
  const my='lt:my:', daily='lt:en:', extra='lt:extra', undo='lt:undo';
  const start=2000, total=2809;
  const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/\p{M}+/gu,'')
    .replace(/[’‘ʼ＇\u0060]/gu,"'").replace(/[‐‑]/gu,'-').replace(/\.(?!\d)/gu,'');
  const findText=s=>normalize(s).replace(/ي/g,'ی').replace(/ك/g,'ک')
    .replace(/[۰-۹٠-٩]/gu,ch=>String(ch.charCodeAt(0)&15))
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu,'').replace(/\s+/g,' ').trim();
  const meaningKey=s=>findText(s).replace(/[\p{P}\p{Z}\s]/gu,'');
  const clean=(s,limit)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,' ')
    .replace(/\s+/gu,' ').trim().slice(0,limit):'';
  const validWord=s=>typeof s==='string' && s.length>0 && s.length<=96 && !/[\s<>"\\/:?&=\p{C}]/u.test(s);
  const validRank=n=>Number.isInteger(n) && n>=1 && n<=total;
  const rankKey=rank=>daily+rank;
  const myKey=word=>my+normalize(word);
  const dateKey=ms=>{
    const d=new Date(ms);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  function afterDays(ms,n) {
    const day=new Date(ms);
    day.setDate(day.getDate()+n);
    // Retain the wall-clock time across daylight changes. A review at 23:59
    // must not make tomorrow's Intermediate card due before a 10-minute Hard one.
    return day.getTime();
  }
  const fresh=()=>({level:0,days:[],due:0,last:0,rev:''});
  function rate(previous,ok,now) {
    const next={...previous,last:now};
    if (!ok) {
      next.days=[];
      next.level=Math.max(0,previous.level-1);
      next.due=next.level===0 ? now+10*60*1000 : afterDays(now,next.level===1?1:2);
    } else if (previous.level!==3) {
      const today=dateKey(now);
      const repeated=previous.days.includes(today);
      next.days=repeated?[...previous.days]:[...previous.days,today];
      next.level=next.days.length>=7?3:2;
      // A second success today must not postpone tomorrow's existing reminder.
      next.due=next.level===3 ? null : repeated && previous.level===2 ? previous.due :
        afterDays(now,[2,3,5,8,13,21][next.days.length-1]);
    }
    return next;
  }
  function dueFirst(a,b) {
    // Due reviews precede untouched cards, which otherwise follow frequency.
    const weight=c=>c.last?0:1;
    return weight(a)-weight(b) || (a.due||0)-(b.due||0) ||
      a.level-b.level || (a.rank||0)-(b.rank||0) || (b.created||0)-(a.created||0);
  }
  function isDue(c,now){return c.level!==3 && c.due<=now;}
  function webUrl(raw) {
    if(typeof raw!=='string' || raw.length>4096)return '';
    try {
      const u=new URL(raw);
      if(!['http:','https:'].includes(u.protocol) || u.username || u.password)return '';
      const h=u.hostname.toLowerCase();
      if (/^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/.test(h)||/^(?:www\.)?youtu\.be$/.test(h)){
        const id=h.endsWith('youtu.be')?u.pathname.split('/')[1]:u.pathname==='/watch'?
          u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([-\w]{11})(?:\/|$)/)?.[1];
        if(id && /^[-\w]{11}$/.test(id))return 'https://www.youtube.com/watch?v='+id;
      }
      for(const name of [...u.searchParams.keys()]){
        if(/^(utm_.+|fbclid|gclid|si|access_?token|auth.*|session.*|sid|sig(nature)?|x-amz-.+|token|key|api_?key|password|passcode|jwt|secret|code)$/i.test(name))u.searchParams.delete(name);
      }
      if(/^#(?:t=|.*(?:token|password|secret)=)/i.test(u.hash))u.hash='';
      return u.href.length<=2048?u.href:'';
    } catch {return '';}
  }
  function scene(data) {
    const line=clean(data?.line,1500),url=webUrl(data?.url);
    const at=Number.isFinite(data?.at) && data.at>=0 && data.at<=31536000 ? Math.floor(data.at*1000)/1000 : null;
    return line||url?{line,url,at}:null;
  }
  function destination(item) {
    const link=webUrl(item?.url);
    if(!link || !Number.isFinite(item?.at) || item.at<0)return link;
    const url=new URL(link),sec=Math.floor(item.at);
    if(url.hostname==='www.youtube.com' && url.pathname==='/watch')url.searchParams.set('t',sec+'s');
    else if (/(^|\.)vimeo\.com$/.test(url.hostname))url.hash='t='+sec+'s';
    else if(/\.(?:mp4|webm|m4v|ogv|mov|ogg|mp3|m4a|wav)$/i.test(url.pathname))url.hash='t='+item.at;
    return url.href;
  }
  const sameScene=(a,b)=>a && b && a.line===b.line && a.url===b.url &&
    (a.at===b.at || (a.at!==null && b.at!==null && Math.abs(a.at-b.at)<8));
  function match(cards,fa,example) {
    const key=meaningKey(fa);
    // An explicitly corrected example takes priority on a later visit.
    return cards.find(c=>c.edited && c.examples.some(s=>sameScene(s,example))) ||
      cards.find(c=>meaningKey(c.fa)===key) ||
      cards.find(c=>c.alias && meaningKey(c.alias)===key) ||
      cards.find(c=>c.legacy && !c.last && !c.edited);
  }
  function mark(cards,word,fa,example,time,id,rev,legacy=false) {
    const old=match(cards,fa,example);
    const examples=old?.examples||[];
    const card={...old,...fresh(),word,fa:old?.edited?old.fa:fa,
      id:old?.id||id,rev,created:old?.created??time,added:time,legacy,
      examples:example?[example,...examples.filter(s=>!sameScene(s,example))].slice(0,24):examples};
    return {card,cards:[card,...cards.filter(c=>c!==old)]};
  }
  function when(seconds) {
    if(!Number.isFinite(seconds))return '';
    const parts=[Math.floor(seconds/60)%60,Math.floor(seconds%60)];
    if(seconds>=3600)parts.unshift(Math.floor(seconds/3600));
    return parts.map((n,i)=>i?String(n).padStart(2,'0'):n).join(':');
  }
  globalThis.VazheLeitner=Object.freeze({levels,my,daily,extra,undo,start,total,normalize,findText,
    meaningKey,clean,validWord,validRank,rankKey,myKey,dateKey,fresh,rate,dueFirst,isDue,webUrl,scene,
    destination,sameScene,match,mark,when});
})();
