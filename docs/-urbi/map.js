// Canvas map: streets, water and places, visible only around what is worth a stroll
import {classify, groups} from './interest.js'

const UNIT = 256 * 2**16, // map units: pixels at zoom 16
			FOG = 4, // the fog is drawn that many times smaller than the map
			REACH = 75, // how far a place lifts the fog, in map units (about 125 m in Montreal)
			TAU = 2 * Math.PI,
			font = 'system-ui, sans-serif'

export const zooms = [13, 19]

// longitude, latitude <=> map units (web mercator)
const toXY = ({lon, lat}) => [
	(lon + 180) / 360 * UNIT,
	(1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * UNIT
]
const toLL = ([x, y]) => ({
	lon: x / UNIT * 360 - 180,
	lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / UNIT))) * 180 / Math.PI
})

export default function(canvas, {onmove, onpick}) {
	const ctx = canvas.getContext('2d'),
				land = document.createElement('canvas'), landCtx = land.getContext('2d'),
				fog = document.createElement('canvas'), fogCtx = fog.getContext('2d', {willReadFrequently: true}),
				halo = makeHalo(),
				elements = new Map // everything explored so far

	let center = [0, 0], zoom = 16, hidden = '', picked = null,
			width = 0, height = 0, frame = 0,
			origin = [0, 0], // paths are kept relative to a nearby point: canvas paths have few decimals
			shapes = emptyShapes()

	const scale = () => 2 ** (zoom - 16),
				toScreen = ([x, y]) => [
					(x + origin[0] - center[0]) * scale() + width / 2,
					(y + origin[1] - center[1]) * scale() + height / 2
				],
				shown = place => !hidden.includes(place.group),
				redraw = () => frame ||= requestAnimationFrame(draw)

	/* data => shapes */

	function rebuild() {
		origin = center
		shapes = emptyShapes()
		for (const el of elements.values()) {
			const kind = classify(el.tags)
			if (!kind) continue
			const lines = getLines(el)
			if (kind.type === 'water') addWater(lines, el.tags.waterway)
			else if (kind.type === 'street') addStreet(lines[0], kind, el.tags.name)
			else addPlace(el, lines, kind.group)
		}
	}
	function getLines(el) {
		const local = points => points.map( p => {
			const [x, y] = toXY(p)
			return [x - origin[0], y - origin[1]]
		})
		if (el.type === 'node') return [local([el])]
		if (el.type === 'way') return cut(el.geometry).map(local)
		return joinLines((el.members ?? [])
			.filter( m => m.geometry && m.role !== 'inner' )
			.flatMap( m => cut(m.geometry).map(local) ))
	}
	function addWater(lines, isLine) {
		for (const line of lines) {
			trace(shapes.shores, line)
			if (!isLine && isClosed(line)) trace(shapes.water, line)
		}
	}
	function addStreet(line, {width, walk}, name) {
		if (!line) return
		trace(shapes.streets[width] ??= new Path2D, line)
		if (walk) trace(shapes.walks, line)
		if (name) line.forEach( (b, i) => {
			const a = line[i-1],
						length = a ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0
			if (length > 40) shapes.names.push({name, length, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
				angle: Math.atan((b[1] - a[1]) / (b[0] - a[0] || 1e-9))})
		})
	}
	function addPlace({tags}, lines, group) {
		const points = lines.flat()
		if (!points.length) return
		const xs = points.map( p => p[0] ), ys = points.map( p => p[1] ),
					[x0, x1, y0, y1] = [min(xs), -min(xs.map( v => -v )), min(ys), -min(ys.map( v => -v ))],
					area = new Path2D
		lines.filter(isClosed).forEach( l => trace(area, l) )
		shapes.places.push({tags, group, area, size: Math.max(x1 - x0, y1 - y0), at: [(x0 + x1) / 2, (y0 + y1) / 2]})
	}

	/* drawing */

	function draw() {
		frame = 0
		const ratio = devicePixelRatio || 1
		if (!width || !height) return
		setSize(canvas, width * ratio, height * ratio)
		setSize(land, canvas.width, canvas.height)
		setSize(fog, width / FOG, height / FOG)

		const places = shapes.places.filter(shown)
		drawFog(places)
		drawLand(places, ratio)

		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.clearRect(0, 0, canvas.width, canvas.height)
		ctx.drawImage(land, 0, 0)
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
		drawPlaces(places)
	}
	// opaque where the map can be seen
	function drawFog(places) {
		const s = scale() / FOG,
					reach = REACH * s
		fogCtx.setTransform(1, 0, 0, 1, 0, 0)
		fogCtx.clearRect(0, 0, fog.width, fog.height)
		for (const {at, size} of places) if (size < REACH) {
			const [x, y] = toScreen(at)
			fogCtx.drawImage(halo, x / FOG - reach, y / FOG - reach, 2 * reach, 2 * reach)
		}
		// parks and pedestrian streets lift the fog along their whole shape
		setView(fogCtx, 1 / FOG)
		fogCtx.lineJoin = fogCtx.lineCap = 'round'
		fogCtx.strokeStyle = '#0003' // many faint strokes add up to a soft edge
		for (let edge = 130; edge > 0; edge -= 10) {
			fogCtx.lineWidth = edge
			fogCtx.stroke(shapes.walks)
			for (const {area, size} of places) if (size >= REACH) fogCtx.stroke(area)
		}
		fogCtx.fillStyle = '#000'
		for (const {area, size} of places) if (size >= REACH) fogCtx.fill(area)
	}
	function drawLand(places, ratio) {
		const c = landCtx
		c.globalCompositeOperation = 'source-over'
		c.setTransform(1, 0, 0, 1, 0, 0)
		c.fillStyle = '#2b3a4a'
		c.fillRect(0, 0, land.width, land.height)
		setView(c, ratio)
		c.lineJoin = c.lineCap = 'round'
		for (const {area, group} of places) if (group === 'g') {
			c.fillStyle = '#35594a'
			c.fill(area)
		}
		c.fillStyle = c.strokeStyle = '#3f7ea6'
		c.lineWidth = 3
		c.fill(shapes.water)
		c.stroke(shapes.shores)
		c.strokeStyle = '#8496a8'
		for (const w in shapes.streets) {
			c.lineWidth = w
			c.stroke(shapes.streets[w])
		}
		c.strokeStyle = '#d9c8a5'
		c.lineWidth = 9
		c.stroke(shapes.walks)
		c.globalAlpha = .35
		for (const {area, group} of places) if (group !== 'g') {
			c.fillStyle = groups[group].color
			c.fill(area)
		}
		c.globalAlpha = 1
		c.setTransform(ratio, 0, 0, ratio, 0, 0)
		if (zoom >= 15.5) drawStreetNames(c)
		// keep only what the fog lets through
		c.setTransform(1, 0, 0, 1, 0, 0)
		c.globalCompositeOperation = 'destination-in'
		c.drawImage(fog, 0, 0, land.width, land.height)
	}
	// one label per street, on its longest visible stretch out of the fog
	function drawStreetNames(c) {
		const best = new Map,
					clear = fogCtx.getImageData(0, 0, fog.width, fog.height).data
		for (const n of shapes.names) {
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
		for (const {name, length, x, y, angle} of best.values()) {
			if (c.measureText(name).width > length * scale() * 1.5) continue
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
					boxes = [],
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
			boxes.push([x - radius, y - radius, x + radius, y + radius])
		}
		if (zoom < 15.5) return
		ctx.font = `12px ${ font }`
		ctx.textAlign = 'center'
		ctx.textBaseline = 'top'
		ctx.lineWidth = 3
		ctx.strokeStyle = '#161f27'
		visible.sort( (a, b) => (b.place === picked) - (a.place === picked) || b.place.size - a.place.size )
		for (const {place, xy: [x, y]} of visible) if (place.tags.name) {
			const half = ctx.measureText(place.tags.name).width / 2 + 2,
						top = y + radius + 2,
						box = [x - half, top, x + half, top + 14]
			if (boxes.some( b => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1] )) continue
			boxes.push(box)
			ctx.strokeText(place.tags.name, x, top)
			ctx.fillStyle = groups[place.group].color
			ctx.fillText(place.tags.name, x, top)
		}
	}
	function setView(c, ratio) {
		const s = scale() * ratio,
					[x, y] = toScreen([0, 0])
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
		for (const place of shapes.places) if (shown(place)) {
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
		draw() // right away: a resized canvas is blank
	}).observe(canvas)
	width = canvas.clientWidth
	height = canvas.clientHeight

	return {
		add(list) {
			for (const el of list) elements.set(el.type + el.id, el)
			picked = null
			rebuild()
			redraw()
			onpick(null)
		},
		zoomBy(change) {
			zoomAt(change)
			moved()
		},
		get view() { return {...toLL(center), zoom} },
		set view(v) {
			center = toXY(v)
			zoom = clamp(v.zoom ?? zoom, ...zooms)
			redraw()
		},
		set hidden(ids) {
			hidden = ids
			if (picked && !shown(picked)) onpick(picked = null)
			redraw()
		},
		// [south, west, north, east] of what is on screen, no more than `most` map units across
		box(grow=1, most=1500) {
			const [w, h] = [width, height].map( v => Math.min(v / scale(), most) * grow / 2 ),
						sw = toLL([center[0] - w, center[1] + h]),
						ne = toLL([center[0] + w, center[1] - h])
			return [sw.lat, sw.lon, ne.lat, ne.lon].map( v => +v.toFixed(5) )
		}
	}
}

