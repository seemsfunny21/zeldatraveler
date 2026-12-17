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
const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) => Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
const sha256 = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
const tokenPattern = /^[0-9a-f]{64}$/;

async function authenticate(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!tokenPattern.test(token)) return null;
  const tokenHash = await sha256(token);
  const { data: session, error } = await db.from("zelda_player_sessions")
    .select("player_id").eq("token_hash", tokenHash)
    .gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error) throw error;
  if (!session) return null;
  const { data: player, error: playerError } = await db.from("zelda_players")
    .select("id,active").eq("id", session.player_id).maybeSingle();
  if (playerError) throw playerError;
  if (!player?.active) return null;
  await db.from("zelda_player_sessions").update({ last_used_at: new Date().toISOString() }).eq("token_hash", tokenHash);
  return player.id as string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    let body: any;
    try { body = await req.json(); } catch { return reply({ error: "Μη έγκυρο αίτημα." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || !["getState", "saveState"].includes(body.action))
      return reply({ error: "Άγνωστη ενέργεια V2." }, 400);

    const playerId = await authenticate(req);
    if (!playerId) return reply({ error: "Η σύνδεση έληξε. Συνδέσου ξανά στον λογαριασμό Zelda." }, 401);

    if (body.action === "getState") {
      const { data, error } = await db.from("zelda_player_game_state_v2")
        .select("state,version,updated_at").eq("player_id", playerId).maybeSingle();
      if (error) throw error;
      return reply({ ok: true, state: data?.state ?? null, version: Number(data?.version) || 0, updatedAt: data?.updated_at || null });
    }

    const state = body.state;
    if (!state || typeof state !== "object" || Array.isArray(state) || state.schemaVersion !== 1)
      return reply({ error: "Η κατάσταση V2 δεν είναι έγκυρη." }, 400);
    if (encoder.encode(JSON.stringify(state)).length > 120000)
      return reply({ error: "Η αποθήκευση V2 υπερβαίνει το όριο μεγέθους." }, 413);
    const expected = Number(body.expectedVersion);
    if (!Number.isSafeInteger(expected) || expected < 0 || expected > 1000000000)
      return reply({ error: "Μη έγκυρη έκδοση αποθήκευσης." }, 400);

    const { data: current, error: readError } = await db.from("zelda_player_game_state_v2")
      .select("state,version").eq("player_id", playerId).maybeSingle();
    if (readError) throw readError;

    if (!current) {
      if (expected !== 0) return reply({ error: "Η πρόοδος V2 άλλαξε σε άλλη συσκευή.", state: null, version: 0 }, 409);
      const { data: inserted, error } = await db.from("zelda_player_game_state_v2")
        .insert({ player_id: playerId, state, version: 1 }).select("version").single();
      if (error) {
        if (error.code === "23505") {
          const { data: latest } = await db.from("zelda_player_game_state_v2")
            .select("state,version").eq("player_id", playerId).maybeSingle();
          return reply({ error: "Η πρόοδος V2 άλλαξε σε άλλη συσκευή.", state: latest?.state ?? null, version: Number(latest?.version) || 0 }, 409);
        }
        throw error;
      }
      return reply({ ok: true, version: Number(inserted.version) || 1 });
    }

    if (Number(current.version) !== expected)
      return reply({ error: "Η πρόοδος V2 άλλαξε σε άλλη συσκευή.", state: current.state, version: Number(current.version) }, 409);

    const { data: updated, error } = await db.from("zelda_player_game_state_v2")
      .update({ state, version: Number(current.version) + 1, updated_at: new Date().toISOString() })
      .eq("player_id", playerId).eq("version", expected).select("version").maybeSingle();
    if (error) throw error;
    if (!updated) {
      const { data: latest } = await db.from("zelda_player_game_state_v2")
        .select("state,version").eq("player_id", playerId).maybeSingle();
      return reply({ error: "Η πρόοδος V2 άλλαξε σε άλλη συσκευή.", state: latest?.state ?? null, version: Number(latest?.version) || 0 }, 409);
    }
    return reply({ ok: true, version: Number(updated.version) });
  } catch (error) {
    console.error("zelda-game-v2:", error instanceof Error ? error.message : "unknown");
    return reply({ error: "Η αποθήκευση V2 δεν είναι προσωρινά διαθέσιμη." }, 500);
  }
});
