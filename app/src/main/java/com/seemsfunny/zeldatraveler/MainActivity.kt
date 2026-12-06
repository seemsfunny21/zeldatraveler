package com.seemsfunny.zeldatraveler

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Backpack
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.AutoStories
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.health.connect.client.PermissionController
import com.seemsfunny.zeldatraveler.data.HealthConnectStepsDataSource
import com.seemsfunny.zeldatraveler.data.LocalGameStore
import com.seemsfunny.zeldatraveler.domain.*
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

private val Night = Color(0xFF0A1423)
private val Panel = Color(0xFF14263A)
private val PanelLight = Color(0xFF1D3850)
private val Gold = Color(0xFFE9C879)
private val Mint = Color(0xFF70D6A0)
private val TextMain = Color(0xFFF2F5F7)
private val TextMuted = Color(0xFFA9B9C8)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val store = LocalGameStore(this)
        val steps = HealthConnectStepsDataSource(this)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(
                primary = Mint, secondary = Gold, background = Night, surface = Panel,
                onBackground = TextMain, onSurface = TextMain
            )) {
                TravelerApp(store, steps)
            }
        }
    }
}

@Composable
private fun TravelerApp(store: LocalGameStore, steps: HealthConnectStepsDataSource) {
    var progress by remember { mutableStateOf(store.load()) }
    var tab by remember { mutableStateOf("home") }
    var status by remember { mutableStateOf("Σύνδεσε το Health Connect για πραγματικά βήματα.") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val permissionLauncher = rememberLauncherForActivityResult(
        PermissionController.createRequestPermissionResultContract()
    ) { granted ->
        status = when {
            !granted.containsAll(HealthConnectStepsDataSource.permissions) -> "Δεν δόθηκε άδεια ανάγνωσης βημάτων."
            HealthConnectStepsDataSource.historyPermission in granted -> "Το Health Connect συνδέθηκε με πρόσβαση στο ιστορικό."
            else -> "Συνδέθηκε. Χωρίς ιστορική άδεια, η ανάγνωση παλαιότερων βημάτων μπορεί να περιοριστεί στις τελευταίες 30 ημέρες."
        }
    }

    fun update(next: GameProgress) {
        progress = next
        store.save(next)
    }

    suspend fun refreshSteps() {
        busy = true
        try {
            if (!steps.isAvailable()) {
                status = "Το Health Connect δεν είναι διαθέσιμο σε αυτή τη συσκευή."
            } else if (!steps.hasPermissions()) {
                status = "Χρειάζεται άδεια ανάγνωσης βημάτων."
            } else {
                val now = Instant.now()
                val todayStart = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant()
                val total = steps.readSteps(Instant.ofEpochMilli(progress.gameStartedAt), now)
                val daily = steps.readSteps(todayStart, now)
                var next = StepProgressEngine.applyHealthConnectTotal(progress, total, daily)
                next = StepProgressEngine.applyBankToObjective(next)
                update(next)
                status = "Συγχρονίστηκαν τα βήματά σου."
            }
        } catch (e: Exception) {
            status = "Αποτυχία συγχρονισμού: ${e.message ?: "άγνωστο σφάλμα"}"
        } finally {
            busy = false
        }
    }

    Scaffold(
        containerColor = Night,
        bottomBar = {
            NavigationBar(containerColor = Panel) {
                val items = listOf(
                    Triple("home", "Περιπέτεια", Icons.Default.Explore),
                    Triple("map", "Χάρτης", Icons.Default.Map),
                    Triple("quests", "Αποστολές", Icons.Default.AutoStories),
                    Triple("bag", "Τσάντα", Icons.Default.Backpack)
                )
                items.forEach { (id, label, icon) ->
                    NavigationBarItem(
                        selected = tab == id,
                        onClick = { tab = id },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label) }
                    )
                }
            }
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding).padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            contentPadding = PaddingValues(top = 18.dp, bottom = 24.dp)
        ) {
            item {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column {
                        Text("ZELDA TRAVELER", color = Gold, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Black)
                        Text("Η περιπέτεια αρχίζει με κάθε βήμα", color = TextMuted, style = MaterialTheme.typography.bodySmall)
                    }
                    Icon(Icons.Default.Favorite, contentDescription = "Ζωές", tint = Color(0xFFFF7185))
                }
            }
            item {
                when (tab) {
                    "map" -> WorldMap(progress)
                    "quests" -> QuestScreen(progress, ::update)
                    "bag" -> InventoryScreen(progress)
                    else -> HomeScreen(
                        progress, status, busy,
                        onRefresh = { scope.launch { refreshSteps() } },
                        onConnect = { scope.launch { permissionLauncher.launch(steps.permissionsToRequest()) } },
                        onClaimDaily = { update(StepProgressEngine.claimDailyUpgrade(progress)) },
                        onContinue = { update(StepProgressEngine.claimNextObjective(progress)) }
                    )
                }
            }
        }
    }
}

