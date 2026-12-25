/*
	NOTES => CONTOURS (the "DAC")
	The notes make a staircase. Each jump of the staircase is spread over time by a low-pass filter
	(Lanczos-2 windowed sinc): the curve leaves early, arrives late and slightly overshoots.
	width = 0 keeps the staircase. To test another interpolation, change STEP or contour().
*/
import {join} from './notation.js'

const STEP = (() => { // response of the filter to a jump from 0 to 1, for x in [-1, 1] filter widths
	const n = 512, sinc = x => x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1, a = new Float64Array(2 * n + 1)
	for (let i = 1; i <= 2 * n; ++i) {
		const x = (i - .5) / n - 1
		a[i] = a[i - 1] + sinc(2 * x) * sinc(x)
	}
	return a.map( y => y / a[2 * n] )
})()

function step(x) {
	if (x <= -1) return 0
	if (x >= 1) return 1
	const i = (x + 1) * 512, j = Math.floor(i)
	return STEP[j] + (i - j) * (STEP[j + 1] - STEP[j])
}

// number of items with item.t <= t, in a list sorted by t
function count(list, t) {
	let lo = 0, hi = list.length
	while (lo < hi) {
		const mid = (lo + hi) >> 1
		if (list[mid].t <= t) lo = mid + 1
		else hi = mid
	}
	return lo
}

// staircase starting at y0 with jumps [{t, dy}] => smooth function of t
function contour(y0, jumps, width) {
	const sums = [y0]
	for (const j of jumps) sums.push(sums.at(-1) + j.dy)
	return t => {
		let i = count(jumps, t - width), y = sums[i]
		for (; i < jumps.length && jumps[i].t < t + width; ++i) y += jumps[i].dy * step((t - jumps[i].t) / width)
		return y
	}
}

// a silence has no pitch: the pitch contour is made on a time axis without the silences (u)
// the intensity contour keeps them, as 0
export function contours(notes, width) {
	const segs = [], pitchJumps = [], levelJumps = []
	let t = 0, u = 0, p, v
	for (const n of notes) {
		if (n.p !== null) {
			if (p !== undefined && n.p !== p) pitchJumps.push({t: u, dy: n.p - p})
			p = n.p
		}
		if (v !== undefined && n.v !== v) levelJumps.push({t, dy: n.v - v})
		v = n.v
		segs.push({t, u, p: n.p, v: n.v})
		t += n.d
		if (n.p !== null) u += n.d
	}
	const first = segs.find( s => s.p !== null ),
				pitchU = contour(first?.p ?? 60, pitchJumps, width),
				seg = t => segs[Math.max(0, count(segs, t) - 1)]
	return {
		total: t,
		seg, // the original note at time t
		pitch: t => { const s = seg(t); return pitchU(s.p === null ? s.u : s.u + t - s.t) },
		level: contour(segs[0]?.v ?? 0, levelJumps, width)
	}
}

/*
	CONTOURS => NOTES (the "ADC")
	The rhythm says when each new note starts and how long it lasts. The contours, read in the middle
	of the note, say which note and how loud.
	scale: Set of allowed pitch classes, or null to keep the notes of the melody
	pattern: notes of the rhythm box (before join), or null to keep the rhythm of the melody
	steps: dithering steps per beat, or 0
*/
export function convert(notes, curves, {scale, pattern, steps}) {
	if (!scale && !pattern && !steps) return notes
	const pcs = scale ?? new Set(notes.filter( n => n.p !== null ).map( n => n.p % 12 )),
				levels = Array.from({length: 128}, (_, p) => p).filter( p => pcs.has(p % 12) ),
				closest = x => levels.reduce( (best, l) => Math.abs(l - x) < Math.abs(best - x) ? l : best ),
				out = []
	let t = 0, error = 0
	for (const slot of pattern ? tile(pattern, curves.total) : notes) {
		const mid = t + slot.d / 2, start = t,
					source = curves.seg(mid),
					// every note of the melody stays when its rhythm does, even if smoothing makes it very soft
					v = Math.round(Math.min(127, Math.max(pattern ? 0 : 1, curves.level(mid))))
		t += slot.d
		if (slot.p === null || !v || !scale && source.p === null) out.push({p: null, d: slot.d, v: 0})
		else if (!steps) out.push({p: scale ? closest(curves.pitch(mid)) : source.p, d: slot.d, v})
		else {
			// error diffusion: what a step misses is added to the next one
			const n = Math.max(1, Math.round(slot.d * steps)), d = slot.d / n
			let last, same
			for (let i = 0; i < n; ++i) {
				const x = curves.pitch(start + (i + .5) * d) + error, p = closest(x)
				error = x - p
				if (last?.p === p) last.d = slot.d * ++same / n
				else {
					out.push(last = {p, d, v})
					same = 1
				}
			}
		}
	}
	return out
}

// the pattern again and again, the last one is cut at the end of the melody
function tile(pattern, total) {
	const ends = [], out = []
	for (const n of pattern) ends.push((ends.at(-1) ?? 0) + n.d)
	let t = 0
	for (let i = 0; t < total - 1e-6; ++i) {
		const k = i % pattern.length, n = pattern[k]
		out.push({...n, d: Math.min(n.d, total - t)})
		// from the number of patterns, so that small rounding errors don't add up
		t = (i - k) / pattern.length * ends.at(-1) + ends[k]
	}
	return join(out)
}
