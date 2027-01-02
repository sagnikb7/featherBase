// Single source of truth for FeatherBase pipeline dashboard data.
// Update CATALOG_STATE and BATCH_RUN_COSTS after each batch run.
const CATALOG_STATE = {
  totalSpecies: 1394,
  totalBatches: 140,
  batchSize: 10,
  completedBatches: 80,
  completedSpecies: 800,
  imagedSpecies: 797,
  extinctSerials: [33, 64, 65],
  totalImages: 3159,
  wikiArchived: 800,
  remainingSpecies: 594,
  remainingBatches: 60,
};

const BATCH_RUN_COSTS = {
  1: { label: 'Batch 01', serials: '#0001–0010', input: null, cache: null, output: null, total: '~282k*', cost: 0.68, note: 'Estimated from blended rate (prior session)' },
  2: { label: 'Batch 02', serials: '#0011–0020', input: 234248, cache: 14708, output: 33293, total: 282249, cost: 0.76, note: '' },
  3: { label: 'Batch 03', serials: '#0021–0030', input: 118559, cache: 132360, output: 30086, total: 281005, cost: 0.57, note: '' },
  4: { label: 'Batch 04', serials: '#0031–0040', input: 97744, cache: 147066, output: 33598, total: 278408, cost: 0.57, note: '' },
  5: { label: 'Batch 05', serials: '#0041–0050', input: 125164, cache: 117648, output: 32421, total: 275233, cost: 0.59, note: '' },
  6: { label: 'Batch 06', serials: '#0051–0060', input: 123572, cache: 117644, output: 30007, total: 271223, cost: 0.57, note: '' },
  7: { label: 'Batch 07', serials: '#0061–0070', input: 87507, cache: 147060, output: 33500, total: 268067, cost: 0.55, note: '' },
  8: { label: 'Batch 08', serials: '#0071–0080', input: 87521, cache: 147068, output: 34470, total: 269059, cost: 0.56, note: '' },
  9: { label: 'Batch 09', serials: '#0081–0090', input: 98015, cache: 147068, output: 35891, total: 280974, cost: 0.59, note: '' },
  10: { label: 'Batch 10', serials: '#0091–0100', input: 93839, cache: 147058, output: 31424, total: 272321, cost: 0.54, note: '' },
  11: { label: 'Batch 11', serials: '#0101–0110', input: 75060, cache: 154875, output: 29606, total: 259541, cost: 0.49, note: '' },
  12: { label: 'Batch 12', serials: '#0111–0120', input: 87998, cache: 150977, output: 30760, total: 269735, cost: 0.52, note: '' },
  13: { label: 'Batch 13', serials: '#0121–0130', input: 91955, cache: 149020, output: 33473, total: 274448, cost: 0.56, note: '' },
  14: { label: 'Batch 14', serials: '#0131–0140', input: 82386, cache: 152922, output: 31368, total: 266676, cost: 0.52, note: '' },
  15: { label: 'Batch 15', serials: '#0141–0150', input: 97155, cache: 152925, output: 33035, total: 283115, cost: 0.56, note: '' },
  16: { label: 'Batch 16', serials: '#0151–0160', input: 186704, cache: 59360, output: 28910, total: 274974, cost: 0.65, note: '' },
  17: { label: 'Batch 17', serials: '#0161–0170', input: 208877, cache: 29690, output: 29832, total: 268399, cost: 0.69, note: '' },
  18: { label: 'Batch 18', serials: '#0171–0180', input: 164143, cache: 94551, output: 30558, total: 289252, cost: 0.64, note: '' },
  19: { label: 'Batch 19', serials: '#0181–0190', input: 191777, cache: 44507, output: 29175, total: 265459, cost: 0.65, note: '' },
  20: { label: 'Batch 20', serials: '#0191–0200', input: 207778, cache: 44522, output: 32027, total: 284327, cost: 0.71, note: '' },
  21: { label: 'Batch 21', serials: '#0201–0210', input: 195078, cache: 12484, output: 29782, total: 237344, cost: 0.65, note: '' },
  22: { label: 'Batch 22', serials: '#0211–0220', input: 149959, cache: 87387, output: 38927, total: 276273, cost: 0.69, note: '' },
  23: { label: 'Batch 23', serials: '#0221–0230', input: 100166, cache: 112368, output: 29160, total: 241694, cost: 0.51, note: '' },
  24: { label: 'Batch 24', serials: '#0231–0240', input: 95347, cache: 124858, output: 32588, total: 252793, cost: 0.54, note: '' },
  25: { label: 'Batch 25', serials: '#0241–0250', input: 106247, cache: 112379, output: 32134, total: 250760, cost: 0.55, note: '' },
  26: { label: 'Batch 26', serials: '#0251–0260', input: 99368, cache: 124876, output: 26845, total: 251089, cost: 0.50, note: '' },
  27: { label: 'Batch 27', serials: '#0261–0270', input: 114133, cache: 145007, output: 29189, total: 288329, cost: 0.56, note: '' },
  28: { label: 'Batch 28', serials: '#0271–0280', input: 89917, cache: 124870, output: 27300, total: 242087, cost: 0.48, note: '' },
  29: { label: 'Batch 29', serials: '#0281–0290', input: 84492, cache: 124876, output: 24696, total: 234064, cost: 0.45, note: '' },
  30: { label: 'Batch 30', serials: '#0291–0300', input: 84962, cache: 124851, output: 26676, total: 236489, cost: 0.47, note: '' },
  31: { label: 'Batch 31', serials: '#0301–0310', input: 209333, cache: 0, output: 24655, total: 233988, cost: 0.62, note: '' },
  32: { label: 'Batch 32', serials: '#0311–0320', input: 208532, cache: 0, output: 24709, total: 233241, cost: 0.62, note: '' },
  33: { label: 'Batch 33', serials: '#0321–0330', input: 211487, cache: 0, output: 27812, total: 239299, cost: 0.66, note: '' },
  34: { label: 'Batch 34', serials: '#0331–0340', input: 143520, cache: 72398, output: 27201, total: 243119, cost: 0.56, note: '' },
  35: { label: 'Batch 35', serials: '#0341–0350', input: 131384, cache: 84437, output: 28230, total: 244051, cost: 0.55, note: '' },
  36: { label: 'Batch 36', serials: '#0351–0360', input: 156574, cache: 74345, output: 28462, total: 259381, cost: 0.60, note: '' },
  37: { label: 'Batch 37', serials: '#0361–0370', input: 100324, cache: 108595, output: 24880, total: 233799, cost: 0.47, note: '' },
  38: { label: 'Batch 38', serials: '#0371–0380', input: 132715, cache: 108584, output: 27239, total: 268538, cost: 0.56, note: '' },
  39: { label: 'Batch 39', serials: '#0381–0390', input: 144662, cache: 74325, output: 25343, total: 244330, cost: 0.54, note: '' },
  40: { label: 'Batch 40', serials: '#0391–0400', input: 131016, cache: 101963, output: 31028, total: 264007, cost: 0.58, note: '' },
  41: { label: 'Batch 41', serials: '#0401–0410', input: 205912, cache: 12065, output: 24926, total: 242903, cost: 0.63, note: '' },
  42: { label: 'Batch 42', serials: '#0411–0420', input: 197088, cache: 36193, output: 29594, total: 262875, cost: 0.66, note: '' },
  43: { label: 'Batch 43', serials: '#0421–0430', input: 196894, cache: 24125, output: 29324, total: 250343, cost: 0.66, note: '' },
  44: { label: 'Batch 44', serials: '#0431–0440', input: 227441, cache: 0, output: 27093, total: 254534, cost: 0.68, note: '' },
  45: { label: 'Batch 45', serials: '#0441–0450', input: 270178, cache: 318305, output: 38988, total: 627471, cost: 1.02, note: 'Split 45a (#441–445) + 45b (#446–450)' },
  46: { label: 'Batch 46', serials: '#0451–0460', input: 222879, cache: 42721, output: 29207, total: 294807, cost: 0.71, note: '' },
  47: { label: 'Batch 47', serials: '#0461–0470', input: 215449, cache: 36189, output: 26350, total: 277988, cost: 0.67, note: '' },
  48: { label: 'Batch 48', serials: '#0471–0480', input: 219887, cache: 55988, output: 31186, total: 307061, cost: 0.73, note: '' },
  49: { label: 'Batch 49', serials: '#0481–0490', input: 148513, cache: 52146, output: 26190, total: 226849, cost: 0.55, note: '' },
  50: { label: 'Batch 50', serials: '#0491–0500', input: 197745, cache: 36188, output: 29080, total: 263013, cost: 0.66, note: '' },
  51: { label: 'Batch 51', serials: '#0501–0510', input: 220016, cache: 0, output: 26709, total: 246725, cost: 0.66, note: '' },
  52: { label: 'Batch 52', serials: '#0511–0520', input: 180039, cache: 60375, output: 24738, total: 265152, cost: 0.60, note: '' },
  53: { label: 'Batch 53', serials: '#0521–0530', input: 141557, cache: 72447, output: 26175, total: 240179, cost: 0.54, note: '' },
  54: { label: 'Batch 54', serials: '#0531–0540', input: 153869, cache: 60375, output: 22147, total: 236391, cost: 0.52, note: '' },
  55: { label: 'Batch 55', serials: '#0541–0550', input: 153379, cache: 60378, output: 27170, total: 240927, cost: 0.57, note: '' },
  56: { label: 'Batch 56', serials: '#0551–0560', input: 133685, cache: 72450, output: 24339, total: 230474, cost: 0.51, note: '' },
  57: { label: 'Batch 57', serials: '#0561–0570', input: 166242, cache: 36226, output: 26257, total: 228725, cost: 0.57, note: '' },
  58: { label: 'Batch 58', serials: '#0571–0580', input: 116680, cache: 86482, output: 27677, total: 230839, cost: 0.52, note: '' },
  59: { label: 'Batch 59', serials: '#0581–0590', input: 81626, cache: 124669, output: 23798, total: 230093, cost: 0.43, note: '' },
  60: { label: 'Batch 60', serials: '#0591–0600', input: 88546, cache: 120765, output: 25678, total: 234989, cost: 0.46, note: '' },
  61: { label: 'Batch 61', serials: '#0601–0610', input: 49062, cache: 77440, output: 17263, total: '~285k*', cost: 0.63, note: '#601–605 (~$0.34*) + #606–610 ($0.29 actual)' },
  62: { label: 'Batch 62', serials: '#0611–0620', input: 83719, cache: 140279, output: 28163, total: 252161, cost: 0.49, note: 'New species; 40 JPEGs added to birdImages' },
  63: { label: 'Batch 63', serials: '#0621–0630', input: 72489, cache: 138322, output: 27225, total: 238036, cost: 0.46, note: 'New species; images synced (118 JPEGs across #621–650)' },
  64: { label: 'Batch 64', serials: '#0631–0640', input: 65899, cache: 136371, output: 29258, total: 231528, cost: 0.46, note: 'New species; images synced (118 JPEGs across #621–650)' },
  65: { label: 'Batch 65', serials: '#0641–0650', input: 64507, cache: 138326, output: 22577, total: 225410, cost: 0.40, note: 'New species; images synced (118 JPEGs across #621–650)' },
  66: { label: 'Batch 66', serials: '#0651–0660', input: 210037, cache: 0, output: 24579, total: 234616, cost: 0.62, note: 'New species; in MongoDB + 200 JPEGs & 50 thumbs (#651–700)' },
  67: { label: 'Batch 67', serials: '#0661–0670', input: 173322, cache: 39160, output: 27266, total: 239748, cost: 0.60, note: 'New species (#667 fixed to Lanius giganteus); in MongoDB + images complete' },
  68: { label: 'Batch 68', serials: '#0671–0680', input: 147803, cache: 86132, output: 26823, total: 260758, cost: 0.57, note: 'New species; in MongoDB + 200 JPEGs & 50 thumbs (#651–700)' },
  69: { label: 'Batch 69', serials: '#0681–0690', input: 109801, cache: 105035, output: 26559, total: 241395, cost: 0.50, note: 'New species; in MongoDB + 200 JPEGs & 50 thumbs (#651–700)' },
  70: { label: 'Batch 70', serials: '#0691–0700', input: 105956, cache: 112245, output: 21865, total: 240066, cost: 0.46, note: 'New species; in MongoDB + 200 JPEGs & 50 thumbs (#651–700)' },
  71: { label: 'Batch 71', serials: '#0701–0710', input: 218456, cache: 0, output: 25071, total: 243527, cost: 0.64, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  72: { label: 'Batch 72', serials: '#0711–0720', input: 211965, cache: 45635, output: 27241, total: 284841, cost: 0.67, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  73: { label: 'Batch 73', serials: '#0721–0730', input: 243158, cache: 0, output: 27698, total: 270856, cost: 0.72, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  74: { label: 'Batch 74', serials: '#0731–0740', input: 173571, cache: 56625, output: 23706, total: 253902, cost: 0.57, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  75: { label: 'Batch 75', serials: '#0741–0750', input: 137412, cache: 79093, output: 26648, total: 243153, cost: 0.54, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  76: { label: 'Batch 76', serials: '#0751–0760', input: 153531, cache: 65912, output: 24461, total: 243904, cost: 0.55, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  77: { label: 'Batch 77', serials: '#0761–0770', input: 117849, cache: 105458, output: 23484, total: 246791, cost: 0.49, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  78: { label: 'Batch 78', serials: '#0771–0780', input: 95404, cache: 136681, output: 25915, total: 258000, cost: 0.49, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  79: { label: 'Batch 79', serials: '#0781–0790', input: 94279, cache: 120591, output: 23809, total: 238679, cost: 0.46, note: 'New species (#785 web-verified & fixed to Microtarsus priocephalus); in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' },
  80: { label: 'Batch 80', serials: '#0791–0800', input: 85478, cache: 131834, output: 23167, total: 240479, cost: 0.44, note: 'New species; in MongoDB + 400 JPEGs & 100 thumbs (#701–800)' }
};

const STAGE_DATA = {
  stage0: {
    badge: 'Stage 0',
    title: 'Skill activation & batch status check',
    cmd: 'pnpm pipeline:status --serials "801-810"',
    files: 'Reads DataCollector/india_birds_master.csv, verification_log.csv, and PIPELINE_LEDGER.md',
    engine: 'Workspace skill (bird-data-pipeline) — 0 subagent tokens',
    guard: 'Checks pipelineSignature === "fb-pipeline-v3.0", validates 1–1394 bounds & 10-species batch alignment, flags taxonomic review rows, and emits imageHandOffCommand.'
  },
  gate1: {
    badge: 'Gate 1',
    title: 'Human approval gate',
    cmd: 'Pauses in chat with proposed aligned 10-species table',
    files: 'No files or MongoDB documents touched prior to approval',
    engine: 'Developer review',
    guard: 'Prevents unapproved LLM token spend or unexpected database writes (workflow hard-caps at 15 serials).'
  },
  stage1: {
    badge: 'Stage 1',
    title: 'Zero-token Wikipedia archive & taxonomy lock',
    cmd: 'pnpm pipeline:archive-wiki "801-810"',
    files: 'Writes DataCollector/wiki_archive/<serial>-<species>.md + reads DataCollector/ebird.csv',
    engine: 'Deterministic Node.js parser (0 LLM tokens)',
    guard: 'Strips References, Cited texts, External links, Folklore, and <gallery> blocks; locks Order, Family, Common_grouping, and ebird_slug.'
  },
  stage2: {
    badge: 'Stage 2',
    title: 'Two-agent schema-locked workflow',
    cmd: 'run_workflow(ScriptPath=".agents/skills/bird-data-pipeline/scripts/run_species_batch.py")',
    files: 'Inlines wiki_archive/*.md + prompts/* → writes data/birdsV2/<N>.json',
    engine: 'Agent 1: 10× Gemini 4 Hydrogen (flash, parallel) → Agent 2: Gemini 4 Neon (pro, patch-only)',
    guard: 'Agent 1 uses BIRD_OBJECT_SCHEMA; Agent 2 returns patch-only AGENT2_OUTPUT_SCHEMA merged by Python (budget: 1.2M tokens, len+2 agents, 900s).'
  },
  stage3: {
    badge: 'Stage 3',
    title: 'Joi validation & verification audit CSV',
    cmd: 'pnpm validate-batch "81" && node src/scripts/record-batch-verification.js data/birdsV2/81.json',
    files: 'Updates DataCollector/verification_log.csv (update PIPELINE_LEDGER.md & this HTML separately)',
    engine: 'Deterministic Joi validator (birdBatchSchema.js)',
    guard: 'Validates closed enums and record shape; normalizeNumericRange() coerces {min:null, max:null} to null during upsert mapping.'
  },
  stage4: {
    badge: 'Stage 4',
    title: 'Drift-safe MongoDB upsert & eBird verify',
    cmd: 'pnpm upsert-birds-v2 "81" && pnpm verify-birds "801-810"',
    files: 'Updates MongoDB birds collection + DataCollector/logs/*.json',
    engine: 'Mongoose repository',
    guard: 'Matches strictly by scientificName or speciesCode; logs serial_conflict_skipped instead of overwriting an occupied serial.'
  },
  stage5: {
    badge: 'Stage 5',
    title: 'Mandatory zero-retention local sync',
    cmd: 'pnpm db:sync-local',
    files: 'Writes gitignored data/local-dump/latest/{birds,meta,manifest}.json + syncs local MongoDB',
    engine: 'sync-db-local skill & script (or pnpm db:dump --prompt-uri for archived snapshot)',
    guard: 'Mutes TTY echo during --prompt-uri paste, zeroes URI variable after connect, and scrubs credentials from error messages.'
  },
  imggate: {
    badge: 'Image Gate',
    title: 'Conditional image status router',
    cmd: 'Reads image_status in india_birds_master.csv (plus meta collection)',
    files: 'Checks ../birdImages/assets/images/optimised_birds/*.jpg',
    engine: 'Deterministic file + metadata check',
    guard: 'Only imageStatus === "pending" enters scraping; "complete" and "no_images_available" bypass immediately. (Extinct #33, #64, #65 are marked in master CSV; meta has 797 docs.)'
  },
  imgskip: {
    badge: '0 ms Skip',
    title: 'Instant skip for existing & extinct species',
    cmd: 'Default behavior (pass --force only to re-scrape)',
    files: '0 network requests, 0 browser launches',
    engine: 'shouldSkipBirdImageScrape()',
    guard: 'Skips all 797 imaged species plus #0033 Pink-headed duck, #0064 Manipur bush quail, and #0065 Himalayan quail.'
  },
  imgcollect: {
    badge: 'Track B1',
    title: 'collect-bird-images skill (Docker + bind mount)',
    cmd: 'pnpm pipeline:collect-images "801-810"',
    files: 'Streams raw JPEGs via bind mount to host images/ & updates MongoDB meta + birds.ebirdSlug',
    engine: 'Docker (node:22 + Debian Chromium + Puppeteer 26) + offline ebird.csv',
    guard: 'Pins Node 22/Chromium away from host Node 26, mounts birdImages RO for duplicate skip checks, persists ebirdSlug, and refreshes master CSV + local DB + WebP thumbs.'
  },
  imgbench: {
    badge: 'Track B2',
    title: 'ImageBench headless compression + WebP thumbs',
    cmd: 'imagebench-cli compress ./images --output ../birdImages/.../optimised_birds --preset web --metadata remove-all --json && pnpm thumbs:generate',
    files: 'Writes compressed JPEGs (~51 KB avg) preserving exact filenames + 144px WebP thumbs',
    engine: 'Native macOS Swift CLI (mozjpeg 4.1.5 + ExifTool 13.25) + cwebp',
    guard: 'Read-only source handling, complete EXIF/GPS metadata removal, and 1:1 filename verification before deleting raw staged JPGs.'
  },
  imgcdn: {
    badge: 'Track B3',
    title: 'birdImages GitHub Pages CDN & delivery modes',
    cmd: 'Served via sagnikb7.github.io/featherbase-images',
    files: 'birdImages/assets/images/optimised_birds/*.jpg',
    engine: 'VITE_IMAGE_SOURCE (local | github | avicommons)',
    guard: 'Online mode serves CDN (+ /v1.0/birds/image-proxy for Canvas share cards); offline mode proxies local /images/birds/.'
  }
};

const SKILL_BLUEPRINTS = {
  images: {
    title: 'collect-bird-images — Hybrid Docker Scraper + Native macOS Compressor',
    skillPath: '.agents/skills/collect-bird-images/SKILL.md · scripts/collect-and-compress.sh',
    cmd: 'pnpm pipeline:collect-images "601-610"',
    dryCmd: 'pnpm pipeline:collect-images "601-610" --dry-run',
    summary: 'Orchestrates 3 local repos (featherBase, birdsImgCollector, birdImages) + ImageBench + MongoDB Atlas in one command while keeping .env credentials out of CLI args and preserving 1:1 filenames.',
    svg:
      '<svg width="920" height="304" viewBox="0 0 920 304" style="width:100%;min-width:740px;height:auto;display:block;background:var(--surface-inset);border:1px solid var(--border);border-radius:8px;padding:8px;" role="img" aria-label="Visual flow of pnpm pipeline:collect-images across macOS host, Docker, MongoDB, and GitHub Pages">' +
        '<defs>' +
          '<marker id="sk-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--input-border)"/></marker>' +
          '<marker id="sk-ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--status-img-ok)"/></marker>' +
        '</defs>' +
        '<rect x="12" y="12" width="208" height="280" rx="8" fill="var(--surface)" stroke="var(--divider)"/>' +
        '<text x="24" y="32" font-size="11.5" font-weight="700" fill="var(--ink-muted)">1 · macOS Host (Pre-flight)</text>' +
        '<rect x="234" y="12" width="236" height="280" rx="8" fill="var(--surface)" stroke="var(--divider)"/>' +
        '<text x="246" y="32" font-size="11.5" font-weight="700" fill="var(--ink-muted)">2 · Docker (Node 22 + Chromium)</text>' +
        '<rect x="484" y="12" width="212" height="280" rx="8" fill="var(--surface)" stroke="var(--divider)"/>' +
        '<text x="496" y="32" font-size="11.5" font-weight="700" fill="var(--ink-muted)">3 · macOS Native (arm64 CLI)</text>' +
        '<rect x="710" y="12" width="198" height="280" rx="8" fill="var(--surface)" stroke="var(--divider)"/>' +
        '<text x="722" y="32" font-size="11.5" font-weight="700" fill="var(--ink-muted)">4 · Cloud DB &amp; Pages CDN</text>' +

        '<rect x="24" y="48" width="184" height="58" rx="6" fill="var(--surface-inset)" stroke="var(--border)"/>' +
        '<text x="34" y="68" font-size="12" font-weight="600" fill="var(--ink)">[1/5] pipeline-status.js</text>' +
        '<text x="34" y="85" font-size="11" fill="var(--ink-muted)">Filters to pending serials only</text>' +
        '<text x="34" y="99" font-size="10.5" fill="var(--status-img-ok)">797 complete + 3 extinct = 0 ms skip</text>' +

        '<rect x="24" y="128" width="184" height="60" rx="6" fill="var(--surface-inset)" stroke="var(--border)"/>' +
        '<text x="34" y="148" font-size="12" font-weight="600" fill="var(--ink)">Node --env-file wrapper</text>' +
        '<text x="34" y="165" font-size="11" fill="var(--ink-muted)">Strips quotes in .env safely</text>' +
        '<text x="34" y="179" font-size="10.5" fill="var(--accent)">Passes -e MONGO_URI (no secret arg)</text>' +

        '<rect x="24" y="212" width="184" height="64" rx="6" fill="var(--surface-inset)" stroke="var(--border)"/>' +
        '<text x="34" y="232" font-size="12" font-weight="600" fill="var(--ink)">[4–5/5] CSV + Local Sync</text>' +
        '<text x="34" y="249" font-size="11" fill="var(--ink-muted)">build-species-list.js +</text>' +
        '<text x="34" y="264" font-size="11" fill="var(--ink-muted)">sync-db-local (JSON + local Mongo)</text>' +

        '<rect x="246" y="48" width="212" height="78" rx="6" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>' +
        '<text x="256" y="68" font-size="12" font-weight="600" fill="var(--ink)">[2/5] birds-img-collector:local</text>' +
        '<text x="256" y="85" font-size="11" fill="var(--ink-muted)">Chromium solves eBird Anubis PoW</text>' +
        '<text x="256" y="100" font-size="11" fill="var(--ink-muted)">once, reuses cookie across batch</text>' +
        '<text x="256" y="115" font-size="10.5" fill="var(--accent)">Mount RO: ../birdImages (skip check)</text>' +

        '<rect x="246" y="148" width="212" height="62" rx="6" fill="var(--surface-inset)" stroke="var(--border)"/>' +
        '<text x="256" y="168" font-size="12" font-weight="600" fill="var(--ink)">Bind Mount RW: ./images</text>' +
        '<text x="256" y="185" font-size="11" fill="var(--ink-muted)">Streams up to 4 raw JPGs/species</text>' +
        '<text x="256" y="199" font-size="10.5" fill="var(--status-img-ok)">Instant on Mac disk (no docker cp)</text>' +

        '<rect x="496" y="136" width="188" height="78" rx="6" fill="var(--surface-inset)" stroke="var(--status-img-ok)" stroke-width="1.6"/>' +
        '<text x="506" y="156" font-size="12" font-weight="600" fill="var(--ink)">[3/5] imagebench-cli</text>' +
        '<text x="506" y="173" font-size="11" fill="var(--ink-muted)">mozjpeg 4.1.5 (--preset web)</text>' +
        '<text x="506" y="188" font-size="11" fill="var(--ink-muted)">exiftool --metadata remove-all</text>' +
        '<text x="506" y="203" font-size="10.5" fill="var(--status-img-ok)">1:1 filename check → rm raw JPGs</text>' +

        '<rect x="722" y="48" width="174" height="68" rx="6" fill="var(--surface-inset)" stroke="var(--border)"/>' +
        '<text x="732" y="68" font-size="12" font-weight="600" fill="var(--ink)">MongoDB Atlas</text>' +
        '<text x="732" y="85" font-size="11" fill="var(--ink-muted)">meta.images[] + ebirdSlug</text>' +
        '<text x="732" y="101" font-size="10.5" fill="var(--accent)">Exact filename contract</text>' +

        '<rect x="722" y="140" width="174" height="68" rx="6" fill="var(--surface-inset)" stroke="var(--border)"/>' +
        '<text x="732" y="160" font-size="12" font-weight="600" fill="var(--ink)">birdImages (GitHub Pages)</text>' +
        '<text x="732" y="177" font-size="11" fill="var(--ink-muted)">sagnikb7.github.io (~51 KB)</text>' +
        '<text x="732" y="193" font-size="10.5" fill="var(--status-img-ok)">Push first (~90s CDN deploy)</text>' +

        '<rect x="722" y="224" width="174" height="54" rx="6" fill="var(--surface-inset)" stroke="var(--border)"/>' +
        '<text x="732" y="243" font-size="11.5" font-weight="600" fill="var(--ink)">App Resilience</text>' +
        '<text x="732" y="259" font-size="10.5" fill="var(--ink-muted)">sw.js bypass + /image-proxy retry</text>' +

        '<path d="M 116 106 L 116 124" class="flow-edge" marker-end="url(#sk-arr)"/>' +
        '<path d="M 208 158 L 230 158 L 230 88 L 242 88" class="flow-edge" marker-end="url(#sk-arr)"/>' +
        '<path d="M 352 126 L 352 144" class="flow-edge" marker-end="url(#sk-arr)"/>' +
        '<path d="M 458 78 L 718 78" stroke="var(--status-img-ok)" stroke-width="1.7" fill="none" marker-end="url(#sk-ok)"/>' +
        '<path d="M 458 178 L 492 178" stroke="var(--status-img-ok)" stroke-width="1.7" fill="none" marker-end="url(#sk-ok)"/>' +
        '<path d="M 684 174 L 718 174" stroke="var(--status-img-ok)" stroke-width="1.7" fill="none" marker-end="url(#sk-ok)"/>' +
        '<path d="M 590 214 L 590 244 L 212 244" class="flow-edge-dashed" marker-end="url(#sk-arr)"/>' +
      '</svg>',
    steps: [
      { badge: 'Step 1/6', env: 'macOS · Node', title: 'Pending-only status filter', body: 'Calls pipeline-status.js --serials "<range>". Any species marked complete (797) or no_images_available (3) exits in 0 ms before touching Docker.', io: 'Reads: india_birds_master.csv → Emits: pending serial list' },
      { badge: 'Step 2/6', env: 'Docker · Chromium', title: 'Quote-safe env + bind-mount scrape', body: 'Node --env-file strips quotes from birdsImgCollector/.env and runs docker with -e MONGO_URI (no secret on CLI), RW ./images mount, and RO ../birdImages mount.', io: 'Writes: birdsImgCollector/images/*.jpg + Atlas meta.images' },
      { badge: 'Step 3/6', env: 'macOS · arm64', title: 'mozjpeg web compression & cleanup', body: 'Runs ImageBench CLI (--preset web --metadata remove-all), verifies every staged filename exists in birdImages, then deletes raw staged JPGs.', io: 'Moves: images/*.jpg → birdImages/.../optimised_birds/*.jpg' },
      { badge: 'Step 4/6', env: 'macOS · Node', title: 'Master CSV inventory refresh', body: 'Reconciles birdImages directory filenames back into DataCollector/india_birds_master.csv so has_images=true and image_count=4 are persisted.', io: 'Updates: DataCollector/india_birds_master.csv' },
      { badge: 'Step 5/6', env: 'Atlas → Local', title: 'Dual local snapshot & MongoDB sync', body: 'Pulls updated birds + meta from Atlas into gitignored data/local-dump/latest/ AND upserts your local mongodb://localhost:27017/featherBase instance.', io: 'Updates: data/local-dump/latest/* + local MongoDB' },
      { badge: 'Step 6/6', env: 'cwebp · Local', title: 'WebP list thumbnails + push birdImages', body: 'Generates 144px WebP thumbnails into ../birdImages/assets/images/thumbs/ via generate-thumbs.js (when cwebp is installed), then push birdImages first so sagnikb7.github.io deploys (~90s).', io: 'Writes: ../birdImages/assets/images/thumbs/<serial>.webp' }
    ]
  },
  data: {
    title: 'bird-data-pipeline — Zero-Drift Two-Agent Species Generation & Verification',
    skillPath: '.agents/skills/bird-data-pipeline/SKILL.md · scripts/run_species_batch.py',
    cmd: 'pnpm pipeline:archive-wiki "201-210" && pnpm upsert-birds-v2 "21" --dry-run',
    dryCmd: 'pnpm pipeline:status --serials "201-210"',
    summary: 'Prevents LLM context drift by archiving stripped Wikipedia Markdown first (0 tokens), spawning 10 isolated Hydrogen agents in parallel (1 per species), then running a patch-only Neon Senior Ornithologist audit (Python merges patches onto drafts).',
    svg:
      '<svg width="920" height="276" viewBox="0 0 920 276" style="width:100%;min-width:740px;height:auto;display:block;background:var(--surface-inset);border:1px solid var(--border);border-radius:8px;padding:8px;" role="img" aria-label="Visual flow of two-agent bird-data-pipeline workflow">' +
        '<defs>' +
          '<marker id="bd-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--input-border)"/></marker>' +
          '<marker id="bd-ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--status-img-ok)"/></marker>' +
        '</defs>' +
        '<rect x="14" y="20" width="196" height="106" rx="7" fill="var(--surface)" stroke="var(--border)"/>' +
        '<text x="26" y="42" font-size="12" font-weight="700" fill="var(--ink)">1 · Deterministic Prep (0 tok)</text>' +
        '<text x="26" y="62" font-size="11" fill="var(--ink-muted)">• archive-wikipedia.js → .md</text>' +
        '<text x="26" y="80" font-size="11" fill="var(--ink-muted)">• Strips refs, galleries, folklore</text>' +
        '<text x="26" y="98" font-size="11" fill="var(--accent)">• Locks Order/Family/ebirdSlug</text>' +

        '<rect x="238" y="20" width="232" height="106" rx="7" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>' +
        '<text x="250" y="42" font-size="12" font-weight="700" fill="var(--ink)">2 · Pass 1: 10× Fresh Drafters</text>' +
        '<text x="250" y="62" font-size="11" fill="var(--ink-muted)">• Gemini 4 Hydrogen (flash)</text>' +
        '<text x="250" y="80" font-size="11" fill="var(--ink-muted)">• 10 isolated agents in parallel</text>' +
        '<text x="250" y="98" font-size="11" fill="var(--status-img-ok)">• Reuses cached prompt prefix</text>' +

        '<rect x="498" y="20" width="218" height="106" rx="7" fill="var(--surface)" stroke="var(--status-v2)" stroke-width="1.6"/>' +
        '<text x="510" y="42" font-size="12" font-weight="700" fill="var(--ink)">3 · Pass 2: Patch-Only Audit</text>' +
        '<text x="510" y="62" font-size="11" fill="var(--ink-muted)">• Gemini 4 Neon (pro)</text>' +
        '<text x="510" y="80" font-size="11" fill="var(--ink-muted)">• Returns only diffs + notes</text>' +
        '<text x="510" y="98" font-size="11" fill="var(--accent)">• Python merges &amp; stamps v3.0</text>' +

        '<rect x="742" y="20" width="164" height="106" rx="7" fill="var(--surface)" stroke="var(--border)"/>' +
        '<text x="754" y="42" font-size="12" font-weight="700" fill="var(--ink)">4 · Joi &amp; CSV Gate</text>' +
        '<text x="754" y="62" font-size="11" fill="var(--ink-muted)">• birdBatchSchema.js</text>' +
        '<text x="754" y="80" font-size="11" fill="var(--ink-muted)">• Closed enums &amp; sizes</text>' +
        '<text x="754" y="98" font-size="11" fill="var(--status-img-ok)">• verification_log.csv</text>' +

        '<rect x="140" y="164" width="310" height="90" rx="7" fill="var(--surface)" stroke="var(--border)"/>' +
        '<text x="154" y="186" font-size="12" font-weight="700" fill="var(--ink)">5 · Taxon-Safe Atlas Upsert + Local Sync</text>' +
        '<text x="154" y="206" font-size="11" fill="var(--ink-muted)">• upsert-birds-v2.js matches scientificName / speciesCode</text>' +
        '<text x="154" y="224" font-size="11" fill="var(--ink-muted)">• verify-birds.js + sync-db-local.js (Atlas → local Mongo)</text>' +
        '<text x="154" y="241" font-size="10.5" fill="var(--status-img-ok)">• Refuses serial overwrite on Wikipedia row drift</text>' +

        '<rect x="498" y="164" width="320" height="90" rx="7" fill="var(--surface)" stroke="var(--status-img-ok)" stroke-width="1.6"/>' +
        '<text x="512" y="186" font-size="12" font-weight="700" fill="var(--ink)">6 · Unlocks v3 Monograph UI Automatically</text>' +
        '<text x="512" y="206" font-size="11" fill="var(--ink-muted)">• isV3PipelineBird() detects fb-pipeline-v3.0</text>' +
        '<text x="512" y="224" font-size="11" fill="var(--ink-muted)">• Activates Voice, Juvenile, 1-tap Similar Species,</text>' +
        '<text x="512" y="241" font-size="11" fill="var(--accent)">  Order/Family links, Archival plate &amp; eBird colophon</text>' +

        '<path d="M 210 73 L 234 73" class="flow-edge" marker-end="url(#bd-arr)"/>' +
        '<path d="M 470 73 L 494 73" class="flow-edge" marker-end="url(#bd-arr)"/>' +
        '<path d="M 716 73 L 738 73" class="flow-edge" marker-end="url(#bd-arr)"/>' +
        '<path d="M 824 126 L 824 146 L 295 146 L 295 160" class="flow-edge" marker-end="url(#bd-arr)"/>' +
        '<path d="M 450 209 L 494 209" stroke="var(--status-img-ok)" stroke-width="1.8" fill="none" marker-end="url(#bd-ok)"/>' +
      '</svg>',
    steps: [
      { badge: 'Phase 1', env: '0 LLM Tokens', title: 'Archive clean Wikipedia Markdown', body: 'Fetches MediaWiki wikitext for 10–50 serials, converts {{convert}} templates, and strips citations, galleries, and folklore into 1–5 KB Markdown.', io: 'Writes: DataCollector/wiki_archive/<serial4>-<sci>.md' },
      { badge: 'Phase 2A', env: 'run_workflow · flash', title: '10 isolated parallel drafter agents', body: 'run_species_batch.py spawns 10 fresh Hydrogen agents concurrently (parallel_draft: true) so bird #10 never suffers context drift from bird #1 and Pass 1 finishes ~3–4× faster.', io: 'Schema: BIRD_OBJECT_SCHEMA (additionalProperties: false)' },
      { badge: 'Phase 2B', env: 'run_workflow · pro', title: 'Patch-only ornithologist batch verifier', body: 'Audits India-specific rarity, confusion species, and deterministic size buckets, returning only field-level patches ({} when unchanged). Python merges patches and stamps Verification to cut output tokens.', io: 'Writes: data/birdsV2/<batch>.json + token & cost stats' },
      { badge: 'Phase 3A', env: 'Offline · Node', title: 'Joi dry-run & verification audit CSV', body: 'Validates closed enums and numeric min<=max ranges offline, then appends model provenance and correction counts to verification_log.csv.', io: 'Updates: DataCollector/verification_log.csv' },
      { badge: 'Phase 3B', env: 'MongoDB Atlas', title: 'Drift-safe upsert & eBird verify', body: 'Matches existing records by scientificName/speciesCode (protecting #1–600 from shifted Wikipedia rows) and stamps pipelineVersion: "fb-pipeline-v3.0".', io: 'Updates: Atlas birds + DataCollector/logs/*.json' },
      { badge: 'Wrap-Up', env: 'Local + Docs', title: 'Local Mongo sync & cost ledger', body: 'Syncs Atlas to data/local-dump/latest/ + local MongoDB and records exact input/cache/output tokens + blended $ cost in LEDGER & this HTML report.', io: 'Updates: PIPELINE_LEDGER.md + docs/pipeline-explainer.html' }
    ]
  },
  sync: {
    title: 'sync-db-local — Zero-Credential-Retention Atlas → Local JSON & Local MongoDB Sync',
    skillPath: '.agents/skills/sync-db-local/SKILL.md · src/scripts/sync-db-local.js',
    cmd: 'pnpm db:sync-local',
    dryCmd: 'pnpm db:dump --prompt-uri',
    summary: 'Mirrors production MongoDB Atlas (birds + meta) into gitignored local JSON snapshots and your local MongoDB instance without ever exposing or logging connection strings.',
    svg:
      '<svg width="920" height="232" viewBox="0 0 920 232" style="width:100%;min-width:720px;height:auto;display:block;background:var(--surface-inset);border:1px solid var(--border);border-radius:8px;padding:8px;" role="img" aria-label="Visual flow of sync-db-local zero-credential database mirror">' +
        '<defs>' +
          '<marker id="sy-ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 9 5 L 0 9 z" fill="var(--status-img-ok)"/></marker>' +
        '</defs>' +
        '<rect x="16" y="34" width="214" height="164" rx="7" fill="var(--surface)" stroke="var(--border)"/>' +
        '<text x="28" y="58" font-size="12" font-weight="700" fill="var(--ink)">1 · Ephemeral Auth Boundary</text>' +
        '<text x="28" y="80" font-size="11" fill="var(--ink-muted)">• Node loads .env inside child</text>' +
        '<text x="28" y="98" font-size="11" fill="var(--ink-muted)">• Or muted TTY --prompt-uri</text>' +
        '<text x="28" y="116" font-size="11" fill="var(--ink-muted)">• Clears URI variable after connect</text>' +
        '<text x="28" y="136" font-size="10.5" fill="var(--status-img-ok)">• redactMongoSecrets() scrubs logs</text>' +

        '<rect x="266" y="64" width="196" height="104" rx="7" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>' +
        '<text x="278" y="88" font-size="12" font-weight="700" fill="var(--ink)">2 · MongoDB Atlas Read</text>' +
        '<text x="278" y="108" font-size="11" fill="var(--ink-muted)">• Sorted by serialNumber: 1</text>' +
        '<text x="278" y="126" font-size="11" fill="var(--ink-muted)">• 800 birds + 797 meta docs</text>' +
        '<text x="278" y="144" font-size="10.5" fill="var(--accent)">• Read-only against production</text>' +

        '<rect x="504" y="24" width="396" height="84" rx="7" fill="var(--surface)" stroke="var(--status-img-ok)" stroke-width="1.6"/>' +
        '<text x="518" y="46" font-size="12" font-weight="700" fill="var(--ink)">3A · Gitignored JSON Mirror (data/local-dump/)</text>' +
        '<text x="518" y="66" font-size="11" fill="var(--ink-muted)">• latest/{birds.json, meta.json, manifest.json}</text>' +
        '<text x="518" y="84" font-size="11" fill="var(--ink-muted)">• --archive also writes snapshots/dump-&lt;ISO&gt;/ restore point</text>' +

        '<rect x="504" y="124" width="396" height="84" rx="7" fill="var(--surface)" stroke="var(--status-v2)" stroke-width="1.6"/>' +
        '<text x="518" y="146" font-size="12" font-weight="700" fill="var(--ink)">3B · Local MongoDB Mirror (LOCAL_MONGO_DB)</text>' +
        '<text x="518" y="166" font-size="11" fill="var(--ink-muted)">• Bulk-upserts all birds &amp; meta into localhost:27017/featherBase</text>' +
        '<text x="518" y="184" font-size="11" fill="var(--ink-muted)">• Prunes stale local records so dev:BE matches Atlas 1:1</text>' +

        '<path d="M 230 116 L 262 116" stroke="var(--status-img-ok)" stroke-width="1.8" fill="none" marker-end="url(#sy-ok)"/>' +
        '<path d="M 462 96 L 500 66" stroke="var(--status-img-ok)" stroke-width="1.8" fill="none" marker-end="url(#sy-ok)"/>' +
        '<path d="M 462 136 L 500 166" stroke="var(--status-img-ok)" stroke-width="1.8" fill="none" marker-end="url(#sy-ok)"/>' +
      '</svg>',
    steps: [
      { badge: 'Guardrail', env: 'Zero Retention', title: 'Secret-free execution & log scrubbing', body: 'Agents never read .env; Node reads MONGO_DB internally, wipes the local variable right after mongoose.connect(), and scrubs any URI from error strings.', io: 'Tested in: src/tests/syncDbLocal.test.js' },
      { badge: 'Output A', env: 'Offline JSON', title: 'Deterministic JSON dump + manifest', body: 'Writes sorted birds.json, meta.json, and credential-free manifest.json (counts, min/max serial, v2RecordsCount) for offline analysis & restore.', io: 'Writes: data/local-dump/latest/* (gitignored)' },
      { badge: 'Output B', env: 'Local Mongo', title: '1:1 local MongoDB instance sync', body: 'Automatically mirrors birds and meta into LOCAL_MONGO_DB (mongodb://localhost:27017/featherBase) and removes stale IDs. Supports --from-local-dump (offline) and --skip-local-mongo.', io: 'Syncs: localhost:27017/featherBase' }
    ]
  },
  refresh: {
    title: 'post-catalog-refresh — Full-Catalog Audit & Asset Refresh (~1,394 Species)',
    skillPath: '.agents/skills/post-catalog-refresh/SKILL.md',
    cmd: 'node src/scripts/fetch-taxonomy-glossary.js',
    dryCmd: 'pnpm --dir web test -- plumageColors dietIcons discover themeContrast',
    summary: 'Runs 100% offline against data/local-dump/latest/ once batches #801–1394 finish: diffs new plumage colors and diet terms (append-only), refreshes taxonomy_glossary.json, audits monotypic families & order typos, and checks media parity.',
    svg:
      '<svg width="920" height="220" viewBox="0 0 920 220" style="width:100%;min-width:720px;height:auto;display:block;background:var(--surface-inset);border:1px solid var(--border);border-radius:8px;padding:8px;" role="img" aria-label="Visual flow of post-catalog-refresh offline audit phases">' +
        '<rect x="16" y="42" width="166" height="136" rx="7" fill="var(--surface)" stroke="var(--border)"/>' +
        '<text x="28" y="68" font-size="12" font-weight="700" fill="var(--ink)">Phase 1 · Colors</text>' +
        '<text x="28" y="92" font-size="11" fill="var(--ink-muted)">Diff birds.json vs</text>' +
        '<text x="28" y="109" font-size="11" fill="var(--ink-muted)">plumageColors.ts</text>' +
        '<text x="28" y="126" font-size="11" fill="var(--accent)">+ PLUMAGE_HEX_MAP</text>' +
        '<rect x="198" y="42" width="166" height="136" rx="7" fill="var(--surface)" stroke="var(--border)"/>' +
        '<text x="210" y="68" font-size="12" font-weight="700" fill="var(--ink)">Phase 2 · Diet</text>' +
        '<text x="210" y="92" font-size="11" fill="var(--ink-muted)">Diff dietIcons.ts &amp;</text>' +
        '<text x="210" y="109" font-size="11" fill="var(--ink-muted)">DIET_GUILDS regexes</text>' +
        '<text x="210" y="126" font-size="11" fill="var(--accent)">(append-only)</text>' +
        '<rect x="380" y="42" width="166" height="136" rx="7" fill="var(--surface)" stroke="var(--border)"/>' +
        '<text x="392" y="68" font-size="12" font-weight="700" fill="var(--ink)">Phase 3 · Taxonomy</text>' +
        '<text x="392" y="92" font-size="11" fill="var(--ink-muted)">Glossary, monotypic</text>' +
        '<text x="392" y="109" font-size="11" fill="var(--ink-muted)">families, order typos</text>' +
        '<text x="392" y="126" font-size="11" fill="var(--status-img-ok)">Pteroclidiformes check</text>' +
        '<rect x="562" y="42" width="166" height="136" rx="7" fill="var(--surface)" stroke="var(--border)"/>' +
        '<text x="574" y="68" font-size="12" font-weight="700" fill="var(--ink)">Phase 4 · Parity</text>' +
        '<text x="574" y="92" font-size="11" fill="var(--ink-muted)">Weight/wingspan %,</text>' +
        '<text x="574" y="109" font-size="11" fill="var(--ink-muted)">similarSpecies links,</text>' +
        '<text x="574" y="126" font-size="11" fill="var(--ink-muted)">missing .webp thumbs</text>' +
        '<rect x="744" y="42" width="160" height="136" rx="7" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>' +
        '<text x="756" y="68" font-size="12" font-weight="700" fill="var(--ink)">Phase 5 · Discover</text>' +
        '<text x="756" y="92" font-size="11" fill="var(--ink-muted)">Seasonal calendar,</text>' +
        '<text x="756" y="109" font-size="11" fill="var(--ink-muted)">regional hotspots,</text>' +
        '<text x="756" y="126" font-size="11" fill="var(--accent)">Lookalike pair cards</text>' +
      '</svg>',
    steps: [
      { badge: 'Phase 1–2', env: 'Offline · Node', title: 'Append-only colors & diet icons', body: 'Preserves existing 29 plumage colors and 387 diet mappings; diffs and appends only newly introduced values from #651–1394.', io: 'Updates: plumageColors.ts, dietIcons.ts, PLUMAGE_HEX_MAP' },
      { badge: 'Phase 3', env: 'Offline · Wiki API', title: 'Taxonomy glossary & order integrity', body: 'Refreshes data/taxonomy_glossary.json, audits MONOTYPIC_INDIA_FAMILIES, and flags order typos (e.g. Pteroclidiformes → Pterocliformes) for dry-run review.', io: 'Updates: data/taxonomy_glossary.json, taxonomyGlossary.js' },
      { badge: 'Phase 4–5', env: 'Tests + Gate', title: 'Media parity & Discover expansion', body: 'Checks biometric coverage, similarSpecies resolution, and WebP thumbnail parity, then unlocks approved Discover features and runs pnpm check + quality:gate.', io: 'Validates: pnpm check && pnpm quality:gate' }
    ]
  }
};

const SCRIPT_CATALOG = [
  {
    kind: 'skill',
    kindLabel: 'AI Skill + Bash Runner',
    name: 'collect-bird-images',
    cmd: 'pnpm pipeline:collect-images "601-610"',
    path: '.agents/skills/collect-bird-images/SKILL.md · scripts/collect-and-compress.sh',
    tokens: '0 LLM tokens',
    boundary: 'Docker + eBird + macOS CLI + Atlas',
    desc: 'End-to-end pending-image filter, quote-safe Docker Chromium scrape, native arm64 mozjpeg compression into birdImages, staging cleanup, master CSV refresh, and local MongoDB sync. Supports --dry-run and --force.'
  },
  {
    kind: 'skill',
    kindLabel: 'AI Skill + Python Workflow',
    name: 'bird-data-pipeline (run_species_batch.py)',
    cmd: 'run_workflow(ScriptPath=".agents/skills/bird-data-pipeline/scripts/run_species_batch.py")',
    path: '.agents/skills/bird-data-pipeline/SKILL.md · scripts/run_species_batch.py',
    tokens: '~261k tokens / 10 spp (~$0.44–$0.72)',
    boundary: 'Antigravity run_workflow (flash + pro)',
    desc: 'Runs 10 isolated parallel Gemini 4 Hydrogen drafter agents (BIRD_OBJECT_SCHEMA) followed by 1 Gemini 4 Neon patch-only ornithologist verifier (AGENT2_OUTPUT_SCHEMA); Python merges patches and stamps fb-pipeline-v3.0.'
  },
  {
    kind: 'skill',
    kindLabel: 'AI Skill + Node Sync',
    name: 'sync-db-local',
    cmd: 'pnpm db:sync-local',
    path: '.agents/skills/sync-db-local/SKILL.md · src/scripts/sync-db-local.js',
    tokens: '0 LLM tokens',
    boundary: 'MongoDB Atlas → Local JSON + Local Mongo',
    desc: 'Zero-credential-retention mirror from Atlas to data/local-dump/latest/ and localhost:27017/featherBase. Supports pnpm db:dump, --prompt-uri, --from-local-dump (offline), and --skip-local-mongo.'
  },
  {
    kind: 'skill',
    kindLabel: 'AI Skill (Offline Audit)',
    name: 'post-catalog-refresh',
    cmd: 'node src/scripts/fetch-taxonomy-glossary.js',
    path: '.agents/skills/post-catalog-refresh/SKILL.md',
    tokens: '0 LLM tokens',
    boundary: 'data/local-dump/latest/ (offline)',
    desc: '5-phase post-1,394 audit: diffs plumage colors & diet icons (append-only), refreshes taxonomy glossary, audits monotypic families & order typos, checks media parity, and plans Discover modules.'
  },
  {
    kind: 'cli',
    kindLabel: 'Pipeline CLI',
    name: 'pipeline:status',
    cmd: 'pnpm pipeline:status --serials "801-810"',
    path: 'src/scripts/pipeline-status.js',
    tokens: '0 LLM tokens',
    boundary: 'Offline CSV read',
    desc: 'Reads india_birds_master.csv + verification_log.csv to report v3/v2/v1 counts, alignment warnings, taxonomic flags, serialsNeedingTextPipeline, and serialsNeedingImages.'
  },
  {
    kind: 'cli',
    kindLabel: 'Pipeline CLI',
    name: 'pipeline:archive-wiki',
    cmd: 'pnpm pipeline:archive-wiki "801-810"',
    path: 'src/scripts/archive-wikipedia.js',
    tokens: '0 LLM tokens',
    boundary: 'Wikipedia MediaWiki API',
    desc: 'Fetches raw species wikitext, expands {{convert}} measurements, extracts IUCN infobox status, and strips citations/galleries/folklore into clean DataCollector/wiki_archive/*.md files.'
  },
  {
    kind: 'cli',
    kindLabel: 'Pipeline CLI',
    name: 'pipeline:build-list',
    cmd: 'pnpm pipeline:build-list',
    path: 'src/scripts/build-species-list.js',
    tokens: '0 LLM tokens',
    boundary: 'Wikipedia API + local birdImages scan',
    desc: 'Reconciles live List_of_birds_of_India (~1,389 rows) against locked #1–600 catalog serials, ebird.csv taxonomy, verification_log.csv, and ../birdImages JPEG counts.'
  },
  {
    kind: 'cli',
    kindLabel: 'Pipeline CLI',
    name: 'validate-batch & upsert-birds-v2',
    cmd: 'pnpm validate-batch "81" && pnpm upsert-birds-v2 "81"',
    path: 'src/scripts/upsert-birds-v2.js · src/scripts/birdBatchSchema.js',
    tokens: '0 LLM tokens',
    boundary: 'Offline (--dry-run) / MongoDB Atlas',
    desc: 'Enforces Joi closed enums, normalizes ranges, and upserts data/birdsV2/<N>.json into MongoDB matching strictly by scientificName or speciesCode to prevent serial-drift overwrites.'
  },
  {
    kind: 'cli',
    kindLabel: 'Pipeline CLI',
    name: 'record-batch-verification',
    cmd: 'node src/scripts/record-batch-verification.js data/birdsV2/81.json',
    path: 'src/scripts/record-batch-verification.js',
    tokens: '0 LLM tokens',
    boundary: 'Offline CSV write',
    desc: 'Validates a verified batch JSON file and upserts sorted per-species model provenance, pipeline signature, correction counts, and audit notes into DataCollector/verification_log.csv.'
  },
  {
    kind: 'cli',
    kindLabel: 'Pipeline CLI',
    name: 'verify-birds',
    cmd: 'pnpm verify-birds "801-810"',
    path: 'src/scripts/verify-birds.js',
    tokens: '0 LLM tokens',
    boundary: 'MongoDB Atlas + local ebird.csv',
    desc: 'Cross-checks MongoDB bird documents against 17,891 eBird taxonomy rows (11,167 species-rank), setting speciesCode/ebirdSlug and per-field taxonomy verification.'
  },
  {
    kind: 'cli',
    kindLabel: 'Pipeline CLI',
    name: 'thumbs:generate',
    cmd: 'pnpm thumbs:generate',
    path: 'src/scripts/generate-thumbs.js',
    tokens: '0 LLM tokens',
    boundary: 'Local birdImages → ../birdImages/assets/images/thumbs',
    desc: 'Generates 144px wide WebP list thumbnails via cwebp (797 generated so far) from ../birdImages/assets/images/optimised_birds/ for fast same-origin BirdListRow loading.'
  },
  {
    kind: 'cli',
    kindLabel: 'Pipeline CLI',
    name: 'fetch-taxonomy-glossary',
    cmd: 'node src/scripts/fetch-taxonomy-glossary.js',
    path: 'src/scripts/fetch-taxonomy-glossary.js',
    tokens: '0 LLM tokens',
    boundary: 'Wikipedia API → data/taxonomy_glossary.json',
    desc: 'Extracts Order and Family natural-history descriptions from Wikipedia List of birds of India and cross-checks them against data/local-dump/latest/birds.json.'
  },
  {
    kind: 'legacy',
    kindLabel: 'Legacy v1 Importer',
    name: 'insert-birds',
    cmd: 'pnpm insert-birds "56-60"',
    path: 'src/scripts/insert-birds.js',
    tokens: '0 LLM tokens',
    boundary: 'MongoDB Atlas (historical)',
    desc: 'Original 2024 v1 importer for data/birds/1..60.json (#1–600). Superseded by upsert-birds-v2.js for all v3 enrichments and #601+ additions.'
  },
  {
    kind: 'legacy',
    kindLabel: 'One-Off Migration',
    name: 'migrate-best-seen-at',
    cmd: 'pnpm migrate-best-seen-at',
    path: 'src/scripts/migrate-best-seen-at.js',
    tokens: '0 LLM tokens',
    boundary: 'MongoDB Atlas (completed migration)',
    desc: 'Historical migration that converted legacy comma-separated bestSeenAt strings into string arrays.'
  },
  {
    kind: 'legacy',
    kindLabel: 'Migration / Helper',
    name: 'migrate-colors',
    cmd: 'node src/scripts/migrate-colors.js --dry-run',
    path: 'src/scripts/migrate-colors.js',
    tokens: '0 LLM tokens',
    boundary: 'MongoDB Atlas (also imported by upsert-birds-v2.js)',
    desc: 'Historical migration and exported normalizeColors() helper that splits and lowercases bird plumage color lists.'
  }
];

let activeSkillBlueprint = 'images';
let activeScriptFilter = 'all';

const PLUMAGE_HEX_MAP = {
  black: '#1f2328', white: '#f8f9fa', brown: '#7a5230', grey: '#8a929a',
  yellow: '#e6c229', buff: '#d9b98c', rufous: '#b55239', green: '#3f7d4c',
  red: '#c0392b', orange: '#d97724', chestnut: '#8c3b2b', blue: '#2f6ea5',
  pink: '#d98ca3', olive: '#6b7540', crimson: '#9e1b32', slate: '#52606d',
  cinnamon: '#b86f42', purple: '#6b4c8c', maroon: '#641e2e', bronze: '#8c6d3b',
  'blue-grey': '#6e8394', violet: '#7a4ca6', copper: '#b86b3a', cream: '#f3e9d2',
  tawny: '#c48a47', 'rufous-chestnut': '#9d432e', 'olive-brown': '#6e603d',
  'light brown': '#a67c52', lilac: '#b399c7', scarlet: '#dc2626'
};
