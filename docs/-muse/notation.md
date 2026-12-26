# muse notation

Decided and built in December 2026: `notation.js` reads and writes it.

## Principles

- Phone first. On a small screen, short and easy to type wins over compatibility with other software.
- The syntax is ABC (abcnotation.com, standard 2.1) because it is terse, widespread and easy to learn. muse departs from it wherever brevity wins (see Departures from ABC). The main departure is the group `[de]`, which shares a beat, as in Tidal and Strudel. Reading and writing strict ABC is the converter app's job, not muse's.
- The text is saved exactly as typed (spacing, line breaks, comments).

## Examples

Frère Jacques, each phrase twice:

```
|:CDEC::EFG2::[GA][GF]EC::CG,C2:|
```

Key, meter and dynamics on their own lines:

```
K:D
M:3/4
!mf! A | [d3e]2 f |
[gfe] d2- | d z2 |]
```

## Notes

- Pitch: `C D E F G A B` is the octave of middle C (C4), `c d e f g a b` the octave above (C5). Each `,` lowers and each `'` raises one octave: `C,` = C3, `c'` = C6. Every note carries its own octave; nothing carries over from the previous note.
- Accidental before the note: `^` sharp, `_` flat, `=` natural, `^^` `__` double. It applies to that note only (departure 2). The key `K:` applies to every note without an accidental.
- Length, in units of `L:` (default 1/4, one beat): `C` 1, `C2` 2, `C3/2` or `C3/` 1.5, `C/2` or `C/` 0.5, `C//` 0.25.
- Group: the notes in `[ ]` share one unit of length (see Groups).
- Tie: `C2-C` is one note of length 3.
- Silence: `z` cuts the sound (*damp*). `x` lets the previous note ring on (*let ring*). Both take a length like a note: `z2`. With no note sounding before it, `x` is silent.
  - with one melody line, `Cx` is the same as `C2`. The two would only differ with several voices

Spaces and line breaks don't change the music. Use them freely for layout.

## Groups

A number inside the brackets is a share, a number after them is the length of the whole group. Without a number, the group lasts one beat (one `L:` unit).

| Typed | Result |
|---|---|
| `[de]` | 2 equal notes in 1 beat |
| `[def]` | 3 equal notes in 1 beat (triplet) |
| `[defg]2` | 4 equal notes in 2 beats, same as `[de][fg]` |
| `[def]2` | 3 equal notes over 2 beats |
| `[d2e]` | long-short, 2 to 1 (swing) |
| `[d3e]` | long-short, 3 to 1 (dotted) |
| `[dz]` | a short note, then silence |
| `[d[ef]]` | half a beat, then 2 quarters of a beat |

`[K:G]` (a letter and `:`) is a field and `[1` (a digit) is an ending, not a group. Bar lines and fields can't be inside a group.

## Bars and repeats

- `|` bar line: optional. Needed for repeats. With `M:` set, a bar of the wrong length gets a warning, except the first and last bars (pickups).
- `|:` … `:|` plays twice. `::` closes one repeat and opens the next. `|:` can be left out at the start of the tune, or after `||` or `|]`. Also accepted: `||` `|]` `[|` `:|:` `:||:`.
- Endings: `|1` … `:|2` …, or `[1` `[2`.
- More than two passes, or nesting: name the sections with `P:A`, `P:B` lines (or inline `[P:A]`), and give the play order in a `P:` line before the first note: `P:A(AB)3`, `P:((AB)2C)2`.

## Fields

A line that starts with a letter and `:` (like `K:G`), or `[K:G]` inside the music, sets a field from that point on. No header block, no required order, no `X:` or `T:` needed.

- `K:` key. `K:G`, `K:Bb`, `K:F#m`, `K:Am`, modes like `K:Ddor` or `K:Gmix`. Default `K:C`.
- `L:` unit length. Default `L:1/4` (departure 1).
- `M:` meter. `M:3/4`, `M:6/8`, `M:C` (4/4), `M:C|` (2/2). Default none: no bar check.
- `Q:` tempo. `Q:120` = 120 quarter notes per minute. `Q:3/8=60` makes the beat a dotted quarter. Default `Q:120`. The beat is muse's time unit. One tempo for the whole tune: a second `Q:` is listed as an error. `Q:` replaces the tempo box.
- `P:` parts, see above.
- Other fields (`T:`, `X:`, `C:`, `w:` lyrics, …) are ignored. After a `V:` line, only the first voice is read.

## Intensity

Dynamics marks set the intensity (MIDI velocity) from that note on:

`!ppp!` 16, `!pp!` 32, `!p!` 48, `!mp!` 64, `!mf!` 80, `!f!` 96, `!ff!` 112, `!fff!` 127.