@Composable
private fun HomeScreen(
    p: GameProgress, status: String, busy: Boolean,
    onRefresh: () -> Unit, onConnect: () -> Unit, onClaimDaily: () -> Unit, onContinue: () -> Unit
) {
    val objective = GameContent.mainObjectives.getOrNull(p.activeObjectiveIndex)
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        WorldMap(p, compact = true)
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            StatCard("Καρδιές", "♥ ${p.hearts}", Modifier.weight(1f))
            StatCard("Ρουπίες", p.rupees.toString(), Modifier.weight(1f))
            StatCard("Σήμερα", p.dailySteps.toString(), Modifier.weight(1f))
        }
        Card(colors = CardDefaults.cardColors(containerColor = Panel)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("ΕΠΟΜΕΝΟΣ ΣΤΟΧΟΣ", color = Gold, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                if (objective != null) {
                    Text(objective.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(objective.description, color = TextMuted, style = MaterialTheme.typography.bodySmall)
                    LinearProgressIndicator(
                        progress = { (p.objectiveProgress.toFloat() / objective.requiredSteps).coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth(), color = Mint, trackColor = PanelLight
                    )
                    Text("${p.objectiveProgress} / ${objective.requiredSteps} βήματα", color = TextMuted)
                    if (p.objectiveProgress >= objective.requiredSteps) {
                        Button(onClick = onContinue, modifier = Modifier.fillMaxWidth()) { Text("Συνέχεια στην αποστολή") }
                    }
                } else Text("Η πρώτη μεγάλη αποστολή ολοκληρώθηκε!", color = Mint)
            }
        }
        Card(colors = CardDefaults.cardColors(containerColor = Panel)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("ΣΥΓΧΡΟΝΙΣΜΟΣ ΒΗΜΑΤΩΝ", color = Gold, fontWeight = FontWeight.Bold)
                Text(status, color = TextMuted, style = MaterialTheme.typography.bodySmall)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = onConnect, modifier = Modifier.weight(1f)) { Text("Σύνδεση") }
                    Button(onClick = onRefresh, enabled = !busy, modifier = Modifier.weight(1f)) {
                        if (busy) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
                        else Icon(Icons.Default.Refresh, contentDescription = null)
                        Spacer(Modifier.width(6.dp)); Text("Ανανέωση")
                    }
                }
            }
        }
        DailyUpgradeCard(p, onClaimDaily)
    }
}

@Composable
private fun DailyUpgradeCard(p: GameProgress, onClaim: () -> Unit) {
    val requirement = 5_000L
    val fraction = (p.dailySteps.toFloat() / requirement).coerceIn(0f, 1f)
    Card(colors = CardDefaults.cardColors(containerColor = Panel)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("ΗΜΕΡΗΣΙΑ ΑΝΑΒΑΘΜΙΣΗ", color = Gold, fontWeight = FontWeight.Bold)
                Text(if (p.dailyUpgradeClaimed) "Ολοκληρώθηκε" else "5.000 βήματα", color = Mint, style = MaterialTheme.typography.labelSmall)
            }
            LinearProgressIndicator(progress = { fraction }, modifier = Modifier.fillMaxWidth(), color = Mint, trackColor = PanelLight)
            Text(if (p.dailyUpgradeClaimed) "Η σημερινή ανταμοιβή αποκτήθηκε." else "Πρόοδος: ${p.dailySteps} / $requirement", color = TextMuted)
            if (p.dailySteps >= requirement && !p.dailyUpgradeClaimed) {
                Button(onClick = onClaim, modifier = Modifier.fillMaxWidth()) { Text("Απόκτησε ημερήσια αναβάθμιση") }
            }
        }
    }
}

