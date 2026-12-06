package com.seemsfunny.zeldatraveler.gameplay

data class RouteNode(val id: String, val regionId: String, val title: String)
data class RouteEdge(
    val id: String, val fromNodeId: String, val toNodeId: String,
    val requiredSteps: Long, val label: String,
    val requiredItem: String? = null, val requiredQuest: String? = null,
    val optional: Boolean = false
)
data class RouteState(val currentNodeId: String = "greenhaven_gate", val selectedEdgeId: String? = null, val edgeProgress: Long = 0)
data class RouteSelectionResult(val state: RouteState, val accepted: Boolean, val reason: String)

object WorldRouteGraph {
    val nodes = listOf(
        RouteNode("greenhaven_gate", "greenhaven", "Πύλη του χωριού"),
        RouteNode("whisperwood_fork", "whisperwood", "Διασταύρωση του δάσους"),
        RouteNode("mirrorlake_shore", "mirrorlake", "Όχθη της λίμνης"),
        RouteNode("traveler_camp", "whisperwood", "Καταυλισμός ταξιδιωτών"),
        RouteNode("sunspire_approach", "sunspire", "Προσέγγιση του πύργου"),
        RouteNode("sunspire_entry", "sunspire", "Είσοδος του dungeon")
    )
    val edges = listOf(
        RouteEdge("village_to_fork", "greenhaven_gate", "whisperwood_fork", 3_000, "Μονοπάτι του δάσους"),
        RouteEdge("fork_to_lake", "whisperwood_fork", "mirrorlake_shore", 2_500, "Παράκαμψη στη λίμνη", optional = true),
        RouteEdge("lake_to_approach", "mirrorlake_shore", "sunspire_approach", 2_500, "Παραλίμνια διαδρομή"),
        RouteEdge("fork_to_camp", "whisperwood_fork", "traveler_camp", 1_500, "Καταυλισμός ταξιδιωτών", optional = true),
        RouteEdge("camp_to_approach", "traveler_camp", "sunspire_approach", 2_500, "Παλιό μονοπάτι"),
        RouteEdge("fork_to_approach", "whisperwood_fork", "sunspire_approach", 5_000, "Κεντρικό μονοπάτι"),
        RouteEdge("approach_to_dungeon", "sunspire_approach", "sunspire_entry", 0, "Είσοδος στο πρώτο dungeon")
    )
    fun availableEdges(state: RouteState, inventory: Set<String>, completedQuests: Set<String>): List<RouteEdge> =
        edges.filter { edge ->
            edge.fromNodeId == state.currentNodeId &&
                (edge.requiredItem == null || edge.requiredItem in inventory) &&
                (edge.requiredQuest == null || edge.requiredQuest in completedQuests)
        }
    fun select(state: RouteState, edgeId: String, inventory: Set<String>, completedQuests: Set<String>): RouteSelectionResult {
        val edge = availableEdges(state, inventory, completedQuests).firstOrNull { it.id == edgeId }
            ?: return RouteSelectionResult(state, false, "Η διαδρομή δεν είναι διαθέσιμη ή λείπει απαιτούμενο αντικείμενο.")
        return RouteSelectionResult(state.copy(selectedEdgeId = edge.id, edgeProgress = 0), true, "Επιλέχθηκε: ${edge.label}")
    }
    fun applySteps(state: RouteState, steps: Long): RouteState {
        val edge = edges.firstOrNull { it.id == state.selectedEdgeId } ?: return state
        val updated = state.edgeProgress + steps.coerceAtLeast(0)
        return if (updated >= edge.requiredSteps) state.copy(currentNodeId = edge.toNodeId, selectedEdgeId = null, edgeProgress = 0)
        else state.copy(edgeProgress = updated)
    }
}
