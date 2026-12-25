/*
	muse text <=> notes, see notation.md
	a note is {p: MIDI pitch or null for a silence, d: duration in beats, v: intensity 0-127}
*/
export const LETTER = {C:0, D:2, E:4, F:5, G:7, A:9, B:11},
			SHARP = 'C C# D D# E F F# G G# A A# B'.split(' '),
			FLAT = 'C Db D Eb E F Gb G Ab A Bb B'.split(' ')

const LEVELS = {ppp:16, pp:32, p:48, mp:64, mf:80, f:96, ff:112, fff:127},
			MARKS = Object.keys(LEVELS),
			MODES = {'':0, maj:0, ion:0, m:-3, min:-3, aeo:-3, mix:-1, dor:-2, phr:-4, lyd:1, loc:-5},
			FIFTHS = {F:-1, C:0, G:1, D:2, A:3, E:4, B:5},
			ACCIDENTAL = {'^':1, '^^':2, _:-1, __:-2, '=':0},
			QUARTER = 1/4, // a whole note is 1
			MAX = 10000, // notes, or beats: a few nested repeats could otherwise freeze the page
			EPS = 1e-6

const mod12 = x => (x % 12 + 12) % 12,
			// semitones from C of a name like F# or Bb
			semi = name => LETTER[name[0].toUpperCase()] + name.slice(1).split('#').length - name.slice(1).split('b').length,
			// sharps (or flats if negative) that a key with n sharps puts on a letter
			alter = (n, letter) => Math.floor((n + 6 - 'FCGDAEB'.indexOf(letter)) / 7)

