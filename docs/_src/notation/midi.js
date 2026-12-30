/*
	MIDI FILES (format 1.0)
*/
export function readMidi(buf) {
	const d = new DataView(buf),
				id = i => String.fromCharCode(d.getUint8(i), d.getUint8(i + 1), d.getUint8(i + 2), d.getUint8(i + 3)),
				div = d.getUint16(12),
				voices = new Map, // 'track:channel' => notes
				MAJOR = 'Cb Gb Db Ab Eb Bb F C G D A E B F# C#'.split(' '),
				MINOR = 'Abm Ebm Bbm Fm Cm Gm Dm Am Em Bm F#m C#m G#m D#m A#m'.split(' ')
	if (id(0) !== 'MThd' || div & 0x8000) throw Error('unsupported file')
	let i = 8 + d.getUint32(4), bpm, key
	const vlq = () => {
		let v = 0, b
		do { b = d.getUint8(i++); v = v * 128 + (b & 127) } while (b & 128)
		return v
	}
	for (let trk = 0; i + 8 <= d.byteLength; ++trk) {
		const end = i + 8 + d.getUint32(i + 4), isTrack = id(i) === 'MTrk', open = new Map // 'channel:pitch' => note still on
		let t = 0, status = 0
		i += 8
		while (isTrack && i < end) {
			t += vlq()
			if (d.getUint8(i) & 0x80) status = d.getUint8(i++)
			if (status === 0xFF) { // meta event, 0x51 is the tempo, 0x59 the key
				const type = d.getUint8(i++), len = vlq()
				if (type === 0x51) bpm ??= 6e7 / (d.getUint8(i) * 65536 + d.getUint16(i + 1))
				if (type === 0x59) key ??= (d.getUint8(i + 1) ? MINOR : MAJOR)[d.getInt8(i) + 7]
				i += len
			} else if (status >= 0xF0) {
				const len = vlq()
				i += len
			} else {
				const kind = status >> 4, ch = status & 15, key = `${trk}:${ch}`,
							p = d.getUint8(i++),
							v = kind === 0xC || kind === 0xD ? 0 : d.getUint8(i++)
				if (kind === 8 || kind === 9) {
					if (open.has(`${ch}:${p}`)) open.get(`${ch}:${p}`).end = t
					open.delete(`${ch}:${p}`)
				}
				if (kind === 9 && v && ch !== 9) { // channel 10 is for drums
					const note = {t, p, v, end: Infinity}
					open.set(`${ch}:${p}`, note)
					if (!voices.has(key)) voices.set(key, [])
					voices.get(key).push(note)
				}
			}
		}
		for (const note of open.values()) note.end = t
		i = end
	}
	// first voice, top note of the chords, on a grid of 1/24 beat
	const all = (voices.values().next().value ?? []).sort( (a, b) => a.t - b.t || b.p - a.p ),
				mono = all.filter( (n, i) => !i || n.t !== all[i - 1].t ),
				q = t => Math.round(t / div * 24),
				notes = []
	let at = q(mono[0]?.t ?? 0)
	mono.forEach( (n, i) => {
		const start = q(n.t), end = q(Math.min(n.end, mono[i + 1]?.t ?? Infinity))
		if (end <= start) return
		if (start > at) notes.push({p: null, d: (start - at) / 24, v: 0})
		notes.push({p: n.p, d: (end - start) / 24, v: n.v})
		at = end
	})
	return {notes, bpm, key}
}

export function writeMidi(notes, bpm) {
	const div = 480,
				vlq = n => { const b = [n & 127]; while (n >>= 7) b.unshift(n & 127 | 128); return b },
				u32 = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255],
				ev = [0, 0xFF, 0x51, 3, ...u32(Math.round(6e7 / bpm)).slice(1)]
	let wait = 0, t = 0, at = 0
	for (const n of notes) {
		const d = Math.round((t += n.d) * div) - at // from the start, so that triplets don't drift
		at += d
		if (n.p === null) wait += d
		else {
			ev.push(...vlq(wait), 0x90, n.p, n.v, ...vlq(d), 0x80, n.p, 0)
			wait = 0
		}
	}
	ev.push(...vlq(wait), 0xFF, 0x2F, 0)
	return new Uint8Array([0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, div >> 8, div & 255, 0x4D, 0x54, 0x72, 0x6B, ...u32(ev.length), ...ev])
}
