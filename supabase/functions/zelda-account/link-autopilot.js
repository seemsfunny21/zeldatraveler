// Autonomous daily player for the single "link" account.
//
// This module is deliberately pure: the Edge Function supplies the public
// game data and the saved state, and this code returns the next saved state
// plus a human-readable log. It mirrors the client rules that matter for a
// save (one story section per day, canonical gates, side-quest step budget,
// daily bonuses, shops, battles and death) without touching any other
// player's state. The caller is responsible for proving that the state
// belongs to link and for committing it atomically.

export const LINK_PLAYER_ID = "3aaf79d3-8097-48a9-9a6b-0785855ca696";
export const LINK_DAILY_STEPS = 20000;
// Hidden accelerated QA player. It is a separate inactive account, never a
// traveler/party/ranking participant; the Edge Function only lets the cron
// action run it and only the admin log can read its progress.
export const LINKFAST_PLAYER_ID = "2e51f15f-423d-466a-af75-af1b6f40bc06";
export const LINKFAST_DAILY_STEPS = 12000;
export const LINKFAST_MAX_SIMULATED_DAYS = 180;
// Visible autonomous companion player "Lapis": same autopilot rules as
// link, but a normal 12,000-step day and a visible traveler/ranking row.
export const LAPIS_PLAYER_ID = "b1efff68-4bd3-4d8d-b118-a6b1d39bb964";
export const LAPIS_DAILY_STEPS = 12000;
const DAILY_GOAL = 5000;
const SCENE_TARGET = 5000;
const SIDE_QUEST_BUDGET = 2000;
const SIDE_QUEST_TRAVEL = 1000;

const clone = (value) => JSON.parse(JSON.stringify(value ?? null));
const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const asObject = (value) => isObject(value) ? value : {};
const asArray = (value) => Array.isArray(value) ? value : [];
const int = (value, fallback = 0) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? number : fallback;
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Mirror of the client Shakes & Fidget-style round planner
// (js/features/game-modes.js planRounds). The total win percentage still
// decides the outcome; rounds only decide how many selected consumables are
// actually thrown, when a potion is drunk, and whether a bottled fairy has
// to revive Link. Victory stops at the killing blow, so unthrown items stay.
export function planBattleRounds({ won, chance, hearts, maxHearts, enemyPower, weapons = [], redPotions = 0, bluePotions = 0, greenPotions = 0, fairies = 0, magicPower = 100, random = Math.random }) {
  const rng = typeof random === "function" ? random : Math.random;
  const clampNum = (value, min, max) => Math.max(min, Math.min(max, value));
  const enemyHpMax = Math.max(4, Math.round(6 + enemyPower * 2 + Math.max(0, chance - 40) / 10));
  let enemyHp = enemyHpMax;
  let linkHearts = Math.max(1, Math.min(maxHearts, hearts));
  let magic = clampNum(magicPower, 0, 100);
  const thrown = [];
  const potionsUsed = { red: 0, blue: 0, green: 0 };
  let fairiesUsed = 0;
  const queue = [...weapons];
  const swordPower = Math.max(1, Math.round(2 + chance / 25));
  const enemyDamageBase = Math.max(1, Math.round(enemyPower));
  let guard = 0;
  while (guard++ < 40) {
    let weapon = null;
    while (queue.length && !weapon) {
      const candidate = queue.shift();
      if (candidate === "magic" && magic < 15) continue;
      weapon = candidate;
    }
    let damage;
    if (weapon) {
      thrown.push(weapon);
      if (weapon === "magic") magic = Math.max(0, magic - 15);
      damage = weapon === "goldenbee" ? 6 : weapon === "bomb" ? 4 : weapon === "bee" ? 3 : weapon === "magic" ? 3 : 2;
      damage += Math.floor(rng() * 3);
    } else {
      damage = swordPower + Math.floor(rng() * 3) - 1;
      if (rng() < 0.15) damage = 0;
      else if (rng() < 0.12) damage += 2;
    }
    enemyHp = Math.max(0, enemyHp - Math.max(0, damage));
    if (won && enemyHp <= 0) break;
    if (!won && guard >= 3 && enemyHp <= Math.max(1, Math.floor(enemyHpMax * 0.25))) enemyHp = Math.max(1, enemyHp);
    let enemyDamage = enemyDamageBase + Math.floor(rng() * 2) - (rng() < 0.35 ? 1 : 0);
    if (rng() < 0.15) enemyDamage = 0;
    else if (rng() < 0.10) enemyDamage += 1;
    linkHearts -= Math.max(0, enemyDamage);
    if (linkHearts <= 0) {
      if (fairiesUsed < fairies) {
        fairiesUsed++;
        linkHearts = maxHearts;
      } else if (won) {
        linkHearts = 1;
      } else {
        break;
      }
    }
    if (linkHearts <= Math.max(1, Math.floor(maxHearts / 3))) {
      if (potionsUsed.blue < bluePotions) {
        potionsUsed.blue++;
        linkHearts = maxHearts;
        magic = 100;
      } else if (potionsUsed.red < redPotions) {
        potionsUsed.red++;
        linkHearts = maxHearts;
      }
    }
    if (magic < 15 && potionsUsed.green < greenPotions && queue.includes("magic")) {
      potionsUsed.green++;
      magic = 100;
    }
    if (won && guard >= 12) { enemyHp = 0; break; }
    if (!won && guard >= 14) break;
  }
  return { thrown, potionsUsed, fairiesUsed, endHearts: won ? Math.max(1, linkHearts) : 0, endMagic: magic };
}
const validDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return false;
  const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  return date.getUTCFullYear() === +match[1] && date.getUTCMonth() === +match[2] - 1 && date.getUTCDate() === +match[3];
};
const addDays = (date, days) => {
  const parsed = new Date(String(date) + "T12:00:00Z");
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
};
const normalizeItem = (value) => String(value || "").toLocaleLowerCase("en").replace(/[^a-z0-9]/g, "");
const uniqueStrings = (values) => [...new Set(asArray(values).filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()))];
const nextBattleSequence = (history) => asArray(history).reduce((highest, entry) => {
  const sequence = int(entry?.sequence);
  return sequence > highest ? sequence : highest;
}, 0) + 1;
const hasResolvedBattle = (history, battleId) => !!battleId &&
  asArray(history).some((entry) => isObject(entry) && entry.battleId === battleId);
const recordBattleHistory = (history, fields) => {
  const entry = { ...fields };
  if (!entry.battleId) entry.battleId = "link-" + entry.date + "-" + nextBattleSequence(history) + "-" + entry.enemyId;
  entry.sequence = nextBattleSequence(history);
  if (!entry.recordedAt) entry.recordedAt = new Date().toISOString();
  if (hasResolvedBattle(history, entry.battleId)) return null;
  history.push(entry);
  return entry;
};

const ITEM_ALIASES = {
  bow: "Bow", magic_hammer: "Magic Hammer", hookshot: "Hookshot",
  fire_rod: "Fire Rod", ice_rod: "Ice Rod", silver_arrows: "Silver Arrows",
  master_sword: "Master Sword", tempered_sword: "Tempered Sword", golden_sword: "Golden Sword",
};
const ITEM_EVENTS = {
  lamp: ["lamp_obtained"], lantern: ["lamp_obtained"], mushroom: ["mushroom_obtained"],
  magicpowder: ["magic_powder_obtained"], halfmagic: ["half_magic_obtained"],
  fighterssword: ["fighter_sword_obtained"], fightersshield: ["fighter_shield_obtained"],
  zorasflippers: ["zora_flippers_obtained"], ethermedallion: ["ether_medallion_obtained"],
  quakemedallion: ["quake_medallion_obtained"], bombosmedallion: ["bombos_medallion_obtained"],
  boomerang: ["boomerang_obtained"], firerod: ["fire_rod_obtained"],
  caneofsomaria: ["cane_of_somaria_obtained"], icerod: ["ice_rod_obtained"],
  bow: ["bow_obtained"], mastersword: ["master_sword_claimed", "master_sword_obtained"],
  powerglove: ["power_glove_obtained"], moonpearl: ["moon_pearl_obtained"],
  magichammer: ["magic_hammer_obtained"], titansmitt: ["titans_mitt_obtained"],
  hookshot: ["hookshot_obtained"], pegasusboots: ["pegasus_boots_obtained"],
  magicmirror: ["magic_mirror_obtained"], shovel: ["shovel_obtained"], flute: ["flute_obtained"],
  temperedsword: ["tempered_sword_obtained"], goldensword: ["golden_sword_obtained"],
  redshield: ["red_shield_obtained"], mirrorshield: ["mirror_shield_obtained"],
  bluemail: ["blue_mail_obtained"], redmail: ["red_mail_obtained"],
  magicalboomerang: ["magical_boomerang_obtained"], silverarrows: ["silver_arrows_obtained"],
  bigkey: ["big_key_obtained"], icepalacebigkey: ["ice_palace_big_key_obtained"],
  turtlerockbigkey: ["turtle_rock_big_key_obtained"], ganonstowerbigkey: ["ganons_tower_big_key_obtained"],
};
const REWARD_EVENTS = {
  "zelda rescued": ["zelda_rescued"], "sanctuary reached": ["sanctuary_reached"],
  "dark world unlocked": ["dark_world_unlocked"], "pegasus boots": ["pegasus_boots_obtained"],
  "zora's flippers": ["zora_flippers_obtained"], shovel: ["shovel_obtained"], flute: ["flute_obtained"],
  "magic mirror": ["magic_mirror_obtained"], "ether medallion": ["ether_medallion_obtained"],
  "quake medallion": ["quake_medallion_obtained"], "silver arrows": ["silver_arrows_obtained"],
  "golden sword": ["golden_sword_obtained"],
};
const REGIONAL_LOCATIONS = ["Link's House", "Hyrule Castle", "Sanctuary", "Kakariko Village", "Eastern Hyrule", "Desert of Mystery", "Death Mountain", "Lost Woods", "Dark World", "Palace of Darkness", "Great Swamp", "Skull Woods", "Village of Outcasts", "Pyramid Shop", "Ice Palace", "Misery Mire", "Ganon's Tower", "Lake Hylia", "Skeleton Forest", "Lake of Ill Omen", "Ice Lake", "Magic Shop", "Zora's Domain", "Haunted Grove", "Graveyard", "Turtle Rock", "Bomb Shop"];
const REGIONAL_DARK = new Set(["Dark World", "Palace of Darkness", "Great Swamp", "Skull Woods", "Village of Outcasts", "Pyramid Shop", "Ice Palace", "Misery Mire", "Ganon's Tower", "Skeleton Forest", "Lake of Ill Omen", "Ice Lake", "Turtle Rock", "Bomb Shop"]);
const REGIONAL_ENEMIES = [
  { id: "octorok", name: "Octorok", world: "light", difficulty: 1, minChapter: 1, locations: ["Link's House", "Hyrule Castle", "Eastern Hyrule", "Lake Hylia", "Kakariko Village"] },
  { id: "moblin", name: "Moblin", world: "light", difficulty: 2, minChapter: 1, locations: ["Lost Woods", "Kakariko Village", "Haunted Grove", "Sanctuary", "Skeleton Forest", "Village of Outcasts"] },
  { id: "leever", name: "Leever", world: "light", difficulty: 2, minChapter: 2, locations: ["Desert of Mystery", "Eastern Hyrule", "Lake Hylia"] },
  { id: "zora", name: "Zora", world: "light", difficulty: 3, minChapter: 3, locations: ["Zora's Domain", "Lake Hylia", "Magic Shop"] },
  { id: "hinox", name: "Hinox", world: "dark", difficulty: 3, minChapter: 6, locations: ["Dark World", "Great Swamp", "Skull Woods", "Village of Outcasts", "Pyramid Shop"] },
  { id: "pikit", name: "Pikit", world: "dark", difficulty: 3, minChapter: 7, locations: ["Skeleton Forest", "Skull Woods", "Village of Outcasts", "Dark World"] },
  { id: "stalfos", name: "Stalfos", world: "dark", difficulty: 4, minChapter: 8, locations: ["Ice Palace", "Ice Lake", "Lake of Ill Omen", "Turtle Rock", "Ganon's Tower"] },
  { id: "gibdo", name: "Gibdo", world: "dark", difficulty: 4, minChapter: 9, locations: ["Misery Mire", "Great Swamp", "Graveyard", "Dark World", "Palace of Darkness"] },
];
const DARK_LOCATIONS = new Set([
  "Dark World", "Palace of Darkness", "Great Swamp", "Skull Woods", "Village of Outcasts",
  "Pyramid Shop", "Pyramid of Power", "Ice Palace", "Ice Lake", "Lake of Ill Omen",
  "Skeleton Forest", "Misery Mire", "Turtle Rock", "Ganon's Tower", "Bomb Shop",
]);

export function normalizeTravelLocation(location) {
  const value = String(location || "").toLocaleLowerCase("el-GR");
  if (/pyramid of power|pyramid shop|bomb shop/.test(value)) return "Pyramid Shop";
  if (/ganon/.test(value)) return "Ganon's Tower";
  if (/ice lake/.test(value)) return "Ice Lake";
  if (/ice palace/.test(value)) return "Ice Palace";
  if (/swamp of evil|misery mire/.test(value)) return "Misery Mire";
  if (/dark world[^,]*death mountain|dark death mountain|dark world graveyard|dark world smithy|dark world plateau|northeast dark world|dark world/.test(value)) return "Dark World";
  if (/death mountain|tower of hera/.test(value)) return "Death Mountain";
  if (/lost woods|lumberjack/.test(value)) return "Lost Woods";
  if (/kakariko|blacksmith|well south/.test(value)) return "Kakariko Village";
  if (/magic shop/.test(value)) return "Magic Shop";
  if (/haunted grove|flute boy/.test(value)) return "Haunted Grove";
  if (/waterfall of wishing|zora/.test(value)) return "Zora's Domain";
  if (/cave east of lake hylia|lake hylia|pond of happiness/.test(value)) return "Lake Hylia";
  if (/eastern palace|eastern/.test(value)) return "Eastern Hyrule";
  if (/desert palace|desert/.test(value)) return "Desert of Mystery";
  if (/hyrule castle|castle/.test(value)) return "Hyrule Castle";
  if (/sanctuary/.test(value)) return "Sanctuary";
  if (/link.?s house|opening|σπίτι/.test(value)) return "Link's House";
  if (/great swamp|swamp palace|swamp/.test(value)) return "Great Swamp";
  if (/village of outcasts|thieves/.test(value)) return "Village of Outcasts";
  if (/skull woods/.test(value)) return "Skull Woods";
  if (/turtle rock/.test(value)) return "Turtle Rock";
  if (/graveyard/.test(value)) return "Graveyard";
  return String(location || "").trim().split(/[→/—-]/)[0].trim();
}

function chapterLocation(chapter, sceneIndex = 0, defeatedBosses = []) {
  const n = int(chapter, 1);
  if (n === 1) return sceneIndex >= 5 && asArray(defeatedBosses).includes("ball_chain_trooper") ? "Sanctuary" : sceneIndex === 0 ? "Link's House" : "Hyrule Castle";
  if (n === 2) return sceneIndex === 0 ? "Sanctuary" : "Eastern Hyrule";
  if (n === 5) return sceneIndex === 0 ? "Lost Woods" : "Hyrule Castle";
  return ({
    3: "Desert of Mystery", 4: "Death Mountain", 6: "Hyrule Castle",
    7: "Palace of Darkness", 8: "Great Swamp", 9: "Skull Woods", 10: "Village of Outcasts",
    11: "Ice Palace", 12: "Misery Mire", 13: "Turtle Rock", 14: "Ganon's Tower",
  })[n] || "Link's House";
}

const BOSS_BY_CHAPTER = {
  1: ["ball_chain_trooper"], 2: ["armos_knights"], 3: ["lanmolas"], 4: ["moldorm"],
  6: ["agahnim_1"], 7: ["helmasaur_king"], 8: ["arrghus"], 9: ["mothula"], 10: ["blind"],
  11: ["kholdstare"], 12: ["vitreous"], 13: ["trinexx"], 14: ["agahnim_2", "ganon"],
};
const REWARDS_BY_SECTION = {
  "1.1": ["Lamp"], "1.3": ["Fighter's Sword", "Fighter's Shield"], "1.4": ["Boomerang"],
  "1.6": ["Big Key", "Zelda rescued"], "2.4": ["Big Key", "Bow"],
  "2.5": ["Pendant of Courage", "Heart Container", "Rupees 100"], "3.1": ["Pegasus Boots", "Book of Mudora"],
  "3.4": ["Big Key", "Power Glove"], "3.5": ["Pendant of Power", "Heart Container", "Rupees 100"],
  "4.1": ["Magic Mirror"], "4.4": ["Big Key", "Moon Pearl"], "4.5": ["Pendant of Wisdom", "Heart Container", "Rupees 100"],
  "5.3": ["Master Sword"], "5.5": ["Dark World unlocked"], "6.5": ["Dark World unlocked"],
  "7.4": ["Big Key", "Magic Hammer"], "7.5": ["Crystal 1", "Heart Container", "Rupees 100"],
  "8.4": ["Big Key", "Hookshot"], "8.5": ["Crystal 2", "Heart Container", "Rupees 100"],
  "9.4": ["Big Key", "Fire Rod"], "9.5": ["Crystal 3", "Heart Container", "Rupees 100"],
  "10.4": ["Big Key", "Titan's Mitt"], "10.5": ["Crystal 4", "Heart Container", "Rupees 100"],
  "11.4": ["Ice Palace Big Key", "Blue Mail"], "11.5": ["Crystal 5", "Heart Container", "Rupees 100"],
  "12.4": ["Big Key", "Cane of Somaria"], "12.5": ["Crystal 6", "Heart Container", "Rupees 100"],
  "13.4": ["Turtle Rock Big Key", "Mirror Shield"],
  "13.5": ["Crystal 7", "Heart Container", "Seventh Maiden rescued", "Rupees 100"],
  "14.4": ["Ganon's Tower Big Key", "Red Mail"], "14.5": ["Rupees 100", "The End"],
};
const SIDE_QUEST_DEFINITIONS = {
  "1.2:2": { location: "Hyrule Castle", rewards: ["Rupees 50"] },
  "1.6:2": { location: "Kakariko Village", rewards: ["Fairy"] },
  "2.1:2": { location: "Eastern Hyrule", requires_items: ["Bottle"], rewards: ["Fairy"] },
  "2.5:2": { location: "Kakariko Village", requires_missing_items: ["Pegasus Boots"], rewards: ["Rupees 50"] },
  "3.1:2": { location: "Desert of Mystery", rewards: ["Rupees 50"] },
  "3.5:2": { location: "Kakariko Village", requires_items: ["Bottle"], rewards: ["Fairy"] },
  "4.1:2": { location: "Death Mountain", requires_missing_items: ["Magic Mirror"], event_ids: ["old_man_route_completed"], completes_checklist_ids: ["quest_old_man_route"], rewards: ["Rupees 50"] },
  "7.1:2": { location: "Haunted Grove", requires_missing_items: ["Shovel", "Flute"], event_ids: ["flute_boy_shovel_given", "flute_boy_event_completed"], completes_checklist_ids: ["item_shovel", "quest_flute_boy"], rewards: ["Shovel", "Flute"] },
  "5.4:2": { location: "Kakariko Village", requires_items: ["Bottle"], rewards: ["Fairy"] },
  "6.5:2": { location: "Dark World", requires_items: ["Magic Mirror"], requires_event: "agahnim_first_defeated", rewards: ["Rupees 50"] },
  "8.1:2": { location: "Great Swamp", rewards: ["Rupees 50"] },
  "10.1:2": { location: "Village of Outcasts", rewards: ["Rupees 50"] },
  "9.1:2": { location: "Skull Woods", rewards: ["Rupees 50"] },
  "11.1:1": { location: "Ice Lake", rewards: ["Rupees 50"] },
  "12.1:2": { location: "Death Mountain", requires_items: ["Book of Mudora", "Master Sword"], requires_missing_items: ["Ether Medallion"], event_ids: ["ether_medallion_obtained"], completes_checklist_ids: ["medallion_ether"], rewards: ["Ether Medallion"] },
  "13.1:2": { location: "Dark World", requires_event: "agahnim_first_defeated", requires_missing_items: ["Quake Medallion"], event_ids: ["quake_medallion_obtained"], completes_checklist_ids: ["medallion_quake"], rewards: ["Quake Medallion"] },
  "14.3:1": { location: "Dark World", requires_items: ["Bow", "Super Bomb"], requires_event: "super_bomb_delivered", requires_missing_items: ["Silver Arrows"], completes_checklist_ids: ["upgrade_silver_arrows"], rewards: ["Silver Arrows"] },
  "14.3:2": { location: "Pyramid Shop", requires_items: ["Tempered Sword"], requires_event: "super_bomb_delivered", requires_missing_items: ["Golden Sword"], completes_checklist_ids: ["upgrade_sword_golden"], rewards: ["Golden Sword"] },
};

