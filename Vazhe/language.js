/* English token boundaries, morphology and contextual phrases. No network calls. */
(() => {
  'use strict';
  const V = globalThis.Vazhe;
  const {entry, forms, phrases} = V;
  const own = (table, key) => Object.hasOwn(table, key) ? table[key] : null;
  const options = Object.freeze({enabled:true, examples:true, pause:false, phrases:true, ipa:false, size:21, ui:'en', target:'fa',
    subtitles:false, subtitleSize:25, subtitlePosition:null});
  function settings(raw) {
    const next = {...options};
    for (const name of ['enabled','examples','pause','phrases','ipa','subtitles']) {
      if (typeof raw?.[name] === 'boolean') next[name] = raw[name];
    }
    if ([18,21,25,29].includes(raw?.size)) next.size = raw.size;
    if (Number.isInteger(raw?.subtitleSize) && raw.subtitleSize>=14 && raw.subtitleSize<=56) next.subtitleSize=raw.subtitleSize;
    const p=raw?.subtitlePosition;
    if (p && [p.x,p.y].every(n=>Number.isFinite(n) && n>=0 && n<=1)) next.subtitlePosition={x:p.x,y:p.y};
    if (raw?.ui === 'fa') next.ui = 'fa';
    if (V.validTarget?.(raw?.target)) next.target=raw.target;
    return next;
  }
  function normalize(value) {
    return value.toLowerCase().normalize('NFKD').replace(/\p{M}+/gu,'')
      .replace(/[’‘ʼ＇\u0060]/gu,"'").replace(/[‐‑]/gu,'-').replace(/\.(?!\d)/gu,'');
  }
  const acronyms = {
    US:'ایالات متحدهٔ آمریکا', USA:'ایالات متحدهٔ آمریکا', UK:'بریتانیا', UN:'سازمان ملل متحد',
    EU:'اتحادیهٔ اروپا', AI:'هوش مصنوعی', IT:'فناوری اطلاعات', TV:'تلویزیون', CEO:'مدیرعامل',
    BBC:'بی‌بی‌سی', DNA:'دی‌اِن‌اِی؛ مادهٔ ژنتیکی', NASA:'ناسا؛ سازمان فضایی آمریکا',
    PhD:'دکتری تخصصی', TED:'تد (مجموعهٔ سخنرانی‌ها)', DIY:'خودت انجام بده', VR:'واقعیت مجازی',
    AR:'واقعیت افزوده', FAQ:'پرسش‌های متداول', PM:'بعدازظهر؛ نخست‌وزیر', AM:'پیش از ظهر',
    'C++':'سی‌پلاس‌پلاس (زبان برنامه‌نویسی)', 'C#':'سی‌شارپ (زبان برنامه‌نویسی)'
  };
  const letters='اِی|بی|سی|دی|ای|اِف|جی|اِیچ|آی|جِی|کِی|اِل|اِم|اِن|اُو|پی|کیو|آر|اِس|تی|یو|وی|دابلیو|اِکس|وای|زِد'.split('|');
  const digitString=word=>word.replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]).replace('%','٪');
  // Preserve offsets in the original UTF-16 nodes, even with curly apostrophes or accents.
  const wordPattern = /(?:[A-Za-z]\.)+[A-Za-z]\.?(?![\p{L}\d])|[Cc](?:\+\+|#)|\d+(?:[,.]\d+)+(?:%)?|[\p{Script=Latin}\d][\p{Script=Latin}\d\p{M}]*(?:['’‘ʼ＇\u0060‐‑-][\p{Script=Latin}\d\p{M}]+)*%?/gu;
  function tokens(text) {
    const list = [];
    let end=0;
    const push = (word,start) => {
      list.push({word,key:normalize(word),start,end:start+word.length,stop:/[^\s\u200b\u200e]/u.test(text.slice(end,start))});
      end=start+word.length;
    };
    for (const match of text.matchAll(wordPattern)) {
      let start=match.index,word=match[0];
      const apostrophe=/['’‘ʼ＇\u0060]/u;
      if(start>0 && apostrophe.test(text[start-1]) && entry("'"+normalize(word))) {
        word=text[--start]+word;
      }
      if(apostrophe.test(text[start+word.length]||'') && entry(normalize(word)+"'")) word+=text[start+word.length];
      if (/[-‐‑]/u.test(word) && !entry(normalize(word)) && !own(forms,normalize(word))) {
        for (const part of word.matchAll(/[^‐‑-]+/gu)) push(part[0], start+part.index);
      } else push(word,start);
    }
    return list;
  }
  const irregular = Object.create(null);
  for (const group of [
    'be am is are was were been being', 'do does did done doing', 'have has had having', 'go went gone goes going',
    'get getting gets got gotten', 'give gave given giving', 'make made making', 'come came coming', 'become became becoming',
    'take took taken taking', 'bring brought', 'buy bought', 'catch caught', 'teach taught', 'think thought',
    'know knew known', 'put putting', 'find found', 'see saw seen seeing', 'say said says', 'keep kept', 'leave left',
    'feel felt', 'meet met', 'mean meant', 'move moving moved', 'pay paid', 'run ran running', 'read reading',
    'stand stood', 'show shown', 'sit sat sitting', 'grow grew grown', 'eat ate eaten', 'write wrote written writing',
    'forget forgot forgotten forgetting','forgive forgave forgiven','wear wore worn','drive drove driven driving',
    'speak spoke spoken','send sent','fall fell fallen','break broke broken','hold held','hear heard','understand understood',
    'begin began begun beginning','win won winning','throw threw thrown','build built','lose lost losing','choose chose chosen',
    'spend spent','sell sold','tell told','set setting','cut cutting','lead led','deal dealt','let letting',
    'swim swam swum swimming','fly flew flown','beat beaten','sing sang sung','fight fought','drink drank drunk',
    'hide hid hidden hiding','hang hung','sleep slept','rise rose risen rising','wake woke woken waking','lay laid',
    'lie lay lain lying','ride rode ridden riding','draw drew drawn','strike struck','bite bit bitten','blow blew blown',
    'tear tore torn','hit hitting','shake shook shaken','shut shutting','stick stuck','shoot shot','bear bore borne born',
    'wind wound','light lit','ring rang rung','hurt hurting','dive dove','dig dug digging','learn learnt',
    'feed fed','shine shone','steal stole stolen','sweep swept','seek sought','freeze froze frozen',
    'child children','man men','woman women','mouse mice','tooth teeth','foot feet','goose geese','person people',
    'life lives','leaf leaves','wife wives','knife knives','shelf shelves','half halves','wolf wolves','thief thieves',
    'analysis analyses','basis bases','crisis crises','criterion criteria','phenomenon phenomena','index indices',
    'good better best','bad worse worst','far further furthest farther farthest','little less least','many more most'
  ]) {
    const [head,...rest]=group.split(' ');
    for (const word of rest) irregular[word]=head;
  }
  const variant = {
    colour:'color', favour:'favor', realise:'realize', recognise:'recognize', favourite:'favorite', behaviour:'behavior',
    centre:'center', theatre:'theater', metre:'meter', organisation:'organization', organise:'organize', practise:'practice',
    programme:'program', labour:'labor', neighbour:'neighbor', maths:'math', analyse:'analyze', learnt:'learned',
    travelled:'traveled', travelling:'traveling', grey:'gray', defence:'defense', licence:'license', humour:'humor',
    tyre:'tire', cheque:'check', honour:'honor', mum:'mom', cancelled:'canceled', focussed:'focused', towards:'toward'
  };
  const direct = new Set(('this its his hers as us yes news series species stairs always sometimes perhaps '+
    'whereas across once plus minus despite glasses thanks goods clothes suddenly jeans stranger media ground '+
    'evening after bother customer feed forest matter offer number layer rent teenager lyrics later morning').split(' '));
  function roots(word) {
    const out=[];
    function add(stem) {
      if (stem && stem!==word && !out.includes(stem)) out.push(stem);
    }
    add(own(irregular,word));
    add(own(forms,word));
    add(own(variant,word));
    if (word.endsWith("'s")) {
      const bare=word.slice(0,-2);
      add(bare);
      add(own(irregular,bare));
      add(own(forms,bare));
    }
    if (word.length<=3 || direct.has(word)) return out;
    if (word.endsWith("in") && word.length>4 && !entry(word)) add(own(forms,word+'g'));
    if (/(?:ied|ies)$/.test(word)) add(word.slice(0,-3)+'y');
    if (/ves$/.test(word)) {add(word.slice(0,-3)+'fe');add(word.slice(0,-3)+'f');}
    if (/(?:s|x|z|ch|sh|o)es$/.test(word)) add(word.slice(0,-2));
    if (/[^siu]s$/.test(word)) add(word.slice(0,-1));
    if (word.endsWith('ying') && word.length<=5) add(word.slice(0,-4)+'ie');
    const suffix = word.match(/(ing|ed|ier|iest|ily|ly)$/)?.[0];
    if (suffix && word.length-suffix.length>=2) {
      const stem = word.slice(0,-suffix.length);
      if (suffix.startsWith('i') && !suffix.startsWith('in')) add(stem+'y');
      if (/([bcdfghjklmnpqrstvwxyz])\1$/.test(stem) && !/(ss|zz|ll)$/.test(stem)) add(stem.slice(0,-1));
      if (suffix==='ly') {
        if (stem.endsWith('al')) add(stem);
        if (stem.endsWith('ic') || stem.endsWith('ical')) add(stem.replace(/al$/,''));
        if (stem.endsWith('le')) add(stem);
      }
      if (suffix!=='ly' && suffix!=='ily') add(stem+'e');
      add(stem);
      if (suffix==='ly') add(stem+'e');
    }
    if (word.length>5 && word.endsWith('ings')) add(word.slice(0,-1));
    return out;
  }
  const particle = new Set(['up','out','off','on','down','over','away','back','through','in','around','apart','aside']);
  const pronouns = new Set(['me','you','him','her','it','us','them','this','that']);
  const possessive = new Set(['my','your','his','her','our','their']);
  const phraseStarts = new Set(Object.keys(phrases).map(k=>k.split(' ')[0]));
  const longestPhrase = Math.max(...Object.keys(phrases).map(k=>k.split(' ').length));
  function phraseAt(list,index,target='fa') {
    const meanings=target==='fa'?phrases:V.pack(target)?.phrases;
    if (!meanings) return null;
    // Longest match containing the pointed word. Don't join sentences across punctuation.
    let left=index, right=index;
    while (left>0 && index-left<longestPhrase-1 && !list[left].stop) left--;
    while (right+1<list.length && right-index<longestPhrase-1 && !list[right+1].stop) right++;
    for (let n=Math.min(longestPhrase,right-left+1);n>=2;n--) {
      let best=null;
      for(let start=Math.max(index-n+1,left);start<=Math.min(index,right+1-n);start++) {
        const part=list.slice(start,start+n), keys=part.map(t=>t.key);
        if (keys.some(k=>k.length>42)) continue;
        const exact=keys.join(' ');
        const variants=[[exact,0]];
        const [first,second,third]=keys;
        const starts=[first,...roots(first)].filter(k=>phraseStarts.has(k));
        if (/^(?:i'm|we're|they're|you're|it's|he's|she's)$/.test(first)) starts.push('be');
        for (const stem of starts) {
          if (stem!==first) variants.push([[stem,...keys.slice(1)].join(' '),1]);
          if (n===3 && pronouns.has(second) && particle.has(third)) variants.push([stem+' '+third,2]);
          if (n>=3 && keys.slice(1).some(k=>possessive.has(k))) {
            const rest=keys.slice(1).map(k=>possessive.has(k)?'your':k);
            variants.push([[stem,...rest].join(' '),2]);
          }
        }
        for (const [key,penalty] of variants) {
          const meaning=own(meanings,key);
          if(!meaning || (best && best.penalty<=penalty)) continue;
          if (key==='be used to' && !/^(a|an|the|this|that|my|your|his|her|their|our|it|them|you|us|me)$|ing$/.test(list[start+n]?.key||'')) {
            const before=list[start-1]?.key||'';
            if (['it','that','this'].includes(before) || ['is',"it's"].includes(first)) {
              best=matchedPhrase(part,sense(target,'purpose','برایِ ... به کار می‌رود'),penalty,target);
              continue;
            }
          }
          best=matchedPhrase(part,meaning,penalty,target);
        }
        if (best?.penalty===0) return best;
      }
      if (best) return best;
    }
    return null;
  }
  function matchedPhrase(part,meaning,penalty,target) {
    const match={text:part.map(t=>t.word).join(' '),meaning,penalty};
    if (target==='fa') match.fa=meaning;
    return match;
  }
  const languageIndex={es:0,it:1,zh:2,ru:3,ja:4};
  const senses={
    "means":["significa","significa","意思是","означает","〜を意味する"],
    "react":["React (biblioteca de JavaScript)","React (libreria JavaScript)","React（JavaScript 库）","React (библиотека JavaScript)","React（JavaScript ライブラリ）"],
    "major":["especialidad universitaria","indirizzo di studi","大学专业","специальность","専攻"],
    "papers":["trabajos escritos, artículos","tesine, articoli","论文、报告","статьи, письменные работы","論文、レポート"],
    "will":["auxiliar de futuro","ausiliare del futuro","将、会","буду, будет (будущее время)","〜するだろう、〜するつもりだ"],
    "can":["poder, ser capaz de","potere, essere in grado di","能、可以","мочь, уметь","〜できる"],
    "river":["orilla, ribera","riva, sponda","岸、河岸","берег","岸、川岸"],
    "bank":["banco","banca","银行","банк","銀行"],
    "wrist":["reloj de pulsera","orologio da polso","手表","наручные часы","腕時計"],
    "watch":["mirar, ver","guardare","看、观看","смотреть","見る、観る"],
    "reserve":["reservar","prenotare","预订","бронировать","予約する"],
    "season":["primavera","primavera","春天","весна","春"],
    "right":["derecha","destra","右边","направо, правая сторона","右、右へ"],
    "left":["izquierda","sinistra","左边","налево, левая сторона","左、左へ"],
    "lamp":["luz, lámpara","luce, lampada","光、灯","свет, лампа","光、明かり"],
    "weight":["ligero, de poco peso","leggero","轻的","лёгкий","軽い"],
    "similar":["como, parecido a","come, simile a","像、如同","как, похожий на","〜のような"],
    "like":["gustar","piacere","喜欢","нравиться","好む、好きだ"],
    "wish":["querer, desear","volere, desiderare","想要、愿意","хотеть, желать","〜したい"],
    "tin":["lata","lattina","罐、易拉罐","жестяная банка","缶"],
    "meaning":["significar, querer decir","significare, voler dire","意思是、指","значить, иметь в виду","意味する、〜のつもりで言う"],
    "type":["tipo, clase","tipo, genere","种类","вид, тип","種類"],
    "saw":["vi, vio (pasado de ver)","ho visto, ha visto","看见了","видел, увидел","見た"],
    "live":["en directo, en vivo","in diretta, dal vivo","直播、现场的","в прямом эфире, вживую","生放送の、ライブの"],
    "run":["ejecutar","eseguire","运行","запустить, выполнить","実行する"],
    "running":["en ejecución","in esecuzione","运行中","выполняется, работает","実行中"],
    "play":["tocar un instrumento","suonare","演奏","играть на инструменте","演奏する、弾く"],
    "train":["tren","treno","火车","поезд","列車、電車"],
    "minute":["minuto","minuto","分钟","минута","分、少しの間"],
    "fine":["multa","multa","罚款","штраф","罰金"],
    "bat":["bate","mazza","球棒","бита","バット"],
    "date":["fecha","data","日期","дата","日付"],
    "star":["estrella","stella","星星、恒星","звезда","星"],
    "bird":["pavo","tacchino","火鸡","индейка","七面鳥"],
    "country":["Turquía","Turchia","土耳其","Турция","トルコ"],
    "mandarin":["chino mandarín","cinese mandarino","普通话","китайский язык (путунхуа)","標準中国語"],
    "polish":["polaco","polacco","波兰语","польский язык","ポーランド語"],
    "leaves":["hojas","foglie","叶子、树叶","листья","葉、木の葉"],
    "leave":["se va, sale","parte, va via","离开、出发","уходит, уезжает","去る、出発する"],
    "lives":["vive, reside","vive, abita","生活、居住","живёт, проживает","住んでいる、暮らす"],
    "purpose":["se usa para","si usa per","被用来","используется для","〜するために使われる"],
    "novel":["libro","libro","书、书籍","книга","本、書籍"],
    "drive":["conducir, manejar","guidare","开车、驾驶","водить машину","運転する"],
    "correct":["correcto, acertado","giusto, corretto","正确的","правильный, верный","正しい"],
    "film":["película","film","电影","фильм","映画"],
    "speak":["hablar","parlare","说、讲","говорить","話す"],
    "previous":["pasado, anterior","scorso, precedente","上一个、过去的","прошлый, предыдущий","前の、先の"],
    "fall":["otoño","autunno","秋天","осень","秋"],
    "now":["presente, actual","presente, attuale","现在的、当前的","нынешний, текущий","現在の"],
    "present":["regalo","regalo","礼物","подарок","贈り物、プレゼント"],
    "cold":["resfriado","raffreddore","感冒","простуда","風邪"],
    "money":["dinero","denaro, soldi","钱","деньги","お金"],
    "press":["pulsar, presionar","premere","按、按下","нажать","押す"],
    "match":["partido, encuentro","partita, incontro","比赛","матч","試合"],
    "water":["agua","acqua","水","вода","水"],
    "bus":["autobús","autobus","公交车","автобус","バス"],
    "mouse":["ratón (informática)","mouse del computer","鼠标","компьютерная мышь","マウス"],
    "scrutinize":["comprobar, revisar","controllare","检查、确认","проверить","確認する"],
    "record":["grabar","registrare","录制、录音","записывать","録音する、録画する"],
    "US":["Estados Unidos","Stati Uniti","美国","США","アメリカ合衆国"],
    "UK":["Reino Unido","Regno Unito","英国","Великобритания","イギリス"],
    "UN":["Naciones Unidas","Nazioni Unite","联合国","ООН","国際連合"],
    "EU":["Unión Europea","Unione europea","欧盟","Европейский союз","欧州連合"],
    "AI":["inteligencia artificial","intelligenza artificiale","人工智能","искусственный интеллект","人工知能"],
    "IT":["tecnología de la información","tecnologia dell’informazione","信息技术","информационные технологии","情報技術"],
    "TV":["televisión","televisione","电视","телевидение, телевизор","テレビ"],
    "CEO":["director ejecutivo","amministratore delegato","首席执行官","генеральный директор","最高経営責任者"],
    "BBC":["BBC, radiotelevisión británica","BBC, emittente britannica","英国广播公司","Би-би-си","英国放送協会"],
    "DNA":["ADN, material genético","DNA, materiale genetico","脱氧核糖核酸","ДНК","デオキシリボ核酸"],
    "NASA":["agencia espacial de EE. UU.","agenzia spaziale statunitense","美国国家航空航天局","НАСА","米国航空宇宙局"],
    "PhD":["doctorado","dottorato di ricerca","博士学位","степень доктора философии","博士号"],
    "TED":["charlas TED","conferenze TED","TED 演讲","конференции TED","TED 講演"],
    "DIY":["hazlo tú mismo","fai da te","自己动手做","сделай сам","日曜大工、自作"],
    "VR":["realidad virtual","realtà virtuale","虚拟现实","виртуальная реальность","仮想現実"],
    "AR":["realidad aumentada","realtà aumentata","增强现实","дополненная реальность","拡張現実"],
    "FAQ":["preguntas frecuentes","domande frequenti","常见问题","частые вопросы","よくある質問"],
    "PM":["después del mediodía","dopo mezzogiorno","下午、晚上","после полудня","午後"],
    "AM":["antes del mediodía","prima di mezzogiorno","上午","до полудня","午前"],
    "C++":["lenguaje C++","linguaggio C++","C++ 编程语言","язык C++","プログラミング言語 C++"],
    "C#":["lenguaje C#","linguaggio C#","C# 编程语言","язык C#","プログラミング言語 C#"],
    "letter":["letra","lettera","英文字母","буква","英字"],
    "name":["nombre propio","nome proprio","专有名词","имя собственное","固有名詞"],
    "mark":["marcar, anotar","segnare, annotare","标记、记下","отметить, записать","印をつける、書き込む"]
  };
  function sense(target,id,persian='') {
    return target==='fa'?persian:own(senses,id)?.[languageIndex[target]] || '';
  }
  function contextual(list,index,word,target) {
    const use=(id,persian)=>sense(target,id,persian);
    const before=list[index-1]?.key, after=list[index+1]?.key;
    const near=list.slice(Math.max(0,index-4),index+5).map(t=>t.key);
    const has = (...a)=>a.some(k=>near.includes(k));
    if (word==='means' && ['it','which','that','this','what'].includes(before)) return use('means','یعنی؛ به این معناست');
    if (word==='react' && (list.some(t=>['javascript','component','components','framework','library','apps','ui','frontend'].includes(t.key)) || list[index].word==='React')) return use('react','ری‌اکت (کتابخانهٔ جاوااسکریپت)؛ واکنش نشان دادن');
    if (word==='major' && has('college','science','math','government','engineering','university','english')) return use('major','رشتهٔ تحصیلی؛ دانشجوی یک رشته');
    if (word==='papers' && has('college','university','research','write','writing')) return use('papers','مقاله‌ها؛ تکالیف نوشتاری');
    if (word==='will' && (['i','you','we','they','he','she','it'].includes(before) || ['i','you','we','they','he','she','it','be','have'].includes(after))) return use('will','نشانهٔ آینده؛ خواهم، خواهی، خواهد');
    if (word==='can' && (['i','you','we','they','he','she','it'].includes(before) || ['i','you','we','they','he','she','it','be','have'].includes(after))) return use('can','توانستن؛ امکان داشتن');
    if (word==='bank' || word==='banks') {
      if (has('river','lake','stream','canal','shore')) return use('river','کنارهٔ رودخانه یا دریاچه');
      if (has('money','account','pay','loan','credit','deposit')) return use('bank','بانک؛ مؤسسهٔ مالی');
    }
    if (word==='watch') {
      if (has('wrist','wristwatch') || ['my','his','her','your','the'].includes(before) && has('time','wear','wearing','broken')) return use('wrist','ساعت مچی');
      if (['this','that','a','the','videos','movies','tv','youtube','it','me'].includes(after)) return use('watch','تماشا کردن؛ نگاه کردن');
    }
    if (word==='book' && (['to','will','can','should','please'].includes(before) || has('hotel','flight','tickets'))) return use('reserve','رزرو کردن');
    if (word==='spring' && has('winter','summer','fall','autumn','next','last','flowers')) return use('season','بهار');
    if (word==='right' && ['turn','turned','on','the','to'].includes(before) && !['answer','thing','way','time','place','person','word','one','choice','question','now'].includes(after)) {
      if (has('turn','left','side','turned','corner','hand')) return use('right','سمت راست');
    }
    if (word==='left' && (has('turn','turned','right','side','corner','hand'))) return use('left','سمت چپ');
    if (word==='light' && (has('turn','switch','bulb','lights','sun'))) return use('lamp','نور؛ چراغ');
    if (word==='light' && has('weight','heavy','carry','bag')) return use('weight','سبک؛ کم‌وزن');
    if (word==='like' && ['looks','look','looked','seems','sounds','feel','feels','smells','taste','tastes','just','exactly'].includes(before)) return use('similar','مثل؛ شبیهِ');
    if (word==='like' && ['i','we','you','they','really'].includes(before)) return use('like','دوست داشتن؛ پسندیدن');
    if (word==='like' && ['would', "i'd", "we'd", "you'd"].includes(before)) return use('wish','مایل بودن؛ خواستن');
    if (word==='can' && ['a','the','empty','tin'].includes(before) && after==='of') return use('tin','قوطی');
    if (word==='mean' && (has('does','means','word')||after==='by')) return use('meaning','معنی دادن؛ منظور داشتن');
    if (word==='kind' && after==='of' && ['this','that','a','what','some','every','any'].includes(before)) return use('type','نوع؛ جور');
    if (word==='saw' && ['i','we','you','they','she','he','just','never','already'].includes(before)) return use('saw','دید؛ دیدم (گذشتهٔ دیدن)');
    if (word==='live' && ['stream','streaming','concert','show','now','music','broadcast'].includes(after)) return use('live','زنده؛ به‌صورت زنده');
    if (word==='run' && has('program','app','script','code','software')) return use('run','اجرا کردن');
    if (word==='running' && has('program','app','script','code','software')) return use('running','در حال اجرا');
    if (word==='play' && has('guitar','piano','violin','drums','flute','instrument')) return use('play','نواختن؛ ساز زدن');
    if (word==='train' && has('station','tracks','ticket','platform')) return use('train','قطار');
    if (word==='minute' && /^(\d+|one|two|a|next|last)$/.test(before||'')) return use('minute','دقیقه؛ لحظه');
    if (word==='fine' && ['pay','paid','speeding'].includes(before)) return use('fine','جریمهٔ نقدی');
    if (word==='bat' && has('baseball','cricket','hit','ball')) return use('bat','چوب بیسبال یا کریکت');
    if (word==='date' && has('birth','today','calendar','due','expiry')) return use('date','تاریخ');
    if (word==='star' && has('sky','space','planet','sun','night')) return use('star','ستاره');
    if (word==='turkey' && has('eat','roast','baked','chicken','thanksgiving','sandwich','meat')) return use('bird','بوقلمون؛ گوشت بوقلمون');
    if (word==='turkey' && has('istanbul','country','in','to','from','travel','ankara')) return use('country','ترکیه');
    if (word==='mandarin' && has('speak','language','chinese','learn')) return use('mandarin','چینی ماندارین');
    if (word==='polish' && (has('speak','language','poland','learn')||list[index].word==='Polish')) return use('polish','لهستانی؛ زبان لهستانی');
    if (word==='leaves' && has('tree','trees','green','plants','plant','autumn','fall')) return use('leaves','برگ‌ها');
    if (word==='leaves' && ['he','she','train','bus','plane','always'].includes(before)) return use('leave','می‌رود؛ ترک می‌کند');
    if (word==='lives' && ['he','she','who','it','still'].includes(before)) return use('lives','زندگی می‌کند؛ ساکن است');
    if (target==='fa') return '';
    if ((word==='book'||word==='books') && has('read','reading','wrote','write','library','author','pages','chapter','novel','page')) return use('novel');
    if (word==='drive' && has('car','bus','truck','van','vehicle','cars','road','taxi')) return use('drive');
    if (word==='right' && (has('wrong','correct','answer') || ['you’re',"you're","that's"].includes(before))) return use('correct');
    if (word==='movie'||word==='film' && has('watch','see','saw','director','cinema','watched')) return use('film');
    if (word==='speak' && has('english','spanish','language','languages','can')) return use('speak');
    if (word==='last' && ['night','week','year','month','summer','winter','weekend','time'].includes(after)) return use('previous');
    if (word==='fall' && has('summer','winter','autumn','spring','season','seasons')) return use('fall');
    if (word==='present' && ['day','time','moment','situation','tense'].includes(after)) return use('now');
    if (word==='present' && has('birthday','gift','gifts','christmas','bought')) return use('present');
    if (word==='cold' && (['caught','catch','have','got'].includes(list[index-2]?.key) && after!=='drink')) return use('cold');
    if (word==='money') return use('money');
    if (word==='press' && has('key','button','enter','escape','space','spacebar','pause','start')) return use('press');
    if (word==='match' && has('football','soccer','game','tennis','play','win','won','team')) return use('match');
    if (word==='water' && has('drink','cold','hot','glass','bottle','river')) return use('water');
    if (word==='bus' && has('ticket','station','train','stop','take')) return use('bus');
    if (word==='mouse' && has('pointer','click','move','cursor','screen','computer','keyboard')) return use('mouse');
    if (word==='check' && ['please','to','can','will'].includes(before)) return use('scrutinize');
    if (word==='record' && (['to','can','will','please'].includes(before) || has('sound','video','audio','voice'))) return use('record');
    if (word==='mark' && (['the','your','a','my','this'].includes(after) || has('calendar','date'))) return use('mark');
    return '';
  }
  const weakEndings=/(?:s|ing|ed|en)$/;
  function nameAt(list,i) {
    const {key,word}=list[i];
    const name=own(V.alternateNames,key);
    if (!name || !/^[A-Z][a-z]/.test(word)) return '';
    if (['mr','mrs','miss','ms','dr','professor','hey','hello','hi'].includes(list[i-1]?.key)) return name;
    if (i>0 && list[i-1]?.word.match(/^[A-Z][a-z]/) && name.includes('خانوادگی')) return name;
    if (['elijah','gail','heather','jesse','ken','meg','lena','nat','noah','joseph','james','isaac','margaret','sally','sonny','trump','brad','finn','austin','jason','aaron','daphne'].includes(key)) return name;
    if (name.includes('زبان') || ['arabia','afghanistan','vatican','brazil','vienna','korea','newark','scottish'].includes(key)) return name;
    return '';
  }
  function ordinal(n,target) {
    if (target==='fa') return own({'1':'اول','2':'دوم','3':'سوم','4':'چهارم','5':'پنجم','6':'ششم','7':'هفتم','8':'هشتم','9':'نهم','10':'دهم'},n) || digitString(n)+'‌اُم';
    if (target==='zh') return '第'+n;
    if (target==='ja') return n+'番目';
    if (target==='ru') return n+'-й';
    return n+(target==='es'?'.º':'º');
  }
  const nameTag=/^.{0,26}(?:نام کوچک|نام خانوادگی|نام پسر|نام دختر|نام مرد|نام زن|نام شخص|اسم خاص|نام انگلیسی)/;
  const speakers={"adam":["Adam","亚当","Адам","アダム"],"alex":["Alex","亚历克斯","Алекс","アレックス"],"alice":["Alice","爱丽丝","Алиса","アリス"],"amy":["Amy","艾米","Эми","エイミー"],"andrew":["Andrew","安德鲁","Эндрю","アンドリュー"],"andy":["Andy","安迪","Энди","アンディ"],"anna":["Anna","安娜","Анна","アンナ"],"anne":["Anne","安妮","Энн","アン"],"annie":["Annie","安妮","Энни","アニー"],"ben":["Ben","本","Бен","ベン"],"bob":["Bob","鲍勃","Боб","ボブ"],"bobby":["Bobby","鲍比","Бобби","ボビー"],"brad":["Brad","布拉德","Брэд","ブラッド"],"brian":["Brian","布赖恩","Брайан","ブライアン"],"bruce":["Bruce","布鲁斯","Брюс","ブルース"],"carlos":["Carlos","卡洛斯","Карлос","カルロス"],"carol":["Carol","卡罗尔","Кэрол","キャロル"],"charles":["Charles","查尔斯","Чарльз","チャールズ"],"charlie":["Charlie","查理","Чарли","チャーリー"],"chris":["Chris","克里斯","Крис","クリス"],"claire":["Claire","克莱尔","Клэр","クレア"],"dan":["Dan","丹","Дэн","ダン"],"daniel":["Daniel","丹尼尔","Дэниел","ダニエル"],"danny":["Danny","丹尼","Дэнни","ダニー"],"dave":["Dave","戴夫","Дэйв","デイブ"],"david":["David","大卫","Дэвид","デイビッド"],"eddie":["Eddie","埃迪","Эдди","エディ"],"emily":["Emily","艾米丽","Эмили","エミリー"],"emma":["Emma","艾玛","Эмма","エマ"],"frank":["Frank","弗兰克","Фрэнк","フランク"],"fred":["Fred","弗雷德","Фред","フレッド"],"gary":["Gary","加里","Гэри","ゲイリー"],"george":["George","乔治","Джордж","ジョージ"],"hannah":["Hannah","汉娜","Ханна","ハンナ"],"harry":["Harry","哈里","Гарри","ハリー"],"helen":["Helen","海伦","Хелен","ヘレン"],"henry":["Henry","亨利","Генри","ヘンリー"],"jack":["Jack","杰克","Джек","ジャック"],"jake":["Jake","杰克","Джейк","ジェイク"],"james":["James","詹姆斯","Джеймс","ジェームズ"],"jane":["Jane","简","Джейн","ジェーン"],"jason":["Jason","杰森","Джейсон","ジェイソン"],"jeff":["Jeff","杰夫","Джефф","ジェフ"],"jennifer":["Jennifer","詹妮弗","Дженнифер","ジェニファー"],"jenny":["Jenny","珍妮","Дженни","ジェニー"],"jerry":["Jerry","杰里","Джерри","ジェリー"],"jessica":["Jessica","杰西卡","Джессика","ジェシカ"],"jim":["Jim","吉姆","Джим","ジム"],"jimmy":["Jimmy","吉米","Джимми","ジミー"],"joe":["Joe","乔","Джо","ジョー"],"john":["John","约翰","Джон","ジョン"],"johnny":["Johnny","约翰尼","Джонни","ジョニー"],"josh":["Josh","乔希","Джош","ジョシュ"],"julie":["Julie","朱莉","Джули","ジュリー"],"kate":["Kate","凯特","Кейт","ケイト"],"katie":["Katie","凯蒂","Кэти","ケイティ"],"kelly":["Kelly","凯利","Келли","ケリー"],"kevin":["Kevin","凯文","Кевин","ケビン"],"kim":["Kim","金","Ким","キム"],"larry":["Larry","拉里","Ларри","ラリー"],"lisa":["Lisa","丽莎","Лиза","リサ"],"lucy":["Lucy","露西","Люси","ルーシー"],"maria":["Maria","玛丽亚","Мария","マリア"],"mark":["Mark","马克","Марк","マーク"],"marsha":["Marsha","玛莎","Марша","マーシャ"],"mary":["Mary","玛丽","Мэри","メアリー"],"matt":["Matt","马特","Мэтт","マット"],"matthew":["Matthew","马修","Мэтью","マシュー"],"max":["Max","马克斯","Макс","マックス"],"michael":["Michael","迈克尔","Майкл","マイケル"],"mike":["Mike","迈克","Майк","マイク"],"michelle":["Michelle","米歇尔","Мишель","ミシェル"],"nancy":["Nancy","南希","Нэнси","ナンシー"],"nick":["Nick","尼克","Ник","ニック"],"paul":["Paul","保罗","Пол","ポール"],"pete":["Pete","皮特","Пит","ピート"],"peter":["Peter","彼得","Питер","ピーター"],"rachel":["Rachel","蕾切尔","Рэйчел","レイチェル"],"richard":["Richard","理查德","Ричард","リチャード"],"robert":["Robert","罗伯特","Роберт","ロバート"],"ryan":["Ryan","瑞安","Райан","ライアン"],"sam":["Sam","萨姆","Сэм","サム"],"sara":["Sara","萨拉","Сара","サラ"],"sarah":["Sarah","萨拉","Сара","サラ"],"scott":["Scott","斯科特","Скотт","スコット"],"sophie":["Sophie","索菲","Софи","ソフィー"],"steve":["Steve","史蒂夫","Стив","スティーブ"],"steven":["Steven","史蒂文","Стивен","スティーブン"],"susan":["Susan","苏珊","Сьюзан","スーザン"],"ted":["Ted","泰德","Тед","テッド"],"thomas":["Thomas","托马斯","Томас","トーマス"],"tim":["Tim","蒂姆","Тим","ティム"],"tom":["Tom","汤姆","Том","トム"],"tommy":["Tommy","汤米","Томми","トミー"],"tony":["Tony","托尼","Тони","トニー"],"william":["William","威廉","Уильям","ウィリアム"]};
  const alsoCommon=new Set('bob frank harry jack mark matt max mike nick peter rose'.split(' '));
  const otherNames=new Set('abby amanda amber andrea angela ashley audrey barbara barney benny beth betty blake bonnie brad cameron carla carl carrie casey catherine cathy chad cindy claudia colin connie connor craig curtis dana debbie dennis diana diane diego donald donna doug dylan eddie elena ellen ellie ethan eva evan frankie freddy gina gloria gordon grace graham greg gwen harold ian jackie jamie janet jean jen jesse jess jill joan joey jonathan juan judy julia justin karen karl keith ken kenny kyle laura lauren leslie linda lloyd logan louis louise luke malcolm marco marie martin melissa mia megan mick mickey mitch nancy nate neil nicole nina nora olivia oscar owen paige pam patrick phil philip pierre rick ricky roger ron ronnie roy sally sandra sebastian seth shane shawn sid stanley stuart tara terry tina toby tracy trevor tyler vincent walt wayne wendy'.split(' '));
  function personalName(list,index,target,known) {
    const {word,key}=list[index];
    const introduction=['mr','mrs','miss','ms','dr','professor','hey','hello','hi','uncle','aunt','called','named'].includes(list[index-1]?.key);
    const capitalized=/^[A-Z][a-z]+$/.test(word);
    const person=own(speakers,key);
    if (person && (introduction || !alsoCommon.has(key) && (capitalized || !known))) {
      if (target==='es') return person[0]+' (nombre)';
      if (target==='it') return person[0]+' (nome)';
      return person[languageIndex[target]-1];
    }
    if (!known && (capitalized || !list.some(t=>/[A-Z]/.test(t.word))) && otherNames.has(key)) return sense(target,'name');
    return '';
  }
  function translatedWord(list,index,target) {
    const {word,key}=list[index],pack=V.pack(target);
    if (!pack) return {meaning:'',lemma:''};
    const {dictionary,preferred}=pack;
    const directMeaning=own(dictionary,key);
    const known=own(irregular,key)||own(forms,key);
    const base=roots(key).find(k=>own(dictionary,k));
    const type=nameAt(list,index);
    const focus=contextual(list,index,key,target);
    if (focus) return {meaning:focus,lemma:''};
    const person=personalName(list,index,target,directMeaning);
    if (person) return {meaning:person,lemma:''};
    if (/^[A-Z][a-z]/.test(word) && (type && !type.includes('زبان') || nameTag.test(entry(key)?.[0]||'')) &&
        !preferred.has(key) && !directMeaning) return {meaning:sense(target,'name'),lemma:''};
    // Prefer a known infinitive to an unrelated noun for an inflected verb.
    const useBase=base && (!directMeaning || known && !preferred.has(key) && !direct.has(key) &&
      (own(irregular,key) || preferred.has(base) && weakEndings.test(key)));
    let meaning=useBase?own(dictionary,base):directMeaning;
    if (!meaning && /^[a-z]$/.test(key)) meaning=sense(target,'letter')+' '+key.toUpperCase();
    const lemma=base && (useBase || known && !direct.has(key) && !key.endsWith("'s")) ? base : '';
    return {meaning:meaning||'',lemma};
  }
  function lookup(list,index,config=options) {
    const token=list[index];
    if (!token) return null;
    const {word,key}=token;
    const target=V.validTarget?.(config.target)?config.target:'fa';
    const numeric=/^\d[\d,.]*%?$/.test(key);
    const acronym=word.replaceAll('.','');
    const caps=own(acronyms,acronym);
    let meaning='',lemma='',ipa='';
    if (numeric) meaning=target==='fa'?digitString(word):word;
    else if (/^\d+(?:st|nd|rd|th)$/.test(key)) meaning=ordinal(key.slice(0,-2),target);
    else if (caps && !(['IT','US','AM'].includes(word) && list.length>1 && list.every(t=>t.word.toUpperCase()===t.word))) {
      meaning=sense(target,acronym==='USA'?'US':acronym,caps);
    } else {
      if (target!=='fa') {
        ({meaning,lemma}=translatedWord(list,index,target));
      } else {
        const row=entry(key);
        const stem=roots(key).find(k=>entry(k));
        const base=stem && entry(stem);
        const focus=nameAt(list,index)||contextual(list,index,key,target);
        const knownForm=own(irregular,key)||own(forms,key);
        const useBase=base && (!row || (base[2] && !row[2] && knownForm && !direct.has(key) && weakEndings.test(key)));
        const letter=/^[a-z]$/.test(key)?letters[key.charCodeAt(0)-97]+' (حرف انگلیسی)':'';
        meaning=focus || (useBase?base[0]:row?.[0]) || letter;
        if (base && (useBase || knownForm && !direct.has(key) && !focus) && !key.endsWith("'s")) lemma=stem;
        if (base && !row && key.endsWith("'s")) lemma=stem;
      }
      if (config.ipa) ipa=V.pronounce(key);
    }
    const phrase=config.phrases?phraseAt(list,index,target):null;
    const result={word,meaning,lemma,ipa,phrase,missing:!meaning,target};
    if (target==='fa') result.fa=meaning;
    return result;
  }
  Object.assign(V,{options,settings,tokens,normalize,roots,phraseAt,lookup});
})();
