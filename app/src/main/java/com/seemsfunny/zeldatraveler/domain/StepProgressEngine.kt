package com.seemsfunny.zeldatraveler.domain
import java.time.LocalDate

object StepProgressEngine {
    fun applyHealthConnectTotal(progress: GameProgress, totalSinceStart: Long, todaySteps: Long, today: LocalDate = LocalDate.now()): GameProgress {
        val safeTotal = totalSinceStart.coerceAtLeast(progress.totalStepsObserved)
        val delta = (safeTotal - progress.totalStepsObserved).coerceAtLeast(0)
        val daily = if (progress.dailyDate == today.toString()) maxOf(progress.dailySteps, todaySteps) else todaySteps
        return progress.copy(
            totalStepsObserved = safeTotal,
            stepBank = progress.stepBank + delta,
            dailySteps = daily,
            dailyDate = today.toString(),
            dailyUpgradeClaimed = if (progress.dailyDate == today.toString()) progress.dailyUpgradeClaimed else false
        )
    }
    fun claimNextObjective(progress: GameProgress): GameProgress {
        val current = GameContent.mainObjectives.getOrNull(progress.activeObjectiveIndex) ?: return progress
        if (progress.objectiveProgress < current.requiredSteps) return progress
        return progress.copy(
            activeObjectiveIndex = (progress.activeObjectiveIndex + 1).coerceAtMost(GameContent.mainObjectives.size),
            objectiveProgress = 0,
            completedObjectiveIds = progress.completedObjectiveIds + current.id,
            discoveredRegionIds = progress.discoveredRegionIds + when (current.id) {
                "reach_sunspire" -> setOf("whisperwood", "mirrorlake", "sunspire")
                else -> emptySet()
            },
            inventory = progress.inventory + when (current.id) {
                "find_sunblade" -> "Λεπίδα της Αυγής"
                "find_sigil_key" -> "Κλειδί του Φύλακα"
                "defeat_warden" -> "Έμβλημα της Πρώτης Νίκης"
                else -> ""
            }.let { if (it.isBlank()) emptySet() else setOf(it) }
        )
    }
    fun applyBankToObjective(progress: GameProgress): GameProgress {
        val objective = GameContent.mainObjectives.getOrNull(progress.activeObjectiveIndex) ?: return progress
        val used = minOf(progress.stepBank, (objective.requiredSteps - progress.objectiveProgress).coerceAtLeast(0))
        return progress.copy(stepBank = progress.stepBank - used, objectiveProgress = progress.objectiveProgress + used)
    }
    fun claimDailyUpgrade(progress: GameProgress, requirement: Long = 5_000): GameProgress {
        if (progress.dailyUpgradeClaimed || progress.dailySteps < requirement) return progress
        val reward = when {
            "Τόξο" !in progress.inventory -> "Τόξο"
            "Βελτιωμένη φαρέτρα" !in progress.inventory -> "Βελτιωμένη φαρέτρα"
            else -> "Ημερήσιο έμβλημα"
        }
        return progress.copy(inventory = progress.inventory + reward, dailyUpgradeClaimed = true)
    }
    fun claimSideQuest(progress: GameProgress, quest: Quest): GameProgress {
        if (quest.id in progress.completedQuestIds || progress.stepBank < quest.requiredSteps) return progress
        return progress.copy(stepBank = progress.stepBank - quest.requiredSteps, completedQuestIds = progress.completedQuestIds + quest.id, inventory = progress.inventory + quest.reward, rupees = progress.rupees + 20)
    }
}
