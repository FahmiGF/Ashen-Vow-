extends Node2D
## Multiplayer arena world hosted via ENet + MultiplayerSpawner + synced Dual-Reality Fracture.

const PLAYER_SCENE := preload("res://scenes/player.tscn")

@onready var players_node: Node2D = $Players
@onready var spawner: MultiplayerSpawner = $MultiplayerSpawner
@onready var phase_label: Label = $HUD/PhaseLabel
@onready var phase_a_platform: StaticBody2D = $Arena/PhaseAPlatform
@onready var phase_b_platform: StaticBody2D = $Arena/PhaseBPlatform

var fracture_phase := 0 # 0 = Reality A, 1 = Reality B


func _ready() -> void:
	spawner.spawn_path = players_node.get_path()
	spawner.add_spawnable_scene("res://scenes/player.tscn")
	_apply_fracture_phase(0)

	if multiplayer.is_server():
		multiplayer.peer_connected.connect(_spawn_peer)
		multiplayer.peer_disconnected.connect(_despawn_peer)
		if not NetworkManager.dedicated_server_mode:
			_spawn_peer(1)
		for peer_id in NetworkManager.players:
			if int(peer_id) != 1:
				_spawn_peer(int(peer_id))


func _spawn_peer(peer_id: int) -> void:
	if not multiplayer.is_server():
		return
	if players_node.has_node(str(peer_id)):
		return
	var p := PLAYER_SCENE.instantiate()
	p.name = str(peer_id)
	var info: Dictionary = NetworkManager.players.get(peer_id, {})
	p.display_name = str(info.get("name", "Player_%d" % peer_id))
	var slot := players_node.get_child_count()
	p.global_position = Vector2(260.0 + float(slot) * 120.0, 420.0)
	p.phase_shift_requested.connect(_on_server_phase_shift)
	players_node.add_child(p, true)


func _despawn_peer(peer_id: int) -> void:
	var existing := players_node.get_node_or_null(str(peer_id))
	if is_instance_valid(existing):
		existing.queue_free()


func _on_server_phase_shift() -> void:
	if not multiplayer.is_server():
		return
	fracture_phase = 1 - fracture_phase
	sync_fracture_phase.rpc(fracture_phase)


@rpc("authority", "call_local", "reliable")
func sync_fracture_phase(phase: int) -> void:
	_apply_fracture_phase(phase)


func _apply_fracture_phase(phase: int) -> void:
	fracture_phase = phase
	var active_a := fracture_phase == 0
	phase_a_platform.visible = active_a
	phase_a_platform.set_collision_layer_value(1, active_a)
	phase_b_platform.visible = not active_a
	phase_b_platform.set_collision_layer_value(1, not active_a)
	if is_instance_valid(phase_label):
		phase_label.text = "REALITY PHASE: %s [F] · ROOM %d" % ["A" if active_a else "B", NetworkManager.current_room_id]


func _on_leave_button_pressed() -> void:
	NetworkManager.leave_game()
	get_tree().change_scene_to_file("res://scenes/lobby.tscn")
