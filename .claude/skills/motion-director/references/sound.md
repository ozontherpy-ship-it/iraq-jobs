# Sound

A film ships with music and sound effects. Silent motion reads as a draft: the same cut that feels abrupt without sound feels intended when a note starts on it, and a card that lands without a thud looks weightless. Leave a film silent only when it is an overlay for someone else's edit (`mo render --transparent`) or the user asks for it (`mo sound --off`).

`mo sound` renders everything from what the composition declares — no network, no API — so a retimed film re-renders its own soundtrack (`mo render` does it before every export). Instruments are synthesized, or played from real recordings once the sample pack is installed (`mo samples build`, once per machine: a concert grand, string sections, horns, harp, mallets, guitars, a recorded drum kit; CC0 and CC-BY, credits in its NOTICE.txt). Run `mo samples` to see whether it is there; without it everything still works, on synths.

There are two ways to score a film:

- **A built-in direction** — `MO.music({ product: 'devtool' })` picks one of three directions for the product category and composes it around your scenes, drop and ending. Fast and decent: drafts, quick stings, anything where music is not the point.
- **Composer mode** — you write the score (an `mo-score` in ABC notation) and `mo sound` performs it on the instruments, fitted to the picture. For launch films and anything the user will judge by how it feels. The music can only be as good as the composition, and the composition is yours.

Read [rhythm.md](rhythm.md) first either way: the music's energy curve is the film's energy curve.

## Composer mode

### 1. Spot the film

Before a note, list the moments the music must hit — like a music editor, not every cut:

- the **hook** (frame one), the **turn** (where the film changes gear), the **stop** (the held breath), the **drop / reveal**, the **logo**. Three to five sync points; the other cuts flow over the music.
- the tempo (from the personality and the energy you want: calm 80–100, tech and energetic 100–125; the cool launch films measured 89–130, and their speed came from cuts and hats, not bpm) and the bars between sync points. Count beats per stretch: `beats = seconds × bpm / 60`, and choose bar counts that land within a few percent; change a bar to 3/4 or 2/4 rather than bend the tempo.
- the energy of each stretch, from the rhythm sheet.
- when you are building the film too, build it on the score's grid: `MO.music({ bpm })` equal to the score's `Q:`, scene labels at `MO.beat(n)` on the bars where the marks are. Then the fit is exact (0 % bend) and every cut in the picture sits on a beat of the music.

### 2. Write the score

Put it in the composition, next to the timeline:

```html
<script type="text/vnd.abc" id="mo-score">
X:1
T:Product · launch cue
M:4/4
L:1/8
Q:1/4=128
K:Em
V:PLK inst=synpluck gain=0.6
!mark:hook! !mf! E/B/e/B/ G/B/e/B/ E/B/e/B/ G/B/e/B/ | …
V:DR inst=drums kit=pop
!mf! [^C,^F,,]^F,, [D,,^F,,]^F,, ^F,,^F,, [D,,^F,,]^F,, | …
</script>
```

ABC as usual — `X T M L Q K` headers, one `V:` per part, notes `C D E` (C4 upward), `c d e` an octave up, `,` and `'` for octaves, `^ _ =` accidentals, lengths `2 /2 3/2`, rests `z` and `Z4` (four bars), chords `[CEG]`, ties `-`, triplets `(3`, repeats `|: :|`, inline `[M:3/4]` `[K:G]` `[Q:1/4=96]`. Write every bar in every voice; the voices must add up to the same length.

Voice attributes: `inst=` the instrument, `role=melody` (brought forward, a hair early, centred), `gain=`, `transpose=`.

| Decoration | What it does |
|---|---|
| `!pp! … !ff!`, `!crescendo(! … !crescendo)!`, `!diminuendo(!…)!` | dynamics and ramps (velocity picks the sample layer) |
| `!accent!` or `>`, `!fermata!` (or `H`), `!breath!` | a weightier note; a hold (~1.8×); a short lift |
| `!rit(! … !rit)!` | slows down by ~30 % across the span |
| `!ped! … !ped-up!` | sustain pedal (piano voices pedal by harmony when unmarked) |
| `!mark:name!` | a sync point: lands on the timeline label `scene:name` (or `name`), or `MO.music({ marks: { name: seconds } })` |
| `!hit!` | the reveal: `impact` + `subdrop` on that beat |
| `!rise(! … !rise)!` | a riser that lands where the span closes |
| `!filter(! … !filter)!` | the whole mix muffled, opening to full brightness (a build) |
| `!stop(! … !stop)!` | a tape stop: the band slows and sinks to silence |
| `!stutter(! … !stutter)!` | a beat repeat: the span's first sixteenth looped |

