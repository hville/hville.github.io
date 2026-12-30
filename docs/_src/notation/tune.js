/*
	What the notations share: names of notes, keys, bars, repeats, and the tune as written

	a reader makes a tune with finish(), a writer starts from it. A tune is {
		notes: as played, repeats included [{p: MIDI pitch or null for a silence, d: duration in beats, v: intensity 0-127}],
		segs: as written, see segments()
		parts, order: the same, by named part, if the tune has a play order such as P:ABA
		key, tempo, tempoText, beat, meter, meterText, pickup: beat, meter and pickup are fractions of a whole note
		bad: [unknown text], bars: [numbers of the bars with a wrong length], lost: Map(what was left out => how many)
	}
*/
export const LETTER = {C:0, D:2, E:4, F:5, G:7, A:9, B:11},
			SHARP = 'C C# D D# E F F# G G# A A# B'.split(' '),
			FLAT = 'C Db D Eb E F Gb G Ab A Bb B'.split(' ')

export const LEVELS = {ppp:16, pp:32, p:48, mp:64, mf:80, f:96, ff:112, fff:127},
			MARKS = Object.keys(LEVELS),
			MODES = {'':0, maj:0, ion:0, m:-3, min:-3, aeo:-3, mix:-1, dor:-2, phr:-4, lyd:1, loc:-5},
			FIFTHS = {F:-1, C:0, G:1, D:2, A:3, E:4, B:5},
			ACCIDENTAL = {'^':1, '^^':2, _:-1, __:-2, '=':0},
			QUARTER = 1/4, // a whole note is 1
			MAX = 10000, // notes, or beats: a few nested repeats could otherwise freeze the page
			EPS = 1e-6

// what a reader can leave out
export const LOSS = {
	chords: 'chords', // only the top note is kept
	names: 'names', // chord names and text
	grace: 'grace',
	marks: 'marks', // ornaments, slurs, other marks
	jumps: 'jumps', // D.C., D.S., coda
	lyrics: 'lyrics',
	voices: 'voices',
	tunes: 'tunes',
	tempos: 'tempos', // tempo changes
	fields: 'fields' // title and other information
}

export const mod12 = x => (x % 12 + 12) % 12,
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

export function parseFraction(text) {
	const m = text.match(/^\s*\(?(\d+(?:\s*\+\s*\d+)*)\)?\s*\/\s*(\d+)\s*$/),
				x = m && m[1].split('+').reduce( (sum, n) => sum + +n, 0 ) / m[2]
	return x > 0 && x < Infinity ? x : null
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
	let from = 0, pass = 1, open = false, second = false // second: in a second ending, where :| only closes it
	for (let i = 0; i < list.length; ++i) {
		const n = list[i]
		if (n.d) out.push(n)
		if (n.bar === undefined) continue
		if (n.bar[0] === ':') { // end of a repeat
			if (pass === 1 && !second) {
				pass = 2
				i = from - 1
				continue
			}
			pass = 1
			open = second = false
			from = i + 1
		}
		if (n.bar.length > 1 && n.bar.at(-1) === ':') { // start of a repeat
			second = false
			from = i + 1
			open = true
		}
		else if (/^(\|\||\|\]|\[\|)$/.test(n.bar) && !open && pass === 1) {
			second = false
			from = i + 1
		}
		if (n.ending === 1 && pass === 2) { // second time: jump to the other ending
			const j = list.findIndex( (m, j) => j > i && m.ending === 2 )
			if (j < 0) bad.push('|1')
			else {
				i = j
				second = true
			}
			pass = 1
			open = false
			from = i + 1
		}
		else if (n.ending > 2) bad.push(`[${n.ending}`)
	}
	return out
}

// ties and ringing silences make the note before longer
export const join = list => joined(list).map( ({p, d, v}) => ({p, d, v}) )

function joined(list) {
	const out = []
	for (const n of list) {
		const last = out.at(-1)
		if (last && (n.ring ? last.p !== null : last.tie && last.p === n.p)) {
			last.d += n.d
			last.tie = n.tie
		}
		else out.push({...n})
	}
	return out
}

// the list made by a reader => a tune
export function finish(list, {order, bad, lost, key, tempo, tempoText, beat = QUARTER, meter = 0, meterText}) {
	// without a play order, part names are only labels: play in the order written
	if (order === undefined) list = list.map( (n, i) => n.part ? {part: `${i}`} : n )
	const {bars, pickup} = checkBars(list),
				raw = play(list, order, bad).map( n => ({...n, d: n.d / beat}) ),
				tune = {raw, notes: join(raw), bad, lost, bars, pickup, beat, key, tempo: tempo ?? 120, tempoText, meter, meterText}
	return Object.assign(tune, segments(list, order, tune))
}

