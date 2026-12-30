// Free OpenStreetMap vector tiles from https://openfreemap.org: no key, no account, no limit.
// Reads the Mapbox Vector Tile format, see https://github.com/mapbox/vector-tile-spec/tree/master/2.1
const source = 'https://tiles.openfreemap.org/planet',
			utf8 = new TextDecoder

export const ZOOM = 14 // the most detailed tiles there are

let address // changes with each weekly update

// => {layer name: [{tags, type, lines}]}, coordinates from 0 to 1 within the tile. type: 1 point, 2 line, 3 area
export async function getTile(x, y, layers) {
	address ??= getJSON(source).then( ({tiles}) => tiles[0] )
	const url = await address.catch( e => { address = null; throw e } ),
				res = await fetch(url.replace('{z}', ZOOM).replace('{x}', x).replace('{y}', y), {signal: AbortSignal.timeout(20000)})
	if (res.status === 404 || res.status === 204) return {} // nothing there, as in the middle of an ocean
	if (!res.ok) throw Error(`${ res.url } ${ res.status }`)
	return readTile(new Uint8Array(await res.arrayBuffer()), layers)
}

async function getJSON(url) {
	const res = await fetch(url, {signal: AbortSignal.timeout(20000)})
	if (!res.ok) throw Error(`${ url } ${ res.status }`)
	return res.json()
}

export function readTile(bytes, layers) {
	const tile = {}
	for (const [id, layer] of fields(bytes)) if (id === 3) {
		const parts = [...fields(layer)],
					all = n => parts.filter( ([id]) => id === n ).map( ([, v]) => v ),
					name = utf8.decode(all(1)[0])
		if (!layers.includes(name)) continue
		const keys = all(3).map( v => utf8.decode(v) ),
					values = all(4).map(readValue),
					extent = all(5)[0] ?? 4096
		tile[name] = all(2).map( feature => {
			const f = Object.fromEntries(fields(feature)),
						pairs = f[2] ? numbers(f[2]) : [],
						tags = {}
			for (let i = 0; i < pairs.length; i += 2) tags[keys[pairs[i]]] = values[pairs[i+1]]
			return {tags, type: f[3], lines: readLines(numbers(f[4]), extent)}
		})
	}
	return tile
}

// protocol buffers: [field number, number | bytes]
function* fields(bytes) {
	const at = {i: 0}
	while (at.i < bytes.length) {
		const key = varint(bytes, at),
					wire = key & 7
		if (wire === 0) yield [key >> 3, varint(bytes, at)]
		else {
			const size = wire === 2 ? varint(bytes, at) : wire === 1 ? 8 : 4
			yield [key >> 3, bytes.subarray(at.i, at.i += size)]
		}
	}
}
function varint(bytes, at) {
	let value = 0, unit = 1, byte
	do {
		byte = bytes[at.i++]
		value += (byte & 127) * unit
		unit *= 128
	} while (byte > 127)
	return value
}
function numbers(bytes) {
	const list = [], at = {i: 0}
	while (at.i < bytes.length) list.push(varint(bytes, at))
	return list
}
const signed = n => n % 2 ? -(n + 1) / 2 : n / 2

function readValue(bytes) {
	const [[id, v]] = fields(bytes)
	if (id === 1) return utf8.decode(v)
	if (id === 2 || id === 3) {
		const view = new DataView(v.buffer, v.byteOffset)
		return id === 2 ? view.getFloat32(0, true) : view.getFloat64(0, true)
	}
	return id === 6 ? signed(v) : id === 7 ? !!v : v
}
function readLines(codes, extent) {
	const lines = []
	let x = 0, y = 0
	for (let i = 0; i < codes.length;) {
		const command = codes[i] & 7,
					count = codes[i++] >> 3
		if (command === 7) lines.at(-1).push(lines.at(-1)[0]) // close the area
		else for (let n = 0; n < count; ++n) {
			x += signed(codes[i++])
			y += signed(codes[i++])
			if (command === 1) lines.push([])
			lines.at(-1).push([x / extent, y / extent])
		}
	}
	return lines
}