Instruments: `piano` (a concert grand, stereo, with pedal and key-release noise), `strings` (each note played by the section that owns its register), the sections `violins violas celli basses`, a solo `violin`, tremolo `trem`, `lowstr`, `pizz stacc harp horn brass flute dizi erhu guzheng guitar uke rhodes epiano vibes marimba kalimba glock bell glass`, synths `pad warmpad supersaw saw sqlead synpluck pluck chip tri clav`, basses `bass synbass sub808 sinebass`.

Drums: `inst=drums kit=pop|acoustic|808|cinematic`, notes on the General MIDI map — `C,,` kick, `^C,,` rim, `D,,` snare, `^D,,` clap, `^F,,` closed hat, `^A,,` open hat, `A,,` tom, `^C,` crash, `^F,` tambourine, `^A` shaker. The pop and acoustic kits are a recorded kit; 808 and cinematic are synthesized (taiko, big snare). Two drum voices with different kits are fine (an 808 kick under a recorded snare and hats).

### 3. Compose for the picture

The cases in [scores/](scores/) are complete, annotated scores — read the one closest to your film before writing:

- [first-light.abc](scores/first-light.abc) — **piano to full band**: a motif alone, a pulse and a swell, a stop on the dominant, the reveal a whole step up with everything, the motif as the sonic logo. Human, premium, emotional launches.
- [four-rooms.abc](scores/four-rooms.abc) — **a score fitted to an existing film**: seven scenes, four sync points, a bar cut to 3/4 instead of bending the tempo. How to score a film that is already cut.
- [signal.abc](scores/signal.abc) — **tech and fast**: a hook with a beat from bar one, a half-time verse, a stutter turnaround, a filtered build into a tape stop, half a bar of silence, the drop, a button.

What makes a score sound composed rather than generated:

- **A motif** of three or four notes that belongs to the product, stated early, transformed in the middle (new instrument, new harmony, faster), and ending the film as its sonic logo.
- **Roles**, each in its own register: melody (one line, often doubled in octaves at the peak), harmony (pad or piano chords, voice-led — move each note as little as possible), pulse (pluck, staccato strings, hats), bass, drums. Never two parts in the same octave doing different things.
- **Harmony that suits the brand.** Bright and human: major with added 9ths and sus chords, IV–V–iii–vi, a Lydian ♯4 for wonder (the Hisaishi colour, pentatonic tunes over it). Warm and jazzy: ii–V–I, maj7 and 9th chords, a waltz (the La La Land colour). Tech and cool: minor i–VI–III–VII, sus2 voicings, sixteenth ostinatos over long chords. Epic: minor, low string ostinato, horns, braams.
- **The lift**: up a whole step (or to the relative major) at the reveal; approach it from its dominant.
- **Space**: rests are composition. The bar before the drop is the most important empty bar in the film.
- **Dynamics that move**: crescendos into sections, the peak at `!ff!` with the most instruments, the hook one dynamic lower than the drop.

### 4. Fit, render, check

`mo sound` fits the marks and tells you what it did:

```
music    mo-score "Motion Skills · Four Rooms" · 517 notes · PNO:piano MEL:strings … · ends 29.24s
fit      marks on the picture: rooms 5.45s · studio 13.00s · made 20.35s · logo 27.00s
tempo    rooms→studio 127.4 bpm (-0.5%) · studio→made 122.7 bpm (-4.1%) · made→logo 128.9 bpm (+0.7%)
```

Each stretch between marks is played at whatever tempo lands both ends exactly (ritardandos and fermatas keep their shape). A stretch that bends more than ~8 % has the wrong number of bars: add or remove a bar, or change one to 3/4. Marks that match no label are listed as unmatched; with no matches the score plays from the start at its written tempo.

Then check the shape you cannot hear: loudness per stretch should follow the energy curve (Signal measured hook −16.5, verse −18.6, build −16.1, stop −21.2, drop −13.9 dB RMS):

```sh
# RMS per stretch (seconds a–z), e.g. hook 0–4, verse 4–11, build 11–15, stop 15–16, drop 16–24
for r in 0:4 4:11 11:15 15:16 16:24; do a=${r%:*}; z=${r#*:}; printf "%s–%ss " $a $z; ffmpeg -hide_banner -ss $a -to $z -i assets/sound.wav -af astats=measure_overall=RMS_level:measure_perchannel=none -f null - 2>&1 | grep -o 'RMS level dB: [-0-9.]*'; echo; done
```

`mo sound` also prints the energy per scene label, which is usually enough.

