const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('startup diagnostics loads before app scripts and is included in the offline shell', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const loggerTag = html.indexOf('startup-diagnostics.js');
  const firstAppScript = html.indexOf('./js/account/fresh-start.js');
  assert.ok(loggerTag > -1 && loggerTag < firstAppScript);
  assert.match(sw, /startup-diagnostics\.js/);
  assert.match(sw, /20261216-mobilefix2/);
  assert.match(html, /20261216-mobilefix2/);
});

test('diagnostic ZIP writes all fixed central-directory header fields', () => {
  const js = read('js/diagnostics/startup-diagnostics.js');
  const directory = js.slice(js.indexOf('const directory = []'), js.indexOf('central.push'));
  assert.ok(directory.includes('put16(directory, name.length);'));
  assert.ok(directory.includes('put16(directory, 0); put16(directory, 0); put16(directory, 0); put16(directory, 0); put32(directory, 0); put32(directory, offset);'));
});

test('Settings exposes diagnostics dialog and ZIP export action', () => {
  const html = read('index.html');
  const settings = html.slice(html.indexOf('id="tab-settings"'), html.indexOf('</main>'));
  assert.match(settings, /data-settings-open="diagnostics"/);
  assert.match(settings, /id="ztSettingsDiagnosticsDialog"/);
  assert.match(settings, /id="ztDiagnosticsDownloadBtn"/);
  assert.match(settings, /ΛΗΨΗ ΟΛΩΝ ΤΩΝ ΚΑΤΑΓΡΑΦΩΝ ΣΕ ZIP/);
  assert.match(read('js/account/account-dialogs.js'), /diagnostics:\s*"ztSettingsDiagnosticsDialog"/);
});

test('diagnostic logger captures startup, input hit tests, errors, resources and Service Worker without reading saves', () => {
  const js = read('js/diagnostics/startup-diagnostics.js');
  for (const token of [
    'startup:document-start', 'DOMContentLoaded', 'touchstart', 'pointerdown',
    'elementsFromPoint', 'javascript:error', 'unhandledrejection',
    'resource:failed', 'network:fetch:start', 'network:xhr:start',
    'MutationObserver', 'serviceworker:registration', 'performance.getEntriesByType',
    'diagnostics.json', 'application/zip', 'AUTO_EXPORT_DELAY_MS = 45000', 'diagnostics:auto-export-started'
  ]) assert.ok(js.includes(token), token);
  assert.doesNotMatch(js, /localStorage\.(getItem|setItem|clear)|zeldaTravelerProgress|zeldaPlayerPin|zeldaLoginCredential/);
  assert.match(js, /sessionStorage\.setItem\(STORAGE_KEY/);
  assert.match(js, /function zipStore/);
  assert.match(js, /CRC32|crc32/);
});