/*
	THE TUNE AS WRITTEN
	segs: [{bars, times: 1 or 2, ends: null or [bars of the first ending, bars of the second]}]
	bars: [{notes, m: meter as text, strong: true if it ends with a double bar}]
	notes: [{p, d, v, a: semitones that the accidental or the key adds to the letter, tie: goes on in the next note, more: goes on from the one before}]
	here d is a fraction of a whole note
*/
function segments(list, order, tune) {
	const parts = [{name: '', list: []}]
	let m = '', last, bars = false, at = parts[0]
	for (const n of list) {
		if (n.meter !== undefined) { m = n.meter ? n.text : ''; continue }
		if (n.part) {
			at = parts.find( p => p.name === n.part )
			if (!at) parts.push(at = {name: n.part, list: []})
		}
		if (!n.d) {
			bars ||= n.bar !== undefined
			at.list.push(n)
			continue
		}
		const note = {p: n.p, d: n.d, v: n.v, a: n.a, tie: n.tie, m}
		if (n.ring && last && last.p !== null) { // a ringing silence is the same as a tied note
			last.tie = true
			Object.assign(note, {p: last.p, v: last.v, a: last.a})
		}
		if (last) {
			last.tie = !!last.tie && last.p === note.p && note.p !== null
			note.more = last.tie
		}
		at.list.push(last = note)
	}
	if (last) last.tie = false
	const all = parts.map( ({name, list}) => ({name, segs: repeats(list)}) ).filter( p => p.name || p.segs.length ),
				byName = name => all.find( p => p.name === name )?.segs ?? [],
				names = order === undefined ? all.map( p => p.name ) : ['', ...expand(order)],
				segs = names.flatMap(byName)
	// no bar lines typed, or something that can't be written back (e.g. a tie that depends on the repeat): the notes as played
	if ((!bars && tune.meter) || !same(joined(unroll(segs)), tune.notes, tune.beat)) return {segs: written(tune)}
	return order === undefined || all.length < 2 ? {segs} : {segs, parts: all, order}
}

const unroll = segs => segs.flatMap( ({bars, times, ends}) =>
	(ends ? [bars, ends[0], bars, ends[1]] : Array(times).fill(bars)).flat().flatMap( b => b.notes ) )

const same = (list, notes, beat) => list.length === notes.length
	&& list.every( (n, i) => n.p === notes[i].p && n.v === notes[i].v && Math.abs(n.d - notes[i].d * beat) < EPS )

function expand(order) { // A(AB)3 => names in order. play() reports the errors
	let text = order.replace(/[^\w()]/g, '')
	for (let k = 0; k < 20 && /[()\d]/.test(text) && text.length < 1000; ++k) text = text
		.replace(/([A-Za-z])(\d+)/g, (_, c, n) => c.repeat(Math.min(n, 1000)) )
		.replace(/\(([A-Za-z]*)\)(\d*)/g, (_, c, n) => c.repeat(Math.min(n || 1, 1000)) )
	return text.split('')
}

// the notes as played, cut at the bar lines, without repeats
function written({raw, beat, meter, meterText, pickup}) {
	const bars = cutBars(joined(raw).map( n => ({...n, d: n.d * beat}) ), meter, pickup)
	return bars.length ? [{bars: bars.map( notes => ({notes, m: meter ? meterText : ''}) ), times: 1, ends: null}] : []
}

export function cutBars(notes, bar, first) {
	const bars = [[]]
	let t = 0, next = first || bar || Infinity
	for (const n of notes) {
		let d = n.d, more = false
		while (d > EPS) {
			const part = t + d > next + EPS ? next - t : d
			d -= part
			t += part
			const tie = d > EPS && n.p !== null
			bars.at(-1).push({p: n.p, a: n.a, v: n.v, d: part, tie, more})
			more = tie
			if (t > next - EPS) {
				next += bar
				bars.push([])
			}
		}
	}
	return bars.filter( b => b.length )
}

