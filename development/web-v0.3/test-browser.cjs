'use strict';
// Checkpoint 06 — automated Chromium smoke tests for the isolated Web v0.3 UI.
// Requires npm install --no-save playwright and npx playwright install chromium.
const assert=require('node:assert/strict');
const path=require('node:path'),{spawn}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:18766/';
const {build}=require('./build.cjs');
const preview=build();
// Run the copied static server directly so the CI test can terminate it reliably.
const server=spawn(process.execPath,[path.join(preview.target,'server.cjs'),'--no-open'],{
 cwd:preview.target,env:{...process.env,TENSOR_PORT:'18766'},stdio:['ignore','pipe','pipe']
});
let serverOutput='';
for(const pipe of [server.stdout,server.stderr])pipe.on('data',chunk=>serverOutput+=String(chunk));
async function awaitServer(){
 for(let i=0;i<100;i++){
  if(server.exitCode!==null)throw Error('Preview server terminated: '+serverOutput);
  try{const res=await fetch(base);if(res.ok)return;}catch{}
  await new Promise(resolve=>setTimeout(resolve,150));
 }
 throw Error('Preview server failed to start: '+serverOutput);
}
(async()=>{
 let browser;
 try{
  await awaitServer();
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1365,height:850}});
  const page=await context.newPage();
  const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('.v03-actions').waitFor({timeout:15000});
  assert.equal(await page.title(),'Tensoria Web v0.3 Preview — macOS v0.36 engine');
  assert.ok(await page.locator('#cells > .cell').count()>0);

  // Command palette: browse the unchanged v0.2 command-reference dialog.
  await page.locator('.v03-quick').click();
  assert.equal(await page.locator('#v03-command-palette').evaluate(x=>x.open),true);
  await page.locator('#v03-command-palette input').fill('command');
  await page.locator('#v03-command-palette .v03-result').first().click();
  assert.equal(await page.locator('#help').evaluate(x=>x.open),true);
  await page.locator('#closeHelp').click();

  // Checkpoint 02 — navigate to a source cell without altering content.
  await page.locator('.v03-cell-button').click();
  const sourceBefore=await page.locator('#cells > .cell').first().locator('textarea').inputValue();
  await page.locator('#v03-navigator input').fill('1');
  await page.locator('#v03-navigator .v03-cell-hit').first().click();
  assert.equal(await page.locator('#cells > .cell').first().locator('textarea').inputValue(),sourceBefore);

  // Checkpoint 03 — the results explorer can open and close without evaluated results.
  await page.locator('.v03-result-browser-button').click();
  assert.equal(await page.locator('#v03-result-explorer').evaluate(x=>x.open),true);
  await page.locator('#v03-result-explorer button').first().click();

  // Checkpoint 04 — insert a geometry-check command WITHOUT executing it.
  await page.waitForFunction(()=>!!document.getElementById('add')&&!document.getElementById('add').disabled,{timeout:30000});
  const countBefore=await page.locator('#cells > .cell').count();
  await page.locator('.v03-science-button').click();
  assert.equal(await page.locator('.v03-science-template').count(),7);
  await page.locator('.v03-science-template').first().locator('button').click();
  assert.equal(await page.locator('#cells > .cell').count(),countBefore+1);
  assert.equal(await page.locator('#cells > .cell').last().locator('textarea').inputValue(),'checkgeometry();');
  assert.equal(await page.locator('#cells > .cell').last().locator('.output.empty').count(),1);

  // Checkpoint 05 — inspect backup state without triggering recovery or overwriting.
  await page.locator('.v03-safety-button').click();
  assert.equal(await page.locator('#v03-recovery-center').evaluate(x=>x.open),true);
  assert.ok(await page.locator('.v03-safety-row').count()>=5);
  await page.locator('#v03-recovery-center .v03-cell-top button').click();

  // Test a narrow browser viewport and navigation drawer.
  await page.setViewportSize({width:390,height:780});
  await page.locator('.v03-menu').click();
  assert.equal(await page.locator('body').evaluate(x=>x.classList.contains('v03-menu-open')),true);
  await page.locator('.v03-backdrop').click({position:{x:350,y:600}});
  assert.equal(await page.locator('body').evaluate(x=>x.classList.contains('v03-menu-open')),false);

  assert.deepEqual(pageErrors,[],'Uncaught browser errors: '+pageErrors.join('; '));
  console.log('PASS checkpoint 06 Chromium UI smoke test (palette, cells, results, geometry, backup, responsive)');
 }finally{
  if(browser)await browser.close();
  server.kill('SIGTERM');
 }
})().catch(e=>{console.error(e);console.error(serverOutput);process.exitCode=1;server.kill('SIGTERM');});
