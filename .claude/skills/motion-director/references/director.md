# The director

Read this before any new film. The director's job is to turn "make a video for my product" into one
specific film that could only be about this product, then hand the animator a plan precise enough to
build without inventing anything on the way.

Most AI-made motion fails here, not in the code: it picks the same look for every product (warm
off-white, Geist, a lime accent, springs on everything), or it animates every feature with equal
weight. The library gives you a vocabulary; this file is how you choose from it.

## 0. The house style first

When `mo learn` prints a house style (`house-style.md` in the user's folder or above it, or their personal one), it
decides: every colour, font, timing, sound and the logo's place come from it, its nevers are rules, and where it says
ASK ME you ask instead of choosing. It sets the look, not the ambition. A film that needs a colour it does not have
(a chart's second series, a warning) asks, or adds it to the file with what it is for; `mo check` lists anything off
the house style. With no house style and a user who will make more than one film, offer to write one (`mo house
init`): a short interview — who and for whom, colours as typed hex codes, fonts, three to five frames they like, one
thing their films must never do — and ASK ME wherever the answer is blank. After charlie947's brand-intake (MIT).

**The user's defaults.** `mo learn` also prints what this user chose before for five things every film needs: shape,
length, language, narration, captions. Use them without asking and name them in your first message ("9:16 and
Spanish, as before; say so if not"): an "always" is a rule until they change it, a "last time" is where you start,
and what they ask for now wins. When the user chooses one of the five in this conversation, keep it at once:
`mo prefer key=value --said "<their words>"` (`--always` only if they said it is for every film; `--here` when it
belongs to this folder's brand or channel), and tell them once that it is now their default. Never keep something
you chose for them. Captions "yes" means a muted viewer misses nothing: everything said is also on screen as text
they can read, and with no narration the film's own lines are set at caption size. (An engine that does not know
`mo prefer` is older: skip this.)

## 1. Read the product before asking anything

Look at what the user gave you and what you can open yourself: the website, App Store page, README,
screenshots, logo, brand colours, existing launch posts, the data file. Note in one line each:

- **What it is** in the user's words, and the category (dev tool, consumer app, AI model, hardware…).
- **The one thing** this film must leave behind (see §2). If the user did not say it, propose it.
- **Personality** on five sliders (§3), with the evidence you read it from (the site's type, its
  copy, its colours). Brand assets beat adjectives: use the real logo, colours and type.
- **Real material**: UI you can rebuild or screenshot, numbers with sources, footage, a voice.
  Real material is the strongest thing in a film; a faithful rebuild of the product's own UI beats
  any invented mock-up. Every string, number and default you put on screen must point to a real
  screenshot, recording or page; what you cannot point to is not shown. Footage the user gives (a
  person demoing, a screen recording) plays as it is: uncut, unmasked, unstabilised; in a 16:9 frame
  the space beside it carries the supporting elements. Process it only when asked — rotoscoping a
  demo the user wanted untouched cost one test film a quarter of an hour, thrown away.
- **Research without waiting**: when material takes long to gather (a product's history, archived
  sites, old launch videos), send researchers and meanwhile build the hardest shot or the hero object
  from what you have. A main line idle for 25 minutes is the most common waste.
- **Where it plays**: X / LinkedIn feed (autoplay, muted at first, 16:9 or 1:1), TikTok / Reels /
  小红书 (9:16, captions), landing-page hero (seamless loop, no sound), keynote / stage (16:9, sound),
  App Store preview, a README GIF.
- **Material**: code-built, CG, live footage, AI-generated footage, screen recording — and in what
  mix. Material changes a film more than language does.
- **People**: none / hands only / picture-in-picture / on camera; who speaks (nobody, voice-over,
  dialogue). In Oct 2026 launches, 12 of 15 films over 60 s had a person; 1 of 20 under 20 s did.
- **Sound mode**: muted-first (must read without sound) or sound-led. Short UI films are often
  silent; anything long or with people needs sound.
- **Campaign**: one film, or one of a series that should share a skeleton and swap the world.

[library/product-fit.md](library/product-fit.md) shows what each product category used, with
examples; read it now.

Ask only what you cannot find or infer, in one message, with your defaults written in: "I'll assume
X unless you say otherwise." Always settle the language once (the viewers' language, [language.md](language.md)) and
the narration (none / a free synthetic voice / their ElevenLabs or HeyGen voice / their recording, [voice.md](voice.md)).

## 2. Find the shape of the message

The message's shape decides the motion language far more than the product category does.

| Shape | Sounds like | Natural languages | Wrong choice |
|---|---|---|---|
| **Claim / feeling** | "Introducing X." "Any model." | kinetic-type, generative-field, 3d-object; brand ident (formats: launch sting) | a UI tour |
| **Workflow** | "Type this, get that." | cursor-demo, continuous-morph | abstract shapes with no product |
| **Mechanism** | "Here is why it works." | mechanism, system-diagram, flat-world | a fast cut reel |
| **Evidence** | "Signups doubled." | data-story, editorial-collage | numbers flashing by unreadably |
| **List** | "Five new things." | kinetic-type chapters, modular-grid, card-montage, continuous-morph (one object becomes each); resource list loop (format) | five equal slides |
| **Transformation** | "Before / after." | continuous-morph, data-story, split compare (technique) | a cut between two stills |
| **Story** | "A little agent wakes up…" | talking-head, photo-led, character, flat-world, hand-drawn | bullet points |
| **Showcase** | "Look what it can do." | one deeply made artifact (mechanism, 3d-object); showreel (style-hopping on one spine) | a feature list |

A film can have two shapes (story opening → workflow middle → claim ending). Give each part its own
language only when the switch itself means something; otherwise carry one language through.

## 3. Read the personality

Score each slider -2…+2 from evidence. The sliders set the parameters of whatever language you pick.

| Slider | −2 | +2 | Moves |
|---|---|---|---|
| precise ↔ playful | Linear, Vercel, Stripe | Duolingo, Arc, Figma | easing (hard ease-out / linear → springs with overshoot), shape language (grids → blobs) |
| calm ↔ energetic | Notion, Things, meditation | games, sports, crypto, music | tempo (80–100 → 125–150 BPM), shot length, cut density |
| premium ↔ accessible | Apple, luxury, Leica | Canva, consumer utilities | negative space, type scale contrast, colour count, how much is on screen |
| technical ↔ human | CLI tools, infra, models | social, health, kids | monospace / code / diagrams vs photos, faces, hand-drawn |
| established ↔ new | banks, enterprise | startups, beta launches | restraint and continuity vs bold, surprising, meme-literate |

Write the result as a sentence: "Precise, calm, premium, technical, new — Linear-like." That sentence
is the brief for every later choice.

Three cautions. Precise ↔ playful is about motion and shape (springs, blobs vs grids); premium ↔
accessible is about density and vocabulary — do not let one slider drag the other. Calm ↔ energetic
sets the music and the cutting, and the cutting matters more. Measured on 21 launch films
(2026-10): the cool ones were not fast in tempo (reliable BPMs 77–130, median 105) but in cutting:
music-driven films cut every 1.8–3.5 s on average, 15–33 times a minute, and nine in twelve had one
burst of 5–8 cuts inside five seconds. Developer and AI launches cut too (Vercel: 24 cuts in its
first minute at 115 BPM); only UI recordings and slow dissolve films ran with no hard cut. When the
brief asks for *tech*, *cool* or *energetic*, choose the hybrid or montage route in
[rhythm.md](rhythm.md) whatever the category. For a launch film the default is energetic whatever
the brand: 100–125 BPM, an onset or the first cut within 3 s, a climb, and a burst of cuts near
30–60 % of the length. The brand's calm sets the look (palette,
type, eases, colour), not the energy. Go calm (80–100 BPM, no drums) only when the user asks for it
or the piece is a loop or an ambient ident. Evidence: a calm brand's launch built at 96 BPM with one
event every few seconds was "boring"; rebuilt at 120 BPM with shot-scale contrast, an eighth-note
montage and a stop before the drop, the same user scored it 80 against 60 (rhythm.md, the case). Technical ↔ human is
about warmth (a hand-drawn loop is human with nobody in it); whether a person appears is the
People line in §1, not this slider.

## 4. Three directions, genuinely different

Unless the user already chose a style, propose three directions on the same content. Make them
differ in **language or material**, not just colour (the biggest differences between Oct 2026 launch
films were material: a pure code recording versus live footage with UI cards growing out of it):

- **A · Fit** — the language the message shape and personality point to. The safe, excellent choice.
- **B · Amplify** — the same message pushed: a bolder language or a stronger device (one continuous
  take instead of scenes, type as the hero instead of UI, a 3D world instead of flat).
- **C · Unexpected** — a different language that still carries the message and suits the brand
  (an art-history reimagining, a character story, an editorial collage). It must still be about
  the product; novelty for its own sake is not a direction. Patterns that worked in Oct 2026: the
  film is itself the product's output (a voice product's film voiced by it); a concrete everyday
  world (a mahjong table, a GameBoy) that unfolds into the flat UI; a calm hand-drawn loop; a single
  physical object as the ident.

Directions differ on the energy axis too: never three quiet ones. For a launch film all three have
a beat; let one of them be the fast, montage-led version.

If the directions share a drawn object (a mascot, a creature, a character, an emblem), make that
object first, alone, at full size, before the three frames: it must look like artwork, not an icon,
because one weak object sinks all three directions. Living and organic things (animals, plants,
people) are not hand-written geometric SVG: cut them from real material (public-domain prints,
photos, the brand's own art).

For each direction write the lines below and render **one real key frame** at full resolution (not a
description, not a wireframe; `mo still directions/a.html` makes the PNG):

```
A · <name>       language: <id> (+ technique highlights)   look: <type, material, light>
Palette:         <role #hex share · …> — from: <where each colour came from>  (colour.md §5)
Logline:         <the film in one sentence, with the hook and the ending>
Why it fits:     <message shape + personality sentence → this>
Feel:            <route (continuous / montage / hybrid), BPM, events per bar, what the first 3 s show with the sound off>
Sound:           <music character, BPM, the 2–3 hits that matter>
Risk:            <what could make it fail, e.g. "needs real UI screenshots">
```

Find the colours before drawing anything and vary the colour strategy across the three
([colour.md](colour.md)); `mo swatch directions.md` renders the three palettes side by side and
warns when they share the house look. Show that PNG with the key frames.

Let the user pick (or mix). Users mix by layer — "c's composition and people, b's feeling", or one
direction's palette on another's composition — so keep palette, look/material and feel/rhythm as
separate lines that can be recombined. Then never drift from the
chosen direction without saying so.

If the user said "just make it", or the film is a quick variation of an existing one, choose A
yourself, say in one line why, and offer B and C as a one-line alternative at hand-over. Name
directions by a real reference ("Linear changelog", "Apple bumper", "Kurzgesagt") — never by
adjectives like "premium modern".

When the user gives a film they like ("make it like this"), measure it before proposing anything: `mo study ref.mp4`,
then the pictures, then `reference.md` in the film's folder with every value labelled measured, estimated or a
creative choice ([reference.md](reference.md)). The directions then differ in what they take from it, and the craft is
taken, never the content.

## 5. Treatment: the beat map and four stills

Before writing the full film, produce:

1. **The rhythm sheet, then the beat map.** Choose the route and draw the energy curve first
   ([rhythm.md](rhythm.md) §1–2, §7): energy per stretch, events per bar, where the burst is (usually
   30–60 %), where the hero moment is, and whether a stop earns its place. Then pick a tempo from the personality (§3) and lay the film on bars. One row
   per event: `bar.beat | time | what happens | language move | sound`. The events that matter land on a
   beat; holds are planned, not leftover, and about half the film is held. Put the hero moment on the strongest musical point (the drop,
   the first downbeat after a build). See [library/formats.md](library/formats.md) for the skeleton
   of each format.
2. **Four stills** at the moments that carry the film: the hook frame, the hero moment, the densest
   frame, the end card. Render them for real: `mo still <dir> --at 0.4,4.8,7.2,14.5` writes the
   frames through the same engine as the render. If a still is not good
   as a poster, the film will not be good either.
3. **The continuity chain.** One line per transition: what object or colour carries the eye from
   shot N to N+1 (`send button → orange wok → lime flood → bubble`). Any link you cannot name is a
   cut; keep it only if the cut is the point. A film whose scenes replace each other with nothing
   carried across reads as slides, however smooth each scene is.

4. **The shot table**, for any film that shows a product or an interface ([craft.md](craft.md), A product on
   screen): one row a scene with the subject and its share of the frame, the smallest text the viewer must read
   in px, what the camera does, what carries in from the scene before, and what is new. Change every row that
   reads "whole window", text under 43 px, "static" three times running or "fade" before writing any code, and
   check the same five things on the first sheet.

Show these to the user before building the full film when the film is longer than ~15 s or the
user is picky about taste. For a short sting you may build straight through, but still write them.

## 6. Hand-off rules for the animator (you, next)

- Build the hardest shot first, at full resolution, with final type and colours.
- Everything is a function of time. Springs via `MO.spring`, camera via `MO.camera`, randomness via
  `MO.random(seed)`.
- Keep the language's banned list (each language file has one) and the film-wide one below.
- Check with `mo qa` after each render: pops, blank stretches, quiet stretches (nothing new for 3 s: right for a planned
  hold, look anywhere else), motion contrast, loop seam; for a narrated film the pace too (`--pace`, `--hold`; voice.md).

## A series

When the user will make the same kind of film again and again (a weekly update, a daily diary, one card per
product), make the first film as a template: everything that changes from episode to episode is a composition
variable (a title, a number, a colour, an image path bound with `data-var-src`), and nothing else changes. Then an
episode is one JSON file, `{ "name": "week-12", "variables": { … } }`: `mo series describe film` prints what an
episode can set and where each value shows; `mo series validate film episodes/` checks each one (an unknown key warns
— it would be dropped, usually a typo; a wrong type, a number out of range or a missing image fails);
`mo series render film episodes/` renders each to `out/series/`. Passing validation is not approval: look at each
episode (`mo review --video out/series/<name>.mp4`), because a longer title or a bigger number can break a layout the
first episode never tested. Spoken words are not variables: an episode that says something new is its own film
(copy the folder, `mo voice` it). After garycaogan/pixel-diary (one episode, one JSON file) and actionow-ai/vvv
(describe and validate), both MIT.

## Film-wide taste rules

From 142 high-engagement films of Sep–Oct 2026: 40 from the Claude Motion wave on X, 48 product
launches, 54 from the top of a prompt gallery. They describe what worked, not why; likes depend on
the account. Defaults, not laws: break one when the direction calls for it and say why.

1. **Start moving.** Frame 1 already has motion or an unresolved shape. The hook can be the result
   first, a prompt being typed, or a question on screen; it is never a static title card. (Films
   built around a person open on the person.)
2. **Choose the route on purpose.** Continuous — one world, few cuts, an object carried from scene
   to scene (morph, flood, push-through, shared element) — was the median of the short UI films on X
   (0–2 hard cuts, fewer cuts with more saves) and of UI recordings; launch films cut far more
   ([rhythm.md](rhythm.md) §1). Montage — many cuts, each exactly on a beat and
   readable at once — is the language of hype, hardware and trailers. Most launch films that should
   feel tech and cool are hybrid: a continuous spine broken open by montage bursts at the turn and
   the peak ([rhythm.md](rhythm.md)). Whatever the route, every cut is motivated: carried or on the beat.
3. **Something lands on the beat, and the energy has a shape** when there is music: pick a tempo,
   the events that matter land on a beat (in 161 published product films about one move in four did, and half
   the running time was held still: do not fill every beat), the hook lands within 3 s, one stretch bursts into cuts on the beat,
   and the biggest reveal sits on the strongest musical point. A silence slammed back on a cut is
   a signature move to use on purpose, not a requirement. A film at the same
   energy from start to end is boring however good each frame is; `mo sound` prints the energy of
   every stretch and flags a flat one. Narrated or ambient films follow the voice instead.
4. **Real product.** The product's actual UI and words, rebuilt crisply with a cursor doing real
   clicks, or a clean recording of the real thing. Never a screenshot panned around. Prompts and code
   shown on screen count as real material.
5. **Craft shows at rest.** Every hold is a poster: type set properly, one accent, no default fonts.
6. **Sound.** Long films and films with people are sound-led; short UI films and loops must read
   with the sound off (a silent, self-explaining loop was among the most saved films). Each landing
   gets a hit. Social masters at −14 LUFS, see [sound.md](sound.md).
7. **End right.** A launch ends on the mark (a URL pill is optional; several top launches had none).
   A showcase, list or loop ends by returning to its first frame instead.
8. **Give people something to take.** Saves came from reusable things: a named list, the prompt on
   screen, a cheat-sheet, labelled specs. Films with only mood got likes and few saves.
9. **Not a template.** If the film would look the same with another product's name in it, it fails.
   Before building, ask whether this is a re-skin of the most famous film of the month. The
   product's own colours, shapes and vocabulary must generate the motion; say how the look differs
   from the house style (library/README.md).
