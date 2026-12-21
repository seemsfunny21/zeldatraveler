  assert.equal(equipmentStyle.titleBottomBorder, '0px', 'the equipment heading has no extra gold separator');
  assert.equal(equipmentStyle.cardTopBorder, '0px', 'the equipment durability card has no second separator');
  await page.locator('#worldMapToggle').click();
  await page.waitForFunction(() => document.getElementById('worldMapImage')?.dataset.world === 'light');

  await page.evaluate(() => {
    completedChapters.add(1);
    localStorage.setItem('zeldaTravelerCompletedChapters', JSON.stringify([...completedChapters]));
    window.ZeldaWorldTravel.render();
  });
  // Wait for travel configuration and the independently loaded map-node dataset.
  await page.waitForFunction(() => !!window.ZeldaWorldTravel?.isReady?.(), { timeout: 15000 });
  await page.waitForFunction(() => window.ZeldaWorldMapNodes?.status === 'VERIFIED_AGAINST_VGMAPS_AND_MAPGENIE_20261219', { timeout: 15000 });
  // The camera follows Link. Set the simulated player's current region so the
  // production render path focuses the same region exactly as normal gameplay.
  await page.evaluate(() => {
    localStorage.setItem('zeldaTravelerCurrentLocation', 'Kakariko Village');
    currentAdventureLocation = 'Kakariko Village';
    worldTravelState.location = 'Kakariko Village';
    window.ZeldaWorldMapNodes.render();
  });
  await page.locator('[data-map-anchor="Kakariko Village"]').waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const pin = document.querySelector('[data-map-anchor="Kakariko Village"]');
    const frame = document.getElementById('mapViewport');
    if (!pin || !frame) return false;
    const p = pin.getBoundingClientRect(), f = frame.getBoundingClientRect();
    return p.width > 0 && p.height > 0 && p.left >= f.left && p.right <= f.right &&
      p.top >= f.top && p.bottom <= f.bottom;
  }, { timeout: 5000 });
  await page.locator('[data-map-anchor="Kakariko Village"]').click();
  const villageExplorerText = await page.locator('#mapTravelConfirmation').textContent();
  assert.match(villageExplorerText, /Κατάστημα/, 'the location explorer lists shops at Kakariko');
  assert.match(villageExplorerText, /ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ/, 'the location explorer groups optional side quests at Kakariko');
  const mapDialogBox = await page.locator('#mapTravelConfirmation').boundingBox();