# notation

```text
+-----------------------------+
|                             |
|     [insert ascii art]      |
|                             |
+-----------------------------+
```

Type or paste a melody in ABC, the most common text notation online, and see it live in the muse notation and in other common ones. Built like the [bwt](../bwt/) page: one box to type in, the results below.

**Status:** requirements being discussed, no page yet. Lines marked *(proposed)* are not decided.

## Goals

* Bring existing music into [muse](../-muse/readme.md) without retyping it
* Compare notations side by side, and learn how each one thinks
* Never lose something silently: the page lists what a translation left out
* One set of translators, shared with muse

Not a goal: a score editor, or full support of any format. One melody line, like muse.

## Why ABC as the input

* the largest open collections of tunes as plain text: the abcnotation.com index lists hundreds of thousands, mostly folk
* short, typed on any keyboard, readable without software
* the muse notation comes from it, so most of the reader exists
* MusicXML and MIDI are as common, but they are files, not text to type or paste

## The page

1. **Examples**, a dropdown as in montecode3: a few complete tunes, then links to free collections
2. **ABC**: the text box, saved in the URL as typed
3. **Messages**: what was not understood, what was left out (chords, grace notes, lyrics, other voices)
4. **muse**: the result, with a link that opens it in muse
5. **Other notations**, one block each

The same bar, *E F G, then G A G F E C* from Frère Jacques:

| Notation | Text | Used for | Version |
|---|---|---|---|
| ABC | `E2F2 G4\|GAGF E2C2` | folk tunes | input |
| muse | `E F G2 \| [GA] [GF] E C` | muse | v1 |
| Note names | `E4 F4 G4 …` in English, `mi3 fa3 sol3 …` in French | learning | v1 *(proposed)* |
| LilyPond | `e'4 f'4 g'2 g'8 a'8 g'8 f'8 e'4 c'4` | engraved scores | v1 *(proposed)* |
| Strudel / Tidal | `e4 f4 g4@2 [g4 a4] [g4 f4] e4 c4` | live coding | v1 *(proposed)* |
| MML | `o4 l4 e f g2 g8 a8 g8 f8 e c` | game music | v1 *(proposed)* |
| RTTTL | `d=4,o=4,b=120:e,f,2g,8g,8a,8g,8f,e,c` | ringtones, buzzers | v1 *(proposed)* |
| MIDI | file to download | everything else | v1 *(proposed)* |
| MusicXML | file to download | MuseScore and other editors | later |
| Sheet music | picture | reading | later, see questions |

Middle C is C4 in English and do3 in French.

## Existing music

* **Built in** *(proposed)*: about 10 short tunes in the public domain, typed for this page. They also show one ABC feature each: a key, 3/4 or 6/8, a triplet, a pickup, repeats with two endings
* **Links out** *(proposed)*: open the site, copy the ABC, paste it here

Collections checked on 2026-12-30:

| Collection | Content | Terms | Use here |
|---|---|---|---|
| [abcnotation.com](https://abcnotation.com) | index of hundreds of thousands of tunes | differ by tune | link |
| [The Session](https://thesession.org) | Irish tunes | open, but bans any use with AI language models | link only: never load its data in an AI coding session |
| [Nottingham](https://abc.sourceforge.net/NMD/) | about 1,000 British and American folk tunes | none stated | link, and tests outside the repo |
| [O'Neill's](https://trillian.mit.edu/~jc/music/book/ONeills/) | Irish tunes, book from the 1900s | book in the public domain, transcriptions GPL | link |
| [OpenScore Lieder](https://github.com/OpenScore/Lieder) | over 1,200 songs with piano | CC0 | not ABC, not one melody: no |

## Reading standard ABC

muse reads its own shorter version of ABC, and would misread a copied tune, sometimes without an error. The new reader follows ABC 2.1 where the two differ:

| | Standard ABC | muse |
|---|---|---|
| length of a plain letter | 1/8, or 1/16 in a short meter such as 2/4 | 1/4 |
| `^F` | until the end of the bar | that note only |
| triplets, dotted pairs | `(3abc`, `a>b` | `[abc]`, `[a3b]` |
| `[CEG]` | a chord | three short notes |
| `x` | a rest | lets the note ring |

How often it matters, in the 1,034 Nottingham tunes: 37% have no `L:`, 40% have accidentals, 14% have triplets, 2% have chords, 79% have repeats, 38% have parts.

Simplifications *(proposed)*:

* chord => its top note, as in the MIDI import of muse
* several tunes pasted => the first one. Several voices => the first one
* grace notes, lyrics, chord names, decorations => left out, and listed
* repeats and parts => written out in full, in the order played

## Shared code

Every reader makes the same list of notes, and every writer starts from it. This is the list muse already uses (pitch, length, intensity), with the key, meter and tempo. A new format needs one reader or one writer, never one per pair.

One folder, `docs/_src/notation/`, used by both pages *(proposed)*:

* `muse.js`, `midi.js`: moved from `-muse/`, same behaviour
* `abc.js`: new, reads and writes standard ABC
* one small file for each other notation, writing only

Checks:

* ABC => muse => ABC, and ABC => MIDI => notes: the same notes come back
* the 1,034 Nottingham tunes are read without a crash, and every message is explained

## Open questions

* [ ] which notations in v1? Proposed: those marked v1 above
* [ ] one way only (ABC in), or can any box be edited? Proposed: one way first, as in bwt. The muse and MIDI readers exist already, so they can become inputs later
* [ ] examples: built-in tunes and links, or also a search inside the page? Proposed: no search. abcnotation.com refuses automated requests. The Session allows searches from any web page, but its ban on AI tools means that part would have to be written and tested without one
* [ ] repeats: written out in full, or kept as `|: :|`? Proposed: in full. Keeping them needs a richer list of notes, in muse too
* [ ] sheet music: the abcjs library draws it from ABC (MIT licence, 0.5 MB, 150 KB compressed). It is a new dependency. Proposed: after v1
* [ ] sound: a play button here, or only through the link to muse? Proposed: only through muse