The tune starts at `!mf!` (80).

## Scale

The key `K:` is the palette the melody was painted with, the scale box is the palette to repaint it with.

- The scale box keeps note names with `#` and `b` (`C D Eb G A`), the spelling ABC uses in key names (`K:Bb`).
- Empty scale box: the notes of the melody are not changed (only dithering can vary them). The key `K:` never changes a note, it only says how to read them.

## Rhythm

The rhythm box takes a short pattern in the same notation. It repeats until the end of the melody, and the last one is cut there.

- Only lengths and silences count, not the pitch. Write every note `B`: `[BB]`, `[B2B]`, `B[BB]`, `Bz`.
- A plain `B` is one beat of the melody, whatever its `L:` or `Q:`.
- Empty rhythm box: the rhythm of the melody. Anything typed in the box wins over it.

## Ignored

Skipped without an error: other `!…!` marks, the one-letter marks `.~HLMOPSTuv`, `"…"` chord names and text, `{…}` grace notes, slurs `(` `)`, `%` comments to the end of the line, `\` at the end of a line. Anything else is listed as an error, as now. That includes ABC's `(3` tuplets and `>` `<` dotted pairs, so that a copied tune is not read with a wrong rhythm.

Trills are not written (`T` is ignored): they only come out of dithering with a fast rhythm, in the new notes.

## Departures from ABC 2.1

1. `L:` defaults to 1/4, so a plain letter is one beat. ABC: 1/8, or 1/16 in short meters.
2. An accidental applies to its own note only. ABC: until the end of the bar. Bar lines are optional here, and an ABC tune without bar lines is one long bar. This also keeps every edit local, and a rhythm edit can never change a pitch.
3. `Q:120` counts quarter notes. Older ABC counts unit notes.
4. No header: fields go anywhere, none is required.
5. One melody line: no chords, first voice only. `[CEG]` is a group of three short notes, not a chord: a copied tune with chords is misread, without an error.
6. Dynamics marks map to fixed velocities (above).
7. Groups `[ ]` replace the tuplets `(3` and the dotted pairs `>` `<`.
8. `x` lets the previous note ring. ABC: a rest that is not printed.

## Saved state (URL)

- `m`: the text as typed. The tempo key `t` goes away (tempo is `Q:` in the text). New keys: `r` rhythm, `d` dithering (1 on, 0 off). The grid key `g` goes away. Other keys unchanged: `s` scale, `k` smoothing.
- muse is a draft: links saved before a change are not converted.
- Once published, the meaning of `m` never changes. A new syntax goes under a new key (old key converted on load) or in a new folder (`muse2/`).
- Size is not a constraint. The state is deflate-compressed: Frère Jacques takes 50 to 90 URL characters in every notation compared.

## What muse writes

The new notes come out as the shortest text muse reads back:

- fields only when not at their default; `K:` as in the input
- a group for the notes that share a beat, `C/` rather than `C/2` for other lengths
- accidentals per note, against `K:`
- a dynamics mark only when the intensity changes, the nearest of the eight
- a space between beats, `|` at each bar when `M:` is set

Writing repeats (`|: :|`) needs repeat detection: later.

## Later

- Rhythm view: the same text with every note written `B`, keeping lengths, rests, bars, repeats, ties and groups:

  ```
  |:BBBB::BBB2::[BB][BB]BB::BBB2:|
  ```

  Edit the rhythm there. muse merges it back note by note, in written order, and reports a count mismatch. Pitches can't change (departure 2).
- Converter app, a separate draft. The hub is muse's note list (pitch, length, intensity); each format is a reader and a writer: muse text, standard ABC (adds `X:` and `L:`, and `=` where ABC would carry an accidental), MIDI (from muse), MML, the old muse notation. Test: writing then reading gives the same notes. Sheet music would need abcjs, a new dependency: ask first.
- Crescendo and diminuendo (`!<(!` … `!<)!`) as intensity ramps.
- Microtones (ABC `^/`) for non-tempered scales.

## Considered and set aside

- `( )` for groups: ABC tunes use it for slurs, and it stays free for articulation. `{ }`: grace notes in ABC.
- Loudness as a number from 1 to 8 (`!6`): shorter, but the marks are rare and `!f!` is the real music term.
- Old muse tokens (`C4*3/2@100`): clear but long.
- Separate pitch and rhythm lines (`2[C D E C]` + `2[xxxx]`): two lines drift out of step. Kept as the rhythm view above, not as the saved form.
- MML (`O4L4[CDEC]2`): the tersest, but its dialects disagree, even on which of `<` and `>` goes up.
- LilyPond relative octaves: fewer octave marks, but one edit can shift every later note.
