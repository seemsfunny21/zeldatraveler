import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  const target = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!target.startsWith(root + path.sep) && target !== path.join(root, 'index.html')) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.createReadStream(target)
    .on('error', () => res.writeHead(404).end('Not found'))
    .pipe(res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' }));
});

let browser;
try {
  await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.ZeldaWorldTravel, { timeout: 15000 });
  await page.waitForFunction(() => !document.body.classList.contains('zt-loading'), { timeout: 15000 });
  const welcomeChoice = page.locator('#welcomeDontShowAgain');
  if (await welcomeChoice.isVisible()) await welcomeChoice.check();

  // Exercise the first real story-reader interaction in a clean browser profile.
  await page.waitForFunction(() => !!document.getElementById('storySceneTitle')?.textContent.trim());
  const firstStoryTitle = await page.locator('#storySceneTitle').textContent();
  assert.ok(firstStoryTitle.trim(), 'the first story section renders a title');
  const firstChoices = page.locator('#storyChoicesPanel .story-choice-btn');
  assert.equal(await firstChoices.count(), 2, 'the first story section exposes exactly two choices');
  await firstChoices.first().click();
  assert.equal(await page.locator('#storyChoiceConfirmOverlay').isVisible(), true, 'choosing a story option opens confirmation');
  await page.locator('#storyChoiceConfirmYes').click();
  const savedChoiceCount = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('zeldaTravelerStoryChoices') || '{}')).length);
  assert.equal(savedChoiceCount, 1, 'confirming a choice persists it');
  assert.equal(await page.locator('#storyNextBtn').isDisabled(), true, 'a choice alone cannot bypass the step requirement');
  await page.locator('#storyChoicesPanel [data-clear-story-choice]').click();
  const clearedChoiceCount = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('zeldaTravelerStoryChoices') || '{}')).length);
  assert.equal(clearedChoiceCount, 0, 'clearing a choice removes only the choice selection');

  await page.locator('.nav-btn[data-tab="map"]').click();
  await page.locator('#worldTravelDestination').selectOption('Pyramid Shop');
  await page.locator('#worldTravelStart').click();
  await page.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}');
    return state.route?.to === 'Pyramid Shop';
  });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.ZeldaWorldTravel, { timeout: 15000 });
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}'));
  assert.equal(restored.route?.to, 'Pyramid Shop', 'unfinished route survives page reload');

  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1'));
    window.ZeldaWorldTravel.updateFromRows([{ activity_date: state.route.startedDate, steps: 2000 }]);
  });
  const arrived = await page.evaluate(() => JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}'));
  assert.equal(arrived.location, 'Pyramid Shop', 'route completion moves Link to the selected shop');
  assert.equal(arrived.route, null, 'completed route is cleared');

  await page.locator('.nav-btn[data-tab="items"]').click();
  await page.waitForFunction(() => document.getElementById('townServicesPanel')?.textContent.includes('Απομονωμένο κατάστημα Pyramid'));
  await page.locator('.nav-btn[data-tab="map"]').click();
  const mapStatus = await page.locator('#mapPositionStatus').textContent();
  const markerHidden = await page.locator('#linkMarker').evaluate(node => node.hidden);
  assert.match(mapStatus, /Δεν υπάρχει επαληθευμένη θέση στον χάρτη/);
  assert.equal(markerHidden, true, 'map does not invent a marker for an unverified location');

  // Exercise the advisory popup without mutating actual quest progress.
  await page.evaluate(() => {
    window.ZeldaTraveler.getSideQuestReminderContext = () => ({
      ready: true,
      storyReady: true,
      activeSideQuest: false,
      pending: [
        { id: 'reminder-a', title: 'Piece of Heart', rewards: ['Piece of Heart'] },
        { id: 'reminder-b', title: 'Bottle', rewards: ['Bottle'] }
      ]
    });
    window.ZeldaSideQuestReminders.refresh();
  });
  assert.equal(await page.locator('#sideQuestReminderOverlay').isVisible(), true, 'eligible side quests open the reminder dialog');
  assert.equal(await page.locator('#sideQuestReminderList li').count(), 2, 'reminder lists the available reward-bearing side quests');
  await page.locator('#sideQuestReminderLater').click();
  assert.equal(await page.locator('#sideQuestReminderOverlay').isVisible(), false, 'later closes the reminder');
  const reminderState = await page.evaluate(() => window.ZeldaSideQuestReminders.getState());
  assert.ok(Date.parse(reminderState.nextEligibleAt) > Date.now(), 'later stores a future reminder date');

  assert.deepEqual(pageErrors, [], `browser runtime errors: ${pageErrors.join('; ')}`);
  console.log('Browser smoke test: route creation, persistence, completion, shop access and honest map marker all passed.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
