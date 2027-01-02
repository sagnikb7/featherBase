# Vue frontend

Follow [DESIGN.md](../docs/DESIGN.md) for layout, interactions, and existing tokens. Use the [feature map](../docs/FEATURES.md) to find the page, composable, and related backend contract.

- Add views under `src/pages/` and keep route setup in `src/main.ts`. Reuse composables for behavior shared across pages.
- Use the design tokens through CSS custom properties for color, spacing, and motion. UnoCSS provides icons and existing layout utilities.
- Check actual foreground and background pairs in Light, Dark, and Midnight when changing color or opacity. Keep the [theme contrast tests](tests/themeContrast.test.ts) aligned with shared token changes and verify the rendered interactive states.
- Keep file-based routes and auto imports compatible with the generators configured in `vite.config.ts`. Regenerate declarations through the toolchain when needed.
- Keep loading, empty, and error paths usable. For species screens, handle missing images and optional fields in older records. Use [the bird types](src/types/common.ts) at the API boundary.
- For layout changes, review a narrow and a wide viewport, keyboard operation, and reduced motion where applicable. On mobile (`<=640px`), always close the first viewport (`100svh` minus bottom tab bar and safe areas) cleanly at the end of a complete section so the next card's header never peeks up or gets bisected by the bottom navigation bar. For caching changes, consider both Network and Cache Storage behavior.
