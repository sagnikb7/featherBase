# FeatherBase design system

## 1. Field guide direction

FeatherBase should read like a field guide. Give the photograph and common name the strongest hierarchy. Use Newsreader for species and Manrope for controls. Use DM Mono for identifiers and measurements.

Use the existing paper, forest, and Midnight surfaces. Reserve saturated color for a real status, a selected control, the primary action, or a small taxonomy marker. Use theme text colors for the words beside those markers. Use even boundaries or hairline dividers to group content. Accent stripes, idle shimmer, and ambient colored glow are outside this visual language.

Keep repeated interactions spatially stable. Hover, focus, and press should communicate the same destination without moving the target.

---

## 2. Revised Design Tokens

### 2.1 Color Palette

#### Light theme

Light uses paper (`#f5f3ec`), ivory panels (`#fffefa`), pale botanical greens for inputs and hover states, and forest ink (`#17261f`). The search boundary uses `--color-input-border`, visibly stronger than decorative dividers. Violet and amber text have dedicated light-theme ink tokens.

Check rendered light-theme pairs against [WCAG text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). The homepage and Settings review measured 6.71:1 for the search placeholder, 7.50:1 for selected filters, 3.89:1 for the search boundary against the field, and 8.40:1 for the focus accent against paper.

#### Dark theme (primary — significant rework)

| Token | Before | After | Why |
|---|---|---|---|
| `--color-bg` | `#0d1512` | `#0c1210` | Deeper true-dark base |
| `--color-bg-raised` | `#141e1a` | `#162220` | More contrast from bg |
| `--color-bg-input` | `#1a2824` | `#1e2e29` | Wider separation from raised |
| `--color-bg-muted` | `#253530` | `#2a3b35` | Interactive states need visibility |
| `--color-text` | `#e1e3de` | `#e8eae5` | Brighter — 92% vs 88% luminance |
| `--color-text-muted` | `#8a9b94` | `#96a9a1` | +8% brightness for mobile readability |
| `--color-text-faint` | `#5e6f68` | `#6d7f77` | Was too faint, especially on mobile |
| `--color-border` | `rgba(193,200,196,0.1)` | `rgba(160,190,178,0.14)` | Borders need to read |
| `--color-divider` | `rgba(193,200,196,0.06)` | `rgba(160,190,178,0.12)` | Row dividers must be visible |
| `--color-accent` | `#86d4be` | `#7ecdb7` | Slightly desaturated, easier on eyes |
| `--color-accent-light` | `rgba(134,212,190,0.1)` | `rgba(126,205,183,0.13)` | Slightly more visible hover states |
| `--glass-bg` | `rgba(13,21,18,0.7)` | `rgba(12,18,16,0.80)` | More opaque for text readability |

### 2.2 Elevation System (New)

Replace `--shadow-card: none` with a proper elevation scale:

```css
:root {
  --shadow-xs: 0 1px 2px rgba(0,0,0,0.05);
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.04);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.07), 0 1px 3px rgba(0,0,0,0.05);
  --shadow-lg: 0 8px 32px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.05);
  --shadow-up-sm: 0 -1px 6px rgba(0,0,0,0.06);
}

.dark {
  --shadow-xs: 0 1px 2px rgba(0,0,0,0.20);
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.24), 0 1px 2px rgba(0,0,0,0.14);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.28), 0 1px 3px rgba(0,0,0,0.18);
  --shadow-lg: 0 8px 32px rgba(0,0,0,0.35), 0 2px 6px rgba(0,0,0,0.18);
  --shadow-up-sm: 0 -1px 6px rgba(0,0,0,0.18);
}
```

Subtle surface gradient for panels (adds dimensionality without a second color):
```css
:root {
  --surface-gradient: linear-gradient(180deg, rgba(255,255,255,0.04) 0%, transparent 100%);
}
.dark {
  --surface-gradient: linear-gradient(180deg, rgba(255,255,255,0.025) 0%, transparent 100%);
}
```

### 2.3 Typography

#### Scale

| Token | Before | After | Why |
|---|---|---|---|
| `--text-xs` | `0.75rem` (12px) | `0.8125rem` (13px) | 12px is below comfortable mobile minimum |
| `--text-display` | `2.75rem` (44px) | `2.5rem` (40px) | Let weight do the work, not size |

All other scale values unchanged.

#### Weight corrections

