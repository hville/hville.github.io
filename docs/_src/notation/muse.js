/*
	muse text <=> notes, see docs/-muse/notation.md
	a note is {p: MIDI pitch or null for a silence, d: duration in beats, v: intensity 0-127}
*/
import {
	LETTER, LEVELS, ACCIDENTAL, QUARTER, LOSS,
	mod12, semi, alter, parseKey, parseFraction, finish,
	cutBars, grouped, layout, loudness, shortest, spell, withParts, abcLetter, abcAccidental, abcSize
} from './tune.js'

const FIELD = /([A-Za-z]):(?![|:])([^\n%]*)/y,
			INLINE = /\[([A-Za-z]):([^\]\n]*)\]/y,
			SKIP = /%[^\n]*|"[^"\n]*"|\{[^}\n]*\}|\((?!\d)|[)\s.~HLMOPSTuv]|\\(?=\s|$)/y,
			LOUD = /!([^!\n]*)!/y,
			BAR = /(:\|+:|::|\|+:|:\|\]?|\|\]|\[\||\|\|?)(\d?)|\[(\d)/y,
			LENGTH = /(\d*)(\/*)(\d*)/y,
			NOTE = /(\^\^?|__?|=)?([A-Ga-g])([,']*)|([zx])/y,
			BAD = /\([\d:]+|[^\sA-Ga-gzx|[\]:!"{%]+|[^]/y

// text => a tune, see finish() in tune.js. raw: the notes before the ties and ringing silences are joined
export function parse(text) {
	const bad = [],
				list = [], // the tune as written: notes, bar lines and part names
				lost = new Map,
				fields = {bad, lost}
	let i = 0, unit = QUARTER, key = parseKey('C'), v = LEVELS.mf, voice, skipping = false

	const eat = re => {
		re.lastIndex = i
		const m = re.exec(text)
		if (m) i = re.lastIndex
		return m
	}
	const leaveOut = what => lost.set(what, (lost.get(what) ?? 0) + 1)
	const lineStart = () => !text.slice(text.lastIndexOf('\n', i - 1) + 1, i).trim()
	const length = () => {
		const [, a, slashes, b] = eat(LENGTH)
		return (a === '' ? 1 : +a) / (b === '' ? 2 ** slashes.length : slashes ? b * 2 ** (slashes.length - 1) : 1)
	}

	function field(name, value) {
		value = value.trim()
		const source = `${name}:${value}`
		if (name === 'V') {
			const id = value.split(/\s/)[0]
			voice ??= id
			skipping = id !== voice
			if (skipping && list.some( n => n.d )) leaveOut(LOSS.voices)
		}
		if (skipping && list.some( n => n.d )) return // before the first note, voices are only being listed
		if (name === 'K') {
			const k = parseKey(value)
			if (!k) return bad.push(source)
			key = k
			fields.key ??= k
			if (skipping && !list.some( n => n.d )) { // end of the list of voices
				skipping = false
				voice = undefined
			}
		}
		else if (name === 'L') {
			const f = parseFraction(value)
			if (!f) return bad.push(source)
			unit = f
		}
		else if (name === 'M') {
			const f = value === 'C' || value === 'C|' ? 1 : value === 'none' ? 0 : parseFraction(value)
			if (f === null) return bad.push(source)
			list.push({meter: f, text: value})
			fields.meter ??= f
			fields.meterText ??= value
		}
		else if (name === 'Q') { // one tempo for the whole tune
			const m = value.replace(/"[^"]*"/g, '').trim().match(/^(?:([^=]+)=)?\s*(\d+(?:\.\d+)?)$/),
						beat = m && (m[1] ? parseFraction(m[1]) : QUARTER)
			if (!beat || !(m[2] > 0) || fields.tempo) return bad.push(source)
			fields.tempo = +m[2]
			fields.beat = beat
			fields.tempoText = value
		}
		else if (name === 'P') {
			if (fields.order === undefined && value.length > 1 && !list.some( n => n.d )) fields.order = value
			else if (/^[A-Za-z]$/.test(value)) list.push({part: value})
			else bad.push(source)
		}
		else if (name !== 'V' && name !== 'X') leaveOut(name === 'w' || name === 'W' ? LOSS.lyrics : LOSS.fields)
	}

	// one note, silence or group => added to the list, false if there is none here
	function sound(to) {
		const start = i, m = eat(NOTE)
		if (m) {
			const d = length()
			if (!(d > 0 && d < 1000)) return bad.push(text.slice(start, i))
			if (m[4]) return to.push({p: null, d: d * unit, v: 0, ring: m[4] === 'x'})
			const letter = m[2].toUpperCase(),
						a = m[1] ? ACCIDENTAL[m[1]] : alter(key.n, letter),
						p = 60 + LETTER[letter] + (m[2] === letter ? 0 : 12) + a + 12 * (m[3].split('\'').length - m[3].split(',').length)
			return p < 0 || p > 127 ? bad.push(text.slice(start, i)) : to.push({p, d: d * unit, v, a})
		}
		if (text[i] !== '[') return false
		++i
		const inside = []
		while (i < text.length && text[i] !== ']') if (!common(inside)) {
			const m = eat(INLINE) ?? eat(BAR) ?? eat(BAD) // not allowed in a group
			bad.push(m[0])
		}
		if (text[i] !== ']') return bad.push(text.slice(start).trim().slice(0, 12))
		++i
		const d = length() * unit, sum = inside.reduce( (sum, n) => sum + n.d, 0 )
		if (!(sum > 0 && d > 0 && d < 1000)) return bad.push(text.slice(start, i))
		for (const n of inside) to.push({...n, d: n.d / sum * d})
		return true
	}

	// what can be inside or outside of a group
	function common(to) {
		const skip = eat(SKIP)?.[0]
		if (skip) {
			if (skip[0] === '{') leaveOut(LOSS.grace)
			else if (skip[0] === '"') leaveOut(LOSS.names)
			else if (/[~(.A-Za-z]/.test(skip)) leaveOut(LOSS.marks)
			return true
		}
		const loud = eat(LOUD)
		if (loud) {
			if (loud[1] in LEVELS) v = LEVELS[loud[1]]
			else leaveOut(LOSS.marks)
			return true
		}
		if (text[i] === '-' && to.at(-1)?.p != null) {
			++i
			return to.at(-1).tie = true
		}
		INLINE.lastIndex = BAR.lastIndex = i
		return !INLINE.test(text) && !BAR.test(text) && sound(to)
	}

	while (i < text.length) {
		let m
		if (lineStart() && (m = eat(FIELD)) || (m = eat(INLINE))) field(m[1], m[2])
		else if (skipping) ++i
		else if ((m = eat(BAR))) list.push({bar: m[1] ?? '', ending: +(m[2] || m[3] || 0)})
		else if (!common(list)) bad.push(eat(BAD)[0])
	}

	fields.key ??= key
	return finish(list, fields)
}

// scale text => names of the allowed pitch classes, as typed: Map(0-11 => 'Bb')
export function parseScale(text) {
	const names = new Map, bad = []
	for (const tok of text.split(/[\s,]+/).filter(Boolean)) {
		if (!/^[A-Ga-g][#b]*$/.test(tok)) bad.push(tok)
		else {
			const name = tok[0].toUpperCase() + tok.slice(1), pc = mod12(semi(name))
			if (!names.has(pc)) names.set(pc, name)
		}
	}
	return {names, bad}
}

/*
	notes => the shortest text that parse() reads back
	tune: {key, beat, meter, pickup, tempoText, meterText} as given by parse()
	names: Map(pitch class => name), to choose between D# and Eb outside of the key
*/
export function toText(notes, {key = parseKey('C'), beat = QUARTER, meter = 0, pickup = 0, tempoText, meterText} = {}, names = new Map) {
	const unit = beat / QUARTER, // plain letters per beat
				bars = cutBars(notes.map( n => ({p: n.p, v: n.v, d: n.d * unit}) ), meter / QUARTER, pickup / QUARTER),
				text = barWriter(key, names)
	return head({key, meter, meterText, tempoText}) + bars.map(text).join(' | ')
}

const head = ({key, meter, meterText, tempoText}, unit = QUARTER) => [
	key.n || key.tonic ? `K:${key.text}` : '',
	meter && meterText ? `M:${meterText}` : '',
	unit === QUARTER ? '' : `L:1/${1 / unit}`,
	tempoText && tempoText !== '120' ? `Q:${tempoText}` : ''
].filter(Boolean).map( f => f + '\n' ).join('')

// notes of a bar, lengths in plain letters => text
function barWriter(key, names) {
	const loud = loudness(),
				sound = n => {
					if (n.p === null) return 'z'
					const mark = loud(n.v), s = spell(n, key, names)
					return (mark && `!${mark}!`) + (s.plain ? '' : abcAccidental(s.a)) + abcLetter(s)
				}
	return notes => grouped(notes).map( ({notes, size, shares}) => (shares
		? `[${notes.map( (n, k) => sound(n) + (shares[k] === 1 ? '' : shares[k]) ).join('')}]`
		: sound(notes[0])) + abcSize(size) + (notes.at(-1).tie ? '-' : '') ).join(' ')
}

// a tune => the shortest text, repeats and parts included
export const write = tune => shortest([4, 8, 16].map( n => {
	const text = barWriter(tune.key)
	let m = tune.meterText ?? ''
	return head(tune, 1 / n) + (tune.order ? `P:${tune.order}\n` : '') + withParts(tune, segs => layout(segs, bar => {
		const change = bar.m === m ? '' : `[M:${bar.m || 'none'}] `
		m = bar.m
		return change + text(bar.notes.map( note => ({...note, d: note.d * n}) ))
	}))
}))
