package com.seemsfunny.zeldatraveler.gameplay

data class DungeonRoom(
    val id: String, val title: String, val description: String, val exits: List<String>,
    val requiredKey: String? = null, val requiredItem: String? = null, val enemyId: String? = null
)
data class DungeonState(
    val currentRoomId: String = "entry", val visitedRoomIds: Set<String> = setOf("entry"),
    val collectedKeys: Set<String> = emptySet(), val defeatedEnemyIds: Set<String> = emptySet(),
    val bossDefeated: Boolean = false
)
data class RoomTransition(val state: DungeonState, val accepted: Boolean, val message: String)

object DawnspireDungeon {
    val rooms = listOf(
        DungeonRoom("entry", "Προθάλαμος", "Η σκόνη μαρτυρά πως κανείς δεν έχει περάσει εδώ και χρόνια.", listOf("east_hall", "lower_store")),
        DungeonRoom("east_hall", "Ανατολική αίθουσα", "Ένας φύλακας προστατεύει το πέρασμα.", listOf("entry", "sealed_gallery"), enemyId = "hall_sentinel"),
        DungeonRoom("lower_store", "Αποθήκη", "Ένα παλιό σεντούκι κρύβει το κλειδί.", listOf("entry")),
        DungeonRoom("sealed_gallery", "Σφραγισμένη στοά", "Η πύλη ανοίγει μόνο με το έμβλημα-κλειδί.", listOf("east_hall", "warden_chamber"), requiredKey = "Κλειδί του Φύλακα"),
        DungeonRoom("warden_chamber", "Αίθουσα του Φύλακα", "Ο αρχαίος φύλακας ξυπνά.", listOf("sealed_gallery"), enemyId = "dawn_warden")
    )
    fun enter(state: DungeonState, destinationId: String, inventory: Set<String>): RoomTransition {
        val destination = rooms.firstOrNull { it.id == destinationId }
            ?: return RoomTransition(state, false, "Άγνωστο δωμάτιο.")
        val current = rooms.firstOrNull { it.id == state.currentRoomId }
            ?: return RoomTransition(state, false, "Μη έγκυρη τρέχουσα θέση.")
        if (destinationId !in current.exits) return RoomTransition(state, false, "Δεν υπάρχει πέρασμα προς αυτή την αίθουσα.")
        if (destination.requiredKey != null && destination.requiredKey !in state.collectedKeys && destination.requiredKey !in inventory)
            return RoomTransition(state, false, "Χρειάζεται το ${destination.requiredKey}.")
        if (destination.enemyId != null && destination.enemyId in state.defeatedEnemyIds)
            return RoomTransition(state.copy(currentRoomId = destinationId, visitedRoomIds = state.visitedRoomIds + destinationId), true, "Η αίθουσα είναι πλέον ασφαλής.")
        return RoomTransition(state.copy(currentRoomId = destinationId, visitedRoomIds = state.visitedRoomIds + destinationId), true, "Μπήκες: ${destination.title}")
    }
}

enum class CombatTactic { STRIKE, GUARD, FOCUS }
data class CombatState(val enemyId: String, val enemyHealth: Int, val heroHealth: Int, val turn: Int = 1, val won: Boolean = false)
data class CombatTurn(val state: CombatState, val message: String)

object CombatEngine {
    fun resolve(state: CombatState, walkingSteps: Long, weaponPower: Int, tactic: CombatTactic): CombatTurn {
        if (state.won || state.enemyHealth <= 0) return CombatTurn(state.copy(won = true), "Η μάχη έχει ήδη κερδηθεί.")
        if (walkingSteps < 100) return CombatTurn(state, "Χρειάζονται τουλάχιστον 100 νέα βήματα για ενέργεια μάχης.")
        val stepPower = (walkingSteps / 100).toInt().coerceAtMost(50)
        val multiplier = when (tactic) { CombatTactic.STRIKE -> 2; CombatTactic.GUARD -> 1; CombatTactic.FOCUS -> 3 }
        val damage = (stepPower * weaponPower * multiplier).coerceAtLeast(1)
        val remaining = (state.enemyHealth - damage).coerceAtLeast(0)
        val won = remaining == 0
        val counterDamage = if (won) 0 else when (tactic) { CombatTactic.STRIKE -> 2; CombatTactic.GUARD -> 0; CombatTactic.FOCUS -> 3 }
        val next = state.copy(enemyHealth = remaining, heroHealth = (state.heroHealth - counterDamage).coerceAtLeast(0), turn = state.turn + 1, won = won)
        return CombatTurn(next, if (won) "Νίκη! Ο αντίπαλος ηττήθηκε." else "Προκάλεσες $damage ζημιά. Ο αντίπαλος αντεπιτίθεται.")
    }
}
