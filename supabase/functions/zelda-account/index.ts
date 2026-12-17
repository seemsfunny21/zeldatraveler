import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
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
    .select("id,display_name,active").eq("id", session.player_id).maybeSingle();
  if (playerError) throw playerError;
  if (!player || !player.active) return null;
  await db.from("zelda_player_sessions").update({ last_used_at: new Date().toISOString() }).eq("token_hash", tokenHash);
  return { id: player.id, name: player.display_name, tokenHash };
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    let body: any;
    try { body = await req.json(); } catch { return reply({ error: "Μη έγκυρο αίτημα." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.action !== "string") return reply({ error: "Μη έγκυρο αίτημα." }, 400);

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
        unique.set(row.date, row.steps);
      }
      const rows = [...unique.entries()].map(([activity_date, steps]) => ({
        player_id: device.player_id, activity_date, steps, source: "health_connect",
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
        .eq("active", true)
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
      return reply({ ok: true, travelers });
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
