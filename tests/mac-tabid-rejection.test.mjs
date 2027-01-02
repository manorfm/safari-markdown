import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { uiMessages } from '../extension/locale-ui.js';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.env.EXT_DIR || 'extension');
const popup = await readFile(resolve(root, 'popup.js'), 'utf8');
const { bindLocalDiagnostic } = await import(pathToFileURL(resolve(root, 'diagnostics/local/popup.mjs')));

// Characterization, not Safari emulation: these synthetic errors come from
// WebKit's scriptingExecuteScript at c64d0eecdb57cfad639a868bd23d707c52e44ae2.
// Different native branches collapse to the same operator-reported REJECTED.
for (const [message, category] of [
  ['this extension does not have access to this tab', 'OTHER'],
  ['tab not found', 'TAB_UNAVAILABLE_MENTIONED'],
  ['could not execute script on this tab', 'OTHER'],
]) {
  test(`hidden URL: manual execution and diagnostic both reject (${message})`, async () => {
    const elements = Object.fromEntries(
      ['page', 'selection', 'reader', 'status'].map(id => [id, { textContent: '' }]),
    );
    const targets = [];
    const effects = [];
    const forbidden = name => async () => { effects.push(name); throw new Error(name); };
    let queries = 0;
    const api = {
      tabs: {
        query: async () => { queries++; return [{ id: 7 }]; },
        get: forbidden('get-after-rejection'),
        create: forbidden('create'),
        update: forbidden('update'),
        reload: forbidden('reload'),
        sendMessage: forbidden('sendMessage-after-rejection'),
      },
      scripting: { executeScript: async options => {
        targets.push(options);
        throw new Error(message);
      } },
      runtime: { getURL: forbidden('getURL') },
    };
    vm.runInNewContext(popup.replace(/^import[^\n]+\n/gm, ''), {
      t: (key) => uiMessages.pt[key],
      browser: api, URL,
      document: { getElementById: id => elements[id] },
      window: { close: () => effects.push('close') },
      fetch: forbidden('fetch'),
    });
    await elements.page.onclick();
    assert.equal(queries, 1);
    assert.equal(targets.length, 1);
    assert.equal(targets[0].target.tabId, 7);
    assert.deepEqual([...targets[0].target.frameIds], [0]);
    assert.deepEqual([...targets[0].files], ['content.js']);
    assert.match(elements.status.textContent, /recusou a execução/i);
    assert.match(elements.status.textContent, /não disponibilizou a URL/);
    assert.ok(!elements.status.textContent.includes(message));

    let click;
    const button = { disabled: false, addEventListener: (_, handler) => { click = handler; } };
    bindLocalDiagnostic({ button, status: elements.status, api });
    assert.equal(queries, 1, 'binding does not attempt diagnosis automatically');
    await click();
    assert.equal(queries, 2);
    assert.equal(targets.length, 2);
    assert.deepEqual(targets[1].target, { tabId: 7, frameIds: [0] });
    assert.deepEqual(targets[1].args, [null]);
    assert.equal(typeof targets[1].func, 'function');
    assert.equal(targets[1].files, undefined);
    assert.match(elements.status.textContent, /^REJECTED:/);
    assert.match(elements.status.textContent, /INJECTION_REJECTED/);
    assert.match(elements.status.textContent, /URL_UNAVAILABLE/);
    assert.ok(elements.status.textContent.includes(category));
    assert.ok(!elements.status.textContent.includes(message), 'native message is not exposed');
    assert.deepEqual(effects, [], 'rejection must not start reading, navigate or open an alternative');
    assert.equal(button.disabled, false);
  });
}
