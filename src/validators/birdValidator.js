import Joi from 'joi';
import {
  VALID_DIET_GUILDS,
  VALID_HABITAT_REALMS,
  VALID_HOTSPOTS,
  VALID_IUCN,
  VALID_MOVEMENTS,
  VALID_PALETTE_SLUGS,
  VALID_RARITIES,
  VALID_SIZES,
} from '#services/discoverFacets.js';

const getBirdByIdValidator = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'any.required': "The 'id' field is required.",
    'number.integer': "The 'id' field must be an integer.",
    'number.positive': "The 'id' field must be a positive number.",
  }),
});

const getAllBirdsValidator = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  size: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().trim().max(100).custom((value, helpers) => {
    const isNumeric = /^\d+$/.test(value);
    if (!isNumeric && value.length < 3)
      return helpers.error('string.min', { limit: 3 });
    return value;
  }),
  family: Joi.string().trim().max(100),
  group: Joi.string().trim().max(100),
  order: Joi.string().trim().max(100),
  palette: Joi.string().trim().lowercase().valid(...VALID_PALETTE_SLUGS),
  dietGuild: Joi.string().trim().lowercase().valid(...VALID_DIET_GUILDS),
  movement: Joi.string().trim().lowercase().valid(...VALID_MOVEMENTS),
  iucn: Joi.string().trim().lowercase().valid(...VALID_IUCN),
  bodySize: Joi.string().trim().lowercase().valid(...VALID_SIZES),
  hotspot: Joi.string().trim().lowercase().valid(...VALID_HOTSPOTS),
  rarity: Joi.string().trim().valid(...VALID_RARITIES),
  habitatRealm: Joi.string().trim().lowercase().valid(...VALID_HABITAT_REALMS),
});

export { getBirdByIdValidator, getAllBirdsValidator };