## Sound effects

```js
tl.to('.card', { y: 0, ease: 'back.out(1.2)', duration: .7 }, B(8) + .5);
MO.sfx('thud', B(8) + .5 + .33);          // on the frame the card actually lands
tl.to('.stamp', { scale: 1, duration: .28, ease: 'power4.in' }, MO.sfx('stamp', 8.2) - .28);  // MO.sfx returns its time
```

- `MO.sfx(name, at, { gain, pan, note, pitch, dur })`. `at` is the impact (for `riser` and `reverse`, the end of the swell). `note` is a scale degree for the tuned ones (`pop`, `ding`), so a row of pops can climb the scale. `dur` sets the length of continuous ones.
- `mo sound --list` prints every effect. UI and objects: `pop tick click type shutter thud paper stamp draw count boing slide`. Moves: `whoosh whip`. Moments: `impact` (a title slam) `ding chime sparkle` (a reveal, the end card). Tech and montage: `hit` (a punch on a hard cut), `glitch` (a digital stutter), `subdrop` (an 808 sub falling under a drop), `reverse` (a reversed cymbal swelling into a hit), `riser`.
- Effects are re-voiced to the music's world (`kit`: chip, lofi, cinematic, organic; a written score defaults to cinematic).
- Grammar templates get an effect per cue kind automatically (point → pop, number → count, highlight → draw, title → riser…). Put `"sfx": "stamp"` on a cue to choose, `"sfx": false` to mute it.

Placing hits:

- **On the landing frame, not the start of the tween.** With `back.out` a card first reaches its place at about 45 % of the duration; with `expo.out` most of the travel is in the first 30 %. Snapshot the frame you think is the landing if unsure.
- **Density follows the energy curve**: sparse in the hook and the stop, one per cut in a montage. About 8–15 per 30 s for a motion-graphics piece; one `impact`, one `chime`, at most.
- **Repeat with variation.** Four cards: four thuds panned left to right. Eight chips: eight pops climbing the scale (`note: i + 1`). A row of identical sounds sounds like a bug.
- **Big moments get space.** Let the stamp, the end card or the punchline number have a beat where nothing else hits.
- **Every state change on screen has a sound.** A status flipping, a toggle, a row arriving, a stage of a process
  turning into the next, a part changing colour: each gets its effect on the frame it changes (`click` for the press,
  `pop` / `tick` for each flip, `count` for a figure landing, `draw` for a line drawn). Several flips in a row are
  that many sounds, varied (`note: i + 1`, panned). A press that changes six things with one hit sounds like one
  thing happened.