// same reading of the repeat signs as repeat()
function repeats(list) {
	const segs = []
	let bars = [], notes = [], first = null, second = null, open = false
	const endBar = strong => {
		if (notes.length) bars.push({notes: ties(notes), m: notes[0].m, strong})
		notes = []
	}
	const flush = (times, ends = null) => {
		if (second) second.ends[1] = bars
		else if (bars.length || ends) segs.push({bars, times, ends})
		second = null
		bars = []
	}
	for (let i = 0; i < list.length; ++i) {
		const n = list[i]
		if (n.d) { notes.push(n); continue }
		if (n.bar === undefined) continue
		const strong = /^(\|\||\|\]|\[\|)$/.test(n.bar)
		endBar(strong)
		if (n.bar[0] === ':' && second) flush(1) // only closes the second ending
		else if (n.bar[0] === ':') {
			const j = first ? list.findIndex( (m, j) => j >= i && m.ending === 2 ) : -1
			if (j >= 0) {
				const one = bars
				bars = first
				flush(2, [one, []])
				second = segs.at(-1)
				i = j
			}
			else {
				bars = [...first ?? [], ...bars]
				flush(2)
			}
			first = null
			open = false
			if (j > -1) continue
		}
		if (n.bar.length > 1 && n.bar.at(-1) === ':') {
			bars = [...first ?? [], ...bars]
			first = null
			flush(1)
			open = true
		}
		else if (strong && !open) {
			bars = [...first ?? [], ...bars]
			first = null
			flush(1)
		}
		if (n.ending === 1 && !first && !second) {
			first = bars
			bars = []
		}
	}
	endBar(false)
	bars = [...first ?? [], ...bars]
	flush(1)
	return segs
}

// tied notes of the same bar => one note
function ties(notes) {
	const out = []
	for (const n of notes) {
		const last = out.at(-1)
		if (last?.tie) {
			last.d += n.d
			last.tie = n.tie
		}
		else out.push({...n})
	}
	return out
}

/*
	WRITERS
*/
// the bars of a tune with their repeat signs. text: bar => text
export function layout(segs, text) {
	const line = bars => bars.map( (b, i) =>
		text(b) + (i === bars.length - 1 ? '' : (b.strong ? ' ||' : ' |') + (i % 4 === 3 ? '\n' : ' ')) ).join('')
	let out = ''
	for (const [i, {bars, times, ends}] of segs.entries()) {
		const last = segs[i - 1], closed = last?.times === 2 && !last.ends, repeat = times === 2
		if (last) out += closed ? (repeat ? '\n::' : ' :|\n') : repeat ? '\n|:' : ' ||\n'
		else if (repeat) out += '|:'
		out += (repeat ? ' ' : '') + line(bars)
		if (ends) out += ` |1 ${line(ends[0])} :|2 ${line(ends[1])}`
	}
	return out + (segs.at(-1)?.times === 2 && !segs.at(-1).ends ? ' :|' : '')
}

const isField = line => /^[A-Za-z]:(?![|:])/.test(line)

// without the spaces and line breaks that can be left out
export function compact(text) {
	let out = ''
	for (const line of text.split('\n')) {
		if (isField(line)) out += (out && out.at(-1) !== '\n' ? '\n' : '') + line + '\n'
		else out += line.replace(/\s/g, '')
	}
	return out
}

export const shortest = texts => texts.reduce( (a, b) => compact(b).length < compact(a).length ? b : a )

// parts and their order, or everything in one go. body: segs => text
export const withParts = ({segs, parts, order}, body) => !parts ? body(segs)
	: parts.map( p => (p.name ? `P:${p.name}\n` : '') + body(p.segs) ).join('\n')

// dynamics marks: v => name of the mark, or '' if it is the same as before
export function loudness() {
	let mark = 'mf'
	return v => {
		const m = MARKS.reduce( (best, m) => Math.abs(LEVELS[m] - v) < Math.abs(LEVELS[best] - v) ? m : best )
		return m === mark ? '' : mark = m
	}
}

/*
	the letter of a pitch, with the accidental of the source if known
	=> {letter, a: semitones added to the letter, plain: the key already adds them, oct: 0 is the octave of middle C}
*/
export function spell({p, a}, key, names) {
	const pc = mod12(p), letters = Object.keys(LETTER)
	let letter = a === undefined ? undefined : letters.find( l => LETTER[l] === mod12(p - a) )
	if (!letter) {
		letter = letters.find( l => mod12(LETTER[l] + alter(key.n, l)) === pc )
		if (letter) a = alter(key.n, letter)
		else {
			const full = names?.get(pc) ?? (key.n < 0 ? FLAT : SHARP)[pc]
			letter = full[0]
			a = semi(full) - LETTER[letter]
		}
	}
	return {letter, a, plain: a === alter(key.n, letter), oct: (p - a - LETTER[letter]) / 12 - 5}
}

