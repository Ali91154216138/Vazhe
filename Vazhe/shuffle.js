/* Fresh rotation without replacement. Exhaust distinct videos before using a
   second line from one. Alternate publishers and speakers inside each round. */
(() => {
  'use strict';
  const V=globalThis.Vazhe;
  function randomize(list) {
    const array=list.slice();
    for(let n=array.length-1;n>0;n--){
      const other=Math.floor(Math.random()*(n+1));
      [array[n],array[other]]=[array[other],array[n]];
    }
    return array;
  }
  function interleave(items,field) {
    const groups=new Map();
    for(const item of items) {
      const key=item[field];
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(item);
    }
    let queues=randomize([...groups.values()]),last=null;
    const out=[];
    while(queues.length) {
      if(queues.length>1 && queues[0][0][field]===last) queues.push(queues.shift());
      for(const queue of queues){
        const item=queue.shift();
        out.push(item);last=item[field];
      }
      queues=randomize(queues.filter(q=>q.length));
    }
    return out;
  }
  function rotate(items,recent=[],avoid=null) {
    const mixed=[];
    for (const related of [false,true]) {
      const rounds=[],occurrences=new Map();
      const pool=randomize(items.filter(x=>x.related===related));
      // A small filtered list sometimes contains several cues from just one
      // video. On Shuffle put a different cue from it in the first round.
      const prev=pool.indexOf(avoid);
      if(prev>=0){
        const alt=pool.findIndex(x=>x!==avoid && x.id===avoid.id);
        if(alt>prev)[pool[prev],pool[alt]]=[pool[alt],pool[prev]];
      }
      for(const item of pool) {
        const round=occurrences.get(item.id)||0;
        (rounds[round]??=[]).push(item);
        occurrences.set(item.id,round+1);
      }
      for(const round of rounds){
        const ordered=interleave(interleave(round,'source'),'kind');
        if(mixed.length===0 && ordered.length>1){
          // Oldest recent appearances return first when the pool is small.
          const fresh=ordered.filter(i=>!recent.includes(i.id) && i.id!==avoid?.id);
          const other=ordered.filter(i=>recent.includes(i.id) || i.id===avoid?.id);
          other.sort((x,y)=>(y.id===avoid?.id?0:recent.indexOf(y.id)+1)-(x.id===avoid?.id?0:recent.indexOf(x.id)+1));
          // Favor a complete, short first sentence. Keep the random publisher
          // order and still give fragments a chance to lead.
          if(fresh.length>1 && Math.random()<.76) {
            const at=fresh.findIndex(i=>i.kind===fresh[0].kind && i.text.length<=94 &&
              !i.text.includes('…') && /^[A-Z]/.test(i.text) && /[.!?]["”']?$/.test(i.text));
            if(at>0)[fresh[0],fresh[at]]=[fresh[at],fresh[0]];
          }
          mixed.push(...fresh,...other);
        } else mixed.push(...ordered);
      }
    }
    return mixed;
  }
  V.rotate=rotate;
})();
