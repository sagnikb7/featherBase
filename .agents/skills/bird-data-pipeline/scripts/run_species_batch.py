import csv
import datetime
import json
import os
import re

# Strict JSON Schema shared by Agent 1 and Agent 2 — prevents invented enums or extra fields
BIRD_OBJECT_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "Serial_Number",
        "Name",
        "Scientific_Name",
        "IUCN_status",
        "Habitat",
        "Distribution_Range_Size",
        "Best_seen_at",
        "Migration_status",
        "Seasonality_in_India",
        "Order",
        "Family",
        "Common_grouping",
        "Rarity",
        "How_to_identify",
        "Primary_colors_of_the_bird",
        "Size_of_the_bird",
        "Weight_g",
        "Wingspan_cm",
        "Call_description",
        "Juvenile_description",
        "Similar_species_in_India",
        "Diet",
    ],
    "properties": {
        "Serial_Number": {"type": "integer", "minimum": 1},
        "Name": {"type": "string", "minLength": 2},
        "Scientific_Name": {"type": "string", "minLength": 3},
        "IUCN_status": {
            "type": "string",
            "enum": ["LC", "NT", "VU", "EN", "CR", "EW", "EX", "DD", "NE"],
        },
        "Habitat": {
            "type": "array",
            "minItems": 1,
            "items": {"type": "string", "minLength": 1},
        },
        "Distribution_Range_Size": {
            "type": "string",
            "enum": ["very large", "large", "moderate", "restricted"],
        },
        "Best_seen_at": {
            "type": "array",
            "minItems": 1,
            "items": {"type": "string", "minLength": 1},
        },
        "Migration_status": {
            "type": "string",
            "enum": [
                "resident",
                "local migrant",
                "altitudinal migrant",
                "partial migrant",
                "winter visitor",
                "summer visitor",
                "passage migrant",
                "pelagic",
                "vagrant",
            ],
        },
        "Seasonality_in_India": {
            "anyOf": [
                {
                    "type": "string",
                    "enum": [
                        "resident",
                        "year-round",
                        "winter visitor",
                        "summer visitor",
                        "monsoon visitor",
                        "passage migrant",
                        "pelagic visitor",
                        "vagrant",
                        "extirpated",
                    ],
                },
                {"type": "null"},
            ]
        },
        "Order": {"type": "string", "minLength": 2},
        "Family": {"type": "string", "minLength": 2},
        "Common_grouping": {"type": "string", "minLength": 2},
        "Rarity": {"type": "integer", "enum": [1, 2, 3, 4, 5]},
        "How_to_identify": {"type": "string", "minLength": 15},
        "Primary_colors_of_the_bird": {
            "type": "array",
            "minItems": 1,
            "items": {"type": "string", "minLength": 2},
        },
        "Size_of_the_bird": {
            "type": "object",
            "additionalProperties": False,
            "required": ["category", "length_cm"],
            "properties": {
                "category": {
                    "type": "string",
                    "enum": ["tiny", "small", "medium", "large", "very large"],
                },
                "length_cm": {
                    "anyOf": [
                        {"type": "number", "exclusiveMinimum": 0},
                        {"type": "null"},
                    ]
                },
            },
        },
        "Weight_g": {
            "anyOf": [
                {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["min", "max"],
                    "properties": {
                        "min": {"type": "number", "exclusiveMinimum": 0},
                        "max": {"type": "number", "exclusiveMinimum": 0},
                    },
                },
                {"type": "null"},
            ]
        },
        "Wingspan_cm": {
            "anyOf": [
                {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["min", "max"],
                    "properties": {
                        "min": {"type": "number", "exclusiveMinimum": 0},
                        "max": {"type": "number", "exclusiveMinimum": 0},
                    },
                },
                {"type": "null"},
            ]
        },
        "Call_description": {"anyOf": [{"type": "string", "minLength": 1}, {"type": "null"}]},
        "Juvenile_description": {"anyOf": [{"type": "string", "minLength": 1}, {"type": "null"}]},
        "Similar_species_in_India": {
            "anyOf": [
                {"type": "array", "items": {"type": "string", "minLength": 1}},
                {"type": "null"},
            ]
        },
        "Diet": {
            "type": "array",
            "minItems": 1,
            "items": {"type": "string", "minLength": 1},
        },
    },
}