export function parseLinkGameData(data) {
  const questData = clone(data?.questData || {});
  const quests = asArray(questData.main_quests).map((quest) => ({ ...quest, missions: clone(asArray(quest.missions)) }));
  const lines = String(data?.storyText || "").replace(/\r/g, "").split("\n");
  const headings = lines.map((line, index) => ({ line: line.trim(), index }))
    .filter((item) => /^Ενότητα\s+\d+\.\d+:/i.test(item.line));
  const scenesByChapter = new Map();
  for (let chapter = 1; chapter <= 14; chapter++) {
    const group = headings.filter((item) => int(item.line.match(/^Ενότητα\s+(\d+)/)?.[1]) === chapter);
    if (!group.length) throw new Error("Missing story chapter " + chapter);
    const quest = quests.find((item) => int(item.chapter) === chapter);
    const scenes = group.map((heading, index) => {
      const next = headings.find((item) => item.index > heading.index);
      const body = lines.slice(heading.index + 1, next ? next.index : lines.length).join("\n");
      const match = heading.line.match(/^Ενότητα\s+(\d+)\.(\d+):\s*(.*)$/);
      const section = match[1] + "." + match[2];
      const choiceMatch = body.match(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:\s*([\s\S]*)$/i);
      const choices = choiceMatch
        ? [...choiceMatch[1].matchAll(/^\s*(\d+)\.\s*(.+?)\s*$/gm)].map((choice, choiceIndex) => ({
          id: String(choiceIndex + 1),
          source_number: String(choice[1]),
          event_id: "story_choice_" + section.replace(".", "_") + "_" + String(choiceIndex + 1),
          text: String(choice[2]).replace(/\s*\(Side Quest\)/i, "").trim(),
          requires_side_quest: /\(Side Quest\)/i.test(choice[2]),
        }))
        : [];
      for (const choice of choices.filter((item) => item.requires_side_quest)) {
        choice.side_quest_id = "story_sidequest_" + section.replace(".", "_") + "_" + choice.id;
        const definition = SIDE_QUEST_DEFINITIONS[section + ":" + choice.source_number];
        if (!definition) throw new Error("Missing side quest definition " + section + ":" + choice.source_number);
        if (quest && !quest.missions.some((mission) => mission.id === choice.side_quest_id)) {
          quest.missions.push({
            id: choice.side_quest_id, kind: "optional", title: choice.text, location: definition.location,
            rewards: [...(definition.rewards || [])], requires_items: [...(definition.requires_items || [])],
            requires_missing_items: [...(definition.requires_missing_items || [])],
            requires_event: definition.requires_event || "", event_ids: [...(definition.event_ids || [])],
            completes_checklist_ids: [...(definition.completes_checklist_ids || [])], step_target: SIDE_QUEST_BUDGET,
          });
        }
      }
      const last = index === group.length - 1;
      return {
        id: "book_ch" + String(chapter).padStart(2, "0") + "_sec_" + String(index + 1).padStart(2, "0"),
        chapter, section, title: String(match[3] || "").trim(), choices,
        rewards: [...(REWARDS_BY_SECTION[section] || [])],
        event_ids: last ? [...asArray(quest?.completion_events)] : (section === "3.1" ? ["pegasus_boots_obtained", "book_of_mudora_used"] : section === "4.1" ? ["magic_mirror_obtained", "old_man_route_completed"] : []),
        boss_ids: last ? [...(BOSS_BY_CHAPTER[chapter] || [])] : [],
        chapter_end: last,
      };
    });
    scenesByChapter.set(chapter, scenes);
  }
  const addMission = (chapter, mission) => {
    const quest = quests.find((item) => int(item.chapter) === chapter);
    if (quest && !quest.missions.some((item) => item.id === mission.id)) quest.missions.push(mission);
  };
  addMission(8, { id: "story_sidequest_zora_flippers", kind: "optional", title: "Zora's Flippers", location: "Zora's Domain", rewards: ["Zora's Flippers"], rupee_cost: 500, requires_missing_items: ["Zora's Flippers"], step_target: 2000, event_ids: ["zora_flippers_obtained"], completes_checklist_ids: ["item_flippers"] });
  addMission(7, { id: "story_sidequest_bombos_medallion", kind: "optional", title: "Bombos Medallion", location: "Desert of Mystery", rewards: ["Bombos Medallion"], requires_items: ["Book of Mudora", "Master Sword", "Magic Mirror"], requires_missing_items: ["Bombos Medallion"], step_target: 2000, event_ids: ["bombos_medallion_obtained"], completes_checklist_ids: ["medallion_bombos"] });
  addMission(11, { id: "story_sidequest_ice_rod", kind: "optional", title: "Ice Rod", location: "Lake Hylia", rewards: ["Ice Rod"], requires_items: ["Bombs"], requires_missing_items: ["Ice Rod"], step_target: 2000, event_ids: ["ice_rod_obtained"], completes_checklist_ids: ["item_ice_rod"] });
  const sceneCount = [...scenesByChapter.values()].reduce((sum, scenes) => sum + scenes.length, 0);
  if (sceneCount !== 71 || quests.length !== 14) throw new Error("Unexpected Zelda game data shape");
  return {
    questData, quests, scenesByChapter,
    battleData: data?.battleData || {}, shopData: data?.shopData || {}, travelData: data?.travelData || {},
  };
}

function freshState(today, playerId) {
  return {
    schemaVersion: 12, stateOwnerPlayerId: playerId, sideQuestReminderState: null,
    chapter: 1, activeQuestIndex: 0, storySceneIndex: 0, storySceneSteps: 0, storySceneOpenedDate: today, storySceneOpenedId: "book_ch01_sec_01", backfillEmergencyRollback20261218: false, storySceneStepMultiplier: 1,
    campaignStartDate: today, walkingDates: {}, activeSideQuestId: "", activeSideQuestType: "",
    sideQuestProgressById: {}, sideQuestTravelProgressById: {}, currentAdventureLocation: "Link's House",
    storyChoiceSelections: {},
    battleState: { hearts: 3, maxHearts: 3, fairies: 0, usedFairies: 0, heartPieces: 0, bottles: 0, rupees: 0, magicPower: 100, maxMagic: 100, potions: { red: 0, green: 0, blue: 0 }, bombs: 0, maxBombs: 10, arrows: 0, maxArrows: 30, bees: 0, goldenBees: 0, defeatedBosses: [], retryFromHome: false, deferred: false },
    bonusEquipmentState: {}, dailyAdventureState: {},
    worldTravelState: { isFreeRoam: false, location: "", route: null, lastProcessedByDate: {}, pendingEncounter: null, encounterHistory: [], recovery: null, npcSideQuest: null, heartRecoveryByDate: {} },
    unlockedItems: ["Green Tunic"], completedMissionSteps: [], completedOptionalSteps: [],
    completedChapters: [], completedStoryEvents: [], campaignCompleted: false,
    endgameState: { mode: "story", expansionReady: false, expansionId: "", roamDays: 0, lastRoamDate: "", lastRoute: [] },
    visitedLocations: ["Link's House"], gameModeState: { mode: "hardcore", lastChangedDate: "", lastDeathDate: "" },
    gameModeActivity: null,
    activityApplied: { byDate: {}, resetBaselineByDate: {}, storyAdvancedByDate: {}, sideQuestOnlyDates: {}, deathLostDays: {}, bonusPoolByDate: {} },
  };
}

function reachedSwordShieldSection(state) {
  const completedChapters = asArray(state.completedChapters).map((x) => int(x));
  const completedScenes = uniqueStrings(state.completedMissionSteps);
  if (completedChapters.includes(1) || completedScenes.includes("book_ch01_sec_02") || completedScenes.includes("book_ch01_sec_03")) return true;
  const chapter = Math.max(int(state.chapter, 1), int(state.activeQuestIndex) + 1);
  return chapter > 1 || (chapter === 1 && int(state.storySceneIndex) >= 2);
}
function normalizeSwordShieldState(state) {
  const reached = reachedSwordShieldSection(state);
  const itemKeys = new Set(["fighterssword", "mastersword", "temperedsword", "goldensword", "swordupgrade", "fightersshield", "redshield", "mirrorshield"]);
  const eventIds = new Set(["fighter_sword_obtained", "fighter_shield_obtained", "master_sword_claimed", "master_sword_obtained", "tempered_sword_obtained", "golden_sword_obtained", "red_shield_obtained", "mirror_shield_obtained"]);
  const beforeItems = uniqueStrings(state.unlockedItems);
  const beforeEvents = uniqueStrings(state.completedStoryEvents);
  const unlocked = [];
  const seen = new Set();
  for (const item of beforeItems) {
    const key = normalizeItem(item);
    if (!reached && itemKeys.has(key)) continue;
    const canonical = key === "fighterssword" ? "Fighter's Sword" : key === "fightersshield" ? "Fighter's Shield" : item;
    const canonicalKey = normalizeItem(canonical);
    if (seen.has(canonicalKey)) continue;
    seen.add(canonicalKey);
    unlocked.push(canonical);
  }
  const events = [];
  const seenEvents = new Set();
  for (const eventId of beforeEvents) {
    if (!reached && eventIds.has(eventId)) continue;
    if (seenEvents.has(eventId)) continue;
    seenEvents.add(eventId);
    events.push(eventId);
  }
  const added = [];
  if (reached) {
    for (const item of ["Fighter's Sword", "Fighter's Shield"]) {
      if (!seen.has(normalizeItem(item))) { unlocked.push(item); added.push(item); }
    }
    for (const eventId of ["fighter_sword_obtained", "fighter_shield_obtained"]) {
      if (!seenEvents.has(eventId)) events.push(eventId);
    }
  }
  state.unlockedItems = unlocked;
  state.completedStoryEvents = events;
  return { reached, added, changed: JSON.stringify(beforeItems) !== JSON.stringify(unlocked) || JSON.stringify(beforeEvents) !== JSON.stringify(events) };
}

function normalizeState(input, today, playerId) {
  const state = isObject(input) ? clone(input) : freshState(today, playerId);
  if (state.stateOwnerPlayerId && state.stateOwnerPlayerId !== playerId) {
    throw new Error("Refusing to run autopilot for a state owned by another player");
  }
  state.schemaVersion = 12;
  state.stateOwnerPlayerId = playerId;
  state.chapter = clamp(int(state.chapter, 1), 1, 14);
  state.activeQuestIndex = clamp(int(state.activeQuestIndex, state.chapter - 1), 0, 13);
  state.storySceneIndex = Math.max(0, int(state.storySceneIndex));
  state.storySceneSteps = Math.max(0, int(state.storySceneSteps));
  state.storySceneOpenedDate = validDate(state.storySceneOpenedDate) ? state.storySceneOpenedDate : today;
  state.storySceneOpenedId = String(state.storySceneOpenedId || "").slice(0, 180);
  state.backfillEmergencyRollback20261218 = state.backfillEmergencyRollback20261218 === true;
  state.storySceneStepMultiplier = 1;
  state.campaignStartDate = validDate(state.campaignStartDate) ? state.campaignStartDate : today;
  state.walkingDates = asObject(state.walkingDates);
  state.activeSideQuestId = String(state.activeSideQuestId || "");
  state.activeSideQuestType = ["mission", "checklist", "event", "regional"].includes(state.activeSideQuestType) ? state.activeSideQuestType : "";
  if (!state.activeSideQuestId || !state.activeSideQuestType) { state.activeSideQuestId = ""; state.activeSideQuestType = ""; }
  state.sideQuestProgressById = asObject(state.sideQuestProgressById);
  state.sideQuestTravelProgressById = asObject(state.sideQuestTravelProgressById);
  state.currentAdventureLocation = String(state.currentAdventureLocation || chapterLocation(state.chapter, state.storySceneIndex, asArray(state.battleState?.defeatedBosses)));
  state.storyChoiceSelections = asObject(state.storyChoiceSelections);
  const battle = asObject(state.battleState);
  battle.maxHearts = clamp(int(battle.maxHearts, Math.max(3, int(battle.hearts, 3))), 3, 20);
  battle.hearts = clamp(int(battle.hearts, battle.maxHearts), 1, battle.maxHearts);
  battle.fairies = clamp(int(battle.fairies), 0, 4);
  battle.usedFairies = Math.max(0, int(battle.usedFairies));
  battle.heartPieces = clamp(int(battle.heartPieces), 0, 3);
  battle.bottles = clamp(int(battle.bottles), 0, 4);
  battle.rupees = Math.max(0, int(battle.rupees));
  battle.maxMagic = clamp(int(battle.maxMagic, 100), 1, 100);
  battle.magicPower = clamp(int(battle.magicPower, battle.maxMagic), 0, battle.maxMagic);
  battle.potions = { red: clamp(int(battle.potions?.red), 0, 4), green: clamp(int(battle.potions?.green), 0, 4), blue: clamp(int(battle.potions?.blue), 0, 4) };
  battle.maxBombs = clamp(int(battle.maxBombs, 10), 10, 50);
  battle.bombs = clamp(int(battle.bombs), 0, battle.maxBombs);
  battle.maxArrows = clamp(int(battle.maxArrows, 30), 30, 70);
  battle.arrows = clamp(int(battle.arrows), 0, battle.maxArrows);
  battle.bees = clamp(int(battle.bees), 0, 4);
  battle.goldenBees = clamp(int(battle.goldenBees), 0, 1);
  battle.defeatedBosses = uniqueStrings(battle.defeatedBosses);
  battle.retryFromHome = battle.retryFromHome === true;
  battle.deferred = battle.deferred === true;
  state.battleState = battle;
  state.bonusEquipmentState = asObject(state.bonusEquipmentState);
  state.dailyAdventureState = asObject(state.dailyAdventureState);
  const travel = asObject(state.worldTravelState);
  travel.isFreeRoam = travel.isFreeRoam === true;
  travel.location = String(travel.location || "");
  travel.route = isObject(travel.route) ? travel.route : null;
  travel.lastProcessedByDate = asObject(travel.lastProcessedByDate);
  travel.pendingEncounter = isObject(travel.pendingEncounter) ? travel.pendingEncounter : null;
  travel.encounterHistory = asArray(travel.encounterHistory).slice(-100);
  travel.recovery = isObject(travel.recovery) ? travel.recovery : null;
  travel.npcSideQuest = isObject(travel.npcSideQuest) ? travel.npcSideQuest : null;
  state.worldTravelState = travel;
  state.unlockedItems = uniqueStrings(state.unlockedItems);
  if (!state.unlockedItems.includes("Green Tunic")) state.unlockedItems.push("Green Tunic");
  state.completedMissionSteps = uniqueStrings(state.completedMissionSteps);
  state.completedOptionalSteps = uniqueStrings(state.completedOptionalSteps);
  state.completedChapters = [...new Set(asArray(state.completedChapters).map((x) => int(x)).filter((x) => x >= 1 && x <= 14))].sort((a, b) => a - b);
  state.completedStoryEvents = uniqueStrings(state.completedStoryEvents);
  state.campaignCompleted = state.campaignCompleted === true || state.completedStoryEvents.includes("triforce_reached");
  const endgame = asObject(state.endgameState);
  state.endgameState = {
    mode: state.campaignCompleted ? "free_roam" : "story",
    // Expansion-ready: inventory/progress are preserved untouched; a future
    // post-Triforce expansion only flips expansionId/status, never resets.
    expansionReady: state.campaignCompleted,
    expansionId: state.campaignCompleted ? String(endgame.expansionId || "post_triforce") : "",
    roamDays: Math.max(0, int(endgame.roamDays)),
    lastRoamDate: validDate(endgame.lastRoamDate) ? endgame.lastRoamDate : "",
    lastRoute: uniqueStrings(endgame.lastRoute).slice(-6),
  };
  state.visitedLocations = uniqueStrings(state.visitedLocations).slice(-80);
  state.gameModeState = { mode: "hardcore", lastChangedDate: String(state.gameModeState?.lastChangedDate || ""), lastDeathDate: String(state.gameModeState?.lastDeathDate || "") };
  state.gameModeActivity = isObject(state.gameModeActivity) ? state.gameModeActivity : null;
  const applied = asObject(state.activityApplied);
  state.activityApplied = {
    byDate: asObject(applied.byDate), resetBaselineByDate: asObject(applied.resetBaselineByDate),
    storyAdvancedByDate: asObject(applied.storyAdvancedByDate), sideQuestOnlyDates: asObject(applied.sideQuestOnlyDates),
    deathLostDays: asObject(applied.deathLostDays), bonusPoolByDate: asObject(applied.bonusPoolByDate),
  };
  normalizeSwordShieldState(state);
  /* Canonical hold (linkfast step audit 2026-12-30): an old save that
     completed a story detour early must not keep Pegasus Boots before
     chapter 3 / 3.1 or Magic Mirror before 4.1 is completed. The detour
     completion itself is preserved, so the item is rescued at its proper
     point instead of stranding the save. */
  {
    const chapter = Math.max(int(state.chapter, 1), int(state.activeQuestIndex) + 1);
    const bootsReached = state.completedChapters.includes(2) || chapter >= 3;
    const mirrorReached = state.completedChapters.includes(4) || chapter > 4 ||
      (chapter === 4 && int(state.storySceneIndex) >= 1) ||
      state.completedMissionSteps.includes("book_ch04_sec_01");
    if (!bootsReached) {
      state.unlockedItems = state.unlockedItems.filter((item) => normalizeItem(item) !== "pegasusboots");
      state.completedStoryEvents = state.completedStoryEvents.filter((eventId) => eventId !== "pegasus_boots_obtained");
    }
    if (!mirrorReached) {
      state.unlockedItems = state.unlockedItems.filter((item) => normalizeItem(item) !== "magicmirror");
      state.completedStoryEvents = state.completedStoryEvents.filter((eventId) => eventId !== "magic_mirror_obtained");
    }
  }
  /* Canonical rescue (2026-12-27): a completed section whose permanent
     reward item is missing from the save (e.g. Bow from 2.4 before the
     Armos Knights, who require it) would block Link forever. Restore
     only permanent items of already-completed sections; never rupees,
     hearts or consumables, and never anything ahead of progress. */
  for (const stepId of state.completedMissionSteps) {
    const match = String(stepId).match(/^book_ch(\d+)_sec_(\d+)$/);
    if (!match) continue;
    const section = String(int(match[1])) + "." + String(int(match[2]));
    for (const reward of asArray(REWARDS_BY_SECTION[section])) {
      if (/rupees|heart container|fairy|zelda rescued|dark world|the end/i.test(String(reward))) continue;
      if (!state.unlockedItems.includes(reward)) state.unlockedItems.push(reward);
    }
  }
  return state;
}