// ABC and muse: C, C c c'
export const abcLetter = ({letter, oct}) => oct > 0 ? letter.toLowerCase() + "'".repeat(oct - 1) : letter + ','.repeat(-oct)
export const abcAccidental = a => ['__', '_', '=', '^', '^^'][a + 2]
export function abcSize(d) {
	const [a, b] = fraction(d)
	return (a === 1 ? '' : a) + (b === 1 ? '' : b === 2 ? '/' : '/' + b)
}

/*
	notes that fill 1 or 2 units together make a group
	=> [{notes, size: length in units, shares: null for a single note, or the share of each note}]
*/
export function grouped(notes) {
	const out = []
	for (let i = 0; i < notes.length;) {
		let j = i, sum = 0
		do sum += notes[j++].d
		while (j < notes.length && !whole(sum) && sum < 2)
		const shares = j - i > 1 && whole(sum) && Math.round(sum) <= 2 ? toShares(notes.slice(i, j).map( n => n.d )) : null
		if (!shares) j = i + 1
		out.push({notes: notes.slice(i, j), size: shares ? sum : notes[i].d, shares: shares || null})
		i = j
	}
	return out
}

/*
	notes of a bar => runs of the same tuplet [{notes, n, m}]: n in the time of m, 1 and 1 outside of a tuplet
	loose: a length that no full tuplet explains
*/
export function tuplets(notes) {
	const out = [],
				odd = d => { let b = fraction(d)[1]; while (b % 2 === 0) b /= 2; return b }
	for (let i = 0; i < notes.length;) {
		let n = odd(notes[i].d), j = i + 1, sum = notes[i].d
		if (n > 1) {
			while (j < notes.length && odd(sum) > 1) {
				const k = odd(notes[j].d)
				if (n % k) n *= k
				sum += notes[j++].d
			}
			if (odd(sum) > 1 || n > 9) {
				out.push({notes: [notes[i++]], n: 1, m: 1, loose: true})
				continue
			}
		}
		const last = out.at(-1)
		if (n === 1 && last?.n === 1 && !last.loose) last.notes.push(notes[i])
		else out.push({notes: notes.slice(i, j), n, m: 2 ** Math.floor(Math.log2(n)), loose: false})
		i = j
	}
	return out
}

// true if a note is held from one segment into the next: loops can't write that
const heldOver = segs => segs.some( ({bars, ends}) =>
	[bars, ...ends ?? []].some( part => part.at(-1)?.notes.at(-1).tie || part[0]?.notes[0].more ) )

// notations with loops but no endings: [{notes, times}], the endings are written out
export function loops(tune) {
	const notes = bars => joined(bars.flatMap( b => b.notes ))
	if (heldOver(tune.segs)) return [{notes: played(tune), times: 1}]
	return tune.segs.flatMap( ({bars, times, ends}) => ends
		? [{notes: notes([...bars, ...ends[0], ...bars, ...ends[1]]), times: 1}]
		: [{notes: notes(bars), times}] ).filter( s => s.notes.length )
}

// the notes as played, lengths in fractions of a whole note, with their accidentals
export const played = ({raw, beat}) => joined(raw).map( n => ({...n, d: n.d * beat}) )

/*
	LENGTHS
*/
export const whole = x => Math.abs(x - Math.round(x)) < EPS

function toShares(ds) {
	for (let b = 1; b <= 48; ++b) if (ds.every( d => whole(d * b) )) {
		const ns = ds.map( d => Math.round(d * b) ),
					gcd = ns.reduce( function f(a, b) { return b ? f(b, a % b) : a } )
		return ns.map( n => n / gcd )
	}
}

export function fraction(x) {
	for (let b = 1; b < 1000; ++b) if (whole(x * b)) return [Math.round(x * b), b]
	return [Math.round(x * 1000), 1000]
}

// what a notation leaves out => shown under it, if the tune has it. The rest is always true for that notation
export const has = {
	loudness: tune => tune.notes.some( n => n.p !== null && n.v !== LEVELS.mf ),
	tempo: tune => !!tune.tempoText,
	key: tune => !!(tune.key.n || tune.key.tonic),
	repeats: tune => tune.segs.some( s => s.times === 2 ),
	endings: tune => tune.segs.some( s => s.ends )
}

// quarter notes per minute
export const quarters = tune => tune.tempo * tune.beat * 4
