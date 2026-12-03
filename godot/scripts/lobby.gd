extends Control
## Lobby UI for hosting/joining Ashen Vow multiplayer rooms via ENetMultiplayerPeer.

@onready var name_input: LineEdit = %NameInput
@onready var ip_input: LineEdit = %IpInput
@onready var port_input: SpinBox = %PortInput
@onready var status_label: Label = %StatusLabel
@onready var roster_label: Label = %RosterLabel
@onready var start_button: Button = %StartButton


func _ready() -> void:
	NetworkManager.players_updated.connect(_refresh_roster)
	NetworkManager.status_changed.connect(_on_status_changed)
	_refresh_roster(NetworkManager.players)
	_on_status_changed("Ready — Host on port 7000 or Join a host IP.")


func _sync_local_profile() -> void:
	var n := name_input.text.strip_edges()
	NetworkManager.local_player_info["name"] = n if not n.is_empty() else "Oathbound"


func _on_host_pressed() -> void:
	_sync_local_profile()
	NetworkManager.host_game(int(port_input.value), NetworkManager.MAX_PLAYERS, false)
	_refresh_roster(NetworkManager.players)


func _on_join_pressed() -> void:
	_sync_local_profile()
	var ip := ip_input.text.strip_edges()
	if ip.is_empty():
		ip = "127.0.0.1"
	NetworkManager.join_game(ip, int(port_input.value))


func _on_leave_pressed() -> void:
	NetworkManager.leave_game()


func _on_start_pressed() -> void:
	if multiplayer.is_server():
		NetworkManager.request_start_match(874)


func _on_status_changed(msg: String) -> void:
	status_label.text = msg
	start_button.disabled = not multiplayer.is_server()


func _refresh_roster(players: Dictionary) -> void:
	if players.is_empty():
		roster_label.text = "No connected players."
	else:
		var lines: Array[String] = []
		for peer_id in players:
			var info: Dictionary = players[peer_id]
			var role := "HOST" if int(peer_id) == 1 else "GUEST"
			lines.append("[%s #%d] %s (%s)" % [role, int(peer_id), info.get("name", "?"), info.get("class_id", "sera")])
		roster_label.text = "\n".join(lines)
	start_button.disabled = not multiplayer.is_server()
