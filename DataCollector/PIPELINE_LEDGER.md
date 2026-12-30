# FeatherBase Bird Data & Image Pipeline Ledger

> Single source of truth for species catalog progress, Wikipedia Markdown archiving, two-agent generation/verification, MongoDB ingestion, and image optimization. Checked automatically by `.agents/skills/bird-data-pipeline/SKILL.md` and `pnpm pipeline:status`.

---

## 1. Overall Catalog Snapshot (Last Updated: 2026-12-31)

| Metric | Count | Notes |
| --- | --- | --- |
| **Total Reconciled Indian Species** | `1,394` | `1,389` live Wikipedia rows + `5` retained existing catalog taxa (`#18`, `#308`, `#321`, `#400`, `#571`) |
| **Locked Existing DB Serials** | `#1`–`#600` | Preserved against `1,205` drifted Wikipedia rows via taxon/code matching |
| **eBird Scientific Name Verified** | `1,386 / 1,394` (`99.4%`) | `1,357` exact binomial + `29` synonym/common-name matches; `8` flagged for taxonomic review |
| **v3 Workflow Verified (`fb-pipeline-v3.0`)** | `15` (`#1–10` in `1.json` + `#601–605` in `61.json`) | Staged locally & logged in `verification_log.csv`; awaiting DB push approval |
| **v2 Legacy Unverified (`legacy-v2-2026.04`)** | `100` | Batches `41–50` (`#401–500`) |
| **v1 Records Needing v2 Enrichment** | `490` | Batches `2–40` (`#11–400`) and `51–60` (`#501–600`) |
| **Remaining New Species (`#606–1394`)** | `789` | Ready for 10–15 species batches |
| **Species With Optimized Images (`birdImages`)** | `597` (`2,377` JPEGs) | Covers `#1–600` except `#33`, `#64`, `#65` (`has_images=true` in master CSV — **do not re-scrape**) |
| **Species Needing Images** | `797` | `#33`, `#64`, `#65`, plus `#601–1394` (currently blocked on eBird by Anubis PoW gate; see Section 4) |

---

## 2. Completed Pipeline Runs & Batch History

| Run Date | Batch / File | Serials | Track | Wiki Archive | Agent 1 (Draft) | Agent 2 (Verify) | Schema Gate | DB Upsert | Images (`birdImages`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-04-23 | `data/birds/1..60.json` | `#1–600` | Legacy v1 | — | v1 prompt | `verify-birds.js` (`599/600`) | Done | In MongoDB | `597/600` complete |
| 2026-04-23 | `data/birdsV2/1, 41..50.json` | `#1–10`, `#401–500` | Legacy v2 | — | `prompt_v2.txt` | `verify-birds.js` | Validated | In MongoDB | `110/110` complete |
| 2026-12-31 | `data/birdsV2/61.json` *(Pilot)* | `#601–605` | New v3 (`fb-pipeline-v3.0`) | `0601`–`0605` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Carbon (`Medium`) | `5/5` passed | Ready (staged) | Pending (`0/5`) |
| 2026-12-31 | `data/birdsV2/1.json` | `#1–10` | Re-verify (`fb-pipeline-v3.0`) | `0001`–`0010` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `10/10` passed | Ready (staged) | Skipped (`10/10` already `complete`) |

### Pilot Batch `#601–605` Species Audit Summary

| Serial | Common Name | Scientific Name | eBird Slug | Status | Corrections | Key Audit Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `#601` | Barnacle goose | *Branta leucopsis* | `bargoo` | `corrected` | 3 | Removed non-Indian Brant Goose from `Similar_species_in_India`; set Indian vagrant wetlands in `Best_seen_at` |
| `#602` | Band-bellied crake | *Zapornia paykullii* | `babcra1` | `corrected` | 5 | Completed 3-sentence Wikipedia stub; fixed orange-red leg field mark & crake disambiguation |
| `#603` | Spur-winged lapwing | *Vanellus spinosus* | `spwlap1` | `corrected` | 6 | Supplied handbook measurements (`27 cm`, `127–177 g`, `69–81 cm`); separated from River & Red-wattled Lapwings |
| `#604` | Tibetan sand plover | *Anarhynchus atrifrons* | `lessap1` | `corrected` | 1 | Confirmed 2023 split, winter visitor + Tso Kar breeding site, and separation from Siberian/Greater/Kentish Plovers |
| `#605` | Blue-billed white tern | *Gygis candida* | `whiter4` | `corrected` | 2 | Set clean Indian pelagic/Lakshadweep sites and handbook call for stub |

---

## 3. Next Queued Batches (Awaiting User Approval)

- **Track A — Next New Species Batch (`#606–617`, 12 species)**:
  Run `pnpm pipeline:status --batch-size 12` to inspect and confirm before execution.
- **Track B — Next v1→v2 Enrichment Batch (`data/birdsV2/2.json`, `#11–20`, 10 species)**:
  Covers *Tundra swan* (`#11`) through *Cotton pygmy goose* (`#20`) — **all 10 already have 4 optimized images in `birdImages`**, so image collection is automatically skipped!

---

## 4. Known Open Items & Taxonomic Flags

1. **8 Wikipedia rows needing manual taxonomic mapping before ingestion**:
   - `#667` *Giant grey shrike*: Wikipedia typo `Larus giganteus` → should be `Lanius giganteus` (Chinese/Giant Grey Shrike).
   - `#785` *Brachypodius priocephalus*, `#811` *Cecropis striolata*, `#837` *Aegithalos bonvaloti*, `#925` *Curruca minula*, `#927` *Curruca althaea*, `#942` *Psittiparus gularis*, `#963` *Cyanoderma ambiguum* (IOC vs Clements/eBird genus/lump differences).
2. **Existing `#248` (`Charadrius mongolus` in `DataCollector/retry.json`)**:
   - Reclassified in eBird to `Anarhynchus mongolus` (Siberian Sand-Plover, `sibsap1`), while its sister split `Anarhynchus atrifrons` (Tibetan Sand-Plover, `lessap1`) is staged at `#604`.
3. **eBird Image Scraping Gate (`birdsImgCollector`)**:
   - `ebird.org/species/*` currently serves an Anubis Proof-of-Work anti-bot page to automated requests. Species `#1–600` (`597/600` species) already have compressed images in `birdImages`.
