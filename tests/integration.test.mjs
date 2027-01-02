import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(process.env.EXT_DIR || 'extension');
const text = path => readFile(resolve(root, path), 'utf8');

test('popup único separa tentativa de leitura e diagnóstico por clique', async () => {
  const html = await text('popup.html');
  assert.match(html, /id="diagnostic"/);
  assert.match(html, /id="diagnostic-status"/);
  assert.match(html, /type="module" src="popup-bootstrap.mjs"/);
  const bootstrap = await text('popup-bootstrap.mjs');
  assert.match(bootstrap, /bindLocalDiagnostic/);
  assert.match(bootstrap, /getManifest\(\)\.version/);
  assert.match(bootstrap, /getElementById\('try-markdown'\)\.onclick\(\)/);
  assert.doesNotMatch(bootstrap, /executeScript|inspectActiveTab|fetch\(/);
  // The serialized read-only frame boundary remains identical to the reviewed spike.
  // The popup and outer adapter evolve under diagnostic-observability.test.mjs.
  const current = await import(pathToFileURL(resolve(root, 'diagnostics/local/probe.mjs')));
  const historical = await import('../spikes/002-url-unavailable/probe.mjs');
  assert.equal(current.inspectLoadedDocument.toString(), historical.inspectLoadedDocument.toString());
});

test('manifesto tem identidade única e não promete todos os protocolos', async () => {
  const manifest = JSON.parse(await text('manifest.json'));
  assert.equal(manifest.name, 'Safari Markdown');
  assert.equal(manifest.version, '0.3.13');
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting']);
  assert.equal(manifest.commands._execute_action.suggested_key.default, 'Alt+M');
  assert.doesNotMatch(manifest.description, /qualquer endereço/);
});
