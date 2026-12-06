extends Node

signal sync_finished(day_key: String, total_steps: int, status: String)

var native_plugin: Object


func _ready() -> void:
	if OS.get_name() == "Android" and Engine.has_singleton("HealthConnect"):
		native_plugin = Engine.get_singleton("HealthConnect")
		if native_plugin.has_signal("steps_sync_finished"):
			native_plugin.connect("steps_sync_finished", _on_native_sync_finished)


func is_available() -> bool:
	return OS.get_name() == "Android" and native_plugin != null


func sync_today() -> void:
	if not is_available():
		sync_finished.emit("", 0, "unavailable")
		return
	native_plugin.syncTodaySteps()


func request_permissions() -> void:
	if is_available():
		native_plugin.requestStepsPermission()


func _on_native_sync_finished(day_key: String, total_steps: int, status: String) -> void:
	sync_finished.emit(day_key, total_steps, status)
