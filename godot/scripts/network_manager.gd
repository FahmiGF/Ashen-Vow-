extends Node
## Autoload NetworkManager — Server-authoritative ENet multiplayer host & client
## controller for Ashen Vow (Godot 4.7). Supports listen-server (host plays),
## dedicated headless server (`--headless -- --server`), SceneMultiplayer auth
## handshake, identical @rpc checksums across peers, and clean teardown.

const DEFAULT_PORT := 7000
const MAX_PLAYERS := 4
const PROTOCOL_VERSION := "v0.50.0"
const WORLD_SCENE_PATH := "res://scenes/world.tscn"

signal players_updated(players: Dictionary)
signal status_changed(message: String)
signal match_started()

var players: Dictionary = {} # peer_id -> { "name": String, "class_id": String }
var local_player_info: Dictionary = { "name": "Oathbound", "class_id": "sera" }
var dedicated_server_mode := false
var current_room_id := 874
var _auth_token := "ashen-vow-accord"


func _ready() -> void:
	multiplayer.peer_connected.connect(_on_peer_connected)
	multiplayer.peer_disconnected.connect(_on_peer_disconnected)
	multiplayer.connected_to_server.connect(_on_connected_to_server)
	multiplayer.connection_failed.connect(_on_connection_failed)
	multiplayer.server_disconnected.connect(_on_server_disconnected)

	if _is_headless_server():
		var port := _arg_int("--port", DEFAULT_PORT)
		host_game(port, MAX_PLAYERS, true)


func _is_headless_server() -> bool:
	if OS.has_feature("dedicated_server") or DisplayServer.get_name() == "headless":
		return true
	return "--server" in OS.get_cmdline_user_args() or "--server" in OS.get_cmdline_args()


func _arg_int(flag: String, fallback: int) -> int:
	for arg in OS.get_cmdline_user_args() + OS.get_cmdline_args():
		if arg.begins_with(flag + "="):
			var v := arg.split("=", false, 1)[1].to_int()
			if v > 0 and v < 65536:
				return v
	return fallback


func _configure_auth(is_server: bool) -> void:
	var sm := multiplayer as SceneMultiplayer
	if sm == null:
		return
	sm.auth_timeout = 5.0
	if is_server:
		sm.auth_callback = func(peer_id: int, data: PackedByteArray) -> void:
			var parsed: Variant = JSON.parse_string(data.get_string_from_utf8())
			if parsed is Dictionary and parsed.get("protocol", "") == PROTOCOL_VERSION:
				sm.complete_auth(peer_id)
			else:
				sm.disconnect_peer(peer_id)
	else:
		sm.auth_callback = func(_peer_id: int, _data: PackedByteArray) -> void:
			pass
		if not sm.peer_authenticating.is_connected(_on_client_authenticating):
			sm.peer_authenticating.connect(_on_client_authenticating)


func _on_client_authenticating(peer_id: int) -> void:
	var sm := multiplayer as SceneMultiplayer
	if sm == null:
		return
	var payload := JSON.stringify({
		"protocol": PROTOCOL_VERSION,
		"token": _auth_token,
	}).to_utf8_buffer()
	sm.send_auth(peer_id, payload)
	sm.complete_auth(peer_id)


func host_game(port: int = DEFAULT_PORT, max_players: int = MAX_PLAYERS, headless: bool = false) -> int:
	leave_game()
	dedicated_server_mode = headless
	_configure_auth(true)

	var peer := ENetMultiplayerPeer.new()
	var err := peer.create_server(port, clampi(max_players, 2, 16))
	if err != OK:
		status_changed.emit("Failed to host ENet server on port %d (err %d)" % [port, err])
		return err

	multiplayer.multiplayer_peer = peer
	if not dedicated_server_mode:
		players[1] = local_player_info.duplicate()
	players_updated.emit(players)
	status_changed.emit("Hosting ENet server on port %d (%s)" % [port, "Dedicated" if headless else "Listen Host"])
	return OK


func join_game(ip: String = "127.0.0.1", port: int = DEFAULT_PORT) -> int:
	leave_game()
	dedicated_server_mode = false
	_configure_auth(false)

	var peer := ENetMultiplayerPeer.new()
	var err := peer.create_client(ip, port)
	if err != OK:
		status_changed.emit("Cannot connect to %s:%d (err %d)" % [ip, port, err])
		return err

	multiplayer.multiplayer_peer = peer
	status_changed.emit("Connecting to %s:%d..." % [ip, port])
	return OK


func leave_game() -> void:
	if multiplayer.multiplayer_peer != null and not (multiplayer.multiplayer_peer is OfflineMultiplayerPeer):
		multiplayer.multiplayer_peer.close()
	multiplayer.multiplayer_peer = OfflineMultiplayerPeer.new()
	players.clear()
	players_updated.emit(players)
	status_changed.emit("Disconnected (Offline)")


func request_start_match(room_id: int = 874) -> void:
	if multiplayer.is_server():
		_rpc_load_match.rpc(WORLD_SCENE_PATH, room_id)


@rpc("authority", "call_local", "reliable")
func _rpc_load_match(scene_path: String, room_id: int) -> void:
	current_room_id = room_id
	match_started.emit()
	get_tree().change_scene_to_file(scene_path)


@rpc("any_peer", "call_remote", "reliable")
func _rpc_register_player(info: Dictionary) -> void:
	var sender_id := multiplayer.get_remote_sender_id()
	if sender_id <= 0:
		return
	var safe_name := str(info.get("name", "Player_%d" % sender_id)).substr(0, 24)
	var safe_class := str(info.get("class_id", "sera")).substr(0, 32)
	players[sender_id] = { "name": safe_name, "class_id": safe_class }
	players_updated.emit(players)


func _on_peer_connected(peer_id: int) -> void:
	if not (multiplayer.is_server() and dedicated_server_mode):
		_rpc_register_player.rpc_id(peer_id, local_player_info)
	# Dedicated headless server boots directly into the world when the first client arrives.
	if multiplayer.is_server() and dedicated_server_mode and get_tree().current_scene.scene_file_path != WORLD_SCENE_PATH:
		_rpc_load_match.rpc(WORLD_SCENE_PATH, current_room_id)


func _on_peer_disconnected(peer_id: int) -> void:
	players.erase(peer_id)
	players_updated.emit(players)
	status_changed.emit("Peer %d disconnected" % peer_id)


func _on_connected_to_server() -> void:
	var self_id := multiplayer.get_unique_id()
	players[self_id] = local_player_info.duplicate()
	players_updated.emit(players)
	status_changed.emit("Connected to host as peer #%d" % self_id)


func _on_connection_failed() -> void:
	leave_game()
	status_changed.emit("Connection failed")


func _on_server_disconnected() -> void:
	leave_game()
	status_changed.emit("Host disconnected")
	if get_tree().current_scene.scene_file_path != "res://scenes/lobby.tscn":
		get_tree().change_scene_to_file("res://scenes/lobby.tscn")
