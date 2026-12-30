# notation

```text
+-----------------------------+
|                             |
|     [insert ascii art]      |
|                             |
+-----------------------------+
```

Type or paste a melody in ABC, the most common text notation online, or in the muse notation, and see it live in the other and in more common ones. Built like the [bwt](../bwt/) page, with the size of each result, to see which notation is the most compact.

**Status:** requirements decided on 2026-12-30, no page yet.

## Goals

* Bring existing music into [muse](../-muse/readme.md) without retyping it
* Compare notations side by side: how each one thinks, and how compact it is
* Never lose something silently: the page lists what a translation left out
* One set of translators, shared with muse

Not goals: a score editor, full support of any format, or sound (muse plays). One melody line, like muse.

## Why ABC

* the largest open collections of tunes as plain text: the abcnotation.com index lists hundreds of thousands, mostly folk
* short, typed on any keyboard, readable without software
* the muse notation comes from it, so most of the reader exists
* MusicXML and MIDI are as common, but they are files, not text to type or paste

## The page

1. **Examples**, a dropdown as in montecode3: a few complete tunes, then links to free collections
2. **ABC**: a text box
3. **muse**: a text box, with a link that opens the tune in muse, to play it
4. **Messages**: what was not understood, what was left out (chords, grace notes, lyrics, other voices)
5. **Other notations**, one block each, to read and copy

Both boxes can be edited. Typing in one rewrites the other and all the results. The URL saves the text of the last box typed in, exactly as typed, and which box it was.

### Notations

The same bars, *E F G, then G A G F E C* from Frère Jacques:

| Notation | Text | Used for |
|---|---|---|
| ABC | `E2F2 G4\|GAGF E2C2` | folk tunes |
| muse | `E F G2 \| [GA] [GF] E C` | muse |
| Note names | `E4 F4 G4 …` in English, `mi3 fa3 sol3 …` in French | learning |
| LilyPond | `e'4 f'4 g'2 g'8 a'8 g'8 f'8 e'4 c'4` | engraved scores |
| Strudel / Tidal | `e4 f4 g4@2 [g4 a4] [g4 f4] e4 c4` | live coding |
| MML | `o4 l4 e f g2 g8 a8 g8 f8 e c` | game music |
| RTTTL | `d=4,o=4,b=120:e,f,2g,8g,8a,8g,8f,e,c` | ringtones, buzzers |
| MIDI | file to download | everything else |

Middle C is C4 in English and do3 in French.

### Repeats

A repeat typed in the tune stays a repeat wherever the notation has one. The page does not look for repeats that were not typed.

| Notation | A bar played twice | Two endings, parts |
|---|---|---|
| ABC, muse | `\|:CDEC:\|` | kept |
| Note names | `\|: C4 D4 E4 C4 :\|` | endings kept, parts written out |
| LilyPond | `\repeat volta 2 { c'4 d' e' c' }` | endings kept, parts written out |
| Strudel / Tidal | `[c4 d4 e4 c4]@4!2` | written out |
| MML | `[c d e c]2` | written out |
| RTTTL, MIDI | none | written out |

MML has dialects, and some have no loops or write them another way. To choose and name one on the page.

### Character count

Next to each title, as in bwt: the number of characters and the percentage of the ABC count, e.g. `33 / 39 = 85%` for Frère Jacques in muse.

* counted on the text the page writes, the shortest it can, spaces included. MIDI counts bytes
* same rule for ABC and muse: a typed box shows the count of its shortest form, so that titles, comments and chord names don't distort the comparison

## Existing music

* **Built in**: about 10 short tunes in the public domain, typed for this page. They also show one ABC feature each: a key, 3/4 or 6/8, a triplet, a pickup, repeats with two endings
* **Links out**: open the site, copy the ABC, paste it here

No search inside the page: abcnotation.com refuses automated requests. The Session accepts them from any web page, but see its terms.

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

Simplifications:

* chord => its top note, as in the MIDI import of muse
* several tunes pasted => the first one. Several voices => the first one
* grace notes, lyrics, chord names, decorations => left out, and listed

## Shared code

Every reader makes the same description of the tune, and every writer starts from it. A new format needs one reader or one writer, never one per pair.

The description is the tune as written: notes (pitch, length, intensity), bar lines, repeats, endings and parts, with the key, meter and tempo. The muse reader already builds it, then plays it out into a plain list of notes, which is all muse needs. So:

* notations with repeats are written from the tune as written
* notations without, and muse itself, use the notes as played

One folder, `docs/_src/notation/`, used by both pages:

* `muse.js`, `midi.js`: moved from `-muse/`. The muse reader also returns the tune as written, and the writer accepts it, repeats included. Nothing changes on the muse page
* `abc.js`: new, reads and writes standard ABC
* one small file for each other notation, writing only

Checks:

* ABC => muse => ABC, and back: the same notes and the same repeats
* ABC => MIDI => notes: the same notes as played
* each notation, with its repeats played out, has the same notes
* the 1,034 Nottingham tunes are read without a crash, and every message is explained

## Later

* MusicXML file to download, for MuseScore and other editors
* sheet music: the abcjs library draws it from ABC (MIT licence, 0.5 MB, 150 KB compressed). A new dependency
* find repeats that were not typed, e.g. in a MIDI import