BIRD_PATCH_PROPERTIES = {
    k: v
    for k, v in BIRD_OBJECT_SCHEMA["properties"].items()
    if k != "Serial_Number"
}

AGENT2_PATCH_ITEM_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "Serial_Number",
        "status",
        "corrections_count",
        "notes",
        "patch",
    ],
    "properties": {
        "Serial_Number": {"type": "integer", "minimum": 1},
        "status": {
            "type": "string",
            "enum": ["verified", "corrected", "needs_review"],
        },
        "corrections_count": {"type": "integer", "minimum": 0},
        "notes": {"anyOf": [{"type": "string"}, {"type": "null"}]},
        "patch": {
            "type": "object",
            "additionalProperties": False,
            "properties": BIRD_PATCH_PROPERTIES,
        },
    },
}

AGENT2_OUTPUT_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["results"],
    "properties": {
        "results": {
            "type": "array",
            "items": AGENT2_PATCH_ITEM_SCHEMA,
        }
    },
}


def archive_filename(serial, sci_name):
    safe = re.sub(r"[^a-z0-9]+", "_", sci_name.lower()).strip("_")
    return f"{int(serial):04d}-{safe}.md"


serials = args.get("serials", [])
if not serials or len(serials) > 15:
    raise ValueError("Provide 1 to 15 serial numbers in args['serials'] to avoid LLM drift.")

draft_model = args.get("draft_model", "flash")
verifier_model = args.get("verifier_model", "pro")
draft_model_label = args.get("draft_model_label", f"Gemini 4 Hydrogen ({draft_model})")
verifier_model_label = args.get("verifier_model_label", f"Gemini 4 Neon ({verifier_model})")
today = datetime.date.today().isoformat()

