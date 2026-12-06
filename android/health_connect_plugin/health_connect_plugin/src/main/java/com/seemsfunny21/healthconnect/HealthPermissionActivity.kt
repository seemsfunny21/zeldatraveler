package com.seemsfunny21.healthconnect

import androidx.activity.ComponentActivity
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

class HealthPermissionActivity : ComponentActivity() {
    private val permissionLauncher = registerForActivityResult(
        PermissionController.createRequestPermissionResultContract()
    ) {
        finish()
    }

    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycleScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(this@HealthPermissionActivity)
                val permission = HealthPermission.getReadPermission(StepsRecord::class)
                val granted = client.permissionController.getGrantedPermissions()
                if (granted.contains(permission)) finish()
                else permissionLauncher.launch(setOf(permission))
            } catch (_: Exception) {
                finish()
            }
        }
    }
}
