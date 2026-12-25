# muse

```text
+-----------------------------+
|                             |
|     [insert ascii art]      |
|                             |
+-----------------------------+
```

Exploring the idea that the notes of a melody are the quantized and dithered representation of underlying pitch and intensity contours. The music scale represents the quantization levels.

muse takes three separate things out of a melody: pitch, rhythm and loudness. Then the scale and the rhythm can be changed, and dithering added, alone or together. The rest stays.

The original melody is itself an approximation of hidden pitch and loudness curves. Smoothing brings them out.

Words used here:
* *pitch*: the height of a note (MIDI 0-127, or Hz)
* *contour*: how a value (pitch or intensity) changes over time
* *note start*: the time a note begins (onset)
* *rhythm*: the note starts, lengths and silences, without pitch
* *rhythm curve*: the note starts, smoothed: notes per beat over time (set aside)
* *grid*: even steps in time, in ticks per beat
* *meter*: the strong and weak positions in a bar (downbeat, beats, off-beats)

## Images and music

A melody read like an image: the same ideas, under other names.

| Image | Music | In muse |
|---|---|---|
| resolution | grid (how finely time is cut) | grid setting, v1 only |
| pixel | note | one or more ticks |
| hue | pitch | pitch contour |
| palette | scale | scale box |
| saturation | timbre | not yet |
| opacity | let ring or damp | silences `x` and `z` |
| luminance | loudness (MIDI velocity) | intensity contour |
| dithering | trill | dithering, next round |
| blur | smoothing | smoothing setting |
| gradient | glide (glissando) | contours, as played |
| banding | run of scale notes | new notes on a glide |
| palette swap | change of scale or mode | contours => new notes |
| hue shift | transposition | not yet |
| edge | note start (attack) | from the rhythm, next round |
| pattern of edges | rhythm | rhythm box, next round |
| contrast | dynamics (soft to loud) | not yet |
| ordered dither | meter | set aside |
| error diffusion | even (Euclidean) rhythm | set aside for rhythm, used for dithering |
| layers | tracks, voices | later |

* opacity: a transparent silence lets the previous note ring through (*let ring*, *laissez vibrer*). An opaque one cuts it (*damp* or *choke*, *étouffer*)
* hue goes around in a circle, and so do note names: C comes back at each octave. An image has no equivalent for the octave

## Goals

### primary goals

* Convert a user supplied melody of discrete notes (typed as text or MIDI file) to continuous pitch and intensity contours (DAC)
* From a user supplied scale, key or pitch collection convert the contours back into another set of notes (MIDI or other) (ADC)
* Keep the rhythm of the melody, or replace it with a user supplied pattern
* Play any combination of all 3 versions
* Learn about music along the way ;)

### secondary goals

* Visualization of all 3 versions

### future

* Handle multiple tracks or channels (processed independently)
* Handle non-tempered scales
* Polyphonic melody extraction from a sample to a multi-track MIDI
* Separate converter app between notations (see [notation.md](notation.md))

## Method

### Reconstruction (DAC): MIDI notes => contours

* channel (0-15) => each processed separately
* duration (ticks) => the x axis for both pitch and intensity
* pitch (0-127) => pitch contour. A silence has no pitch: the interpolation skips over it
* intensity (0-127) => intensity contour. A silence is 0
* note starts, lengths and silences => rhythm, kept exactly, never smoothed (see Rhythm below)
* interpolation method: open, to be tested. Requirements:
  - the curve overshoots and undershoots the actual values
  - quantizing the curve on the same scale gives a result somewhat similar to the original

### Quantization (ADC): contours => MIDI notes

