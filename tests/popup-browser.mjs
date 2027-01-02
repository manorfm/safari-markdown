// Real popup document/modules + native inputs, with labeled API doubles.
// This proves integration only, not Safari permissions or native toolbar gestures.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
const extension = resolve(process.env.EXT_DIR || 'extension');
const evidence = resolve(process.env.EVIDENCE_DIR || 'evidence/integration/popup');
await mkdir(evidence, {recursive:true});
const profile = await mkdtemp(join(process.env.TMPDIR || tmpdir(), 'popup-integration-'));
let context;
const results=[], errors=[];
try {
  context = await chromium.launchPersistentContext(profile, {
    locale: "pt-BR",
    headless:true, channel:'chromium', executablePath:process.env.CHROMIUM_EXECUTABLE,
    args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`],
    viewport:{width:400,height:900}, colorScheme:'dark',
  });
  const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const id=new URL(worker.url()).host;
  const page=await context.newPage();
  page.on('pageerror', e=>errors.push(e.message));
  await page.addInitScript(() => {
    const calls={query:0,execute:0,get:0,opened:0};
    globalThis.testCalls=calls;
    globalThis.testMode='hidden-rejected';
    const real=globalThis.chrome;
    globalThis.browser={runtime:real.runtime, tabs:{
      query:async()=>{ calls.query++; return [{id:7,...(testMode.startsWith('available') ? {url:testMode==='available-web'?'https://example.test/a.md':'file:///private/hidden.md'}:{})}]; },
      get:async()=>{calls.get++;return {id:7,active:true,...(testMode==='available-local'?{url:'file:///private/hidden.md'}:{})};},
      create:async()=>{calls.opened++;throw Error('must not open');},
    },scripting:{executeScript:async options=>{
      calls.execute++;
      if (testMode==='hidden-rejected') throw Error('PRIVATE NATIVE ERROR file:///private/secret.md');
      if (testMode==='hidden-empty') return [];
      return [{frameId:0,result:{ok:true,code:'DOM_READ',units:42,mime:'text/plain',source:'PRIVATE SOURCE',path:'PRIVATE PATH'}}];
    }}};
  });
  await page.goto(`chrome-extension://${id}/popup.html`);
  await expect(page.locator('#version')).toHaveText('0.3.12');
  await page.setViewportSize({width:80,height:500});
  await expect(page.locator('body.popup')).toHaveCSS('width','400px');
  await page.setViewportSize({width:400,height:900});
  results.push({case:'a largura inicial estreita não comprime o popup de desktop',status:'PASS'});
  const fileChooser = page.waitForEvent('filechooser');
  await page.locator('#popup-file').click();
  assert.equal((await fileChooser).isMultiple(), false);
  results.push({case:'o clique abre a escolha nativa de um arquivo',status:'PASS'});
  await expect(page.locator('#status')).toContainText('recusou a execução');
  assert.deepEqual(await page.evaluate(()=>testCalls),{query:1,execute:1,get:0,opened:0});
  await page.screenshot({path:join(evidence,'idle-dark.png'),fullPage:true});
  await page.getByText('Mais opções', {exact:true}).click();
  await page.locator('details details > summary').click();
  const button=page.getByRole('button',{name:'Diagnosticar acesso local'});
  await button.focus(); await page.keyboard.press('Enter');
  const status=page.locator('#diagnostic-status');
  await expect(status).toContainText('URL_UNAVAILABLE');
  await expect(status).toContainText('REJECTED');
  assert.doesNotMatch(await status.innerText(), /PRIVATE|secret|file:\/\/\/private/);
  assert.match(await status.innerText(), /^REJECTED:/);
  await expect(status).toContainText('Erro nativo categorizado: Error; OTHER');
  await page.screenshot({path:join(evidence,'rejected-dark.png'),fullPage:true});
  results.push({case:'idle; keyboard click separates hidden URL from rejection; no private error',status:'PASS'});
  for (const [mode,outcome] of [['hidden-success','DOM_READ'],['hidden-empty','NO_MAIN_FRAME_RESULT'],['available-local','DOM_READ'],['available-web','NOT_LOCAL_MARKDOWN']]) {
    const before=await page.evaluate(()=>testCalls.execute);
    await page.evaluate(mode=>{testMode=mode;},mode);
    await button.click(); await expect(status).toContainText(outcome);
    await expect(button).toBeEnabled();
    assert.doesNotMatch(await status.innerText(), /PRIVATE|hidden\.md|example\.test/);
    assert.equal(await page.evaluate(()=>testCalls.opened),0);
    if(mode==='available-web') assert.equal(await page.evaluate(()=>testCalls.execute),before);
    results.push({case:mode,outcome,status:'PASS'});
  }
  await page.screenshot({path:join(evidence,'result-dark.png'),fullPage:true});
  await page.emulateMedia({colorScheme:'light'});
  await page.screenshot({path:join(evidence,'result-light.png'),fullPage:true});
  assert.deepEqual(errors,[]);
  await writeFile(join(evidence,'results.json'), JSON.stringify({engine:await context.browser().version(),artifact:JSON.parse(await readFile(join(extension,'manifest.json'))).version,instrument:'Real Chromium popup and native inputs; API doubles, NOT Safari',results,errors},null,2));
  console.log(JSON.stringify({results,errors}));
} finally { await context?.close(); await rm(profile,{recursive:true,force:true}); }
