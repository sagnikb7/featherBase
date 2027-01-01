import mongoose from 'mongoose';
import BaseRepository from './baseRepository.js';

const NAME = 'birds';

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    scientificName: { type: String, required: true },
    serialNumber: { type: Number, min: 1 },
    hash: { type: String, required: true },
    iucnStatus: {
      type: String,
      enum: ['LC', 'NT', 'VU', 'EN', 'CR', 'EW', 'EX', 'DD', 'NE'],
      required: true,
    },
    habitat: { type: [String] },
    distributionRangeSize: { type: String, required: true },
    bestSeenAt: { type: [String] },
    migrationStatus: { type: String, required: true },
    seasonalityInIndia: { type: String },
    order: { type: String },
    family: { type: String },
    commonGroup: { type: String },
    rarity: { type: Number, min: 1, max: 5 },
    identification: { type: String },
    colors: { type: [String] },
    size: { type: String, enum: ['tiny', 'small', 'medium', 'large', 'very large'] },
    sizeRange: { type: String },
    lengthCm: { type: Number },
    weightG: { type: { min: Number, max: Number }, _id: false },
    wingspanCm: { type: { min: Number, max: Number }, _id: false },
    callDescription: { type: String },
    juvenileDescription: { type: String },
    similarSpecies: { type: [String] },
    diet: { type: [String] },
    speciesCode: { type: String },
    ebirdSlug: { type: String },
    wikipediaUrl: { type: String },
    version: { type: String },
    pipelineVersion: { type: String },
    verification: { type: mongoose.Schema.Types.Mixed },
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  },
);

schema.index({ serialNumber: 1 }, { unique: true, sparse: true });
schema.index({ family: 1 }, { collation: { locale: 'en', strength: 2 } });
schema.index({ commonGroup: 1 }, { collation: { locale: 'en', strength: 2 } });
schema.index({ order: 1 }, { collation: { locale: 'en', strength: 2 } });

const birdBasicModel = new BaseRepository(mongoose.model(NAME, schema));

export default birdBasicModel;