* channel (0-15) => each processed separately
* the rhythm (the melody's own, or a pattern) => sets when each new note starts and how long it lasts
  - with dithering, a note is cut into smaller steps (see Dithering below)
* for every note, read both contours in the middle of the note and quantize to the closest allowed MIDI pitch (0-127) and intensity (0-127).
  - long note or repeated identical notes? The rhythm decides when a note starts, the pitch contour only which note
* output as MIDI 1.0 (MIDI 2.0 dropped). Non-tempered scales later, e.g. with pitch bend

### Rhythm: kept or replaced

Decided in December 2026, not built yet. Two boxes, and empty means "keep the melody's own" in both (here without dithering):

| Scale box | Rhythm box | Result |
|---|---|---|
| empty | empty | the original |
| new scale | empty | same rhythm, new notes |
| empty | new pattern | same tune, new rhythm |
| new scale | new pattern | both changed |

* the rhythm box is a palette for time: a short pattern that repeats until the end of the melody, as a scale repeats at each octave. `[BB]` is even halves, `[B2B]` is swing (see [notation.md](notation.md))
* the new notes follow the pattern exactly. The number of notes comes from the pattern, not from the melody
* pitch and loudness are read from the contours, in the middle of each new note
* without a new scale or dithering, the notes of the melody are not changed: a new note takes the note that the melody plays at that moment, and smoothing does not affect the pitch
* both boxes empty and no dithering => the original, whatever the smoothing
* a silence of the pattern always wins: nothing plays there
* a silence of the melody survives, because the loudness is 0 there (under a new pattern, smoothing can fill a short one)
* a busy passage of the melody does not make the new notes louder: loudness only follows the loudness contour
* like the halftone of a printed photo: a fixed grid of dots, and only the size of the dots changes

### Dithering: trills that follow the curve

Decided in December 2026, not built yet. A third option, next to the new scale and the new rhythm. Each works alone or with the others.

* every note is cut into equal steps of a fixed size: half, third or quarter of a beat. A note shorter than a step stays one note
* error diffusion: each step takes the closest allowed note to the pitch contour plus the error left by the steps before, and passes its own error on
* free: any step may wander, also the one on the beat. The aim is to follow the whole curve, not each note of the melody, which is only an approximation
* equal steps inside a note are joined. A new note still starts where the rhythm says
* allowed notes: the scale box. If it is empty, the note names found in the melody, in any octave
* the more smoothing, the more there is to dither. With no smoothing and no new scale, nothing changes
* the ear does not blend notes as the eye blends dots: the result is heard as ornaments and passing notes, not as a pitch in between

Tested on 2026-12-25 in a scratch script (not kept) with the app's own parser and filter, on paper only, not by ear. Scale `C D E G A`, no smoothing:

* steps of a third, a steady note
  ```text
  F    [EGE][EGE]   leans to E
  F#   [GEG][GEG]   leans to G
  ```
* steps of a half, from Frère Jacques. The two halves differ, because the error carries over
  ```text
  source   E F    G2 E    F    G2
  closest  E E    G2 E    E    G2
  dither   E [EG] G2 [DE] [GE] G2
  ```

Considered: *anchored*, where each note starts on its closest scale note and only the steps after it wander. The tune is easier to recognize, but it follows the curve less.

### Set aside: rhythm curve and meter pull

Replaced by the simpler method above, which needs no guessing. Kept for the findings.

Rhythm as the pulses of an inverter (pulse-density modulation, or sigma-delta): filtering the note starts gives the rhythm curve, and a sigma-delta on the grid of ticks makes new note starts that approximate the same curve.

Tested on 2026-11-24 in a scratch script (not kept) with the app's own parser and filter:

* reconstruction (DAC): the running count of note starts is a staircase that steps up by 1 at each start. Smooth it with the same filter as pitch (`contour()`, a jump of +1 per start) => smooth count N(t). The rhythm curve is its slope, in notes per beat
* quantization (ADC): read N(t) in the middle of each tick and round it to a whole number. A new note starts where the rounded count goes up. This is a first-order sigma-delta: rhythm uses the same steps as pitch, with whole numbers in place of the scale
* no smoothing, same grid => the exact original rhythm
* the filter keeps the total => as many notes out as in
* more than one note per tick => notes lost: the grid is too coarse

Findings, written with `x` a note start, `.` a tick without one, `|` a beat:

* a constant curve gives the "Euclidean" rhythms (Toussaint 2005; the same as Bjorklund's algorithm and Bresenham's line): tresillo (rotated), cinquillo, bossa nova, West African bell (rotated)
  ```text
  3 in 8   x..x.x..
  5 in 8   x.xx.xx.
  5 in 16  x..x..x...x..x..
  7 in 12  x.xx.x.x.xx.
  ```
* the 3 examples of the app, grid 4: smoothing up to 2 beats gives back the original rhythm
* dotted melody `C4*3/2 D/2 E*3/2 F/2 G*3/2 A/2 B*2 C5*3/2 B4/2 A*3/2 G/2 F*2 -*2`, smoothing 2 beats, grid 3: dotted (3:1) becomes swing (2:1)
  ```text
  before  x...|..x.|x...|..x.
  after   x..|.x.|x..|.x.
  ```
* same melody, smoothing 4 beats, grid 4: the long-short pattern is evened out but keeps its average position, so the notes land a 16th after the beat
  ```text
  before  x...|..x.|x...|..x.
  after   x...|.x..|.x..|.x..
  ```

The catch: the curve keeps only the slow part of the rhythm. The groove (meter, accents, long-short patterns) is what the filter removes, and the sigma-delta rebuilds the most even pattern it can, which tends to fall off the beat.

The meter as the carrier: an inverter times its pulses with a carrier wave, and music's carrier is the meter. Use it as the threshold for a note start:

* weight of a tick: 1 the start of the bar, .75 a beat, .5 a half-beat, .25 any other
* running error: add the rise of N(t) over the tick. When it reaches `.5 + pull * (.5 - weight)`, a note starts and 1 is taken off
* pull 0 is the same as rounding: notes as even as possible (Euclidean, off the beat), like error diffusion. Pull 1 fills the downbeat first, then the beats, then the off-beats, like ordered dither. A setting in between works as a "groove" knob
  ```text
  dotted melody, smoothing 4
  pull 0  x...|.x..|.x..|.x..
  pull 1  x...|x...|x...|x...
  constant 1.5 per beat
  pull 0  x..x|.x..|x..x|.x..
  pull 1  x..x|..x.|x..x|..x.
  ```
  (the last one is 3+3+2)

Other inverter ideas, not planned yet:

* pulse width at a steady beat = articulation (short and detached vs long and connected). Filtering when a note sounds vs is silent gives that curve
* multi-level inverter = accents: each tick is a rest, a soft note or a loud note
* no grid, a note start whenever N(t) reaches the next whole number = free timing (rubato)
* an uneven grid (3+3+2, swing) is to time what a scale is to pitch: now the rhythm box

### Note decay: intensity as the clue for repeated notes

Idea, not in the app. Without a decay, a run of equal notes is a flat intensity line and nothing marks where each one starts. If every note starts at its full intensity and fades, a new note starts when the pitch changes or when the intensity rises again. A note after a silence is then only a special case: a rise from 0.

It recovers some of the merged notes, not all, because smoothing erases the bumps. Calculated with the app's filter on repeated notes of 1 beat, as the drop from the highest to the lowest intensity:

```text
smoothing (beats)   0   .5    1  1.5    2
half-life 1 beat   50%  37%  20%   3%   1%
half-life .5 beat  75%  61%  35%   5%   2%
```

* what counts is the smoothing relative to the note length: at 1.5 times the length or more, the clue is gone. At the default of 2 beats, repeated notes of 1 beat still merge
* the grid needs at least 2 ticks per repeated note. With 1, every reading lands at the same point of the fade
* it needs a threshold, so that the overshoot of the filter is not taken for a new note
* the new intensity must be read at the start of the note. The average over the note, as now, would make every new note quieter
* not needed to find the note starts, now that the rhythm is kept exactly. The decay could still be useful for the sound (a plucked contour) or for articulation

## muse (v1)

Keep the first version simple. Ideas for later wait until we learn from v1 (`muse2/`).

* one melody line (monophonic)
* input typed as text (fits in the URL), plus simple MIDI file import. Notation based on ABC: see [notation.md](notation.md)
  - [ ] `index.html` still reads the old notation (`C4*2 @100`) and has a tempo box: switch both to `notation.md`
* equal temperament only. The scale is the notes of one octave, e.g. `C D E G A`
  - next round: empty scale => the notes of the melody are not changed
* contours with one interpolation setting, sampled on a grid of ticks, quantized to the nearest note of the scale, equal consecutive notes merged
* play all 3 versions: original notes, continuous contours (glide), new notes
* one combined picture of the 3 versions
* everything saved in the URL
* built-in check: same scale with no smoothing gives back the original melody

### findings from v1

* the interpolation is a low-pass filter (Lanczos-2) that spreads each jump of the note staircase over time. It is isolated in `STEP` and `contour()` in `index.html`, to test other methods
* it overshoots by about 4% of a jump: one semitone for a jump of two octaves, so it rarely changes a note by itself
* smoothing and grid are two separate settings: how smooth the contour is, and how fast the new notes can change. The grid is not derived from the contour
* repeated notes merge: Frère Jacques goes from 32 to 28 notes with no smoothing. The built-in check holds for the pitch at every tick, not for the number of notes
* with smoothing, the sound leaks a little into a silence. The pitch there is halfway between the notes on each side
* MIDI import: first voice only, top note of the chords, rounded to 1/24 beat. A long file makes a very long URL
* playback was only checked in a headless browser, by the moving line and the errors, not by ear

### open questions from v1

* [ ] is an overshoot of 4% enough? A sharper filter (more lobes) overshoots more but also ripples around each jump
* [ ] note decay: use it for the sound or articulation? A fixed half-life (natural, but short notes barely fade) or a fixed fraction of each note?
* [ ] sound leaking into a silence: keep it, or cut the contours at the silences?

## next round: notation, rhythm, dithering

Added to this draft, not to `muse2/`. Same rules as v1: one melody line, both languages, everything saved in the URL.

* the notation of [notation.md](notation.md), which the rhythm box also uses
* a rhythm box next to the scale box (see Rhythm above). It replaces the grid setting
* a new note starts where the rhythm says, no longer where the rounded pitch changes. Repeated notes stay separate
* smoothing applies to pitch and loudness only
* a dithering setting: off, half, third or quarter of a beat (see Dithering above)
* stats: notes in => notes out
* built-in checks:
  - both boxes empty, no dithering => the original melody, pitch, rhythm and loudness
  - empty rhythm box, no dithering => as many notes out as in
  - the F and F# patterns above
* a dotted melody as a 4th example: `[C3D]2 [E3F]2 [G3A]2 B2 [c3B]2 [A3G]2 F2 z2`
