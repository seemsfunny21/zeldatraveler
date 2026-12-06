package com.seemsfunny.zeldatraveler.data
import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.Instant

class HealthConnectStepsDataSource(private val context: Context) {
    companion object {
        val permissions = setOf(HealthPermission.getReadPermission(StepsRecord::class))
        val historyPermission = HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY
    }

    suspend fun isAvailable(): Boolean =
        HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE

    suspend fun permissionsToRequest(): Set<String> {
        val requested = permissions.toMutableSet()
        if (!isAvailable()) return requested
        val hc = client()
        if (hc.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_HISTORY) ==
            HealthConnectFeatures.FEATURE_STATUS_AVAILABLE) {
            requested.add(historyPermission)
        }
        return requested
    }

    suspend fun hasPermissions(): Boolean {
        if (!isAvailable()) return false
        return client().permissionController.getGrantedPermissions().containsAll(permissions)
    }

    suspend fun hasHistoryPermission(): Boolean =
        client().permissionController.getGrantedPermissions().contains(historyPermission)

    suspend fun readSteps(start: Instant, end: Instant): Long {
        if (!hasPermissions()) return 0L
        val result = client().aggregate(
            AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(start, end))
        )
        return result[StepsRecord.COUNT_TOTAL] ?: 0L
    }

    private fun client() = HealthConnectClient.getOrCreate(context)
}
