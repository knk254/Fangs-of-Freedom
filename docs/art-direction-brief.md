# Art Direction Brief — Savannah Guerillas

## Game frame

- **Player fantasy:** Command a tight-knit squad of tactical savannah wildlife guerillas on high-tempo 2D run-and-gun / precision platforming missions across sunset savannah outposts.
- **Core verbs:** Run, jump, wall-climb, velocity-dash (Kazi), burrow/demolish (Mosi), talon-glide/dive-stomp (Jalia), trunk-blast/heavy-stomp (Tembo), armored-roll/deflect (Zola).
- **Engine and renderer:** Phaser 4 (WebGL with `pixelArt: true`, `roundPixels: true`, Arcade Physics at 60 Hz fixed step).
- **Target platforms:** Desktop & mobile web browsers (16:9 viewport).
- **Camera/view/facing:** Strict side-view 2D platformer. Default sprite facing is **right**; left facing uses horizontal flip (`flipX`).
- **Native viewport and common display scale:** `480x270` native pixel canvas (16:9), integer-scaled (`Phaser.Scale.FIT`, nearest-neighbor crisp rendering) to 960x540, 1440x810, or 1920x1080.
- **Typical asset size on screen:** `16x16` world tiles. Standard squad characters (Kazi, Mosi, Jalia, Zola) occupy `64x64` frames (~36–46 px tall); heavy character (Tembo) occupies `80x80` frames (~56–62 px tall).

## Visual system

- **Shape language:** Expressive, readable silhouettes inspired by classic 16-bit/32-bit arcade tactical pixel art. Distinct head/gear silhouettes per character (Kazi's trailing bandana + lean cheetah crouch, Mosi's red beret + shovel, Jalia's crest feathers + wings, Tembo's tusks + back tank, Zola's curved armored shell + spiked wheel).
- **Silhouette priorities:** Character outlines and tactical gear must read immediately at 1x native scale (`480x270`) against dusty sunset ochre and olive savannah backdrops.
- **Value structure:** Mid-low value ground/props, mid-value atmospheric sunset sky, high-contrast characters with dark outlines (`#1b1410`) and warm top-left sunlit highlights (`#f6d58e`).
- **Palette roles and exact swatches:**
  - Deep Ink Outline: `#1b1410`
  - Tactical Olive Dark / Mid / Light: `#2f3b26`, `#556638`, `#7d8e52`
  - Savannah Ochre / Kazi Fur: `#c97b2c`, `#e8a846`, `#f6d58e`
  - Earth / Sandbag / Dirt: `#5c3d28`, `#8f623d`, `#c49562`
  - Steel / Knife / Armor: `#47525c`, `#808e99`, `#c7d3db`
  - Accent Red (beret / danger / fire): `#b83227`, `#e85d35`
- **Materials and surface cues:** Matte canvas/cloth (vests, bandanas), spotted fur/feathers/scales with clustered pixel dithering, brushed steel speculars on blades and armor plates.
- **Edge/line treatment:** 1 px dark warm-brown/charcoal outer outline (`#1b1410`), selective dark interior separation between limbs and gear. No soft anti-aliased fringes on outer silhouettes.
- **Lighting direction and contrast:** Warm golden-hour sunset light from upper-left; cool-plum/brown shadow tones on lower-right undersides.
- **Detail density and focal hierarchy:** High contrast on faces, headgear, and active weapons/abilities; calmer mid-tones on torsos and legs.
- **Motion character:** Snappy arcade timing — clear anticipation frames, exaggerated forward lean on dashes, crisp dust puffs and afterimage trails.
- **Explicit exclusions:** No baked drop shadows, no UI text/labels inside sprite sheets, no pseudo-pixel soft gradients or checkerboard transparency.

## Technical contract

- **Asset dimensions/aspect:** `256x256` PNG sprite sheet per standard character (`4x4` grid of `64x64` frames).
- **Alpha/background:** True 32-bit RGBA PNG with 100% transparent background and de-fringed edges.
- **Grid/tile/frame size:** `16x16` world tiles; `64x64` character frames (`4` cols × `4` rows: Row 0 Idle, Row 1 Run, Row 2 Jump/Air, Row 3 Signature Ability + Wall-Climb).
- **Anchor/pivot/baseline:** Bottom-center (`x = 32`, `y = 62` inside `64x64` frame) so feet stay locked to the ground across every animation.
- **Filtering/mipmaps/compression:** Nearest-neighbor filtering (`pixelArt: true`), no mipmaps, lossless PNG.
- **Color space:** sRGB.
- **Texture/poly/material budgets:** ≤ 64 colors per character sheet; ≤ 1 MB total sprite sheet footprint for the full 5-character roster.
- **Naming and folders:**
  - Reference art: `docs/reference/`
  - Raw generations: `assets/raw/`
  - QA previews & reports: `assets/previews/`
  - Production game assets: `public/assets/sprites/`

## Visual target

- **Approved seed/reference paths:** `docs/reference/characters.jpeg`
- **Required do/don't examples:** Match Kazi's exact proportions, olive headband, tactical chest rig, dog tags, spotted fur, and combat knife from `docs/reference/characters.jpeg`.
- **Native-scale gameplay capture:** Verified via `assets/previews/kazi-preview.png` and live Phaser testbed capture.
- **Approval owner/date:** Pending user review on Kazi hero target (2026-12-24).
