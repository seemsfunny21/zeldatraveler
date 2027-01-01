import { createClient } from "@supabase/supabase-js";
// @ts-ignore: plain JS module shared with Node tests; Deno bundles it as-is.
import { athensDate, LINK_PLAYER_ID, LINKFAST_PLAYER_ID, LINKFAST_DAILY_STEPS, LINKFAST_MAX_SIMULATED_DAYS, LAPIS_PLAYER_ID, LAPIS_DAILY_STEPS, parseLinkGameData, runLinkAutopilotDay, runLinkfastAutopilotDay, runLapisAutopilotDay } from "./link-autopilot.js";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-zelda-cron-secret",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const enc = new TextEncoder();
const hex = (b: Uint8Array) => Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
const fromHex = (s: string) => new Uint8Array((s.match(/.{2}/g) || []).map(x => parseInt(x, 16)));
const sha256 = async (s: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))));
const randomHex = (bytes = 32) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
const tokenPattern = /^[0-9a-f]{64}$/;
const namePattern = /^[\p{L}\p{N}_-]{1,24}$/u;
const credentialValid = (type: string, value: string) => type === "pin" ? /^\d{4,8}$/.test(value) : type === "password" && /^[\p{L}\p{N}]{6,20}$/u.test(value);

async function deriveCredential(value: string, saltHex: string, iterations: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(value.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations }, key, 256);
  return hex(new Uint8Array(bits));
}
async function authenticate(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!tokenPattern.test(token)) return null;
  const tokenHash = await sha256(token);
  const { data: session, error } = await db.from("zelda_player_sessions").select("player_id")
    .eq("token_hash", tokenHash).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error) throw error;
  if (!session) return null;
  const { data: player, error: playerError } = await db.from("zelda_players")
    .select("id,display_name,normalized_name,active").eq("id", session.player_id).maybeSingle();
  if (playerError) throw playerError;
  if (!player || !player.active) return null;
  await db.from("zelda_player_sessions").update({ last_used_at: new Date().toISOString() }).eq("token_hash", tokenHash);
  return { id: player.id, name: player.display_name, normalizedName: player.normalized_name, tokenHash };
}
async function createSession(playerId: string) {
  const token = randomHex();
  const expiresAt = new Date(Date.now() + 365 * 86400000).toISOString();
  const { error } = await db.from("zelda_player_sessions").insert({ token_hash: await sha256(token), player_id: playerId, expires_at: expiresAt });
  if (error) throw error;
  return { token, expiresAt };
}
async function rateLimit(identifier: string) {
  const identifierHash = await sha256(identifier.toLocaleLowerCase("el-GR"));
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  // Insert first, then count: parallel attempts all record themselves before
  // counting, so a burst cannot slip past a stale count (race window closed
  // as far as the table API allows without an RPC).
  const { error: insertError } = await db.from("zelda_auth_attempts").insert({ identifier_hash: identifierHash });
  if (insertError) throw insertError;
  const { count, error } = await db.from("zelda_auth_attempts").select("id", { count: "exact", head: true })
    .eq("identifier_hash", identifierHash).gte("attempted_at", since);
  if (error) throw error;
  return (count || 0) <= 12;
}
const playerView = (p: any) => ({ id: p.id, name: p.display_name, active: p.active });

const LINK_GAME_DATA_BASE = (Deno.env.get("ZELDA_GAME_DATA_BASE_URL") || "https://seemsfunny21.github.io/zeldatraveler/").replace(/\/?$/, "/");
async function secretMatches(provided: string, expected: string) {
  if (!provided || !expected) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(provided)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const left = new Uint8Array(a), right = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}
