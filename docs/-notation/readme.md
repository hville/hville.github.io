# notation

```text
+-----------------------------+
|                             |
|     [insert ascii art]      |
|                             |
+-----------------------------+
```

Type or paste a melody in ABC, the most common text notation online, or in the muse notation, and see it live in the other and in more common ones. Built like the [bwt](../bwt/) page, with the size of each result, to see which notation is the most compact.

**Status:** first version built on 2026-12-30, still a draft.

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
| Strudel | `<e4 f4 g4@2 [g4 a4] [g4 f4] e4 c4>*4` | live coding |
| MML | `t120 l4 o4 e f g2 g8 a8 g8 f8 e c` | game music |
| RTTTL | `tune:d=4,o=4,b=120:e,f,2g,8g,8a,8g,8f,e,c` | ringtones, buzzers |
| MIDI | file to download | everything else |

Middle C is C4 in English and do3 in French.

### Repeats

A repeat typed in the tune stays a repeat wherever the notation has one. The page does not look for repeats that were not typed.

| Notation | A bar played twice | Two endings, parts |
|---|---|---|
| ABC, muse | `\|:CDEC:\|` | kept |
| Note names | `\|: C4 D4 E4 C4 :\|` | endings kept, parts written out |
| LilyPond | `\repeat volta 2 { c'4 d' e' c' }` | endings kept, parts written out |
| Strudel | `[[c4 d4 e4 c4]!2]@8` | written out |
| MML | `[c d e c]2` | written out |
| RTTTL, MIDI | none | written out |

MML has dialects, and some have no loops or write them another way. This is the MCK one, used for game music.

### Character count

Next to each title, as in bwt: the number of characters and the percentage of the ABC count, e.g. `33 / 47 = 70%` for Frère Jacques in muse. ABC needs two lines more than muse, `X:1` and `K:C`, or other programs may refuse it.

* counted on the text the page writes, the shortest it can, without the spaces that can be left out (ABC, muse, MML). MIDI counts bytes
* same rule for ABC and muse: a typed box shows the count of its shortest form, so that titles, comments and chord names don't distort the comparison

## Existing music

* **Built in**: 11 short tunes in the public domain, typed for this page. They also show one ABC feature each: a key, 3/4 or 6/8, a triplet, a pickup, repeats with two endings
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

muse reads its own shorter version of ABC, and would misread a copied tune, sometimes without an error. The ABC reader follows ABC 2.1 where the two differ:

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
* jumps such as D.C. => not played, and listed
* more than two passes (`|::`, `|1,3`) => played twice, and listed as not understood

Where the standard leaves a choice, the reader does the same as the abc2midi program: an accidental holds for all octaves until the end of the bar, `Q:120` counts quarter notes, and in `:|2 E :|` the last sign only closes the second ending. When writing, the accidental is repeated where programs disagree.

Limits of the other notations, shown under each result: RTTTL has only octaves 4 to 7 and lengths down to 1/32, so tunes move by whole octaves and triplets are rounded.

## Shared code

Every reader makes the same description of the tune, and every writer starts from it. A new format needs one reader or one writer, never one per pair.

The description is the tune as written: notes (pitch, length, intensity), bar lines, repeats, endings and parts, with the key, meter and tempo. It is then played out into a plain list of notes, which is all muse needs. So:

* notations with repeats are written from the tune as written
* notations without, and muse itself, use the notes as played

One folder, `docs/_src/notation/`, used by both pages:

* `tune.js`: the tune as written and as played, keys, bars, repeats, and what the writers share
* `muse.js`, `abc.js`: readers and writers
* `midi.js`: files, reader and writer
* `names.js`, `lilypond.js`, `strudel.js`, `mml.js`, `rtttl.js`: writers only

In this folder: `index.html` is the page, `examples.js` the built-in tunes.

Checks done on 2026-12-30, with scratch scripts (not kept) on the 1,034 Nottingham tunes:

* ABC => muse => ABC, and back: the same notes and repeats for all
* the ABC reader against abc2midi: the same notes for all, repeats set aside, except 22 tunes with chords that could not be compared. With repeats, 31 more differ. About 10 were looked at: unclear repeat signs in the source, or ornaments that abc2midi plays
* LilyPond compiled by LilyPond, MML played by the mml-iterator library, Strudel by its own engine: the same notes as played, for all but one tune in Strudel, where rounded lengths add up to a tiny gap at the end
* the muse page reads and writes exactly as before, but for three errors of its reader fixed since: a list of voices before `K:` hid the key, repeated part names without a play order changed the order of the notes, and `:|2 E :|` played E twice

## Later

* MusicXML file to download, for MuseScore and other editors
* sheet music: the abcjs library draws it from ABC (MIT licence, 0.5 MB, 150 KB compressed). A new dependency
* find repeats that were not typed, e.g. in a MIDI import
