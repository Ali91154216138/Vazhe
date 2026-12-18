/* Firefox's event page owns this worker. On Chromium the extension service
   worker already runs off the main thread, so no document is needed there. */
'use strict';
importScripts('bergamot.js','translator.js');
let engine;
self.onmessage=async ({data:{id,text}})=>{
  try {
    engine??=createPersianModel(async file=>{
      const response=await fetch(new URL(file,self.location.href));
      if (!response.ok) throw new Error('Missing bundled file');
      return response.arrayBuffer();
    });
    const run=await engine;
    self.postMessage({id,result:text?run(text):run('Hello.') && ''});
  } catch {
    engine=null;self.postMessage({id,error:true});
  }
};