master_csv = "DataCollector/india_birds_master.csv"
rows_by_serial = {}
with open(master_csv, newline="", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        rows_by_serial[int(row["serial_number"])] = row

with open("DataCollector/prompts/agent1_generate_master.md", encoding="utf-8") as f:
    prompt1_template = f.read()

with open("DataCollector/prompts/agent2_ornithology_verifier.md", encoding="utf-8") as f:
    prompt2_template = f.read()

species_blocks = []
for s in serials:
    meta = rows_by_serial[int(s)]
    md_path = os.path.join(
        "DataCollector/wiki_archive",
        archive_filename(s, meta["scientific_name"]),
    )
    if not os.path.exists(md_path):
        raise FileNotFoundError(f"Missing Wikipedia archive: {md_path}. Run pipeline:archive-wiki first.")
    with open(md_path, encoding="utf-8") as mf:
        wiki_md = mf.read()

    block = (
        f"### Species #{s}: {meta['common_name']} ({meta['scientific_name']})\n"
        f"- Locked Serial_Number: {s}\n"
        f"- Locked Scientific_Name: {meta['scientific_name']}\n"
        f"- Locked Order: {meta['order']}\n"
        f"- Locked Family: {meta['family']}\n"
        f"- Locked Common_grouping: {meta['common_group']}\n"
        f"- eBird Slug: {meta['ebird_slug']}\n"
        f"- India Checklist Notes: {meta['india_notes'] or 'None'}\n"
        f"- Scientific Name Verification: {meta['sci_name_verification_status']} ({meta['sci_name_verification_source']})\n\n"
        f"#### Archived Wikipedia Markdown\n{wiki_md}\n"
    )
    species_blocks.append({"serial": s, "meta": meta, "block": block})


async def run_two_agent_pipeline(scope):
    parallel_draft = bool(args.get("parallel_draft", True))
    phase(
        "Pass 1 — Grounded Draft Generation (Parallel)"
        if parallel_draft
        else "Pass 1 — Grounded Draft Generation (Serial)"
    )

    async def draft_single(item):
        p1 = prompt1_template.replace("{{SPECIES_BATCH}}", item["block"]) + (
            "\n\nIMPORTANT: Do NOT use any external tools or read files; all source material is inline above. "
            "Immediately call `finish` with the single JSON object for this species."
        )
        return await agent(
            p1,
            schema=BIRD_OBJECT_SCHEMA,
            role=f"Draft #{item['serial']} {item['meta']['common_name']}",
            model=draft_model,
        )

    drafts = (
        await parallel(species_blocks, draft_single)
        if parallel_draft
        else await pipeline(species_blocks, draft_single)
    )
    log(f"Drafted {len(drafts)} species ({'parallel' if parallel_draft else 'serial'}).")

    phase("Pass 2 — Senior Ornithologist Patch Audit & Schema Gate")
    combined_sources = "\n\n---\n\n".join(item["block"] for item in species_blocks)
    p2 = (
        prompt2_template.replace("{{SPECIES_SOURCES}}", combined_sources)
        .replace("{{AGENT1_DRAFT_JSON}}", json.dumps(drafts, indent=2))
        + "\n\nIMPORTANT: Do NOT use shell/file tools and DO NOT echo unchanged fields or full records. "
        "Audit directly against the inline Wikipedia Markdown and your ornithological knowledge, "
        "enforce every closed enum and deterministic size/rarity rule, and call `finish` with "
        "`{\"results\": [{\"Serial_Number\": ..., \"status\": ..., \"corrections_count\": ..., \"notes\": ..., \"patch\": {...}}]}`. "
        "Use `\"patch\": {}` whenever a draft needs zero changes."
    )

    audit = await agent(
        p2,
        schema=AGENT2_OUTPUT_SCHEMA,
        role=f"Ornithology Verifier (#{serials[0]}–#{serials[-1]})",
        model=verifier_model,
    )

    drafts_by_serial = {int(d["Serial_Number"]): d for d in drafts}
    results_by_serial = {}
    for item in audit["results"]:
        s = int(item["Serial_Number"])
        if s in results_by_serial:
            raise ValueError(f"Duplicate verification entry returned for serial #{s}.")
        results_by_serial[s] = item

    expected_serials = [int(s) for s in serials]
    missing = [s for s in expected_serials if s not in results_by_serial]
    if missing:
        raise ValueError(f"Verifier output missing serial(s): {missing}")

    verified = []
    for s in expected_serials:
        draft = dict(drafts_by_serial[s])
        item = results_by_serial[s]
        patch = item.get("patch") or {}
        if patch:
            draft.update(patch)
        draft["Serial_Number"] = s
        draft["Verification"] = {
            "pipeline_version": "fb-pipeline-v3.0",
            "status": item["status"],
            "date": today,
            "source": "Wikipedia+eBird",
            "draft_model": draft_model_label,
            "verifier_model": verifier_model_label,
            "corrections_count": int(item["corrections_count"]),
            "notes": item["notes"],
        }
        verified.append(draft)

    return {"drafts": drafts, "verified": verified}


result = await with_budget(
    run_two_agent_pipeline,
    max_tokens=1_200_000,
    max_agents=len(serials) + 2,
    max_seconds=900,
)

usage = tokens_used()
est_cost = (
    usage.get("input_tokens", 0) * 1.875
    + usage.get("cache_read_tokens", 0) * 0.469
    + usage.get("output_tokens", 0) * 9.375
) / 1_000_000
log("Workflow token usage:", json.dumps(usage), f"| Est. cost: ${est_cost:.2f}")

output_file = args.get("output_batch_file")
if output_file:
    os.makedirs(os.path.dirname(output_file), exist_ok=True)
    with open(output_file, "w", encoding="utf-8") as out_f:
        json.dump(result["verified"], out_f, indent=2, ensure_ascii=False)
        out_f.write("\n")
    log(f"Wrote verified batch ({len(result['verified'])} records) -> {output_file}")

print(
    json.dumps(
        {
            "count": len(result["verified"]),
            "output_batch_file": output_file,
            "tokens_used": usage,
            "estimated_cost_usd": round(est_cost, 2),
            "verification_summary": [
                {
                    "serial": r["Serial_Number"],
                    "name": r["Name"],
                    "scientificName": r["Scientific_Name"],
                    "status": r["Verification"]["status"],
                    "corrections": r["Verification"]["corrections_count"],
                    "notes": r["Verification"]["notes"],
                }
                for r in result["verified"]
            ],
        },
        indent=2,
    )
)