async function fetchGameText(path: string) {
  const response = await fetch(new URL(path, LINK_GAME_DATA_BASE), {
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("game_data_fetch_failed");
  return await response.text();
}
async function fetchGameJson(path: string) {
  return JSON.parse(await fetchGameText(path));
}
async function loadLinkGameData() {
  const [storyText, questData, battleData, shopData, travelData] = await Promise.all([
    fetchGameText("story/a_link_to_the_past.txt"),
    fetchGameJson("data/runtime/quest_index_v2.json"),
    fetchGameJson("data/runtime/battle_system_v1.json"),
    fetchGameJson("data/runtime/shop_catalog_v1.json"),
    fetchGameJson("data/runtime/travel_encounters_v1.json"),
  ]);
  return parseLinkGameData({ storyText, questData, battleData, shopData, travelData });
}
function safeAutopilotRun(row: any) {
  if (!row || typeof row !== "object") return null;
  const result = row.result && typeof row.result === "object" && !Array.isArray(row.result) ? row.result : {};
  const strings = (value: unknown, limit: number) => Array.isArray(value)
    ? value.filter((item) => typeof item === "string").map((item) => String(item).slice(0, 500)).slice(0, limit)
    : [];
  return {
    date: String(row.run_date || "").slice(0, 10),
    status: String(row.status || "").slice(0, 24),
    attemptCount: Math.max(0, Math.min(999, Math.floor(Number(row.attempt_count) || 0))),
    startedAt: row.started_at || null,
    finishedAt: row.finished_at || null,
    errorCode: String(row.error_code || "").replace(/[^a-z0-9_]/g, "_").slice(0, 80),
    result: {
      summary: String(result.summary || "").slice(0, 500),
      chapter: Math.max(0, Math.min(14, Math.floor(Number(result.chapter) || 0))),
      section: String(result.section || "").slice(0, 12),
      location: String(result.location || "").slice(0, 80),
      hearts: Math.max(0, Math.min(20, Math.floor(Number(result.hearts) || 0))),
      maxHearts: Math.max(0, Math.min(20, Math.floor(Number(result.maxHearts) || 0))),
      rupees: Math.max(0, Math.min(999999, Math.floor(Number(result.rupees) || 0))),
      steps: Math.max(0, Math.min(100000, Math.floor(Number(result.steps) || 0))),
      simulatedDay: Math.max(0, Math.min(999, Math.floor(Number(result.simulatedDay) || 0))),
      stallCount: Math.max(0, Math.min(999, Math.floor(Number(result.stallCount) || 0))),
      storyAdvanced: result.storyAdvanced === true,
      deathLostDay: result.deathLostDay === true,
      campaignCompleted: result.campaignCompleted === true,
      stoppedReason: String(result.stoppedReason || "").replace(/[^a-z0-9_]/g, "_").slice(0, 80),
      actions: strings(result.actions, 24),
      battles: strings(result.battles, 12),
      purchases: strings(result.purchases, 12),
      sideQuests: strings(result.sideQuests, 12),
      rewards: strings(result.rewards, 24),
      errors: strings(result.errors, 24),
      logEntries: Array.isArray(result.logEntries) ? result.logEntries.slice(0, 80).flatMap((entry: any) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
        const category = String(entry.category || "action").slice(0, 24);
        if (!["choice", "battle", "item", "bonus", "side_quest", "travel", "warning", "story", "action"].includes(category)) return [];
        return [{
          seq: Math.max(1, Math.min(999, Math.floor(Number(entry.seq) || 1))),
          date: String(entry.date || row.run_date || "").slice(0, 10),
          category,
          message: String(entry.message || "").slice(0, 500),
          chapter: Math.max(0, Math.min(14, Math.floor(Number(entry.chapter) || 0))),
          section: String(entry.section || "").slice(0, 12),
          location: String(entry.location || "").slice(0, 80),
          hearts: Math.max(0, Math.min(20, Math.floor(Number(entry.hearts) || 0))),
          maxHearts: Math.max(0, Math.min(20, Math.floor(Number(entry.maxHearts) || 0))),
          rupees: Math.max(0, Math.min(999999, Math.floor(Number(entry.rupees) || 0))),
        }];
      }) : [],
    },
  };
}
async function runLinkCron(req: Request, body: any) {
  // The cron caller may choose nothing: no player, date, steps or state.
  if (Object.keys(body).some((key) => key !== "action"))
    return reply({ error: "Μη έγκυρο αίτημα." }, 400);
  const expectedSecret = Deno.env.get("ZELDA_CRON_SECRET") || "";
  if (!expectedSecret) return reply({ error: "Η αυτόνομη ημέρα του Link δεν έχει ρυθμιστεί ακόμη." }, 503);
  if (!await secretMatches(req.headers.get("x-zelda-cron-secret") || "", expectedSecret))
    return reply({ error: "Μη εξουσιοδοτημένο αίτημα." }, 401);

  const { data: player, error: playerError } = await db.from("zelda_players")
    .select("id,display_name,normalized_name,active").eq("id", LINK_PLAYER_ID).maybeSingle();
  if (playerError) throw playerError;
  if (!player || !player.active || player.normalized_name !== "link")
    return reply({ error: "Ο λογαριασμός Link δεν είναι διαθέσιμος για αυτόνομο παιχνίδι." }, 409);

  const runDate = athensDate();
  const { data: claim, error: claimError } = await db.rpc("zelda_link_autopilot_claim", {
    p_run_date: runDate,
    p_player_id: LINK_PLAYER_ID,
  });
  if (claimError) throw claimError;
  if (!claim || typeof claim !== "object") throw new Error("autopilot_claim_failed");
  if (claim.status === "already_done" || claim.status === "running")
    return reply({ ok: true, status: claim.status, date: runDate, run: safeAutopilotRun(claim.run) });
  if (claim.status !== "claimed" || !claim.run_id) throw new Error("autopilot_claim_failed");

  const runId = String(claim.run_id);
  try {
    const data = await loadLinkGameData();
    const { data: saved, error: savedError } = await db.from("zelda_player_game_state")
      .select("state,version").eq("player_id", LINK_PLAYER_ID).maybeSingle();
    if (savedError) throw savedError;
    const expectedVersion = Math.max(0, Math.floor(Number(saved?.version) || 0));
    const { state, result } = runLinkAutopilotDay({
      state: saved?.state ?? null,
      data,
      today: runDate,
      playerId: LINK_PLAYER_ID,
    });
    if (new TextEncoder().encode(JSON.stringify(state)).length > 120000)
      throw new Error("autopilot_state_too_large");
    const { data: committed, error: commitError } = await db.rpc("zelda_link_autopilot_commit", {
      p_run_id: runId,
      p_player_id: LINK_PLAYER_ID,
      p_run_date: runDate,
      p_expected_version: expectedVersion,
      p_state: state,
      p_result: result,
    });
    if (commitError) {
      const conflict = String(commitError.code || "") === "40001" || String(commitError.message || "").includes("version_conflict");
      await db.rpc("zelda_link_autopilot_fail", {
        p_run_id: runId,
        p_error_code: conflict ? "version_conflict" : "commit_failed",
      });
      if (conflict) return reply({ ok: false, status: "conflict", date: runDate, error: "Η πρόοδος του Link άλλαξε ταυτόχρονα. Θα γίνει ασφαλής επανάληψη." }, 409);
      throw commitError;
    }
    return reply({ ok: true, status: "completed", date: runDate, version: Number(committed?.version) || null, result });
  } catch (error) {
    const code = error instanceof Error && /^[a-z0-9_]{3,80}$/.test(error.message) ? error.message : "autopilot_failed";
    await db.rpc("zelda_link_autopilot_fail", { p_run_id: runId, p_error_code: code });
    throw error;
  }
}


async function ensureLapisCredential() {
  // Lapis PIN lives only as the Edge Function secret LAPIS_PIN. It is
  // hashed (PBKDF2, same as every player) into the player row on each cron
  // run so rotating the secret rotates the PIN; the value never leaves
  // the server and is never returned or logged.
  const pin = Deno.env.get("LAPIS_PIN") || "";
  if (!/^\d{4,8}$/.test(pin)) return false;
  const salt = randomHex(16);
  const iterations = 310000;
  const hash = await deriveCredential(pin, salt, iterations);
  const { error } = await db.from("zelda_players").update({
    pin_salt: salt, pin_hash: hash, pin_iterations: iterations, credential_type: "pin",
  }).eq("id", LAPIS_PLAYER_ID).eq("normalized_name", "lapis");
  if (error) throw error;
  return true;
}

async function runLapisCron(req: Request, body: any) {
  if (Object.keys(body).some((key) => key !== "action"))
    return reply({ error: "Μη έγκυρο αίτημα." }, 400);
  const expectedSecret = Deno.env.get("ZELDA_CRON_SECRET") || "";
  if (!expectedSecret) return reply({ error: "Η αυτόνομη ημέρα του Lapis δεν έχει ρυθμιστεί ακόμη." }, 503);
  if (!await secretMatches(req.headers.get("x-zelda-cron-secret") || "", expectedSecret))
    return reply({ error: "Μη εξουσιοδοτημένο αίτημα." }, 401);
  const { data: player, error: playerError } = await db.from("zelda_players")
    .select("id,display_name,normalized_name,active").eq("id", LAPIS_PLAYER_ID).maybeSingle();
  if (playerError) throw playerError;
  if (!player || !player.active || player.normalized_name !== "lapis" || player.display_name !== "Lapis")
    return reply({ error: "Ο λογαριασμός Lapis δεν είναι διαθέσιμος για αυτόνομο παιχνίδι." }, 409);
  if (!await ensureLapisCredential())
    return reply({ error: "Το PIN του Lapis δεν έχει ρυθμιστεί στον server." }, 503);
  const runDate = athensDate();
  const { data: claim, error: claimError } = await db.rpc("zelda_lapis_autopilot_claim", {
    p_run_date: runDate, p_player_id: LAPIS_PLAYER_ID,
  });
  if (claimError) throw claimError;
  if (!claim || typeof claim !== "object") throw new Error("autopilot_claim_failed");
  if (claim.status === "already_done" || claim.status === "running")
    return reply({ ok: true, status: claim.status, date: runDate, run: safeAutopilotRun(claim.run) });
  if (claim.status !== "claimed" || !claim.run_id) throw new Error("autopilot_claim_failed");
  const runId = String(claim.run_id);
  try {
    const data = await loadLinkGameData();
    const { data: saved, error: savedError } = await db.from("zelda_player_game_state")
      .select("state,version").eq("player_id", LAPIS_PLAYER_ID).maybeSingle();
    if (savedError) throw savedError;
    const expectedVersion = Math.max(0, Math.floor(Number(saved?.version) || 0));
    const { state, result } = runLapisAutopilotDay({
      state: saved?.state ?? null, data, today: runDate, playerId: LAPIS_PLAYER_ID,
    });
    if (new TextEncoder().encode(JSON.stringify(state)).length > 120000)
      throw new Error("autopilot_state_too_large");
    const { data: committed, error: commitError } = await db.rpc("zelda_lapis_autopilot_commit", {
      p_run_id: runId, p_player_id: LAPIS_PLAYER_ID, p_run_date: runDate,
      p_expected_version: expectedVersion, p_state: state,
      p_result: { ...result, steps: LAPIS_DAILY_STEPS },
    });
    if (commitError) {
      const conflict = String(commitError.code || "") === "40001" || String(commitError.message || "").includes("version_conflict");
      await db.rpc("zelda_lapis_autopilot_fail", {
        p_run_id: runId, p_error_code: conflict ? "version_conflict" : "commit_failed",
      });
      if (conflict) return reply({ ok: false, status: "conflict", date: runDate, error: "Η πρόοδος του Lapis άλλαξε ταυτόχρονα. Θα γίνει ασφαλής επανάληψη." }, 409);
      throw commitError;
    }
    return reply({ ok: true, status: "completed", date: runDate, version: Number(committed?.version) || null, result });
  } catch (error) {
    const code = error instanceof Error && /^[a-z0-9_]{3,80}$/.test(error.message) ? error.message : "autopilot_failed";
    await db.rpc("zelda_lapis_autopilot_fail", { p_run_id: runId, p_error_code: code });
    throw error;
  }
}

async function runLinkfastCron(req: Request, body: any) {
  // The cron caller may choose nothing: no player, date, steps or state.
  // One call is one simulated 12,000-step day for the hidden linkfast QA
  // account, through exactly the same autopilot logic as link.
  if (Object.keys(body).some((key) => key !== "action"))
    return reply({ error: "Μη έγκυρο αίτημα." }, 400);
  const expectedSecret = Deno.env.get("ZELDA_CRON_SECRET") || "";
  if (!expectedSecret) return reply({ error: "Ο linkfast δεν έχει ρυθμιστεί ακόμη." }, 503);
  if (!await secretMatches(req.headers.get("x-zelda-cron-secret") || "", expectedSecret))
    return reply({ error: "Μη εξουσιοδοτημένο αίτημα." }, 401);

  const { data: player, error: playerError } = await db.from("zelda_players")
    .select("id,display_name,normalized_name,active").eq("id", LINKFAST_PLAYER_ID).maybeSingle();
  if (playerError) throw playerError;
  // Hidden means hidden: if the account is ever activated, refuse to run it.
  if (!player || player.active || player.normalized_name !== "linkfast")
    return reply({ error: "Ο κρυφός λογαριασμός linkfast δεν είναι διαθέσιμος." }, 409);

  const { data: claim, error: claimError } = await db.rpc("zelda_linkfast_claim");
  if (claimError) throw claimError;
  if (!claim || typeof claim !== "object") throw new Error("linkfast_claim_failed");
  if (claim.status !== "claimed") {
    return reply({
      ok: true,
      status: String(claim.status || "stopped"),
      date: claim.run_date || null,
      simulatedDay: Math.max(0, Math.floor(Number(claim.simulated_day) || 0)),
      run: safeAutopilotRun(claim.run),
    });
  }
  if (!claim.run_id || !claim.run_date) throw new Error("linkfast_claim_failed");

  const runId = String(claim.run_id);
  const runDate = String(claim.run_date).slice(0, 10);
  const simulatedDay = Math.max(1, Math.floor(Number(claim.simulated_day) || 1));
  try {
    const data = await loadLinkGameData();
    const { data: saved, error: savedError } = await db.from("zelda_player_game_state")
      .select("state,version").eq("player_id", LINKFAST_PLAYER_ID).maybeSingle();
    if (savedError) throw savedError;
    const expectedVersion = Math.max(0, Math.floor(Number(saved?.version) || 0));
    const { state, result } = runLinkfastAutopilotDay({
      state: saved?.state ?? null,
      data,
      today: runDate,
      playerId: LINKFAST_PLAYER_ID,
    });
    if (new TextEncoder().encode(JSON.stringify(state)).length > 120000)
      throw new Error("autopilot_state_too_large");

    // Stall detection: seven consecutive simulated days ending in the same
    // section without finishing the campaign is treated as a bug and stops
    // the test for inspection instead of silently looping forever.
    const { data: previous, error: previousError } = await db.from("zelda_link_autopilot_runs")
      .select("result").eq("job_name", "linkfast_2min").eq("player_id", LINKFAST_PLAYER_ID)
      .eq("status", "completed").order("run_date", { ascending: false }).limit(10);
    if (previousError) throw previousError;
    let stallCount = result.section ? 1 : 0;
    for (const row of previous || []) {
      if (!result.section || String(row?.result?.section || "") !== result.section) break;
      stallCount++;
    }
    const stoppedReason = result.campaignCompleted
      ? "campaign_completed"
      : stallCount >= 7
        ? "stalled_same_section"
        : simulatedDay >= LINKFAST_MAX_SIMULATED_DAYS
          ? "simulated_day_limit"
          : "";
    const finalResult = {
      ...result,
      steps: LINKFAST_DAILY_STEPS,
      simulatedDay,
      stallCount,
      stoppedReason,
    };
    const { data: committed, error: commitError } = await db.rpc("zelda_linkfast_commit", {
      p_run_id: runId,
      p_expected_version: expectedVersion,
      p_state: state,
      p_result: finalResult,
    });
    if (commitError) {
      const conflict = String(commitError.code || "") === "40001" || String(commitError.message || "").includes("version_conflict");
      await db.rpc("zelda_linkfast_fail", {
        p_run_id: runId,
        p_error_code: conflict ? "version_conflict" : "commit_failed",
      });
      if (conflict) return reply({ ok: false, status: "stopped_bug", date: runDate, simulatedDay, error: "Η πρόοδος του linkfast άλλαξε ταυτόχρονα. Το test σταμάτησε για έλεγχο." }, 409);
      throw commitError;
    }
    return reply({
      ok: true,
      status: stoppedReason ? (stoppedReason === "campaign_completed" ? "stopped_completed" : stoppedReason === "simulated_day_limit" ? "stopped_limit" : "stopped_bug") : "completed",
      date: runDate,
      simulatedDay,
      version: Number(committed?.version) || null,
      result: finalResult,
    });
  } catch (error) {
    const code = error instanceof Error && /^[a-z0-9_]{3,80}$/.test(error.message) ? error.message : "linkfast_failed";
    await db.rpc("zelda_linkfast_fail", { p_run_id: runId, p_error_code: code });
    throw error;
  }
}


Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    let body: any;
    try { body = await req.json(); } catch { return reply({ error: "Μη έγκυρο αίτημα." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.action !== "string") return reply({ error: "Μη έγκυρο αίτημα." }, 400);

    if (body.action === "zeldaCronLinkDaily") return await runLinkCron(req, body);
    if (body.action === "zeldaCronLinkfast") return await runLinkfastCron(req, body);
    if (body.action === "zeldaCronLapisDaily") return await runLapisCron(req, body);
    if (body.action === "zeldaHealth") {
      // Observe-only maintenance probe: no player names, saves or steps.
      if (Object.keys(body).some((key) => key !== "action")) return reply({ error: "Μη έγκυρο αίτημα." }, 400);
      const [{ data: run }, { data: linkfastRun }, { data: lapisRun }] = await Promise.all([
        db.from("zelda_link_autopilot_runs")
          .select("run_date,status,attempt_count,error_code,finished_at,result")
          .eq("job_name", "link_daily").eq("player_id", LINK_PLAYER_ID)
          .order("run_date", { ascending: false }).limit(1).maybeSingle(),
        db.from("zelda_link_autopilot_runs")
          .select("run_date,status,attempt_count,error_code,finished_at,result")
          .eq("job_name", "linkfast_2min").eq("player_id", LINKFAST_PLAYER_ID)
          .order("run_date", { ascending: false }).limit(1).maybeSingle(),
        db.from("zelda_link_autopilot_runs")
          .select("run_date,status,attempt_count,error_code,finished_at,result")
          .eq("job_name", "lapis_daily").eq("player_id", LAPIS_PLAYER_ID)
          .order("run_date", { ascending: false }).limit(1).maybeSingle(),
      ]);
      const linkResult = run?.result && typeof run.result === "object" ? run.result : {};
      const linkfastResult = linkfastRun?.result && typeof linkfastRun.result === "object" ? linkfastRun.result : {};
      const lapisAudit = lapisRun?.result && typeof lapisRun.result === "object" && lapisRun.result.audit && typeof lapisRun.result.audit === "object" ? lapisRun.result.audit : null;
      return reply({
        ok: true,
        version: "20270101-battle-options-chronicle",
        link: run ? {
          run_date: run.run_date, status: run.status, attempt_count: run.attempt_count,
          error_code: run.error_code, finished_at: run.finished_at,
          chapter: Math.max(0, Math.min(14, Math.floor(Number(linkResult.chapter) || 0))),
          section: String(linkResult.section || "").slice(0, 12),
          story_advanced: linkResult.storyAdvanced === true,
          death_lost_day: linkResult.deathLostDay === true,
          hearts: Math.max(0, Math.min(20, Math.floor(Number(linkResult.hearts) || 0))),
          max_hearts: Math.max(0, Math.min(20, Math.floor(Number(linkResult.maxHearts) || 0))),
        } : null,
        lapis: lapisRun ? {
          run_date: lapisRun.run_date,
          status: lapisRun.status,
          attempt_count: lapisRun.attempt_count,
          error_code: lapisRun.error_code,
          finished_at: lapisRun.finished_at,
          audit: lapisAudit ? {
            date: String(lapisAudit.date || "").slice(0, 12),
            ok: lapisAudit.ok === true,
            issue_count: Array.isArray(lapisAudit.issues) ? lapisAudit.issues.length : 0,
            areas: Array.isArray(lapisAudit.issues) ? [...new Set(lapisAudit.issues.map((entry: any) => String(entry?.area || "")).filter(Boolean))].slice(0, 3) : [],
            fixes: Array.isArray(lapisAudit.fixes) ? lapisAudit.fixes.map((fix: any) => String(fix).slice(0, 40)).slice(0, 5) : [],
            chapter: Math.max(0, Math.min(14, Math.floor(Number(lapisAudit.chapter) || 0))),
            section: String(lapisAudit.section || "").slice(0, 12),
          } : null,
        } : null,
        linkfast: linkfastRun ? {
          run_date: linkfastRun.run_date,
          status: linkfastRun.status,
          attempt_count: linkfastRun.attempt_count,
          error_code: linkfastRun.error_code,
          finished_at: linkfastRun.finished_at,
          simulated_day: Math.max(0, Math.floor(Number(linkfastResult.simulatedDay) || 0)),
          chapter: Math.max(0, Math.min(14, Math.floor(Number(linkfastResult.chapter) || 0))),
          section: String(linkfastResult.section || "").slice(0, 12),
          campaign_completed: linkfastResult.campaignCompleted === true,
          stopped_reason: String(linkfastResult.stoppedReason || "").slice(0, 80),
        } : null,
      });
    }

    // Game-state access is player-account-only. Old guest and device clients
    // must not read or write campaign progress without a verified player session.
    if (["zeldaDeviceGetGameState","zeldaDeviceSaveGameState","zeldaGuestGetGameState","zeldaGuestSaveGameState"].includes(body.action))
      return reply({ error: "Για να φορτώσεις ή να αποθηκεύσεις πρόοδο, πρέπει να συνδεθείς στον λογαριασμό Zelda." }, 403);

    if (body.action === "registerZeldaPlayer" || body.action === "loginZeldaPlayer") {
      const name = String(body.name || "").trim().normalize("NFC");
      const normalizedName = name.toLocaleLowerCase("el-GR");
      const credential = String(body.credential || "");
      const credentialType = String(body.credentialType || "pin");
      if (!namePattern.test(name)) return reply({ error: "Το όνομα παίκτη δεν είναι έγκυρο." }, 400);
      if (!credentialValid(credentialType, credential)) return reply({ error: "Το PIN ή ο κωδικός δεν είναι έγκυρος." }, 400);
      if (!await rateLimit(normalizedName)) return reply({ error: "Πάρα πολλές προσπάθειες. Δοκίμασε ξανά σε μία ώρα." }, 429);

      if (body.action === "registerZeldaPlayer") {
        const salt = randomHex(16);
        const iterations = 310000;
        const hash = await deriveCredential(credential, salt, iterations);
        const { data: player, error } = await db.from("zelda_players").insert({
          display_name: name, normalized_name: normalizedName, pin_salt: salt,
          pin_hash: hash, pin_iterations: iterations, credential_type: credentialType, active: true
        }).select("id,display_name,active").single();
        if (error) {
          if (error.code === "23505") return reply({ error: "Το όνομα παίκτη χρησιμοποιείται ήδη. Διάλεξε άλλο." }, 409);
          throw error;
        }
        const session = await createSession(player.id);
        return reply({ ok: true, player: playerView(player), playerToken: session.token, expiresAt: session.expiresAt });
      }

      const { data: player, error } = await db.from("zelda_players")
        .select("id,display_name,active,pin_salt,pin_hash,pin_iterations,credential_type")
        .eq("normalized_name", normalizedName).maybeSingle();
      if (error) throw error;
      if (!player || !player.active || player.credential_type !== credentialType) return reply({ error: "Το όνομα ή τα στοιχεία σύνδεσης δεν είναι σωστά." }, 401);
      const candidate = await deriveCredential(credential, player.pin_salt, Number(player.pin_iterations) || 310000);
      if (candidate !== player.pin_hash) return reply({ error: "Το όνομα ή τα στοιχεία σύνδεσης δεν είναι σωστά." }, 401);
      const session = await createSession(player.id);
      return reply({ ok: true, player: playerView(player), playerToken: session.token, expiresAt: session.expiresAt });
    }

    if (body.action === "logoutZeldaPlayer") {
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      if (tokenPattern.test(token)) {
        const { error } = await db.from("zelda_player_sessions").delete().eq("token_hash", await sha256(token));
        if (error) throw error;
      }
      return reply({ ok: true });
    }

    if (body.action === "exchangeZeldaDevicePairCode") {
      const pairCode = String(body.pairCode || "");
      if (!tokenPattern.test(pairCode)) return reply({ error: "Ο σύνδεσμος Zelda δεν είναι έγκυρος." }, 400);
      const now = new Date().toISOString();
      const { data: pair, error: pairError } = await db.from("zelda_device_pair_codes")
        .update({ consumed_at: now }).eq("code_hash", await sha256(pairCode))
        .is("consumed_at", null).gt("expires_at", now).select("player_id").maybeSingle();
      if (pairError) throw pairError;
      if (!pair) return reply({ error: "Ο σύνδεσμος Zelda έληξε ή έχει ήδη χρησιμοποιηθεί. Δημιούργησε νέο από το Zelda." }, 401);
      const { data: player, error: playerError } = await db.from("zelda_players")
        .select("id,display_name,active").eq("id", pair.player_id).maybeSingle();
      if (playerError) throw playerError;
      if (!player || !player.active) return reply({ error: "Ο λογαριασμός Zelda δεν είναι ενεργός." }, 403);
      const deviceToken = randomHex();
      const expiresAt = new Date(Date.now() + 365 * 86400000).toISOString();
      const { error: deviceError } = await db.from("zelda_activity_devices").insert({
        token_hash: await sha256(deviceToken), player_id: player.id,
        device_label: "Activity APK", expires_at: expiresAt
      });
      if (deviceError) throw deviceError;
      return reply({ ok: true, zeldaToken: deviceToken, zeldaDeviceToken: deviceToken,
        playerName: player.display_name, expiresAt });
    }

    if (["zeldaDeviceSync","zeldaDeviceLogout"].includes(body.action)) {
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      if (!tokenPattern.test(token)) return reply({ error: "Η συσκευή Zelda δεν είναι συνδεδεμένη." }, 401);
      const tokenHash = await sha256(token);
      const { data: device, error: deviceError } = await db.from("zelda_activity_devices")
        .select("player_id").eq("token_hash", tokenHash).is("revoked_at", null)
        .gt("expires_at", new Date().toISOString()).maybeSingle();
      if (deviceError) throw deviceError;
      if (!device) return reply({ error: "Η σύνδεση της συσκευής Zelda έληξε. Συνδέσου ξανά από το παιχνίδι." }, 401);
      if (body.action === "zeldaDeviceLogout") {
        const { error } = await db.from("zelda_activity_devices")
          .update({ revoked_at: new Date().toISOString() }).eq("token_hash", tokenHash);
        if (error) throw error;
        return reply({ ok: true, revoked: true });
      }

      // Paired devices may submit activity totals, but never campaign state.
      const days = body.days;
      if (!Array.isArray(days) || days.length < 1 || days.length > 60)
        return reply({ error: "Απαιτούνται 1–60 ημερήσια σύνολα." }, 400);
      const unique = new Map<string, number>();
      for (const row of days) {
        if (!row || typeof row !== "object" || typeof row.date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
            !Number.isInteger(row.steps) || row.steps < 0 || row.steps > 100000)
          return reply({ error: "Μη έγκυρη ημερομηνία ή αριθμός βημάτων." }, 400);
        const parsed = new Date(row.date + "T12:00:00Z");
        if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== row.date)
          return reply({ error: "Μη έγκυρη ημερομηνία." }, 400);
        const dayOffset = (Date.now() - parsed.getTime()) / 86400000;
        if (dayOffset < -1 || dayOffset > 90)
          return reply({ error: "Η ημερομηνία είναι εκτός επιτρεπόμενου διαστήματος." }, 400);
        unique.set(row.date, Math.max(unique.get(row.date) || 0, row.steps));
      }
      // Monotonic guard: a partial/stale Health Connect aggregate must
      // never move a day backwards or erase already-synced steps.
      const { data: existingRows, error: existingError } = await db.from("zelda_player_daily_steps")
        .select("activity_date,steps").eq("player_id", device.player_id)
        .in("activity_date", [...unique.keys()]);
      if (existingError) throw existingError;
      const existingByDate = new Map((existingRows || []).map((row: any) => [row.activity_date, Number(row.steps) || 0]));
      const rows = [...unique.entries()].map(([activity_date, steps]) => ({
        player_id: device.player_id, activity_date,
        steps: Math.max(steps, existingByDate.get(activity_date) || 0),
        source: "health_connect",
        synced_at: new Date().toISOString()
      }));
      const { error: upsertError } = await db.from("zelda_player_daily_steps")
        .upsert(rows, { onConflict: "player_id,activity_date" });
      if (upsertError) throw upsertError;
      await db.from("zelda_activity_devices").update({ last_used_at: new Date().toISOString() })
        .eq("token_hash", tokenHash);
      return reply({ ok: true, saved: rows.length, mode: "replace_daily_aggregate" });
    }

    const player = await authenticate(req);
    if (!player) return reply({ error: "Η σύνδεση έληξε. Συνδέσου ξανά στον λογαριασμό Zelda." }, 401);

    if (body.action === "zeldaPlayerMe") return reply({ ok: true, player: { id: player.id, name: player.name, active: true } });

    if (body.action === "zeldaListTravelers") {
      const { data, error } = await db.from("zelda_players")
        .select("id,display_name,zelda_player_game_state(state,updated_at)")
        .eq("active", true).neq("normalized_name", "linkfast")
        .order("display_name", { ascending: true });
      if (error) throw error;
      const travelers = (data || []).flatMap((row: any) => {
        const saved = Array.isArray(row.zelda_player_game_state) ? row.zelda_player_game_state[0] : row.zelda_player_game_state;
        const state = saved?.state;
        if (!state || typeof state !== "object" || Array.isArray(state)) return [];
        const unlocked = Array.isArray(state.unlockedItems)
          ? state.unlockedItems.filter((item: unknown) => typeof item === "string" && item.length <= 100).slice(0, 150)
          : [];
        const walking = state.walkingDates && typeof state.walkingDates === "object" && !Array.isArray(state.walkingDates)
          ? Object.values(state.walkingDates).some((value: unknown) => value === true)
          : false;
        const started = Number(state.storySceneIndex) > 0 || Number(state.storySceneSteps) > 0 ||
          Number(state.activeQuestIndex) > 0 || unlocked.length > 0 || walking ||
          (Array.isArray(state.completedChapters) && state.completedChapters.length > 0) ||
          (Array.isArray(state.completedMissionSteps) && state.completedMissionSteps.length > 0) ||
          state.campaignCompleted === true;
        if (!started) return [];
        const battle = state.battleState && typeof state.battleState === "object" ? state.battleState : {};
        const chapter = Math.max(1, Math.min(99, Math.floor(Number(state.chapter) || 1)));
        const safeEquipment = state.bonusEquipmentState && typeof state.bonusEquipmentState === "object" && !Array.isArray(state.bonusEquipmentState)
          ? Object.fromEntries(Object.entries(state.bonusEquipmentState).slice(0, 20).map(([key, item]: [string, any]) => [String(key).slice(0, 64), {
              name: String(item?.name || key).slice(0, 80),
              tier: Math.max(0, Math.min(99, Math.floor(Number(item?.tier) || 0))),
              durability: Math.max(0, Math.min(100, Number(item?.durability) || 0))
            }]))
          : {};
        return [{
          id: String(row.id),
          name: String(row.display_name || "Ταξιδιώτης").slice(0, 24),
          chapter,
          location: String(state.currentAdventureLocation || "").slice(0, 80),
          unlockedItems: unlocked,
          battle: {
            hearts: Math.max(0, Math.min(20, Math.floor(Number(battle.hearts) || 0))),
            maxHearts: Math.max(3, Math.min(20, Math.floor(Number(battle.maxHearts) || 3))),
            fairies: Math.max(0, Math.min(99, Math.floor(Number(battle.fairies) || 0))),
            bottles: Math.max(0, Math.min(4, Math.floor(Number(battle.bottles) || 0))),
            rupees: Math.max(0, Math.min(9999999, Math.floor(Number(battle.rupees) || 0))),
            potions: {
              red: Math.max(0, Math.min(99, Math.floor(Number(battle.potions?.red) || 0))),
              green: Math.max(0, Math.min(99, Math.floor(Number(battle.potions?.green) || 0))),
              blue: Math.max(0, Math.min(99, Math.floor(Number(battle.potions?.blue) || 0)))
            }
          },
          bonusEquipment: safeEquipment,
          updatedAt: saved.updated_at || null
        }];
      });
      // Daily Link movements are management data: they stay in the server
      // log and are never returned with the public travelers directory.
      return reply({ ok: true, travelers });
    }

    if (body.action === "zeldaAdminLinkLog") {
      if (String(player.normalizedName || "").toLocaleLowerCase("el-GR") !== "seemsfunny")
        return reply({ error: "Το Admin panel είναι διαθέσιμο μόνο στον λογαριασμό διαχείρισης." }, 403);
      const [{ data: autopilotRows, error: autopilotError }, { data: linkfastRows, error: linkfastError }] = await Promise.all([
        db.from("zelda_link_autopilot_runs")
          .select("run_date,status,attempt_count,started_at,finished_at,result,error_code")
          .eq("job_name", "link_daily").eq("player_id", LINK_PLAYER_ID)
          .order("run_date", { ascending: false }).limit(7),
        db.from("zelda_link_autopilot_runs")
          .select("run_date,status,attempt_count,started_at,finished_at,result,error_code")
          .eq("job_name", "linkfast_2min").eq("player_id", LINKFAST_PLAYER_ID)
          .order("run_date", { ascending: false }).limit(20),
      ]);
      if (autopilotError) throw autopilotError;
      if (linkfastError) throw linkfastError;
      const runs = (autopilotRows || []).map((row: any) => safeAutopilotRun(row));
      const linkfastRuns = (linkfastRows || []).map((row: any) => safeAutopilotRun(row));
      return reply({
        ok: true,
        runs,
        linkAutopilot: runs[0] || null,
        linkfastRuns,
        linkfastAutopilot: linkfastRuns[0] || null,
      });
    }


    // Phase C party: small aggregates only, fetched on open/map open.
    if (body.action === "zeldaPartyInvite") {
      const toPlayer = String(body.toPlayer || "");
      if (!/^[0-9a-f-]{36}$/i.test(toPlayer) || toPlayer === player.id)
        return reply({ error: "Μη έγκυρος παίκτης για πρόσκληση." }, 400);
      const { data: target, error: targetError } = await db.from("zelda_players")
        .select("id,active,normalized_name").eq("id", toPlayer).maybeSingle();
      if (targetError) throw targetError;
      if (!target || !target.active || target.normalized_name === "linkfast") return reply({ error: "Ο παίκτης δεν είναι διαθέσιμος." }, 404);
      const [{ data: mine, error: mineError }, { data: theirs, error: theirsError }] = await Promise.all([
        db.from("zelda_party_members").select("party_id").eq("player_id", player.id).maybeSingle(),
        db.from("zelda_party_members").select("party_id").eq("player_id", toPlayer).maybeSingle(),
      ]);
      if (mineError) throw mineError;
      if (theirsError) throw theirsError;
      if (mine?.party_id && theirs?.party_id && mine.party_id === theirs.party_id)
        return reply({ error: "Ο παίκτης είναι ήδη στην ομάδα σου." }, 409);
      if (mine?.party_id && theirs?.party_id && mine.party_id !== theirs.party_id)
        return reply({ error: "Ο παίκτης ανήκει ήδη σε άλλη ομάδα." }, 409);
      const now = new Date().toISOString();
      const { error: expireError } = await db.from("zelda_party_invites")
        .update({ status: "expired" }).eq("from_player", player.id).eq("to_player", toPlayer)
        .eq("status", "pending").lte("expires_at", now);
      if (expireError) throw expireError;
      const { data: pending, error: pendingError } = await db.from("zelda_party_invites")
        .select("id").eq("from_player", player.id).eq("to_player", toPlayer)
        .eq("status", "pending").gt("expires_at", new Date().toISOString()).maybeSingle();
      if (pendingError) throw pendingError;
      if (pending) return reply({ ok: true, invited: true, alreadyPending: true, inviteId: pending.id });
      const { data: invite, error: inviteError } = await db.from("zelda_party_invites")
        .insert({ from_player: player.id, to_player: toPlayer }).select("id").single();
      if (inviteError) {
        if (inviteError.code === "23505") {
          const { data: existing, error: existingError } = await db.from("zelda_party_invites")
            .select("id").eq("from_player", player.id).eq("to_player", toPlayer)
            .eq("status", "pending").maybeSingle();
          if (existingError) throw existingError;
          if (existing) return reply({ ok: true, invited: true, alreadyPending: true, inviteId: existing.id });
        }
        throw inviteError;
      }
      return reply({ ok: true, invited: true, alreadyPending: false, inviteId: invite.id });
    }
    if (body.action === "zeldaPartyRespond") {
      const inviteId = String(body.inviteId || "");
      const accept = body.accept === true;
      const { data: invite, error } = await db.from("zelda_party_invites")
        .select("id,from_player,to_player,status,expires_at").eq("id", inviteId).maybeSingle();
      if (error) throw error;
      if (!invite || invite.to_player !== player.id || !["pending", "accepted"].includes(invite.status) ||
          new Date(invite.expires_at).getTime() < Date.now())
        return reply({ error: "Η πρόσκληση δεν είναι πλέον διαθέσιμη." }, 404);
      if (invite.status === "accepted") {
        const [{ data: mine, error: mineError }, { data: theirs, error: theirsError }] = await Promise.all([
          db.from("zelda_party_members").select("party_id").eq("player_id", player.id).maybeSingle(),
          db.from("zelda_party_members").select("party_id").eq("player_id", invite.from_player).maybeSingle(),
        ]);
        if (mineError) throw mineError;
        if (theirsError) throw theirsError;
        if (mine?.party_id && mine.party_id === theirs?.party_id)
          return reply({ ok: true, accepted: true, alreadyAccepted: true, partyId: mine.party_id });
        return reply({ error: "Η πρόσκληση έχει ήδη χρησιμοποιηθεί." }, 409);
      }
      if (!accept) {
        const { data: declined, error: declineError } = await db.from("zelda_party_invites")
          .update({ status: "declined" }).eq("id", inviteId).eq("to_player", player.id)
          .eq("status", "pending").select("id").maybeSingle();
        if (declineError) throw declineError;
        if (!declined) return reply({ error: "Η πρόσκληση δεν είναι πλέον διαθέσιμη." }, 409);
        return reply({ ok: true, accepted: false });
      }
      const [{ data: mine, error: mineError }, { data: theirs, error: theirsError }] = await Promise.all([
        db.from("zelda_party_members").select("party_id").eq("player_id", player.id).maybeSingle(),
        db.from("zelda_party_members").select("party_id").eq("player_id", invite.from_player).maybeSingle(),
      ]);
      if (mineError) throw mineError;
      if (theirsError) throw theirsError;
      if (mine?.party_id && theirs?.party_id && mine.party_id !== theirs.party_id)
        return reply({ error: "Δεν μπορεί να ενωθεί με παίκτη που ανήκει ήδη σε διαφορετική ομάδα." }, 409);
      let partyId = mine?.party_id || theirs?.party_id || null;
      if (!partyId) {
        const { data: party, error: partyError } = await db.from("zelda_parties").insert({}).select("id").single();
        if (partyError) throw partyError;
        partyId = party.id;
      }
      const { error: membersError } = await db.from("zelda_party_members").upsert([
        { player_id: player.id, party_id: partyId },
        { player_id: invite.from_player, party_id: partyId },
      ], { onConflict: "player_id" });
      if (membersError) throw membersError;
      const { data: acceptedInvite, error: acceptError } = await db.from("zelda_party_invites")
        .update({ status: "accepted" }).eq("id", inviteId).eq("to_player", player.id)
        .eq("status", "pending").gt("expires_at", new Date().toISOString()).select("id").maybeSingle();
      if (acceptError) throw acceptError;
      if (!acceptedInvite) {
        const [{ data: acceptedMine, error: acceptedMineError }, { data: acceptedTheirs, error: acceptedTheirsError }] = await Promise.all([
          db.from("zelda_party_members").select("party_id").eq("player_id", player.id).maybeSingle(),
          db.from("zelda_party_members").select("party_id").eq("player_id", invite.from_player).maybeSingle(),
        ]);
        if (acceptedMineError) throw acceptedMineError;
        if (acceptedTheirsError) throw acceptedTheirsError;
        if (acceptedMine?.party_id && acceptedMine.party_id === acceptedTheirs?.party_id)
          return reply({ ok: true, accepted: true, alreadyAccepted: true, partyId: acceptedMine.party_id });
        return reply({ error: "Η πρόσκληση δεν είναι πλέον διαθέσιμη." }, 409);
      }
      return reply({ ok: true, accepted: true, partyId });
    }
    if (body.action === "zeldaPartyTransfer") {
      const toPlayer = String(body.toPlayer || "");
      const steps = Math.floor(Number(body.steps) || 0);
      const today = athensDate();
      if (!/^[0-9a-f-]{36}$/i.test(toPlayer) || toPlayer === player.id || steps < 1 || steps > 2000)
        return reply({ error: "Μη έγκυρη μεταφορά βημάτων." }, 400);
      const [{ data: mine, error: mineError }, { data: theirs, error: theirsError },
        { data: sent, error: sentError }, { data: receivedToday, error: receivedError },
        { data: ownDay, error: ownError }] = await Promise.all([
        db.from("zelda_party_members").select("party_id").eq("player_id", player.id).maybeSingle(),
        db.from("zelda_party_members").select("party_id").eq("player_id", toPlayer).maybeSingle(),
        db.from("zelda_party_transfers").select("steps").eq("from_player", player.id).eq("transfer_date", today),
        db.from("zelda_party_transfers").select("steps").eq("to_player", toPlayer).eq("transfer_date", today),
        db.from("zelda_player_daily_steps").select("steps").eq("player_id", player.id).eq("activity_date", today).maybeSingle(),
      ]);
      if (mineError) throw mineError;
      if (theirsError) throw theirsError;
      if (sentError) throw sentError;
      if (receivedError) throw receivedError;
      if (ownError) throw ownError;
      if (!mine?.party_id || mine.party_id !== theirs?.party_id)
        return reply({ error: "Μπορείς να στείλεις βήματα μόνο σε παίκτη της ίδιας ομάδας." }, 403);
      const already = (sent || []).reduce((sum: number, row: any) => sum + Number(row.steps || 0), 0);
      if (already + steps > 2000) return reply({ error: "Το ημερήσιο όριο μεταφοράς είναι 2.000 βήματα." }, 400);
      // Only surplus above the giver's own 5,000 story steps can be sent;
      // the giver's main mission always keeps its own steps.
      const surplus = Math.max(0, Math.floor(Number(ownDay?.steps) || 0) - 5000);
      if (already + steps > surplus)
        return reply({ error: "Μπορείς να στείλεις μόνο πλεόνασμα πάνω από τα δικά σου 5.000 βήματα ιστορίας. Συγχρόνισε πρώτα τα σημερινά βήματα." }, 400);
      const received = (receivedToday || []).reduce((sum: number, row: any) => sum + Number(row.steps || 0), 0);
      if (received + steps > 7000)
        return reply({ error: "Ο παραλήπτης έχει ήδη γεμίσει τα σημερινά bonus/εξερεύνηση από ομάδα." }, 400);
      const { data: inserted, error } = await db.from("zelda_party_transfers")
        .insert({ from_player: player.id, to_player: toPlayer, transfer_date: today, steps })
        .select("id,transfer_date,steps").single();
      if (error) throw error;
      return reply({ ok: true, transferId: inserted.id, date: inserted.transfer_date,
        transferred: steps, remainingToday: Math.min(2000, surplus) - already - steps });
    }
    if (body.action === "zeldaPartyState") {
      const today = athensDate();
      const weekAgoDate = new Date(today + "T12:00:00Z"); weekAgoDate.setUTCDate(weekAgoDate.getUTCDate() - 6);
      const weekAgo = weekAgoDate.toISOString().slice(0, 10);
      const [{ data: member }, { data: invites }, { data: received }, { data: weekSteps }] = await Promise.all([
        db.from("zelda_party_members").select("party_id").eq("player_id", player.id).maybeSingle(),
        db.from("zelda_party_invites").select("id,from_player,expires_at")
          .eq("to_player", player.id).eq("status", "pending").gt("expires_at", new Date().toISOString()).limit(10),
        db.from("zelda_party_transfers").select("id,from_player,transfer_date,steps")
          .eq("to_player", player.id).gte("transfer_date", weekAgo).lte("transfer_date", today)
          .order("transfer_date", { ascending: true }).limit(100),
        db.from("zelda_player_daily_steps").select("player_id,steps")
          .neq("player_id", LINKFAST_PLAYER_ID)
          .gte("activity_date", weekAgo).lte("activity_date", today)
          .order("activity_date", { ascending: false }).limit(1000),
      ]);
      let members: any[] = [], hiddenSpots: string[] = [], partyWeekSteps = 0;
      if (member?.party_id) {
        const { data: rows } = await db.from("zelda_party_members")
          .select("player_id").eq("party_id", member.party_id).limit(20);
        const ids = (rows || []).map((row: any) => row.player_id);
        const { data: players } = await db.from("zelda_players")
          .select("id,display_name").in("id", ids);
        members = (players || []).map((row: any) => ({ id: row.id, name: row.display_name }));
        const { data: spots } = await db.from("zelda_party_hidden_spots")
          .select("spot").eq("party_id", member.party_id).limit(50);
        hiddenSpots = (spots || []).map((row: any) => String(row.spot).slice(0, 80));
        partyWeekSteps = (weekSteps || []).filter((row: any) => ids.includes(row.player_id))
          .reduce((sum: number, row: any) => sum + Number(row.steps || 0), 0);
      }
      const totals = new Map<string, number>();
      for (const row of weekSteps || []) totals.set(row.player_id, (totals.get(row.player_id) || 0) + Number(row.steps || 0));
      const topIds = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
      const { data: topPlayers } = topIds.length
        ? await db.from("zelda_players").select("id,display_name").in("id", topIds.map(([id]) => id))
        : { data: [] };
      const nameById = new Map((topPlayers || []).map((row: any) => [row.id, row.display_name]));
      const inviteFromIds = (invites || []).map((row: any) => row.from_player);
      const { data: invitePlayers } = inviteFromIds.length
        ? await db.from("zelda_players").select("id,display_name").in("id", inviteFromIds)
        : { data: [] };
      const inviteNames = new Map((invitePlayers || []).map((row: any) => [row.id, row.display_name]));
      return reply({ ok: true,
        partyId: member?.party_id || null, members, hiddenSpots,
        partyGoal: { target: 50000, progress: partyWeekSteps },
        invites: (invites || []).map((row: any) => ({ id: row.id, fromPlayer: row.from_player,
          fromName: inviteNames.get(row.from_player) || "Παίκτης", expiresAt: row.expires_at })),
        receivedStepsToday: (received || []).filter((row: any) => row.transfer_date === today)
          .reduce((sum: number, row: any) => sum + Number(row.steps || 0), 0),
        receivedTransfers: (received || []).map((row: any) => ({ id: row.id, fromPlayer: row.from_player,
          date: row.transfer_date, steps: Number(row.steps) || 0 })),
        leaderboard: topIds.map(([id, steps]) => ({ id, name: nameById.get(id) || "Παίκτης", steps })),
      });
    }
    if (body.action === "zeldaPartyHiddenSpot") {
      const spot = String(body.spot || "").slice(0, 80);
      const { data: member } = await db.from("zelda_party_members").select("party_id").eq("player_id", player.id).maybeSingle();
      if (!member?.party_id || !spot) return reply({ ok: true, shared: false });
      await db.from("zelda_party_hidden_spots")
        .upsert({ party_id: member.party_id, spot, found_by: player.id }, { onConflict: "party_id,spot" });
      return reply({ ok: true, shared: true });
    }

    if (body.action === "createZeldaDevicePairCode") {
      const pairCode = randomHex();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const { error } = await db.from("zelda_device_pair_codes").insert({
        code_hash: await sha256(pairCode), player_id: player.id, expires_at: expiresAt
      });
      if (error) throw error;
      return reply({ ok: true, pairCode, expiresAt });
    }

    if (body.action === "verifyZeldaDevicePairing") {
      const deviceToken = String(body.deviceToken || "");
      if (!tokenPattern.test(deviceToken)) return reply({ ok: true, paired: false });
      const { data: device, error } = await db.from("zelda_activity_devices")
        .select("player_id").eq("token_hash", await sha256(deviceToken))
        .is("revoked_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
      if (error) throw error;
      return reply({ ok: true, paired: !!device && device.player_id === player.id });
    }

    if (body.action === "zeldaPlayerSteps") {
      const { data, error } = await db.from("zelda_player_daily_steps")
        .select("activity_date,steps,synced_at").eq("player_id", player.id)
        .order("activity_date", { ascending: false }).limit(60);
      if (error) throw error;
      return reply({ ok: true, days: data || [] });
    }

    if (body.action === "zeldaGetGameState") {
      const { data, error } = await db.from("zelda_player_game_state").select("state,version,updated_at")
        .eq("player_id", player.id).maybeSingle();
      if (error) throw error;
      return reply({ ok: true, state: data?.state ?? null, version: Number(data?.version) || 0, updatedAt: data?.updated_at || null });
    }

    if (body.action === "zeldaSaveGameState") {
      if (!body.state || typeof body.state !== "object" || Array.isArray(body.state)) return reply({ error: "Η κατάσταση του παιχνιδιού δεν είναι έγκυρη." }, 400);
      const serialized = JSON.stringify(body.state);
      if (new TextEncoder().encode(serialized).length > 120000) return reply({ error: "Η αποθήκευση είναι μεγαλύτερη από το επιτρεπόμενο όριο." }, 413);
      const expected = Math.max(0, Math.floor(Number(body.expectedVersion) || 0));
      const { data: current, error: readError } = await db.from("zelda_player_game_state")
        .select("state,version").eq("player_id", player.id).maybeSingle();
      if (readError) throw readError;
      if (!current) {
        if (expected !== 0) return reply({ error: "Η πρόοδος άλλαξε σε άλλη συσκευή. Φόρτωσε ξανά την τελευταία αποθήκευση.", version: 0, state: null }, 409);
        const { data: inserted, error } = await db.from("zelda_player_game_state")
          .insert({ player_id: player.id, state: body.state, version: 1 }).select("version").single();
        if (error) {
          if (error.code === "23505") {
            const { data: latest } = await db.from("zelda_player_game_state").select("state,version").eq("player_id", player.id).maybeSingle();
            return reply({ error: "Η πρόοδος άλλαξε σε άλλη συσκευή.", state: latest?.state ?? null, version: Number(latest?.version) || 0 }, 409);
          }
          throw error;
        }
        return reply({ ok: true, version: Number(inserted.version) || 1 });
      }
      if (Number(current.version) !== expected) return reply({ error: "Η πρόοδος άλλαξε σε άλλη συσκευή. Φόρτωσε ξανά την τελευταία αποθήκευση.", state: current.state, version: Number(current.version) }, 409);
      const { data: updated, error } = await db.from("zelda_player_game_state").update({
        state: body.state, version: Number(current.version) + 1, updated_at: new Date().toISOString()
      }).eq("player_id", player.id).eq("version", expected).select("version").maybeSingle();
      if (error) throw error;
      if (!updated) {
        const { data: latest } = await db.from("zelda_player_game_state").select("state,version").eq("player_id", player.id).maybeSingle();
        return reply({ error: "Η πρόοδος άλλαξε σε άλλη συσκευή.", state: latest?.state ?? null, version: Number(latest?.version) || 0 }, 409);
      }
      return reply({ ok: true, version: Number(updated.version) });
    }

    return reply({ error: "Άγνωστη ενέργεια λογαριασμού Zelda." }, 404);
  } catch (error) {
    console.error("zelda-account:", error instanceof Error ? error.message : "unknown");
    return reply({ error: "Η υπηρεσία λογαριασμού Zelda δεν είναι προσωρινά διαθέσιμη." }, 500);
  }
});
