require('node:fs').mkdirSync('screenshots',{recursive:true});
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
(async()=>{const browser=await chromium.launch({channel:'msedge'});const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'classroom-'));const file=path.join(dir,'60.html')
try{
const data=require('../data/class.json');for(let i=49;i<=60;i++)data.students.push({name:'测试'+i,id:'s'+i,groupId:'g'+Math.ceil(i/6)})
data.groups.push({id:'g9',name:'第九组'},{id:'g10',name:'第十组'})
const html=fs.readFileSync('dist/index.html','utf8').replace(/window\.__CLASS_DATA__ = .*?;\n/,'window.__CLASS_DATA__ = '+JSON.stringify(data)+';\n')
fs.writeFileSync(file,html)
const page=await browser.newPage({offline:true,viewport:{width:1152,height:720},deviceScaleFactor:1.25,hasTouch:true})
await page.goto(require('url').pathToFileURL(file).href)
assert.equal(await page.locator('.student-row').count(),60)
await page.tap('.student-add[data-student-id=s60]');await page.reload();assert.equal(await page.locator('[data-student-id=s60] .student-score').textContent(),'1')
await page.locator('.student-add[data-student-id=s60]').scrollIntoViewIfNeeded()
await page.screenshot({path:'screenshots/60.png'})
console.log('60 students, touch simulation, reload OK')
}finally{await browser.close();if(fs.existsSync(file))fs.unlinkSync(file);fs.rmdirSync(dir)}})()
