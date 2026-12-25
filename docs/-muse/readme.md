# muse

```text
+-----------------------------+
|                             |
|     [insert ascii art]      |
|                             |
+-----------------------------+
```

Exploring the idea that the notes of a melody are the quantized and dithered representation of underlying pitch and intensity contours. The music scale represents the quantization levels.

Rhythm is seen the same way: the note starts are the pulses of an inverter that approximate an underlying rhythm curve. The grid of ticks represents the quantization levels in time.

Words used here:
* *pitch*: the height of a note (MIDI 0-127, or Hz)
* *contour*: how a value (pitch, intensity or rhythm) changes over time
* *note start*: the time a note begins (onset)
* *rhythm curve*: the note starts, smoothed: notes per beat over time
* *grid*: the allowed times for a note start, in ticks per beat
* *meter*: the strong and weak positions in a bar (downbeat, beats, off-beats)

## Images and music

A melody read like an image: the same ideas, under other names.

| Image | Music | In muse |
|---|---|---|
| resolution | rhythm | grid (ticks per beat) |
| pixel | note | one or more ticks |
| hue | pitch | pitch contour |
| palette | scale | scale box |
| saturation | timbre | not yet |
| opacity | let ring or damp | silences (open) |
| luminance | loudness (MIDI velocity) | intensity contour |
| dithering | trill | not yet |

Suggested, to keep or drop:

| Image | Music | In muse |
|---|---|---|
| blur | smoothing | smoothing setting |
| gradient | glide (glissando) | contours, as played |
| banding | run of scale notes | new notes on a glide |
| palette swap | change of scale or mode | contours => new notes |
| hue shift | transposition | not yet |
| edge | note start (attack) | rhythm, next round |
| contrast | dynamics (soft to loud) | not yet |
| ordered dither | meter | meter pull, next round |
| error diffusion | even (Euclidean) rhythm | pull 0, next round |
| layers | tracks, voices | later |

* opacity: a transparent silence lets the previous note ring through (*let ring*, *laissez vibrer*). An opaque one cuts it (*damp* or *choke*, *étouffer*)
* hue goes around in a circle, and so do note names: C comes back at each octave. An image has no equivalent for the octave

## Goals

### primary goals

* Convert a user supplied melody of discrete notes (typed as text or MIDI file) to continuous pitch and intensity contours (DAC)
* From a user supplied scale, key or pitch collection convert the contours back into another set of notes (MIDI or other) (ADC)
* Same for rhythm: note starts => rhythm curve => new note starts on a user supplied grid and meter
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
* note starts => rhythm curve (see Rhythm below)
* interpolation method: open, to be tested. Requirements:
  - the curve overshoots and undershoots the actual values
  - quantizing the curve on the same scale gives a result somewhat similar to the original

### Quantization (ADC): contours => MIDI notes

* channel (0-15) => each processed separately
* fastest change in the contours => sets the lowest duration (ticks)
  - [ ] ¿ set the ticks finer to allow future dithering?
* for every tick, quantize the value to the closest allowed MIDI pitch (0-127) and intensity (0-127).
  - [ ] how to decide between a long note and a drone of repeated identical notes? Maybe the intensity curve provides the clue?
    - proposed answer: the rhythm curve decides when a note starts, the pitch contour only which note (see Rhythm below)
    - alternative: a decay on every note, so that a repeated note shows as a new rise in intensity (see Note decay below)
* output as MIDI 1.0 (MIDI 2.0 dropped). Non-tempered scales later, e.g. with pitch bend

### Rhythm: note starts => rhythm curve => new note starts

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
* an uneven grid (3+3+2, swing) is to time what a scale is to pitch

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
* the rhythm curve does not have the first limit: it keeps the number of notes when smoothed. The decay could still be useful for the sound (a plucked contour) or for articulation

## muse (v1)

Keep the first version simple. Ideas for later wait until we learn from v1 (`muse2/`).

* one melody line (monophonic)
* input typed as text (fits in the URL), plus simple MIDI file import. Notation based on ABC: see [notation.md](notation.md)
  - [ ] `index.html` still reads the old notation (`C4*2 @100`) and has a tempo box: switch both to `notation.md`
* equal temperament only. The scale is the notes of one octave, e.g. `C D E G A`
  - [ ] should the key `K:` of the melody preset the scale? (see [notation.md](notation.md))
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
* [ ] note decay: use it, and for what (finding the note starts, the sound, articulation), if the rhythm curve already decides when a note starts?
* [ ] if used: a fixed half-life (natural, but short notes barely fade) or a fixed fraction of each note (same clue for every note, less natural)? Which threshold?
* [ ] sound leaking into a silence: keep it, or cut the contours at the silences?
* [ ] dither for pitch: carry the rounding error of a tick to the next (like the sigma-delta of the rhythm side), to turn glides into ornaments and passing notes. For `muse2/`?

## rhythm (next round)

Added to this draft, not to `muse2/`. Same rules as v1: one melody line, both languages, everything saved in the URL.

* a rhythm curve from the note starts, smoothed with the same filter as pitch
* new notes start where the rhythm side says (see Rhythm above). The pitch contour gives their pitch, the intensity contour their loudness
* new setting: meter pull, 0 to 1. The grid setting already exists
* new settings saved in the URL. URLs saved by the draft before still load, with default values
* the picture shows the rhythm curve and the note starts of the 3 versions
* stats: notes in => notes out, and notes lost to a coarse grid
* built-in checks:
  - no smoothing, same scale, same grid => the original melody, pitch and rhythm
  - a constant curve => the Euclidean patterns above
  - smoothing keeps the number of notes, except those lost to a coarse grid
* the dotted melody above as a 4th example

### open questions

Resolve before the next round of coding:

* [ ] old or new: replace the v1 rule (a new note where the rounded pitch changes) with the rhythm side, or keep both as an option to compare?
* [ ] pitch change between two note starts: keep the pitch read at the start (same number of notes), or start a new note (more notes)? Read the pitch at the start of the note, or its average over the note?
* [ ] silences: from the intensity curve as now (short ones vanish when smoothed), or from the rhythm side, e.g. a curve of sounding vs silent (see articulation)?
* [ ] smoothing: one setting for pitch, intensity and rhythm, or a separate one for rhythm? Same filter shape?
* [ ] meter: typed in the melody (e.g. `4/4`, `6/8`, `3+3+2`), chosen in a menu, or read from the MIDI file? Which weights for 3/4, 6/8 and uneven meters? Which default pull?
* [ ] coarse grid: when the curve asks for more than one note per tick, drop the extra notes, or delay them to the next ticks (the running error can carry them)?
* [ ] weight of a note start: 1 for every start (keeps the number of notes), or more for loud notes (accents)?
* [ ] picture and sound: where to draw the rhythm curve (its own strip below intensity?). Can the contours voice make it heard (e.g. clicks at the rate of the curve), or only the new notes?
* [ ] which of the other inverter ideas (articulation, accents, free timing, uneven grid) belong to the next round?
