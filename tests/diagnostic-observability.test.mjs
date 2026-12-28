import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(process.env.EXT_DIR || 'extension');
const { inspectActiveTab } = await import(pathToFileURL(resolve(root, 'diagnostics/local/probe.mjs')));
const { bindLocalDiagnostic } = await import(pathToFileURL(resolve(root, 'diagnostics/local/popup.mjs')));

function context(execute) {
  let calls = 0;
  return {
    api: {
      tabs: { query: async () => [{ id: 7 }], get: async () => ({ id: 7, active: true }) },
      scripting: { executeScript: async options => { calls++; return execute(options); } },
    },
    calls: () => calls,
  };
}

// Characterization: these controls must also pass against the frozen 0.2.2 ZIP.
test('URL hidden with valid tabId still executes serialized probe in local frame', async () => {
  const c = context(({ func, args, target }) => {
    assert.deepEqual(target, { tabId: 7, frameIds: [0] });
    assert.deepEqual(args, [null]);
    const result = vm.runInNewContext(`(${func.toString()})(null)`, {
      URL, location: { href: 'file:///fictional/private.md' },
      document: { readyState: 'complete', contentType: 'text/plain', body: {}, querySelector: () => ({ textContent: '# Fixture\n\n- Local' }) },
    });
    return [{ frameId: 0, result }];
  });
  const result = await inspectActiveTab(c.api);
  assert.equal(result.code, 'DOM_READ');
  assert.equal(result.execution, 'RETURNED');
  assert.equal(result.urlStatus, 'URL_UNAVAILABLE');
  assert.equal(c.calls(), 1);
  assert.doesNotMatch(JSON.stringify(result), /fictional|Fixture|private/);
});

test('URL hidden does not authorize text reads on nonlocal document', async () => {
  const c = context(({ func }) => [{ frameId: 0, result: vm.runInNewContext(`(${func.toString()})(null)`, {
    URL, location: { href: 'https://example.test/a.md' },
    get document() { throw new Error('must not read document'); },
  }) }]);
  const result = await inspectActiveTab(c.api);
  assert.equal(result.code, 'NOT_LOCAL_MARKDOWN');
  assert.equal(c.calls(), 1);
});

test('native rejection is categorized without exposing native message or path', async () => {
  const error = new Error('Cannot access contents of url file:///Users/PRIVATE/secret.md');
  error.name = 'SecurityError';
  const c = context(() => { throw error; });
  const result = await inspectActiveTab(c.api);
  assert.equal(result.code, 'INJECTION_REJECTED');
  assert.equal(result.execution, 'REJECTED');
  assert.deepEqual(result.nativeError, { name: 'SecurityError', messageClass: 'ACCESS_RESTRICTION_MENTIONED' });
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|secret|Users|file:/);
  assert.equal(c.calls(), 1);
});

test('frame error stays separate from rejection and carries sanitized category', async () => {
  const c = context(() => [{ frameId: 0, error: { name: 'TypeError', message: 'PRIVATE content' } }]);
  const result = await inspectActiveTab(c.api);
  assert.equal(result.code, 'FRAME_EXECUTION_ERROR');
  assert.equal(result.execution, 'RETURNED');
  assert.deepEqual(result.nativeError, { name: 'TypeError', messageClass: 'OTHER' });
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/);
});

for (const [label, error, name, messageClass] of [
  ['string with path', 'Permission denied: /Users/PRIVATE/a.md', 'OTHER', 'ACCESS_RESTRICTION_MENTIONED'],
  ['unknown name', { name: '/Users/PRIVATE', message: 'Tab was closed' }, 'OTHER', 'TAB_UNAVAILABLE_MENTIONED'],
  ['null error', null, 'OTHER', 'UNAVAILABLE'],
  ['false error', false, 'OTHER', 'UNAVAILABLE'],
  ['empty error', '', 'OTHER', 'OTHER'],
  ['throwing getter', { get name() { throw new Error('PRIVATE'); } }, 'OTHER', 'UNAVAILABLE'],
]) {
  test(`frame error sanitization: ${label}`, async () => {
    const c = context(() => [{ frameId: 0, error }]);
    const result = await inspectActiveTab(c.api);
    assert.equal(result.execution, 'RETURNED');
    assert.equal(result.code, 'FRAME_EXECUTION_ERROR');
    assert.deepEqual(result.nativeError, { name, messageClass });
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE|Users/);
  });
}

for (const [label, frames, code] of [
  ['no frame', [], 'NO_MAIN_FRAME_RESULT'],
  ['missing result', [{ frameId: 0 }], 'NO_MAIN_FRAME_RESULT'],
  ['duplicate main frame', [{ frameId: 0 }, { frameId: 0 }], 'INVALID_RESULT'],
  ['malformed return', {}, 'INVALID_RESULT'],
]) {
  test(`returned execution is not DOM success: ${label}`, async () => {
    const c = context(() => frames);
    const result = await inspectActiveTab(c.api);
    assert.equal(result.execution, 'RETURNED');
    assert.equal(result.code, code);
    assert.equal(result.ok, false);
    assert.equal(result.nativeError, undefined);
  });
}

test('missing tabId never attempts execution', async () => {
  const c = context(() => { throw new Error('must not execute'); });
  c.api.tabs.query = async () => [{}];
  const result = await inspectActiveTab(c.api);
  assert.equal(result.code, 'NO_ACTIVE_TAB');
  assert.equal(result.execution, 'NOT_ATTEMPTED');
  assert.equal(c.calls(), 0);
});

test('changed URL after execution discards DOM success', async () => {
  const c = context(() => [{ frameId: 0, result: { ok: true, code: 'DOM_READ', units: 17, mime: 'text/plain' } }]);
  c.api.tabs.get = async () => ({ id: 7, active: true, url: 'file:///fictional/changed.md' });
  const result = await inspectActiveTab(c.api);
  assert.equal(result.code, 'TAB_CHANGED');
  assert.equal(result.ok, false);
  assert.equal(result.execution, 'RETURNED');
});

test('execution result precedes URL availability in diagnostic text', async () => {
  const c = context(() => { throw new Error('native private text'); });
  let click;
  const button = { disabled: false, addEventListener: (_, handler) => { click = handler; } };
  const status = { textContent: '' };
  bindLocalDiagnostic({ button, status, api: c.api });
  assert.equal(c.calls(), 0);
  await click();
  assert.match(status.textContent, /^REJECTED:/);
  assert.ok(status.textContent.indexOf('INJECTION_REJECTED') < status.textContent.indexOf('URL_UNAVAILABLE'));
  assert.match(status.textContent, /OTHER/);
  assert.doesNotMatch(status.textContent, /native private text/);
  assert.equal(button.disabled, false);
});