// 'F#m' => {n: number of sharps, tonic: 0-11, text}
export function parseKey(text) {
	const m = text.match(/^([A-G])([#b]?)\s*([a-z]*)/i)
	if (/^(none)?$/.test(text)) return {n: 0, tonic: 0, text: 'C'}
	if (!m) return
	// a lone capital M is major in some tunes, a lone small m is minor
	const mode = m[3] === 'M' ? '' : m[3].toLowerCase().slice(0, 3),
				name = m[1].toUpperCase() + m[2],
				known = mode in MODES
	if (!known && !text.includes('=')) return // K:D clef=bass is fine
	return {
		n: FIFTHS[name[0]] + (m[2] === '#' ? 7 : m[2] ? -7 : 0) + (known ? MODES[mode] : 0),
		tonic: mod12(semi(name)),
		text: name + (known ? m[3] : '')
	}
}

function parseFraction(text) {
	const m = text.match(/^\s*\(?(\d+(?:\s*\+\s*\d+)*)\)?\s*\/\s*(\d+)\s*$/),
				x = m && m[1].split('+').reduce( (sum, n) => sum + +n, 0 ) / m[2]
	return x > 0 && x < Infinity ? x : null
}

const FIELD = /([A-Za-z]):(?![|:])([^\n%]*)/y,
			INLINE = /\[([A-Za-z]):([^\]\n]*)\]/y,
			SKIP = /%[^\n]*|"[^"\n]*"|\{[^}\n]*\}|\((?!\d)|[)\s.~HLMOPSTuv]|\\(?=\s|$)/y,
			LOUD = /!([^!\n]*)!/y,
			BAR = /(:\|+:|::|\|+:|:\|\]?|\|\]|\[\||\|\|?)(\d?)|\[(\d)/y,
			LENGTH = /(\d*)(\/*)(\d*)/y,
			NOTE = /(\^\^?|__?|=)?([A-Ga-g])([,']*)|([zx])/y,
			BAD = /\([\d:]+|[^\sA-Ga-gzx|[\]:!"{%]+|[^]/y

/*
	text => {
		notes, raw: [the same before the ties and ringing silences are joined],
		bad: [unknown text], bars: [numbers of the bars with a wrong length],
		key, tempo, meter, beat, pickup
	}
	beat, meter and pickup are fractions of a whole note
*/
export function parse(text) {
	const bad = [],
				list = [], // the tune as written: notes, bar lines and part names
				fields = {}
	let i = 0, unit = QUARTER, key = parseKey('C'), v = LEVELS.mf, voice, skipping = false, order

	const eat = re => {
		re.lastIndex = i
		const m = re.exec(text)
		if (m) i = re.lastIndex
		return m
	}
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
		}
		if (skipping) return
		if (name === 'K') {
			const k = parseKey(value)
			if (!k) return bad.push(source)
			key = k
			fields.key ??= k
		}
		else if (name === 'L') {
			const f = parseFraction(value)
			if (!f) return bad.push(source)
			unit = f
		}
		else if (name === 'M') {
			const f = value === 'C' || value === 'C|' ? 1 : value === 'none' ? 0 : parseFraction(value)
			if (f === null) return bad.push(source)
			list.push({meter: f})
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
			if (order === undefined && value.length > 1 && !list.some( n => n.d )) order = value
			else if (/^[A-Za-z]$/.test(value)) list.push({part: value})
			else bad.push(source)
		}
	}

	// one note, silence or group => added to the list, false if there is none here
	function sound(to) {
		const start = i, m = eat(NOTE)
		if (m) {
			const d = length()
			if (!(d > 0 && d < 1000)) return bad.push(text.slice(start, i))
			if (m[4]) return to.push({p: null, d: d * unit, v: 0, ring: m[4] === 'x'})
			const letter = m[2].toUpperCase(),
						p = 60 + LETTER[letter] + (m[2] === letter ? 0 : 12) + (m[1] ? ACCIDENTAL[m[1]] : alter(key.n, letter))
							+ 12 * (m[3].split('\'').length - m[3].split(',').length)
			return p < 0 || p > 127 ? bad.push(text.slice(start, i)) : to.push({p, d: d * unit, v})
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
		if (eat(SKIP)) return true
		const loud = eat(LOUD)
		if (loud) {
			v = LEVELS[loud[1]] ?? v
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

	const beat = fields.beat ?? QUARTER,
				{bars, pickup} = checkBars(list),
				raw = play(list, order, bad).map( n => ({...n, d: n.d / beat}) )
	return {
		raw, notes: join(raw), bad, bars, pickup, beat,
		key: fields.key ?? key, tempo: fields.tempo ?? 120, tempoText: fields.tempoText,
		meter: fields.meter ?? 0, meterText: fields.meterText
	}
}

// bars of the wrong length, numbered from 1 as written
// the first and last bars can have any length, and a bar next to a repeat sign can be short
function checkBars(list) {
	const all = []
	let sum = 0, meter = 0, left = '', used = 0
	for (const n of [...list, {bar: 'end'}]) {
		if (n.meter !== undefined) meter = n.meter
		else if (n.d) { sum += n.d; ++used }
		else if (n.bar !== undefined) {
			if (used) all.push({sum, meter, loose: /[:\]]|\|\|/.test(`${left} ${n.bar}`) || !!n.ending})
			if (used || n.bar) left = n.bar
			sum = used = 0
		}
	}
	return {
		pickup: all.length > 1 && all[0].meter && all[0].sum < all[0].meter - EPS ? all[0].sum : 0,
		bars: all.map( (b, i) => ({...b, i: i + 1}) ).slice(1, -1)
			.filter( b => b.meter && Math.abs(b.sum - b.meter) > EPS && !(b.loose && b.sum < b.meter) )
			.map( b => b.i )
	}
}

// the tune as written => the notes as played, with repeats and parts
function play(list, order, bad) {
	const parts = new Map([['', []]])
	let at = parts.get('')
	for (const n of list) {
		if (!n.part) at.push(n)
		else {
			if (!parts.has(n.part)) parts.set(n.part, [])
			at = parts.get(n.part)
		}
	}
	const out = []
	let full = false, time = 0
	const add = notes => {
		time += notes.reduce( (sum, n) => sum + n.d, 0 )
		if (out.length + notes.length > MAX || time > MAX * QUARTER) full = true
		else out.push(...notes)
	}
	const flat = [...parts].map( ([name, part]) => [name, repeat(part, bad)] ), byName = new Map(flat)
	if (order === undefined) for (const [, notes] of flat) add(notes)
	else {
		add(byName.get(''))
		let i = 0
		const group = () => { // A(AB)3 => names in order
			const names = []
			while (i < order.length && order[i] !== ')') {
				const c = order[i++]
				let some = []
				if (c === '(') {
					some = group()
					++i
				}
				else if (byName.has(c) && c) some = [c]
				else if (!/[\s.]/.test(c)) bad.push(`P:${c}`)
				const times = order.slice(i).match(/^\d*/)[0]
				i += times.length
				for (let k = 0; k < (times || 1) && names.length < MAX; ++k) names.push(...some.slice(0, MAX))
			}
			return names
		}
		for (const name of group()) if (!full) add(byName.get(name))
	}
	if (full) bad.push(`> ${MAX}`)
	return out
}

function repeat(list, bad) {
	const out = []
	let from = 0, pass = 1, open = false
	for (let i = 0; i < list.length; ++i) {
		const n = list[i]
		if (n.d) out.push(n)
		if (n.bar === undefined) continue
		if (n.bar[0] === ':') { // end of a repeat
			if (pass === 1) {
				pass = 2
				i = from - 1
				continue
			}
			pass = 1
			open = false
			from = i + 1
		}
		if (n.bar.length > 1 && n.bar.at(-1) === ':') { // start of a repeat
			from = i + 1
			open = true
		}
		else if (/^(\|\||\|\]|\[\|)$/.test(n.bar) && !open && pass === 1) from = i + 1
		if (n.ending === 1 && pass === 2) { // second time: jump to the other ending
			const j = list.findIndex( (m, j) => j > i && m.ending === 2 )
			if (j < 0) bad.push('|1')
			else i = j
			pass = 1
			open = false
			from = i + 1
		}
		else if (n.ending > 2) bad.push(`[${n.ending}`)
	}
	return out
}

// ties and ringing silences make the note before longer
export function join(list) {
	const out = []
	for (const {p, d, v, tie, ring} of list) {
		const last = out.at(-1)
		if (last && (ring ? last.p !== null : last.tie && last.p === p)) {
			last.d += d
			last.tie = tie
		}
		else out.push({p, d, v, tie})
	}
	return out.map( ({p, d, v}) => ({p, d, v}) )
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
	const head = [
					key.n || key.tonic ? `K:${key.text}` : '',
					meter && meterText ? `M:${meterText}` : '',
					tempoText && tempoText !== '120' ? `Q:${tempoText}` : ''
				].filter(Boolean).map( f => f + '\n' ).join(''),
				unit = beat / QUARTER, // plain letters per beat
				bar = meter / QUARTER,
				first = pickup / QUARTER || bar
	let mark = 'mf'

	const name = p => {
		const pc = mod12(p),
					inKey = Object.keys(LETTER).find( l => mod12(LETTER[l] + alter(key.n, l)) === pc ),
					full = names.get(pc) ?? (key.n < 0 ? FLAT : SHARP)[pc],
					letter = inKey ?? full[0],
					a = inKey ? alter(key.n, inKey) : semi(full) - LETTER[letter],
					oct = (p - a - LETTER[letter]) / 12 - 5 // 0 is the octave of middle C
		return (inKey ? '' : ['__', '_', '=', '^', '^^'][a + 2])
			+ (oct > 0 ? letter.toLowerCase() + "'".repeat(oct - 1) : letter + ','.repeat(-oct))
	}
	const loud = v => {
		const m = MARKS.reduce( (best, m) => Math.abs(LEVELS[m] - v) < Math.abs(LEVELS[best] - v) ? m : best )
		return m === mark ? '' : `!${mark = m}!`
	}
	const sound = n => n.p === null ? 'z' : loud(n.v) + name(n.p)
	const size = d => {
		const [a, b] = fraction(d)
		return (a === 1 ? '' : a) + (b === 1 ? '' : b === 2 ? '/' : '/' + b)
	}

	// cut the notes at the bar lines
	const cut = []
	let t = 0, next = first || Infinity
	for (const n of notes) {
		let d = n.d * unit
		while (d > EPS) {
			const part = t + d > next + EPS ? next - t : d
			d -= part
			t += part
			const end = t > next - EPS
			cut.push({p: n.p, v: n.v, d: part, tie: d > EPS && n.p !== null, end})
			if (end) next += bar
		}
	}

	// notes that fill 1 or 2 beats together make a group
	const out = []
	for (let i = 0; i < cut.length;) {
		let j = i, sum = 0
		do sum += cut[j].d
		while (!cut[j++].end && j < cut.length && !whole(sum) && sum < 2)
		const shares = j - i > 1 && whole(sum) && Math.round(sum) <= 2 && toShares(cut.slice(i, j).map( n => n.d ))
		if (!shares) j = i + 1
		const last = cut[j - 1], tie = last.tie ? '-' : ''
		out.push(shares
			? `[${cut.slice(i, j).map( (n, k) => sound(n) + (shares[k] === 1 ? '' : shares[k]) ).join('')}]${size(sum)}${tie}`
			: sound(cut[i]) + size(cut[i].d) + tie)
		if (last.end && j < cut.length) out.push('|')
		i = j
	}
	return head + out.join(' ')
}

const whole = x => Math.abs(x - Math.round(x)) < EPS

function toShares(ds) {
	for (let b = 1; b <= 48; ++b) if (ds.every( d => whole(d * b) )) {
		const ns = ds.map( d => Math.round(d * b) ),
					gcd = ns.reduce( function f(a, b) { return b ? f(b, a % b) : a } )
		return ns.map( n => n / gcd )
	}
}

function fraction(x) {
	for (let b = 1; b < 1000; ++b) if (whole(x * b)) return [Math.round(x * b), b]
	return [Math.round(x * 1000), 1000]
}
