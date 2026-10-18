extends Node3D

const WorldScript = preload("res://world.gd")
const PlayerScript = preload("res://player.gd")

func _ready() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.53, 0.78, 0.95)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(1, 1, 1)
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

	var world := WorldScript.new()
	world.name = "World"
	add_child(world)

	var player := PlayerScript.new()
	player.name = "Player"
	player.world = world
	add_child(player)
	var cx := WorldScript.SIZE / 2
	player.position = Vector3(cx + 0.5, world.surface_height(cx, cx) + 2.0, cx + 0.5)
