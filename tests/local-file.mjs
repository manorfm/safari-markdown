// Native file control on Chromium only. Never extrapolate to Safari.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const extension=resolve(process.env.EXT_DIR || 'extension');
const evidence=resolve(process.env.EVIDENCE_DIR || 'evidence/integration/file');
await mkdir(evidence,{recursive:true});
const profile=await mkdtemp(join(process.env.TMPDIR || tmpdir(),'file-integration-'));
const fixture=join(profile,'control.md');
const source='# Controle local\n\nMarkdown bruto carregado pelo navegador.\n\n- primeiro\n- segundo\n';
await writeFile(fixture,source);
let context;
try {
  context=await chromium.launchPersistentContext(profile,{
    locale: "pt-BR",
    headless:true, channel:'chromium',executablePath:process.env.CHROMIUM_EXECUTABLE,
    args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`],
  });
  const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const id=new URL(worker.url()).host;
  const access=await worker.evaluate(()=>chrome.extension.isAllowedFileSchemeAccess());
  const popup=await context.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  const page=await context.newPage();
  let loads=0;
  page.on('request', r=>{if(r.isNavigationRequest()) loads++;});
  await page.goto(pathToFileURL(fixture).href); await page.waitForTimeout(1200);
  const initialURL=page.url();
  const automatic=await page.evaluate(()=>!!document.querySelector('safari-markdown-reader'));
  const diagnostic=await popup.evaluate(async()=>{
    const {inspectActiveTab}=await import('./diagnostics/local/probe.mjs');
    return await inspectActiveTab(chrome);
  });
  assert.equal(page.url(),initialURL);
  assert.equal(loads,1,'one native navigation, no reload/redirect');
  assert.doesNotMatch(JSON.stringify(diagnostic), /control\.md|Controle local|file:\/\//);
  if(!automatic) assert.equal(await page.locator('body').innerText(),source.trimEnd());
  await page.screenshot({path:join(evidence,'native-file.png'),fullPage:true});
  const result={engine:await context.browser().version(),file_scheme_access:access,automatic,
    classification:automatic?'automático no Chromium deste perfil':'automático não observado neste perfil',
    diagnostic_instrument:'exact production module invoked by test; no native toolbar user gesture',
    diagnostic,document_navigations:loads,same_url:true,safari:'NOT_TESTED'};
  await writeFile(join(evidence,'results.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
} finally {await context?.close(); await rm(profile,{recursive:true,force:true});}
