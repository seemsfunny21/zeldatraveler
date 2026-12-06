package com.seemsfunny.zeldatraveler.domain

enum class ObjectiveKind { TRAVEL, ITEM, KEY, BOSS }
data class StepObjective(val id: String, val title: String, val description: String, val kind: ObjectiveKind, val requiredSteps: Long, val reward: String)
data class Region(val id: String, val name: String, val description: String, val x: Float, val y: Float, val isDungeon: Boolean = false)
data class Quest(val id: String, val title: String, val description: String, val reward: String, val requiredSteps: Long, val optional: Boolean = true)

data class GameProgress(
    val gameStartedAt: Long,
    val totalStepsObserved: Long = 0,
    val stepBank: Long = 0,
    val activeObjectiveIndex: Int = 0,
    val objectiveProgress: Long = 0,
    val completedObjectiveIds: Set<String> = emptySet(),
    val discoveredRegionIds: Set<String> = setOf("greenhaven"),
    val completedQuestIds: Set<String> = emptySet(),
    val inventory: Set<String> = setOf("Ξύλινο σπαθί"),
    val hearts: Int = 3,
    val rupees: Int = 0,
    val dailySteps: Long = 0,
    val dailyDate: String = "",
    val dailyUpgradeClaimed: Boolean = false,
    val selectedSideQuestId: String? = null
)

object GameContent {
    val regions = listOf(
        Region("greenhaven", "Πράσινο Καταφύγιο", "Το ήσυχο χωριό στην αρχή της περιπέτειας.", .16f, .72f),
        Region("whisperwood", "Δάσος των Ψιθύρων", "Ένα παλιό δάσος γεμάτο κρυφά μονοπάτια.", .34f, .56f),
        Region("mirrorlake", "Λίμνη των Καθρεφτών", "Το νερό κρύβει ένα ξεχασμένο πέρασμα.", .53f, .69f),
        Region("sunspire", "Πύργος της Αυγής", "Το πρώτο μεγάλο καταφύγιο της περιπέτειας.", .72f, .43f, true),
        Region("ashenridge", "Στάχτινη Ράχη", "Μια ορεινή περιοχή που δεν έχει ακόμη χαρτογραφηθεί.", .84f, .19f),
        Region("nightvale", "Κοιλάδα της Νύχτας", "Μια δεύτερη, αλλόκοτη όψη του κόσμου.", .49f, .22f)
    )
    val mainObjectives = listOf(
        StepObjective("reach_sunspire", "Φτάσε στον Πύργο της Αυγής", "Ακολούθησε το μονοπάτι μέσα από το δάσος.", ObjectiveKind.TRAVEL, 8_000, "Πρόσβαση στο πρώτο dungeon"),
        StepObjective("find_sunblade", "Ανακάλυψε το όπλο", "Εξερεύνησε τα πρώτα δωμάτια και βρες το κρυμμένο όπλο.", ObjectiveKind.ITEM, 3_000, "Λεπίδα της Αυγής"),
        StepObjective("find_sigil_key", "Βρες το έμβλημα-κλειδί", "Άνοιξε το σφραγισμένο πέρασμα προς την αίθουσα του φύλακα.", ObjectiveKind.KEY, 3_000, "Κλειδί του Φύλακα"),
        StepObjective("defeat_warden", "Αναμέτρηση με τον Φύλακα", "Χρησιμοποίησε τον εξοπλισμό σου και ολοκλήρωσε τη μάχη.", ObjectiveKind.BOSS, 5_000, "Έμβλημα της Πρώτης Νίκης")
    )
    val sideQuests = listOf(
        Quest("glass_flask", "Το χαμένο φλασκί", "Ένας ταξιδιώτης ζητά βοήθεια κοντά στη λίμνη.", "Γυάλινο φλασκί", 2_500),
        Quest("net_maker", "Το δίχτυ του τεχνίτη", "Βρες τα υλικά που χρειάζεται ο τεχνίτης του χωριού.", "Δίχτυ συλλογής", 3_000),
        Quest("swift_greaves", "Τα ίχνη του αγγελιοφόρου", "Ακολούθησε τα ίχνη μέσα στο δάσος.", "Περικνημίδες ταχύτητας", 4_000),
        Quest("stone_gloves", "Η σφραγισμένη πέτρα", "Βοήθησε να ανοίξει το παλιό λατομείο.", "Γάντια πέτρας", 5_000)
    )
}
