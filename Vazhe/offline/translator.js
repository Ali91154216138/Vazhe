/* English → Persian. Loads only bundled resources on demand in the extension's
   background worker. No subtitle, URL or browsing activity is sent anywhere. */
(() => {
  'use strict';
  const files=['bergamot.wasm','model.enfa.intgemm.alphas.bin','lex.50.50.enfa.s2t.bin','vocab.enfa.spm'];
  const config=[
    'beam-size: 1','normalize: 1.0','word-penalty: 0','cpu-threads: 0',
    'gemm-precision: int8shiftAlphaAll','skip-cost: true','alignment: soft',
    'quiet: true','quiet-translation: true','max-length-break: 96',
    'mini-batch-words: 256','workspace: 64','max-length-factor: 2.0',''
  ].join('\n');
  const functions={
    int8_prepare_a:'int8PrepareAFallback',int8_prepare_b:'int8PrepareBFallback',
    int8_prepare_b_from_transposed:'int8PrepareBFromTransposedFallback',
    int8_prepare_b_from_quantized_transposed:'int8PrepareBFromQuantizedTransposedFallback',
    int8_prepare_bias:'int8PrepareBiasFallback',int8_multiply_and_add_bias:'int8MultiplyAndAddBiasFallback',
    int8_select_columns_of_b:'int8SelectColumnsOfBFallback'
  };
  function load(bytes) {
    return new Promise((resolve,reject)=>{
      const module={
        print:()=>{}, printErr:()=>{},
        onAbort:()=>reject(new Error('Translation engine unavailable')),
        onRuntimeInitialized:()=>resolve(module),
        instantiateWasm(env,accept) {
          const gemm=Object.fromEntries(Object.entries(functions).map(([name,symbol])=>
            [name,(...args)=>module.asm[symbol](...args)]));
          WebAssembly.instantiate(bytes,{...env,wasm_gemm:gemm}).then(({instance})=>accept(instance)).catch(reject);
          return {};
        }
      };
      globalThis.startBergamot(module);
    });
  }
  async function create(read) {
    const [wasm,weights,shortlist,vocab]=await Promise.all(files.map(read));
    const M=await load(wasm);
    function aligned(bytes,boundary) {
      const memory=new M.AlignedMemory(bytes.byteLength,boundary);
      memory.getByteArrayView().set(new Uint8Array(bytes));
      return memory;
    }
    const service=new M.BlockingService({cacheSize:0});
    const dictionary=new M.AlignedMemoryList();
    const a=aligned(weights,256),b=aligned(shortlist,64),c=aligned(vocab,64);
    dictionary.push_back(c);
    const model=new M.TranslationModel(config,a,b,dictionary,null);
    dictionary.delete();a.delete();b.delete();c.delete();
    return function translate(text) {
      const lines=new M.VectorString(),options=new M.VectorResponseOptions();
      let results,item;
      try {
        lines.push_back(text);
        options.push_back({html:false,alignment:false,qualityScores:false});
        results=service.translate(model,lines,options);
        item=results.get(0);
        return item.getTranslatedText().trim();
      } finally {
        item?.delete?.();results?.delete();options.delete();lines.delete();
      }
    };
  }
  globalThis.createPersianModel=create;
})();
