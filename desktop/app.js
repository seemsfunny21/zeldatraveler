'use strict';
/* Zelda Traveler desktop shell. The centre embeds the same game engine as
   mobile, so battles, Chronicle decisions and side quests share one account,
   one cloud save and one reward path. This shell only refreshes the rail;
   it never duplicates a save, step submission or reward. */
const API_URL = 'https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/zelda-account';
const PUBLISHABLE_KEY = 'sb_publishable_yh7HLMlh_EtnTOxLjqE8ZA_h7n6xSpQ';
const TOKEN_KEY = 'zeldaTravelerPlayerTokenV1';
const SESSION_KEY = 'zeldaTravelerSessionTokenV1';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
let player = null;
let state = null;
let stepDays = [];
let scenes = [];
let chapters = [];
let mapNodes = [];
let travelers = [];
let travelersLoaded = false;

function token() { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(SESSION_KEY) || ''; }
async function api(action, payload = {}, useToken = true) {
  const headers = {'Content-Type':'application/json', apikey:PUBLISHABLE_KEY};
  if (useToken && token()) headers.Authorization = 'Bearer ' + token();
  const response = await fetch(API_URL, {method:'POST', headers, cache:'no-store', body:JSON.stringify({action, ...payload})});
  let data = {};
  try { data = await response.json(); } catch (_) {}
  if (!response.ok || data.error) { const error = new Error(data.error || 'Δεν ήταν δυνατή η επικοινωνία με τον λογαριασμό Zelda.'); error.status = response.status; throw error; }
  return data;
}
function athensDate() {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const part = name => parts.find(item => item.type === name)?.value || '00';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function parseStory(text) {
  const chapterHeads = [...text.matchAll(/^ΚΕΦΑΛΑΙΟ\s+(\d+):\s*(.+)$/gim)];
  chapters = chapterHeads.map((match, index) => {
    const start = match.index;
    const end = index + 1 < chapterHeads.length ? chapterHeads[index + 1].index : text.length;
    const body = text.slice(start, end);
    const sceneHeads = [...body.matchAll(/^Ενότητα\s+(\d+)\.(\d+):\s*(.+)$/gim)];
    const chapterScenes = sceneHeads.map((sceneMatch, sceneIndex) => {
      const sceneStart = sceneMatch.index;
      const sceneEnd = sceneIndex + 1 < sceneHeads.length ? sceneHeads[sceneIndex + 1].index : body.length;
      const raw = body.slice(sceneStart, sceneEnd);
      const choiceAt = raw.search(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:/i);
      const narrative = (choiceAt >= 0 ? raw.slice(0, choiceAt) : raw)
        .replace(/^Ενότητα[^\n]*\n?/, '').replace(/^[-=]{3,}$/gm, '').trim();
      const choices = choiceAt >= 0
        ? [...raw.slice(choiceAt).matchAll(/^\s*(\d+)\.\s*(.+?)\s*$/gm)].map(item => item[2].replace(/\s*\(Side Quest\)\s*/i,'').trim())
        : [];
      return {
        id:`book_ch${String(match[1]).padStart(2,'0')}_sec_${String(sceneIndex + 1).padStart(2,'0')}`,
        chapter:Number(match[1]), section:`${sceneMatch[1]}.${sceneMatch[2]}`,
        title:sceneMatch[3].trim(), narrative, choices,
        image:`../images/scenes/chapter-${String(match[1]).padStart(2,'0')}/section-${String(sceneIndex + 1).padStart(2,'0')}.svg`
      };
    });
    return {number:Number(match[1]), title:match[2].trim(), scenes:chapterScenes};
  });
  scenes = chapters.flatMap(chapter => chapter.scenes);
}
async function loadStory() {
  const [response, nodesResponse] = await Promise.all([
    fetch('../story/a_link_to_the_past.txt', {cache:'no-cache'}),
    fetch('../data/runtime/world_map_nodes_v1.json?v=7', {cache:'no-cache'}).catch(() => null)
  ]);
  if (!response.ok) throw new Error('Δεν φορτώθηκε η ιστορία.');
  parseStory(await response.text());
  if (nodesResponse?.ok) {
    const data = await nodesResponse.json().catch(() => null);
    mapNodes = Array.isArray(data?.nodes) ? data.nodes : [];
  }
}
function currentChapter() {
  const number = Math.max(1, Math.min(14, num(state?.chapter, num(state?.activeQuestIndex) + 1 || 1)));
  return chapters.find(chapter => chapter.number === number) || chapters[0] || {number, title:'—', scenes:[]};
}
function currentScene() {
  const chapter = currentChapter();
  const index = Math.max(0, Math.min(chapter.scenes.length - 1, num(state?.storySceneIndex)));
  return chapter.scenes[index] || null;
}
function campaignDay() {
  const start = state?.campaignStartDate;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start || '')) return null;
  const diff = Math.floor((Date.parse(athensDate() + 'T12:00:00Z') - Date.parse(start + 'T12:00:00Z')) / 86400000);
  return Math.max(1, diff + 1);
}
function slug(name) { return String(name || '').toLowerCase().replace(/['’]/g,'').replace(/×/g,'x').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
function itemIcon(name) { return `../images/items/${slug(name)}.svg`; }
function unlockedItems() { return Array.isArray(state?.unlockedItems) ? state.unlockedItems.filter(item => typeof item === 'string') : []; }
function renderRail() {
  const battle = state?.battleState || {};
  const hearts = Math.max(0, Math.min(20, num(battle.hearts, 3)));
  const maxHearts = Math.max(3, Math.min(20, num(battle.maxHearts, 3)));
  $('hearts').innerHTML = [0,10].map(start => '<span class="hearts-row">' + Array.from({length:10}, (_, j) => { const i=start+j; return `<span class="${i < hearts ? '' : i < maxHearts ? 'lost' : 'slot'}" aria-hidden="true">♥</span>`; }).join('') + '</span>').join('');
  $('rupees').textContent = state ? num(battle.rupees).toLocaleString('el-GR') : '—';
  const supplies = [
    ...(num(battle.bottles) ? [{name:'Bottle', count:num(battle.bottles)}] : []),
    ...(num(battle.bombs) ? [{name:'Bombs', count:num(battle.bombs)}] : []),
    ...(num(battle.arrows) ? [{name:'Arrows', count:num(battle.arrows)}] : []),
    ...(num(battle.fairies) ? [{name:'Fairy', count:num(battle.fairies)}] : []),
    ...unlockedItems().filter(name => !['Green Tunic'].includes(name)).map(name => ({name, count:1}))
  ];
  const seen = new Set();
  const rail = supplies.filter(item => !seen.has(item.name) && seen.add(item.name)).slice(0, 8);
  $('railItems').innerHTML = Array.from({length:8}, (_, i) => rail[i]
    ? `<div class="rail-item" title="${esc(rail[i].name)}"><img loading="lazy" decoding="async" src="${itemIcon(rail[i].name)}" alt="" onerror="this.remove()"><b>x${rail[i].count}</b></div>`
    : '<div class="rail-item empty">◆</div>').join('');

  const today = athensDate();
  const day = state?.dailyAdventureState?.[today] || {};
  const todaySteps = num(stepDays.find(row => row.activity_date === today)?.steps);
  const earned = num(day.earnedSteps, todaySteps);
  // Locked day math, same as mobile: the counted day is 12,000 steps
  // (5,000 story + 2,000 bonus + 5,000 exploration), never adaptive.
  const dayPercent = state ? Math.max(0, Math.min(100, Math.round(Math.min(earned, 12000) / 12000 * 100))) : null;
  $('dayPercent').textContent = dayPercent === null ? '—' : dayPercent + '%';
  $('dayBar').style.width = (dayPercent || 0) + '%';
  const completed = new Set(Array.isArray(state?.completedMissionSteps) ? state.completedMissionSteps : []);
  // Same rule as mobile adventureProgressSteps: only story sections
  // count (side-quest ids never inflate it) and the reached current
  // section counts as its adventure day, so 1.3 shows 3/71 days
  // (36,000 / 852,000 on mobile). Edges: 0 before the start, 100% at
  // 71/71 sections, never 72 days.
  const completedScenes = scenes.filter(scene => completed.has(scene.id)).length;
  const adventureDays = !scenes.length ? 0
    : completedScenes >= scenes.length ? scenes.length
    : (completedScenes > 0 || earned > 0) ? Math.min(scenes.length, completedScenes + 1) : 0;
  const adventurePercent = state && scenes.length ? Math.round(adventureDays / scenes.length * 100) : null;
  $('adventurePercent').textContent = adventurePercent === null ? '—' : adventurePercent + '%';
  $('adventureBar').style.width = (adventurePercent || 0) + '%';
  renderActivity();
}
function renderActivity() {
  const rows = [];
  const encounters = Array.isArray(state?.worldTravelState?.encounterHistory) ? state.worldTravelState.encounterHistory.slice(-4).reverse() : [];
  encounters.forEach(item => rows.push({icon:'⚔', text:String(item?.enemyName || item?.name || item?.enemy || 'Μάχη στο μονοπάτι'), when:String(item?.date || '')}));
  const completedChapters = Array.isArray(state?.completedChapters) ? state.completedChapters : [];
  completedChapters.slice(-2).reverse().forEach(chapter => rows.push({icon:'▲', text:`Ολοκληρώθηκε το κεφάλαιο ${chapter}`, when:''}));
  const choices = state?.storyChoiceSelections && typeof state.storyChoiceSelections === 'object' ? Object.keys(state.storyChoiceSelections) : [];
  if (choices.length) rows.push({icon:'✎', text:`${choices.length} επιλογές ιστορίας καταγεγραμμένες`, when:''});
  const today = athensDate();
  const todaySteps = stepDays.find(row => row.activity_date === today);
  if (todaySteps) rows.unshift({icon:'◆', text:`${num(todaySteps.steps).toLocaleString('el-GR')} βήματα σήμερα από το κινητό`, when:today});
  $('activityLog').innerHTML = rows.length
    ? rows.slice(0, 5).map(row => `<div><span>${row.icon}</span><strong>${esc(row.text)}</strong><small>${esc(row.when)}</small></div>`).join('')
    : '<div><span>◉</span><strong>Δεν υπάρχει ακόμη καταγεγραμμένη δραστηριότητα.</strong><small></small></div>';
}
function renderChronicle() {
  const chapter = currentChapter();
  const scene = currentScene();
  $('chapterKicker').textContent = `ΚΕΦΑΛΑΙΟ ${chapter.number}`;
  $('chapterTitle').textContent = chapter.title || '—';
  const day = campaignDay();
  $('dayKicker').textContent = day ? `ΗΜΕΡΑ ${day}` : 'ΗΜΕΡΑ —';
  $('dayTitle').textContent = scene ? `ΕΝΟΤ. ${scene.section}` : 'ΠΡΟΒΟΛΗ';
  const location = state?.currentAdventureLocation || chapter.title || 'HYRULE';
  $('topLocation').textContent = `HYRULE — ${String(location).toUpperCase()}`;
  $('sceneLocation').textContent = String(location).toUpperCase();
  $('chronicleHead').textContent = scene ? `ΕΝΟΤΗΤΑ ${scene.section} · ${String(location).toUpperCase()}` : 'ΠΡΟΒΟΛΗ';
  if (!scene) {
    $('sceneTitle').textContent = state ? 'Η ιστορία δεν είναι διαθέσιμη.' : 'Συνδέσου για να δεις την πρόοδό σου.';
    $('sceneText').textContent = '';
    $('sceneChoices').innerHTML = '';
    return;
  }
  $('sceneImage').src = scene.image;
  $('sceneImage').onerror = event => { event.currentTarget.onerror = null; event.currentTarget.removeAttribute('src'); };
  $('sceneTitle').textContent = scene.title;
  $('sceneText').innerHTML = scene.narrative.split(/\n\s*\n/).filter(Boolean).map(paragraph => `<p>${esc(paragraph.trim())}</p>`).join('');
  const selected = state?.storyChoiceSelections?.[scene.id] ?? state?.storyChoiceSelections?.[scene.section];
  $('sceneChoices').innerHTML = scene.choices.slice(0, 2).map((choice, index) => `
    <article class="choice ${String(selected) === String(index + 1) ? 'selected' : ''}">
      <small>◉ ΠΡΟΒΟΛΗ</small><strong>${esc(choice)}</strong>
      <span>ΕΠΙΛΟΓΗ ${index === 0 ? 'A' : 'B'}${String(selected) === String(index + 1) ? ' · ΕΠΙΛΕΓΜΕΝΗ' : ''}</span>
    </article>`).join('') || '<article class="choice"><small>◉ ΠΡΟΒΟΛΗ</small><strong>Δεν υπάρχουν επιλογές σε αυτή την ενότητα.</strong></article>';
}
const MAP_DIMENSIONS = {light:[1920,1744], dark:[2280,2280]};
const DESKTOP_MAP_ZOOM = 1.55;
let desktopMapZoomTransform = {zoom:DESKTOP_MAP_ZOOM, offsetX:-27.5, offsetY:-27.5};
function containedMapPoint(point, dark) {
  const wrap = $('mapWrap');
  const [imageWidth, imageHeight] = MAP_DIMENSIONS[dark ? 'dark' : 'light'];
  const width = wrap?.clientWidth || 1100;
  const height = wrap?.clientHeight || 700;
  const viewportAspect = width / Math.max(1, height);
  const imageAspect = imageWidth / imageHeight;
  let widthPct = 100, heightPct = 100;
  if (imageAspect > viewportAspect) heightPct = viewportAspect / imageAspect * 100;
  else widthPct = imageAspect / viewportAspect * 100;
  return [(100 - widthPct) / 2 + num(point?.[0]) * widthPct / 100,
          (100 - heightPct) / 2 + num(point?.[1]) * heightPct / 100];
}
function setDesktopMapZoomFocus(point, dark) {
  const [fx, fy] = containedMapPoint(point, dark);
  const clampOffset = value => Math.min(0, Math.max(100 - 100 * DESKTOP_MAP_ZOOM, value));
  desktopMapZoomTransform = {
    zoom: DESKTOP_MAP_ZOOM,
    offsetX: clampOffset(50 - DESKTOP_MAP_ZOOM * fx),
    offsetY: clampOffset(50 - DESKTOP_MAP_ZOOM * fy)
  };
  const wrap = $('mapWrap');
  if (wrap) {
    wrap.style.setProperty('--zt-map-zoom', String(desktopMapZoomTransform.zoom));
    wrap.style.setProperty('--zt-map-offset-x', desktopMapZoomTransform.offsetX + '%');
    wrap.style.setProperty('--zt-map-offset-y', desktopMapZoomTransform.offsetY + '%');
    wrap.dataset.mapZoom = String(desktopMapZoomTransform.zoom);
  }
  return desktopMapZoomTransform;
}
function mapPoint(point, dark) {
  const [x, y] = containedMapPoint(point, dark);
  return [desktopMapZoomTransform.offsetX + desktopMapZoomTransform.zoom * x,
          desktopMapZoomTransform.offsetY + desktopMapZoomTransform.zoom * y];
}
function fogOpacity(distance) {
  if (!Number.isFinite(distance)) return 1;
  if (distance <= 13 * DESKTOP_MAP_ZOOM) return 0;
  if (distance >= 19 * DESKTOP_MAP_ZOOM) return 1;
  return Math.round((distance - 13 * DESKTOP_MAP_ZOOM) / (6 * DESKTOP_MAP_ZOOM) * 100) / 100;
}
function normalizeMapLocation(location) {
  const value = String(location || '').toLocaleLowerCase('el-GR');
  if (/pyramid|bomb shop/.test(value)) return 'Pyramid Shop';
  if (/ganon/.test(value)) return "Ganon's Tower";
  if (/ice lake/.test(value)) return 'Ice Lake';
  if (/ice palace/.test(value)) return 'Ice Palace';
  if (/misery mire|swamp of evil/.test(value)) return 'Misery Mire';
  if (/turtle rock/.test(value)) return 'Turtle Rock';
  if (/palace of darkness/.test(value)) return 'Palace of Darkness';
  if (/village of outcasts|thieves/.test(value)) return 'Village of Outcasts';
  if (/skull woods|skeleton forest/.test(value)) return 'Skull Woods';
  if (/great swamp|swamp palace/.test(value)) return 'Great Swamp';
  if (/dark world/.test(value)) return 'Dark World';
  if (/death mountain|tower of hera/.test(value)) return 'Death Mountain';
  if (/lost woods|lumberjack/.test(value)) return 'Lost Woods';
  if (/kakariko|blacksmith/.test(value)) return 'Kakariko Village';
  if (/magic shop/.test(value)) return 'Magic Shop';
  if (/haunted grove|flute boy/.test(value)) return 'Haunted Grove';
  if (/zora|waterfall of wishing/.test(value)) return "Zora's Domain";
  if (/lake hylia|pond of happiness/.test(value)) return 'Lake Hylia';
  if (/eastern/.test(value)) return 'Eastern Hyrule';
  if (/desert/.test(value)) return 'Desert of Mystery';
  if (/hyrule castle|castle|κάστρο/.test(value)) return 'Hyrule Castle';
  if (/sanctuary/.test(value)) return 'Sanctuary';
  if (/graveyard/.test(value)) return 'Graveyard';
  if (/link.?s house|opening|σπίτι/.test(value)) return "Link's House";
  return String(location || '').trim().split(/[→/—-]/)[0].trim();
}
function chapterMapLocation() {
  const chapter = Math.max(1, Math.min(14, num(state?.chapter, 1)));
  const section = Math.max(0, num(state?.storySceneIndex));
  if (chapter === 1) return section >= 5 && (state?.battleState?.defeatedBosses || []).includes('ball_chain_trooper') ? 'Sanctuary' : section === 0 ? "Link's House" : 'Hyrule Castle';
  if (chapter === 2) return section === 0 ? 'Sanctuary' : 'Eastern Hyrule';
  return ({2:'Kakariko Village',3:'Desert of Mystery',4:'Death Mountain',5:'Hyrule Castle',6:'Hyrule Castle',7:'Palace of Darkness',8:'Great Swamp',9:'Skull Woods',10:'Village of Outcasts',11:'Ice Palace',12:'Misery Mire',13:'Turtle Rock',14:"Ganon's Tower"})[chapter] || "Link's House";
}
const FALLBACK_MAP_POINTS = {"Link's House":[54,69],'Hyrule Castle':[50,48],'Sanctuary':[44,31],'Kakariko Village':[17,50],'Eastern Hyrule':[81,48],'Desert of Mystery':[15,82],'Death Mountain':[55,14],'Lost Woods':[14,18],'Lake Hylia':[74,84],'Palace of Darkness':[81,48],'Great Swamp':[50,84],'Skull Woods':[14,18],'Village of Outcasts':[17,50],'Ice Palace':[74,84],'Misery Mire':[18,82],'Turtle Rock':[85,14],"Ganon's Tower":[55,12],'Dark World':[50,47],'Pyramid Shop':[54,69]};
function renderMap() {
  const visitedRaw = Array.isArray(state?.visitedLocations) ? state.visitedLocations.filter(item => typeof item === 'string') : [];
  const locationForWorld = normalizeMapLocation(state?.worldTravelState?.isFreeRoam && state?.worldTravelState?.location ? state.worldTravelState.location : (state?.currentAdventureLocation || visitedRaw.at(-1) || chapterMapLocation()));
  const currentWorldNode = mapNodes.find(node => String(node.destination_name || node.name || '') === locationForWorld || node.name === locationForWorld);
  const dark = currentWorldNode ? currentWorldNode.world === 'dark' : ['Palace of Darkness','Great Swamp','Skull Woods','Village of Outcasts','Ice Palace','Misery Mire','Turtle Rock',"Ganon's Tower",'Dark World','Pyramid Shop'].includes(locationForWorld) || num(state?.chapter, 1) >= 7;
  const mapSrc = dark ? '../images/darkmap_hd.svg' : '../assets/maps/zelda_map_hd.svg'; if (!$('mapImage').src.endsWith(mapSrc.replace('../','/'))) $('mapImage').src = mapSrc;
  const location = locationForWorld || chapterMapLocation();
  $('mapLocation').textContent = location;
  const visited = visitedRaw.map(normalizeMapLocation).filter(Boolean);
  const seen = new Set([...visited, location]);
  const world = dark ? 'dark' : 'light';
  const nodes = mapNodes.filter(node => node?.world === world && Array.isArray(node.point));
  const destination = node => String(node.destination_name || node.name || '');
  const revealed = nodes.filter(node => seen.has(destination(node)) || seen.has(String(node.name || '')));
  const focusNode = nodes.find(node => destination(node) === location || node.name === location)
    || nodes.find(node => destination(node) === chapterMapLocation() || node.name === chapterMapLocation());
  setDesktopMapZoomFocus(focusNode?.point || FALLBACK_MAP_POINTS[location] || FALLBACK_MAP_POINTS[chapterMapLocation()] || FALLBACK_MAP_POINTS["Link's House"], dark);
  const points = revealed.map(node => mapPoint(node.point, dark));
  // Same fog as mobile: terrain clear to 13, gradient to 19, solid beyond,
  // only around places Link has actually visited plus the current place.
  let fog = '';
  for (let row = 0; row < 45; row++) for (let col = 0; col < 56; col++) {
    const cx = (col + .5) * 100 / 56, cy = (row + .5) * 100 / 45;
    const nearest = points.length ? Math.min(...points.map(([x,y]) => Math.hypot(cx - x, (cy - y) * .82))) : Infinity;
    const opacity = fogOpacity(nearest);
    if (opacity > 0) fog += `<span style="left:${col * 100 / 56}%;top:${row * 100 / 45}%;opacity:${opacity}"></span>`;
  }
  $('mapFog').innerHTML = fog;
  const pins = new Set(Array.isArray(state?.mapPins) ? state.mapPins.filter(x => typeof x === 'string') : []);
  $('mapLabels').innerHTML = revealed.map(node => {
    const [x,y] = mapPoint(node.point, dark);
    const current = destination(node) === location || node.name === location;
    return `<span class="map-label${current ? ' current' : ''}" style="left:${x}%;top:${y}%">${pins.has(destination(node)) ? '📌 ' : ''}${esc(node.label || destination(node))}</span>`;
  }).join('');
  const currentNode = nodes.find(node => destination(node) === location || node.name === location)
    || nodes.find(node => destination(node) === chapterMapLocation() || node.name === chapterMapLocation());
  const marker = $('mapMarker');
  if (marker && marker.parentElement) marker.parentElement.appendChild(marker);
  if (state) {
    const point = currentNode?.point || FALLBACK_MAP_POINTS[location] || FALLBACK_MAP_POINTS[chapterMapLocation()] || FALLBACK_MAP_POINTS["Link's House"];
    const [x,y] = mapPoint(point, dark);
    marker.style.left = x + '%'; marker.style.top = y + '%';
    marker.classList.toggle('marker-name-left', x > 72);
    $('mapMarkerName').textContent = player?.name || 'Link';
    marker.hidden = false;
    marker.removeAttribute('hidden');
  } else marker.hidden = true;
  $('mapInfo').innerHTML = [
    ['ΤΡΕΧΟΥΣΑ ΤΟΠΟΘΕΣΙΑ', location],
    ['ΚΟΣΜΟΣ', dark ? 'Σκοτεινός χάρτης' : 'Φωτεινός χάρτης'],
    ['ΕΠΙΣΚΕΦΘΕΝΤΑ ΜΕΡΗ', visited.length ? visited.slice(-6).join(' · ') : 'Δεν έχουν καταγραφεί ακόμη']
  ].map(([label, value]) => `<div class="info-card"><small>${label}</small><strong>${esc(value)}</strong></div>`).join('');
}
function bestGear(items, order) { return order.find(name => items.includes(name)) || null; }
function gearSlot(label, name) {
  return `<div class="gear-slot${name ? '' : ' empty'}">${name ? `<img src="${itemIcon(name)}" alt="" onerror="this.remove()">` : ''}<div><small>${label}</small><strong>${esc(name || 'Δεν αποκτήθηκε ακόμη')}</strong></div></div>`;
}
function renderItems() {
  const items = unlockedItems();
  const armor = bestGear(items, ['Red Mail','Blue Mail','Green Tunic']) || 'Green Tunic';
  const sword = bestGear(items, ['Golden Sword','Tempered Sword','Master Sword',"Fighter's Sword"]);
  const shield = bestGear(items, ['Mirror Shield','Red Shield',"Fighter's Shield"]);
  const bow = items.includes('Silver Arrows') ? 'Silver Arrows' : items.includes('Bow') ? 'Bow' : null;
  const armorClass = armor === 'Blue Mail' ? ' armor-blue' : armor === 'Red Mail' ? ' armor-red' : '';
  $('itemsHero').innerHTML = `
    <div class="gear-side">${gearSlot('ΠΑΝΟΠΛΙΑ', armor)}${gearSlot('ΣΠΑΘΙ', sword)}</div>
    <div class="link-stage${armorClass}"><img src="../images/link-battle.svg" alt="Link"><strong>LINK</strong><small>${esc(armor.toUpperCase())}</small></div>
    <div class="gear-side right">${gearSlot('ΑΣΠΙΔΑ', shield)}${gearSlot('ΤΟΞΟ', bow)}</div>`;
  $('itemsCount').textContent = state ? `${items.length} ΑΠΟΚΤΗΘΗΚΑΝ` : '—';
  $('itemsGrid').innerHTML = items.length ? items.map(name => `
    <article class="item-card"><img src="${itemIcon(name)}" alt="" onerror="this.remove()"><strong>${esc(name)}</strong><small>ΑΠΟΚΤΗΘΗΚΕ</small></article>`).join('')
    : '<article class="item-card locked"><strong>Δεν υπάρχουν ακόμη αντικείμενα.</strong></article>';
}
function renderMissions() {
  const completed = new Set(Array.isArray(state?.completedMissionSteps) ? state.completedMissionSteps : []);
  const current = currentScene();
  const completedScenes = scenes.filter(scene => completed.has(scene.id)).length;
  $('missionsCount').textContent = scenes.length ? `${completedScenes}/${scenes.length} ΕΝΟΤΗΤΕΣ` : '—';
  $('missionsList').innerHTML = chapters.map(chapter => {
    const done = chapter.scenes.filter(scene => completed.has(scene.id)).length;
    const isCurrent = current && chapter.number === current.chapter;
    const status = done === chapter.scenes.length && chapter.scenes.length ? 'ΟΛΟΚΛΗΡΩΘΗΚΕ' : isCurrent ? 'ΤΡΕΧΟΝ' : done ? 'ΣΕ ΕΞΕΛΙΞΗ' : 'ΚΛΕΙΔΩΜΕΝΟ';
    return `<article class="mission"><b>ΚΕΦ. ${chapter.number}</b><div><strong>${esc(chapter.title)}</strong><small>${done}/${chapter.scenes.length} ενότητες${isCurrent && current ? ' · Τώρα: Ενότητα ' + esc(current.section) + ' — ' + esc(current.title) : ''}</small></div><em>${status}</em></article>`;
  }).join('');
}

function renderTravelers() {
  $('travelersCount').textContent = travelersLoaded ? `${travelers.length} ΤΑΞΙΔΙΩΤΕΣ` : '—';
  if (!travelersLoaded) {
    $('travelersList').innerHTML = '<div class="travelers-empty">Επίλεξε «Ανανέωση» για να φορτώσεις τη λίστα ταξιδιωτών.</div>';
    return;
  }
  if (!travelers.length) {
    $('travelersList').innerHTML = '<div class="travelers-empty">Δεν υπάρχουν ακόμη ταξιδιώτες με καταγεγραμμένη πρόοδο.</div>';
    return;
  }
  const weaponNames = ["Golden Sword","Tempered Sword","Master Sword","Fighter's Sword","Silver Arrows","Bow","Magical Boomerang","Boomerang","Hookshot","Magic Hammer","Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna","Bombs","Shovel","Bug-Catching Net"];
  const armorNames = ["Red Mail","Blue Mail","Green Tunic"];
  const shieldNames = ["Mirror Shield","Red Shield","Fighter's Shield"];
  const best = (items, names) => names.find(name => items.some(value => String(value).toLowerCase() === name.toLowerCase())) || "";
  $('travelersList').innerHTML = travelers.map(item => {
    const battle = item.battle || {};
    const hearts = Math.max(0, Math.min(20, num(battle.hearts)));
    const maxHearts = Math.max(3, Math.min(20, num(battle.maxHearts, 3)));
    const items = Array.isArray(item.unlockedItems) ? item.unlockedItems : [];
    const weapon = best(items, weaponNames.slice(0,4));
    const armor = best(items, armorNames) || "Green Tunic";
    const shield = best(items, shieldNames);
    const extras = items.filter(name => !weaponNames.includes(name) && !armorNames.includes(name) && !shieldNames.includes(name)).slice(0,8);
    const updated = item.updatedAt ? new Date(item.updatedAt).toLocaleDateString('el-GR') : '—';
    const icon = name => `<img src="../images/items/${slug(name)}.svg" alt="" title="${esc(name)}" loading="lazy">`;
    return `<article class="traveler-card">
      <div class="traveler-card-head"><img class="traveler-link-avatar" src="../images/link-battle.svg" alt="Link"><div><strong>${esc(item.name)}</strong><small>ΚΕΦΑΛΑΙΟ ${num(item.chapter,1)} · ${esc(item.location || 'Άγνωστη περιοχή')}</small></div></div>
      <div class="traveler-showcase">
        <div class="traveler-showcase-link"><img src="../images/link-battle.svg" alt="Link"><div>${weapon ? icon(weapon) : ''}${icon(armor)}${shield ? icon(shield) : ''}</div></div>
        <div class="traveler-vitals"><span class="traveler-hearts">${'♥'.repeat(hearts)}<i>${'♡'.repeat(Math.max(0,maxHearts-hearts))}</i></span><span>${hearts}/${maxHearts}</span></div>
        <div class="traveler-resources"><span>◆ ${num(battle.rupees).toLocaleString('el-GR')} Ρουπίες</span><span>🧚 ${num(battle.fairies)} Νεράιδες</span><span>🧴 ${num(battle.bottles)}/4 Μπουκάλια</span></div>
      </div>
      <div class="traveler-items traveler-item-icons">${extras.length ? extras.map(name=>icon(name)).join('') : '<small>Δεν υπάρχουν άλλα αντικείμενα</small>'}</div>
      <small class="traveler-updated">Τελευταία ενημέρωση: ${esc(updated)}</small>
    </article>`;
  }).join('');
}
async function loadTravelers() {
  if (!token()) throw new Error('Συνδέσου πρώτα για να δεις τους ταξιδιώτες.');
  $('travelersList').innerHTML = '<div class="travelers-empty">Φόρτωση ταξιδιωτών…</div>';
  const result = await api('zeldaListTravelers');
  travelers = Array.isArray(result.travelers) ? result.travelers : [];
  travelersLoaded = true;
  renderTravelers();
}

function renderSettings() {
  const difficulty = state?.gameModeState?.difficulty || state?.gameModeState?.mode || 'Δεν έχει καταγραφεί';
  $('settingsCard').innerHTML = `
    <p><strong>Παίκτης:</strong> ${esc(player?.name || 'Μη συνδεδεμένος')}</p>
    <p><strong>Δυσκολία:</strong> ${esc(difficulty)}</p>
    <p>Τα βήματα έρχονται από το κινητό. Μάχες, αποφάσεις Χρονικού και side quests γίνονται εδώ με τον ίδιο λογαριασμό.</p>
    <button type="button" id="refreshView">ΑΝΑΝΕΩΣΗ ΠΡΟΒΟΛΗΣ</button>
    ${player ? '<button type="button" id="logoutView">ΑΠΟΣΥΝΔΕΣΗ</button>' : ''}`;
  if (!$('refreshView').dataset.bound) { $('refreshView').dataset.bound = '1'; $('refreshView').addEventListener('click', () => loadPlayer().catch(showError)); }
  if ($('logoutView') && !$('logoutView').dataset.bound) { $('logoutView').dataset.bound = '1'; $('logoutView').addEventListener('click', async () => {
    try { await api('logoutZeldaPlayer'); } catch (_) {}
    localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(SESSION_KEY);
    player = null; state = null; stepDays = []; travelers = []; travelersLoaded = false; renderAll(); $('loginOverlay').hidden = false;
  }); }
}
const VIEW_RENDERERS = {chronicle:renderChronicle,map:renderMap,items:renderItems,missions:renderMissions,travelers:renderTravelers,settings:renderSettings};
function renderActiveView() {
  const view = document.querySelector('.side-nav button.active')?.dataset.view || 'chronicle';
  VIEW_RENDERERS[view]?.();
}
function renderAll() {
  $('playerName').textContent = player?.name || 'Μη συνδεδεμένος';
  $('playerLevel').textContent = state ? `ΚΕΦΑΛΑΙΟ ${num(state.chapter, 1)}` : '—';
  const chapter = currentChapter(); const scene = currentScene(); const day = campaignDay();
  $('chapterKicker').textContent = `ΚΕΦΑΛΑΙΟ ${chapter.number}`;
  $('chapterTitle').textContent = chapter.title || '—';
  $('dayKicker').textContent = day ? `ΗΜΕΡΑ ${day}` : 'ΗΜΕΡΑ —';
  $('dayTitle').textContent = scene ? `ΕΝΟΤ. ${scene.section}` : 'ΠΛΗΡΗΣ ΛΕΙΤΟΥΡΓΙΑ';
  $('topLocation').textContent = `HYRULE — ${String(state?.currentAdventureLocation || chapter.title || 'HYRULE').toUpperCase()}`;
  renderRail();
}
function showError(error) { console.warn(error); $('loginOverlay').hidden = true; }
async function loadPlayer() {
  if (!token()) { player = null; state = null; stepDays = []; renderAll(); $('loginOverlay').hidden = true; return; }
  const [me, saved, steps] = await Promise.all([
    api('zeldaPlayerMe'), api('zeldaGetGameState'), api('zeldaPlayerSteps').catch(() => ({days:[]}))
  ]);
  player = me.player;
  state = saved.state || null;
  stepDays = Array.isArray(steps.days) ? steps.days : [];
  $('loginOverlay').hidden = true;
  renderAll();
}
let resizeFrame = 0;
window.addEventListener('resize', () => {
  if (resizeFrame || !document.getElementById('view-map')?.classList.contains('active')) return;
  resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; renderMap(); });
}, {passive:true});
$('refreshTravelers')?.addEventListener('click', () => loadTravelers().catch(error => { $('travelersList').innerHTML = `<div class="travelers-empty error">${esc(error.message)}</div>`; }));
let pendingDesktopView = 'chronicle';
let railRefreshBusy = false;
async function refreshRail() {
  if (railRefreshBusy || document.hidden) return;
  railRefreshBusy = true;
  try { await loadPlayer(); } catch (_) {} finally { railRefreshBusy = false; }
}
function openDesktopView(view) {
  pendingDesktopView = view;
  const frame = $('desktopGameFrame');
  const doc = frame?.contentDocument;
  if (!doc) return;
  const tab = view === 'travelers' ? 'settings' : view;
  doc.querySelector(`.nav-btn[data-tab="${tab}"]`)?.click();
  if (view === 'travelers') setTimeout(() => doc.querySelector('[data-settings-open="travelers"]')?.click(), 80);
}
document.querySelectorAll('.side-nav button[data-view]').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.side-nav button[data-view]').forEach(item => item.classList.toggle('active', item === button));
    openDesktopView(button.dataset.view);
    setTimeout(refreshRail, 1200);
  });
});
$('desktopGameFrame')?.addEventListener('load', () => { openDesktopView(pendingDesktopView); refreshRail(); });
window.addEventListener('focus', refreshRail);
window.addEventListener('storage', refreshRail);
document.addEventListener('visibilitychange', refreshRail);
setInterval(refreshRail, 20000);
$('loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const name = $('loginName').value.trim().normalize('NFC');
  const credential = $('loginCredential').value;
  const credentialType = /^\d{4,8}$/.test(credential) ? 'pin' : 'password';
  $('loginSubmit').disabled = true;
  $('loginError').textContent = '';
  try {
    const data = await api('loginZeldaPlayer', {name, credential, credentialType}, false);
    localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(SESSION_KEY);
    ($('loginRemember').checked ? localStorage : sessionStorage)
      .setItem($('loginRemember').checked ? TOKEN_KEY : SESSION_KEY, data.playerToken);
    await loadPlayer();
  } catch (error) {
    $('loginError').textContent = error.message;
  } finally {
    $('loginSubmit').disabled = false;
  }
});
(async () => {
  try { await loadStory(); } catch (error) { console.warn(error); }
  try { await loadPlayer(); } catch (error) {
    // Only an expired/invalid session is signed out. A temporary network
    // failure keeps the remembered login for the next opening.
    if (error?.status === 401) { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(SESSION_KEY); }
    player = null; state = null; renderAll(); showError(error);
  }
})();
