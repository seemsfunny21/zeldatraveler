const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('signed-out player stays in Chronicle and sees Account modal only after the intro finishes', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  const intro = fs.readFileSync('js/core/activity-steps.js', 'utf8');
  const navigation = fs.readFileSync('js/inventory/quests-inventory.js', 'utf8');
  assert.match(intro, /window\.__ztLogoIntroDone = Promise\.resolve\(\)/);
  assert.match(account, /const introDone=window\.__ztLogoIntroDone/);
  assert.match(account, /Promise\.resolve\(introDone\)\.then\(\(\)=>\{/);
  assert.match(account, /window\.__ztNavigationReady!==true/);
  assert.match(account, /addEventListener\("ztNavigationReady"/);
  assert.match(navigation, /window\.__ztNavigationReady=true/);
  assert.match(navigation, /dispatchEvent\(new Event\("ztNavigationReady"\)\)/);
  assert.match(account, /document\.querySelector\('\.nav-btn\[data-tab="chronicle"\]'\)\?\.click\(\)/);
  assert.doesNotMatch(account, /document\.querySelector\('\.nav-btn\[data-tab="settings"\]'\)\?\.click\(\)/);
  const gameState = fs.readFileSync('js/core/game-state.js', 'utf8');
  const accountActions = gameState.slice(gameState.indexOf('function openZeldaAccountSettings'), gameState.indexOf('function ', gameState.indexOf('function openZeldaAccountSettings') + 10));
  assert.doesNotMatch(accountActions, /data-tab="settings"|settingsButton\.click/);
  assert.match(account, /ztSettingsAccountDialog[\s\S]*?dialog\.showModal\(\)/);
  assert.match(account, /function hideZeldaAuthGate\(\)\{\s*zeldaAuthGateRequested=false;[\s\S]*?dialog\.close\(\)/);
});

test('authenticated player lands in Chronicle after cloud state is loaded', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(account, /await initializeZeldaCloudState\(false\);\s*window\.hideZeldaAuthGate\?\.\(\);\s*\/\/ Authenticated players start directly in the Chronicle after the intro\.\s*document\.querySelector\('\.nav-btn\[data-tab="chronicle"\]'\)\?\.click\(\)/);
});

test('cloud restore failure after valid player authentication does not show the signed-out account form', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(account, /let zeldaPlayerValidatedThisLoad=false/);
  const gate = account.slice(account.indexOf('function presentZeldaAuthGate'), account.indexOf('function showZeldaAuthGate'));
  assert.match(gate, /if\(zeldaPlayerValidatedThisLoad\)\{[\s\S]*?form\.hidden=true[\s\S]*?active\.hidden=false/);
  const startup = account.slice(account.indexOf('async function initializeZeldaPlayer'), account.indexOf('updateZeldaCredentialField();'));
  assert.match(startup, /validatedPlayer=data\.player;\s*zeldaPlayerValidatedThisLoad=true;\s*window\.clearZeldaLocalStateForAccountSwitch\?\.\(validatedPlayer\?\.id\);\s*renderZeldaAccount/);
  assert.match(startup, /Ο λογαριασμός επιβεβαιώθηκε, αλλά δεν ολοκληρώθηκε η φόρτωση της προόδου cloud/);
  const submit = account.slice(account.indexOf('async function zeldaAccountSubmit'), account.indexOf('window.zeldaAccountSubmit'));
  assert.match(submit, /zeldaPlayerValidatedThisLoad=true;[\s\S]*?renderZeldaAccount\(data\.player\)/);
});

test('signed-out player sees the account modal over Chronicle and cannot start guest gameplay', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(html, /id="ztSettingsAccountDialog"/);
  assert.match(html, /ΝΕΟΣ ΠΑΙΚΤΗΣ/);
  assert.match(html, /ΕΧΩ ΛΟΓΑΡΙΑΣΜΟ/);
  assert.match(account, /Χωρίς σύνδεση δεν ξεκινά νέα πρόοδος/);
  assert.match(account, /Χωρίς σύνδεση δεν ξεκινά νέα πρόοδος/);
});
test('first-entry signup reminder is removed without affecting startup readiness; guide replaces tab tour', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const startup = fs.readFileSync('js/inventory/quests-inventory.js', 'utf8');
  const css = fs.readFileSync('css/core/style.css', 'utf8');
  assert.doesNotMatch(html, /welcomeOverlay|welcomeDontShowAgain|welcomeContinueBtn|Υπενθύμιση εγγραφής/);
  assert.doesNotMatch(startup, /initializeWelcomeMessage|welcomeOverlay|welcomeDontShowAgain|welcomeContinueBtn/);
  assert.doesNotMatch(css, /welcome-overlay|welcome-card|welcome-note|welcome-dismiss|welcome-start-btn/);
  assert.match(startup, /window\.__ztWelcomeReady = true/);
  assert.match(startup, /dispatchEvent\(new Event\("ztWelcomeReady"\)\)/);
  const guides = fs.readFileSync('js/interface/style-preview.js', 'utf8');
  assert.doesNotMatch(guides, /zt-first-visit|ΜΙΑ ΜΙΚΡΗ ΞΕΝΑΓΗΣΗ|ΚΑΤΑΛΑΒΑ/);
  assert.match(guides, /ΟΔΗΓΟΣ ΠΑΙΧΝΙΔΙΟΥ|docs\/HOW_TO\.md/);
});
test('login and remember-device dialogs provide every required account-dialog control', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const dialogs = fs.readFileSync('js/account/account-dialogs.js', 'utf8');
  for (const id of ['zeldaLoginWizard','zeldaRememberDialog','zeldaLoginName','zeldaLoginCredentialLabel','zeldaLoginCredential','zeldaLoginError','zeldaLoginSubmit','zeldaRememberYes','zeldaRememberNo']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing account dialog element: ' + id);
  }
  assert.ok(!html.includes('id="zeldaLoginType"'), 'login dialog must not show a PIN/password selector');
  assert.ok(html.indexOf('id="zeldaLoginWizard"') < html.indexOf('src="./js/account/account-dialogs.js'));
  assert.match(dialogs, /zeldaCredentialType.*?password/);
  assert.ok(dialogs.includes('window.openZeldaLoginDialog=function(){document.getElementById("ztSettingsAccountDialog")?.close();'));
  assert.ok(dialogs.indexOf('document.getElementById("ztSettingsAccountDialog")?.close()') < dialogs.indexOf('login.hidden=false'));
  assert.ok(dialogs.includes('window.askZeldaRememberDevice=function()'));
});

