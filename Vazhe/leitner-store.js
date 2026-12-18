/* All changes from all tabs run through one ordered writer. A rating and its
   exact pre-image are committed in one local storage update. Unseen NGSL cards
   need no storage. The legacy hard:<word> bookmark remains a word/date pair. */
(() => {
  'use strict';
  const L=globalThis.VazheLeitner;
  const api=globalThis.browser?.runtime?.getURL?globalThis.browser:globalThis.chrome;
  const area=api.storage.local;
  const unique=()=>crypto.randomUUID();
  const page=api.runtime.getURL('leitner.html');
  const personal=k=>typeof k==='string' && k.startsWith(L.my) && k.length<=200;
  function check(condition,reason='invalid') {if(!condition)throw new Error(reason);}
  const bookmark=word=>'hard:'+L.normalize(word);
  const stamp=n=>Number.isSafeInteger(n) && n>=0 && n<8640000000000000;
  const shortFa=s=>L.clean(s,400);
  const withUndo=(saved,key,id)=>saved[L.undo]?.key===key && saved[L.undo].id===id ? {[L.undo]:null} : {};
  async function save(msg) {
    const {word}=msg;
    check(L.validWord(word));
    const key=L.myKey(word),hard=bookmark(word),fa=shortFa(msg.fa),example=L.scene(msg.example);
    const saved=await area.get([key,hard,L.undo]),cards=saved[key]||[];
    if (msg.action==='probe') {
      const card=L.match(cards,fa,example);
      // The bookmark follows the meaning across videos. A new sense or
      // a reviewed card can be marked again in one click. Alt-click can
      // always capture another scene even while this star is filled.
      const on=!!saved[hard] && card?.level===0 && (!card.legacy || L.meaningKey(card.fa)===L.meaningKey(fa));
      return {on};
    }
    const time=Date.now();
    const result=L.mark(cards,word,fa,example,time,unique(),unique());
    await area.set({[key]:result.cards,[hard]:{word,time},...withUndo(saved,key,result.card.id)});
    return {on:true};
  }
  function extras(values) {
    return [...new Set(Array.isArray(values)?values.filter(r=>L.validRank(r) && r>L.start):[])].sort((a,b)=>a-b);
  }
  async function extend({rank}) {
    check(rank==='all'||(L.validRank(rank) && rank>L.start));
    const ranks=rank==='all'?Array.from({length:L.total-L.start},(_,i)=>L.start+1+i):
      extras([...((await area.get(L.extra))[L.extra]||[]),rank]);
    await area.set({[L.extra]:ranks});
    return {count:ranks.length};
  }
  // Words saved with older versions or imported through the old Hard Words page.
  // The full spelling and original date are preserved. No invented subtitle or URL.
  async function seed({items}) {
    check(Array.isArray(items) && items.length<=500);
    const keys=items.filter(c=>L.validWord(c?.word)).flatMap(c=>[L.myKey(c.word),bookmark(c.word)]);
    const saved=await area.get(keys),updates={};
    for(const row of items) {
      if(!L.validWord(row?.word))continue;
      const key=L.myKey(row.word),prior=saved[bookmark(row.word)];
      if(saved[key] || updates[key] || !prior || !stamp(prior.time))continue;
      updates[key]=L.mark([],prior.word,shortFa(row.fa),null,prior.time,unique(),unique(),true).cards;
    }
    if(Object.keys(updates).length)await area.set(updates);
    return {};
  }
  async function readCard({key,id}) {
    const mine=personal(key),rank=mine?0:Number(key?.slice?.(L.daily.length));
    check(mine || (L.validRank(rank) && key===L.rankKey(rank)));
    const saved=await area.get([key,L.extra,L.undo]);
    check(!rank || rank<=L.start || saved[L.extra]?.includes(rank));
    const cards=mine?saved[key]||[]:[];
    const card=mine?cards.find(c=>c.id===id):saved[key]||L.fresh();
    check(card && (mine || id===key),'stale');
    const value=c=>mine?cards.map(item=>item.id===id?c:item):c;
    return {saved,card,cards,value,mine};
  }
  async function answer(msg) {
    const {key,id,rev,ok}=msg;
    check(typeof ok==='boolean');
    const {card,value}=await readCard(msg);
    check(rev===card.rev,'stale');
    const next={...L.rate(card,ok,Date.now()),rev:unique()};
    const undo={key,id,rev:next.rev,before:card};
    await area.set({[key]:value(next),[L.undo]:undo});
    return {next,undo};
  }
  async function restore(msg) {
    const {card,value,saved}=await readCard(msg);
    const undo=saved[L.undo];
    check(undo && msg.rev===undo.rev && undo.key===msg.key && undo.id===msg.id && card.rev===undo.rev,'stale');
    const before={...undo.before,rev:unique()};
    await area.set({[msg.key]:value(before),[L.undo]:null});
    return {next:before};
  }
  async function correct(msg) {
    const {card,cards,mine,saved,value}=await readCard(msg);
    check(mine && msg.rev===card.rev,'stale');
    const {key,id}=msg;
    const fa=shortFa(msg.fa);
    let next;
    if(msg.action==='remove'){
      // An empty bucket is intentional. An old bookmark must not re-create it.
      next=cards.filter(row=>row.id!==id);
    }else{
      check(L.meaningKey(fa));
      check(!cards.some(row=>row.id!==id && L.meaningKey(row.fa)===L.meaningKey(fa)),'duplicate');
      if(msg.split){
        const example=card.examples[msg.index];
        check(example && card.examples.length>1 && L.meaningKey(card.fa)!==L.meaningKey(fa));
        next=value({...card,examples:card.examples.filter(x=>x!==example),rev:unique()});
        const split=L.mark([],card.word,fa,example,Date.now(),unique(),unique()).card;
        next.unshift({...split,edited:true});
      }else{
        next=value({...card,fa,edited:true,legacy:false,alias:card.alias||card.fa,rev:unique()});
      }
    }
    await area.set({[key]:next,...withUndo(saved,key,id)});
    return {};
  }
  async function revisit(msg) {
    const {mine,card}=await readCard(msg);
    check(mine && Number.isInteger(msg.index) && card.rev===msg.rev,'stale');
    const scene=card.examples[msg.index],url=L.destination(scene);
    check(url,'unavailable');
    const tab=await api.tabs.create({url,active:true});
    // Time links work without a content script. For a normal site already
    // enabled by the user, contact only the newly opened tab and its main frame.
    if(tab?.id!=null && scene.at!=null && url===scene.url) {
      const start=Date.now();
      function seek(){
        api.tabs.sendMessage(tab.id,{type:'vazhe:seek-saved',url,at:scene.at},{frameId:0})
          .then(ok=>{if(!ok)retry();}).catch(retry);
      }
      function retry(){if(Date.now()-start<15000)setTimeout(seek,650);}
      setTimeout(seek,350);
    }
    return {};
  }
  // Optional portable, local backup for moving browsers (including temporary
  // Firefox installs). Reconstitution accepts only fields belonging to cards.
  function progress(r) {
    check(Number.isInteger(r?.level) && r.level>=0 && r.level<=3);
    check(Array.isArray(r.days) && r.days.length<=7 && r.days.every(s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s)) &&
      new Set(r.days).size===r.days.length && (r.days.length===7)===(r.level===3));
    check(stamp(r.last) && (r.level===3?r.due===null:stamp(r.due)));
    return {level:r.level,days:r.days,last:r.last,due:r.due,rev:unique()};
  }
  async function merge({file}) {
    check(file?.format==='vazhe-leitner' && file.version===1 && Array.isArray(file.my) && Array.isArray(file.reviews) && Array.isArray(file.extra));
    check(file.my.length<=20000 && file.reviews.length<=L.total && file.extra.length<=L.total-L.start);
    const saved=await area.get(null),updates={};
    updates[L.extra]=extras([...(saved[L.extra]||[]),...file.extra]);
    let count=0;
    for(const r of file.reviews) {
      check(L.validRank(r?.rank) && (r.rank<=L.start || updates[L.extra].includes(r.rank)));
      const key=L.rankKey(r.rank);
      if(saved[key]?.last || updates[key])continue;
      updates[key]=progress(r); count++;
    }
    for(const r of file.my) {
      check(L.validWord(r?.word) && typeof r.fa==='string' && stamp(r.created) && stamp(r.added) && Array.isArray(r.examples) && r.examples.length<=24);
      const key=L.myKey(r.word),cards=updates[key]||saved[key]||[],fa=shortFa(r.fa);
      if(cards.some(c=>L.meaningKey(c.fa)===L.meaningKey(fa)))continue;
      const card={...progress(r),word:r.word,fa,id:unique(),created:r.created,added:r.added,legacy:r.legacy===true,
        edited:r.edited===true,alias:shortFa(r.alias),examples:r.examples.map(L.scene).filter(Boolean)};
      updates[key]=[...cards,card];count++;
    }
    await area.set(updates);
    return {count};
  }
  const actions={seed,extend,answer,undo:restore,edit:correct,remove:correct,revisit,merge};
  let tail=Promise.resolve();
  api.runtime.onMessage.addListener((msg,sender,reply)=>{
    if(msg?.type!=='vazhe:leitner' || sender.id!==api.runtime.id)return false;
    const mark=msg.action==='mark' || msg.action==='probe';
    if(!mark && (sender.url?.split(/[?#]/)[0]!==page || !Object.hasOwn(actions,msg.action)))return false;
    const task=tail.then(()=>mark?save(msg):actions[msg.action](msg));
    tail=task.catch(()=>{});
    task.then(result=>reply({ok:true,...result}),err=>reply({ok:false,error:['stale','invalid','duplicate','unavailable'].includes(err?.message)?err.message:'storage'}));
    return true;
  });
})();
