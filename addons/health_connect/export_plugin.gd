@tool
extends EditorExportPlugin


func _supports_platform(platform: EditorExportPlatform) -> bool:
	return platform is EditorExportPlatformAndroid


func _get_name() -> String:
	return "HealthConnect"


func _get_android_libraries(_platform: EditorExportPlatform, _debug: bool) -> PackedStringArray:
	return PackedStringArray(["res://addons/health_connect/bin/health-connect-plugin-release.aar"])


func _get_android_dependencies(_platform: EditorExportPlatform, _debug: bool) -> PackedStringArray:
	return PackedStringArray([
		"androidx.health.connect:connect-client:1.0.0-alpha11",
		"org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0",
		"androidx.lifecycle:lifecycle-runtime-ktx:2.8.7",
		"androidx.activity:activity-ktx:1.9.3"
	])
