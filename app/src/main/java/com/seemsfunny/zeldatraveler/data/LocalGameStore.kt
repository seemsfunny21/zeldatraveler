package com.seemsfunny.zeldatraveler.data
import android.content.Context
import com.seemsfunny.zeldatraveler.domain.GameProgress
import org.json.JSONArray
import org.json.JSONObject

class LocalGameStore(context: Context) {
    private val prefs = context.getSharedPreferences("traveler_save_v1", Context.MODE_PRIVATE)
    fun load(): GameProgress {
        val raw = prefs.getString("progress", null) ?: return GameProgress(System.currentTimeMillis())
        return runCatching {
            val j = JSONObject(raw)
            GameProgress(
                gameStartedAt = j.optLong("gameStartedAt", System.currentTimeMillis()),
                totalStepsObserved = j.optLong("totalStepsObserved"), stepBank = j.optLong("stepBank"),
                activeObjectiveIndex = j.optInt("activeObjectiveIndex"), objectiveProgress = j.optLong("objectiveProgress"),
                completedObjectiveIds = j.stringSet("completedObjectiveIds"),
                discoveredRegionIds = j.stringSet("discoveredRegionIds").ifEmpty { setOf("greenhaven") },
                completedQuestIds = j.stringSet("completedQuestIds"),
                inventory = j.stringSet("inventory").ifEmpty { setOf("Ξύλινο σπαθί") },
                hearts = j.optInt("hearts", 3), rupees = j.optInt("rupees"),
                dailySteps = j.optLong("dailySteps"), dailyDate = j.optString("dailyDate"),
                dailyUpgradeClaimed = j.optBoolean("dailyUpgradeClaimed"),
                selectedSideQuestId = j.optString("selectedSideQuestId").takeIf { it.isNotBlank() }
            )
        }.getOrElse { GameProgress(System.currentTimeMillis()) }
    }
    fun save(p: GameProgress) {
        val j = JSONObject().apply {
            put("gameStartedAt", p.gameStartedAt); put("totalStepsObserved", p.totalStepsObserved)
            put("stepBank", p.stepBank); put("activeObjectiveIndex", p.activeObjectiveIndex)
            put("objectiveProgress", p.objectiveProgress); put("completedObjectiveIds", JSONArray(p.completedObjectiveIds.toList()))
            put("discoveredRegionIds", JSONArray(p.discoveredRegionIds.toList()))
            put("completedQuestIds", JSONArray(p.completedQuestIds.toList())); put("inventory", JSONArray(p.inventory.toList()))
            put("hearts", p.hearts); put("rupees", p.rupees); put("dailySteps", p.dailySteps)
            put("dailyDate", p.dailyDate); put("dailyUpgradeClaimed", p.dailyUpgradeClaimed)
            put("selectedSideQuestId", p.selectedSideQuestId ?: "")
        }
        prefs.edit().putString("progress", j.toString()).apply()
    }
    private fun JSONObject.stringSet(key: String): Set<String> {
        val a = optJSONArray(key) ?: return emptySet()
        return buildSet { for (i in 0 until a.length()) add(a.optString(i)) }
    }
}
