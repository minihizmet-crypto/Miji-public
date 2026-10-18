extends Node3D
# Basit voksel dunyasi: harita olusturma, yuzey agi, kirma/koyma.

const SIZE := 48
const HEIGHT := 32

const COLORS := {
	1: Color(0.36, 0.62, 0.25),  # cimen
	2: Color(0.45, 0.31, 0.18),  # toprak
	3: Color(0.50, 0.50, 0.52),  # tas
	4: Color(0.60, 0.42, 0.22),  # tahta
	5: Color(0.85, 0.80, 0.55),  # kum
	6: Color(0.70, 0.22, 0.20),  # tugla
	7: Color(0.20, 0.45, 0.18),  # yaprak
}

# [normal, 4 kose, golge carpani]
const FACES := [
	[Vector3i(0, 1, 0), [Vector3(0, 1, 0), Vector3(0, 1, 1), Vector3(1, 1, 1), Vector3(1, 1, 0)], 1.0],
	[Vector3i(0, -1, 0), [Vector3(0, 0, 0), Vector3(1, 0, 0), Vector3(1, 0, 1), Vector3(0, 0, 1)], 0.5],
	[Vector3i(1, 0, 0), [Vector3(1, 0, 0), Vector3(1, 1, 0), Vector3(1, 1, 1), Vector3(1, 0, 1)], 0.8],
	[Vector3i(-1, 0, 0), [Vector3(0, 0, 0), Vector3(0, 0, 1), Vector3(0, 1, 1), Vector3(0, 1, 0)], 0.8],
	[Vector3i(0, 0, 1), [Vector3(0, 0, 1), Vector3(1, 0, 1), Vector3(1, 1, 1), Vector3(0, 1, 1)], 0.65],
	[Vector3i(0, 0, -1), [Vector3(0, 0, 0), Vector3(0, 1, 0), Vector3(1, 1, 0), Vector3(1, 0, 0)], 0.65],
]

var voxels := PackedByteArray()
var mesh_instance: MeshInstance3D
var body: StaticBody3D
var col: CollisionShape3D
var material: StandardMaterial3D

func _ready() -> void:
	voxels.resize(SIZE * HEIGHT * SIZE)
	material = StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.vertex_color_use_as_albedo = true
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh_instance = MeshInstance3D.new()
	add_child(mesh_instance)
	body = StaticBody3D.new()
	add_child(body)
	col = CollisionShape3D.new()
	body.add_child(col)
	generate()
	rebuild()

func idx(x: int, y: int, z: int) -> int:
	return x + z * SIZE + y * SIZE * SIZE

func in_bounds(x: int, y: int, z: int) -> bool:
	return x >= 0 and x < SIZE and y >= 0 and y < HEIGHT and z >= 0 and z < SIZE

func get_voxel(x: int, y: int, z: int) -> int:
	if y < 0:
		return 3
	if not in_bounds(x, y, z):
		return 0
	return voxels[idx(x, y, z)]

func set_voxel(c: Vector3i, t: int) -> void:
	if not in_bounds(c.x, c.y, c.z):
		return
	voxels[idx(c.x, c.y, c.z)] = t
	rebuild()

func surface_height(x: int, z: int) -> int:
	for y in range(HEIGHT - 1, -1, -1):
		if get_voxel(x, y, z) != 0:
			return y + 1
	return 0

func generate() -> void:
	var noise := FastNoiseLite.new()
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	noise.frequency = 0.045
	noise.seed = randi()
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	for x in SIZE:
		for z in SIZE:
			var h := int(7.0 + (noise.get_noise_2d(x, z) + 1.0) * 0.5 * 11.0)
			h = clampi(h, 2, HEIGHT - 8)
			for y in h:
				var t := 3
				if y == h - 1:
					t = 5 if h <= 9 else 1
				elif y >= h - 4:
					t = 2
				voxels[idx(x, y, z)] = t
	# agaclar
	for i in 14:
		var tx := rng.randi_range(4, SIZE - 5)
		var tz := rng.randi_range(4, SIZE - 5)
		var base := surface_height(tx, tz)
		if get_voxel(tx, base - 1, tz) != 1:
			continue
		for y in 4:
			voxels[idx(tx, base + y, tz)] = 4
		for dx in range(-2, 3):
			for dz in range(-2, 3):
				for dy in range(3, 6):
					if abs(dx) + abs(dz) + (dy - 3) > 4:
						continue
					if get_voxel(tx + dx, base + dy, tz + dz) == 0 and in_bounds(tx + dx, base + dy, tz + dz):
						voxels[idx(tx + dx, base + dy, tz + dz)] = 7

func rebuild() -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var faces := 0
	for y in HEIGHT:
		for z in SIZE:
			for x in SIZE:
				var t := voxels[idx(x, y, z)]
				if t == 0:
					continue
				var base_col: Color = COLORS.get(t, Color.WHITE)
				for f in FACES:
					var n: Vector3i = f[0]
					if get_voxel(x + n.x, y + n.y, z + n.z) != 0:
						continue
					var corners: Array = f[1]
					var shade: float = f[2]
					var c := Color(base_col.r * shade, base_col.g * shade, base_col.b * shade)
					var o := Vector3(x, y, z)
					for k in [0, 1, 2, 0, 2, 3]:
						st.set_color(c)
						st.add_vertex(o + corners[k])
					faces += 1
	if faces == 0:
		mesh_instance.mesh = null
		col.shape = null
		return
	st.set_material(material)
	var mesh := st.commit()
	mesh_instance.mesh = mesh
	var shape := mesh.create_trimesh_shape()
	shape.backface_collision = true
	col.shape = shape

# Isin takibi: ilk dolu hucreyi ve ondan onceki bos hucreyi dondurur.
func raycast(origin: Vector3, dir: Vector3, max_dist: float) -> Dictionary:
	var prev := Vector3i(floori(origin.x), floori(origin.y), floori(origin.z))
	var t := 0.0
	while t < max_dist:
		var p := origin + dir * t
		var c := Vector3i(floori(p.x), floori(p.y), floori(p.z))
		if in_bounds(c.x, c.y, c.z) and voxels[idx(c.x, c.y, c.z)] != 0:
			return {"hit": true, "cell": c, "prev": prev}
		prev = c
		t += 0.05
	return {"hit": false}
