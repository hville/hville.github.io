// a tune => Strudel mini-notation (strudel.cc). <a b c>*4 plays 4 steps per cycle, and a cycle lasts 2 seconds unless told otherwise
import {fraction, grouped, loops, quarters, shortest, spell} from './tune.js'

const SIGNS = ['bb', 'b', '', '#', '##'],
			round = x => +x.toFixed(4)

export function write(tune) {
	const name = n => {
					if (n.p === null) return '~'
					const {letter, a, oct} = spell(n, tune.key)
					return letter.toLowerCase() + SIGNS[a + 2] + (oct + 4)
				},
				size = d => Math.abs(d - 1) < 1e-6 ? '' : `@${round(d)}`,
				list = (notes, n) => grouped(notes.map( note => ({...note, d: note.d * n}) )).map( ({notes, size: d, shares}) => (shares
					? `[${notes.map( (note, k) => name(note) + size(shares[k]) ).join(' ')}]`
					: name(notes[0])) + size(d) ).join(' '),
				segs = loops(tune)
	if (!segs.length) return {text: '', missing: []}
	return {
		// a step is 1/n of a whole note
		text: shortest([4, 8, 16].map( n => {
			const [a, b] = fraction(quarters(tune) / 120 * n)
			return `<${segs.map( ({notes, times}) => times === 1 ? list(notes, n)
				: `[[${list(notes, n)}]!2]${size(notes.reduce( (sum, note) => sum + note.d * n * 2, 0 ))}` ).join('\n')}>*${b === 1 ? a : round(a / b)}`
		})),
		missing: ['loudness', 'endings']
	}
}
