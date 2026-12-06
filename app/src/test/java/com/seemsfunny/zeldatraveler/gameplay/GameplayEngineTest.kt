package com.seemsfunny.zeldatraveler.gameplay

import org.junit.Assert.*
import org.junit.Test

class GameplayEngineTest {
    @Test fun playerCanChooseOptionalBranchAtFork() {
        val state = RouteState(currentNodeId = "whisperwood_fork")
        val result = WorldRouteGraph.select(state, "fork_to_lake", emptySet(), emptySet())
        assertTrue(result.accepted)
        assertEquals("fork_to_lake", result.state.selectedEdgeId)
    }

    @Test fun routeProgressMovesPlayerOnlyAfterThreshold() {
        val selected = WorldRouteGraph.select(RouteState(), "village_to_fork", emptySet(), emptySet()).state
        val halfway = WorldRouteGraph.applySteps(selected, 2999)
        assertEquals("greenhaven_gate", halfway.currentNodeId)
        val arrived = WorldRouteGraph.applySteps(halfway, 1)
        assertEquals("whisperwood_fork", arrived.currentNodeId)
    }

    @Test fun lockedDungeonRoomRejectsMissingKey() {
        val state = DungeonState(currentRoomId = "east_hall")
        val result = DawnspireDungeon.enter(state, "sealed_gallery", emptySet())
        assertFalse(result.accepted)
    }

    @Test fun guardTacticPreventsCounterDamage() {
        val state = CombatState("sentinel", enemyHealth = 100, heroHealth = 10)
        val turn = CombatEngine.resolve(state, 100, 1, CombatTactic.GUARD)
        assertEquals(99, turn.state.enemyHealth)
        assertEquals(10, turn.state.heroHealth)
    }
}
