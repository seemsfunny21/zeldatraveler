import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('HOW_TO guide covers every requested category in Greek', () => {
  const guide = read('docs/HOW_TO.md');
  for (const heading of [
    'Τι περιέχει το παιχνίδι σήμερα',
    'Πρώτη είσοδος, λογαριασμός και Activity',
    'Οι πέντε βασικές οθόνες',
    'Χρονικό, επιλογές και πρόοδος ιστορίας',
    'Ημερήσιος στόχος και πώς υπολογίζονται τα βήματα',
    'Έξτρα βήματα, bonus και Σκοτεινό Μονοπάτι',
    'Καρδιές και ανάκτηση',
    'Δυσκολίες',
    'Μάχες δρόμου: πιθανότητα, αντικείμενα, νίκη, ήττα, υποχώρηση',
    'Αρχηγοί (bosses)',
    'Θάνατος, χαμένη ημέρα και επιστροφή',
    'Χάρτης, fog, περιοχές, ταξίδι και πινέζες',
    'Καταστήματα, Rupees και αγορές',
    'Αντικείμενα και εξοπλισμός',
    'Αποστολές: κύριες, παράπλευρες και κρυφές',
    'Ημέρα Περιπέτειας',
    'Ταξιδιώτες, ομάδα (party), μεταφορά βημάτων και κατάταξη',
    'Ο αυτόνομος παίκτης link',
    'Ρυθμίσεις: τι κάνει κάθε κουμπί',
    'Desktop έκδοση: μόνο προβολή',
    'Activity widgets',
    'Αποθήκευση, offline και ασφάλεια λογαριασμού',
    'Αναδυόμενα παράθυρα: τι μένει και τι αφαιρέθηκε',
    'Συχνές απορίες',
    'Τεχνική σύνοψη project για συντήρηση',
    'Γρήγορη κάρτα αναφοράς',
  ]) assert.match(guide, new RegExp(heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), heading);
  for (const fact of ['852.000', '36.000 / 852.000', '500', '1.000', '1.500', '2.000', 'Σίγουρη ήττα', '20.000', 'ΟΔΗΓΟΣ ΠΑΙΧΝΙΔΙΟΥ', 'δεν προστίθενται αυτόματα στην κύρια ενότητα']) {
    assert.ok(guide.includes(fact), fact);
  }
  assert.doesNotMatch(guide, /360\.000|Προσαρμοστικός ημερήσιος στόχος|στόχος δεν είναι ίδιος για όλους/);
  assert.match(guide, /Δεν υπάρχει πλέον ξεχωριστός πίνακας «Ροή ημέρας»/);
  assert.match(guide, /\| \*\*Βήματα\*\* \| Κατάσταση συγχρονισμού/);
  const spec = read('docs/SPEC.md');
  assert.doesNotMatch(spec, /360\.000|προσαρμόζεται ανάλογα/);
  assert.match(spec, /852\.000 = 71 ενότητες/);
  const sitemap = read('docs/SITEMAP.md');
  for (const fact of ['ΧΡΟΝΙΚΟ', 'ΧΑΡΤΗΣ', 'ΑΝΤΙΚΕΙΜΕΝΑ', 'ΑΠΟΣΤΟΛΕΣ', 'ΡΥΘΜΙΣΕΙΣ', 'ΠΡΟΒΟΛΗ ΜΟΝΟ', 'Πρόσκληση ομάδας', '36.000 / 852.000']) {
    assert.ok(sitemap.includes(fact), fact);
  }
});

test('guide is last Settings button, style01, categories from HOW_TO with search', () => {
  const html = read('index.html');
  const tiles = [...html.matchAll(/data-settings-open="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(tiles, ['account', 'difficulty', 'steps', 'save', 'battles', 'travelers', 'reading', 'estimate', 'admin', 'guide']);
  assert.match(html, /zt-settings-guide-tile[^>]*data-settings-open="guide"[^>]*aria-controls="ztSettingsGuideDialog"/);
  assert.match(html, /id="ztSettingsGuideDialog"[^>]*zt-guide-dialog|zt-guide-dialog[^>]*id="ztSettingsGuideDialog"/);
  assert.match(html, /id="ztGuideSearch"[^>]*type="search"/);
  const js = read('js/interface/style-preview.js');
  assert.match(js, /fetch\("\.\/docs\/HOW_TO\.md\?v=20261221-battle-quantity-controls"/);
  assert.match(js, /zt-guide-category/);
  assert.match(read('js/account/account-dialogs.js'), /guide: "ztSettingsGuideDialog"/);
  assert.match(read('sw.js'), /docs\/HOW_TO\.md/);
  const css = read('css/theme/style-01-system.css');
  assert.match(css, /\.zt-guide-panel\{[^}]*#fff6df/);
  assert.doesNotMatch(css.slice(css.indexOf('ΟΔΗΓΟΣ ΠΑΙΧΝΙΔΙΟΥ')), /#0f0|lightgreen|background:\s*(white|#fff)\b/i);
});

test('popup audit: tour/reminder removed, necessary gameplay popups remain', () => {
  const html = read('index.html');
  const js = read('js/interface/style-preview.js');
  assert.doesNotMatch(html, /sideQuestReminderOverlay|ΚΑΤΑΛΑΒΑ|welcomeOverlay/);
  assert.doesNotMatch(js, /zt-first-visit|ΚΑΤΑΛΑΒΑ|sideQuestReminderOverlay|welcomeOverlay/);
  assert.match(read('js/features/sidequest-reminders.js'), /no-op stub/); assert.doesNotMatch(read('js/features/sidequest-reminders.js'), /sideQuestReminderOverlay|addEventListener/);
  assert.equal(fs.existsSync(new URL('../css/components/sidequest-reminders.css', import.meta.url)), false);
  for (const id of ['storyChoiceConfirmOverlay', 'zeldaActionConfirmOverlay', 'travelEncounterCard', 'bossEncounterPopup', 'dailyRewardDialog', 'zeldaLoginWizard', 'zeldaRememberDialog']) {
    assert.ok(html.includes(id), id);
  }
  assert.doesNotMatch(read('js/world/world-travel.js'), /[^.]confirm\(/);
  assert.doesNotMatch(js, /[^.]confirm\(/);
});
