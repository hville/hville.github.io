// a tune => MML, in the MCK dialect used for game music: [ ]2 plays twice, ^ makes a note longer, + and - are sharp and flat
import {fraction, has, loops, quarters, shortest, spell, whole} from './tune.js'

const SIGNS = ['--', '-', '', '+', '++']

// length as a fraction of a whole note => 4 a quarter, 4. dotted, 4^16 a quarter and a sixteenth
function length(d, usual) {
	const [a, b] = fraction(d), out = []
	for (let rest = a; rest > 0;) { // the longest piece 1/n that leaves a whole number of 1/b
		let j = Math.min(rest, b)
		while (b % j) --j
		const dot = j % 2 === 0 && rest >= j * 1.5
		rest -= dot ? j * 1.5 : j
		out.push((b / j === usual && !out.length ? '' : b / j) + (dot ? '.' : ''))
	}
	return out.join('^')
}

export function write(tune) {
	const loud = has.loudness(tune), segs = loops(tune)
	if (!segs.length) return {text: '', missing: []}
	return {
		text: shortest([4, 8, 16, 2, 12].map( usual => {
			let octave, level
			const list = notes => notes.map( n => {
				const d = length(n.d, usual)
				if (n.p === null) return 'r' + d
				const s = spell(n, tune.key), o = s.oct + 4, v = Math.round(n.v / 127 * 15),
							text = (loud && v !== level ? `v${v} ` : '') + (o === octave ? '' : `o${o} `) + s.letter.toLowerCase() + SIGNS[s.a + 2] + d
				octave = o
				level = v
				return text
			} ).join(' ')
			return `t${Math.round(quarters(tune))} l${usual} ` + segs.map( ({notes, times}) => {
				if (times === 1) return list(notes)
				octave = level = undefined // the second time starts from the end of the first
				return `[${list(notes)}]2`
			} ).join('\n')
		})),
		missing: ['key', 'endings']
	}
}
