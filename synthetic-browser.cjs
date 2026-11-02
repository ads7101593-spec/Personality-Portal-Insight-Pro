const {chromium}=require('playwright-core');
const {pathToFileURL}=require('url');
const path=require('path');
const fs=require('fs');
const assert=require('assert/strict');

(async()=>{
 const launch=()=>chromium.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true});
 let browser=await launch();
 let context=await browser.newContext({acceptDownloads:true});
 let page=await context.newPage();
 page.on('dialog',d=>d.accept());
 const url=pathToFileURL(path.resolve('index.html')).href;
 try{
  const payload={candidate:{name:'SYNTHETIC',dob:'',age:30,gender:'synthetic'},config:{modules:['big5'],purpose:'explore'},answers:{big5:{O:5,C:5,E:5,A:5,N:5}}};
  const code=Buffer.from(JSON.stringify(payload)).toString('base64');
  async function openResult(){
   await page.goto(url);
   for(let i=0;i<5;i++)await page.locator('.brand').click();
   await page.locator('#pin').fill('synthetic-pass');
   await page.getByRole('button',{name:'進入工作台'}).click();
   await page.locator('#result-entry').fill(code);
   await page.getByRole('button',{name:'開啟分析報告'}).click();
   await page.locator('.studio-navigation').getByRole('button',{name:/AI 解讀與回饋/}).click();
   await page.getByRole('tab',{name:/AI 回饋與報告/}).click();
  }
  async function download(name){const [d]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name,exact:true}).click()]); const p=await d.path();return {name:d.suggestedFilename(),data:fs.readFileSync(p)}}
  await openResult();
  assert.equal(await page.getByRole('button',{name:'下載分析草稿'}).isEnabled(),true,'static result must enable draft');
  const combined='FULL_SYNTHETIC_ONLY\n<!-- PORTAL_FEEDBACK_START -->\n'+JSON.stringify({'你的處事方式':'SHORT_SYNTHETIC_A','可以嘗試的小行動':'SHORT_SYNTHETIC_B','留給你想一想':'SHORT_SYNTHETIC_C'})+'\n<!-- PORTAL_FEEDBACK_END -->';
  await page.getByLabel('AI 完整回答').fill(combined);
  await page.getByRole('button',{name:'載入分析與回饋'}).click();
  await page.getByRole('button',{name:'確認短版符合目前報告'}).click();
  assert.match(await page.locator('.unified-feedback [role=status]').first().innerText(),/符合目前報告/);
  const draft=await download('下載分析草稿');
  const saved=JSON.parse(draft.data.toString('utf8'));
  assert.equal(saved.recordCode,code);assert.equal(saved.parts[0],'SHORT_SYNTHETIC_A');assert.match(saved.reports.FullPackExplore.text,/FULL_SYNTHETIC_ONLY/);
  const note=await download('下載文字 TXT');const short=await download('下載短版 TXT');
  assert.match(note.data.toString('utf8'),/FULL_SYNTHETIC_ONLY/);assert.doesNotMatch(note.data.toString('utf8'),/SHORT_SYNTHETIC/);
  assert.match(short.data.toString('utf8'),/SHORT_SYNTHETIC_A/);assert.doesNotMatch(short.data.toString('utf8'),/FULL_SYNTHETIC_ONLY/);
  await page.evaluate(()=>{window.__pdfText=[];new MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes)if(node.nodeType===1&&node.classList.contains('pdf-source'))window.__pdfText.push(node.innerText)}).observe(document.body,{subtree:true,childList:true})});
  const pdf=await download('下載完整 PDF');assert.equal(pdf.data.subarray(0,4).toString(),'%PDF');
  const pdfText=(await page.evaluate(()=>window.__pdfText)).join('\n');assert.match(pdfText,/FULL_SYNTHETIC_ONLY/);assert.doesNotMatch(pdfText,/SHORT_SYNTHETIC/);
  console.log('PASS separate exports: full TXT and PDF contain full marker only; short TXT contains short marker only');
  await browser.close();browser=await launch();context=await browser.newContext({acceptDownloads:true});page=await context.newPage();page.on('dialog',d=>d.accept());
  await openResult();
  const wrong=Buffer.from(JSON.stringify({...saved,recordCode:'DIFFERENT_SYNTHETIC_RESULT'}));
  await page.locator('input[type=file]').setInputFiles({name:'wrong.json',mimeType:'application/json',buffer:wrong});
  await page.getByText('草稿格式錯誤或不屬於目前結果').waitFor();
  await page.locator('input[type=file]').setInputFiles({name:'synthetic-draft.json',mimeType:'application/json',buffer:draft.data});
  await page.getByRole('button',{name:'貼回／編輯'}).click();
  await page.getByLabel('完整專項解讀').waitFor();
  assert.match(await page.getByLabel('完整專項解讀').inputValue(),/FULL_SYNTHETIC_ONLY/);
  assert.equal(await page.getByLabel('你的處事方式').inputValue(),'SHORT_SYNTHETIC_A');
  assert.match(await page.locator('.unified-feedback [role=status]').first().innerText(),/可能已過期/);
  await page.getByRole('button',{name:'確認短版符合目前報告'}).click();
  await page.getByLabel('完整專項解讀').fill('FULL_SYNTHETIC_CHANGED');
  assert.match(await page.locator('.unified-feedback [role=status]').first().innerText(),/可能已過期/);
  const stale=await download('下載短版 TXT');assert.match(stale.data.toString('utf8'),/可能已過期/);
  await page.getByRole('button',{name:'確認短版符合目前報告'}).click();
  await page.getByLabel('你的處事方式').fill('SHORT_SYNTHETIC_EDIT');
  assert.match(await page.locator('.unified-feedback [role=status]').first().innerText(),/可能已過期/);
  await page.getByRole('button',{name:'確認短版符合目前報告'}).click();
  await page.getByLabel('解讀用途').selectOption('general');
  assert.match(await page.locator('.unified-feedback [role=status]').first().innerText(),/可能已過期/);
  console.log('PASS browser restart and restore, mismatched draft rejection; full report, short feedback and purpose changes mark short version stale');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
