// a tune => LilyPond (lilypond.org), absolute octaves: c' is middle C
import {EPS, fraction, loudness, spell, tuplets} from './tune.js'

const SIGNS = ['eses', 'es', '', 'is', 'isis'],
			MODES = {m:'minor', min:'minor', aeo:'aeolian', mix:'mixolydian', dor:'dorian', phr:'phrygian', lyd:'lydian', loc:'locrian', ion:'ionian'},
			// lengths that one note can have: 1 2 4 8… with 0 to 2 dots
			LENGTHS = [1, 2, 4, 8, 16, 32, 64, 128].flatMap( n => [[1.75 / n, `${n}..`], [1.5 / n, `${n}.`], [1 / n, `${n}`]] ).sort( (a, b) => b[0] - a[0] )

export function write(tune) {
	const {key, meter, meterText, tempoText, beat, tempo, pickup} = tune,
				loud = loudness(),
				[, name, sign, mode] = key.text.match(/^(.)([#b]?)(.*)$/),
				time = m => ` \\time ${{C: '4/4', 'C|': '2/2'}[m] ?? m.replace(/[()\s]/g, '').replace(/^[\d+]+/, n => n.split('+').reduce( (a, b) => +a + +b ))}`
	let size = '', m = meter ? meterText : ''

	const pitch = n => {
		if (n.p === null) return 'r'
		const {letter, a, oct} = spell(n, key)
		return letter.toLowerCase() + SIGNS[a + 2] + (oct < -1 ? ','.repeat(-1 - oct) : '\''.repeat(oct + 1))
	}
	const length = text => text === size ? '' : size = text // the length is only written when it changes
	const note = (n, by, loose) => {
		const mark = n.p === null || n.more ? '' : loud(n.v), one = pitch(n), out = []
		if (loose) { // e.g. 1/4*2/3
			const [a, b] = fraction(n.d)
			out.push(one + length(`1*${a}/${b}`))
		}
		else for (let d = n.d * by; d > EPS;) {
			const [x, text] = LENGTHS.find( ([x]) => x < d + EPS ) ?? [d, '128']
			d -= x
			out.push(one + length(text))
		}
		if (mark) out[0] += `\\${mark}`
		return out.join(n.p === null ? ' ' : '~ ') + (n.tie ? '~' : '')
	}
	const line = bars => bars.map( (bar, i) => {
		const change = bar.m === m || !bar.m ? '' : time(m = bar.m).trim() + ' '
		return change + tuplets(bar.notes).map( run => {
			const notes = run.notes.map( n => note(n, run.n / run.m, run.loose) ).join(' ')
			return run.n === 1 ? notes : `\\tuplet ${run.n}/${run.m} { ${notes} }`
		} ).join(' ') + (i === bars.length - 1 ? '' : bar.strong ? ' \\bar "||"' : ' |')
	} ).join('\n')

	const partial = pickup ? fraction(pickup) : null,
				head = [
					key.n || key.tonic ? `\\key ${pitch({p: 48 + key.tonic, a: sign ? (sign === '#' ? 1 : -1) : 0})} \\${MODES[mode.toLowerCase().slice(0, 3)] ?? 'major'}` : '',
					m && m !== 'C' ? time(m).trim() : '',
					tempoText ? `\\tempo ${LENGTHS.find( ([x]) => Math.abs(x - beat) < EPS )?.[1] ?? 4} = ${Math.round(LENGTHS.some( ([x]) => Math.abs(x - beat) < EPS ) ? tempo : tempo * beat * 4)}` : '',
					partial ? `\\partial 1*${partial.join('/')}` : ''
				].filter(Boolean).map( h => h + '\n' ).join(''),
				body = tune.segs.map( ({bars, times, ends}) => times === 1 ? line(bars)
					: `\\repeat volta 2 { ${line(bars)} }` + (ends ? `\n\\alternative { { ${line(ends[0])} } { ${line(ends[1])} } }` : '') ).join('\n')
	return {text: body && `{\n${head}${body}\n}`, missing: []}
}
