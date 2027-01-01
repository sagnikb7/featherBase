import Joi from 'joi';

export const PIPELINE_SIGNATURE = 'fb-pipeline-v3.0';

export const IUCN_ENUM = ['LC', 'NT', 'VU', 'EN', 'CR', 'EW', 'EX', 'DD', 'NE'];
export const RANGE_SIZE_ENUM = ['very large', 'large', 'moderate', 'restricted'];
export const MIGRATION_ENUM = [
  'resident',
  'local migrant',
  'altitudinal migrant',
  'partial migrant',
  'winter visitor',
  'summer visitor',
  'passage migrant',
  'pelagic',
  'vagrant',
];
export const SEASONALITY_ENUM = [
  'resident',
  'year-round',
  'winter visitor',
  'summer visitor',
  'monsoon visitor',
  'passage migrant',
  'pelagic visitor',
  'vagrant',
  'extirpated',
];
export const SIZE_CATEGORY_ENUM = ['tiny', 'small', 'medium', 'large', 'very large'];
export const RARITY_ENUM = [1, 2, 3, 4, 5];

/**
 * Deterministic size category derived from body length in cm so neither LLM agent
 * classifies size relative to family ("small goose" at 55 cm).
 */
export function sizeCategoryForLengthCm(lengthCm) {
  if (typeof lengthCm !== 'number' || !Number.isFinite(lengthCm) || lengthCm <= 0) return null;
  if (lengthCm < 15) return 'tiny';
  if (lengthCm <= 25) return 'small';
  if (lengthCm <= 50) return 'medium';
  if (lengthCm <= 85) return 'large';
  return 'very large';
}

/**
 * Normalizes { min, max } measurement objects so { min: null, max: null } never enters
 * MongoDB (which would render "null g" / "null cm" in the Vue detail view).
 */
export function normalizeNumericRange(rangeObj) {
  if (!rangeObj || typeof rangeObj !== 'object') return null;
  const minVal = typeof rangeObj.min === 'number' && Number.isFinite(rangeObj.min) ? rangeObj.min : null;
  const maxVal = typeof rangeObj.max === 'number' && Number.isFinite(rangeObj.max) ? rangeObj.max : null;
  if (minVal === null && maxVal === null) return null;
  const low = minVal ?? maxVal;
  const high = maxVal ?? minVal;
  return low <= high ? { min: low, max: high } : { min: high, max: low };
}

const numericRangeSchema = Joi.object({
  min: Joi.number().positive().allow(null).required(),
  max: Joi.number().positive().allow(null).required(),
}).allow(null);

const verificationSchema = Joi.object({
  pipeline_version: Joi.string().trim().min(1).default(PIPELINE_SIGNATURE),
  status: Joi.string().valid('verified', 'corrected', 'needs_review').required(),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  source: Joi.string().trim().min(1).required(),
  draft_model: Joi.string().trim().min(1).required(),
  verifier_model: Joi.string().trim().min(1).required(),
  corrections_count: Joi.number().integer().min(0).default(0),
  notes: Joi.string().allow('', null).default(null),
}).unknown(false);

export const birdRecordJoiSchema = Joi.object({
  Serial_Number: Joi.number().integer().min(1).optional(),
  Name: Joi.string().trim().min(2).required(),
  Scientific_Name: Joi.string().trim().pattern(/^[A-Z][a-z]+ [a-z-]+$/).required(),
  IUCN_status: Joi.string().valid(...IUCN_ENUM).required(),
  Habitat: Joi.alternatives().try(
    Joi.array().items(Joi.string().trim().min(1)).min(1),
    Joi.string().trim().min(1),
  ).required(),
  Distribution_Range_Size: Joi.string().lowercase().valid(...RANGE_SIZE_ENUM).required(),
  Best_seen_at: Joi.alternatives().try(
    Joi.array().items(Joi.string().trim().min(1)).min(1),
    Joi.string().trim().min(1),
  ).required(),
  Migration_status: Joi.string().lowercase().valid(...MIGRATION_ENUM).required(),
  Seasonality_in_India: Joi.string().lowercase().valid(...SEASONALITY_ENUM).allow(null).required(),
  Order: Joi.string().trim().min(2).required(),
  Family: Joi.string().trim().min(2).required(),
  Common_grouping: Joi.string().trim().min(2).required(),
  Rarity: Joi.number().integer().valid(...RARITY_ENUM).required(),
  How_to_identify: Joi.string().trim().min(15).required(),
  Primary_colors_of_the_bird: Joi.alternatives().try(
    Joi.array().items(Joi.string().trim().min(1)).min(1),
    Joi.string().trim().min(2),
  ).required(),
  Size_of_the_bird: Joi.object({
    category: Joi.string().lowercase().valid(...SIZE_CATEGORY_ENUM).required(),
    length_cm: Joi.number().positive().allow(null).required(),
  }).unknown(false).required(),
  Weight_g: numericRangeSchema.required(),
  Wingspan_cm: numericRangeSchema.required(),
  Call_description: Joi.string().trim().min(1).allow(null).required(),
  Juvenile_description: Joi.string().trim().min(1).allow(null).required(),
  Similar_species_in_India: Joi.array().items(Joi.string().trim().min(1)).allow(null).required(),
  Diet: Joi.alternatives().try(
    Joi.array().items(Joi.string().trim().min(1)).min(1),
    Joi.string().trim().min(1),
  ).required(),
  Verification: verificationSchema.optional(),
}).unknown(false);

export function validateBirdRecord(record) {
  const { error, value } = birdRecordJoiSchema.validate(record, {
    abortEarly: false,
    convert: false,
  });
  if (error) {
    const details = error.details.map((d) => d.message).join('; ');
    throw new Error(details);
  }
  return value;
}
