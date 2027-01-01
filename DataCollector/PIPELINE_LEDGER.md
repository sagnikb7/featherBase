# FeatherBase Bird Data & Image Pipeline Ledger

> Single source of truth for species catalog progress, Wikipedia Markdown archiving, two-agent generation/verification, MongoDB ingestion, and image optimization. Checked automatically by `.agents/skills/bird-data-pipeline/SKILL.md` and `pnpm pipeline:status`.

---

## 1. Overall Catalog Snapshot (Last Updated: 2027-01-02)

| Metric | Count | Notes |
| --- | --- | --- |
| **Total Reconciled Indian Species** | `1,394` | `1,389` live Wikipedia rows + `5` retained existing catalog taxa (`#18`, `#308`, `#321`, `#400`, `#571`) |
| **Locked Existing DB Serials** | `#1`–`#600` | Preserved against `1,205` drifted Wikipedia rows via taxon/code matching |
| **eBird Scientific Name Verified** | `1,386 / 1,394` (`99.4%`) | `1,357` exact binomial + `29` synonym/common-name matches; `8` flagged for taxonomic review |
| **v3 Workflow Verified (`fb-pipeline-v3.0`)** | `650` (`#1–650` in `1..65.json`) | All `650` pushed to MongoDB & logged in `verification_log.csv` (all with resolved images) |
| **v2 Legacy Unverified (`legacy-v2-2026.04`)** | `0` | All `41–50` (`#401–500`) upgraded to `fb-pipeline-v3.0` |
| **v1 Records Needing v2 Enrichment** | `0` | All `51–60` (`#501–600`) upgraded to `fb-pipeline-v3.0` |
| **Remaining New Species (`#651–1394`)** | `744` | Ready for 10-species batches |
| **Species With Optimized Images (`birdImages`)** | `647` (`2,575` JPEGs) | Covers `#1–650` except `#33`, `#64`, `#65` (`has_images=true` in master CSV — **do not re-scrape**) |
| **Species Needing Images** | `744` (`+3` extinct/unphotographed) | `#651–1394` pending scrape (`#33`, `#64`, `#65` marked `no_images_available`) |

---

## 2. Completed Pipeline Runs & Batch History

