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
      const data=tab==='AGENT_INFORMATION'?Array.from({length:5},(_,i)=>['PERSON '+i,'Short '+i,'']):tab==='BF 2026'?[['date','ELITE','','WEEK-CERT','PERSON 0',499]]:rows();
      return route.fulfill({contentType:'text/javascript',body:gviz(data)});
    });
    await context.route('https://drive.google.com/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="20"><rect width="100" height="20" fill="white"/></svg>'}));
    async function open(){
      const page=await context.newPage();
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.setContent('<main class="arena"><section class="scoreboard"></section><section class="competition"></section><section class="activity"></section><footer class="footer"><span id="mode-label"></span></footer></main>');
      await page.addStyleTag({path:path.join(root,'css/themes/raffle-ready.css')});
      for(const file of ['raffle-state.js','black-friday-view.js','vacation-raffle.js','raffle-ready.js'])await page.addScriptTag({path:path.join(root,'js',file)});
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
      assert.equal(await page.locator('#bf-current-rows tr').count(),count);
      assert.equal(await page.locator('#bf-steps span').count(),count);
    }
    await checkSlots(5);
    await page.waitForFunction(()=>RaffleReadyOverlay.isActive());
    assert.equal(await page.locator('.rr-person').count(),5);
    assert.equal(await page.locator('.rr-person p').first().textContent(),'CERT-41');
    await update(9,5,true,true);
    assert.equal(await page.evaluate(()=>BlackFridayFeed.getSnapshot().raffle.state),'COMPLETED');
    assert.equal(await page.evaluate(()=>RaffleReadyOverlay.isActive()),false);
    // Only Sheets advancing the active group advances the displayed raffle.
    await update(10,5);await checkSlots(5);
    assert.equal(await page.locator('.rr-person p').first().textContent(),'CERT-46');
    assert.match(await page.locator('.rr-subtitle').textContent(),/500 MXN/);
    await update(10,5,true,true);
    await update(11,3);await checkSlots(4);
    assert.equal(await page.locator('#bf-raffle-count').textContent(),'3/4');
    assert.equal(await page.evaluate(()=>RaffleReadyOverlay.isActive()),false);
    assert.equal(await page.locator('#bf-raffle-title').textContent(),'Rifa de snacks');
    assert.equal(await page.locator('#bf-current-rows tr').last().locator('td').nth(1).textContent(),'—');
    await update(11,4);await checkSlots(4);
    assert.equal(await page.locator('.rr-person').count(),4);
    assert.match(await page.locator('.rr-subtitle').textContent(),/Snacks/);
    assert.match(await page.locator('.rr-panel h2').textContent(),/SNACKS/);
    assert.equal(await page.locator('.rr-person p').first().textContent(),'CERT-51');
    assert.equal(await page.locator('.rr-lineup').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),4);
    assert.equal(await page.locator('.rr-silhouette').count(),4);
    fixtures.total=1000;await update(11,4);
    assert.equal(await page.locator('#bf-batch-label').textContent(),'Rifa #11');
    assert.equal(await page.locator('#bf-winner-rows tr').first().locator('td').nth(3).textContent(),'$500 Pesos');
    assert.deepEqual(await page.evaluate(()=>BlackFridayFeed.getSnapshot().tickets),[{name:'PERSON 0',sales:6,tickets:3}]);
    const restarted=await open();
    assert.equal(await restarted.page.locator('#bf-raffle-count').textContent(),'4/4');
    await restarted.page.close();
    await page.evaluate(()=>VacationRaffleView.show());
    await page.waitForTimeout(550);
    assert.equal(await page.evaluate(()=>RaffleReadyOverlay.isActive()),false);
    assert.equal(await page.locator('#vac-ticket-total').textContent(),'3');
    await page.evaluate(()=>BlackFridayView.show(true));
    await update(12,1);await checkSlots(4);
    assert.equal(await page.locator('#bf-raffle-count').textContent(),'1/4');
    assert.equal(await page.evaluate(()=>RaffleReadyOverlay.isActive()),false);
    await update(12,4,true,true);
    assert.equal(await page.evaluate(()=>RaffleReadyOverlay.isActive()),false);
    await update(13,4);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator('.rr-lineup').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
    assert.equal(await page.locator('.rr-photo').first().evaluate(el=>getComputedStyle(el).height),'100px');
    assert.deepEqual(errors,[]);
    console.log('PASS: cash 9/10 → snacks 11/12/13; explicit completion; 3/4 → READY; gaps/backlog do not advance groups; prizes/tickets unchanged; restart; 4-person desktop/mobile layouts.');
    await context.close();
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
