extends SceneTree
func _init():
	var scene = load("res://main.tscn").instantiate()
	root.add_child(scene)
	await create_timer(1.5).timeout
	var world = scene.get_node("World")
	var player = scene.get_node("Player")
	print("voxel sayisi: ", world.voxels.count(0), " bos / ", world.voxels.size())
	print("oyuncu y: ", player.position.y, " yerde: ", player.is_on_floor())
	var before = world.get_voxel(24, world.surface_height(24, 24) - 1, 24)
	player.global_position = Vector3(24.5, world.surface_height(24,24) + 0.1, 24.5)
	player.pitch = -1.2
	await create_timer(0.5).timeout
	var r = world.raycast(player.cam.global_position, -player.cam.global_transform.basis.z, 6.0)
	print("isin: ", r)
	if r.hit:
		world.set_voxel(r.cell, 0)
		print("kirildi: ", world.get_voxel(r.cell.x, r.cell.y, r.cell.z) == 0)
		player.act(true)
		print("koyuldu: ", world.get_voxel(r.prev.x, r.prev.y, r.prev.z))
	print("TEST_OK")
	quit()
