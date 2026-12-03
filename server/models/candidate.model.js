import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const candidateSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true },
  job: { type: Schema.Types.ObjectId, ref: 'JobOpening', required: true },
  stage: {
    type: String,
    enum: ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'],
    default: 'Applied'
  }
}, { timestamps: true });
candidateSchema.index({ email: 1, job: 1 }, { unique: true });

export const Candidate = model('Candidate', candidateSchema);