test('manual login preserves the authenticated session on cloud outage and returns to Chronicle after success', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  const submit = account.slice(account.indexOf('async function zeldaAccountSubmit'), account.indexOf('window.zeldaAccountSubmit'));
  assert.match(submit, /renderZeldaAccount\(data\.player\);[\s\S]*?try\{\s*await initializeZeldaCloudState\(action==="registerZeldaPlayer"\);/);
  assert.match(submit, /Ο λογαριασμός συνδέθηκε, αλλά δεν φορτώθηκε ακόμη η πρόοδος cloud/);
  assert.match(submit, /document\.querySelector\('\.nav-btn\[data-tab="chronicle"\]'\)\?\.click\(\)/);
  assert.doesNotMatch(submit, /catch\(cloudError\)\{[^}]*renderZeldaAccount\(null\)/);
});

test('temporary startup network failure does not erase the stored Zelda player token', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  const init = account.slice(account.indexOf('async function initializeZeldaPlayer'), account.indexOf('updateZeldaCredentialField();'));
  assert.match(init, /if\(error\.status===401\)\{\s*clearZeldaPlayerToken\(\)/);
  assert.match(init, /A network\/cloud outage is not proof that the stored token is invalid/);
  assert.match(init, /Η σύνδεση παραμένει ενεργή/);
  assert.doesNotMatch(init, /else\{\s*renderZeldaAccount\(null\)/);
});

test('login name offers the remembered player-name list', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /id="zeldaLoginName"[^>]*list="zeldaSavedPlayers"/);
  assert.match(html, /id="zeldaSavedPlayers"/);
});