| Run Date | Batch / File | Serials | Track | Wiki Archive | Agent 1 (Draft) | Agent 2 (Verify) | Tokens | Est. Cost* | Schema Gate | DB Upsert | Images (`birdImages`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-04-23 | `data/birds/1..60.json` | `#1–600` | Legacy v1 | — | v1 prompt | `verify-birds.js` (`599/600`) | — | — | Done | In MongoDB | `597/600` complete |
| 2026-04-23 | `data/birdsV2/1, 41..50.json` | `#1–10`, `#401–500` | Legacy v2 | — | `prompt_v2.txt` | `verify-birds.js` | — | — | Validated | In MongoDB | `110/110` complete |
| 2026-12-31 | `data/birdsV2/61.json` | `#601–610` | New v3 (`fb-pipeline-v3.0`) | `0601`–`0610` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Carbon (`#601–605`) / Neon (`#606–610`) | `~141k` + `143,765` | `~$0.63` | `10/10` passed | Created in MongoDB + `meta` synced | Complete (`10/10`, `40` JPEGs via Docker + `imagebench-cli`) |
| 2026-12-31 | `data/birdsV2/1.json` | `#1–10` | Re-verify (`fb-pipeline-v3.0`) | `0001`–`0010` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `~282k` | `~$0.68` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` already `complete`) |
| 2026-12-31 | `data/birdsV2/2.json` | `#11–20` | Enrich v3 (`fb-pipeline-v3.0`) | `0011`–`0020` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `282,249` | `$0.76` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/3.json` | `#21–30` | Enrich v3 (`fb-pipeline-v3.0`) | `0021`–`0030` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `281,005` | `$0.57` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/4.json` | `#31–40` | Enrich v3 (`fb-pipeline-v3.0`) | `0031`–`0040` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `278,408` | `$0.57` | `10/10` passed | Updated in MongoDB | Skipped (`9` `complete`, `#33` `no_images_available`) |
| 2026-12-31 | `data/birdsV2/5.json` | `#41–50` | Enrich v3 (`fb-pipeline-v3.0`) | `0041`–`0050` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `275,233` | `$0.59` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/6.json` | `#51–60` | Enrich v3 (`fb-pipeline-v3.0`) | `0051`–`0060` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `271,223` | `$0.57` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/7.json` | `#61–70` | Enrich v3 (`fb-pipeline-v3.0`) | `0061`–`0070` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `268,067` | `$0.55` | `10/10` passed | Updated in MongoDB | Skipped (`8` `complete`, `#64`/`#65` `no_images_available`) |
| 2026-12-31 | `data/birdsV2/8.json` | `#71–80` | Enrich v3 (`fb-pipeline-v3.0`) | `0071`–`0080` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `269,059` | `$0.56` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/9.json` | `#81–90` | Enrich v3 (`fb-pipeline-v3.0`) | `0081`–`0090` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `280,974` | `$0.59` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/10.json` | `#91–100` | Enrich v3 (`fb-pipeline-v3.0`) | `0091`–`0100` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `272,321` | `$0.54` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/11.json` | `#101–110` | Enrich v3 (`fb-pipeline-v3.0`) | `0101`–`0110` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `259,541` (`75,060` in / `154,875` cache / `29,606` out) | `$0.49` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/12.json` | `#111–120` | Enrich v3 (`fb-pipeline-v3.0`) | `0111`–`0120` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `269,735` (`87,998` in / `150,977` cache / `30,760` out) | `$0.52` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/13.json` | `#121–130` | Enrich v3 (`fb-pipeline-v3.0`) | `0121`–`0130` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `274,448` (`91,955` in / `149,020` cache / `33,473` out) | `$0.56` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/14.json` | `#131–140` | Enrich v3 (`fb-pipeline-v3.0`) | `0131`–`0140` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `266,676` (`82,386` in / `152,922` cache / `31,368` out) | `$0.52` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/15.json` | `#141–150` | Enrich v3 (`fb-pipeline-v3.0`) | `0141`–`0150` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `283,115` (`97,155` in / `152,925` cache / `33,035` out) | `$0.56` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/16.json` | `#151–160` | Enrich v3 (`fb-pipeline-v3.0`) | `0151`–`0160` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `274,974` (`186,704` in / `59,360` cache / `28,910` out) | `$0.65` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/17.json` | `#161–170` | Enrich v3 (`fb-pipeline-v3.0`) | `0161`–`0170` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `268,399` (`208,877` in / `29,690` cache / `29,832` out) | `$0.69` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/18.json` | `#171–180` | Enrich v3 (`fb-pipeline-v3.0`) | `0171`–`0180` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `289,252` (`164,143` in / `94,551` cache / `30,558` out) | `$0.64` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/19.json` | `#181–190` | Enrich v3 (`fb-pipeline-v3.0`) | `0181`–`0190` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `265,459` (`191,777` in / `44,507` cache / `29,175` out) | `$0.65` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/20.json` | `#191–200` | Enrich v3 (`fb-pipeline-v3.0`) | `0191`–`0200` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `284,327` (`207,778` in / `44,522` cache / `32,027` out) | `$0.71` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/21.json` | `#201–210` | Enrich v3 (`fb-pipeline-v3.0`) | `0201`–`0210` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `237,344` (`195,078` in / `12,484` cache / `29,782` out) | `$0.65` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/22.json` | `#211–220` | Enrich v3 (`fb-pipeline-v3.0`) | `0211`–`0220` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `276,273` (`149,959` in / `87,387` cache / `38,927` out) | `$0.69` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/23.json` | `#221–230` | Enrich v3 (`fb-pipeline-v3.0`) | `0221`–`0230` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `241,694` (`100,166` in / `112,368` cache / `29,160` out) | `$0.51` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/24.json` | `#231–240` | Enrich v3 (`fb-pipeline-v3.0`) | `0231`–`0240` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `252,793` (`95,347` in / `124,858` cache / `32,588` out) | `$0.54` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/25.json` | `#241–250` | Enrich v3 (`fb-pipeline-v3.0`) | `0241`–`0250` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `250,760` (`106,247` in / `112,379` cache / `32,134` out) | `$0.55` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/26.json` | `#251–260` | Enrich v3 (`fb-pipeline-v3.0`) | `0251`–`0260` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `251,089` (`99,368` in / `124,876` cache / `26,845` out) | `$0.50` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/27.json` | `#261–270` | Enrich v3 (`fb-pipeline-v3.0`) | `0261`–`0270` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `288,329` (`114,133` in / `145,007` cache / `29,189` out) | `$0.56` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/28.json` | `#271–280` | Enrich v3 (`fb-pipeline-v3.0`) | `0271`–`0280` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `242,087` (`89,917` in / `124,870` cache / `27,300` out) | `$0.48` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/29.json` | `#281–290` | Enrich v3 (`fb-pipeline-v3.0`) | `0281`–`0290` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `234,064` (`84,492` in / `124,876` cache / `24,696` out) | `$0.45` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/30.json` | `#291–300` | Enrich v3 (`fb-pipeline-v3.0`) | `0291`–`0300` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `236,489` (`84,962` in / `124,851` cache / `26,676` out) | `$0.47` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/31.json` | `#301–310` | Enrich v3 (`fb-pipeline-v3.0`) | `0301`–`0310` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `233,988` (`209,333` in / `0` cache / `24,655` out) | `$0.62` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/32.json` | `#311–320` | Enrich v3 (`fb-pipeline-v3.0`) | `0311`–`0320` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `233,241` (`208,532` in / `0` cache / `24,709` out) | `$0.62` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/33.json` | `#321–330` | Enrich v3 (`fb-pipeline-v3.0`) | `0321`–`0330` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `239,299` (`211,487` in / `0` cache / `27,812` out) | `$0.66` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/34.json` | `#331–340` | Enrich v3 (`fb-pipeline-v3.0`) | `0331`–`0340` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `243,119` (`143,520` in / `72,398` cache / `27,201` out) | `$0.56` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/35.json` | `#341–350` | Enrich v3 (`fb-pipeline-v3.0`) | `0341`–`0350` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `244,051` (`131,384` in / `84,437` cache / `28,230` out) | `$0.55` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/36.json` | `#351–360` | Enrich v3 (`fb-pipeline-v3.0`) | `0351`–`0360` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `259,381` (`156,574` in / `74,345` cache / `28,462` out) | `$0.60` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/37.json` | `#361–370` | Enrich v3 (`fb-pipeline-v3.0`) | `0361`–`0370` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `233,799` (`100,324` in / `108,595` cache / `24,880` out) | `$0.47` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/38.json` | `#371–380` | Enrich v3 (`fb-pipeline-v3.0`) | `0371`–`0380` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `268,538` (`132,715` in / `108,584` cache / `27,239` out) | `$0.56` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/39.json` | `#381–390` | Enrich v3 (`fb-pipeline-v3.0`) | `0381`–`0390` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `244,330` (`144,662` in / `74,325` cache / `25,343` out) | `$0.54` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2026-12-31 | `data/birdsV2/40.json` | `#391–400` | Enrich v3 (`fb-pipeline-v3.0`) | `0391`–`0400` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `264,007` (`131,016` in / `101,963` cache / `31,028` out) | `$0.58` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/41.json` | `#401–410` | Re-verify v3 (`fb-pipeline-v3.0`) | `0401`–`0410` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `242,903` (`205,912` in / `12,065` cache / `24,926` out) | `$0.63` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/42.json` | `#411–420` | Re-verify v3 (`fb-pipeline-v3.0`) | `0411`–`0420` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `262,875` (`197,088` in / `36,193` cache / `29,594` out) | `$0.66` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/43.json` | `#421–430` | Re-verify v3 (`fb-pipeline-v3.0`) | `0421`–`0430` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `250,343` (`196,894` in / `24,125` cache / `29,324` out) | `$0.66` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/44.json` | `#431–440` | Re-verify v3 (`fb-pipeline-v3.0`) | `0431`–`0440` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `254,534` (`227,441` in / `0` cache / `27,093` out) | `$0.68` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/45.json` | `#441–450` | Re-verify v3 (`fb-pipeline-v3.0`, split 5+5) | `0441`–`0450` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `627,471` (`270,178` in / `318,305` cache / `38,988` out) | `$1.02` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/46.json` | `#451–460` | Re-verify v3 (`fb-pipeline-v3.0`) | `0451`–`0460` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `294,807` (`222,879` in / `42,721` cache / `29,207` out) | `$0.71` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/47.json` | `#461–470` | Re-verify v3 (`fb-pipeline-v3.0`) | `0461`–`0470` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `277,988` (`215,449` in / `36,189` cache / `26,350` out) | `$0.67` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/48.json` | `#471–480` | Re-verify v3 (`fb-pipeline-v3.0`) | `0471`–`0480` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `307,061` (`219,887` in / `55,988` cache / `31,186` out) | `$0.73` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/49.json` | `#481–490` | Re-verify v3 (`fb-pipeline-v3.0`) | `0481`–`0490` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `226,849` (`148,513` in / `52,146` cache / `26,190` out) | `$0.55` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/50.json` | `#491–500` | Re-verify v3 (`fb-pipeline-v3.0`) | `0491`–`0500` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `263,013` (`197,745` in / `36,188` cache / `29,080` out) | `$0.66` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/51.json` | `#501–510` | Enrich v3 (`fb-pipeline-v3.0`) | `0501`–`0510` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `246,725` (`220,016` in / `0` cache / `26,709` out) | `$0.66` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/52.json` | `#511–520` | Enrich v3 (`fb-pipeline-v3.0`) | `0511`–`0520` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `265,152` (`180,039` in / `60,375` cache / `24,738` out) | `$0.60` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/53.json` | `#521–530` | Enrich v3 (`fb-pipeline-v3.0`) | `0521`–`0530` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `240,179` (`141,557` in / `72,447` cache / `26,175` out) | `$0.54` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/54.json` | `#531–540` | Enrich v3 (`fb-pipeline-v3.0`) | `0531`–`0540` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `236,391` (`153,869` in / `60,375` cache / `22,147` out) | `$0.52` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/55.json` | `#541–550` | Enrich v3 (`fb-pipeline-v3.0`) | `0541`–`0550` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `240,927` (`153,379` in / `60,378` cache / `27,170` out) | `$0.57` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/56.json` | `#551–560` | Enrich v3 (`fb-pipeline-v3.0`) | `0551`–`0560` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `230,474` (`133,685` in / `72,450` cache / `24,339` out) | `$0.51` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/57.json` | `#561–570` | Enrich v3 (`fb-pipeline-v3.0`) | `0561`–`0570` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `228,725` (`166,242` in / `36,226` cache / `26,257` out) | `$0.57` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/58.json` | `#571–580` | Enrich v3 (`fb-pipeline-v3.0`) | `0571`–`0580` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `230,839` (`116,680` in / `86,482` cache / `27,677` out) | `$0.52` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/59.json` | `#581–590` | Enrich v3 (`fb-pipeline-v3.0`) | `0581`–`0590` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `230,093` (`81,626` in / `124,669` cache / `23,798` out) | `$0.43` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/60.json` | `#591–600` | Enrich v3 (`fb-pipeline-v3.0`) | `0591`–`0600` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `234,989` (`88,546` in / `120,765` cache / `25,678` out) | `$0.46` | `10/10` passed | Updated in MongoDB | Skipped (`10/10` `complete`) |
| 2027-01-02 | `data/birdsV2/62.json` | `#611–620` | New v3 (`fb-pipeline-v3.0`) | `0611`–`0620` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `252,161` (`83,719` in / `140,279` cache / `28,163` out) | `$0.49` | `10/10` passed | Created in MongoDB + `meta` synced | Complete (`10/10`, `40` JPEGs via Docker + `imagebench-cli`) |
| 2027-01-02 | `data/birdsV2/63.json` | `#621–630` | New v3 (`fb-pipeline-v3.0`) | `0621`–`0630` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `238,036` (`72,489` in / `138,322` cache / `27,225` out) | `$0.46` | `10/10` passed | Created in MongoDB + `meta` synced | Complete (`#621–650`: `118` JPEGs via Docker + `imagebench-cli`) |
| 2027-01-02 | `data/birdsV2/64.json` | `#631–640` | New v3 (`fb-pipeline-v3.0`) | `0631`–`0640` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `231,528` (`65,899` in / `136,371` cache / `29,258` out) | `$0.46` | `10/10` passed | Created in MongoDB + `meta` synced | Complete (`#621–650`: `118` JPEGs via Docker + `imagebench-cli`) |
| 2027-01-02 | `data/birdsV2/65.json` | `#641–650` | New v3 (`fb-pipeline-v3.0`) | `0641`–`0650` archived | Gemini 4 Hydrogen (`flash`) | Gemini 4 Neon (`pro`) | `225,410` (`64,507` in / `138,326` cache / `22,577` out) | `$0.40` | `10/10` passed | Created in MongoDB + `meta` synced | Complete (`#621–650`: `118` JPEGs via Docker + `imagebench-cli`) |

*\*Estimated API-equivalent cost uses the 75/25 Hydrogen (`flash`) + Neon (`pro`) blend (`$1.875/1M` input, `$0.469/1M` cache read, `$9.375/1M` output). Prior-session batches without granular cache splits use the `~$0.68 / 10 spp` blended rate.* **Always record tokens (`input`, `cache_read`, `output`, `total`) and estimated cost here and in `docs/pipeline-explainer.html` for every future data collection run.**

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

- **Track A — Next New Species Batch (`data/birdsV2/66.json`, `#651–660`, 10 species)**:
  Run `pnpm pipeline:status --serials "651-660"` to inspect and confirm before execution. *(Note: `#651+` have `imageStatus: pending`.)*
- **Track B — Legacy Enrichment / Re-verification**:
  Complete! All `#1–610` are now `fb-pipeline-v3.0` verified in MongoDB with resolved images.

---

## 4. Known Open Items & Taxonomic Flags

1. **8 Wikipedia rows needing manual taxonomic mapping before ingestion**:
   - `#667` *Giant grey shrike*: Wikipedia typo `Larus giganteus` → should be `Lanius giganteus` (Chinese/Giant Grey Shrike).
   - `#785` *Brachypodius priocephalus*, `#811` *Cecropis striolata*, `#837` *Aegithalos bonvaloti*, `#925` *Curruca minula*, `#927` *Curruca althaea*, `#942` *Psittiparus gularis*, `#963` *Cyanoderma ambiguum* (IOC vs Clements/eBird genus/lump differences).
2. **Existing `#248` (`Charadrius mongolus` in `DataCollector/retry.json`)**:
   - Reclassified in eBird to `Anarhynchus mongolus` (Siberian Sand-Plover, `sibsap1`), while its sister split `Anarhynchus atrifrons` (Tibetan Sand-Plover, `lessap1`) is staged at `#604`.
3. **eBird Image Scraping Gate (`birdsImgCollector` / `collect-bird-images` skill)**:
   - `ebird.org/species/*` serves an Anubis Proof-of-Work anti-bot page, handled cleanly via the Dockerized `pnpm pipeline:collect-images "<serials>"` runner in your terminal. Species `#1–610` (`607/610` species, `2,417` JPEGs) already have compressed images in `birdImages` (plus `3` extinct/historical species marked `no_images_available`).
