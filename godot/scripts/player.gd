extends CharacterBody2D
## Per-peer authoritative player avatar synced via MultiplayerSynchronizer +
## server-validated @rpc attack and Dual-Reality Phase-Shift [F] actions.

const SPEED := 260.0
const JUMP_VELOCITY := -480.0
const GRAVITY := 1200.0
const ATTACK_DAMAGE := 22

@export var max_hp := 100
@export var hp := 100
@export var facing := 1
@export var display_name := "Oathbound"

signal phase_shift_requested()

@onready var name_tag: Label = $NameTag
@onready var body_rect: ColorRect = $BodyRect
@onready var sync: MultiplayerSynchronizer = $MultiplayerSynchronizer


func _enter_tree() -> void:
	# Node name equals owning peer_id set before add_child() / MultiplayerSpawner.
	if name.is_valid_int():
		set_multiplayer_authority(name.to_int())


func _ready() -> void:
	name_tag.text = "%s (#%d)" % [display_name, name.to_int()]
	if is_multiplayer_authority():
		body_rect.color = Color(0.88, 0.65, 0.32, 1.0)
	else:
		body_rect.color = Color(0.54, 0.78, 0.96, 1.0)


func _physics_process(delta: float) -> void:
	if not is_multiplayer_authority():
		return

	if not is_on_floor():
		velocity.y += GRAVITY * delta

	if Input.is_action_just_pressed("jump") and is_on_floor():
		velocity.y = JUMP_VELOCITY

	var dir := Input.get_axis("move_left", "move_right")
	if dir != 0.0:
		facing = 1 if dir > 0.0 else -1
		velocity.x = dir * SPEED
	else:
		velocity.x = move_toward(velocity.x, 0.0, SPEED * 8.0 * delta)

	move_and_slide()

	if Input.is_action_just_pressed("attack"):
		request_attack.rpc_id(1, facing)

	if Input.is_action_just_pressed("phase_shift"):
		request_phase_shift.rpc_id(1)


@rpc("any_peer", "call_local", "reliable")
func request_attack(atk_facing: int) -> void:
	if not multiplayer.is_server():
		return
	var sender_id := multiplayer.get_remote_sender_id()
	if sender_id == 0:
		sender_id = 1
	if sender_id != get_multiplayer_authority():
		return

	# Server-side proximity strike check against other peer avatars in arena.
	var players_root := get_parent()
	if players_root == null:
		return
	for peer_node in players_root.get_children():
		if peer_node == self or not (peer_node is CharacterBody2D):
			continue
		var diff: Vector2 = peer_node.global_position - global_position
		if signf(diff.x) == signf(float(atk_facing)) and diff.length() <= 96.0:
			peer_node.apply_server_damage.rpc(ATTACK_DAMAGE)


@rpc("any_peer", "call_local", "reliable")
func apply_server_damage(amount: int) -> void:
	# Clients must ignore calls not sent by the authoritative server (peer 1).
	if multiplayer.get_remote_sender_id() != 1 and not multiplayer.is_server():
		return
	hp = maxi(0, hp - maxi(0, amount))


@rpc("any_peer", "call_local", "reliable")
func request_phase_shift() -> void:
	if not multiplayer.is_server():
		return
	var sender_id := multiplayer.get_remote_sender_id()
	if sender_id == 0:
		sender_id = 1
	if sender_id != get_multiplayer_authority():
		return
	phase_shift_requested.emit()