@Composable
private fun WorldMap(p: GameProgress, compact: Boolean = false) {
    Card(colors = CardDefaults.cardColors(containerColor = Panel)) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("ΧΑΡΤΗΣ ΤΟΥ ΚΟΣΜΟΥ", color = Gold, fontWeight = FontWeight.Bold)
                Text("${p.discoveredRegionIds.size}/${GameContent.regions.size} περιοχές", color = TextMuted, style = MaterialTheme.typography.labelSmall)
            }
            Canvas(Modifier.fillMaxWidth().height(if (compact) 170.dp else 330.dp).background(Color(0xFF183B3C), RoundedCornerShape(12.dp))) {
                val w = size.width; val h = size.height
                drawCircle(Color(0xFF315B48), radius = size.minDimension * .34f, center = Offset(w * .25f, h * .38f))
                drawCircle(Color(0xFF3C684F), radius = size.minDimension * .28f, center = Offset(w * .70f, h * .55f))
                drawCircle(Color(0xFF5A634A), radius = size.minDimension * .18f, center = Offset(w * .78f, h * .20f))
                val river = Path().apply {
                    moveTo(w * .08f, h * .82f); cubicTo(w * .35f, h * .52f, w * .55f, h * .92f, w * .93f, h * .42f)
                }
                drawPath(river, Color(0xFF5799B6), style = Stroke(width = 10f))
                val route = Path().apply {
                    moveTo(w * .16f, h * .72f); lineTo(w * .34f, h * .56f); lineTo(w * .53f, h * .69f); lineTo(w * .72f, h * .43f)
                }
                drawPath(route, Gold.copy(alpha = .8f), style = Stroke(width = 4f))
                GameContent.regions.forEach { region ->
                    val center = Offset(w * region.x, h * region.y)
                    val found = region.id in p.discoveredRegionIds
                    drawCircle(if (found) { if (region.isDungeon) Gold else Mint } else Color(0xFF101A26).copy(alpha = .94f), if (found) 11f else 18f, center)
                    if (found) drawCircle(Color(0xFF102131), 4f, center)
                }
                val start = GameContent.regions.first()
                drawCircle(Color.White, 7f, Offset(w * start.x, h * start.y))
                drawCircle(Mint, 4f, Offset(w * start.x, h * start.y))
            }
            if (!compact) {
                Text("Οι περιοχές μέσα στην ομίχλη αποκαλύπτονται καθώς προχωράς.", color = TextMuted, style = MaterialTheme.typography.bodySmall)
                GameContent.regions.forEach { region ->
                    val found = region.id in p.discoveredRegionIds
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(if (found) "●" else "◌", color = if (found) Mint else TextMuted)
                        Spacer(Modifier.width(8.dp))
                        Text(if (found) region.name else "Άγνωστη περιοχή", color = if (found) TextMain else TextMuted)
                        Spacer(Modifier.weight(1f))
                        if (region.isDungeon) Text("DUNGEON", color = Gold, style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
        }
    }
}

@Composable
private fun QuestScreen(p: GameProgress, update: (GameProgress) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("ΠΑΡΑΠΛΕΥΡΕΣ ΑΠΟΣΤΟΛΕΣ", color = Gold, fontWeight = FontWeight.Bold)
        GameContent.sideQuests.forEach { quest ->
            val done = quest.id in p.completedQuestIds
            Card(
                modifier = Modifier.fillMaxWidth().clickable { if (!done) update(p.copy(selectedSideQuestId = quest.id)) },
                colors = CardDefaults.cardColors(containerColor = if (p.selectedSideQuestId == quest.id) PanelLight else Panel)
            ) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(quest.title, fontWeight = FontWeight.Bold)
                        Text(if (done) "✓" else "${quest.requiredSteps} βήματα", color = Mint)
                    }
                    Text(quest.description, color = TextMuted, style = MaterialTheme.typography.bodySmall)
                    Text("Ανταμοιβή: ${quest.reward}", color = Gold, style = MaterialTheme.typography.labelSmall)
                    if (p.selectedSideQuestId == quest.id) Text("Επιλεγμένη παράκαμψη.", color = Mint, style = MaterialTheme.typography.labelSmall)
                }
            }
        }
    }
}

@Composable
private fun InventoryScreen(p: GameProgress) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("ΤΣΑΝΤΑ ΚΑΙ ΕΞΟΠΛΙΣΜΟΣ", color = Gold, fontWeight = FontWeight.Bold)
        p.inventory.forEach { item ->
            Card(colors = CardDefaults.cardColors(containerColor = Panel)) {
                Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Backpack, contentDescription = null, tint = Mint)
                    Spacer(Modifier.width(12.dp))
                    Text(item, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        if (p.inventory.isEmpty()) Text("Δεν έχεις αποκτήσει αντικείμενα ακόμη.", color = TextMuted)
    }
}

@Composable
private fun StatCard(title: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = Panel)) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, color = TextMuted, style = MaterialTheme.typography.labelSmall)
            Text(value, color = TextMain, fontWeight = FontWeight.Bold)
        }
    }
}
