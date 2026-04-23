import mongoose from 'mongoose';

const timeLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  category: { type: String, required: true, index: true },
  minutes: { type: Number, required: true },
  date: { type: String, required: true, index: true },
  month: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
});

// Compound index for analytics
timeLogSchema.index({ userId: 1, date: 1 });
timeLogSchema.index({ userId: 1, month: 1 });
timeLogSchema.index({ userId: 1, category: 1, date: 1 });

export const TimeLog = mongoose.model('TimeLog', timeLogSchema);
