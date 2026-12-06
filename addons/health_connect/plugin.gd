@tool
extends EditorPlugin

const HealthConnectExportPlugin = preload("res://addons/health_connect/export_plugin.gd")

var export_plugin: EditorExportPlugin


func _enter_tree() -> void:
	export_plugin = HealthConnectExportPlugin.new()
	add_export_plugin(export_plugin)


func _exit_tree() -> void:
	if export_plugin != null:
		remove_export_plugin(export_plugin)
		export_plugin = null
