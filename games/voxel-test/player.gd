extends CharacterBody3D
# Oyuncu: dokunmatik (sol yari = yuru, sag yari = bak) + klavye/fare (test icin).

var world
var cam: Camera3D
var yaw := 0.0
var pitch := 0.0
var move_id := -1
var move_origin := Vector2.ZERO
var move_vec := Vector2.ZERO
var look_id := -1
var jump_requested := false
var sel_idx := 3
var info: Label
var buttons: Array[Button] = []

const BLOCKS := [1, 2, 3, 4, 5, 6]
const BLOCK_NAMES := ["Cimen", "Toprak", "Tas", "Tahta", "Kum", "Tugla"]
const SPEED := 5.0
const JUMP := 6.5
const GRAV := 18.0

func _ready() -> void:
	var shape := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.35
	cap.height = 1.7
	shape.shape = cap
	shape.position.y = 0.85
	add_child(shape)
	cam = Camera3D.new()
	cam.position.y = 1.55
	cam.fov = 75.0
	add_child(cam)
	_build_hud()

func _make_button(text: String, right: float, bottom: float, w: float, h: float, cb: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.anchor_left = 1.0
	b.anchor_right = 1.0
	b.anchor_top = 1.0
	b.anchor_bottom = 1.0
	b.offset_right = -right
	b.offset_left = -right - w
	b.offset_bottom = -bottom
	b.offset_top = -bottom - h
	b.modulate = Color(1, 1, 1, 0.8)
	b.button_down.connect(cb)
	buttons.append(b)
	return b

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var cross := Label.new()
	cross.text = "+"
	cross.add_theme_font_size_override("font_size", 36)
	cross.set_anchors_preset(Control.PRESET_CENTER)
	cross.grow_horizontal = Control.GROW_DIRECTION_BOTH
	cross.grow_vertical = Control.GROW_DIRECTION_BOTH
	layer.add_child(cross)
	info = Label.new()
	info.position = Vector2(16, 12)
	info.add_theme_font_size_override("font_size", 22)
	layer.add_child(info)
	layer.add_child(_make_button("Zipla", 24, 24, 150, 90, func(): jump_requested = true))
	layer.add_child(_make_button("Kir", 190, 24, 130, 90, func(): act(false)))
	layer.add_child(_make_button("Koy", 340, 24, 130, 90, func(): act(true)))
	layer.add_child(_make_button("Blok", 24, 130, 150, 70, func(): cycle()))
	_refresh_info()

func _refresh_info() -> void:
	info.text = "Blok: %s   |   Sol: yuru   Sag: bak" % BLOCK_NAMES[sel_idx]

func cycle() -> void:
	sel_idx = (sel_idx + 1) % BLOCKS.size()
	_refresh_info()

func act(place: bool) -> void:
	var origin := cam.global_position
	var dir := -cam.global_transform.basis.z
	var r: Dictionary = world.raycast(origin, dir, 6.0)
	if not r.hit:
		return
	if place:
		var c: Vector3i = r.prev
		var me := AABB(global_position + Vector3(-0.4, 0.0, -0.4), Vector3(0.8, 1.8, 0.8))
		if me.intersects(AABB(Vector3(c), Vector3.ONE)):
			return
		world.set_voxel(c, BLOCKS[sel_idx])
	else:
		world.set_voxel(r.cell, 0)

func _over_button(pos: Vector2) -> bool:
	for b in buttons:
		if b.get_global_rect().has_point(pos):
			return true
	return false

func _unhandled_input(event: InputEvent) -> void:
	var w := get_viewport().get_visible_rect().size.x
	if event is InputEventScreenTouch:
		if event.pressed:
			if _over_button(event.position):
				return
			if event.position.x < w * 0.4 and move_id == -1:
				move_id = event.index
				move_origin = event.position
			elif event.position.x >= w * 0.4 and look_id == -1:
				look_id = event.index
		else:
			if event.index == move_id:
				move_id = -1
				move_vec = Vector2.ZERO
			elif event.index == look_id:
				look_id = -1
	elif event is InputEventScreenDrag:
		if event.index == move_id:
			move_vec = ((event.position - move_origin) / 70.0).limit_length(1.0)
		elif event.index == look_id:
			_look(event.relative * 0.006)
	elif event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		_look(event.relative * 0.003)
	elif event is InputEventMouseButton and event.pressed:
		if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
		elif event.button_index == MOUSE_BUTTON_LEFT:
			act(false)
		elif event.button_index == MOUSE_BUTTON_RIGHT:
			act(true)

func _look(rel: Vector2) -> void:
	yaw -= rel.x
	pitch = clampf(pitch - rel.y, -1.4, 1.4)

func _physics_process(delta: float) -> void:
	var input := move_vec
	if Input.is_key_pressed(KEY_W): input.y -= 1.0
	if Input.is_key_pressed(KEY_S): input.y += 1.0
	if Input.is_key_pressed(KEY_A): input.x -= 1.0
	if Input.is_key_pressed(KEY_D): input.x += 1.0
	input = input.limit_length(1.0)
	rotation.y = yaw
	cam.rotation.x = pitch
	var dir := Basis(Vector3.UP, yaw) * Vector3(input.x, 0.0, input.y)
	velocity.x = dir.x * SPEED
	velocity.z = dir.z * SPEED
	if not is_on_floor():
		velocity.y -= GRAV * delta
	if (jump_requested or Input.is_key_pressed(KEY_SPACE)) and is_on_floor():
		velocity.y = JUMP
	jump_requested = false
	move_and_slide()
	if position.y < -20.0:
		var cx := int(world.SIZE / 2)
		position = Vector3(cx + 0.5, world.surface_height(cx, cx) + 2.0, cx + 0.5)
		velocity = Vector3.ZERO
