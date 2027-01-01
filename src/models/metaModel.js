import mongoose from 'mongoose';
import BaseRepository from './baseRepository.js';

const NAME = 'meta';

const schema = new mongoose.Schema(
  {
    serialNumber: { type: Number, min: 1 },
    ebirdSlug: { type: String },
    imageStatus: {
      type: String,
      enum: ['complete', 'no_images_available', 'pending'],
    },
    imageStatusReason: { type: String },
    images: [{ type: mongoose.Schema.Types.Mixed }],
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  },
);

schema.index({ serialNumber: 1 }, { unique: true, sparse: true });

const metaModel = new BaseRepository(mongoose.model(NAME, schema, NAME));

export default metaModel;
