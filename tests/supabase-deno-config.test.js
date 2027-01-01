const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('zelda-account supabase-js resolves through function deno.json', () => {
  const deno = JSON.parse(read('supabase/functions/zelda-account/deno.json'));
  assert.equal(deno.imports['@supabase/supabase-js'], 'npm:@supabase/supabase-js@2');

  const pkg = JSON.parse(read('supabase/functions/zelda-account/package.json'));
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.dependencies['@supabase/supabase-js'], '^2.0.0');

  const edge = read('supabase/functions/zelda-account/index.ts');
  assert.match(edge, /import \{ createClient \} from "@supabase\/supabase-js";/);
  assert.doesNotMatch(edge, /from "npm:@supabase\/supabase-js@2"/);
  assert.match(edge, /version: "20270101-battle-options-chronicle"/);
  assert.match(read('supabase/config.toml'), /\[functions\.zelda-account\][\s\S]*verify_jwt = false/);
});
