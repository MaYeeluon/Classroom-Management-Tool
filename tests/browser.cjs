require('node:fs').mkdirSync('screenshots',{recursive:true});
const {chromium}=require("playwright"),assert=require('node:assert/strict'),url=require("url").pathToFileURL(require('path').resolve('dist/index.html')).href;
(async()=>{let browser=await chromium.launch({channel:process.env.BROWSER||'msedge'});try{
const page=await browser.newPage({viewport:{width:1440,height:900},offline:true});page.setDefaultTimeout(2500);
let errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const click=a=>page.locator('[data-action="'+a+'"]').first().click(),state=()=>page.evaluate(()=>CA.storage.load(__CLASS_DATA__.classId,__CLASS_DATA__.termId).state)
await page.clock.setFixedTime(new Date(2026,11,15,10,18))
await page.goto(url);console.log(browser.version());await page.screenshot({path:'screenshots/check.png'})
assert.equal(await page.locator('.student-row').count(),48)
await click('student-add');await click('group-add');await click('undo');assert.equal((await state()).points.s01,1);assert.equal((await state()).groupPoints.g1,0)
await click('open-leave');await page.locator('[data-leave-id=s01]').check();await click('save-leave')
assert.deepEqual((await state()).onLeave,['s01'])
await click('draw');await page.waitForTimeout(1250);await click('draw');await page.waitForTimeout(1250)
let a=await state();assert.equal(new Set(a.drawn).size,2);assert.ok(!a.drawn.includes('s01'));console.log('draw ok')
await click('draw-add');await page.reload();await click('undo');assert.equal((await state()).points[a.lastDraw],0)
await click('open-backup')
let dl=page.waitForEvent('download');await click('export-backup');let file=await (await dl).path()
await click('close-panel');await click('group-add');await click('open-backup')
const input=page.locator('input[type=file]')
await input.setInputFiles('backup.example.json');await page.waitForSelector('.confirm')
await input.setInputFiles(file);await click('confirm-restore');await page.reload()
let b=await state();assert.deepEqual(b.drawn,a.drawn);assert.deepEqual(b.onLeave,a.onLeave);assert.deepEqual(b.groupPoints,a.groupPoints);assert.equal(b.revision,a.revision+4);console.log('download + restore ok')
await page.evaluate(s=>CA.storage.save(s),require('../backup.example.json').state);await page.reload()
await page.screenshot({path:'screenshots/scene.png'})
for(let [width,height] of [[1440,900],[1920,1080],[1366,768],[1024,768],[520,850],[390,844]]){
await page.setViewportSize({width,height})
const info=await page.evaluate(()=>[...document.querySelectorAll('.topbar,.roster-area,.draw-panel,.bottom-bar')].map(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]))
console.log(width,JSON.stringify(info))
if(width===1440)assert.equal(info[1][1],0)
}
await page.setViewportSize({width:1440,height:900})
await click('open-schedule');await click('tab-schedule');await click('close-panel')
await click('open-leave');await page.clock.setFixedTime(new Date(2026,11,16,8,1));await page.waitForTimeout(1150)
assert.equal((await state()).drawn.length,0);assert.equal((await state()).points.s13,12);assert.equal(await page.locator('.panel').count(),0)
await page.evaluate(()=>{const orig=CA.storage.save;CA.storage.save=()=>{CA.storage.save=orig;return {ok:false}}})
await click('group-add');await page.locator('dialog button').first().click();assert.equal((await state()).groupPoints.g1,19)
await page.evaluate(()=>localStorage.setItem(CA.storage.getStorageKey(__CLASS_DATA__.classId,__CLASS_DATA__.termId),'{bad'));await page.reload()
await page.getByText('仅本次使用',{exact:true}).click();await click('student-add')
assert.equal(await page.evaluate(()=>localStorage.getItem(CA.storage.getStorageKey(__CLASS_DATA__.classId,__CLASS_DATA__.termId))),'{bad')
await page.evaluate(()=>localStorage.clear());await page.reload();
await page.emulateMedia({reducedMotion:'reduce'});
await click('open-leave');await page.evaluate(()=>document.querySelectorAll('[data-leave-id]').forEach(cb=>cb.click()));await click('save-leave');
assert.equal((await state()).onLeave.length,48)
await click('open-leave');await page.locator('[data-leave-id=s01]').uncheck();await click('save-leave');await click('draw');assert.deepEqual((await state()).drawn,['s01'])
await click('draw-add');await click('next-round');assert.equal((await state()).points.s01,1);assert.deepEqual((await state()).drawn,[])
assert.deepEqual(errors,[]);console.log('PASS')
}finally{await browser.close()}})()