const emptyShapes = () => ({streets: {}, walks: new Path2D, water: new Path2D, shores: new Path2D, names: [], places: []}),
			clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
			min = list => list.reduce( (a, b) => Math.min(a, b), Infinity ),
			same = (a, b) => Math.abs(a[0] - b[0]) < .001 && Math.abs(a[1] - b[1]) < .001,
			isClosed = line => line.length > 3 && same(line[0], line.at(-1))

function trace(path, line) {
	line.forEach( ([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y) )
}
// points outside the requested box come as null: split the line there
function cut(points=[]) {
	const lines = [[]]
	for (const p of points) p ? lines.at(-1).push(p) : lines.at(-1).length && lines.push([])
	return lines.filter( l => l.length > 1 )
}
// the outline of a large park or lake comes in pieces, in any order and direction
function joinLines(pieces) {
	const done = []
	pieces = [...pieces]
	while (pieces.length) {
		let line = pieces.pop()
		for (let i = 0; i < pieces.length && !isClosed(line);) {
			const next = pieces[i],
						joined = same(line.at(-1), next[0]) ? [...line, ...next.slice(1)]
							: same(line.at(-1), next.at(-1)) ? [...line, ...next.toReversed().slice(1)]
							: same(line[0], next.at(-1)) ? [...next, ...line.slice(1)]
							: same(line[0], next[0]) ? [...next.toReversed(), ...line.slice(1)]
							: null
			if (!joined) { ++i; continue }
			line = joined
			pieces.splice(i, 1)
			i = 0
		}
		done.push(line)
	}
	return done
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
	g.addColorStop(0, '#000f')
	g.addColorStop(.45, '#000d')
	g.addColorStop(1, '#0000')
	c.fillStyle = g
	c.fillRect(0, 0, 64, 64)
	return el
}