test('failed cloud reset restores the pre-reset game snapshot', () => {
  const state = fs.readFileSync('js/core/game-state.js', 'utf8');
  const reset = state.slice(state.indexOf('async function resetZeldaGameProgress'), state.indexOf('function scheduleZeldaCloudSave'));
  assert.match(reset, /const preResetState = captureZeldaGameState\(false\)/);
  assert.match(reset, /if \(error\.status !== 409\)\s*\{\s*writeZeldaGameState\(preResetState\)/);
  assert.doesNotMatch(reset, /ZeldaSideQuestReminders/); assert.match(reset, /saveZeldaCloudStateNow\(\)/);
});

test('Activity pairing opens the APK with the registered Zelda deep-link host', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(account, /seemsfunnyactivity:\/\/zelda-connect\?code=/);
});

test('Activity WebView can restore and persist a remembered Zelda player session securely', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(account, /bridge\.postMessage\("getSessionTokens"\)/);
  assert.match(account, /zeldaNativePlayerToken/);
  assert.match(account, /persistZeldaPlayerTokenInNative/);
  assert.match(account, /await setZeldaPlayerToken\(data\.playerToken,rememberDevice\)/);
  assert.match(account, /clearZeldaPlayerTokenInNative/);
  const tokenGetter = account.slice(account.indexOf('function getZeldaPlayerToken'), account.indexOf('function persistZeldaPlayerTokenInNative'));
  assert.match(tokenGetter, /return zeldaNativePlayerToken\|\|localStorage/);
});

test('failed Android secure token save clears stale native credentials and keeps the new local token', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  const start = account.indexOf('async function setZeldaPlayerToken');
  const end = account.indexOf('  function clearZeldaPlayerToken(){', start);
  assert.notEqual(start, -1, 'setZeldaPlayerToken must exist');
  assert.notEqual(end, -1, 'clearZeldaPlayerToken must exist after setZeldaPlayerToken');
  const save = account.slice(start, end);
  assert.match(save, /setItem\(rememberDevice\?ZELDA_PLAYER_TOKEN_KEY:ZELDA_SESSION_TOKEN_KEY,token\)/);
  assert.match(save, /if\(saved\)zeldaNativePlayerToken=token;[\s\S]*?else\{[\s\S]*?clearZeldaPlayerTokenInNative\(\)/);
  assert.match(save, /new token remains available in localStorage as the fallback/);
});

test('remembered login opens Chronicle; no remembered login opens Account', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(account, /showZeldaAuthGate\("Για να παίξεις[\s\S]*?",true\)/);
  assert.match(account, /showZeldaAuthGate\("Η σύνδεσή σου έληξε[\s\S]*?",true\)/);
  assert.match(account, /Έγινε αποσύνδεση[\s\S]*?",true\)/);
  assert.match(account, /zeldaNativePlayerToken\|\|localStorage\.getItem\(ZELDA_PLAYER_TOKEN_KEY\)\|\|\s*sessionStorage\.getItem\(ZELDA_SESSION_TOKEN_KEY\)/);
  assert.match(account, /Authenticated players start directly in the Chronicle[\s\S]*?data-tab="chronicle"/);
  const guide = fs.readFileSync('docs/HOW_TO.md', 'utf8');
  assert.match(guide, /παράθυρο \*\*Λογαριασμού\*\* με τις επιλογές/);
  assert.match(guide, /συνεχίζεις κανονικά στο Χρονικό/);
});


test('new-player registration uses Style01 and detects PIN or password without a type selector', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const css = fs.readFileSync('css/account/account-ui.css', 'utf8');
  const wizard = fs.readFileSync('js/account/register-wizard.js', 'utf8');
  const markup = html.slice(html.indexOf('id="zeldaRegisterWizard"'), html.indexOf('id="ztSettingsDifficultyDialog"'));
  assert.doesNotMatch(markup, /zeldaWizardType|ΤΡΟΠΟΣ ΣΥΝΔΕΣΗΣ/);
  assert.match(markup, /PIN Ή ΚΩΔΙΚΟΣ/);
  assert.match(css, /#zeldaRegisterWizard \.zelda-register-dialog[\s\S]*?background:linear-gradient\(180deg,#4b311b 0%,#2b1a0e 100%\)!important/);
  assert.match(wizard, /const pin=\/\^\\d\{4,8\}\$\//);
  assert.match(wizard, /originalType\.value=pin\?"pin":"password"/);
  assert.doesNotMatch(wizard, /zeldaWizardType|typeInput/);
});
