const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('signed-out player is routed to Settings only after the intro finishes', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  const intro = fs.readFileSync('js/core/activity-steps.js', 'utf8');
  const navigation = fs.readFileSync('js/inventory/quests-inventory.js', 'utf8');
  assert.match(intro, /window\.__ztLogoIntroDone = new Promise/);
  assert.match(account, /const introDone=window\.__ztLogoIntroDone/);
  assert.match(account, /Promise\.resolve\(introDone\)\.then\(\(\)=>\{/);
  assert.match(account, /window\.__ztNavigationReady!==true/);
  assert.match(account, /addEventListener\("ztNavigationReady"/);
  assert.match(navigation, /window\.__ztNavigationReady=true/);
  assert.match(navigation, /dispatchEvent\(new Event\("ztNavigationReady"\)\)/);
  assert.match(account, /document\.querySelector\('\.nav-btn\[data-tab="settings"\]'\)\?\.click\(\)/);
  assert.doesNotMatch(account, /dialog\.showModal\(\)/);
  assert.match(account, /function hideZeldaAuthGate\(\)\{\s*zeldaAuthGateRequested=false;/);
});

test('authenticated player lands in Chronicle after cloud state is loaded', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(account, /await initializeZeldaCloudState\(true\);\s*window\.hideZeldaAuthGate\?\.\(\);\s*\/\/ Authenticated players start directly in the Chronicle after the intro\.\s*document\.querySelector\('\.nav-btn\[data-tab="chronicle"\]'\)\?\.click\(\)/);
});

test('signed-out player sees the account tile and cannot start guest gameplay', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(html, /data-settings-open="account"/);
  assert.match(html, /ΝΕΟΣ ΠΑΙΚΤΗΣ/);
  assert.match(html, /ΕΧΩ ΛΟΓΑΡΙΑΣΜΟ/);
  assert.match(account, /Χωρίς σύνδεση δεν ξεκινά νέα πρόοδος/);
  assert.match(account, /Δεν ξεκινά το παιχνίδι χωρίς επιβεβαιωμένο συγχρονισμό/);
});
test('guest welcome overlay has an explicit touch-friendly continue action', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const startup = fs.readFileSync('js/inventory/quests-inventory.js', 'utf8');
  const welcome = html.slice(html.indexOf('id="welcomeOverlay"'), html.indexOf('<!-- PINNED BOTTOM NAVIGATION -->'));
  assert.doesNotMatch(welcome, /<img\\b|welcome-start-art|images\\/start\\.jpg/, 'the obsolete first-visit artwork is removed');
  const guides = fs.readFileSync('js/interface/style-preview.js', 'utf8');
  for (const tab of ['chronicle', 'map', 'items', 'missions', 'settings']) {
    assert.match(guides, new RegExp(tab + ':\\s*\\{'));
  }
  assert.match(guides, /zt-first-visit-overlay/);
  assert.match(guides, /ΜΙΑ ΜΙΚΡΗ ΞΕΝΑΓΗΣΗ/);
  assert.ok(html.includes('id="welcomeContinueBtn">ΣΥΝΕΧΕΙΑ ΣΤΗΝ ΠΕΡΙΠΕΤΕΙΑ'));
  assert.ok(startup.includes('const continueButton=document.getElementById("welcomeContinueBtn")'));
  assert.ok(startup.includes('continueButton?.addEventListener("click",()=>dismiss(false),{once:true})'));
  assert.ok(startup.includes('if(remember||dontShowAgain.checked)localStorage.setItem("zeldaTravelerWelcomeDismissed","1")'));
  assert.ok(startup.includes('if(event.target===overlay)dismiss(false)'));
});
test('login and remember-device dialogs provide every required account-dialog control', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const dialogs = fs.readFileSync('js/account/account-dialogs.js', 'utf8');
  for (const id of ['zeldaLoginWizard','zeldaRememberDialog','zeldaLoginName','zeldaLoginType','zeldaLoginCredentialLabel','zeldaLoginCredential','zeldaLoginError','zeldaLoginSubmit','zeldaRememberYes','zeldaRememberNo']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing account dialog element: ' + id);
  }
  assert.ok(html.indexOf('id="zeldaLoginWizard"') < html.indexOf('src="./js/account/account-dialogs.js'));
  assert.ok(dialogs.includes('window.openZeldaLoginDialog=function(){document.getElementById("ztSettingsAccountDialog")?.close();'));
  assert.ok(dialogs.indexOf('document.getElementById("ztSettingsAccountDialog")?.close()') < dialogs.indexOf('login.hidden=false'));
  assert.ok(dialogs.includes('window.askZeldaRememberDevice=function()'));
});
