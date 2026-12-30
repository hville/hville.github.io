// a tune => names of the notes: C4 D4 in English, do3 ré3 in French (the same octave of middle C)
import {layout, spell} from './tune.js'

const FRENCH = {C:'do', D:'ré', E:'mi', F:'fa', G:'sol', A:'la', B:'si'},
			SIGNS = ['♭♭', '♭', '', '♯', '♯♯']

export function write(tune, lang = 'en') {
	const fr = lang === 'fr',
				name = n => {
					if (n.p === null) return '–'
					const {letter, a, oct} = spell(n, tune.key)
					return (fr ? FRENCH[letter] : letter) + SIGNS[a + 2] + (oct + (fr ? 3 : 4))
				}
	return {
		text: layout(tune.segs, bar => bar.notes.filter( n => !n.more ).map(name).join(' ') || '…'),
		missing: ['lengths', 'loudness', 'tempo']
	}
}
