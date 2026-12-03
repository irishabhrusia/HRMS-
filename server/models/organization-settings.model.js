import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const OrganizationSettings = model('OrganizationSettings', new Schema({
  key: { type: String, unique: true, default: 'organization' },
  companyName: { type: String, required: true, trim: true, maxlength: 120, default: 'GoatLabs HR' },
  location: { type: String, required: true, trim: true, maxlength: 120, default: 'Sydney' },
  currency: { type: String, enum: ['USD', 'INR', 'AUD', 'GBP', 'EUR'], default: 'AUD' }
}, { timestamps: true }));