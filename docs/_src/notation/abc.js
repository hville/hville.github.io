/*
	standard ABC (abcnotation.com, version 2.1) <=> a tune, see tune.js
	One melody: the first tune, its first voice, the top note of the chords.
	Where the standard leaves a choice, same reading as the abc2midi program:
	an accidental holds for all octaves until the end of the bar, and Q:120 counts quarter notes
*/
import {
	LETTER, LEVELS, ACCIDENTAL, QUARTER, LOSS,
	alter, whole, fraction, parseKey, parseFraction, finish,
	layout, loudness, shortest, spell, tuplets, withParts, abcLetter, abcAccidental, abcSize
} from './tune.js'

const FIELD = /([A-Za-z+]):(?![|:])([^\n%]*)/y,
			INLINE = /\[([A-Za-z]):([^\]\n]*)\]/y,
			SPACE = /%[^\n]*|[\s`$\\)]|\((?!\d)|\.(?=[(-])|y\d*/y,
			OVERLAY = /&[^|\n]*/y, // a second voice in the same bar
			NAME = /"[^"\n]*"/y,
			GRACE = /\{[^}\n]*\}/y,
			MARK = /!([^!\n|\]]*)!|\+([^+\n|\]]*)\+|[.~H-Wh-w]/y,
			BAR = /\.?(\[\||::|[|:]*\|[|:]*\]?)\s*(\d[\d,-]*)?|\[\s*(\d[\d,-]*)/y,
			LENGTH = /(\d*)(\/*)(\d*)/y,
			NOTE = /(\^\^?|__?|=)?([A-Ga-g])([,']*)/y,
			REST = /[zxZX]/y,
			TUPLET = /\((\d)(?::(\d*))?(?::(\d*))?/y,
			BROKEN = /\s*(>+|<+)/y,
			BAD = /[\^_=][^\sA-Ga-g|]*|[^]/y,
			JUMP = /^(D\.?[CS]|da ?c|dal|segno|coda|fine)/i

export function parse(text) {
	const bad = [], lost = new Map, list = [],
				fields = {bad, lost},
				sharps = new Map // letter => accidental typed earlier in the bar
	let i = 0, unit, key = parseKey('C'), v = LEVELS.mf, body = false, voice, skipping = false,
			last, // the last note, chord or rest
			next = 1, // length of the next note after > or <
			tuplet = {left: 0, by: 1}, tied

	const leaveOut = what => lost.set(what, (lost.get(what) ?? 0) + 1)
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

	// only the first tune
	text = text.replace(/\r\n?/g, '\n').replace(/^%%begin(\w+)[^]*?^%%end\1/gm, '')
	const starts = [...text.matchAll(/^X:/gm)].map( m => m.index )
	for (let k = 1; k < starts.length; ++k) leaveOut(LOSS.tunes)
	if (starts.length > 1) text = text.slice(0, starts[1])

	function field(name, value) {
		value = value.trim()
		const source = `${name}:${value}`
		if (name === 'V' && body) {
			const id = value.split(/\s/)[0]
			voice ??= list.some( n => n.d ) ? '' : id
			skipping = id !== voice
			if (skipping) leaveOut(LOSS.voices)
		}
		if (skipping) return
		if (name === 'K') {
			const k = abcKey(value)
			if (!k) bad.push(source)
			else {
				key = k
				fields.key ??= k
			}
			body = true
		}
		else if (name === 'L') {
			const f = parseFraction(value) ?? (value === '1' ? 1 : null)
			if (!f) return bad.push(source)
			unit = f
		}
		else if (name === 'M') {
			const f = value === 'C' || value === 'C|' ? 1 : value === 'none' || !value ? 0 : parseFraction(value)
			if (f === null) return bad.push(source)
			list.push({meter: f, text: value})
			fields.meter ??= f
			fields.meterText ??= value
		}
		else if (name === 'Q') {
			const m = value.replace(/"[^"]*"/g, '').trim().match(/^(?:([^=]+)=)?\s*(\d+(?:\.\d+)?)$/),
						beat = m && (m[1] ? sum(m[1]) : QUARTER)
			if (fields.tempo) return leaveOut(LOSS.tempos)
			if (!beat || !(m[2] > 0)) return /^"[^"]*"$/.test(value) ? leaveOut(LOSS.names) : bad.push(source)
			fields.tempo = +m[2]
			fields.beat = beat
			fields.tempoText = `${m[1] ? fraction(beat).join('/') + '=' : ''}${m[2]}`
			if (beat === QUARTER) fields.tempoText = m[2]
		}
		else if (name === 'P') {
			if (!body) fields.order = value
			else if (fields.order !== undefined && /^[A-Za-z]/.test(value)) list.push({part: value[0]})
			else list.push({bar: '||'}) // just a label
		}
		else if (name === 'w' || name === 'W') leaveOut(LOSS.lyrics)
		else if (name !== 'V' && name !== 'X' && name !== '+') leaveOut(LOSS.fields)
	}
	const sum = text => text.trim().split(/\s+/).reduce( (sum, f) => sum + (parseFraction(f) ?? NaN), 0 )

	function pitch([, accidental, name, octaves]) {
		const letter = name.toUpperCase(),
					base = 60 + LETTER[letter] + (name === letter ? 0 : 12) + 12 * (octaves.split('\'').length - octaves.split(',').length)
		// a tie carries the accidental over the bar line
		const a = accidental ? ACCIDENTAL[accidental]
			: tied && tied.p - tied.a === base ? tied.a
			: sharps.get(letter) ?? key.extra?.[letter] ?? alter(key.n, letter)
		if (accidental) sharps.set(letter, a)
		return {p: base + a, a}
	}

	// a note, chord or rest, with the length left to read
	function push(note, d = 1) {
		d *= length()
		if (!(d > 0 && d < 1000) || note.p < 0 || note.p > 127) return bad.push(text.slice(i - 3, i).trim())
		d *= unit * next
		next = 1
		if (tuplet.left) {
			--tuplet.left
			d *= tuplet.by
		}
		list.push(last = {...note, d})
		tied = null
		if (note.p !== null && text[i] === '-') {
			++i
			last.tie = true
			tied = last
		}
	}

	function chord() {
		const start = i++, notes = []
		let d, m, tie = false
		while (i < text.length && text[i] !== ']' && text[i] !== '|') {
			if (eat(SPACE)) continue
			if ((m = eat(MARK))) mark(m)
			else if ((m = eat(NOTE))) {
				const note = pitch(m), l = length()
				d ??= l
				if (text[i] === '-') {
					++i
					note.tie = true
				}
				notes.push(note)
			}
			else bad.push(eat(BAD)[0])
		}
		if (text[i] !== ']' || !notes.length) return bad.push(text.slice(start, ++i))
		++i
		if (notes.length > 1) leaveOut(LOSS.chords)
		const top = notes.reduce( (a, b) => b.p > a.p ? b : a )
		tie = top.tie
		push({p: top.p, a: top.a, v}, d)
		if (tie && last) {
			last.tie = true
			tied = last
		}
	}

	function mark([all, m = all[0] === '+' ? all.slice(1, -1) : undefined]) {
		if (m in LEVELS) v = LEVELS[m]
		else leaveOut(JUMP.test(m ?? '') ? LOSS.jumps : LOSS.marks)
	}

	while (i < text.length) {
		let m
		if (lineStart() && (m = eat(FIELD)) || (m = eat(INLINE))) { field(m[1], m[2]); continue }
		if (skipping) { ++i; continue }
		if (eat(SPACE)) continue
		body = true
		unit ??= fields.meter && fields.meter < .75 ? 1/16 : 1/8
		if (eat(OVERLAY)) leaveOut(LOSS.voices)
		else if (eat(NAME)) leaveOut(LOSS.names)
		else if (eat(GRACE)) leaveOut(LOSS.grace)
		else if ((m = eat(BAR))) {
			bar(m[1] ?? '', m[2] ?? m[3])
			if (m[1]) sharps.clear()
		}
		else if ((m = eat(TUPLET))) {
			const p = +m[1], compound = /^\(?(6|9|12)\//.test(fields.meterText ?? ''),
						q = +m[2] || {2: 3, 3: 2, 4: 3, 6: 2, 8: 3}[p] || (compound ? 3 : 2)
			tuplet = {left: +m[3] || p, by: q / p}
		}
		else if ((m = eat(NOTE))) push({...pitch(m), v})
		else if ((m = eat(REST))) {
			if (m[0] < 'a') { // Z4: 4 bars of silence
				const n = Math.min(length(), 100)
				for (let k = 0; k < n; ++k) {
					if (k) list.push({bar: '|'})
					list.push({p: null, v: 0, d: list.findLast( n => n.meter !== undefined )?.meter || 1})
				}
			}
			else push({p: null, v: 0})
		}
		else if (text[i] === '[') chord()
		else if (last && (m = eat(BROKEN))) {
			const short = 2 ** -m[1].length
			last.d *= m[1][0] === '>' ? 2 - short : short
			next = m[1][0] === '>' ? short : 2 - short
		}
		else if ((m = eat(MARK))) mark(m)
		else if (text[i] === '-' && last?.p != null) {
			++i
			last.tie = true
			tied = last
		}
		else if (text[i] === '!') ++i // an old way to end a line
		else bad.push(eat(BAD)[0])
	}

	// all the ways to write a bar line => | || |: :| ::
	function bar(sign, endings = '') {
		const closes = /^\[?\|?:+\|/.test(sign) || sign === '::',
					opens = /\|:+\]?$/.test(sign) || sign === '::',
					ending = endings === '' ? 0 : /^[12]$/.test(endings) ? +endings : 3
		if (/:::|\|::|::\|/.test(sign) || ending === 3) bad.push(sign + endings) // more than two times
		list.push({
			bar: closes ? (opens ? '::' : ':|') : opens ? '|:' : /\|\||[[\]]/.test(sign) ? '||' : sign && '|',
			ending: ending % 3
		})
	}

	fields.key ??= key
	return finish(list, fields)
}

// K:D, K:Ador, and also K:D treble, K:HP, K:D exp ^f ^c, K:Amix ^g
function abcKey(text) {
	const extra = {}, exp = /\bexp\b/.test(text)
	text = text
		.replace(/(\^\^?|__?|=)([A-Ga-g])/g, (_, a, l) => { extra[l.toUpperCase()] = ACCIDENTAL[a]; return '' })
		.replace(/\b(exp|treble|bass|alto|tenor|perc)\S*|\S+=\S+/g, '')
		.trim()
	if (text === 'Hp') text = 'D'
	const key = parseKey(text === 'HP' || exp ? '' : text)
	return key && {...key, extra}
}

// notes of a bar, lengths in the unit of L: => text
// beam: notes shorter than a beat are written together up to this length
function barWriter(key, beam) {
	const loud = loudness()
	return notes => {
		const typed = new Map, // letter => octave and accidental typed last in the bar
					sound = n => {
						if (n.p === null) return 'z'
						const mark = loud(n.v), s = spell(n, key), was = typed.get(s.letter),
									// some programs carry an accidental to all octaves, others to the same octave: write it if in doubt
									clear = was ? was.a === s.a && was.octs.has(s.oct) : s.plain
						if (!clear) typed.set(s.letter, {a: s.a, octs: new Set(was?.a === s.a ? [...was.octs, s.oct] : [s.oct])})
						return (mark && `!${mark}!`) + (clear ? '' : abcAccidental(s.a)) + abcLetter(s)
					}
		let t = 0
		return tuplets(notes).map( run => {
			const by = run.n / run.m
			let out = run.n === 1 ? '' : run.n === 3 && run.notes.length === 3 ? '(3' : `(${run.n}:${run.m}:${run.notes.length}`
			for (let i = 0; i < run.notes.length; ++i) {
				const n = run.notes[i], n2 = run.notes[i + 1], d = n.d * by, d2 = n2 && n2.d * by,
							tie = n => n.tie ? '-' : ''
				if (i && whole(t / beam)) out += ' '
				// long-short pairs: A3/2B/ => A>B
				if (d2 && !n.tie && n.p !== null && n2.p !== null && (Math.abs(d - 3 * d2) < 1e-6 || Math.abs(d2 - 3 * d) < 1e-6)) {
					const half = abcSize((d + d2) / 2)
					if (half.length * 2 + 1 < (abcSize(d) + abcSize(d2)).length) {
						out += sound(n) + half + (d > d2 ? '>' : '<') + sound(n2) + half + tie(n2)
						t += n.d + n2.d
						++i
						continue
					}
				}
				out += sound(n) + abcSize(d) + tie(n)
				t += n.d
			}
			return out
		} ).join(' ')
	}
}

// a tune => the shortest text, repeats and parts included
export function write(tune) {
	const {key, tempo, tempoText, beat, meter, meterText, order} = tune,
				usual = meter && meter < .75 ? 16 : 8
	return shortest([usual, 2, 4, 8, 16, 32].map( n => {
		const text = barWriter(key, n * (/^(6|9|12)\/8/.test(meterText) ? 3/8 : meter === 1 ? 1/2 : 1/4))
		let m = meter ? meterText : ''
		return [
			'X:1',
			order && `P:${order}`,
			m && `M:${m}`,
			n !== usual && `L:1/${n}`,
			tempoText && tempoText !== '120' && `Q:${fraction(beat).join('/')}=${tempo}`,
			`K:${key.text}`
		].filter(Boolean).join('\n') + '\n' + withParts(tune, segs => layout(segs, bar => {
			const change = bar.m === m ? '' : `[M:${bar.m || 'none'}] `
			m = bar.m
			return change + text(bar.notes.map( note => ({...note, d: note.d * n}) ))
		}))
	}))
}