- **One lift and one resolve.** The film's music lifts once, at its key moment (the drop, the click: `!hit!`, a whole
  step up, `MO.music({ lift })`), and resolves once, at the end (the motif's cadence under the mark or the takeaway).
  A second lift halves the first; no resolve leaves the film hanging. Put a lift or drop on a narration word with the
  part it belongs to — `MO.music({ lift: { cue: 'up', scene: 'recap' } })` (or `'cue:up#2'`): a bare `'cue:up'` takes
  the first time the word is said anywhere ("holds up" in the opening, round 7), and `mo sound` warns when it is said
  more than once.
- **Check the range.** Loudness range (LRA) about 6 LU or more for a music-led film; a reviewed launch film at LRA 3
  with one hit sounded flat. `ffmpeg -hide_banner -i assets/sound.wav -af ebur128 -f null - 2>&1 | grep 'LRA:'`
- **A kit film's budget** (`"sfx"` in #mo-film, 15 per 30 s by default): the film's own `MO.sfx` calls in its script
  after `MO.film` (a hit on frame one, the button on the end card) are reserved first, and the parts share what is
  left (carries, hits a part marks `keep` and the loudest hit stay; the most crowded go). A part's hit within 0.08 s of
  one of the film's own is dropped as the same moment heard twice. So put the frame-one hit in the film's script, not
  in a part, and it is never thinned.

## The built-in directions

```js
MO.music({ product: 'devtool', brand: 'Acme', drop: 'reveal', ending: 'button' });   // mo sound --list shows them all
```

`product` (devtool, ai, hardware, consumer, cute, creative, game, data, explainer, calm, guofeng, hype) picks one of three directions from the brand; `variant: 0–2` chooses, `seed: n` rerolls key, loop and motif; `style` names one directly (pulse, funk, trap, synthwave, cinematic, piano, lofi, ambient, acoustic, pizzicato, chiptune, mallet, guofeng). Structure: `drop: 'sceneId'` (a breath, then the full band on that scene), `ending: 'ring' | 'button' | 'stop'`, `energy: { sceneId: 0..1 }`, `floor` (the opening energy: groove styles start at 0.55, so kick and hats play from the first scene), `motif: [degrees]`.

How it composes, so you can steer it: scene labels are sections and each starts its music on its cut; the tempo is chosen so the cuts sit on the grid (`MO.music({ bpm })` + `MO.beat(n)` makes it exact); a brand motif opens and closes the film; energy climbs section by section to the drop, which gets a breath before it, a reverse crash and a sub drop; the button ending stops the band on the end card. Under a narrated close the button waits for the voice: it lands
0.6 s after the last word, never under it with seconds of silence after; when the voice speaks almost to the last
frame there is no room for a button and the music rings out instead (`mo sound` prints `ending` with what it moved).
A hand-set `end:` before the last word is kept and warned about.

**The drop or a lift inside a part.** `drop` and `lift` take a scene id, seconds, a time inside a part, or a
narration cue: `MO.music({ drop: 'proof+1.2' })` (1.2 s into the part `proof`), `MO.music({ drop: 'cue:locked' })`
(the first time "locked" is said; `'cue:one turn#2'` the second; `{ cue: 'locked', scene: 'lock' }` only while that
part plays), or `MO.music({ drop: MO.cue('locked', { scene: 'lock' }) })` (the same, as seconds, in the film's own
script). `lift` (one or a list, the same forms) steps the band up a level with no breath before it — the soft lift on
an explainer's click, a second idea under the voice — and the sections after it keep that level until the drop.
`mo sound` prints them on its `shape` line. They shape the built-in directions; a written score (`#mo-score`) places
its own `!hit!` and dynamics.

**On the beat.** Lengths that land on the music: `mo scene fit --grid 120` (or `--grid 96/3`, three beats a bar)
moves every part's start to the nearest beat at or before its first word (a part never starts after its words) and
the film's end to the next bar line, so the close holds to a downbeat; `mo scene fit` prints which parts start on a
downbeat. A film with no voice: `mo scene fit --grid 120` takes the lengths as they are and puts them on the beat.
Then `MO.music({ bpm: 120 })` in the film, so the built-in direction (or your score's `Q:`) plays on that grid.

## Levels

**One target per film type** (engine `loudnessTarget`; `mo voice`, `mo sound`, `mo qa` and `mo review` all use it):
a narrated film −16 LUFS ± 2 (the voice is levelled there, the music sits under it); a narrated feed short (a tall
frame) −14 ± 2; a film with no voice −14 ± 2. A film made to sit at another level on purpose (a bedtime story, a replay
a presenter talks over) says so once with `MO.music({ lufs: -18 })` — that is then its target, for the voice too.
`mo qa` prints the MP4's loudness against it; the review brief judges against the same number.

Alone: music at −18 LUFS with effects on top, master at −14 LUFS integrated (X, Reels and 小红书 normalise near there), peaks limited to −1.5 dBFS, sub-30 Hz removed. Under narration the music sits 12 LU under the measured voice, ducks 10 dB under every word and is carved around 2 kHz. For a web page or a deck, −16 is calmer.

Under a voice, `mo sound`'s first line is the bed alone (`music + effects only … −28 LUFS`): the voice is mixed in at render, so the film plays near the voice's level — `mo qa` measures the MP4. A written score whose last note is held past the film's end is ended at the end with a short release (0.6 s; `MO.music({ release: 1.2 })` sets it, `release: 'fade'` fades instead); a score with notes still to start after the end is warned about and faded — cut bars after the last mark.

The bed under a voice is the film's to set: `MO.music({ bed: -9 })` puts the music 9 LU under the voice (from −20, barely there, to −6, a music-led film with a voice over it; −12 by default) and `MO.music({ duck: 6 })` dips it 6 dB under each word instead of 10 (0–14). Raise the bed for a film the music drives (a drop, a launch, a feed short where the beat is the hook: −9 to −8) and keep the default for an explainer or a lesson; a score's own gains do not move the bed, these do. `mo sound --bed -9` tries a level for one run (the report line `voice` shows the bed); put it in `MO.music` so `mo render` keeps it. The hits stay where they were: only the music moves.

Check what you can't hear:

```sh
ffmpeg -v error -i assets/sound.wav -lavfi "showspectrumpic=s=1600x400:legend=0:scale=log:fscale=log" spec.png
```

- Vertical stripes are the hits: are they where the picture lands, and not piled into one second?
- Then ask the user to listen. Taste in sound is theirs; what you can guarantee is sync, shape, balance and level.