class LinkAutopilot {
  constructor(state, data, today, random, options = {}) {
    this.state = state;
    this.data = data;
    this.today = today;
    this.dailySteps = Math.max(1, int(options.dailySteps, LINK_DAILY_STEPS));
    this.playerName = String(options.playerName || "Link").slice(0, 24);
    this.random = typeof random === "function" ? random : Math.random;
    this.actions = [];
    this.logEntries = [];
    this.errors = [];
    this.battles = [];
    this.purchases = [];
    this.sideQuests = [];
    this.rewards = [];
    this.travelUsed = false;
    this.storyAdvanced = false;
    const applied = clamp(int(state.activityApplied.byDate[today]), 0, this.dailySteps);
    this.remaining = this.dailySteps - applied;
    this.pool = Math.min(this.remaining, clamp(int(state.activityApplied.bonusPoolByDate[today]), 0, SIDE_QUEST_BUDGET));
    this.chapterBefore = this.currentChapter();
    this.sectionBefore = this.currentScene()?.section || "";
  }

  log(text, category = "") {
    if (!text) return;
    const message = String(text).slice(0, 500);
    this.actions.push(message);
    const inferred = category || (
      /Επέλεξε|επιλογή|διαδρομή στην ενότητα/i.test(message) ? "choice" :
      /Νίκησε|Έχασε|υποχώρη|μάχη|χτύπησε|εξαντλήθηκε/i.test(message) ? "battle" :
      /Αγόρασε|Χρησιμοποίησε .*Potion/i.test(message) ? "item" :
      /Μπόνους|Σκοτεινό μονοπάτι|Traveler's Charm/i.test(message) ? "bonus" :
      /παράπλευρη αποστολή|αποστολή του ταξιδιώτη/i.test(message) ? "side_quest" :
      /Ταξίδεψε|διαδρομή προς|διαδρομή επιστροφής/i.test(message) ? "travel" :
      /Δεν ξεκίνησε|χρειάζεται ακόμη|περιμένει|χάθηκε|συνεχίζεται χωρίς/i.test(message) ? "warning" :
      /ενότητα|Κεφάλαιο|Triforce|βήματα στην ενότητα/i.test(message) ? "story" : "action"
    );
    const entry = {
      seq: this.logEntries.length + 1,
      date: this.today,
      category: inferred,
      message,
      chapter: this.currentChapter(),
      section: this.currentScene()?.section || "",
      location: this.currentLocation(),
      hearts: this.battle().hearts,
      maxHearts: this.battle().maxHearts,
      rupees: this.battle().rupees,
    };
    this.logEntries.push(entry);
    if (inferred === "warning") this.errors.push(message);
  }
  battle() { return this.state.battleState; }
  quest(index = this.state.activeQuestIndex) { return this.data.quests[index] || null; }
  currentChapter() { return int(this.quest()?.chapter, this.state.chapter || 1); }
  scenes(chapter = this.currentChapter()) { return this.data.scenesByChapter.get(chapter) || []; }
  currentScene() {
    const scenes = this.scenes();
    this.state.storySceneIndex = clamp(this.state.storySceneIndex, 0, Math.max(0, scenes.length - 1));
    return scenes[this.state.storySceneIndex] || null;
  }
  hasItem(itemId) {
    const key = normalizeItem(itemId);
    if (key === "bottle" && this.battle().bottles > 0) return true;
    if (this.state.unlockedItems.some((item) => normalizeItem(item) === key)) return true;
    const alias = Object.entries(ITEM_ALIASES).find(([name, canonical]) => normalizeItem(name) === key || normalizeItem(canonical) === key);
    return !!alias && this.state.unlockedItems.some((item) => normalizeItem(item) === normalizeItem(alias[0]) || normalizeItem(item) === normalizeItem(alias[1]));
  }
  hasEvent(eventId) {
    if (!eventId || this.state.completedStoryEvents.includes(eventId)) return true;
    if (eventId === "agahnim_first_defeated" && this.battle().defeatedBosses.includes("agahnim_1")) return true;
    if (eventId === "zelda_delivered_to_sanctuary" && this.state.completedChapters.includes(1)) return true;
    const missionMap = {
      zelda_delivered_to_sanctuary: "book_ch01_sec_06", desert_palace_first_section: "book_ch03_sec_01",
      master_sword_claimed: "book_ch05_sec_03", turtle_rock_region_reached: "book_ch13_sec_01",
      turtle_rock_outer_ledge_reached: "book_ch13_sec_02",
    };
    if (missionMap[eventId] && this.state.completedMissionSteps.includes(missionMap[eventId])) return true;
    const boss = /^boss_(.+)_defeated$/.exec(eventId);
    return !!(boss && this.battle().defeatedBosses.includes(boss[1]));
  }
  campaignDays() {
    return Object.keys(this.state.walkingDates).filter((date) =>
      validDate(date) && date >= this.state.campaignStartDate && date <= this.today &&
      this.state.walkingDates[date] === true && this.state.activityApplied.deathLostDays[date] !== true).length;
  }
  chapterUnlocked(index) {
    if (index <= 0) return true;
    if (index >= this.data.quests.length) return false;
    const quest = this.data.quests[index];
    const chapter = int(quest.chapter, index + 1);
    if (chapter >= 14 && this.campaignDays() < 30) return false;
    if (!asArray(quest.unlock_events).every((eventId) => this.hasEvent(eventId))) return false;
    for (let required = 1; required < chapter; required++) {
      if (!this.state.completedChapters.includes(required)) return false;
    }
    return true;
  }
  locationUnlocked(location) {
    const canonical = normalizeTravelLocation(location);
    const locations = asArray(this.data.travelData.world_locations);
    if (!locations.includes(canonical)) return false;
    const rule = this.data.travelData.world_location_unlocks?.[canonical] || { chapter: 1 };
    if (rule.requiresEvent && !this.hasEvent(rule.requiresEvent)) return false;
    if (rule.completedChapter) {
      const required = int(rule.completedChapter, 1);
      return this.state.completedChapters.includes(required) || this.currentChapter() > required;
    }
    const required = int(rule.chapter, 1);
    const index = this.data.quests.findIndex((quest) => int(quest.chapter) === required);
    return index >= 0 ? this.chapterUnlocked(index) : this.currentChapter() >= required;
  }
  currentLocation() {
    const travel = this.state.worldTravelState;
    if (this.battle().retryFromHome) return "Link's House";
    if (travel.isFreeRoam && travel.location) return travel.location;
    return chapterLocation(this.currentChapter(), this.state.storySceneIndex, this.battle().defeatedBosses);
  }
  setLocation(location, freeRoam = false) {
    const canonical = normalizeTravelLocation(location);
    this.state.currentAdventureLocation = canonical;
    this.state.worldTravelState.isFreeRoam = freeRoam;
    this.state.worldTravelState.location = freeRoam ? canonical : "";
    this.addVisited(canonical);
  }
  addVisited(location) {
    const canonical = normalizeTravelLocation(location);
    if (!canonical) return;
    if (!this.state.visitedLocations.includes(canonical)) {
      this.state.visitedLocations.push(canonical);
      this.state.visitedLocations = this.state.visitedLocations.slice(-80);
    }
  }
  emptyBottles() {
    const battle = this.battle();
    const filled = battle.fairies + battle.bees + battle.goldenBees +
      Object.values(battle.potions).reduce((sum, value) => sum + int(value), 0);
    return Math.max(0, battle.bottles - filled);
  }
  rupeeReserve() {
    let reserve = 0;
    if (!this.hasItem("Zora's Flippers") && this.currentChapter() >= 5) reserve = Math.max(reserve, 500);
    if (!this.hasEvent("super_bomb_delivered") && !this.hasItem("Super Bomb") &&
        this.state.completedChapters.includes(11) && this.state.completedChapters.includes(12)) {
      reserve = Math.max(reserve, 100);
    }
    return reserve;
  }
  grantRewards(rewards) {
    const granted = [];
    for (const raw of asArray(rewards)) {
      const reward = String(raw || "").trim();
      if (!reward) continue;
      const lower = reward.toLocaleLowerCase("en");
      const battle = this.battle();
      // Canonical hold: never grant Boots/Mirror ahead of their story point,
      // even if a detour was completed early in an older save.
      if (lower === "pegasus boots" && !this.state.completedChapters.includes(2) && this.currentChapter() < 3) continue;
      if (lower === "magic mirror" && !this.state.completedChapters.includes(4) && this.currentChapter() < 4) continue;
      if (lower === "magic mirror" && this.currentChapter() === 4 && this.state.storySceneIndex < 1 &&
          !this.state.completedMissionSteps.includes("book_ch04_sec_01") &&
          !(this.state.storySceneSteps >= 5000 && this.currentScene()?.id === "book_ch04_sec_01")) continue;
      const bombCapacity = /^maximum\s+(\d+)\s+bombs?$/i.exec(reward);
      const arrowCapacity = /^maximum\s+(\d+)\s+arrows?$/i.exec(reward);
      if (bombCapacity) battle.maxBombs = clamp(int(bombCapacity[1], 10), 10, 50);
      if (arrowCapacity) battle.maxArrows = clamp(int(arrowCapacity[1], 30), 30, 70);
      if (lower.includes("piece of heart")) {
        battle.heartPieces += 1;
        if (battle.heartPieces >= 4) {
          battle.heartPieces -= 4;
          battle.maxHearts = Math.min(20, battle.maxHearts + 1);
          battle.hearts = battle.maxHearts;
        }
      }
      if (lower.includes("heart container")) {
        battle.maxHearts = Math.min(20, battle.maxHearts + 1);
        battle.hearts = battle.maxHearts;
      }
      if (/^bottle\s+\d+\s*\/\s*4$/i.test(reward) || lower === "bottle") battle.bottles = Math.min(4, battle.bottles + 1);
      if (reward === "Arrows") battle.arrows = Math.min(battle.maxArrows, battle.arrows + 10);
      if (reward === "Bombs") {
        battle.bombs = Math.min(battle.maxBombs, battle.bombs + 10);
        if (!this.hasItem("Bombs")) this.state.unlockedItems.push("Bombs");
      }
      if (lower === "fairy" || lower === "fairy bottle") {
        if (this.emptyBottles() > 0) battle.fairies = Math.min(4, battle.fairies + 1);
        else battle.rupees += 20;
      }
      const rupeeMatch = /rupees?\s*(\d+)/i.exec(reward);
      if (rupeeMatch) battle.rupees += int(rupeeMatch[1]);
      const catalog = asArray(this.data.questData.inventory_catalog);
      const found = catalog.find((item) => normalizeItem(item.name) === normalizeItem(reward) || normalizeItem(item.id) === normalizeItem(reward));
      if (found && !this.state.unlockedItems.includes(found.id)) this.state.unlockedItems.push(found.id);
      if (this.data.quests.some((quest) => asArray(quest.major_items).some((item) => normalizeItem(item) === normalizeItem(reward))) &&
          !this.state.unlockedItems.includes(reward)) this.state.unlockedItems.push(reward);
      if (normalizeItem(reward).includes("bigkey") && !this.state.unlockedItems.includes(reward)) this.state.unlockedItems.push(reward);
      for (const eventId of [...(ITEM_EVENTS[normalizeItem(reward)] || []), ...(REWARD_EVENTS[lower] || [])]) {
        if (!this.state.completedStoryEvents.includes(eventId)) this.state.completedStoryEvents.push(eventId);
      }
      if (lower === "silver arrows") {
        for (const item of ["silver_arrows", "Silver Arrows"]) if (!this.state.unlockedItems.includes(item)) this.state.unlockedItems.push(item);
      }
      if (["master sword", "tempered sword", "golden sword"].includes(lower)) {
        for (const item of [reward, "sword_upgrade"]) if (!this.state.unlockedItems.includes(item)) this.state.unlockedItems.push(item);
      }
      granted.push(reward);
      if (!this.rewards.includes(reward)) this.rewards.push(reward);
    }
    const battle = this.battle();
    battle.hearts = clamp(battle.hearts, 1, battle.maxHearts);
    battle.heartPieces = clamp(battle.heartPieces, 0, 3);
    battle.bottles = clamp(battle.bottles, 0, 4);
    battle.rupees = Math.max(0, int(battle.rupees));
    return granted;
  }
  addEvents(events) {
    for (const eventId of uniqueStrings(events)) {
      if (!this.state.completedStoryEvents.includes(eventId)) this.state.completedStoryEvents.push(eventId);
    }
  }
  awardScene(scene) {
    this.grantRewards(scene.rewards);
    this.addEvents(scene.event_ids);
    const guaranteed = {
      2: "heart_container_boss_1", 3: "heart_container_boss_2", 4: "heart_container_boss_3",
      7: "heart_container_boss_4", 8: "heart_container_boss_5", 9: "heart_container_boss_6",
      10: "heart_container_boss_7", 11: "heart_container_boss_8", 12: "heart_container_boss_9",
      13: "heart_container_boss_10",
    }[this.currentChapter()];
    if (guaranteed && asArray(scene.rewards).some((reward) => String(reward).toLowerCase().includes("heart container")) &&
        !this.state.completedOptionalSteps.includes(guaranteed)) {
      this.state.completedOptionalSteps.push(guaranteed);
    }
  }

