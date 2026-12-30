/*
	a tune => RTTTL ringtone. The format only has octaves 4 to 7, lengths from 1 to 1/32 with one dot, no ties and no repeats:
	the tune moves by whole octaves if needed, and the note starts are rounded to 1/32
*/
import {SHARP, played, quarters} from './tune.js'

const LENGTHS = [[48, 1, '.'], [32, 1, ''], [24, 2, '.'], [16, 2, ''], [12, 4, '.'], [8, 4, ''], [6, 8, '.'], [4, 8, ''], [3, 16, '.'], [2, 16, ''], [1, 32, '']], // in 1/32
			GRID = 32,
			often = list => { // the value found most often
				const count = new Map
				for (const x of list) count.set(x, (count.get(x) ?? 0) + 1)
				return [...count].sort( (a, b) => b[1] - a[1] )[0]?.[0]
			}

export function write(tune) {
	const notes = played(tune), pitches = notes.filter( n => n.p !== null ).map( n => n.p )
	if (!pitches.length) return {text: '', missing: []}
	const oct = p => Math.floor(p / 12) - 1,
				low = oct(pitches.reduce( (a, b) => Math.min(a, b) )), high = oct(pitches.reduce( (a, b) => Math.max(a, b) )),
				up = low < 4 ? 4 - low : high > 7 ? Math.max(7 - high, 4 - low) : 0,
				out = [] // [length, name, octave, dot]
	let t = 0, at = 0, rounded = false
	for (const n of notes) {
		t += n.d * GRID
		let d = Math.round(t) - at, name = n.p === null ? 'p' : SHARP[n.p % 12].toLowerCase()
		if (Math.abs(Math.round(t) - t) > 1e-6) rounded = true
		if (d < 1 && n.p !== null) d = 1 // very short, but not skipped: the next one is shorter
		if (d < 1) continue
		at += d
		while (d > 0) { // what doesn't fit in one length is a silence
			const [x, size, dot] = LENGTHS.find( ([x]) => x <= d )
			out.push([size, name, name === 'p' ? '' : oct(n.p) + up, dot])
			d -= x
			if (d && name !== 'p') rounded = true
			name = 'p'
		}
	}
	const d = often(out.map( n => n[0] )), o = often(out.map( n => n[2] ).filter(Boolean))
	return {
		text: `tune:d=${d},o=${o},b=${Math.round(quarters(tune))}:` + out.map( ([size, name, octave, dot]) =>
			(size === d ? '' : size) + name + (octave === o ? '' : octave) + dot ).join(','),
		missing: ['loudness', 'key', 'repeats'],
		rounded, up, high: high + up > 7
	}
}
