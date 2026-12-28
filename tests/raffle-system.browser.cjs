const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const fixtures={
  number:9,count:5,completed:false,explicit:false,total:100,
  winners:[['WINNER','HISTORICAL PERSON','','OLD-CERT','','','$500 Pesos']]
};
const gviz=rows=>'google.visualization.Query.setResponse('+JSON.stringify({status:'ok',table:{rows:rows.map(row=>({c:row.map(v=>({v}))}))}})+');';
function rows(){
  const f=fixtures,start=f.number<=10?(f.number-1)*5+1:51+(f.number-11)*4;
  const meta={WEEKLY_SALES:101,WEEKLY_GOAL:100,WEEKLY_VOLUME:49953.66,FRIDAY_SALES:f.total,FRIDAY_VOLUME:24903.77,RAFFLE_NUMBER:f.number,FRIDAY_START:'2026-11-27',FRIDAY_END:'2026-11-30',WEEKLY_START:'2026-11-23',WEEKLY_END:'2026-11-29'};
  if(f.explicit)Object.assign(meta,{RAFFLE_GROUP_SIZE:f.number<=10?5:4,RAFFLE_PRIZE_TYPE:f.number<=10?'CASH':'SNACKS',RAFFLE_PARTICIPANT_COUNT:f.count,RAFFLE_COMPLETED:f.completed,RAFFLE_READY:!f.completed&&f.count===(f.number<=10?5:4)});
  return [['BF_FEED_V1'],...Object.entries(meta).map(([k,v])=>['META',k,'','',v]),...Array.from({length:f.count},(_,i)=>['CURRENT','PERSON '+i,'ELITE','CERT-'+(start+i)]),...f.winners,['TICKET','PERSON 0','','',6,'',3]];
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const context=await browser.newContext({viewport:{width:1920,height:1080}});
    await context.route('https://docs.google.com/**',route=>{
      const tab=new URL(route.request().url()).searchParams.get('sheet');
      const data=tab==='AGENT_INFORMATION'?Array.from({length:5},(_,i)=>['PERSON '+i,'Short '+i,'']):tab==='BF 2026'?Array.from({length:6},(_,i)=>['date','ELITE','','WEEK-CERT-'+i,'PERSON '+i,499]):rows();
      return route.fulfill({contentType:'text/javascript',body:gviz(data)});
    });
    await context.route('https://drive.google.com/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="20"><rect width="100" height="20" fill="white"/></svg>'}));
    async function open(){
      const page=await context.newPage();
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.setContent('<main class="arena"><section class="scoreboard"></section><section class="competition"></section><section class="activity"></section><footer class="footer"><span id="mode-label"></span></footer></main>');
      for(const css of ['Black_Friday.css']) await page.addStyleTag({path:path.join(root,'css/themes',css)});
      await page.addStyleTag({content:'[hidden]{display:none!important} .arena{height:1000px}'});
      await page.addScriptTag({path:path.join(root,'js/themes/Black_Friday.js')});
      await page.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'})));
      await page.waitForFunction(()=>BlackFridayFeed.getSnapshot());
      await page.evaluate(()=>BlackFridayView.show(true));
      return {page,errors};
    }
    const {page,errors}=await open();
    async function update(number,count,completed=false,explicit=false){
      Object.assign(fixtures,{number,count,completed,explicit});
      for(let attempt=0;attempt<20;attempt++) {
        await page.evaluate(()=>BlackFridayFeed.refresh());
        const snapshot=await page.evaluate(()=>BlackFridayFeed.getSnapshot());
        if(snapshot.raffleNumber===number && snapshot.current.length===count && snapshot.raffle.completed===completed) break;
        await page.waitForTimeout(100);
      }
      await page.waitForTimeout(550);
    }
    async function checkSlots(count){
      assert.equal(await page.locator('#bf-next-lineup .rr-person').count(),count);
      assert.match(await page.locator('#bf-raffle-rule').textContent(),new RegExp('/'+count+'$'));
    }
    await checkSlots(5);
    await page.waitForFunction(()=>!document.querySelector('#bf-next-ready').hidden);
    assert.equal(await page.locator('.rr-person').count(),5);
    assert.equal(await page.locator('.rr-person p').first().textContent(),'CERT-41');
    await update(9,5,true,true);
    assert.equal(await page.evaluate(()=>BlackFridayFeed.getSnapshot().raffle.state),'COMPLETED');
    assert.equal(await page.evaluate(()=>!document.querySelector('#bf-next-ready').hidden),false);
    // Only Sheets advancing the active group advances the displayed raffle.
    await update(10,5);await checkSlots(5);
    assert.equal(await page.locator('.rr-person p').first().textContent(),'CERT-46');
    assert.equal(await page.locator('#bf-prize').count(),0);
    await update(10,5,true,true);
    await update(11,3);await checkSlots(4);
    assert.equal(await page.locator('#bf-raffle-rule').textContent(),'Cada 4 ventas · 3/4');
    assert.equal(await page.evaluate(()=>!document.querySelector('#bf-next-ready').hidden),false);

    assert.equal(await page.locator('.rr-person h3').last().textContent(),'Próximo participante');
    await update(11,4);await checkSlots(4);
    assert.equal(await page.locator('.rr-person').count(),4);

    assert.match(await page.locator('#bf-next-ready').textContent(),/SNACKS/);
    assert.equal(await page.locator('.rr-person p').first().textContent(),'CERT-51');
    assert.equal(await page.locator('#bf-next-lineup').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
    assert.equal(await page.locator('#bf-next-lineup .rr-silhouette').count(),4);
    fixtures.total=1000;await update(11,4);
    assert.equal(await page.locator('#bf-batch-label').textContent(),'Rifa #11');
    assert.equal(await page.evaluate(()=>BlackFridayFeed.getSnapshot().winners[0].prize),'$500 Pesos');
    assert.equal(await page.locator('.bf-winners').count(),0);
    assert.equal(await page.locator('#raffle-ready-overlay').count(),0);
    assert.deepEqual(await page.evaluate(()=>BlackFridayFeed.getSnapshot().tickets),[{name:'PERSON 0',sales:6,tickets:3}]);
    const restarted=await open();
    assert.equal(await restarted.page.locator('#bf-raffle-rule').textContent(),'Cada 4 ventas · 4/4');
    await restarted.page.close();
    await page.evaluate(()=>VacationRaffleView.show());
    await page.waitForTimeout(550);
    assert.equal(await page.locator('#vac-ticket-total').textContent(),'3');
    assert.equal(await page.locator('.vac-rules').count(),0);
    assert.equal(await page.locator('#vacation-view').evaluate(el=>el.classList.contains('goal-reached')),true);
    assert.match(await page.locator('#vac-congratulations').textContent(),/Felicidades/);
    await page.evaluate(()=>BlackFridayView.show(true));
    await update(12,1);await checkSlots(4);
    assert.equal(await page.locator('#bf-raffle-rule').textContent(),'Cada 4 ventas · 1/4');
    assert.equal(await page.evaluate(()=>!document.querySelector('#bf-next-ready').hidden),false);
    await update(12,4,true,true);
    assert.equal(await page.evaluate(()=>!document.querySelector('#bf-next-ready').hidden),false);
    await update(13,4);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator('#bf-next-lineup').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
    assert.equal(await page.locator('.rr-photo').first().evaluate(el=>getComputedStyle(el).height),'100px');
    assert.deepEqual(errors,[]);
    console.log('PASS: cash 9/10 → snacks 11/12/13; explicit completion; 3/4 → READY; gaps/backlog do not advance groups; prizes/tickets unchanged; restart; inline READY banner, full-width celebration tickets, and desktop/mobile layouts.');
    // Render the actual application with all stylesheet layers at TV and phone sizes.
    const fs=require('node:fs');
    await context.route('http://dashboard.test/**',route=>{
      const pathname=new URL(route.request().url()).pathname;
      const file=path.join(root,pathname==='/'?'index.html':pathname);
      try{
        let body=fs.readFileSync(file);
        // Exercise the archived seasonal bundle explicitly; production index is daily-only.
        if(file.endsWith('index.html')) body=body.toString().replace('./css/new-sale.css?v=1','./css/themes/Black_Friday.css?v=1').replace('./js/new-sale.js?v=1','./js/themes/Black_Friday.js?v=1');
        return route.fulfill({body,contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'text/html'});
      }
      catch(_){return route.fulfill({status:404,body:''});}
    });
    const visual=await context.newPage();
    const visualErrors=[];visual.on("pageerror",error=>visualErrors.push(error.message));
    await visual.goto('http://dashboard.test/?slide=black-friday');
    await visual.waitForFunction(()=>document.querySelectorAll('#bf-next-lineup .rr-person').length===4);
    assert.equal(await visual.locator('#new-sale-overlay').count(),1);
    assert.equal(await visual.evaluate(()=>DashboardRotation.isAutomatic()),true);
    await visual.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'})));
    assert.equal(await visual.evaluate(()=>DashboardRotation.isAutomatic()),false);
    // Manual navigation stops autoplay; choose recap directly for stable layout checks.
    await visual.evaluate(()=>BlackFridayView.show(true));
    await visual.waitForTimeout(400);
    assert.equal(await visual.locator('#bf-top-bookers .bf-booker').count(),5);
    await visual.waitForFunction(()=>document.querySelectorAll('.bf-booker-photo svg').length===5);
    assert.equal(await visual.locator('#bf-prize').count(),0);
    const portrait=await visual.locator('.bf-booker-portrait').first().boundingBox();
    const head=await visual.locator('.bf-booker-photo svg circle').first().boundingBox();
    assert(head.y>=portrait.y && head.y+head.height<=portrait.y+portrait.height);
    assert.equal(await visual.locator('#bf-week-note').evaluate(el=>getComputedStyle(el).textAlign),'center');
    assert.equal(await visual.locator('#raffle-ready-overlay').count(),0);
    assert.equal(await visual.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await visual.screenshot({path:'/tmp/weekly-recap-desktop.png'});
    await visual.evaluate(()=>VacationRaffleView.show());
    await visual.waitForTimeout(200);
    const widths=await visual.evaluate(()=>({list:document.querySelector('.vac-tickets').getBoundingClientRect().width,view:document.querySelector('#vacation-view').getBoundingClientRect().width}));
    assert(Math.abs(widths.list-widths.view)<4);
    assert.equal(await visual.locator('.vac-rules').count(),0);
    await visual.screenshot({path:'/tmp/tickets-celebration-desktop.png'});
    await visual.setViewportSize({width:390,height:844});
    await visual.evaluate(()=>BlackFridayView.show(true));
    await visual.waitForTimeout(250);
    assert.equal(await visual.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await visual.screenshot({path:'/tmp/weekly-recap-mobile.png',fullPage:true});
    assert.deepEqual(visualErrors,[]);
    await visual.close();
    await context.close();
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