  findSideQuest(type, id) {
    if (type === "mission") {
      for (const quest of this.data.quests) {
        const item = asArray(quest.missions).find((mission) => mission.id === id && mission.kind === "optional");
        if (item) return { ...item, ownerChapter: int(quest.chapter) };
      }
    }
    if (type === "checklist") {
      for (const group of asArray(this.data.questData.optional_checklist)) {
        const item = asArray(group.items).find((entry) => entry.id === id);
        if (item) return { ...item, groupId: group.id };
      }
    }
    return null;
  }
  sideQuestRequirementsMet(item) {
    if (asArray(item.requires_items).some((required) => !this.hasItem(required))) return false;
    const any = asArray(item.requires_any_items);
    if (any.length && !any.some((required) => this.hasItem(required))) return false;
    if (asArray(item.requires_missing_items).some((required) => this.hasItem(required))) return false;
    if (item.requires_event && !this.hasEvent(item.requires_event)) return false;
    return true;
  }
  sideQuestAvailable(type, item) {
    if (!item) return false;
    if (type === "mission") {
      if (this.state.completedMissionSteps.includes(item.id)) return false;
      if (int(item.ownerChapter, 1) > this.currentChapter()) return false;
      // Story detours belong to their own section (linkfast step audit
      // 2026-12-30): owner chapter alone let 1.6/2.5/3.5 detours complete
      // days early, including Pegasus Boots before Eastern Palace.
      const detour = /^story_sidequest_(\d+)_(\d+)_\d+$/.exec(String(item.id || ""));
      if (detour) {
        const detourChapter = int(detour[1]);
        const detourSection = int(detour[2]);
        const currentChapter = this.currentChapter();
        const currentSection = this.state.storySceneIndex + 1;
        if (detourChapter > currentChapter) return false;
        if (detourChapter === currentChapter && detourSection > currentSection) return false;
        if (detourChapter === currentChapter && detourSection === currentSection) {
          const scene = this.currentScene();
          const bossIds = asArray(scene?.boss_ids);
          if (bossIds.length && !bossIds.every((bossId) => this.battle().defeatedBosses.includes(bossId))) return false;
        }
      }
    } else {
      if (this.state.completedOptionalSteps.includes(item.id)) return false;
      if (!item.reward && !asArray(item.completes_checklist_ids).length) return false;
      if (int(item.min_chapter) > this.currentChapter()) return false;
    }
    if (!this.sideQuestRequirementsMet(item)) return false;
    if (item.location && !this.locationUnlocked(item.location)) return false;
    const cost = Math.max(0, int(item.rupee_cost));
    if (cost && this.battle().rupees < cost) return false;
    if (cost && item.id === "bottle_01" && !this.hasItem("Zora's Flippers") &&
        this.currentChapter() >= 5 && this.battle().rupees - cost < 500) return false;
    return true;
  }
  sideQuestScore(type, item) {
    const rewards = type === "mission" ? asArray(item.rewards) : [item.reward].filter(Boolean);
    const text = (item.id + " " + rewards.join(" ")).toLowerCase();
    let score = 100;
    const nextQuest = this.data.quests[this.state.activeQuestIndex + 1];
    const unlockEvents = asArray(nextQuest?.unlock_events);
    const givesEvent = [...asArray(item.event_ids), item.completes_event].filter(Boolean);
    if (unlockEvents.some((eventId) => givesEvent.includes(eventId))) score += 1200;
    if (/silver arrows|golden sword|tempered sword/.test(text)) score += 900;
    else if (/magic mirror|zora's flippers|ether medallion|quake medallion|ice rod/.test(text)) score += 850;
    else if (/magic cape|cane of byrna|bombos|half magic/.test(text)) score += 700;
    else if (/bottle/.test(text)) score += 650;
    else if (/heart container/.test(text)) score += 650;
    else if (/piece of heart/.test(text)) score += 600;
    else if (/mushroom|magic powder|bug-catching|shovel|flute|pegasus/.test(text)) score += 550;
    else if (/magical boomerang|red shield|maximum/.test(text)) score += 500;
    else if (/fairy/.test(text)) score += this.emptyBottles() > 0 && this.battle().fairies < 2 ? 450 : 150;
    else if (/rupees/.test(text)) score += 200;
    if (item.id === "quest_blacksmith_reunion" || item.id === "quest_super_bomb" || item.id === "quest_purple_chest") score += 800;
    if (item.id === "ch01_step_14") score += 100;
    if (item.id === "ch01_step_15") score -= this.hasItem("Bow") ? 0 : 1000;
    score -= Math.max(0, int(item.rupee_cost)) / 10;
    score -= Math.max(0, int(item.ownerChapter, this.currentChapter()) - 1);
    return score;
  }
  sideQuestCandidates() {
    const candidates = [];
    for (const quest of this.data.quests) {
      for (const mission of asArray(quest.missions).filter((item) => item.kind === "optional")) {
        const item = { ...mission, ownerChapter: int(quest.chapter) };
        if (this.sideQuestAvailable("mission", item)) candidates.push({ type: "mission", item, score: this.sideQuestScore("mission", item) });
      }
    }
    for (const group of asArray(this.data.questData.optional_checklist)) {
      for (const entry of asArray(group.items)) {
        const item = { ...entry, groupId: group.id };
        if (this.sideQuestAvailable("checklist", item)) candidates.push({ type: "checklist", item, score: this.sideQuestScore("checklist", item) });
      }
    }
    // Do not spend a slot on the duplicate copy of a reward that another
    // candidate already represents through a linked checklist entry.
    const linked = new Set(candidates.flatMap(({ item }) => asArray(item.completes_checklist_ids)));
    return candidates
      .filter(({ type, item }) => !(type === "checklist" && linked.has(item.id) && candidates.some((candidate) => candidate.type === "mission" && asArray(candidate.item.completes_checklist_ids).includes(item.id))))
      .sort((a, b) => b.score - a.score || String(a.item.id).localeCompare(String(b.item.id)));
  }
  incentivePercent() {
    const records = this.state.dailyAdventureState;
    const met = (date) => {
      const record = records[date];
      return !!record && int(record.goalSteps) > 0 && int(record.earnedSteps) >= int(record.goalSteps);
    };
    let end = this.today;
    if (!met(end)) end = addDays(end, -1);
    let streak = 0;
    for (let offset = 0; offset < 7; offset++) if (met(addDays(end, -offset))) streak++;
    return streak >= 7 ? 30 : streak >= 5 ? 20 : streak >= 3 ? 15 : 0;
  }
  startSideQuest(type, item) {
    if (!this.sideQuestAvailable(type, item)) return false;
    if (this.state.activeSideQuestId && (this.state.activeSideQuestId !== item.id || this.state.activeSideQuestType !== type)) return false;
    const key = type + ":" + item.id;
    const from = normalizeTravelLocation(this.currentLocation());
    const to = normalizeTravelLocation(item.location || "");
    const required = from && to && from !== to ? SIDE_QUEST_TRAVEL : 0;
    const existing = this.state.sideQuestTravelProgressById[key];
    if (!existing || existing.from !== from || existing.to !== to) {
      this.state.sideQuestTravelProgressById[key] = { from, to, required, progress: 0, incentiveRemainder: 0 };
    }
    this.state.activeSideQuestId = item.id;
    this.state.activeSideQuestType = type;
    const scene = this.currentScene();
    if (scene) {
      const value = String(this.state.storyChoiceSelections[scene.id] || "");
      const choiceId = value.split(":")[0];
      const choice = asArray(scene.choices).find((entry) => String(entry.id) === choiceId);
      if (choice?.requires_side_quest && String(choice.side_quest_id) === String(item.id) && value.includes(":pending")) {
        const dated = value.match(/^(.*:pending):(\d{4}-\d{2}-\d{2})$/);
        this.state.storyChoiceSelections[scene.id] = dated
          ? dated[1] + ":" + type + ":" + item.id + ":" + dated[2]
          : value + ":" + type + ":" + item.id;
      }
    }
    return true;
  }
  allocateSideQuest(type, item) {
    const key = type + ":" + item.id;
    const travel = this.state.sideQuestTravelProgressById[key] || { from: this.currentLocation(), to: normalizeTravelLocation(item.location || ""), required: 0, progress: 0, incentiveRemainder: 0 };
    const travelTarget = Math.max(0, int(travel.required));
    const questTarget = Math.max(0, Math.min(SIDE_QUEST_BUDGET - travelTarget, int(item.step_target, SIDE_QUEST_BUDGET)));
    const progress = Math.max(0, int(this.state.sideQuestProgressById[key]));
    const creditNeeded = Math.max(0, travelTarget - int(travel.progress)) + Math.max(0, questTarget - progress);
    if (!creditNeeded) return { consumed: 0, complete: true };
    const percent = this.incentivePercent();
    const remainder = Math.max(0, int(travel.incentiveRemainder));
    const creditFor = (real) => real + Math.floor((real * percent + remainder) / 100);
    let consumed = Math.min(this.remaining, creditNeeded);
    if (creditFor(this.remaining) >= creditNeeded) {
      let low = 0, high = this.remaining;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (creditFor(mid) >= creditNeeded) high = mid; else low = mid + 1;
      }
      consumed = low;
    }
    const credit = Math.min(creditNeeded, creditFor(consumed));
    travel.incentiveRemainder = (consumed * percent + remainder) % 100;
    let left = credit;
    if (int(travel.progress) < travelTarget && left > 0) {
      const amount = Math.min(left, travelTarget - int(travel.progress));
      travel.progress = int(travel.progress) + amount;
      left -= amount;
    }
    if (left > 0) this.state.sideQuestProgressById[key] = Math.min(questTarget, progress + left);
    this.state.sideQuestTravelProgressById[key] = travel;
    this.remaining -= consumed;
    const complete = int(this.state.sideQuestProgressById[key]) >= questTarget && int(travel.progress) >= travelTarget;
    return { consumed, complete };
  }
  completeSideQuest(type, item) {
    if (this.state.activeSideQuestId !== item.id || this.state.activeSideQuestType !== type) return false;
    if (!this.sideQuestRequirementsMet(item) || (item.location && !this.locationUnlocked(item.location))) return false;
    const key = type + ":" + item.id;
    const travel = this.state.sideQuestTravelProgressById[key] || { required: 0, progress: 0 };
    const questTarget = Math.max(0, Math.min(SIDE_QUEST_BUDGET - int(travel.required), int(item.step_target, SIDE_QUEST_BUDGET)));
    if (int(this.state.sideQuestProgressById[key]) < questTarget || int(travel.progress) < int(travel.required)) return false;
    const cost = Math.max(0, int(item.rupee_cost));
    if (cost && this.battle().rupees < cost) return false;
    if (cost) this.battle().rupees -= cost;
    if (type === "mission") {
      if (!this.state.completedMissionSteps.includes(item.id)) this.state.completedMissionSteps.push(item.id);
      const rewardBase = (value) => String(value || "").toLocaleLowerCase("en").replace(/\s*\d+\/\d+\s*$/, "").trim();
      const alreadyRewarded = new Map();
      asArray(item.completes_checklist_ids)
        .filter((linkedId) => this.state.completedOptionalSteps.includes(String(linkedId)))
        .map((linkedId) => this.findSideQuest("checklist", String(linkedId))?.reward)
        .filter(Boolean).map(rewardBase)
        .forEach((base) => alreadyRewarded.set(base, (alreadyRewarded.get(base) || 0) + 1));
      this.grantRewards(asArray(item.rewards).filter((reward) => {
        const base = rewardBase(reward);
        const count = alreadyRewarded.get(base) || 0;
        if (!count) return true;
        alreadyRewarded.set(base, count - 1);
        return false;
      }));
      this.addEvents([...asArray(item.event_ids), item.completes_event].filter(Boolean));
      for (const linkedId of asArray(item.completes_checklist_ids)) {
        const linked = this.findSideQuest("checklist", String(linkedId));
        if (!linked || this.state.completedOptionalSteps.includes(String(linkedId))) continue;
        this.state.completedOptionalSteps.push(String(linkedId));
        this.addEvents([...asArray(linked.event_ids), linked.completes_event].filter(Boolean));
      }
    } else {
      if (!this.state.completedOptionalSteps.includes(item.id)) this.state.completedOptionalSteps.push(item.id);
      const grantedByMission = this.data.quests.some((quest) => asArray(quest.missions).some((mission) =>
        this.state.completedMissionSteps.includes(mission.id) && asArray(mission.completes_checklist_ids).map(String).includes(String(item.id))));
      if (item.reward && !grantedByMission) this.grantRewards([item.reward]);
      this.addEvents([...asArray(item.event_ids), item.completes_event].filter(Boolean));
      for (const linkedId of asArray(item.completes_checklist_ids)) {
        const linked = this.findSideQuest("checklist", String(linkedId));
        if (!linked || this.state.completedOptionalSteps.includes(String(linkedId)) ||
            !this.sideQuestRequirementsMet(linked) || (linked.location && !this.locationUnlocked(linked.location))) continue;
        this.state.completedOptionalSteps.push(String(linkedId));
        if (linked.reward) this.grantRewards([linked.reward]);
        this.addEvents([...asArray(linked.event_ids), linked.completes_event].filter(Boolean));
      }
    }
    this.state.activeSideQuestId = "";
    this.state.activeSideQuestType = "";
    this.addVisited(item.location || "");
    const label = item.title || item.name || item.id;
    this.sideQuests.push(label);
    this.log("Ολοκλήρωσε παράπλευρη αποστολή: " + label + (cost ? " (-" + cost + " Rupees)" : "") + ".");
    // Resolve a pending story detour that sent Link here.
    for (const [sceneId, value] of Object.entries(this.state.storyChoiceSelections)) {
      const text = String(value || "");
      const pattern = new RegExp(":pending:" + type + ":" + String(item.id).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?::\\d{4}-\\d{2}-\\d{2})?$");
      if (!pattern.test(text)) continue;
      const choiceId = text.split(":")[0];
      this.state.storyChoiceSelections[sceneId] = choiceId;
      const scene = [...this.data.scenesByChapter.values()].flat().find((entry) => entry.id === sceneId);
      const choice = asArray(scene?.choices).find((entry) => String(entry.id) === choiceId);
      this.addEvents([choice?.event_id || ("story_choice_" + sceneId + "_" + choiceId)]);
    }
    return true;
  }
  runSideQuest(type, item) {
    if (!this.startSideQuest(type, item)) return false;
    const allocation = this.allocateSideQuest(type, item);
    // After one allocation the client only re-offers the reserved pool
    // (at most 2,000 steps) to another quest on the same day.
    this.remaining = Math.min(SIDE_QUEST_BUDGET, this.remaining);
    this.pool = this.remaining;
    if (!allocation.complete) {
      this.log("Προχώρησε παράπλευρη αποστολή: " + (item.title || item.name || item.id) + ".");
      return false;
    }
    return this.completeSideQuest(type, item);
  }
  runSideQuests(maxCompletions = 4) {
    let completions = 0;
    while (this.remaining > 0 && completions < maxCompletions) {
      let candidate = null;
      if (this.state.activeSideQuestId) {
        const item = this.findSideQuest(this.state.activeSideQuestType, this.state.activeSideQuestId);
        if (item && this.sideQuestAvailable(this.state.activeSideQuestType, item)) {
          candidate = { type: this.state.activeSideQuestType, item };
        } else {
          // Preserve stored progress, but do not let a stale quest block
          // the best available route forever.
          this.state.activeSideQuestId = "";
          this.state.activeSideQuestType = "";
        }
      }
      if (!candidate) candidate = this.sideQuestCandidates()[0] || null;
      if (!candidate) break;
      const before = this.remaining;
      const completed = this.runSideQuest(candidate.type, candidate.item);
      if (completed) completions++;
      if (!completed || this.remaining === before) break;
    }
    return completions;
  }


