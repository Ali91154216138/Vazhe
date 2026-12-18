(() => {
  'use strict';
  const V=globalThis.Vazhe, $=selector=>document.querySelector(selector);
  const installed=['chrome-extension:','moz-extension:'].includes(location.protocol) && !!V.api?.storage?.local;
  let browser=location.protocol==='moz-extension:' || /Firefox\//.test(navigator.userAgent)?'firefox':
    (/Edg\//.test(navigator.userAgent)?'edge':'chrome');
  const addresses={chrome:'chrome://extensions',edge:'edge://extensions',firefox:'about:debugging#/runtime/this-firefox'};
  const isFile=location.protocol==='file:';
  const local=installed ? V.api.storage.local : null;
  const strings={};
  for(const el of document.querySelectorAll('[data-text]')) strings[el.dataset.text]=el.textContent;
  const en={...strings,url:'Copy the extensions address',path:'Folder path copied',address:'Address copied',error:'Please enter at least one English word.',prev:'Previous caption',next:'Next caption',sample:'Use the left and right arrows to explore words.',words:'words',phrases:'phrases',customCaption:'Custom',openButton:'Open YouTube',close:'Close editor'};
  const fa={
    leitner:'چگونه با لایتنر مرور کنم؟',quick:'راهنمای تصویری نصب',plain:'راهنمای متنی',
    leitnerBody:'ستارهٔ واژه را بزنید یا برای ذخیره بدون توقف، Alt را نگه دارید و روی واژه کلیک کنید. در «لایتنر ← واژه‌های من ← سخت» روی واژه بزنید تا مثال‌ها را ببینید یا «مرور» را انتخاب کنید. انگلیسی روزمره با ۲٬۰۰۰ واژه آغاز می‌شود. می‌توانید هر ۲٬۸۰۹ واژه را جست‌وجو و بقیه را هر زمان که خواستید اضافه کنید.',
    translate:'ترجمه به',change:'چگونه زبان ترجمه را عوض کنم؟',translationCredits:'منابع و مجوزهای ترجمه',
    changeBody:'از قسمت «ترجمه به» در همین صفحه یا نوار ابزار، فارسی، اسپانیایی، ایتالیایی، چینی ساده‌شده، روسی یا ژاپنی را انتخاب کنید. زیرنویس یوتیوب را روی انگلیسی بگذارید. دکمهٔ English یا فارسی فقط زبان منو را تغییر می‌دهد. پیش از نصب، تغییر زبان فقط در همین نمونه اعمال می‌شود.',
    open:'باز کردن یوتیوب',title:'زیرنویس انگلیسی،',accent:'شش زبان',subtitle:'برای دیدن معنی، نشانگر را روی واژه ببرید. برای شنیدن آن در ویدیوهای کوتاه، روی واژه کلیک کنید.',
    custom:'جملهٔ خودتان را امتحان کنید',inputLabel:'یک جملهٔ کوتاه انگلیسی بنویسید',try:'نمایش',close:'بستن ویرایشگر',
    setup:'نصب واژه',step1:'صفحهٔ افزونه‌ها را باز کنید',step1body:'این نشانی را در نوار نشانی مرورگر وارد کنید و کلید Enter را بزنید.',
    step2:'پوشهٔ Vazhe را انتخاب کنید',step2body:'گزینهٔ Developer mode را روشن کنید، روی Load unpacked بزنید و پوشه‌ای را انتخاب کنید که فایل manifest.json در آن است.',
    copy:'کپی مسیر پوشه',step3:'زیرنویس انگلیسی را فعال کنید',step3body:'یوتیوب را دوباره بارگذاری کنید. روی CC بزنید و از بخش زیرنویس در تنظیمات، انگلیسی را انتخاب کنید. نشانگر را برای دیدن معنی روی واژه ببرید و برای دیدن مثال کلیک کنید.',
    usage:'روش استفاده در یوتیوب',watch:'ویدیویی با زیرنویس باز کنید',watchBody:'اگر هنگام نصب واژه، صفحهٔ یوتیوب باز بوده است، آن را دوباره بارگذاری کنید.',
    ccBody:'روی CC بزنید. در بخش Subtitles/CC از تنظیمات ویدیو، انگلیسی یا زیرنویس خودکار انگلیسی را انتخاب کنید.',
    point:'دیدن معنی و شنیدن مثال',pointBody:'نشانگر را روی واژه ببرید و برای دیدن مثال‌ها کلیک کنید. جمله‌ای را پخش کنید، سرعت را کم کنید یا روی واژهٔ دیگری بزنید. برای بازگشت، Esc را بزنید.',
    clips:'مثال‌های ویدیویی چطور کار می‌کنند؟',
    clipBody:'روی واژه‌ای در زیرنویس کلیک کنید تا یوتیوب مکث کند. جمله‌ای را از فهرست انتخاب کنید و به واژهٔ مشخص‌شده گوش دهید. با دکمهٔ پخش جمله را دوباره بشنوید، با فلش‌ها مثال را عوض کنید و با دکمهٔ ۱× سرعت را تغییر دهید. برای دیدن معنی واژه‌های دیگر نشانگر را روی آن‌ها ببرید و برای شنیدن مثال کلیک کنید. با × یا Esc برگردید. اگر خودتان ویدیو را متوقف کرده باشید، همان‌طور می‌ماند.',
    clipSource:'فهرست مثال‌ها از مجموعه‌ای از ویدیوهای زیرنویس‌دار روی دستگاه شما تهیه می‌شود. تعداد مثال‌ها برای هر واژه متفاوت است. شکل‌های دیگر واژه جداگانه مشخص می‌شوند. سه‌نقطه یعنی فقط بخشی از جمله پخش می‌شود. زمان‌بندی از زیرنویس یا تشخیص گفتار به دست آمده و گاهی کمی خطا دارد. برای پخش، اتصال اینترنت به سایت ناشر لازم است. اگر ویدیویی در دسترس نبود، مثال دیگری را امتحان کنید. با انتخاب پیوند YouGlish، آن واژه به وب‌سایت دیگری فرستاده می‌شود.',
    clipCredit:'منابع و مجوزهای ویدیوها',
    pin:'انتخاب زبان ترجمه',pinBody:'واژه را از نوار ابزار باز کنید و از قسمت «ترجمه به» زبان را انتخاب کنید. اندازهٔ متن، نمایش تلفظ و توقف ویدیو را هم می‌توانید تنظیم کنید.',
    disabled:'واژه خاموش است. برای استفاده در یوتیوب آن را از نوار ابزار روشن کنید.',
    help:'چرا ترجمه ظاهر نمی‌شود؟',helpBody:'مطمئن شوید که واژه روشن است. صفحه را دوباره بارگذاری کنید و بررسی کنید که با زدن CC متن انگلیسی نمایش داده شود. نوشته‌های روی خود تصویر و زیرنویس پنجرهٔ تصویر در تصویر قابل خواندن نیستند. برخی نام‌ها و واژه‌های نادر در واژه‌نامه نیستند.',
    tips:'چطور ویدیو را روی واژه نگه دارم یا اندازهٔ متن را تغییر دهم؟',tipsBody:'از منوی افزونه‌های مرورگر، واژه را انتخاب کنید. با روشن کردن گزینهٔ توقف، ویدیو روی واژه مکث می‌کند و تنها اگر افزونه آن را متوقف کرده باشد، با کنار رفتن نشانگر پخش می‌شود. با دکمه‌های − و + اندازهٔ متن را تغییر دهید. نمایش معنی عبارت‌ها و آوانویسی تلفظ هم قابل تنظیم است.',
    privacy:'ترجمه‌ها چگونه تهیه می‌شوند؟',privacyBody:'واژه معنی کلمات را در واژه‌نامه‌ای روی دستگاهتان پیدا می‌کند. گاهی چند معنی، شکل پایهٔ واژه یا معنی یک عبارت هم نمایش داده می‌شود. معنی درست به جمله بستگی دارد. آوانویسی IPA در صورت وجود، یک تلفظ تقریبی آمریکایی را نشان می‌دهد. تنظیمات در همین مرورگر ذخیره می‌شوند. واژه هیچ کلمه یا زیرنویسی را به سرویس ترجمه نمی‌فرستد و سابقهٔ جست‌وجو نگه نمی‌دارد.',
    private:'واژه‌نامهٔ آفلاین · بدون نیاز به حساب کاربری',sources:'منابع و مجوزهای واژه‌نامه',manual:'برای کپی کردن Ctrl+C را بزنید',
    path:'مسیر پوشه کپی شد',url:'کپی نشانی صفحهٔ افزونه‌های مرورگر',address:'نشانی کپی شد',error:'دست‌کم یک واژهٔ انگلیسی بنویسید.',prev:'زیرنویس قبلی',next:'زیرنویس بعدی',sample:'با کلیدهای جهت چپ و راست واژه‌ها را مرور کنید.',words:'واژه',phrases:'عبارت',customCaption:'دلخواه'
  };
  Object.assign(fa,{
    enabledSites:'سایت‌های فعال‌شده',
    usage:'تماشا و تمرین',hardList:'واژه‌های سخت',fullFa:'چگونه زیرنویس کامل فارسی را اضافه کنم؟',
    fullBody:'واژه را در نوار ابزار باز کنید. در بخش «زیرنویس»، گزینهٔ «زیرنویس کامل فارسی» را روشن کنید. زیرنویس انگلیسی ویدیو را فعال کنید. متن فارسی را با ماوس بکشید یا پس از انتخاب، با کلیدهای جهت‌نما جابه‌جا کنید. برای بازگشت به جای اول دوبار کلیک کنید، کلید Home را بزنید یا «جای اولیه» را انتخاب کنید. اندازهٔ متن را با نوار لغزنده تنظیم کنید. زبان ترجمهٔ تک‌واژه‌ها مستقل است.',
    lineModel:'مدل ترجمهٔ انگلیسی به فارسی روی دستگاه شما اجرا می‌شود. ترجمهٔ اولین جمله ممکن است چند ثانیه طول بکشد. ترجمهٔ ماشینی ممکن است در برگردان اصطلاح‌ها و جمله‌های ناقص، به‌ویژه در زیرنویس خودکار و زنده، اشتباه کند.',
    modelCredit:'مدل آفلاین و مجوز آن',savedTitle:'چگونه یک واژهٔ سخت را ذخیره کنم؟',
    savedBody:'روی واژه‌ای در زیرنویس انگلیسی کلیک کنید و ستارهٔ کنار آن را بزنید. از نوار ابزار «واژه‌های سخت» را باز کنید. می‌توانید واژه‌ها را جست‌وجو یا مرتب کنید. برای دیدن نمونه‌های مختلف روی هر واژه کلیک کنید یا «واژهٔ تصادفی» را بزنید. با کلیک دوباره روی ستاره می‌توانید آن واژه را حذف کنید. امکان برگرداندن حذف در فهرست وجود دارد.',
    savedPrivacy:'خروجی فهرست شامل واژه‌ها و تاریخ ذخیره است. لایتنر معنی فارسی، جمله، پیوند، زمان و سابقهٔ مرور را جداگانه و محلی نگه می‌دارد. برداشتن ستاره کارت را حذف نمی‌کند. برای ویرایش یا حذف کارت پس از نمایش معنی، مداد را بزنید. پیش از حذف افزونه از منوی ⋯ لایتنر خروجی بگیرید و فایل را خصوصی نگه دارید.',
    otherTitle:'آیا واژه در سایت‌های دیگر هم کار می‌کند؟',
    otherBody:'بله. صفحهٔ ویدیو را باز کنید و در نوار ابزار روی «واژه» بزنید. «فعال‌سازی» را انتخاب کنید و به افزونه اجازهٔ دسترسی به آن سایت را بدهید. زیرنویس انگلیسی را روشن کنید. با «غیرفعال‌سازی» دسترسی به سایت لغو می‌شود. یوتیوب به فعال‌سازی جداگانه نیازی ندارد.',
    otherPlayer:'در HDRezka یا دیگر پخش‌کننده‌های PlayerJS از منوی CC گزینهٔ English را انتخاب کنید و منتظر شروع گفت‌وگو بمانید. برای بررسی وضعیت زیرنویس، واژه را باز کنید. اگر در منوی سایت‌ها پخش‌کنندهٔ جداگانه‌ای وجود دارد، به سایت آن هم اجازهٔ دسترسی بدهید.',
    otherPick:'اگر معنی واژه ظاهر نشد، هنگام نمایش یک سطر انگلیسی ویدیو را متوقف کنید. در «ابزار زیرنویس» روی «انتخاب یک سطر» و بعد روی زیرنویس مشخص‌شده کلیک کنید. با Esc می‌توانید انصراف دهید. جای سطر در این سایت ذخیره می‌شود. برای پاک کردن این انتخاب «تشخیص خودکار» را بزنید.',
    otherFile:'اگر گزینهٔ «استفاده از زیرنویس انگلیسی پخش‌کننده» وجود دارد، با آن می‌توانید متن قابل کلیک داشته باشید. یا فایل انگلیسی SRT یا VTT تا ۲ مگابایت را باز کنید. اگر متن زود ظاهر می‌شود، تأخیر را نیم ثانیه بیشتر و اگر دیر ظاهر می‌شود، نیم ثانیه کمتر کنید. فایل روی دستگاه شما می‌ماند و با بارگذاری دوبارهٔ صفحه از حافظه پاک می‌شود.',
    otherLimits:'برای زیرنویس چسبیده به تصویر به متن زمان‌بندی‌شده یا فایل جداگانه نیاز دارید. بعضی پخش‌کننده‌های محافظت‌شده و پنجره‌های تصویر در تصویر به ویدیو دسترسی نمی‌دهند. واژه از صفحه فیلم نمی‌گیرد.',
    mixTitle:'چگونه مثال‌های متنوع‌تری ببینم؟',mixBody:'برای تغییر ترتیب روی «تصادفی» بزنید، نوع ویدیو را انتخاب کنید یا فهرست را به پایین بکشید. اولویت با ویدیوهای متفاوت است. برای واژه‌های پرکاربرد صدها مثال وجود دارد. ممکن است واژه‌های کمیاب مثال اندکی داشته باشند یا اصلاً مثالی نداشته باشند. پیوند اختیاری YouGlish جست‌وجو را خارج از افزونه انجام می‌دهد.'
  });
  const samples=[
    ['The mountains look beautiful today.','beautiful'],
    ['Never give up on your dreams.','give'],
    ['We walked along the river bank.','bank'],
    ['I’m looking forward to the journey.','looking'],
    ['You can figure it out.','figure'],
    ['She took a picture of the sunset.','sunset']
  ];
  const sample=$('#sentence'), preview=$('#demo'), tip=new V.Bubble();
  let options={...V.options}, mode='en', t=en, current=0, currentWord=0, currentText=samples[0][0];
  let parsed=[], cleared=false, statusTimer;
  if(installed)V.previewCaptions=preview;
  const engine=new V.CaptionHover(options);
  V.onLineMove=()=>{if(tip.visible)requestAnimationFrame(()=>showHint());};
  const num=n=>n.toLocaleString(mode==='fa'?'fa-IR':'en-US');
  $('#usage').hidden=!installed;$('#install').hidden=installed;
  const management=$('#siteManager').closest('details');
  let siteGeneration=0,siteLayout='';
  async function showSites(){
    if(!local || !management.open)return;
    const generation=++siteGeneration;
    try{
      const keys=local.getKeys?await local.getKeys():Object.keys(await local.get(null));
      if(generation!==siteGeneration)return;
      const origins=keys.filter(k=>/^site:https?:\/\/[^/]+\/\*$/.test(k)).map(k=>k.slice(5)).sort();
      // A permission removal and the storage event can report the same
      // update. Preserve the remaining controls, including focus, on repeats.
      const layout=JSON.stringify([mode,...origins]);
      if(siteLayout===layout)return;
      siteLayout=layout;
      $('#enabledSites').replaceChildren();
      $('#siteManager').hidden=!origins.length;
      for(const origin of origins){
        const row=document.createElement('li'),name=document.createElement('bdi'),button=document.createElement('button');
        name.dir='ltr';name.textContent=origin.slice(0,-2);
        button.type='button';
        button.textContent=mode==='fa'?'غیرفعال‌سازی':'Disable';
        button.setAttribute('aria-label',button.textContent+' '+name.textContent);
        button.addEventListener('click',async()=>{
          button.disabled=true;
          try{
            const reply=await V.api.runtime.sendMessage({type:'vazhe:site',origin,on:false});
            if(!reply?.ok)throw new Error();
            showSites();
          }catch{
            button.disabled=false;
            button.textContent=mode==='fa'?'تلاش دوباره':'Try again';
          }
        });
        row.append(name,button);$('#enabledSites').append(row);
      }
    }catch{siteLayout='';$('#siteManager').hidden=true;}
  }
  management.addEventListener('toggle',showSites);
  $('#copy-path').hidden=!isFile;

  function hideHint(){
    cleared=true;
    if (tip.visible) tip.hide();
  }
  function showHint(force=false) {
    if (!V.ready(options.target)) {tip.hide();return;}
    if ((!force && cleared) || !parsed.length || !sample.firstChild || engine.previous || engine.dialog) return;
    const token=parsed[currentWord],range=new Range();
    range.setStart(sample.firstChild,token.start);range.setEnd(sample.firstChild,token.end);
    const word=range.getBoundingClientRect(),block=$('.caption-window').getBoundingClientRect();
    if (word.top<10 || word.bottom>window.innerHeight-6 || word.width<1) {tip.hide();return;}
    const data=V.lookup(parsed,currentWord,options);
    tip.show(data,{word,block},options);
    sample.setAttribute('aria-description',data.word+' — '+(data.meaning||V.miss(options.target)));
  }
  function fill(text,highlight) {
    engine.reset();tip.hide();
    currentText=text;
    sample.textContent=text;
    sample.setAttribute('aria-label',text+' '+t.sample);
    parsed=V.tokens(text);
    currentWord=Math.max(0,parsed.findIndex(token=>token.key===highlight));
    cleared=false;
    displayCount();
    requestAnimationFrame(()=>showHint());
  }
  function displayCount() {
    $('#count').textContent=current===-1?t.customCaption:num(current+1)+' / '+num(samples.length);
  }
  function step(amount) {
    current=current===-1 ? (amount>0?0:samples.length-1) : (current+amount+samples.length)%samples.length;
    fill(...samples[current]);
  }
  function platform() {
    const rtl=mode==='fa';
    const browserName={chrome:'Chrome',edge:'Edge',firefox:'Firefox'}[browser];
    for (const button of document.querySelectorAll('[data-browser]')) button.setAttribute('aria-pressed',String(button.dataset.browser===browser));
    $('#copy-url code').textContent=addresses[browser];
    $('[data-text="step1body"]').textContent=rtl?'این نشانی را در نوار نشانی '+browserName+' وارد کنید و کلید Enter را بزنید.':'Paste this address into the '+browserName+' address bar and press Enter.';
    $('[data-text="step2"]').textContent=browser==='firefox'?(rtl?'بارگذاری موقت در فایرفاکس':'Load the Firefox package'):t.step2;
    $('[data-text="step2body"]').textContent=browser==='firefox'?(rtl?
      'روی Load Temporary Add-on بزنید و فایل Vazhe-Firefox.zip را انتخاب کنید. پس از راه‌اندازی مجدد فایرفاکس باید این کار را تکرار کنید.':
      'Choose Load Temporary Add-on, then select Vazhe-Firefox.zip. Repeat after restarting Firefox. Mozilla requires signing for permanent installation.'):t.step2body;
    $('#copy-path').hidden=!isFile || browser==='firefox';
  }
  for (const button of document.querySelectorAll('[data-browser]')) button.addEventListener('click',()=>{browser=button.dataset.browser;platform();});
  function totals() {
    const count=options.target==='fa' ? V.metadata.words : Object.keys(V.pack(options.target)?.dictionary||{}).length;
    $('#totals').textContent=count?num(count)+' '+t.words+'  ·  '+num(V.metadata.phrases)+' '+t.phrases:'';
  }
  function render() {
    mode=options.ui;t=mode==='fa'?fa:en;
    showSites();
    document.documentElement.lang=mode;
    document.documentElement.dir=mode==='fa'?'rtl':'ltr';
    $('#switch-text').textContent=mode==='fa'?'English':'فارسی';
    $('#switch-text').lang=mode==='fa'?'en':'fa';
    for(const el of document.querySelectorAll('[data-text]')) el.textContent=t[el.dataset.text];
    if(!options.examples) $('[data-text="subtitle"]').textContent=mode==='fa'
      ? 'برای دیدن معنی، نشانگر را روی واژه ببرید. برای مثال‌های ویدیویی، گزینهٔ مربوط به کلیک را در نوار ابزار روشن کنید.'
      : 'Hover over a word for its meaning. Turn on “Click to watch or save” in the toolbar to hear clips.';
    $('#practiceFa').textContent=mode==='fa'?(options.subtitles?'پنهان کردن فارسی':'نمایش زیرنویس فارسی'):(options.subtitles?'Hide Farsi line':'Show Farsi line');
    $('#practiceFa').setAttribute('aria-pressed',String(options.subtitles));
    if(!$('#custom').hidden) $('#own span').textContent=t.close;
    $('#prev').setAttribute('aria-label',t.prev);
    $('#next').setAttribute('aria-label',t.next);
    $('#copy-url').setAttribute('aria-label',t.url);
    $('#copy-url').title=t.url;
    V.languageMenu($('#target'),options);
    if(!installed)platform();
    const selected=options.target;
    if(!V.ready(selected)){
      tip.hide();
      V.loadTarget(selected).then(ok=>{
        if (options.target!==selected)return;
        if(ok){totals();showHint();}
        else{
          $('#status').hidden=false;
          $('#status').textContent=mode==='fa'?'واژه‌نامه بارگذاری نشد. دوباره تلاش کنید.':'Dictionary unavailable. Reopen the guide.';
        }
      });
    }
    totals();
    $('#disabled').hidden=options.enabled;
    $('#error').textContent=t.error;
    engine.configure({...options,enabled:true,pause:false});
    displayCount();
    sample.setAttribute('aria-label',currentText+' '+t.sample);
    requestAnimationFrame(()=>showHint());
  }
  async function copy(value,message) {
    try {
      await navigator.clipboard.writeText(value);
      const status=$('#status');
      status.textContent=message;status.hidden=false;$('#fallback').hidden=true;
      clearTimeout(statusTimer);
      statusTimer=setTimeout(()=>{status.hidden=true},2000);
    } catch {
      $('#fallback').hidden=false;
      const input=$('#manual-copy');input.value=value;input.focus();input.select();
    }
  }
  $('#copy-url').addEventListener('click',()=>copy(addresses[browser],t.address));
  $('#copy-path').addEventListener('click',()=>{
    let folder=decodeURIComponent(new URL('.',location.href).pathname).replace(/\/$/,'');
    if (/^\/[a-z]:\//i.test(folder)) folder=folder.slice(1).replaceAll('/','\\');
    else if (location.hostname) folder='\\\\'+location.hostname+folder.replaceAll('/','\\');
    copy(folder,t.path);
  });
  $('#target').addEventListener('change',e=>{
    if (!V.validTarget(e.target.value))return;
    options.target=e.target.value;
    cleared=false;
    render();
    if (local) local.set({target:options.target}).catch(()=>{});
  });
  $('#locale').addEventListener('click',()=>{
    options.ui=mode==='fa'?'en':'fa';
    render();
    if (local) local.set({ui:options.ui}).catch(()=>{});
  });
  $('#next').addEventListener('click',()=>step(1));
  $('#prev').addEventListener('click',()=>step(-1));
  $('#own').addEventListener('click',()=>{
    const form=$('#custom');
    form.hidden=!form.hidden;
    $('#own').setAttribute('aria-expanded',String(!form.hidden));
    $('#own span').textContent=form.hidden?t.custom:t.close;
    if(!form.hidden) $('#input').focus();
  });
  $('#custom').addEventListener('submit',event=>{
    event.preventDefault();
    const text=$('#input').value.replace(/\s+/g,' ').trim();
    $('#error').hidden=V.tokens(text).some(t=>/[A-Za-z]/.test(t.key));
    if(!$('#error').hidden) return;
    current=-1;
    const focus=V.tokens(text).find(t=>t.word.length>=5) || V.tokens(text)[0];
    fill(text,focus.key);sample.setAttribute('aria-label',text+' '+t.sample);
    preview.scrollIntoView({block:'nearest',behavior:'instant'});
  });
  for (const ev of ['pointermove','pointerover']) {
    window.addEventListener(ev,e=>{if (e.target.closest?.('.caption-window')) hideHint()},true);
  }
  sample.addEventListener('keydown',e=>{
    if (e.key==='Enter' && options.examples) {
      hideHint();
      engine.open(preview,V.lookup(parsed,currentWord,options),{tokens:parsed,index:currentWord,line:currentText});
      return;
    }
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();engine.reset();
    currentWord=(currentWord+(e.key==='ArrowLeft'?-1:1)+parsed.length)%parsed.length;
    cleared=false;showHint(true);
  });
  sample.addEventListener('focus',()=>{if (sample.matches(':focus-visible')) {cleared=false;showHint(true);}});
  window.addEventListener('keydown',e=>{if (e.key==='Escape')hideHint()});
  window.addEventListener('resize',()=>showHint());
  window.addEventListener('scroll',()=>showHint(),{passive:true});
  new ResizeObserver(()=>showHint()).observe(preview);
  $('#practiceFa').addEventListener('click',()=>local?.set({subtitles:!options.subtitles}));
  if (installed) V.api.storage.onChanged.addListener((changes,area)=>{
    if(area==='local' && Object.keys(changes).some(k=>k.startsWith('site:')))showSites();
    if(area!=='local'||!Object.keys(changes).some(key=>Object.hasOwn(V.options,key))) return;
    for(const name of Object.keys(V.options))if(changes[name])options[name]=changes[name].newValue;
    if (changes.target)cleared=false;
    options=V.settings(options);render();
  });
  (async()=>{
    if (local) options=V.settings(await local.get(V.options).catch(()=>V.options));
    fill(...samples[0]);render();
    await Promise.all([document.fonts.ready,V.loadTarget(options.target)]);showHint();
    const requested=location.hash.match(/^#clips-(the|sky|is|beautiful)$/i)?.[1];
    if(requested && options.enabled && options.examples) {
      const tokens=V.tokens('The sky is beautiful.');
      hideHint();
      const index=tokens.findIndex(t=>t.key===requested);
      engine.open(preview,V.lookup(tokens,index,options),{tokens,index,line:'The sky is beautiful.'});
    }
  })();
})();
