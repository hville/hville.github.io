// Free OpenStreetMap services: no key, no account. Both ask for light use: one request per tap, never while panning.
import {query} from './interest.js'

const overpass = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'],
			nominatim = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q='

// everything of interest in a box [south, west, north, east]. The next server is tried when one is busy
export async function getArea(box) {
	let error
	for (const url of overpass) try {
		const res = await fetch(url, {
			method: 'POST', body: new URLSearchParams({data: query(box)}), signal: AbortSignal.timeout(30000)
		})
		if (!res.ok) throw Error(`${ url } ${ res.status }`)
		const {elements, remark} = await res.json()
		if (remark?.includes('error')) throw Error(remark) // out of time or memory: partial answer
		return elements
	} catch (e) { error = e }
	throw error
}

// 'little italy, montreal' => {lat, lon} | undefined
export async function findPlace(text) {
	const res = await fetch(nominatim + encodeURIComponent(text), {signal: AbortSignal.timeout(15000)})
	if (!res.ok) throw Error(`${ nominatim } ${ res.status }`)
	const [hit] = await res.json()
	return hit && {lat: +hit.lat, lon: +hit.lon}
}