  // Regional mini-stories mirror (client: js/inventory/quests-inventory.js).
  // One active story, chapter-matched enemy, funded only by the day's
  // exploration steps (above 5,000 story + 2,000 bonus, capped at 5,000),
  // reward once, never a canonical item. The definition is encoded in the
  // id exactly as the client does, so state survives reload/cloud.
  regionalSlug(value) { return String(value || "").toLocaleLowerCase("en").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  regionalHash(text) { let h = 2166136261; for (const ch of String(text)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  regionalRewardOptions(chapter, index) {
    const options = [
      { code: "rupees" + (30 + chapter * 10 + index * 10), label: (30 + chapter * 10 + index * 10) + " Rupees" },
      { code: "heart1", label: "+1 καρδιά (αν λείπει· αλλιώς 30 Rupees)" },
      { code: "info", label: "Πληροφορία για την περιοχή + 20 Rupees" },
    ];
    if (this.emptyBottles() > 0) options.push({ code: "fairy", label: "Fairy στο άδειο μπουκάλι" });
    if (this.hasItem("Bombs")) options.push({ code: "bombs5", label: "+5 Bombs" });
    if (this.hasItem("Bow")) options.push({ code: "arrows10", label: "+10 Arrows" });
    if (chapter >= 6) options.push({ code: "magic", label: "Πλήρης μαγεία" });
    return options;
  }
  regionalDefinition(location, chapter, index) {
    const world = REGIONAL_DARK.has(location) ? "dark" : "light";
    const pool = REGIONAL_ENEMIES.filter((enemy) => enemy.world === world && enemy.minChapter <= chapter && enemy.locations.includes(location));
    const fallback = REGIONAL_ENEMIES.filter((enemy) => enemy.world === world && enemy.minChapter <= chapter);
    const enemies = pool.length ? pool : fallback;
    if (!enemies.length) return null;
    const seed = this.regionalHash(location + "|" + chapter + "|" + index);
    const enemy = enemies[seed % enemies.length];
    const difficulty = Math.min(5, enemy.difficulty + (chapter >= 9 ? 1 : 0));
    const target = 900 + difficulty * 450 + (seed % 4) * 150;
    const rewards = this.regionalRewardOptions(chapter, index);
    const reward = rewards[(seed >>> 3) % rewards.length];
    const stage = Math.ceil(target / 3);
    return {
      id: "regional:" + this.regionalSlug(location) + ":c" + chapter + ":i" + index + ":" + enemy.id + ":d" + difficulty + ":t" + target + ":" + reward.code,
      location, chapter, index, enemyId: enemy.id, enemyName: enemy.name, difficulty, target,
      stages: [stage, stage, target - stage * 2], rewardCode: reward.code, rewardLabel: reward.label,
      title: "Περιοχή: " + location,
    };
  }
  parseRegionalId(id) {
    const match = /^regional:([a-z0-9-]+):c(\d+):i(\d+):([a-z]+):d(\d+):t(\d+):([a-z0-9]+)$/.exec(String(id || ""));
    if (!match) return null;
    const location = REGIONAL_LOCATIONS.find((entry) => this.regionalSlug(entry) === match[1]);
    const enemy = REGIONAL_ENEMIES.find((entry) => entry.id === match[4]);
    if (!location || !enemy) return null;
    const chapter = int(match[2]); const index = int(match[3]);
    const difficulty = int(match[5]); const target = int(match[6]);
    const stage = Math.ceil(target / 3);
    const reward = this.regionalRewardOptions(chapter, index).find((entry) => entry.code === match[7]);
    return { id: String(id), location, chapter, index, enemyId: enemy.id, enemyName: enemy.name, difficulty, target,
      stages: [stage, stage, target - stage * 2], rewardCode: match[7], rewardLabel: reward?.label || match[7], title: "Περιοχή: " + location };
  }
  regionalOffer(location) {
    if (!REGIONAL_LOCATIONS.includes(location) || !this.locationUnlocked(location)) return null;
    const chapter = this.currentChapter();
    const done = this.state.completedOptionalSteps.filter((id) => {
      const def = this.parseRegionalId(id);
      return def && def.location === location && def.chapter === chapter;
    }).length;
    return this.regionalDefinition(location, chapter, done);
  }
  grantRegionalReward(def) {
    const battle = this.battle();
    const code = def.rewardCode;
    if (/^rupees(\d+)$/.test(code)) battle.rupees += int(RegExp.$1);
    else if (code === "heart1") { if (battle.hearts < battle.maxHearts) battle.hearts += 1; else battle.rupees += 30; }
    else if (code === "info") battle.rupees += 20;
    else if (code === "fairy") { if (this.emptyBottles() > 0) battle.fairies = Math.min(4, battle.fairies + 1); else battle.rupees += 20; }
    else if (code === "bombs5") battle.bombs = Math.min(battle.maxBombs, battle.bombs + 5);
    else if (code === "arrows10") battle.arrows = Math.min(battle.maxArrows, battle.arrows + 10);
    else if (code === "magic") battle.magicPower = battle.maxMagic;
  }
  runRegionalSideQuests() {
    if (this.state.activeSideQuestId && this.state.activeSideQuestType !== "regional") return 0;
    const exploration = Math.max(0, Math.min(5000, this.dailySteps - 7000));
    if (exploration <= 0) return 0;
    const ledgerKey = "regionalcredit:" + this.today;
    let credited = Math.max(0, int(this.state.sideQuestProgressById[ledgerKey]));
    let available = Math.max(0, exploration - credited);
    let completions = 0;
    for (let guard = 0; guard < 3 && available > 0; guard++) {
      let def = this.state.activeSideQuestType === "regional" ? this.parseRegionalId(this.state.activeSideQuestId) : null;
      if (!def) {
        def = this.regionalOffer(this.currentLocation());
        if (!def) break;
        this.state.activeSideQuestId = def.id;
        this.state.activeSideQuestType = "regional";
        if (!int(this.state.sideQuestProgressById["regional:" + def.id])) this.state.sideQuestProgressById["regional:" + def.id] = 0;
      }
      if (this.state.completedOptionalSteps.includes(def.id)) {
        this.state.activeSideQuestId = ""; this.state.activeSideQuestType = "";
        continue;
      }
      const key = "regional:" + def.id;
      const progress = Math.max(0, int(this.state.sideQuestProgressById[key]));
      const spend = Math.min(available, Math.max(0, def.target - progress));
      if (spend <= 0) break;
      this.state.sideQuestProgressById[key] = progress + spend;
      credited += spend;
      available -= spend;
      this.state.sideQuestProgressById[ledgerKey] = credited;
      if (progress + spend < def.target) break;
      this.state.completedOptionalSteps.push(def.id);
      this.grantRegionalReward(def);
      this.state.activeSideQuestId = ""; this.state.activeSideQuestType = "";
      completions++;
      this.sideQuests.push(def.title);
      this.log("Ολοκλήρωσε regional side quest στην περιοχή " + def.location + " (" + def.enemyName + ", " + def.target + " βήματα εξερεύνησης) και κέρδισε " + def.rewardLabel + ".");
    }
    return completions;
  }

  // Mirror of client daily offer / weather / companion fairy rules.
  // Autopilot runs in daytime, so shops are open; weather is the same
  // deterministic per-date table as js/features/game-modes.js.
  weatherToday() {
    const kinds = [
      { id: "sunny", label: "Ηλιοφάνεια", chanceDelta: 3, rewardBonusPercent: 0, weights: { octorok: 3, leever: 3, moblin: 2 } },
      { id: "cloudy", label: "Συννεφιά", chanceDelta: 0, rewardBonusPercent: 0, weights: { moblin: 2, octorok: 2, hinox: 2 } },
      { id: "rain", label: "Ψιλή βροχή", chanceDelta: -3, rewardBonusPercent: 10, weights: { zora: 4, leever: 1, gibdo: 2, moblin: 2 } },
      { id: "wind", label: "Άνεμος", chanceDelta: 2, rewardBonusPercent: 0, weights: { octorok: 3, pikit: 3, moblin: 2 } },
      { id: "fog", label: "Ομίχλη", chanceDelta: -3, rewardBonusPercent: 10, weights: { pikit: 4, stalfos: 3, gibdo: 2, moblin: 2 } },
    ];
    let hash = 7; for (const ch of String(this.today)) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
    return kinds[hash % kinds.length];
  }
  offerFor(ware, shop) {
    const eligibleIds = ["heart", "bombs_10", "bombs_30", "arrows_10", "red_potion", "green_potion", "blue_potion", "bee"];
    if (!ware || ware.unlock || !eligibleIds.includes(ware.id)) return null;
    if (this.dayRecord(this.today).shopOffer?.used === true) return null;
    const eligible = asArray(shop?.wares).filter((w) => !w.unlock && eligibleIds.includes(w.id));
    if (!eligible.length) return null;
    let hash = 41; for (const ch of this.today + "|" + String(shop?.id || "")) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
    if (eligible[hash % eligible.length].id !== ware.id) return null;
    let discountHash = 37; for (const ch of String(this.today)) discountHash = (discountHash * 33 + ch.charCodeAt(0)) >>> 0;
    return { discount: 10 + (discountHash % 3) * 5 };
  }
  shopsAt(location = this.currentLocation()) {
    const world = DARK_LOCATIONS.has(location) ? "dark" : "light";
    return asArray(this.data.shopData.shops).filter((shop) =>
      shop.world === world && asArray(shop.locations).includes(location));
  }
  wareFit(ware) {
    const battle = this.battle();
    if (ware.bombs) return Math.max(0, Math.min(int(ware.bombs), battle.maxBombs - battle.bombs));
    if (ware.arrows) return Math.max(0, Math.min(int(ware.arrows), battle.maxArrows - battle.arrows));
    if (ware.bee) return Math.max(0, Math.min(int(ware.bee), 4 - battle.bees));
    return 1;
  }
  warePrice(ware) {
    // Cap rule: charge only for what actually fits, never the full pack.
    const pack = int(ware.bombs) || int(ware.arrows) || int(ware.bee) || 1;
    const fit = this.wareFit(ware);
    if (fit <= 0) return int(ware.price);
    return Math.max(1, Math.ceil(int(ware.price) * fit / pack));
  }
  canBuy(ware) {
    const battle = this.battle();
    const price = this.warePrice(ware);
    if (price <= 0 || battle.rupees < price) return false;
    if (ware.arrows && !this.hasItem("Bow")) return false;
    if (asArray(ware.requiresItems).some((item) => !this.hasItem(item))) return false;
    if (ware.bottle && this.emptyBottles() < 1) return false;
    if (ware.bombs && battle.bombs >= battle.maxBombs) return false;
    if (ware.arrows && battle.arrows >= battle.maxArrows) return false;
    if (ware.potion && int(battle.potions[ware.potion]) >= 4) return false;
    if (ware.bee && battle.bees >= 4) return false;
    if (ware.unlock && this.hasItem(ware.unlock)) return false;
    if (asArray(ware.requiresNot).some((item) => this.hasItem(item))) return false;
    if (asArray(ware.requiresChapters).some((chapter) => !this.state.completedChapters.includes(int(chapter)))) return false;
    if (ware.id === "heart" && battle.hearts >= battle.maxHearts) return false;
    return true;
  }
  buy(ware, shop) {
    if (!this.canBuy(ware)) return false;
    const battle = this.battle();
    const offer = this.offerFor(ware, shop);
    const basePrice = this.warePrice(ware);
    const price = offer && basePrice > 1 ? Math.max(1, Math.min(basePrice - 1, Math.floor(basePrice * (100 - offer.discount) / 100))) : basePrice;
    if (offer) this.dayRecord(this.today).shopOffer = { used: true, shopId: String(shop?.id || ""), wareId: ware.id, discount: offer.discount, basePrice, paid: price };
    battle.rupees -= price;
    if (ware.potion) battle.potions[ware.potion] = int(battle.potions[ware.potion]) + 1;
    if (ware.bombs) {
      battle.bombs = Math.min(battle.maxBombs, battle.bombs + int(ware.bombs));
      if (!this.hasItem("Bombs")) this.state.unlockedItems.push("Bombs");
    }
    if (ware.arrows) battle.arrows = Math.min(battle.maxArrows, battle.arrows + int(ware.arrows));
    if (ware.bee) battle.bees = Math.min(4, battle.bees + int(ware.bee));
    if (ware.unlock && !this.state.unlockedItems.includes(ware.unlock)) this.state.unlockedItems.push(ware.unlock);
    if (ware.id === "heart") battle.hearts = Math.min(battle.maxHearts, battle.hearts + 1);
    this.purchases.push(ware.name + " (" + price + " Rupees)");
    this.log("Αγόρασε " + ware.name + " από " + (shop?.name || "κατάστημα") + " για " + price + " Rupees." + (offer ? " (προσφορά ημέρας -" + offer.discount + "%)" : ""));
    return true;
  }
  travelTo(destination, reason) {
    const canonical = normalizeTravelLocation(destination);
    if (this.travelUsed || !canonical || canonical === this.currentLocation()) return false;
    if (!this.locationUnlocked(canonical) || this.state.worldTravelState.recovery || this.state.worldTravelState.pendingEncounter) return false;
    const from = this.currentLocation();
    this.travelUsed = true;
    this.setLocation(canonical, true);
    this.state.worldTravelState.route = null;
    this.state.worldTravelState.lastProcessedByDate[this.today] = this.dailySteps;
    this.log("Ταξίδεψε από " + from + " προς " + canonical + (reason ? " για " + reason : "") + ".");
    const npc = this.state.worldTravelState.npcSideQuest;
    if (npc && npc.status === "accepted" && canonical === "Kakariko Village") {
      npc.status = "completed";
      this.battle().rupees += int(npc.reward, 20);
      this.log("Ολοκλήρωσε την αποστολή του ταξιδιώτη και κέρδισε " + int(npc.reward, 20) + " Rupees.");
    }
    return true;
  }
  completeExistingRoute() {
    const travel = this.state.worldTravelState;
    if (travel.route?.to && this.locationUnlocked(travel.route.to)) {
      const destination = travel.route.to;
      travel.route = null;
      this.travelUsed = true;
      this.setLocation(destination, true);
      this.log("Ολοκλήρωσε τη διαδρομή προς " + destination + ".");
      const npc = travel.npcSideQuest;
      if (npc && npc.status === "accepted" && destination === "Kakariko Village") {
        npc.status = "completed";
        this.battle().rupees += int(npc.reward, 20);
        this.log("Ολοκλήρωσε την αποστολή του ταξιδιώτη και κέρδισε " + int(npc.reward, 20) + " Rupees.");
      }
    }
    if (travel.recovery?.destination) {
      const destination = travel.recovery.destination;
      travel.recovery = null;
      this.battle().retryFromHome = false;
      this.travelUsed = true;
      this.setLocation(destination, true);
      this.log("Ολοκλήρωσε τη διαδρομή επιστροφής των 100 βημάτων προς " + destination + ".");
    }
    const npc = travel.npcSideQuest;
    if (npc?.status === "offered") {
      npc.status = "accepted";
      this.log("Δέχτηκε την αποστολή του ταξιδιώτη προς το Kakariko Village.");
      if (this.currentLocation() === "Kakariko Village") {
        npc.status = "completed";
        this.battle().rupees += int(npc.reward, 20);
        this.log("Ολοκλήρωσε την αποστολή του ταξιδιώτη και κέρδισε " + int(npc.reward, 20) + " Rupees.");
      }
    }
  }
  shopPlan() {
    const battle = this.battle();
    const reserve = this.rupeeReserve();
    const spendable = Math.max(0, battle.rupees - reserve);
    const needs = [];
    if (!this.hasItem("Super Bomb") && !this.hasEvent("super_bomb_delivered") &&
        this.state.completedChapters.includes(11) && this.state.completedChapters.includes(12) && battle.rupees >= 100) {
      needs.push({ wareId: "super_bomb", destination: "Pyramid Shop", priority: 100 });
    }
    if (battle.bombs < 5 && spendable >= 50) needs.push({ wareId: "bombs_10", destination: "Kakariko Village", priority: 80 });
    if (this.hasItem("Bow") && battle.arrows < 10 && spendable >= 30) needs.push({ wareId: "arrows_10", destination: "Pyramid Shop", priority: 70 });
    if (this.emptyBottles() > 0 && battle.bees < 1 && this.currentChapter() >= 7 && spendable >= 10) {
      needs.push({ wareId: "bee", destination: "Pyramid Shop", priority: 60 });
    }
    needs.sort((a, b) => b.priority - a.priority);
    const need = needs[0];
    if (need && !this.shopsAt().some((shop) => asArray(shop.wares).some((ware) => ware.id === need.wareId))) {
      this.travelTo(need.destination, "προμήθειες");
    }
    this.buyBestSupplies();
  }
  buyBestSupplies() {
    const battle = this.battle();
    const shops = this.shopsAt();
    const findWare = (id) => {
      for (const shop of shops) {
        const ware = asArray(shop.wares).find((entry) => entry.id === id);
        if (ware) return { shop, ware };
      }
      return null;
    };
    const affordable = (ware, allowReserve = false) => {
      const reserve = allowReserve ? 0 : this.rupeeReserve();
      return battle.rupees - this.warePrice(ware) >= reserve;
    };
    const tryBuy = (id, condition = true, allowReserve = false) => {
      if (!condition) return false;
      const found = findWare(id);
      return !!found && affordable(found.ware, allowReserve) && this.buy(found.ware, found.shop);
    };
    tryBuy("super_bomb", !this.hasItem("Super Bomb") && !this.hasEvent("super_bomb_delivered"), true);
    if (battle.hearts < battle.maxHearts) {
      while (battle.hearts < battle.maxHearts && tryBuy("heart", true, battle.hearts <= 2)) { /* buy hearts */ }
    }
    if (battle.bombs < Math.min(10, battle.maxBombs)) {
      if (!tryBuy("bombs_30", battle.maxBombs >= 30 && battle.bombs < 10)) tryBuy("bombs_10");
    }
    if (this.hasItem("Bow") && battle.arrows < 20) tryBuy("arrows_10");
    if (this.emptyBottles() > 0 && battle.bees < 2) tryBuy("bee");
    const potionTotal = Object.values(battle.potions).reduce((sum, value) => sum + int(value), 0);
    if (this.emptyBottles() > 0 && potionTotal < 1 && battle.fairies < 1) {
      if (!tryBuy("blue_potion", battle.rupees >= 260)) tryBuy("red_potion", battle.rupees >= 250);
    }
    if (this.emptyBottles() > 0 && battle.magicPower < 40 &&
        ["Fire Rod", "Ice Rod", "Cane of Somaria", "Cane of Byrna"].some((item) => this.hasItem(item))) {
      tryBuy("green_potion", battle.rupees >= 160);
    }
  }
  usePotionIfNeeded(forBoss = false) {
    const battle = this.battle();
    const heal = battle.hearts <= Math.max(2, battle.maxHearts - 3) || (forBoss && battle.hearts < battle.maxHearts - 1);
    if (heal && int(battle.potions.blue) > 0) {
      battle.potions.blue--;
      battle.hearts = battle.maxHearts;
      battle.magicPower = battle.maxMagic;
      this.log("Χρησιμοποίησε Blue Potion και αποκατέστησε καρδιές και μαγεία.");
      return true;
    }
    if (heal && int(battle.potions.red) > 0) {
      battle.potions.red--;
      battle.hearts = battle.maxHearts;
      this.log("Χρησιμοποίησε Red Potion και αποκατέστησε όλες τις καρδιές.");
      return true;
    }
    if (battle.magicPower < 20 && int(battle.potions.green) > 0 &&
        ["Fire Rod", "Ice Rod", "Cane of Somaria", "Cane of Byrna"].some((item) => this.hasItem(item))) {
      battle.potions.green--;
      battle.magicPower = battle.maxMagic;
      this.log("Χρησιμοποίησε Green Potion και αποκατέστησε τη μαγεία.");
      return true;
    }
    return false;
  }

  dayRecord(date) {
    if (!isObject(this.state.dailyAdventureState[date])) {
      this.state.dailyAdventureState[date] = {
        earnedSteps: 0, goalSteps: DAILY_GOAL, bonusPercent: 0, unlockedMilestones: [],
        extraStepMilestones: [], extraStepRewardsApplied: [], darkPathStatus: "locked", darkPathResult: "",
      };
    }
    const record = this.state.dailyAdventureState[date];
    record.earnedSteps = Math.max(0, int(record.earnedSteps));
    record.goalSteps = Math.max(1, int(record.goalSteps, DAILY_GOAL));
    record.extraStepMilestones = [...new Set(asArray(record.extraStepMilestones).map(int))];
    record.extraStepRewardsApplied = [...new Set(asArray(record.extraStepRewardsApplied).map(int))];
    if (!["locked", "available", "resolved"].includes(record.darkPathStatus)) record.darkPathStatus = "locked";
    return record;
  }
  prepareDailyBonus() {
    this.state.walkingDates[this.today] = true;
    const record = this.dayRecord(this.today);
    record.earnedSteps = Math.max(record.earnedSteps, this.dailySteps);
    record.goalSteps = DAILY_GOAL;
    for (const [date, day] of Object.entries(this.state.dailyAdventureState)) {
      if (!validDate(date) || date > this.today || !isObject(day)) continue;
      const current = this.dayRecord(date);
      const extra = Math.max(0, current.earnedSteps - current.goalSteps);
      current.extraStepMilestones = [...new Set([...current.extraStepMilestones, ...[500, 1000, 1500, 2000].filter((value) => extra >= value)])].sort((a, b) => a - b);
      if (current.extraStepMilestones.includes(500) && current.darkPathStatus === "locked") current.darkPathStatus = "available";
      if (current.darkPathStatus === "resolved" && !current.extraStepRewardsApplied.includes(500)) current.extraStepRewardsApplied.push(500);
    }
    // Link-only recovery credits are reserved for the intervals between
    // encounters. Do not consume them here while hearts may still be full.
    if (!isObject(this.state.worldTravelState.heartRecoveryByDate)) this.state.worldTravelState.heartRecoveryByDate = {};
    record.bonusPercent = this.incentivePercent();
    for (const item of Object.values(this.state.bonusEquipmentState)) {
      if (isObject(item) && int(item.tier) > 0) {
        item.lastGoalDate = this.today;
        item.lastProcessedDate = this.today;
      }
    }
    this.claimDailyRewards();
  }
  claimDailyRewards() {
    const pending = [];
    for (const [date, record] of Object.entries(this.state.dailyAdventureState)) {
      if (!validDate(date) || date > this.today) continue;
      for (const value of [1000, 1500, 2000]) {
        if (!record.extraStepMilestones.includes(value) || record.extraStepRewardsApplied.includes(value)) continue;
        if (value === 1000 && !this.hasItem("Bombs")) continue;
        if (value === 1500 && !this.hasItem("Bow")) continue;
        pending.push([date, value]);
      }
    }
    pending.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
    const todayRecord = this.dayRecord(this.today);
    let oldGranted = clamp(int(todayRecord.pendingRewardsGranted), 0, 3);
    for (const [date, value] of pending) {
      if (date < this.today && oldGranted >= 3) break;
      if (this.claimMilestone(date, value) && date < this.today) {
        oldGranted++;
        todayRecord.pendingRewardsGranted = oldGranted;
      }
    }
  }
  claimMilestone(date, value) {
    const record = this.dayRecord(date);
    if (!record.extraStepMilestones.includes(value) || record.extraStepRewardsApplied.includes(value)) return false;
    const battle = this.battle();
    let result = "";
    if (value === 1000) {
      if (!this.hasItem("Bombs")) return false;
      battle.maxBombs = Math.min(50, battle.maxBombs + 5);
      result = "χωρητικότητα βομβών +5";
    } else if (value === 1500) {
      if (!this.hasItem("Bow")) return false;
      battle.maxArrows = Math.min(70, battle.maxArrows + 5);
      result = "χωρητικότητα βελών +5";
    } else if (value === 2000) {
      const charm = this.state.bonusEquipmentState.travelers_charm;
      if (!charm || int(charm.tier) <= 0) {
        this.state.bonusEquipmentState.travelers_charm = { name: "Traveler's Charm", tier: 1, durability: 100, wearPercentPerInactiveDay: 5, lastGoalDate: date, lastProcessedDate: date };
        result = "το Traveler's Charm";
      } else if (int(charm.durability) < 100) {
        charm.durability = 100;
        charm.lastGoalDate = date;
        charm.lastProcessedDate = date;
        result = "αποκατάσταση αντοχής του Traveler's Charm";
      } else if (int(charm.tier, 1) < 3) {
        charm.tier = Math.min(3, int(charm.tier, 1) + 1);
        charm.durability = 100;
        charm.lastGoalDate = date;
        charm.lastProcessedDate = date;
        result = "αναβάθμιση του Traveler's Charm";
      } else {
        battle.rupees += 20;
        result = "20 Rupees";
      }
    } else return false;
    record.extraStepRewardsApplied.push(value);
    record.extraStepRewardsApplied.sort((a, b) => a - b);
    record.darkPathResult = "Κέρδισες: " + result + ".";
    this.log("Μπόνους " + value.toLocaleString("el-GR") + " έξτρα βημάτων (" + date + "): " + result + ".");
    return true;
  }
  enterDarkPaths() {
    const dates = Object.entries(this.state.dailyAdventureState)
      .filter(([date, record]) => validDate(date) && date <= this.today && record.darkPathStatus === "available")
      .map(([date]) => date).sort();
    for (const date of dates) {
      const record = this.dayRecord(date);
      if (record.darkPathStatus !== "available") continue;
      const candidates = Object.entries(this.state.bonusEquipmentState)
        .filter(([, item]) => isObject(item) && int(item.tier) > 0 && int(item.durability) <= 90)
        .sort((a, b) => int(a[1].durability) - int(b[1].durability));
      if (candidates.length) {
        candidates[0][1].durability = 100;
        record.darkPathResult = "Στο σκοτεινό μονοπάτι ο Link βρήκε μια αρχαία πηγή. Η αντοχή του «" + (candidates[0][1].name || candidates[0][0]) + "» αποκαταστάθηκε στο 100%.";
      } else {
        const roll = this.random();
        if (roll < 0.20) {
          this.battle().rupees += 20;
          record.darkPathResult = "Ο Link βρήκε ένα κόκκινο Rupee και κέρδισε 20 Rupees. Τα βήματα της ημέρας διατηρούνται.";
        } else if (roll < 0.40) {
          if (this.emptyBottles() > 0 && this.battle().goldenBees < 1) {
            this.battle().goldenBees = 1;
            if (!this.state.unlockedItems.includes("Golden Bee")) this.state.unlockedItems.push("Golden Bee");
            record.darkPathResult = "Ο Link βρήκε τη σπάνια Golden Bee και την αποθήκευσε σε άδειο μπουκάλι.";
          } else {
            this.battle().rupees += 20;
            record.darkPathResult = "Σε ένα κρυφό σεντούκι ο Link βρήκε 20 Rupees. Τα βήματα της ημέρας διατηρούνται.";
          }
        } else if (roll < 0.60) {
          const npc = this.state.worldTravelState.npcSideQuest;
          if (!npc || npc.status === "completed") {
            this.state.worldTravelState.npcSideQuest = { status: "offered", destination: "Kakariko Village", reward: 20, required: 2000 };
            record.darkPathResult = "Ο Link συνάντησε έναν ταξιδιώτη που ζητά βοήθεια στο Kakariko Village.";
          } else {
            this.battle().rupees += 20;
            record.darkPathResult = "Ο Link βρήκε 20 Rupees. Ο ταξιδιώτης εξακολουθεί να περιμένει την προηγούμενη βοήθεια.";
          }
        } else if (roll < 0.80) {
          const enemy = this.spawnEncounter(this.currentLocation());
          record.darkPathResult = enemy
            ? "Το μονοπάτι έκρυβε έναν εχθρό! Ο Link πρέπει να αποφασίσει πώς θα τον αντιμετωπίσει στον χάρτη."
            : "Το μονοπάτι ήταν ήσυχο. Δεν εμφανίστηκε εχθρός και ο Link δεν έχασε βήματα.";
          record.darkPathStatus = "resolved";
          if (!record.extraStepRewardsApplied.includes(500)) record.extraStepRewardsApplied.push(500);
          record.extraStepRewardsApplied.sort((a, b) => a - b);
          this.log("Σκοτεινό μονοπάτι (" + date + "): " + record.darkPathResult);
          if (enemy) this.resolveEncounter(enemy);
          continue;
        } else {
          record.darkPathResult = "Ήταν παγίδα! Ο Link δεν κέρδισε αντικείμενο ή Rupees, αλλά δεν έχασε βήματα, καρδιές ή πρόοδο.";
        }
      }
      record.darkPathStatus = "resolved";
      if (!record.extraStepRewardsApplied.includes(500)) record.extraStepRewardsApplied.push(500);
      record.extraStepRewardsApplied.sort((a, b) => a - b);
      this.log("Σκοτεινό μονοπάτι (" + date + "): " + record.darkPathResult);
    }
    const npc = this.state.worldTravelState.npcSideQuest;
    if (npc?.status === "offered") {
      npc.status = "accepted";
      this.log("Δέχτηκε την αποστολή του ταξιδιώτη προς το Kakariko Village.");
      if (this.currentLocation() === "Kakariko Village") {
        npc.status = "completed";
        this.battle().rupees += int(npc.reward, 20);
        this.log("Ολοκλήρωσε την αποστολή του ταξιδιώτη και κέρδισε " + int(npc.reward, 20) + " Rupees.");
      } else {
        this.travelTo("Kakariko Village", "την αποστολή του ταξιδιώτη");
      }
    }
  }

  magicCost() { return Math.ceil(20 / (this.hasItem("Half Magic") ? 2 : 1)); }
  magicAvailable() {
    return ["Fire Rod", "Ice Rod", "Cane of Somaria", "Cane of Byrna"].some((item) => this.hasItem(item)) &&
      this.battle().magicPower >= this.magicCost();
  }
  deathPenalty() {
    this.state.gameModeState.lastDeathDate = this.today;
    const battle = this.battle();
    const lost = Math.floor(battle.rupees / 2);
    battle.rupees -= lost;
    const choices = [];
    const fields = { bombs: "Βόμβα", arrows: "Βέλος", bees: "Μέλισσα", goldenBees: "Golden Bee", fairies: "Νεράιδα" };
    for (const [key, label] of Object.entries(fields)) if (int(battle[key]) > 0) choices.push({ key, label });
    for (const color of ["red", "green", "blue"]) {
      if (int(battle.potions[color]) > 0) choices.push({ key: "potion:" + color, label: "Φίλτρο " + ({ red: "κόκκινο", green: "πράσινο", blue: "μπλε" }[color]) });
    }
    let lostItem = "";
    if (choices.length) {
      const choice = choices[Math.min(choices.length - 1, Math.floor(this.random() * choices.length))];
      if (choice.key.startsWith("potion:")) battle.potions[choice.key.split(":")[1]]--;
      else battle[choice.key]--;
      if (choice.key === "goldenBees") this.state.unlockedItems = this.state.unlockedItems.filter((item) => item !== "Golden Bee");
      lostItem = choice.label;
    }
    return "Ποινή Σίγουρης ήττας: χάθηκαν " + lost.toLocaleString("el-GR") + " Rupees και" +
      (lostItem ? " ένα " + lostItem + "." : " δεν υπήρχε διαθέσιμο αναλώσιμο αντικείμενο για απώλεια.");
  }
  registerDeathDay() {
    let candidate = this.today;
    while (this.state.activityApplied.storyAdvancedByDate[candidate] === true ||
           this.state.activityApplied.deathLostDays[candidate] === true) {
      candidate = addDays(candidate, 1);
    }
    this.state.activityApplied.deathLostDays[candidate] = true;
    return candidate;
  }
  spawnEncounter(location) {
    if (this.state.worldTravelState.pendingEncounter) return null;
    const canonical = normalizeTravelLocation(location);
    const dark = DARK_LOCATIONS.has(canonical);
    const candidates = asArray(this.data.travelData.enemies).filter((enemy) => enemy.world === (dark ? "dark" : "light"));
    if (!candidates.length) return null;
    const weather = this.weatherToday();
    const totalWeight = candidates.reduce((sum, e) => sum + Math.max(1, int(weather.weights[e.id], 1)), 0);
    let roll = this.random() * totalWeight;
    let enemy = candidates[candidates.length - 1];
    for (const candidate of candidates) { roll -= Math.max(1, int(weather.weights[candidate.id], 1)); if (roll < 0) { enemy = candidate; break; } }
    const pending = {
      battleId: "link-" + this.today + "-" + nextBattleSequence(this.state.worldTravelState.encounterHistory) + "-" + enemy.id,
      id: enemy.id, name: enemy.name, difficulty: Math.min(5, int(enemy.difficulty, 1) + 2),
      damage: Math.max(1, int(enemy.damage, 1) + 1), world: enemy.world,
      origin: canonical, destination: canonical, selectedItems: [],
      conditionsLabel: weather.label, conditionsChanceDelta: weather.chanceDelta, rewardBonusPercent: weather.rewardBonusPercent,
    };
    this.state.worldTravelState.pendingEncounter = pending;
    return pending;
  }
  encounterChance(enemy, selected, quantities = { arrow: 1, bomb: 1 }) {
    const battle = this.battle();
    const combat = this.data.travelData.combat || {};
    let chance = int(combat.base_win_percent, 65);
    const hearts = selected.has("fairy") ? battle.maxHearts : battle.hearts;
    chance += (hearts - int(enemy.difficulty, 1)) * int(combat.heart_advantage_points, 5);
    if (["Master Sword", "Tempered Sword", "Golden Sword", "sword_upgrade"].some((item) => this.hasItem(item))) chance += int(combat.sword_bonus, 10);
    if (["Fighter's Shield", "Red Shield", "Mirror Shield"].some((item) => this.hasItem(item))) chance += int(combat.shield_bonus, 5);
    if (this.hasItem("Bow")) chance += int(combat.bow_bonus, 5);
    const charm = this.state.bonusEquipmentState.travelers_charm;
    if (charm && int(charm.tier) > 0 && int(charm.durability) > 0) chance += Math.min(3, int(charm.tier)) * 5;
    if (selected.has("boomerang")) chance += this.hasItem("Magical Boomerang") ? 15 : 10;
    const requirements = { 1: { arrow: 1, bomb: 1 }, 2: { arrow: 2, bomb: 1 }, 3: { arrow: 3, bomb: 2 }, 4: { arrow: 4, bomb: 3 } }[clamp(int(enemy.difficulty, 1), 1, 4)];
    if (selected.has("bomb")) chance += int(combat.bomb_bonus, 20) * Math.min(1, Math.max(0, int(quantities.bomb)) / requirements.bomb);
    if (selected.has("arrow")) chance += int(combat.arrow_bonus, 15) * Math.min(1, Math.max(0, int(quantities.arrow)) / requirements.arrow);
    if (selected.has("bee")) chance += int(combat.bee_bonus, 20);
    if (selected.has("magic")) chance += int(combat.magic_bonus, 25);
    if (selected.has("goldenbee")) chance += int(combat.goldenbee_bonus, 30);
    chance -= 25;
    chance += int(enemy.conditionsChanceDelta);
    if (this.dayRecord(this.today).companionFairy?.battleHelpUsed !== true) chance += 5;
    return clamp(Math.round(chance), int(combat.min_percent, 10), Math.min(95, int(combat.max_percent, 95)));
  }
  chooseEncounterItems(enemy) {
    // Client loadout order (2026-12-28 sequential consumption): boomerang,
    // arrows, bombs, magic, bee, Golden Bee — only while each addition
    // actually raises the displayed chance toward the 95% cap. A bottled
    // fairy is added by the best player only when hearts are low.
    const battle = this.battle();
    const selected = new Set();
    const quantities = { arrow: 0, bomb: 0 };
    if (this.hasItem("Boomerang") || this.hasItem("Magical Boomerang")) selected.add("boomerang");
    if (battle.fairies > 0 && battle.hearts <= 2 && battle.hearts < battle.maxHearts) selected.add("fairy");
    const requirements = { 1: { arrow: 1, bomb: 1 }, 2: { arrow: 2, bomb: 1 }, 3: { arrow: 3, bomb: 2 }, 4: { arrow: 4, bomb: 3 } }[clamp(int(enemy.difficulty, 1), 1, 4)];
    const limits = {
      arrow: this.hasItem("Bow") ? Math.min(requirements.arrow, battle.arrows) : 0,
      bomb: this.hasItem("Bombs") ? Math.min(requirements.bomb, battle.bombs) : 0,
    };
    for (const action of ["arrow", "bomb"]) {
      while (quantities[action] < limits[action]) {
        const trial = { ...quantities, [action]: quantities[action] + 1 };
        const trialSelected = new Set(selected); trialSelected.add(action);
        if (this.encounterChance(enemy, trialSelected, trial) <= this.encounterChance(enemy, selected, quantities)) break;
        quantities[action] = trial[action];
        selected.add(action);
      }
    }
    for (const item of ["magic", "bee", "goldenbee"]) {
      const available = item === "magic" ? this.magicAvailable() : item === "bee" ? battle.bees > 0 : battle.goldenBees > 0;
      if (!available) continue;
      if (item === "goldenbee" && battle.hearts > 2 && this.encounterChance(enemy, selected, quantities) >= 85) continue;
      const trial = new Set(selected); trial.add(item);
      if (this.encounterChance(enemy, trial, quantities) > this.encounterChance(enemy, selected, quantities)) selected.add(item);
    }
    // Prune anything whose removal does not lower the chance.
    for (const item of [...selected]) {
      if (item === "arrow" || item === "bomb") continue;
      const trial = new Set(selected); trial.delete(item);
      if (this.encounterChance(enemy, trial, quantities) >= this.encounterChance(enemy, selected, quantities)) selected.delete(item);
    }
    for (const action of ["arrow", "bomb"]) {
      while (quantities[action] > 0) {
        const trial = { ...quantities, [action]: quantities[action] - 1 };
        if (this.encounterChance(enemy, selected, trial) < this.encounterChance(enemy, selected, quantities)) break;
        quantities[action] = trial[action];
      }
      if (quantities[action] > 0) selected.add(action); else selected.delete(action);
    }
    return { selected, quantities };
  }
  resolveEncounter(enemy) {
    if (!enemy) return false;
    if (enemy.resolved || hasResolvedBattle(this.state.worldTravelState.encounterHistory, enemy.battleId)) {
      this.state.worldTravelState.pendingEncounter = null;
      return true;
    }
    const heartsBefore = int(this.battle().hearts);
    const maxHearts = Math.max(heartsBefore, int(this.battle().maxHearts, heartsBefore));
    const battle = this.battle();
    const { selected, quantities } = this.chooseEncounterItems(enemy);
    const chance = this.encounterChance(enemy, selected, quantities);
    // Shakes & Fidget rounds: defeat costs exactly one permanent heart,
    // so the old multi-heart death-risk retreat rule no longer applies.
    const deathRisk = battle.hearts <= 1 && !selected.has("fairy") && int(battle.potions.red) + int(battle.potions.blue) <= 0;
    const shouldFight = !deathRisk && chance >= 90;
    const history = this.state.worldTravelState.encounterHistory;
    if (!shouldFight) {
      const result = "Ο Link υποχώρησε με ασφάλεια από τον " + enemy.name + " (" + chance + "% νίκη). Δεν έχασε βήματα ή αντικείμενα.";
      recordBattleHistory(history, { battleId: enemy.battleId || "", date: this.today, type: "travel", enemyId: enemy.id, name: enemy.name, action: "retreat", result: "retreat", chance, damage: 0, heartsBefore, heartsAfter: heartsBefore, maxHearts, wentHome: false, origin: enemy.origin || "", destination: enemy.destination || "", usedItems: [], resultText: result });
      this.state.worldTravelState.encounterHistory = history.slice(-100);
      this.state.worldTravelState.pendingEncounter = null;
      this.setLocation(enemy.origin || this.currentLocation(), true);
      this.battles.push(enemy.name + ": υποχώρηση (" + chance + "%)");
      this.log(result);
      return true;
    }
    const fairyRecord = this.dayRecord(this.today);
    if (fairyRecord.companionFairy?.battleHelpUsed !== true) {
      fairyRecord.companionFairy = { ...(fairyRecord.companionFairy || {}), battleHelpUsed: true, battleId: enemy.battleId || "" };
      this.log("🧚 Η νεράιδα συνοδός βοήθησε στη μάχη (+5%).");
    }
    const won = this.random() * 100 < chance;
    const weapons = [];
    if (selected.has("boomerang")) weapons.push("boomerang");
    for (let i = 0; i < quantities.arrow; i++) weapons.push("arrow");
    for (let i = 0; i < quantities.bomb; i++) weapons.push("bomb");
    if (selected.has("magic")) weapons.push("magic");
    if (selected.has("bee")) weapons.push("bee");
    if (selected.has("goldenbee")) weapons.push("goldenbee");
    const plan = planBattleRounds({
      won, chance, hearts: heartsBefore, maxHearts,
      enemyPower: Math.max(1, int(enemy.damage, 1)),
      weapons,
      redPotions: int(battle.potions.red), bluePotions: int(battle.potions.blue), greenPotions: int(battle.potions.green),
      fairies: selected.has("fairy") ? battle.fairies : 0,
      magicPower: battle.magicPower, random: this.random,
    });
    const thrownCount = (id) => plan.thrown.filter((entry) => entry === id).length;
    battle.arrows = Math.max(0, battle.arrows - thrownCount("arrow"));
    battle.bombs = Math.max(0, battle.bombs - thrownCount("bomb"));
    battle.bees = Math.max(0, battle.bees - thrownCount("bee"));
    if (thrownCount("goldenbee") > 0) {
      battle.goldenBees = 0;
      this.state.unlockedItems = this.state.unlockedItems.filter((item) => item !== "Golden Bee");
    }
    if (thrownCount("magic") > 0) battle.magicPower = Math.max(0, battle.magicPower - this.magicCost() * thrownCount("magic"));
    battle.magicPower = Math.min(battle.maxMagic, Math.max(0, plan.endMagic));
    for (const color of ["red", "blue", "green"]) battle.potions[color] = Math.max(0, int(battle.potions[color]) - plan.potionsUsed[color]);
    if (plan.fairiesUsed > 0) { battle.fairies = Math.max(0, battle.fairies - plan.fairiesUsed); battle.usedFairies += plan.fairiesUsed; }
    let result = "";
    let damage = 0;
    let wentHome = false;
    if (won) {
      const rewards = asArray(this.data.travelData.reward_rupees).length ? this.data.travelData.reward_rupees : [1, 5, 20];
      const baseReward = int(rewards[Math.min(rewards.length - 1, Math.floor(this.random() * rewards.length))], 1);
      const reward = Math.max(1, Math.ceil(baseReward * (100 + Math.max(0, int(enemy.rewardBonusPercent))) / 100));
      battle.rupees += reward;
      if (plan.potionsUsed.red + plan.potionsUsed.blue > 0 || plan.fairiesUsed > 0) {
        battle.hearts = Math.max(heartsBefore, Math.min(maxHearts, Math.ceil(plan.endHearts)));
      } else battle.hearts = heartsBefore;
      result = "Νίκη! Ο Link νίκησε τον " + enemy.name + " (" + chance + "%) και βρήκε " + reward + " Rupees.";
    } else {
      damage = 1;
      battle.hearts = Math.max(0, heartsBefore - 1);
      if (battle.hearts <= 0) {
        wentHome = true;
        battle.hearts = 1;
        this.state.worldTravelState.route = null;
        const destination = enemy.destination || this.currentLocation();
        const cost = ["Link's House","Hyrule Castle","Sanctuary"].includes(destination) ? 100 : ["Kakariko Village","Eastern Hyrule","Lost Woods","Haunted Grove","Graveyard","Magic Shop"].includes(destination) ? 500 : 1000;
        this.state.worldTravelState.recovery = { destination, required: cost, progress: cost };
        const penalty = this.deathPenalty();
        const lostDate = this.registerDeathDay();
        this.setLocation("Link's House", true);
        result = "Ο Link εξαντλήθηκε από τον " + enemy.name + " (" + chance + "%), επέστρεψε στο σπίτι του και χάνει μία ημέρα παιχνιδιού (" + lostDate + "). Έχασε " + cost.toLocaleString("el-GR") + " βήματα για την επιστροφή του λόγω ήττας. " + penalty;
      } else {
        result = "Ο " + enemy.name + " νίκησε τον Link (" + chance + "%). Έχασε ακριβώς 1 καρδιά.";
      }
    }
    recordBattleHistory(history, { battleId: enemy.battleId || "", date: this.today, type: "travel", enemyId: enemy.id, name: enemy.name, action: "fight", result: won ? "win" : "loss", chance, damage, heartsBefore, heartsAfter: int(battle.hearts), maxHearts, wentHome, origin: enemy.origin || "", destination: enemy.destination || "", usedItems: [...new Set(plan.thrown)], usedQuantities: { arrow: thrownCount("arrow"), bomb: thrownCount("bomb") }, selectedItems: [...selected], selectedQuantities: quantities, resultText: result });
    this.state.worldTravelState.encounterHistory = history.slice(-100);
    this.state.worldTravelState.pendingEncounter = null;
    this.battles.push(enemy.name + ": " + (won ? "νίκη" : "ήττα") + " (" + chance + "%)");
    this.log(result);
    return won;
  }
  recoverLinkHeartBetweenBattles() {
    const battle = this.battle();
    if (battle.hearts >= battle.maxHearts) return false;
    const record = this.dayRecord(this.today);
    if (record.companionFairy?.healUsed !== true) {
      record.companionFairy = { ...(record.companionFairy || {}), healUsed: true };
      battle.hearts = Math.min(battle.maxHearts, battle.hearts + 1);
      this.log("🧚 Η νεράιδα συνοδός έδωσε +1 καρδιά.");
      return true;
    }
    if (!isObject(this.state.worldTravelState.heartRecoveryByDate)) this.state.worldTravelState.heartRecoveryByDate = {};
    const available = Math.floor(Math.min(2000, Math.max(0, record.earnedSteps - record.goalSteps)) / 500);
    const used = Math.max(0, int(this.state.worldTravelState.heartRecoveryByDate[this.today]));
    if (used >= Math.min(4, available)) return false;
    battle.hearts = Math.min(battle.maxHearts, battle.hearts + 1);
    this.state.worldTravelState.heartRecoveryByDate[this.today] = used + 1;
    this.log("Στο διάστημα ανάμεσα στις μάχες αναπληρώθηκε μία καρδιά (" + battle.hearts + "/" + battle.maxHearts + ").", "battle");
    return true;
  }
  processEncounterScheduler() {
    const existing = this.state.worldTravelState.pendingEncounter;
    if (existing) {
      this.resolveEncounter(existing);
      this.recoverLinkHeartBetweenBattles();
    }
    let activity = this.state.gameModeActivity;
    if (!activity || activity.date !== this.today) activity = { date: this.today, processedSteps: 0, encounters: 0, target: 20, explorationChosen: true };
    // A full 12,000-step day is 5,000 story + 2,000 bonus + 5,000
    // exploration; hardcore owes one road battle per 250 exploration
    // steps, capped at 20. Link's extra steps above 12,000 owe no more.
    const explorationSteps = Math.max(0, Math.min(5000, this.dailySteps - DAILY_GOAL - SIDE_QUEST_BUDGET));
    const target = Math.min(20, Math.floor(explorationSteps / 250));
    activity.target = target; activity.explorationChosen = true;
    while (int(activity.encounters) < target) {
      const spawned = this.spawnEncounter(this.currentLocation());
      if (!spawned) break;
      activity.encounters = int(activity.encounters) + 1;
      this.resolveEncounter(spawned);
      this.recoverLinkHeartBetweenBattles();
      if (this.state.worldTravelState.recovery) break;
    }
    activity.processedSteps = this.dailySteps;
    this.state.gameModeActivity = activity;
    this.state.worldTravelState.encounterQueue = { date: this.today, resolved: int(activity.encounters), explorationChosen: true, returnDebt: 0, returnDestination: "" };
  }
  bossItemDefs() {
    const battle = this.battle();
    return [
      { id: "boomerang", bonus: this.hasItem("Magical Boomerang") ? 8 : 5, available: this.hasItem("Boomerang") || this.hasItem("Magical Boomerang") },
      { id: "bomb", bonus: 8, available: battle.bombs > 0 },
      { id: "arrow", bonus: 6, available: this.hasItem("Bow") && battle.arrows > 0 },
      { id: "bee", bonus: 8, available: battle.bees > 0 },
      { id: "goldenbee", bonus: 15, available: battle.goldenBees > 0 },
      { id: "magic", bonus: 10, available: this.magicAvailable() },
      { id: "fairy", bonus: 0, available: battle.fairies > 0 },
    ];
  }
  bossChance(boss, selected) {
    const rules = this.data.battleData.rules || {};
    const battle = this.battle();
    let chance;
    if (battle.defeatedBosses.length < int(rules.intro_bosses_count, 2)) {
      chance = int(rules.intro_boss_base_probability, 85);
    } else {
      const current = clamp(battle.hearts, 1, 20);
      const missing = Math.max(0, int(boss.heart_target, current) - current);
      chance = int(rules.fully_prepared_base_probability, 90) - missing * int(rules.missing_heart_penalty_points, 3);
      for (const item of asArray(boss.helpful_items)) {
        if (int(item.penalty) > 0 && !this.hasItem(item.id)) chance -= int(item.penalty);
      }
    }
    if (this.hasItem("Golden Sword")) chance += 6;
    else if (this.hasItem("Tempered Sword")) chance += 4;
    else if (this.hasItem("Master Sword")) chance += 2;
    if (this.hasItem("Red Mail")) chance += 4;
    else if (this.hasItem("Blue Mail")) chance += 2;
    if (this.hasItem("Mirror Shield")) chance += 2;
    else if (this.hasItem("Red Shield")) chance += 1;
    if (this.hasItem("Magic Cape")) chance += 2;
    if (selected.has("fairy") && battle.fairies > 0) chance += int(rules.fairy_bonus_points_each, 5);
    for (const item of this.bossItemDefs()) if (item.available && selected.has(item.id)) chance += item.bonus;
    chance -= 25;
    return clamp(Math.round(chance), int(rules.minimum_probability, 10), int(rules.maximum_probability, 95));
  }
  chooseBossItems(boss) {
    // Client boss loadout order: boomerang, arrow, bomb, magic, bee,
    // Golden Bee, fairy — only while each raises chance toward 95%.
    const battle = this.battle();
    const selected = new Set();
    const defs = this.bossItemDefs();
    const boomerang = defs.find((item) => item.id === "boomerang");
    if (boomerang?.available) selected.add("boomerang");
    for (const id of ["arrow", "bomb", "magic", "bee", "goldenbee", "fairy"]) {
      const item = defs.find((entry) => entry.id === id);
      if (!item?.available) continue;
      if (id === "goldenbee" && battle.hearts > 2 && this.bossChance(boss, selected) >= 85 && boss.id !== "ganon") continue;
      if (id === "fairy" && battle.hearts >= battle.maxHearts) continue;
      const trial = new Set(selected); trial.add(id);
      if (this.bossChance(boss, trial) > this.bossChance(boss, selected)) selected.add(id);
    }
    for (const id of [...selected]) {
      const trial = new Set(selected); trial.delete(id);
      if (this.bossChance(boss, trial) >= this.bossChance(boss, selected)) selected.delete(id);
    }
    return selected;
  }
  prepareForBoss(boss) {
    // Best-player preparation (2027-01-01, Link many days in chapter 3):
    // a boss defeat costs a heart, halves rupees and lowers the next
    // attempt's chance, so entering Lanmolas hurt spirals into repeated
    // lost days. Heal first with every legitimate source the client has
    // (companion fairy, extra-step heart recovery, potion, shop hearts)
    // and top up consumables before the fight, never after it.
    for (let guard = 0; guard < 8 && this.battle().hearts < this.battle().maxHearts; guard++) {
      if (!this.recoverLinkHeartBetweenBattles()) break;
    }
    this.usePotionIfNeeded(true);
    this.buyBestSupplies();
    if (this.battle().hearts < this.battle().maxHearts) this.shopPlan();
    for (let guard = 0; guard < 8 && this.battle().hearts < this.battle().maxHearts; guard++) {
      if (!this.recoverLinkHeartBetweenBattles()) break;
    }
    this.log("Προετοιμασία για " + boss.name + ": καρδιές " + this.battle().hearts + "/" + this.battle().maxHearts +
      ", πιθανότητα " + this.bossChance(boss, this.chooseBossItems(boss)) + "%.");
  }
  fightBoss(boss) {
    const battle = this.battle();
    const missing = asArray(boss.helpful_items).filter((item) => item.required && !this.hasItem(item.id));
    if (missing.length) {
      this.log("Δεν ξεκίνησε μάχη με " + boss.name + ": λείπει " + missing.map((item) => item.name || item.id).join(", ") + ".");
      return false;
    }
    const selected = this.chooseBossItems(boss);
    const chance = this.bossChance(boss, selected);
    const heartsBefore = int(battle.hearts);
    const maxHearts = Math.max(heartsBefore, int(battle.maxHearts, heartsBefore));
    const won = this.random() * 100 < chance;
    const weapons = ["boomerang", "arrow", "bomb", "magic", "bee", "goldenbee"].filter((id) => selected.has(id));
    const plan = planBattleRounds({
      won, chance, hearts: heartsBefore, maxHearts, enemyPower: 3, weapons,
      redPotions: int(battle.potions.red), bluePotions: int(battle.potions.blue), greenPotions: int(battle.potions.green),
      fairies: selected.has("fairy") ? battle.fairies : 0,
      magicPower: battle.magicPower, random: this.random,
    });
    const thrown = new Set(plan.thrown);
    if (thrown.has("bomb")) battle.bombs = Math.max(0, battle.bombs - 1);
    if (thrown.has("arrow")) battle.arrows = Math.max(0, battle.arrows - 1);
    if (thrown.has("bee")) battle.bees = Math.max(0, battle.bees - 1);
    if (thrown.has("goldenbee")) {
      battle.goldenBees = 0;
      this.state.unlockedItems = this.state.unlockedItems.filter((item) => item !== "Golden Bee");
    }
    if (thrown.has("magic")) battle.magicPower = Math.max(0, battle.magicPower - this.magicCost());
    battle.magicPower = Math.min(battle.maxMagic, Math.max(0, plan.endMagic));
    for (const color of ["red", "blue", "green"]) battle.potions[color] = Math.max(0, int(battle.potions[color]) - plan.potionsUsed[color]);
    if (plan.fairiesUsed > 0) { battle.fairies = Math.max(0, battle.fairies - plan.fairiesUsed); battle.usedFairies += plan.fairiesUsed; }
    if (won) {
      battle.hearts = (plan.potionsUsed.red + plan.potionsUsed.blue > 0 || plan.fairiesUsed > 0)
        ? Math.max(heartsBefore, Math.min(maxHearts, Math.ceil(plan.endHearts)))
        : heartsBefore;
    } else {
      battle.hearts = Math.max(0, heartsBefore - 1);
    }
    const history = this.state.worldTravelState.encounterHistory;
    recordBattleHistory(history, {
      date: this.today, type: "boss", enemyId: boss.id, name: boss.name, action: "fight",
      result: won ? "win" : "loss", chance, damage: won ? 0 : 1, heartsBefore, heartsAfter: int(battle.hearts),
      maxHearts, wentHome: !won, origin: this.currentLocation(), destination: this.currentLocation(),
      usedItems: [...new Set(plan.thrown)], selectedItems: [...selected], resultText: "",
    });
    this.state.worldTravelState.encounterHistory = history.slice(-100);
    this.battles.push(boss.name + ": " + (won ? "νίκη" : "ήττα") + " (" + chance + "%)");
    if (won) {
      if (!battle.defeatedBosses.includes(boss.id)) battle.defeatedBosses.push(boss.id);
      const eventId = boss.id === "agahnim_1" ? "agahnim_first_defeated" : "boss_" + String(boss.id).replace(/^boss_/, "") + "_defeated";
      this.addEvents([eventId]);
      battle.retryFromHome = false;
      delete battle.retryBossId;
      delete battle.retryChapter;
      this.log("Νίκησε τον αρχηγό " + boss.name + " με πιθανότητα " + chance + "%" +
        (plan.thrown.length ? " χρησιμοποιώντας " + [...new Set(plan.thrown)].join(", ") : "") + ".");
      return true;
    }
    battle.retryFromHome = true;
    battle.retryBossId = boss.id;
    battle.retryChapter = int(boss.chapter, this.currentChapter());
    this.state.storySceneSteps = 0;
    const penalty = this.deathPenalty();
    const lostDate = this.registerDeathDay();
    this.setLocation("Link's House", true);
    this.log("Έχασε από τον αρχηγό " + boss.name + " με πιθανότητα " + chance + "%, επέστρεψε σπίτι και χάνει μία ημέρα (" + lostDate + "). " + penalty);
    return false;
  }

  fillStorySteps() {
    const scene = this.currentScene();
    if (!scene || this.state.storySceneSteps >= SCENE_TARGET) return 0;
    const fresh = Math.max(0, this.remaining - this.pool);
    const amount = Math.min(fresh, SCENE_TARGET - this.state.storySceneSteps);
    this.state.storySceneSteps += amount;
    this.remaining -= amount;
    if (amount > 0) this.log("Συμπλήρωσε " + amount.toLocaleString("el-GR") + " βήματα στην ενότητα " + scene.section + " (" + this.state.storySceneSteps.toLocaleString("el-GR") + "/" + SCENE_TARGET.toLocaleString("el-GR") + ").");
    return amount;
  }
  chooseStoryChoice(scene) {
    const existing = String(this.state.storyChoiceSelections[scene.id] || "");
    if (existing && !existing.includes(":pending")) {
      return asArray(scene.choices).find((choice) => String(choice.id) === existing.split(":")[0]) || null;
    }
    if (existing.includes(":pending")) {
      return asArray(scene.choices).find((choice) => String(choice.id) === existing.split(":")[0]) || null;
    }
    const choices = asArray(scene.choices);
    if (!choices.length) return null;
    const sideChoices = choices.filter((choice) => choice.requires_side_quest);
    for (const choice of sideChoices) {
      const item = this.findSideQuest("mission", choice.side_quest_id);
      if (item && this.sideQuestAvailable("mission", item)) {
        this.state.storyChoiceSelections[scene.id] = choice.id + ":pending:" + this.today;
        this.log("Επέλεξε την καλύτερη διαδρομή στην ενότητα " + scene.section + ": " + choice.text);
        return choice;
      }
    }
    const choice = choices.find((entry) => !entry.requires_side_quest) || choices[0];
    this.state.storyChoiceSelections[scene.id] = choice.id;
    this.addEvents([choice.event_id]);
    this.log("Επέλεξε στην ενότητα " + scene.section + ": " + choice.text);
    return choice;
  }
  completePendingDetour(scene) {
    const value = String(this.state.storyChoiceSelections[scene.id] || "");
    if (!value.includes(":pending")) return true;
    const choice = asArray(scene.choices).find((entry) => String(entry.id) === value.split(":")[0]);
    if (!choice?.requires_side_quest) return false;
    const item = this.findSideQuest("mission", choice.side_quest_id);
    if (!item) return false;
    /* Rescue (2026-12-27, Link stuck at 2.5 for days): a pending detour
       whose side quest is already completed, whose reward is already
       owned, or which can no longer start (requirements/location) must
       never block the story forever. Resolve it to the chosen detour
       (reward already held/completed) or fall back to the main choice
       when the detour became impossible without its reward. */
    const detourDone = this.state.completedMissionSteps.includes(item.id);
    const rewardOwned = asArray(item.rewards).length > 0 &&
      asArray(item.rewards).every((reward) => /rupees|fairy/i.test(String(reward)) || this.hasItem(String(reward)));
    if (detourDone || rewardOwned) {
      this.state.storyChoiceSelections[scene.id] = choice.id;
      this.addEvents([choice.event_id]);
      if (this.state.activeSideQuestId === item.id) { this.state.activeSideQuestId = ""; this.state.activeSideQuestType = ""; }
      this.log("Η παράκαμψη της ενότητας " + scene.section + " είχε ήδη ολοκληρωθεί· η ιστορία συνεχίζεται κανονικά.");
      return true;
    }
    if (!this.sideQuestAvailable("mission", item) && this.state.activeSideQuestId !== item.id) {
      const main = asArray(scene.choices).find((entry) => !entry.requires_side_quest);
      if (main) {
        this.state.storyChoiceSelections[scene.id] = main.id;
        this.addEvents([main.event_id]);
        this.log("Η παράκαμψη της ενότητας " + scene.section + " δεν είναι πλέον διαθέσιμη· ο Link συνεχίζει από την κύρια διαδρομή.");
        return true;
      }
    }
    if (this.state.activeSideQuestId && this.state.activeSideQuestId !== item.id) {
      if (this.state.activeSideQuestType === "regional") {
        // Regional progress is preserved in sideQuestProgressById; the
        // story detour has priority and must not lose a day to it.
        this.state.activeSideQuestId = ""; this.state.activeSideQuestType = "";
      } else {
        const active = this.findSideQuest(this.state.activeSideQuestType, this.state.activeSideQuestId);
        if (active) this.runSideQuest(this.state.activeSideQuestType, active);
      }
    }
    const completed = this.runSideQuest("mission", item);
    return completed && !String(this.state.storyChoiceSelections[scene.id] || "").includes(":pending");
  }
  advanceScene(scene) {
    if (scene.chapter_end) return false;
    this.state.storySceneSteps = Math.max(0, this.state.storySceneSteps - SCENE_TARGET);
    const first = !this.state.completedMissionSteps.includes(scene.id);
    if (first) {
      this.state.completedMissionSteps.push(scene.id);
      this.awardScene(scene);
    }
    this.state.storySceneIndex++;
    this.state.storySceneOpenedDate = this.today;
    this.state.storySceneOpenedId = this.currentScene()?.id || "";
    const swordShield = normalizeSwordShieldState(this.state);
    if (swordShield.added.length) this.log("Ο θείος του έδωσε: " + swordShield.added.join(", ") + ".", "item");
    this.state.activityApplied.storyAdvancedByDate[this.today] = true;
    this.storyAdvanced = true;
    this.state.worldTravelState.route = null;
    this.setLocation(chapterLocation(this.currentChapter(), this.state.storySceneIndex, this.battle().defeatedBosses), false);
    const next = this.currentScene();
    this.log("Ολοκλήρωσε την ενότητα " + scene.section + " και προχώρησε στην " + (next?.section || "επόμενη") + ".");
    return true;
  }
  completeChapter(scene) {
    const chapter = this.currentChapter();
    if (this.state.completedChapters.includes(chapter)) return false;
    this.state.completedChapters.push(chapter);
    this.state.completedChapters.sort((a, b) => a - b);
    const first = !this.state.completedMissionSteps.includes(scene.id);
    if (first) {
      this.state.completedMissionSteps.push(scene.id);
      this.awardScene(scene);
    }
    this.state.activityApplied.storyAdvancedByDate[this.today] = true;
    this.storyAdvanced = true;
    if (chapter === 14) {
      this.addEvents(["silver_arrows_final_hit", "triforce_reached"]);
      this.state.campaignCompleted = true;
      this.log("Ολοκλήρωσε την περιπέτεια και έφτασε στο Triforce.");
    } else {
      this.log("Ολοκλήρωσε το Κεφάλαιο " + chapter + ".");
    }
    return true;
  }
  goNextChapter() {
    const nextIndex = this.state.activeQuestIndex + 1;
    if (nextIndex >= this.data.quests.length || !this.chapterUnlocked(nextIndex)) return false;
    this.state.activeQuestIndex = nextIndex;
    this.state.chapter = int(this.quest().chapter, nextIndex + 1);
    this.state.storySceneIndex = 0;
    this.state.storySceneSteps = 0;
    this.state.storySceneOpenedDate = this.today;
    this.state.storySceneOpenedId = this.currentScene()?.id || "";
    this.state.worldTravelState.route = null;
    this.setLocation(chapterLocation(this.state.chapter, 0, this.battle().defeatedBosses), false);
    this.log("Προχώρησε στο Κεφάλαιο " + this.state.chapter + ".");
    return true;
  }
  chapterCompleteReady(scene) {
    if (!scene?.chapter_end) return false;
    const bossesWon = asArray(scene.boss_ids).every((id) => this.battle().defeatedBosses.includes(id));
    const choiceValue = String(this.state.storyChoiceSelections[scene.id] || "");
    const choiceMade = !asArray(scene.choices).length ||
      (asArray(scene.choices).some((choice) => String(choice.id) === choiceValue.split(":")[0]) && !choiceValue.includes(":pending"));
    return bossesWon && choiceMade && (asArray(scene.boss_ids).length > 0 || this.state.storySceneSteps >= SCENE_TARGET);
  }
  runStory() {
    if (this.state.campaignCompleted) return;
    if (this.state.activityApplied.deathLostDays[this.today] === true) {
      this.log("Η σημερινή ημέρα ιστορίας χάθηκε λόγω ήττας· η πρόοδος διατηρείται για αύριο.");
      return;
    }
    if (this.state.activityApplied.storyAdvancedByDate[this.today] === true) {
      this.log("Η σημερινή ενότητα έχει ήδη ολοκληρωθεί· δεν προχωρά δεύτερη ενότητα σήμερα.");
      return;
    }
    // A completed chapter may be waiting on its gate quest or on the
    // continue press. Resolve that before touching the next section.
    let scene = this.currentScene();
    if (scene?.chapter_end && this.state.completedChapters.includes(this.currentChapter())) {
      if (!this.goNextChapter()) {
        this.runSideQuests(2);
        if (!this.goNextChapter()) {
          const next = this.data.quests[this.state.activeQuestIndex + 1];
          const missing = asArray(next?.unlock_events).filter((eventId) => !this.hasEvent(eventId));
          this.log("Το επόμενο κεφάλαιο περιμένει: " + (missing.join(", ") || "30 ημέρες εκστρατείας") + ".");
          return;
        }
      }
      // The gate/continue day does not also advance the first section of
      // the new chapter; reserved steps may only start it.
      this.fillStoryStepsFromPool();
      return;
    }
    scene = this.currentScene();
    if (!scene) return;
    this.fillStorySteps();
    if (this.state.storySceneSteps < SCENE_TARGET) {
      this.log("Η ενότητα " + scene.section + " χρειάζεται ακόμη βήματα προσέγγισης.");
      return;
    }
    if (asArray(scene.boss_ids).length) {
      const bosses = scene.boss_ids
        .map((id) => asArray(this.data.battleData.bosses).find((boss) => boss.id === id))
        .filter((boss) => boss && !this.battle().defeatedBosses.includes(boss.id));
      // A valuable preparation quest is worth one slot only when the boss
      // is genuinely risky; otherwise keep the slot for the detour choice.
      if (bosses.length) this.prepareForBoss(bosses[0]);
      if (bosses.length && this.bossChance(bosses[0], this.chooseBossItems(bosses[0])) < 90) {
        const candidate = this.sideQuestCandidates().find(({ score }) => score >= 600);
        if (candidate) this.runSideQuest(candidate.type, candidate.item);
      }
      for (const boss of bosses) {
        if (!this.fightBoss(boss)) return;
      }
    }
    const choice = this.chooseStoryChoice(scene);
    if (choice?.requires_side_quest && !this.completePendingDetour(scene)) {
      this.log("Η επιλεγμένη παράκαμψη της ενότητας " + scene.section + " συνεχίζεται χωρίς απώλεια ημέρας.");
      return;
    }
    if (scene.chapter_end) {
      if (this.chapterCompleteReady(scene)) {
        this.completeChapter(scene);
        if (!this.goNextChapter()) {
          this.runSideQuests(2);
          this.goNextChapter();
        }
      }
      return;
    }
    this.advanceScene(scene);
  }
  fillStoryStepsFromPool() {
    const scene = this.currentScene();
    if (!scene || this.remaining <= 0) return;
    const amount = Math.min(this.remaining, SCENE_TARGET - this.state.storySceneSteps);
    if (amount <= 0) return;
    this.state.storySceneSteps += amount;
    this.remaining -= amount;
    this.pool = this.remaining;
    this.log("Τα εναπομείναντα βήματα ξεκίνησαν την ενότητα " + scene.section + " (" + this.state.storySceneSteps.toLocaleString("el-GR") + "/" + SCENE_TARGET.toLocaleString("el-GR") + ").");
  }

  finish() {
    this.remaining = clamp(this.remaining, 0, this.dailySteps);
    this.pool = Math.min(SIDE_QUEST_BUDGET, this.remaining);
    this.state.activityApplied.byDate[this.today] = this.dailySteps - this.pool;
    if (this.pool > 0) this.state.activityApplied.bonusPoolByDate[this.today] = this.pool;
    else delete this.state.activityApplied.bonusPoolByDate[this.today];
    delete this.state.activityApplied.sideQuestOnlyDates[this.today];
    this.state.chapter = this.currentChapter();
    this.state.storySceneStepMultiplier = 1;
    this.state.currentAdventureLocation = this.currentLocation();
    this.addVisited(this.state.currentAdventureLocation);
    const prune = (object, keep) => Object.fromEntries(Object.entries(asObject(object)).sort((a, b) => a[0].localeCompare(b[0])).slice(-keep));
    this.state.dailyAdventureState = prune(this.state.dailyAdventureState, 120);
    this.state.walkingDates = prune(this.state.walkingDates, 180);
    this.state.activityApplied.byDate = prune(this.state.activityApplied.byDate, 180);
    this.state.activityApplied.bonusPoolByDate = prune(this.state.activityApplied.bonusPoolByDate, 180);
    this.state.worldTravelState.encounterHistory = this.state.worldTravelState.encounterHistory.slice(-200);
    // Keep the server save bounded: completed regional progress and old
    // daily exploration ledgers are no longer needed (today's ledger and
    // the active regional progress stay for same-day rerun/resume).
    for (const key of Object.keys(this.state.sideQuestProgressById)) {
      if (key.startsWith("regionalcredit:") && key !== "regionalcredit:" + this.today) delete this.state.sideQuestProgressById[key];
      else if (key.startsWith("regional:regional:") && this.state.completedOptionalSteps.includes(key.slice("regional:".length))) delete this.state.sideQuestProgressById[key];
    }
    const scene = this.currentScene();
    const summary = this.playerName + " " + this.today + ": " + this.dailySteps.toLocaleString("el-GR") + " βήματα, Σίγουρη ήττα, Κεφάλαιο " + this.currentChapter() +
      (scene ? ", ενότητα " + scene.section : "") + ", " + this.currentLocation() +
      ", καρδιές " + this.battle().hearts + "/" + this.battle().maxHearts +
      ", " + this.battle().rupees + " Rupees.";
    return {
      date: this.today, steps: this.dailySteps, difficulty: "Σίγουρη ήττα",
      chapterBefore: this.chapterBefore, sectionBefore: this.sectionBefore,
      chapter: this.currentChapter(), section: scene?.section || "", location: this.currentLocation(),
      hearts: this.battle().hearts, maxHearts: this.battle().maxHearts, rupees: this.battle().rupees,
      completedChapters: [...this.state.completedChapters], campaignCompleted: this.state.campaignCompleted, endgame: { ...this.state.endgameState },
      storyAdvanced: this.state.activityApplied.storyAdvancedByDate[this.today] === true,
      deathLostDay: this.state.activityApplied.deathLostDays[this.today] === true,
      actions: this.actions, logEntries: this.logEntries, errors: this.errors, battles: this.battles, purchases: this.purchases,
      sideQuests: this.sideQuests, rewards: this.rewards, summary,
    };
  }
  runEndgameRoam() {
    // Post-Triforce free roam (Άγγελος 2026-12-19): Link keeps touring
    // Hyrule daily, stays the top player with the best upgrades, and is
    // expansion-ready. No story section advances, nothing is reset, and a
    // same-day rerun never roams twice.
    if (!this.state.campaignCompleted) return false;
    const endgame = this.state.endgameState;
    if (endgame.lastRoamDate === this.today) {
      this.log("Η σημερινή βόλτα μετά το Triforce έχει ήδη γίνει· παραμένει κορυφαίος και έτοιμος για expansion.");
      return false;
    }
    const battle = this.battle();
    // Stay at maximum: full hearts/magic, best supplies topped up below.
    battle.hearts = battle.maxHearts;
    battle.magicPower = battle.maxMagic;
    battle.retryFromHome = false;
    this.state.worldTravelState.recovery = null;
    this.state.worldTravelState.pendingEncounter = null;
    const stops = ["Kakariko Village", "Lake Hylia", "Lost Woods", "Death Mountain",
      "Zora's Domain", "Eastern Hyrule", "Desert of Mystery", "Village of Outcasts",
      "Pyramid Shop", "Skull Woods", "Great Swamp", "Hyrule Castle", "Link's House"]
      .filter((location) => this.locationUnlocked(location));
    const seed = [...this.today].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    const route = [];
    for (let i = 0; i < Math.min(3, stops.length); i++) {
      const stop = stops[(seed + endgame.roamDays * 3 + i * 4) % stops.length];
      if (!route.includes(stop)) route.push(stop);
    }
    for (const stop of route) {
      this.setLocation(stop, true);
      this.log("Βόλτα μετά το Triforce: πέρασε από " + stop + " με πλήρεις καρδιές και τον καλύτερο εξοπλισμό.", "travel");
      this.buyBestSupplies();
    }
    // Top up consumables to the cap when rupees allow (cap-fit pricing).
    if (battle.bombs < battle.maxBombs || battle.arrows < battle.maxArrows) {
      const shopStop = route.find((stop) => this.shopsAt(stop).length) || "Kakariko Village";
      if (this.locationUnlocked(shopStop)) {
        this.setLocation(shopStop, true);
        for (const wareId of ["bombs_10", "arrows_10"]) {
          for (let guard = 0; guard < 8; guard++) {
            const found = this.shopsAt().flatMap((shop) => asArray(shop.wares).map((ware) => ({ shop, ware })))
              .find(({ ware }) => ware.id === wareId);
            if (!found || this.wareFit(found.ware) <= 0 || !this.buy(found.ware, found.shop)) break;
          }
        }
      }
    }
    endgame.mode = "free_roam";
    endgame.expansionReady = true;
    endgame.expansionId = endgame.expansionId || "post_triforce";
    endgame.roamDays += 1;
    endgame.lastRoamDate = this.today;
    endgame.lastRoute = route;
    this.log("Παραμένει ο κορυφαίος παίκτης: " + battle.hearts + "/" + battle.maxHearts +
      " καρδιές, " + battle.rupees + " Rupees, έτοιμος για το επόμενο expansion.", "story");
    return true;
  }
  run() {
    this.prepareDailyBonus();
    this.completeExistingRoute();
    this.shopPlan();
    this.usePotionIfNeeded(false);
    this.runStory();
    this.runEndgameRoam();
    this.runSideQuests(4);
    this.runRegionalSideQuests();
    this.buyBestSupplies();
    this.claimDailyRewards();
    this.enterDarkPaths();
    this.processEncounterScheduler();
    this.buyBestSupplies();
    this.usePotionIfNeeded(false);
    return this.finish();
  }
}

// Daily self-check for the visible companion player Lapis. After his normal
// 12,000-step day he inspects what a player would see (appearance: hearts,
// rupees, bottles and location must render sanely), the story order
// (sequence: at most one contiguous section, chapters completed in order,
// canonical Boots/Mirror gates) and the save logic (no duplicates, bounded
// consumables, filled bottles never above owned bottles). Only repairs that
// cannot change progress are applied in place (dedupe, clamping); anything
// else is reported in result.audit and surfaced by zeldaHealth so a bug is
// visible the same day instead of accumulating silently.
export function auditLapisDay({ state, data, result, today } = {}) {
  const issues = [];
  const fixes = [];
  const issue = (area, code, detail) => issues.push({ area, code, detail: String(detail).slice(0, 200) });
  const battle = asObject(state?.battleState);
  // Appearance: everything the HUD/items screens draw must be in range.
  if (!(battle.hearts >= 1 && battle.hearts <= battle.maxHearts && battle.maxHearts <= 20)) {
    issue("appearance", "hearts_out_of_range", battle.hearts + "/" + battle.maxHearts);
    battle.maxHearts = clamp(int(battle.maxHearts, 3), 3, 20);
    battle.hearts = clamp(int(battle.hearts, battle.maxHearts), 1, battle.maxHearts);
    fixes.push("hearts_clamped");
  }
  if (!(battle.rupees >= 0)) { issue("appearance", "rupees_negative", battle.rupees); battle.rupees = 0; fixes.push("rupees_clamped"); }
  if (!String(state?.currentAdventureLocation || "").trim()) issue("appearance", "location_empty", "currentAdventureLocation");
  if (!result?.section && !state?.campaignCompleted) issue("appearance", "section_missing", "result.section");
  // Sequence: one contiguous section per day, chapters in order.
  const scenes = [...(data?.scenesByChapter?.values() || [])].flat();
  const indexOf = (section) => scenes.findIndex((scene) => scene.section === section);
  const before = indexOf(result?.sectionBefore), after = indexOf(result?.section);
  if (before >= 0 && after >= 0 && (after - before < 0 || after - before > 1))
    issue("sequence", "section_jump", result.sectionBefore + " -> " + result.section);
  const completed = asArray(state?.completedChapters).map((x) => int(x)).sort((a, b) => a - b);
  completed.forEach((chapter, i) => { if (chapter !== i + 1) issue("sequence", "chapter_gap", completed.join(",")); });
  if (completed.length && int(result?.chapter) < completed[completed.length - 1])
    issue("sequence", "chapter_behind_completed", result.chapter + " < " + completed[completed.length - 1]);
  const items = asArray(state?.unlockedItems).map(String);
  const has = (name) => items.some((item) => normalizeItem(item) === normalizeItem(name));
  if (has("Pegasus Boots") && !completed.includes(2) && int(result?.chapter) < 3)
    issue("sequence", "boots_early", "chapter " + result.chapter);
  if (has("Magic Mirror") && !completed.includes(4) && int(result?.chapter) < 4)
    issue("sequence", "mirror_early", "chapter " + result.chapter);
  // Logic: bounded, duplicate-free save.
  const uniqueItems = [...new Set(items)];
  if (uniqueItems.length !== items.length) {
    issue("logic", "duplicate_items", items.length - uniqueItems.length);
    state.unlockedItems = uniqueItems; fixes.push("items_deduped");
  }
  const filled = int(battle.fairies) + int(battle.potions?.red) + int(battle.potions?.green) + int(battle.potions?.blue) + int(battle.bees) + int(battle.goldenBees);
  if (filled > int(battle.bottles)) {
    issue("logic", "filled_bottles_above_owned", filled + " > " + battle.bottles);
    battle.fairies = clamp(int(battle.fairies), 0, int(battle.bottles)); fixes.push("fairies_clamped");
  }
  if (int(battle.bombs) > int(battle.maxBombs) || int(battle.arrows) > int(battle.maxArrows))
    issue("logic", "consumables_above_max", battle.bombs + "/" + battle.maxBombs + " " + battle.arrows + "/" + battle.maxArrows);
  if (int(result?.steps) !== LAPIS_DAILY_STEPS) issue("logic", "steps_not_daily", result?.steps);
  for (const error of asArray(result?.errors)) issue("logic", "day_warning", error);
  return {
    date: today, ok: issues.length === 0, issues, fixes,
    checks: { appearance: true, sequence: true, logic: true },
    chapter: int(result?.chapter), section: String(result?.section || ""),
  };
}

export function runLinkAutopilotDay({ state, data, today, playerId = LINK_PLAYER_ID, random } = {}) {
  if (!validDate(today)) throw new Error("Invalid autopilot date");
  if (playerId !== LINK_PLAYER_ID) throw new Error("Autopilot is restricted to link");
  const parsed = data?.scenesByChapter ? data : parseLinkGameData(data);
  const normalized = normalizeState(state, today, playerId);
  const bot = new LinkAutopilot(normalized, parsed, today, random);
  const result = bot.run();
  return { state: normalized, result };
}

export function runLinkfastAutopilotDay({ state, data, today, playerId = LINKFAST_PLAYER_ID, random } = {}) {
  if (!validDate(today)) throw new Error("Invalid autopilot date");
  if (playerId !== LINKFAST_PLAYER_ID) throw new Error("Autopilot is restricted to linkfast");
  const parsed = data?.scenesByChapter ? data : parseLinkGameData(data);
  const normalized = normalizeState(state, today, playerId);
  const bot = new LinkAutopilot(normalized, parsed, today, random, {
    dailySteps: LINKFAST_DAILY_STEPS,
    playerName: "linkfast",
  });
  const result = bot.run();
  return { state: normalized, result };
}

export function runLapisAutopilotDay({ state, data, today, playerId = LAPIS_PLAYER_ID, random } = {}) {
  if (!validDate(today)) throw new Error("Invalid autopilot date");
  if (playerId !== LAPIS_PLAYER_ID) throw new Error("Autopilot is restricted to Lapis");
  const parsed = data?.scenesByChapter ? data : parseLinkGameData(data);
  const normalized = normalizeState(state, today, playerId);
  const bot = new LinkAutopilot(normalized, parsed, today, random, {
    dailySteps: LAPIS_DAILY_STEPS,
    playerName: "Lapis",
  });
  const result = bot.run();
  result.audit = auditLapisDay({ state: normalized, data: parsed, result, today });
  result.summary += result.audit.ok
    ? " Έλεγχος Lapis: εμφάνιση, σειρά και λογική σωστά."
    : " Έλεγχος Lapis: " + result.audit.issues.length + " θέμα(τα) για διόρθωση (" +
      [...new Set(result.audit.issues.map((entry) => entry.area))].join(", ") + ").";
  return { state: normalized, result };
}

export function athensDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type)?.value || "00";
  return get("year") + "-" + get("month") + "-" + get("day");
}