| Element | Before | After | Why |
|---|---|---|---|
| Header brand title | 300 | 400 | 300 is ghostly for nav branding |
| Bird name (list row) | 400 | 500 | Must anchor the row visually |
| Bird name (detail hero) | 500 | 600 | Hero element needs presence |
| Scientific name (everywhere) | italic 300 | italic 400 | 300 italic nearly invisible in dark mode |
| Group chips text | 600 @ 10px | 600 @ 11px | Below minimum readable size |
| Meta labels (detail) | 600 @ 10px | 700 @ 11px | Same — must be legible |
| Detail callout text | 300 | 400 | 300 on mobile dark mode is unreadable |
| Panel title icons | opacity 0.6 | opacity 0.8 | Icons should guide, not hide |

#### Rule: no weight below 400 in dark mode, no text below 11px anywhere.

#### Font role assignments

Each font has a strict domain. Mixing them outside their domain is a bug.

| Font | Token | Domain |
|---|---|---|
| Manrope | `--font-sans` | Labels, buttons, chips, meta labels, UI chrome, section headers |
| Newsreader | `--font-serif` / `--font-display` | Bird names, scientific names, body text, the hero title "feather" word |
| DM Mono | `--font-mono` | **Data only** — serial numbers, species counts, numerical values |

**DM Mono is for data, not labels.** "Bird of the Day", "Field Index", section headings — these are labels, not data. They use `--font-sans`. Only use `--font-mono` when the value is a number, code, or identifier that benefits from fixed-width rendering (serials like `#0042`, counts like `600`).

**`--font-display` and `--font-serif` are the same font (Newsreader).** The distinction is semantic — display for large hero text, serif for body. Do not introduce a different display font without updating both tokens.

---

## 3. Component Improvements

### 3.1 Home Page Hero

The home hero pairs the ivory bird mark with an upright Newsreader wordmark. Set “featherBase” in one weight and color. The subtitle, “Birds of the Indian Subcontinent,” uses the same Manrope style as other supporting text. On desktop, fit the two text lines within the height of the 48px mark and center the search field alongside them.

**Bird of the Day:** the API chooses from existing serials by UTC date. The feature pairs a real photograph with the common and scientific names and a single species link. A record without a usable image gets the same editorial treatment without the photo column. The loading placeholder uses the same surface and proportions with static blocks.

**Group chips:** up to 8, seeded-shuffled daily using `seededShuffle()` (LCG with `todaySeed`). Each chip shows the group name and bird count. Consistent order within a day; rotates overnight without being random per visit.

Group names and counts share a baseline and typeface. Counts use smaller tabular numerals. The filters wrap on desktop and scroll horizontally on smaller screens.

### 3.2 Bird list and search rows

The field index and search dropdown share `BirdListRow.vue`. Rows keep their dividers and position through interaction. A quiet surface change shows hover and press. Keyboard focus adds a strong inset ring and underlines the common name. The visible trailing caret indicates a detail destination at rest. The taxonomy label uses theme text with a small optional group color dot.

### 3.3 Search

Homepage search covers the full catalog. Group chips filter only the Field Index and its pagination. Clearing search keeps the current group, and changing groups keeps the search text.

From 1024px, search sits alongside the home wordmark. From 641px through 1023px, the wordmark and search stack. At 640px and below, a 44px logo sits beside the search field and the page title stays available to screen readers. The filter strip is always below search.

On phones, keep the Bird of the Day card and Field Index rows compact so more of the catalog fits on the first screen. Bottom tabs and the gesture inset share the page background, with a divider above the tabs and at least 44px of height for each target. Use the active theme background for browser chrome.

A valid query shows a status message as soon as the debounce begins. A newer query cancels the old one, and clearing the field dismisses the dropdown. Keep the results anchored to the input and provide a retry action when the request fails.

### 3.4 Detail Page — Image

- Image tags: 10px → 11px, padding `3px 10px` → `4px 12px`
- Photo tags show spaces in place of metadata underscores. Multiple photos get a compact control row below the image with arrows and a position picker. The image still supports swipe.

### 3.5 Detail Page — Intro Panel

| Property | Before | After |
|---|---|---|
| Bird name weight | 500 | 600 |
| Scientific name weight | 300 | 400 |
| Serial number size | `--text-sm` | `--text-base` |
| Mobile overlap | `margin-top: -20px` | `margin-top: -24px` |
| Shadow (mobile) | none | `0 -4px 20px rgba(0,0,0,0.08)` light / `0 -4px 20px rgba(0,0,0,0.25)` dark |

