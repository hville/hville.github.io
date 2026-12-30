// Canvas map: streets, water and places, visible only around what is worth a stroll
import {getTile, ZOOM} from './tiles.js'
import {groups, groupOf, isOn, isGreen, isWater, isWalk, widthOf} from './interest.js'

const UNIT = 256 * 2**16, // map units: pixels at zoom 16
			TILE = UNIT / 2**ZOOM,
			layers = ['poi', 'transportation', 'transportation_name', 'water', 'waterway', 'landcover'],
			FOG = 4, // the fog is drawn that many times smaller than the map
			REACH = 60, // how far a place lifts the fog, in map units (about 100 m in Montreal)
			TAU = 2 * Math.PI,
			font = 'system-ui, sans-serif'

const zooms = [14.5, 19]

// longitude, latitude <=> map units (web mercator)
const toXY = ({lon, lat}) => [
	(lon + 180) / 360 * UNIT,
	(1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * UNIT
]
const toLL = ([x, y]) => ({
	lon: x / UNIT * 360 - 180,
	lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / UNIT))) * 180 / Math.PI
})

export default function(canvas, {onmove, onpick, onload}) {
	const ctx = canvas.getContext('2d'),
				land = document.createElement('canvas'), landCtx = land.getContext('2d'),
				fog = document.createElement('canvas'), fogCtx = fog.getContext('2d', {willReadFrequently: true}),
				halo = makeHalo(),
				taken = [], // boxes with a label, [left, top, right, bottom]
				tiles = new Map // 'x/y' => shapes, or null while loading

	let center = [0, 0], zoom = 16, hidden = '', time = '', picked = null,
			width = 0, height = 0, frame = 0,
			pending = 0, failed = false

	const scale = () => 2 ** (zoom - 16),
				toScreen = ([x, y]) => [
					(x - center[0]) * scale() + width / 2,
					(y - center[1]) * scale() + height / 2
				],
				isTaken = box => taken.some( b => overlap(b, box) ),
				shown = place => !hidden.includes(place.group) && isOn(place.kind, time),
				redraw = () => frame ||= requestAnimationFrame(draw)

	/* tiles: loaded where the map goes, the most recent ones are kept */

	function eachTile(call) {
		if (!width || !height) return
		const [w, h] = [width, height].map( v => v / scale() / 2 ),
					first = (v, half) => Math.floor((v - half) / TILE),
					last = (v, half) => Math.floor((v + half) / TILE)
		for (let x = first(center[0], w); x <= last(center[0], w); ++x)
			for (let y = first(center[1], h); y <= last(center[1], h); ++y) call(x, y, `${ x }/${ y }`)
	}
	function load() {
		eachTile( async (x, y, key) => {
			const shapes = tiles.get(key)
			if (shapes === null) return
			tiles.delete(key) // back in as the most recent
			tiles.set(key, shapes ?? null)
			if (shapes) return
			onload(++pending, failed = false)
			try {
				tiles.set(key, getShapes(await getTile(x, y, layers), x, y))
				redraw()
			} catch (e) {
				console.warn(e)
				setTimeout( () => tiles.delete(key), 3000) // then the next move tries again
				failed = true
			}
			onload(--pending, failed)
			for (const old of tiles.keys()) if (tiles.size > 60 && tiles.get(old)) tiles.delete(old)
		})
	}
	const visibleTiles = () => {
		const list = []
		eachTile( (x, y, key) => tiles.get(key) && list.push(tiles.get(key)) )
		return list
	}

	/* drawing */

	function draw() {
		frame = 0
		const ratio = devicePixelRatio || 1
		if (!width || !height) return
		setSize(canvas, width * ratio, height * ratio)
		setSize(land, canvas.width, canvas.height)
		setSize(fog, width / FOG, height / FOG)

		const near = visibleTiles(),
					places = near.flatMap( t => t.places ).filter(shown)
		drawFog(near, places)
		taken.length = 0
		drawLand(near, ratio)

		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.clearRect(0, 0, canvas.width, canvas.height)
		ctx.drawImage(land, 0, 0)
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
		drawPlaces(places)
	}
	// opaque where the map can be seen
	function drawFog(near, places) {
		const reach = REACH * scale() / FOG
		fogCtx.setTransform(1, 0, 0, 1, 0, 0)
		fogCtx.clearRect(0, 0, fog.width, fog.height)
		for (const {at} of places) {
			const [x, y] = toScreen(at)
			fogCtx.drawImage(halo, x / FOG - reach, y / FOG - reach, 2 * reach, 2 * reach)
		}
		// parks and pedestrian streets lift the fog along their whole shape
		fogCtx.lineJoin = fogCtx.lineCap = 'round'
		fogCtx.strokeStyle = '#0002' // many faint strokes add up to a soft edge
		fogCtx.fillStyle = '#000'
		for (const t of near) {
			setView(fogCtx, t, 1 / FOG)
			for (let edge = 100; edge > 0; edge -= 8) {
				fogCtx.lineWidth = edge
				fogCtx.stroke(t.walks)
				if (!hidden.includes('g')) fogCtx.stroke(t.greens)
			}
			if (!hidden.includes('g')) fogCtx.fill(t.greens)
		}
	}
	function drawLand(near, ratio) {
		const c = landCtx,
					all = (method, path) => near.forEach( t => {
						if (!path(t)) return
						setView(c, t, ratio)
						c[method](path(t))
					})
		c.globalCompositeOperation = 'source-over'
		c.setTransform(1, 0, 0, 1, 0, 0)
		c.fillStyle = '#2b3a4a'
		c.fillRect(0, 0, land.width, land.height)
		c.lineJoin = c.lineCap = 'round'
		c.fillStyle = '#35594a'
		if (!hidden.includes('g')) all('fill', t => t.greens)
		c.fillStyle = c.strokeStyle = '#3f7ea6'
		c.lineWidth = 4
		all('fill', t => t.water)
		all('stroke', t => t.streams)
		c.strokeStyle = '#8496a8'
		for (const w of new Set(near.flatMap( t => Object.keys(t.streets) ))) {
			c.lineWidth = w
			all('stroke', t => t.streets[w])
		}
		c.strokeStyle = c.fillStyle = '#d9c8a5'
		c.lineWidth = 9
		all('stroke', t => t.walks)
		c.setTransform(ratio, 0, 0, ratio, 0, 0)
		if (zoom >= 15.5) drawStreetNames(c, near.flatMap( t => t.names ))
		// keep only what the fog lets through
		c.setTransform(1, 0, 0, 1, 0, 0)
		c.globalCompositeOperation = 'destination-in'
		c.drawImage(fog, 0, 0, land.width, land.height)
	}
	// one label per street, on its longest visible stretch out of the fog
	function drawStreetNames(c, names) {
		const best = new Map,
					clear = fogCtx.getImageData(0, 0, fog.width, fog.height).data
		for (const n of names) {
			const [x, y] = toScreen(n.at)
			if (x < 0 || y < 0 || x >= width || y >= height || n.length <= (best.get(n.name)?.length ?? 0)) continue
			const col = Math.min(fog.width - 1, x / FOG | 0),
						row = Math.min(fog.height - 1, y / FOG | 0)
			if (clear[4 * (row * fog.width + col) + 3] > 150) best.set(n.name, {...n, x, y})
		}
		c.font = `11px ${ font }`
		c.textAlign = 'center'
		c.textBaseline = 'middle'
		c.lineWidth = 3
		c.strokeStyle = '#2b3a4a'
		c.fillStyle = '#eef'
		for (const {name, length, x, y, angle} of [...best.values()].sort( (a, b) => b.length - a.length )) {
			const size = c.measureText(name).width
			if (size > length * scale() * 1.5) continue
			// a slanted name is a row of small boxes
			const boxes = Array.from({length: Math.ceil(size / 12) + 1}, (_, i) => {
				const d = Math.min(i * 12, size) - size / 2,
							bx = x + d * Math.cos(angle), by = y + d * Math.sin(angle)
				return [bx - 7, by - 7, bx + 7, by + 7]
			})
			if (boxes.some(isTaken)) continue
			taken.push(...boxes)
			c.save()
			c.translate(x, y)
			c.rotate(angle)
			c.strokeText(name, 0, 0)
			c.fillText(name, 0, 0)
			c.restore()
		}
	}
	// dots, then as many names as fit
	function drawPlaces(places) {
		const radius = zoom < 15 ? 2 : zoom < 17 ? 3.5 : 5,
					visible = places.map( place => ({place, xy: toScreen(place.at)}) )
						.filter( ({xy: [x, y]}) => x > -20 && y > -20 && x < width + 20 && y < height + 20 )
		for (const {place, xy: [x, y]} of visible) {
			ctx.beginPath()
			ctx.arc(x, y, place === picked ? radius + 3 : radius, 0, TAU)
			ctx.fillStyle = groups[place.group].color
			ctx.fill()
			ctx.lineWidth = place === picked ? 2 : 1
			ctx.strokeStyle = place === picked ? '#fff' : '#161f27'
			ctx.stroke()
		}
		if (zoom < 15.5) return
		const dots = visible.map( ({xy: [x, y]}) => [x - radius, y - radius, x + radius, y + radius] )
		ctx.font = `12px ${ font }`
		ctx.textAlign = 'center'
		ctx.textBaseline = 'top'
		ctx.lineJoin = 'round' // no spikes on the outline of an M
		ctx.lineWidth = 3
		ctx.strokeStyle = '#161f27'
		visible.sort( (a, b) => (b.place === picked) - (a.place === picked) || a.place.rank - b.place.rank )
		for (const {place, xy: [x, y]} of visible) if (place.name) {
			const half = ctx.measureText(place.name).width / 2 + 2,
						// below the dot, else above
						top = [y + radius + 2, y - radius - 16].find( t => {
							const box = [x - half, t, x + half, t + 14]
							return place === picked || !isTaken(box) && !dots.some( d => overlap(d, box) )
						})
			if (top === undefined) continue
			taken.push([x - half, top, x + half, top + 14])
			ctx.strokeText(place.name, x, top)
			ctx.fillStyle = groups[place.group].color
			ctx.fillText(place.name, x, top)
		}
	}
	// shapes are kept relative to the corner of their tile: canvas paths have few decimals
	function setView(c, {corner}, ratio) {
		const s = scale() * ratio,
					[x, y] = toScreen(corner)
		c.setTransform(s, 0, 0, s, x * ratio, y * ratio)
	}

	/* fingers, mouse, wheel */

	const pointers = new Map
	let travel = 0

	function zoomAt(change, x=width / 2, y=height / 2) {
		const before = scale()
		zoom = clamp(zoom + change, ...zooms)
		const k = 1 / before - 1 / scale()
		center = [center[0] + (x - width / 2) * k, center[1] + (y - height / 2) * k]
	}
	function moved() {
		load()
		redraw()
		onmove()
	}
	canvas.addEventListener('pointerdown', e => {
		canvas.setPointerCapture(e.pointerId)
		if (!pointers.size) travel = 0
		pointers.set(e.pointerId, [e.offsetX, e.offsetY])
	})
	canvas.addEventListener('pointermove', e => {
		const from = pointers.get(e.pointerId)
		if (!from) return
		const to = [e.offsetX, e.offsetY],
					other = [...pointers].find( ([id]) => id !== e.pointerId )?.[1],
					share = pointers.size // two fingers each move the map by half
		travel += Math.hypot(to[0] - from[0], to[1] - from[1])
		center = [center[0] - (to[0] - from[0]) / scale() / share, center[1] - (to[1] - from[1]) / scale() / share]
		if (other) {
			const gap = p => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1
			zoomAt(Math.log2(gap(to) / gap(from)), (to[0] + other[0]) / 2, (to[1] + other[1]) / 2)
		}
		pointers.set(e.pointerId, to)
		moved()
	})
	canvas.addEventListener('pointerup', e => {
		if (pointers.delete(e.pointerId) && !pointers.size && travel < 8) pick(e.offsetX, e.offsetY)
	})
	canvas.addEventListener('pointercancel', e => pointers.delete(e.pointerId))
	canvas.addEventListener('wheel', e => {
		e.preventDefault()
		zoomAt(-e.deltaY * (e.deltaMode ? 20 : 1) / 300, e.offsetX, e.offsetY)
		moved()
	}, {passive: false})

	function pick(x, y) {
		let best = 22 // finger size
		picked = null
		for (const place of visibleTiles().flatMap( t => t.places )) if (shown(place)) {
			const [px, py] = toScreen(place.at),
						gap = Math.hypot(px - x, py - y)
			if (gap < best) [best, picked] = [gap, place]
		}
		redraw()
		onpick(picked)
	}

	new ResizeObserver( () => {
		width = canvas.clientWidth
		height = canvas.clientHeight
		load()
		draw() // right away: a resized canvas is blank
	}).observe(canvas)
	width = canvas.clientWidth
	height = canvas.clientHeight

	return {
		zoomBy(change) {
			zoomAt(change)
			moved()
		},
		get view() { return {...toLL(center), zoom} },
		set view(v) {
			center = toXY(v)
			zoom = clamp(v.zoom, ...zooms)
			load()
			redraw()
		},
		// ids of hidden groups, time of day as in isOn
		filter(ids, when) {
			hidden = ids
			time = when
			if (picked && !shown(picked)) onpick(picked = null)
			redraw()
		}
	}
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
			overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

// tile layers => what to draw
function getShapes(layers, x, y) {
	const corner = [x * TILE, y * TILE],
				shapes = {corner, streets: {}, walks: new Path2D, greens: new Path2D, water: new Path2D, streams: new Path2D, names: [], places: []},
				trace = (path, lines) => {
					for (const line of lines) line.forEach( ([x, y], i) => i ? path.lineTo(x * TILE, y * TILE) : path.moveTo(x * TILE, y * TILE) )
				},
				onMap = ([x, y]) => [corner[0] + x * TILE, corner[1] + y * TILE]

	for (const {tags, lines} of layers.landcover ?? []) if (isGreen(tags)) trace(shapes.greens, lines)
	for (const {tags, lines} of layers.water ?? []) if (isWater(tags)) trace(shapes.water, lines)
	for (const {tags, lines} of layers.waterway ?? []) if (isWater(tags)) trace(shapes.streams, lines)
	for (const {tags, type, lines} of layers.transportation ?? []) {
		const width = widthOf(tags)
		if (!width) continue
		if (isWalk(tags)) trace(shapes.walks, lines)
		else if (type === 2) trace(shapes.streets[width] ??= new Path2D, lines)
	}
	for (const {tags, lines} of layers.transportation_name ?? []) if (tags.name && widthOf(tags)) for (const line of lines) {
		line.forEach( (b, i) => {
			const a = line[i-1] ?? b,
						dx = b[0] - a[0], dy = b[1] - a[1],
						length = Math.hypot(dx, dy) * TILE
			if (length > 40) shapes.names.push({name: tags.name, length, at: onMap([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), angle: Math.atan(dy / (dx || 1e-9))})
		})
	}
	for (const {tags, lines: [[at]]} of layers.poi ?? []) {
		const group = groupOf(tags)
		// tiles overlap a little: a place belongs to one
		if (group && at.every( v => v >= 0 && v < 1 )) shapes.places.push({group, kind: tags.subclass, name: tags.name, rank: tags.rank, at: onMap(at), ...toLL(onMap(at))})
	}
	return shapes
}
function setSize(canvas, width, height) {
	width = Math.max(1, Math.round(width))
	height = Math.max(1, Math.round(height))
	if (canvas.width !== width) canvas.width = width
	if (canvas.height !== height) canvas.height = height
}
function makeHalo() {
	const el = document.createElement('canvas'), c = el.getContext('2d')
	el.width = el.height = 64
	const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
	g.addColorStop(0, '#000a') // alone, a place only thins the fog: neighbours add up
	g.addColorStop(.4, '#0007')
	g.addColorStop(1, '#0000')
	c.fillStyle = g
	c.fillRect(0, 0, 64, 64)
	return el
}
