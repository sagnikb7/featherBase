# FeatherBase design system

## 1. Field guide direction

FeatherBase should read like a field guide. Give the photograph and common name the strongest hierarchy. Use Newsreader for species and Manrope for controls. Use DM Mono for identifiers and measurements.

Use the existing paper, forest, and Midnight surfaces. Reserve saturated color for a real status, a selected control, the primary action, or a small taxonomy marker. Use theme text colors for the words beside those markers. Use even boundaries or hairline dividers to group content. Accent stripes, idle shimmer, and ambient colored glow are outside this visual language.

Keep repeated interactions spatially stable. Hover, focus, and press should communicate the same destination without moving the target.

---

## 2. Design tokens

[`tokens.css`](web/src/styles/tokens.css) is the source of truth for app color, spacing, type, radius, and motion. Use its semantic roles when building a component. Check the component in Light, Dark, and Midnight before adding a token. Choose corner radii from the shared radius scale so surfaces of the same role have a consistent shape. Round individual edges where the layout calls for it, and keep joined edges square. [Atlassian radius foundations](https://atlassian.design/foundations/radius/) · [Uber Base corner radius](https://base.uber.com/6d2425e9f/p/4420d2-corner-radius-20)

### 2.1 Surfaces and color

| Role | Light | Dark | Midnight |
| --- | --- | --- | --- |
| Canvas | Paper `#f5f3ec` | Forest `#0c1210` | Indigo `#09091a` |
| Raised surface | Ivory `#fffefa` | `#162220` | `#0f0f26` |
| Primary ink | `#17261f` | `#e8eae5` | `#e8e6f6` |
| Accent | Pine `#17503d` | Sea green `#7ecdb7` | Violet `#a78bfa` |

- Put body copy in `--color-text`, supporting copy in `--color-text-muted`, and quiet labels or placeholder text in `--color-text-faint`. Keep readable text at full opacity.
- Use `--color-input-border` for a field boundary and `--color-divider` for decorative separation. Give selected or focused controls a visible change in shape, outline, or weight as well as color.
- Use accent ink on `--color-accent-light` for the main action in a banner or panel. Render error and offline text in `--color-danger-text` against a theme surface. Keep taxonomy and conservation hues on small markers with readable labels beside them.
- Reserve the deeper shadow for an independent surface such as a dropdown. Use subtle borders and surface changes for cards, filters, and navigation.

### 2.2 Contrast and review

Follow WCAG 2.2 AA. Normal text and placeholders need at least **4.5:1** contrast. Large text can use **3:1** at 24 CSS px regular or about 18.7 CSS px bold. Required control boundaries, icons, and state indicators need at least **3:1** against adjacent colors. Measure translucent colors after compositing them over the actual surface. [Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

The [theme contrast tests](web/tests/themeContrast.test.ts) guard the shared token pairs. For UI changes, verify the rendered component in all three themes, including focus, selection, hover, and status states. Check a narrow viewport and a desktop viewport. Use labels or shape with color to communicate meaning.

### 2.3 Typography and spacing

Use Newsreader for bird names and editorial headings, Manrope for interface text, and DM Mono for species numbers and measurements. Prefer `--text-xs` or larger for supporting labels. Let bird names wrap on phones. Start with the shared spacing and radius tokens and keep related controls aligned without adding a separate panel around every group.

---

## 3. Component Improvements

### 3.1 Home Page Hero & Daily Discover Layout

The masthead pairs the ivory bird mark with an upright Newsreader wordmark. Set “featherBase” in one weight and color. The subtitle, “Birds of the Indian Subcontinent,” uses the same Manrope style as other supporting text. On desktop, fit the two text lines beside the 44px mark in the top bar and retain the homepage heading for screen readers.

**Top Chip Strip (`.group-chips`):**
1. **`Discover`** — Default active on bare `/`; displays the daily UTC curated home without appending the `#0001..` scroll list underneath.
2. **`All <total>`** (`/?view=all`) — Displays the live catalog total in tabular numerals and opens the full `#0001..` Field Index immediately above the fold.
3. **8 Group Chips** — Seeded-shuffled daily using `seededShuffle()` (`todaySeed`). Consistent order within a UTC day; rotates overnight.

**Daily Discover Modules (`DiscoverHome.vue`):**
- **Hero Row (`>=1024px` equal-height 2-column bento):** Pairs **Bird of the Day** (left vertical editorial card with locked `3:2` photograph above kicker pill, common name, italic scientific name, 2-line identification preview, `SerialBadge`, and `Explore species →`) beside **Plumage Spotlight** (right raised panel with `2×2` photo card shelf showcasing today's primary plumage `colors[0]` palette with swatch dots and `All N →`). Below `1024px`, both stack cleanly with `2×2` Plumage Spotlight below BOTD.
- **Editorial Split (`>=1024px` 2-column, `<1024px` stacked):**
  - **Field Insight Card:** Dynamic `{count} of {total}` headline + 5–6 tappable `<RouterLink>` horizontal bar rows (`min-height: 44px` on mobile) using `--color-accent` (or `--color-danger-text` for Red List CR/EN) over `--color-bg-muted`. No third-party chart libraries.
  - **Explore Family Card:** Family common name + italic Latin name + sanitized glossary prose + 3 `BirdListRow` previews + `Explore all N →`.
- **Singular Lineages Strip:** 3 daily-rotated monotypic Indian avian families (`3×1` desktop, stacked mobile) + a quiet full-catalog gateway bar (`Browse the complete Field Index`).
- **Active Lens Banner (`.lens-banner`):** Shown whenever any filter query param (`?family=`, `?palette=`, `?dietGuild=`, etc.) is active, displaying the lens eyebrow, title, optional glossary description, and a `Back to Discover` reset pill.

### 3.2 Bird list and search rows

The field index, search dropdown, and Family Spotlight previews share `BirdListRow.vue`. Use flat rows with straight separators only between entries. Inset the field-index rules to the content and start both desktop columns without a rule. A quiet surface change shows hover and press without shifting the row. Keyboard focus adds a strong inset ring and underlines the common name. The visible trailing caret indicates a detail destination at rest. The taxonomy label uses theme text with a small optional group color dot.

Place the compact rectangular `SerialBadge` (`DM Mono`, four digits without a `#` prefix) **before** the bird common name (`[0001] Bird Name`). At `640px` and below, align the badge to the first line (`align-items: flex-start`) so wrapped multi-line bird names keep the badge anchored cleanly at top-left, and show the taxonomy label beneath the common name. Wider layouts show the scientific name beneath the common name.

### 3.3 Search

Homepage search covers the full catalog. Group chips filter only the Field Index and its pagination. Clearing search keeps the current group, and changing groups keeps the search text.

From 1024px, put the group filters on the left and the search field at the right gutter on the row below the top bar. Let filters wrap within their column at narrower laptop widths. From 641px through 1023px, the wordmark, search, and filters stack. At 640px and below, a 44px logo sits beside search, with the filters on the next row.

On phones, keep the Bird of the Day card and Field Index rows compact so more of the catalog fits on the first screen. Bottom tabs and the gesture inset share the page background, with a divider above the tabs and at least 44px of height for each target. Use the active theme background for browser chrome.

A valid query shows a status message as soon as the debounce begins. A newer query cancels the old one, and clearing the field dismisses the dropdown. Keep the results anchored to the input and provide a retry action when the request fails.

Rotate short placeholder hints at all widths for names, catalog numbers, scientific names, and taxonomy. Pause while the field is focused, contains text, or the page is hidden. Use a fixed hint with reduced motion. Keep the field’s accessible name and instructions independent of the rotating text.

### 3.4 Detail Page — Image

- Image tags: 10px → 11px, padding `3px 10px` → `4px 12px`
- Photo tags show spaces in place of metadata underscores. Phone galleries use a 4:3 frame with `--radius-lg` on the lower corners. Fit the entire photo on every screen so off-center beaks, tails, and wings remain visible. On short phones, shrink the frame in both dimensions. Keep the frame independent of leftover viewport height so tall screens cannot force a crop. Center one selectable dot per photo below the gallery at every width. Use a wider marker for the selected photo and label each target with its position. On phones, flank the dots with the species controls, keep photo swipes horizontal, and preserve vertical scrolling.

### 3.5 Detail Page — Intro Panel

| Property | Before | After |
|---|---|---|
| Bird name weight | 500 | 600 |
| Scientific name weight | 300 | 400 |
| Serial number size | `--text-sm` | `--text-base` |

On phones, keep the photo controls 8px from the identity block. Use any space left after sizing the photo to separate identification, `Plumage`, and `Size | Weight | Wingspan` biometrics, which close `.bird-overview` cleanly above the bottom tabs (`Diet` and `Habitat & Range` start below the fold so `Diet` is never bisected by the tab bar). At all widths, pair the species names with the share CTA (`Serial + Share icon`). Keep the scientific name at roughly half the common name’s size. Give the share button an accessible “Share bird card” label.

On desktop (`>640px`), `.bird-nav-row` above the species title uses the same four-digit `DM Mono` neighbor serial numbers as mobile (`‹ 0189` and `0191 ›`) while leaving `.bird-gallery` and `.bird-gallery--with-controls` untouched. Below-overview panels use `grid-template-rows: auto` and `align-items: start` so shorter cards never stretch empty space. On desktop (`>=1024px`), **Habitat & Range** (`order: 0`) pairs directly beside **Field Notes** (`order: 1`) on Row 3, with **Diet** (`order: 2`) and **Classification & Reference** (`order: 3`) on Row 4 — eliminating empty voids and preventing viewport bisection of Field Notes.

Use `i-ph-arrow-right` (`→`) on internal filter pills and lineage links, and `i-ph-arrow-up-right` (`↗`) on external links (`Where to look`, `eBird`, `Wikipedia`).

**Unified Field Tooltips (`FieldTooltip.vue`):** Use one shared raised-surface popover (`--color-bg-raised`, `1px solid --color-border`, `--radius-md`, `--shadow-lg`, `--text-xs`, `--color-text`) across the IUCN conservation badge, `Range size`, `Movement` / `Status in India`, plumage swatch hover labels, and the `ⓘ` Order/Family natural-history buttons in `Classification & Reference` (placed as valid sibling `<button>` controls outside `<RouterLink>`). Do not set native HTML `title` attributes on elements that render custom tooltips.

On phones, place the species arrows and their catalog numbers on either side of the photo controls. Disable the corresponding arrow at each catalog boundary. Keep the current species visible during loading and failures, and show navigation feedback beside the controls.

Below the photo on phones, flank the centered photo dots with quiet chevrons and four-digit catalog numbers for the actual previous and next entries. Keep both species controls at least 44px tall. Leave the number blank and disable the control at a catalog boundary.

### 3.6 Detail Page — Data Fields (v2 schema, 2026.04+)

Birds updated via `upsert-birds-v2.js` carry a `version` field (`"YYYY.MM"` string). Frontend gates new fields on `version >= '2026.04'`.

**New fields rendered on detail page:**

| Field | Display | Notes |
|---|---|---|
| `lengthCm` | Size measurement `Large · 75 cm` | Prefer a recorded `lengthCm`. Fall back to the recorded range when needed. |
| `weightG` / `wingspanCm` | `intro-meta` grid rows 3+4 — `715–1015 g` / `85–95 cm`. Conditional on field presence (v2 only). |
| `seasonalityInIndia` | Habitat & Range panel, labeled “Seasonal status in India” below Range size and Migration when recorded. |

Place five small marks beside the Size label. Fill one for Tiny, two for Small, three for Medium, four for Large, and five for Very large. Use the theme accent for filled marks and a muted text outline for open marks. The marks represent the catalog category because recorded lengths overlap across categories. Keep the plain-language category and recorded measurement in the value row, with the measurement in DM Mono. The marks are decorative for assistive technology. Hide the marks when the category is unknown and show any available length.

**Pipeline v3.0 Monograph (`fb-pipeline-v3.0`):**

Records verified by `fb-pipeline-v3.0` (`isV3PipelineBird`) activate the full monograph layout while keeping legacy v1/v2 records on the classic layout:

- **First-viewport balance:** Keep `.bird-overview` reserved for the gallery (or archival plate when `meta.imageStatus === 'no_images_available'` / unphotographed historic taxa), identity, badges, core identification, full-width `Plumage` above tabular `DM Mono` biometrics (`Size`, `Weight`, `Wingspan`), and `Diet`.
- **Habitat & Range:** Merge identical `migrationStatus` and `seasonalityInIndia` values into a single `Status in India` label; show `Movement` and `Presence in India` separately when orthogonal. Render non-geographic historical notes as static tags rather than Google search links.
- **Below-the-fold monograph panels (`BirdV3Monograph.vue`):** Pair **Field Notes** (`Voice & vocalizations`, `Juvenile & immature`, and interactive **Similar in India** comparison chips that open matching catalog species or homepage `?q=` search) with **Classification & Reference** (`Order`, `Family`, and `Group` index links, side-by-side external `eBird` and `Wikipedia` reference links, and concise `Ornithology v3.0` provenance). Omit any subsection whose text is null.

### 3.6b Detail Page — Info Panels

Use headings and vertical spacing in place of outlines or heading rules. On phones, leave 16px after the identification paragraph, 20px between the measurements and Diet, 8px from the Diet heading to its tags, and at least 24px after the last tag row. On screens up to 640px tall, use 12px between groups and leave at least 16px after Diet. Diet shares the overview’s surface and ends square. Use the same `--radius-lg` as the photo frame on the upper corners of Habitat & Range. Keep its lower edge square. Let longer entries scroll so wrapped tags keep their closing space. On wider screens, both panels use raised surfaces.

Set identification and fact values in Manrope at 14px, with 13px sentence-case labels. Use 18px Newsreader for section headings in both the overview and the panels below it. Keep numeric measurements in DM Mono when shown separately from a text value.

**Array field display pattern (established 2026.04):**

Use `.tag-row` of `.detail-tag` pills for the habitat, diet, and location arrays. Place habitat tags immediately below “Habitat & Range”. Use “Where to look” for location links that open a Google search in a new tab. Mark them with an external-link icon. Use “Range size” for the recorded distribution category.

Use text-only headings for Diet and Habitat & Range and text-only labels for the measurements. Keep all labels aligned with their content.

**Why no per-item icons:** The dataset has 190+ unique habitat values and 87+ diet values. No icon set can meaningfully represent that vocabulary — any mapping either repeats the same icon (decoration, not information) or gets the wrong icon (noise). Regex-based mapping was tried and removed. Static lookup maps would require 280+ maintained entries. The text is already descriptive: "mangrove creeks", "large fish", "wasp larvae" need no icon gloss.

**Rule:** never repeat the same icon on every item in a list — if the icon is the same for all items, it's decoration not information. Use the label instead. If a vocabulary is too large and varied to map meaningfully (>20 unique values), use text only.

### 3.7 Primary navigation

`SiteNav.vue` renders Birds and Settings once. At 1024px and above, a 56px sticky top bar holds the brand at the left gutter and a bold Phosphor ellipsis at the right gutter. The button uses the input surface and the contrast-checked input border. The dropdown aligns to that gutter and closes on selection, Escape, or leaving it. Below 1024px, the same links stay in a fixed bottom bar that accounts for the safe area. Species pages keep the Birds section highlighted.

On phones, place each icon beside its label in a 46px bar. Tuck the tabs away when scrolling down and restore them on upward scroll, at the page edges, or when they receive keyboard focus. Keep the bottom safe area filled with the active page background, including when the tabs are tucked. The root color scheme and browser theme color follow the selected appearance.

The home mark, favicon, Apple touch icon, and 192px and 512px install icons use the same ivory bird on a forest green square. The install art extends the field to the edges for maskable crops.

### 3.8 Settings Page

Route `/settings`. Layout uses a centered column up to 720px on smaller screens and a balanced editorial two-column layout (`max-width: 1120px`, hairline card borders matching Discover/Detail) from 1024px with a header subtitle and version pill. First-time visitors and missing/invalid theme preferences default to Dark (`#0c1210`).

On phones, use compact spacing and omit the page subtitle. About is always visible. Settings cards use raised surfaces. The active theme uses a tinted surface, an inset accent outline, and accent ink for the icon and label.

**Theme picker & single-screen layout:** 3-column grid for light/dark/auto with compact CSS miniature preview swatches on desktop (`>=1024px`) inside a raised `.theme-panel`; on phones (`<=640px`), render compact horizontal icon-plus-label pills and condensed `Community`, `Storage`, and `About` rows so the entire Settings page fits inside a single viewport without scrolling across phones, tablets, and laptops. Midnight sits inside the Appearance panel as a full-width row after the user completes the Bird of the Day share action. **Storage** merges Offline catalog and HD Voice into a single hairline-divided panel.

**Bird of the Day and Offline catalog:** Use matching 44px icon buttons in the right column. Settings prepares the daily card on open. If preparation outlasts the first tap, show a short prompt for a fresh share gesture. The user confirms they shared the bird to unlock Midnight.

The copyright footer follows the Settings content and sits at the bottom of short pages. Its closing year follows the current calendar year.

### 3.9 IUCN / Rarity Chips

Use a dot and supporting ink for conservation. Rarity uses a tinted badge and a star with the color for its tier. Common uses sage, Uncommon blue, Rare violet, Very Rare copper, and Legendary gold. Keep the text label so rarity remains clear without color.

Use 8px gaps and a 28px minimum badge height. On phones, keep category, conservation code, and rarity on one line. Ellipsize a long category name visually while keeping its full accessible label. At all widths, show the conservation code and reveal its full explanation when the badge is activated. Extra badges such as Bird of the Day and Unverified can use a second line.

Leave 20px between the badge area and the identification paragraph, or 16px on short phone screens.

---

## 4. Layout Mode System

### Browse mode

Home and Settings use a centered single column up to 720px below the desktop breakpoint. From 1024px, they use the viewport width with fluid side gutters. The field index and settings sections use two columns. The desktop menu sits in the sticky top bar.

### Detail mode

Above 768px, the species page uses fluid side gutters and puts the gallery beside the identification. The gallery scales with the viewport, and the introduction can grow with its contents. Habitat and diet sit below in the same grid. From 1024px, use 16px vertical page and panel padding, 12px row gaps, and an uncropped gallery sized to roughly half the viewport height. Round all four corners of desktop photos with `--radius-lg` and let unused space around them show the page background. Keep 44px controls. Taller entries scroll as a whole. At 768px and below, the page stacks the gallery, intro, and facts panels. Phone layouts keep the rounded image and intro separate.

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

## 6. Mobile review

- Give primary touch controls at least 44 CSS px of height. Photo dots can sit closer together if each hit area is at least 24 by 24 CSS px. Verify taps and keyboard focus separately. [WCAG target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- Keep the gallery clear of overlapping controls. Photo dots and swipes change photos, and labeled species links change entries. When changing gallery framing, measure a sample of 10–20 local source photos. Review photos with off-center subjects at short and tall phone sizes, including Mandarin Duck and White-winged Duck. Check an unusual aspect ratio too.
- Keep the bottom tabs above the safe area, and reveal them when focus enters the tab bar. Respect reduced motion.
- **Viewport fold across phones, tablets, and laptops (no bisected sections):** Size opening viewport units (`calc(100svh - var(--bottom-tab-height) - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))` below `1024px`, and `calc(100svh - 52px)` on desktop `>=1024px`) — such as `.home-opening--discover` on Home and `.bird-overview` on Bird Detail — so the first screen closes gracefully at the end of a complete card or section, and keep `/settings` single-screen without vertical scroll across phones and laptops. Never bisect a card (such as `Plumage Spotlight` or `Diet`) or leave a 20–50px sliver peeking up at the viewport edge. Guard all 8 device viewports with `pnpm test:e2e`.
- Let the entry name wrap before reducing text size. Use dividers and consistent padding to separate rows.

---

## 7. Share Card System

The exported card uses warm archival paper, forest ink, and a full-bleed rarity-colored outer collector frame across all app themes. It is a field-guide specimen card that can travel outside the app.

- Render a `630 × 880` CSS pixel layout as a `1260 × 1760` PNG (`2×`). Fill the outer `14px` frame band solidly with the species rarity tier color (`Common` forest green, `Uncommon` cerulean slate, `Rare` viridian, `Very Rare` copper, `Legendary` royal plum) directly framing the rounded ivory paper interior (with no thin inner border stroke), and render the masthead four-digit `DM Mono 500` serial stamp as a soft borderless tonal badge aligned to the same `30px` height as the `BIRD OF THE DAY` pill. For **Bird of the Day** exports (`botd = true`), infuse the top-left outer frame with a warm sunlit gold sheen over gilded collector parchment (`BIRDS OF INDIA · DAILY EDITION`).
- Fit the photograph edge-to-edge inside the `574 × 432` rounded frame with upward head/beak framing, or render a clean labeled placeholder when unphotographed.
- Set the common name on up to two lines in Newsreader and the scientific name in italic Newsreader. In the metadata strip, pair one primary **Best Seen At** Indian location on the left with **IUCN** conservation status on the right. Keep the rarity pill and FeatherBase species URL in the footer.
- Share the PNG and caption together through the native share sheet. Put the species URL on its own line in the caption. Keep Save card image and Copy caption available after the share attempt so the user can attach the card and paste its caption in WhatsApp or Status if needed.
