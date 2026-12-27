const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('every story section has a scene image in the manifest', () => {
  const story = fs.readFileSync(path.join(root, 'story/a_link_to_the_past.txt'), 'utf8');
  const sections = [...story.matchAll(/^Ενότητα (\d+)\.(\d+): (.+)$/gm)]
    .map(m => ({ section: `${m[1]}.${m[2]}`, chapter: Number(m[1]), index: Number(m[2]), title: m[3].trim() }));
  assert.equal(sections.length, 71);
  assert.equal(new Set(sections.map(s => s.chapter)).size, 14);

  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'images/scenes/manifest.json'), 'utf8'));
  assert.equal(manifest.images.length, sections.length);
  const bySection = new Map(manifest.images.map(i => [i.section, i]));
  for (const s of sections) {
    const entry = bySection.get(s.section);
    assert.ok(entry, `manifest entry for section ${s.section}`);
    const expected = `images/scenes/chapter-${String(s.chapter).padStart(2, '0')}/section-${String(s.index).padStart(2, '0')}.svg`;
    assert.equal(entry.path, expected);
    assert.ok(entry.caption && entry.alt, `caption/alt for ${s.section}`);
    const file = path.join(root, entry.path);
    assert.ok(fs.existsSync(file), `image exists: ${entry.path}`);
    const size = fs.statSync(file).size;
    assert.ok(size > 5000, `image not empty: ${entry.path}`);
    assert.ok(size <= 300 * 1024, `image within 300KB WebView budget: ${entry.path} (${size} bytes)`);
  }
});

test('story engine maps every scene to its section image with lazy loading', () => {
  const engine = fs.readFileSync(path.join(root, 'js/core/story-engine.js'), 'utf8');
  assert.match(engine, /scene\.image_file="images\/scenes\/chapter-"\+String\(chapter\)\.padStart\(2,"0"\)\+"\/section-"\+String\(index\+1\)\.padStart\(2,"0"\)\+"\.svg"/);
  assert.match(engine, /storySceneImg\.loading="eager"/);
  assert.doesNotMatch(engine, /chapterOneImages/);
});
