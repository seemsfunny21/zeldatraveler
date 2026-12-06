package com.seemsfunny.zeldatraveler.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class StepProgressEngineTest {
    @Test fun storyStepsAreAppliedOnlyOnce() {
        val start = GameProgress(gameStartedAt = 1L)
        val first = StepProgressEngine.applyHealthConnectTotal(start, 1200, 400, LocalDate.parse("2026-12-06"))
        val second = StepProgressEngine.applyHealthConnectTotal(first, 1200, 400, LocalDate.parse("2026-12-06"))
        assertEquals(1200L, first.stepBank)
        assertEquals(1200L, second.stepBank)
    }

    @Test fun dailyCounterResetsWithoutResettingStoryTotal() {
        val first = GameProgress(gameStartedAt = 1L, totalStepsObserved = 8000, dailySteps = 5000, dailyDate = "2026-12-06", dailyUpgradeClaimed = true)
        val next = StepProgressEngine.applyHealthConnectTotal(first, 8000, 350, LocalDate.parse("2026-12-07"))
        assertEquals(8000L, next.totalStepsObserved)
        assertEquals(350L, next.dailySteps)
        assertTrue(!next.dailyUpgradeClaimed)
    }

    @Test fun objectiveConsumesOnlyItsRequiredSteps() {
        val p = GameProgress(gameStartedAt = 1L, stepBank = 9000)
        val applied = StepProgressEngine.applyBankToObjective(p)
        assertEquals(8000L, applied.objectiveProgress)
        assertEquals(1000L, applied.stepBank)
    }
}
