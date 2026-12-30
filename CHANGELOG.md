# Changelog

## 0.5.0

- Share an uncropped species card with a caption and direct species link. Save the image and copy the caption for WhatsApp chats or Status when the receiving app needs manual attachment.
- Use matching icon actions for sharing and offline storage in Settings. Updated FeatherBase’s description to focus on its species catalog and field identification.
- Unified desktop and mobile photo controls, compacted the desktop species page, and softened the search outline. The installed app paints the bottom safe area to match the active theme.
- Patched frontend and backend dependencies, restricted the catalog image proxy, and kept internal error details out of public API responses.

## 0.4.0

- Refined the desktop menu, mobile navigation, and Settings layout. Simplified the PWA update banner and made the three themes more consistent.
- Redesigned species details and share cards with catalog badges, conservation explanations, and rarity colors. Added a five-step size scale beside the recorded measurements.
- Fit whole photos in a 4:3 phone gallery and separated photo controls from numbered species navigation. At the bottom of a mobile detail page, swipe up again or tap to open the next species.
- Added mobile search hints for common names, scientific names, catalog numbers, and taxonomy.
- Simplified the Bird of the Day card and flattened Field Index rows with straight separators. Added mobile previews to the README.

## 0.3.2

- Compacted the desktop homepage header and aligned the wordmark and subtitle with the bird mark.

## 0.3.1

- Grouped Birds and Settings at the right edge of the desktop top bar.

## 0.3.0

- Placed search beside the bird mark on phones. Tightened the Bird of the Day card and Field Index rows so more species fit on the first screen.
- Made search cover the full catalog while keeping group filters on the Field Index.
- Matched the phone navigation and gesture area to the active theme and added a branded startup screen.
- Added a dismissible browser install banner and automatic updates for installed sessions. The offline app shell updates as a unit and preserves saved preferences.

## 0.2.0

- Added desktop top navigation, a new bird mark and install icons, and a homepage with search beside the wordmark on desktop.
- Added search loading and retry feedback, with cancellation of outdated queries.
- Improved light theme contrast and placed the photo gallery controls below the image.
- Prepared the daily share card in advance and added a clear follow-up action when the browser needs a fresh tap. Settings now displays the app version.
- Added a pre-push quality gate and detailed Fallow reports in CI. Local frontend development now defaults to port 8418.
