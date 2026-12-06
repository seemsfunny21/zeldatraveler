package com.seemsfunny21.healthconnect

import android.content.Intent
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.godotengine.godot.Godot
import org.godotengine.godot.plugin.GodotPlugin
import org.godotengine.godot.plugin.SignalInfo
import org.godotengine.godot.plugin.UsedByGodot
import java.time.LocalDate
import java.time.ZoneId

class HealthConnectPlugin(godot: Godot) : GodotPlugin(godot) {
    private val healthConnectProvider = "com.google.android.apps.healthdata"
    private val worker = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun getPluginName(): String = "HealthConnect"

    override fun getPluginSignals(): Set<SignalInfo> = setOf(
        SignalInfo("steps_sync_finished", String::class.java, Long::class.javaObjectType, String::class.java)
    )

    @UsedByGodot
    fun requestStepsPermission() {
        val host = getActivity() ?: return
        host.runOnUiThread {
            host.startActivity(Intent(host, HealthPermissionActivity::class.java))
        }
    }

    @UsedByGodot
    fun syncTodaySteps() {
        worker.launch {
            val today = LocalDate.now(ZoneId.systemDefault())
            val dayKey = today.toString()
            try {
                val host = getActivity() ?: return@launch
                if (HealthConnectClient.getSdkStatus(host, healthConnectProvider) != HealthConnectClient.SDK_AVAILABLE) {
                    emitResult(dayKey, 0L, "unavailable")
                    return@launch
                }
                val client = HealthConnectClient.getOrCreate(host)
                val granted = client.permissionController.getGrantedPermissions()
                val readSteps = HealthPermission.getReadPermission(StepsRecord::class)
                if (!granted.contains(readSteps)) {
                    emitResult(dayKey, 0L, "permission_required")
                    return@launch
                }
                val zone = ZoneId.systemDefault()
                val start = today.atStartOfDay(zone).toInstant()
                val end = today.plusDays(1).atStartOfDay(zone).toInstant()
                val response = client.aggregate(
                    AggregateRequest(
                        metrics = setOf(StepsRecord.COUNT_TOTAL),
                        timeRangeFilter = TimeRangeFilter.between(start, end)
                    )
                )
                emitResult(dayKey, response[StepsRecord.COUNT_TOTAL] ?: 0L, "ok")
            } catch (_: Exception) {
                emitResult(dayKey, 0L, "error")
            }
        }
    }

    private fun emitResult(dayKey: String, steps: Long, status: String) {
        val host = getActivity() ?: return
        host.runOnUiThread {
            emitSignal("steps_sync_finished", dayKey, steps, status)
        }
    }
}