The upward shadow sells the overlap illusion and creates the single biggest "depth" improvement in the app.

### 3.6 Detail Page — Data Fields (v2 schema, 2026.04+)

Birds updated via `upsert-birds-v2.js` carry a `version` field (`"YYYY.MM"` string). Frontend gates new fields on `version >= '2026.04'`.

**New fields rendered on detail page:**

| Field | Display | Notes |
|---|---|---|
| `lengthCm` | Size typography `LARGE · 75 cm` | Replaces `sizeRange` string for v2 birds. `sizeRange` kept for backward compat — TODO: retire once all birds updated. |
| `weightG` / `wingspanCm` | `intro-meta` grid rows 3+4 — `715–1015 g` / `85–95 cm`. Conditional on field presence (v2 only). |
| `seasonalityInIndia` | Habitat & Range panel — standalone `detail-meta-item` below the Distribution/Migration pair. Conditional. |
| `callDescription` | Not yet surfaced — prior attempt broke layout | Needs isolated panel with careful mobile testing |
| `juvenileDescription` / `similarSpecies` | Not yet surfaced | Reserved for next detail page phase |

**Rule:** Never surface a new v2 field without testing on mobile (6.1" target). The call description panel was reverted because it disrupted layout — add a `v-if` guard and test panel height on mobile before re-adding.

**Size display rule:** `LARGE · 75 cm` — category in small-caps (`text-transform: uppercase`, `letter-spacing: 0.07em`, `font-weight: 700`, `--font-sans`), separator `·`, measurement in `--font-mono` in group accent color. No visual indicator (ruler, pip dots, etc.) — the word is self-explanatory.

### 3.6b Detail Page — Info Panels

Habitat and diet sit on a raised theme surface with an even, neutral border. The section heading and content provide the hierarchy.

**Array field display pattern (established 2026.04):**

All three array fields — Habitat, Diet, Best seen at — use the same visual treatment: `.tag-row` of `.detail-tag` pills. One pattern, no exceptions.

The panel title (`i-ph-tree-evergreen` for Habitat, `i-ph-bowl-food` for Diet) carries the semantic meaning for the whole section. Individual items are text; they do not need icons.

**Why no per-item icons:** The dataset has 190+ unique habitat values and 87+ diet values. No icon set can meaningfully represent that vocabulary — any mapping either repeats the same icon (decoration, not information) or gets the wrong icon (noise). Regex-based mapping was tried and removed. Static lookup maps would require 280+ maintained entries. The text is already descriptive: "mangrove creeks", "large fish", "wasp larvae" need no icon gloss.

**Rule:** never repeat the same icon on every item in a list — if the icon is the same for all items, it's decoration not information. Use the label instead. If a vocabulary is too large and varied to map meaningfully (>20 unique values), use text only.

### 3.7 Primary navigation

`SiteNav.vue` renders Birds and Settings once. At 1024px and above, the two links sit together at the right gutter of a 58px sticky top bar. It uses a solid theme surface and a neutral bottom divider. Below 1024px, the same links stay in a fixed bottom bar that accounts for the safe area. Species pages keep the Birds section highlighted.

The home mark, favicon, Apple touch icon, and 192px and 512px install icons use the same ivory bird on a forest green square. The install art extends the field to the edges for maskable crops.

### 3.8 Settings Page

Route `/settings`. Layout uses a centered column up to 720px on smaller screens and two columns from 1024px.

**Theme picker:** 3-column grid for light/dark/auto. Midnight is a full-width row (`grid-column: 1 / -1`) and appears after the user completes the “Spread the Word” action.

**Spread the Word card:** Settings prepares the daily card on open. A ready card shares on the click. If a slow generation outlasts the original click, “Share prepared card” provides a fresh gesture. Browsers without file sharing save a PNG. After sharing or saving, the user can confirm to unlock Midnight.

**Midnight theme tokens** (`.dark.midnight` in `tokens.css`): deep violet base `#09091a`, accent `#a78bfa`, surface gradient uses violet at 2.5%. All elevation shadows are tuned for the violet palette. The `midnight` class is applied to `<html>` alongside `dark`.

### 3.9 IUCN / Rarity Chips

- Font size: 11px → 12px
- Add `box-shadow: var(--shadow-xs)` for subtle lift
- IUCN dot: 8px → 9px

---

## 4. Layout Mode System

### Browse mode

Home and Settings use a centered single column up to 720px below the desktop breakpoint. From 1024px, they use the viewport width with fluid side gutters. The field index and settings sections use two columns. The desktop menu sits in the sticky top bar.

### Detail mode

Above 768px, the species page uses fluid side gutters and puts the gallery beside the identification. The gallery scales with the viewport, and the introduction can grow with its contents. Habitat and diet sit below in the same grid and the page scrolls as a whole. At 768px and below, the page stacks the gallery, overlapping intro, and facts panels.

---

## 5. Microinteraction System

Every interactive element in FeatherBase belongs to exactly one of three tiers. The tier determines the hover and active treatment. Mixing tiers on the same element is a bug.

### Interaction roles

| Role | Examples | Feedback |
|---|---|---|
| Primary action | Share Bird Card, Install | Accent fill identifies the action |
| Utility or filter | Prev/Next, cache controls, group filters | Surface change. Selected filters keep a visible outline and expose their pressed state |
| Destination | Bird rows, daily feature, detail taxonomy link | Persistent caret or link text. Surface change or underline. Target stays in place |

Use the theme accent for a two-pixel keyboard focus outline. Place the outline inside scrollable or clipped rows. Keep color changes within `--transition-fast`. Keep loading placeholders static and support reduced motion in interactive effects. Use elevation for independently layered surfaces such as dropdowns and fixed navigation.

---

## 6. Mobile-Specific (6.1" target)

### Touch targets
- Bird row: minimum 48px total height (increase padding to `14px 16px`)
- Carousel arrows: 44px touch targets below the image
- Bird nav buttons (prev/next): padding `8px 12px` + `min-height: 44px` — padding alone gives ~35px, min-height enforces the touch target floor
- Bottom nav items: ensure 48px tap square

### Typography floors
- No text below 11px anywhere
- No `font-weight: 300` in dark mode (minimum 400)
- Bird name on list: 16px weight 500

### Spacing
- Bird row gap: 12px (up from 8px on mobile)
- Search container margin-top: 24px (up from 20px)
- Detail intro overlap: -24px (up from -20px)
- Search dropdown max-height: 45vh (down from 50vh — bottom nav occludes last items)

### Visual density
- ~8 rows visible on 6.1" screen. This is comfortable — do not try to cram more.

---

## 7. Before → After Summary

### Bird list row (dark mode)
```
BEFORE                              AFTER
──────                              ─────
divider: 6% opacity (invisible)     divider: 12% opacity (visible)
name: Newsreader 16px/400 (thin)    name: Newsreader 16px/500 (anchored)
sci: 12px/italic/300 (invisible)    sci: 14px/italic/400 (readable)
chip: 10px (tiny)                   chip: 11px, pad 3px 10px (tappable)
hover: bg only                      hover: bg + shadow-sm + translateX(2px)
active: bg-muted                    active: bg-muted + scale(0.998)
```

### Detail page intro (mobile dark)
```
BEFORE                              AFTER
──────                              ─────
name: 28px/500 (adequate)           name: 28px/600 (hero presence)
sci: 14px/italic/300 (fades)        sci: 14px/italic/400 (readable)
serial: 14px (understated)          serial: 16px (confident)
panel: flat, no shadow              panel: upward shadow + -24px overlap
```

### Dark theme surfaces
```
BEFORE                              AFTER
──────                              ─────
#0d1512 → #141e1a → #1a2824        #0c1210 → #162220 → #1e2e29
Delta: ~5-6 lightness steps         Delta: ~8-10 lightness steps
Shadows: none                       Shadows: 4-tier elevation scale
Result: flat, indistinguishable     Result: perceptible hierarchy
```

---

## 8. Implementation Priority

1. **Tokens** (tokens.css) — colors, shadows, typography weights. Highest impact, lowest risk.
2. **Bird list rows** (search.css) — weight, size, spacing, hover/active states. Most-viewed component.
3. **Detail intro panel** (bird-detail.css) — shadow, weight, overlap. Biggest immersion payoff.
4. **Dark theme tuning** (tokens.css `.dark`) — border/divider visibility, text brightness.
5. **Mobile spacing** — tap targets, minimum font sizes across media queries.
6. **Bottom nav + header** (base.css) — icon size, label size, shadow, border.

---

## 9. Principles (Revised)

The original "no-line rule" and "no shadows" philosophy created the flatness problem. Revised principles:

1. **Subtle lines are fine.** A 1px divider at 12-18% opacity is not "visual noise" — it's a wayfinding aid. Invisible dividers are worse than visible ones.
2. **Shadows create hierarchy, not clutter.** Small, diffuse shadows (6-12% opacity) read as natural depth, not material design artifice.
3. **Dark mode needs more contrast, not less.** Surface steps must be 8+ lightness points apart. Text weights must be 400+. "Atmosphere" means nothing if users can't read.
4. **Mobile typography has a floor.** 11px minimum, 400 weight minimum in dark mode. No exceptions.
5. **Touch feedback is not optional.** Every tappable element needs a visible active state. Scale, shadow, or background shift — pick at least one.

---

## 10. Share Card System

### Design Philosophy
Minimal, premium, shareable. The card uses exactly **3 colors**: a near-black base, white text, and ONE accent color determined by rarity. No gradients, no textures, no ornate borders. The bird image is the hero; the typography is confident; the accent color is the personality.

Optimized for WhatsApp status, Instagram stories, and chat sharing. Must look good at thumbnail size.

### Dimensions
- **Logical:** 630 × 880px (5:7 trading card ratio)
- **Rendered:** 1260 × 1760px (2x for retina/high-DPI)
- **Corner radius:** 16px
- **Format:** PNG

### Palette (per card — always dark, no theme branching)
- **Base:** `#0C0C0C` (neutral near-black — no green/blue tint)
- **Surface:** `#161616` (info section, slightly lifted)
- **Text:** `#F5F5F5` (primary), `#999999` (secondary), `#555555` (tertiary)
- **Accent:** one color, determined by rarity (see below)

### Layout
```
┌──────────────────────────────┐
│▓▓▓▓▓▓ accent top bar ▓▓▓▓▓▓│  ← 0-6px, scales with rarity
│  ┌──────────────────────┐   │
│  │                      │   │
│  │    BIRD IMAGE        │   │
│  │    (cover crop)      │   │
│  │                      │   │
│  │  #042                │   │  ← serial pill, bottom-left of image
│  └──────────────────────┘   │
│                              │
│  Indian Roller               │  ← big bold serif name
│  Coracias benghalensis       │  ← italic, secondary color
│                              │
│  ┌─────────┐ ┌───────────┐  │
│  │ waders  │ │ ● LC      │  │  ← chips
│  └─────────┘ └───────────┘  │
│  ────────────────────────── │  ← thin divider (accent or grey)
│  HABITAT      SIZE          │
│  wetlands     medium · 30cm │  ← 2-col metadata
│  COLORS       DIET          │
│  blue, green  insects       │
│                              │
│       ★ RARE                 │  ← rarity label, centered, accent
│    featherbase.netlify.app   │  ← footer
└──────────────────────────────┘
```

### Rarity Accent Colors

Each tier gets ONE accent color. The accent is used progressively — higher tiers use it in more places.

| Tier | Accent | Border | Bar | Serial | Divider | Name |
|---|---|---|---|---|---|---|
| 1 Common | `#7A8B7A` sage | 1.5px | — | grey | grey | white |
| 2 Uncommon | `#4ECDC4` mint | 2px | 3px | grey | grey | white |
| 3 Rare | `#7C5CFC` violet | 2.5px | 4px | accent | grey | white |
| 4 Very Rare | `#FFB800` gold | 3px | 5px | accent | accent | white |
| 5 Legendary | `#FF6B35` coral | 3.5px | 6px | accent | accent | accent |

**Progressive accent usage:** Common cards are almost monochrome. Legendary cards are drenched in their accent. Same layout, same structure — just more color saturation as rarity increases.

### Typography
- **Bird name:** Newsreader 36px/700 (28px if > 20 chars) — the hero element
- **Scientific name:** Newsreader italic 15px/400
- **Chips:** Manrope 12px/600
- **Meta labels:** Manrope 10px/700 uppercase, letter-spaced
- **Meta values:** Manrope 13px/400
- **Serial:** DM Mono 13px/700
- **Rarity label:** Manrope 13px/700 uppercase, letter-spaced, accent color
- **Footer:** Manrope 11px/400, 30% opacity

### Technical
- **Canvas API** — html-to-image is unreliable
- Image via proxy endpoint, direct URL fallback
- No grain/texture — clean flat surfaces
- Web Share API with file, download fallback
- No dark/light branching — always dark
