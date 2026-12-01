# CRT switch-on: what a real tube does, and what a browser can draw of it in a second

Research for [#196](https://github.com/shrujancheruku/shrujancheruku.github.io/issues/196) (map: [#195](https://github.com/shrujancheruku/shrujancheruku.github.io/issues/195)).

**Question.** What are the visible phases of a CRT television or monitor being switched on (and off), in order and with rough timings? Which are recognised at once as "an old screen turning on"? How have web pages reproduced each one cheaply, and does each technique work before any script loads (pure CSS) or need the WebGL canvas?

**Method.** Read on 1 December 2026 from the sources below. Timings marked *derived* are computed here from the cited code; the source does not state them. Anything no source backed is marked **not verified**, and gathered again under [Not verified](#not-verified).

| Tag | Source | What it is |
| --- | --- | --- |
| `TV` | [Notes on the Troubleshooting and Repair of Television Sets](https://repairfaq.org/sam/tvfaq.htm), v3.30 | Samuel Goldwasser's sci.electronics.repair FAQ; includes passages from a Philips video engineer |
| `MON` | [Notes on the Troubleshooting and Repair of Computer and Video Monitors](https://repairfaq.org/sam/monfaq.htm), v3.22 | Same author, monitors |
| `CRT` | [TV and Monitor CRT (Picture Tube) Information](https://repairfaq.org/sam/crtfaq.htm), v2.02 | Same author, the tube itself |
| `PAT` | [US 4,275,338, Anti-spot burn protection for CRT](https://patents.google.com/patent/US4275338) (Zenith, filed 1979) | Patent background on switch-off |
| `EB` | [`ElectronBeam.java`](https://github.com/aosp-mirror/platform_frameworks_base/blob/jb-mr1-release/services/java/com/android/server/power/ElectronBeam.java), Android 4.2 | Android's shipped "CRT" screen-off animation |
| `DPC` | [`DisplayPowerController.java`](https://github.com/aosp-mirror/platform_frameworks_base/blob/jb-mr1-release/services/java/com/android/server/power/DisplayPowerController.java), Android 4.2 | Its durations and on/off switch |
| `PEN` | [lbebber, "CSS CRT screen effect"](https://codepen.io/lbebber/pen/XJRdrV), SCSS read from the [Wayback copy of 12 Aug 2019](https://web.archive.org/web/20190812001412id_/https://codepen.io/lbebber/pen/XJRdrV.scss) | The widely copied pure-CSS turn-on and turn-off |
| `MDN` | MDN pages linked inline | Browser behaviour |
| repo | `src/lib/crt.ts`, `src/scripts/crt.ts`, `src/layouts/Desktop.astro` at `dc6824f` | What the crt effect can draw today |

## Summary

1. **A real CRT's switch-on is slow and mostly invisible.** A click, a degauss hum that is over in a few seconds, then a dark screen for 15 to 20 seconds until the cathode is warm and the picture is there. No source read describes a line or dot at switch-on.
2. **The line and the dot belong to switch-off.** The raster collapses to a line, then a spot, which fades. That is the documented, expected behaviour of old sets.
3. **What recreations call "turning on" is the switch-off run backwards, plus a brightness settle.** Both Android and the best-known CSS version are built this way, and Android shipped only the off direction.
4. **Everything needed for a one-second version is pure CSS** (`transform`, `opacity`, `filter`, `clip-path` on the screen element), so it can start at first paint, before the script bundle. This repo's WebGL canvas cannot do the geometry at all: it is a multiply overlay that never samples the page.

## What a real CRT does

### Switch-on, in order

| # | Phase | Timing | Visible? | Source |
| --- | --- | --- | --- | --- |
| 1 | **Degauss.** Mains current through the coil round the tube, cut off by a thermistor as it heats. Heard as a hum. | Starts at power-on from cold. Active for "the second or two"; the current decays "over a matter of several seconds". | Usually not: it "would normally cause a shaking or vibration when you first turn it on but you normally do not notice it since the CRT is not warmed up". Seen as a shake only on an already warm tube (a monitor's degauss button). | `MON` [How often to degauss](https://repairfaq.org/sam/monfaq.htm#monhodeg), [My monitor has the shakes](https://repairfaq.org/sam/monfaq.htm#monmmshakes); `CRT` [What is Doming?](https://repairfaq.org/sam/crtfaq.htm#crtdom) ("you can usually hear a hum") |
| 2 | **Dark wait** while the CRT filament heats the cathode. | "You have to wait 20 seconds for the picture to appear" (solid-state TV). "Around 15 seconds" for a monitor back from full shutdown; "20 seconds or more". Valve-era sets: "a few minutes (at least)". | A dark screen. | `TV` [About instant-on TVs](https://repairfaq.org/sam/tvfaq.htm#tvainsontv), [Old TV requires warmup period](https://repairfaq.org/sam/tvfaq.htm#tvoldtrwp); `MON` [power saving modes](https://repairfaq.org/sam/monfaq.htm#monhmkepsm), [Monitor life](https://repairfaq.org/sam/monfaq.htm#monmlecal) |
| 3 | **Picture arrives and brightens.** | Not timed by any source. A slow rise to full brightness is called a sign of "an old tired CRT", not normal behaviour. | Yes. | `MON` [Old monitor requires warmup period](https://repairfaq.org/sam/monfaq.htm#monomrwp) |
| 4 | **Settling.** Size, focus and convergence drift as parts warm. | Service adjustments are made after 15 to 30 minutes of warm-up. | Barely. | `MON`, `TV` adjustment sections |

Two things often drawn at switch-on have no backing as normal switch-on behaviour:

- **A horizontal line that opens into the picture.** Not described at switch-on in `TV`, `MON` or `CRT`. A picture that starts vertically squashed and grows appears only as a fault report (drifting capacitors). **Not verified** as normal for any era, including valve sets.
- **Bloom.** The FAQ defines blooming as the raster *growing with bright content* because the high voltage sags: 1 to 2 percent from black to white is normal, 10 percent is a fault ([`TV` Blooming or breathing problems](https://repairfaq.org/sam/tvfaq.htm#tvbloom)). It is a property of a running set, not a switch-on phase. A brief oversize picture as a cold set comes up is plausible from the same mechanism but **not verified**.

### Switch-off, in order

| # | Phase | Timing | Source |
| --- | --- | --- | --- |
| 1 | **Raster collapses**: to a horizontal line, then a spot at the centre. Deflection stops while the tube still has high voltage and a hot cathode. The line is far brighter than the picture was ("when it collapses to a line it is 480 times as bright"). | Not timed; a fraction of a second in the recreations below. | `TV` [Comments on bright spot at power-off](https://repairfaq.org/sam/tvfaq.htm#tvcbspo); `PAT` ("Collapse of the horizontal and vertical sweeps ... produces a stationery bright spot") |
| 2 | **Spot fades.** "With really old TVs, it was almost expected that when shut off, the raster would collapse to a spot which would then gradually fade away." | Seconds. | `TV`, same section |
| 3 | **Afterglow**: a broad faint glow, or a small spot, from the still-warm cathodes. | "A few seconds to minutes." | `TV` [Phantom spot or blob on CRT after set is shut off](https://repairfaq.org/sam/tvfaq.htm#tvphanspot) |

Later sets hid this on purpose: they are "blanked for a few seconds after power-off", or deliberately "unblanked as the raster collapses to discharge the high voltage quickly with a white flash"; sets for the Asian Pacific market drove the beam to black instead because buyers "don't like a white flash" (`TV`, same two sections). So the collapse to a line and dot is specifically the look of an *old* set.

## Which phases read as "an old screen"

No source measures recognition. This section is inference from what was documented as expected and from what shipped; treat the ranking as **not verified**.

1. **Collapse to a bright line, then a dot** (and its reverse). Strongest. The FAQ calls it "almost expected" of old TVs; Android shipped it as the screen-off animation for every phone, in a class named `ElectronBeam` whose doc comment is "Bzzzoooop! \*crackle\*" (`EB` lines 41-51); the CSS pen is built on it.
2. **Overbright flash settling to normal brightness**, with the picture slightly oversize. Both recreations use it; it has a real basis in the white flash and in blooming.
3. **Slow fade up from dark.** Truest to a real switch-on, but on its own it is just a fade, and the real thing takes 15 seconds.
4. **Degauss wobble.** Real, but on a real set it is normally unseen at switch-on, and it is known mainly to people who used late CRT monitors with a degauss button. The sound carries most of it, and the switch-on is silent.
5. **Afterglow, static crackle, whine.** Switch-off only, or sound only. Not usable.

## How it has been reproduced

### Android `ElectronBeam` (a GL quad showing a screenshot)

- **Off: 400 ms** (`DPC` line 111), split in half (`EB` lines 63-64, 228-232).
  - First half, *derived* 0 to 200 ms: the picture collapses vertically to a line while growing wider, the red, green and blue planes at slightly different rates so the colours part and rejoin, with a white highlight added over it (`EB` `drawVStretch`, lines 245-315; quad height `dh - dh*a`, width `dw + dw*a`, lines 345-351).
  - Second half, *derived* 200 to 400 ms: "a thin white horizontal line that fades as it expands outwards", 1 px tall (`EB` `drawHStretch`, lines 317-343, 353-359).
- **On: 250 ms**, the same thing reversed, and **switched off by default**: `USE_ELECTRON_BEAM_ON_ANIMATION = false`, because "Playing the animation can also be somewhat slow" and there was no guarantee of fresh content behind it (`DPC` lines 76-80, 110).

Note the dot is absent: Android ends on a widening, fading line.

### lbebber's CSS pen (pure CSS on the screen element)

Only `transform`, `filter` and `opacity`, in two `@keyframes`; a checkbox toggles them, no script.

- **`turn-off`: 0.55 s**, `cubic-bezier(0.230, 1, 0.320, 1)`, `forwards`.
  - 0 to 60% (*derived* 0 to 330 ms): `scale(1, 1.3)` to `scale(1.3, 0.001)`, `brightness(1)` to `brightness(10)`. The picture squashes to a wide, overbright line.
  - 60 to 100% (*derived* 330 to 550 ms): to `scale(0, 0.0001)`, `brightness(50)`. The line shrinks to a white dot and is gone.
- **`turn-on`: 4 s**, linear, `forwards`.
  - 0 to 9% (*derived* 0 to 360 ms): the picture at `scale(1, 0.8)` and `brightness(30)` rolls vertically twice (`translate3d(0, 100%, 0)`, jump to `-100%`, back down), widening to `scale(1.3, 0.6)` and fading to `opacity: 0`. A white, rolling, unlocked picture.
  - 11% (*derived* 440 ms): full size, `contrast(0) brightness(0)`: black.
  - 11 to 100% (*derived* 440 ms to 4 s): fades up to `contrast(1) brightness(1.2) saturate(1.3)`. The slow warm-up.

Its always-on flicker and scanlines are a pseudo-element with stepped random `opacity` (0.15 s loop) and two `linear-gradient`s (2 px rows, 3 px RGB columns).

### What each phase costs in a browser

| Phase | Cheapest technique | Pure CSS, before any script? | Could the crt canvas draw it? |
| --- | --- | --- | --- |
| Line opening to full picture (and the reverse) | `transform: scale(x, y)` keyframes on `.screen` (`PEN`), or `clip-path: inset()` keyframes, which reveal without squashing the content | Yes. `transform` is animated in composition without repaint ([MDN](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Animation_performance_and_frame_rate)); `clip-path` animates for basic shapes ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/clip-path)) | Reveal only: a black mask with a slit that opens. Not the squash |
| Dot | The same `scale` taken to near zero on both axes (`PEN`), or a small radial-gradient element | Yes | Yes, as a mask |
| Overbright flash, brightness settle | `filter: brightness()` above 1 easing to 1, with `contrast()` / `saturate()` (`PEN`); values over 100% are allowed ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/filter-function/brightness)) | Yes | Darkening only (a multiply cannot exceed 1). The lift is already a CSS `backdrop-filter` on the canvas |
| Bloom (oversize settling to size) | `transform: scale(1.02)` easing to `scale(1)` in the same keyframes | Yes | No |
| Fade up from dark | `opacity`, or `filter: brightness(0)` to 1 | Yes | Yes (a uniform dimming factor) |
| Vertical roll | `translate3d` jumps (`PEN`) | Yes | No |
| Colour planes parting (Android) | Three texture draws with colour masks (`EB`). In CSS only an approximation: coloured `drop-shadow` or `text-shadow` offsets | Approximation only | No, without a rewrite |
| Degauss wobble | No web source found. Would be a short decaying `transform` wobble with a `hue-rotate()` swing, or a displacement shader over a captured image | CSS approximation only (**not verified** against any implementation) | No, without a rewrite |
| Scanlines, mask, flicker, rolling band | Already drawn by the crt canvas; `PEN` does them with gradients and stepped `opacity` | Yes in CSS | Yes, today |

## What this means for this repo

- **The crt canvas cannot draw the look.** It is an opaque WebGL 2 canvas with `mix-blend-mode: multiply` over the screen; "the site itself is never drawn into it" (`src/scripts/crt.ts`, `src/layouts/Desktop.astro`). Its shader can only darken pixel by pixel. So it could mask (a slit opening, a dimming ramp) but not scale, roll, brighten past normal or split colours. Doing those in WebGL would mean capturing the page into a texture, which is the shader rework the map rules out.
- **CSS can start at first paint.** The script bundle is a module, and module scripts are deferred ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script)), so the canvas starts late. A CSS animation on `.screen` needs nothing from it.
- **"Pure CSS" still needs one line of inline script for the standing rules.** CSS can honour reduced motion (`prefers-reduced-motion`) and the crt choice (`html[data-crt]`, which the existing inline head script already sets before first paint). It cannot know "once per session": that needs a `sessionStorage` read, which fits in that same inline script. Cutting to the settled desktop on input needs a listener too.
- **Animating `.screen` carries the canvas with it**, since the canvas is its child. Whether `filter` on `.screen` disturbs the canvas's `backdrop-filter` lift is **not verified**; a prototype should check it, or animate the children instead.

## A one-second version to choose from

A synthesis of the above, not something any source prescribes. Timings are starting points for the prototype.

| Beat | Time | Drawn with |
| --- | --- | --- |
| Dark screen, then a thin overbright horizontal line at the centre | 0 to about 150 ms | `clip-path: inset()` or `scale(1, 0.005)`, `brightness()` well above 1 |
| The line opens vertically to the full screen, a touch oversize | about 150 to 450 ms | the same property easing to full; `scale(1.02)` |
| Brightness and size settle to normal | about 450 to 900 ms | `brightness()` and `scale` easing to 1 |
| Optional: scanlines and flicker fade in last, when the canvas is up | whenever the script arrives | the existing shader |

Left out on the evidence: the degauss wobble (unseen on a real set at switch-on, needs sound), the dot (a switch-off beat; Android drops it too), the vertical roll (reads as a fault), and the true 15-second warm-up.

## Not verified

- That a healthy CRT of any era shows a line opening into the picture at switch-on. No source read says so; the line is documented only at switch-off.
- That the picture is briefly oversize or bloomed at switch-on. Inferred from the blooming mechanism.
- How the picture's brightness rises once the cathode is warm (curve and duration). No source times it.
- The visual of degauss beyond "shaking or vibration". The colour swirl is common knowledge but uncited here; Wikipedia's [Degaussing](https://en.wikipedia.org/wiki/Degaussing) says the image shakes "dramatically for a short period of time", and that section has no citations.
- The ranking of which phases are most recognisable. Inferred from adoption, not measured.
- Any web or shader implementation of the degauss wobble. None found.
- That `filter` and `clip-path` animations stay off the main thread in every browser. MDN names only `transform` and `opacity` as handled in composition.
- The live CodePen. It refused automated fetches; the SCSS was read from the 2019 Wayback copy and may differ from today's.
