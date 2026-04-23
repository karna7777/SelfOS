import mongoose from 'mongoose';

const distractionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  minutes: { type: Number, required: true },
  source: { type: String, enum: ['Instagram', 'YouTube', 'Reddit', 'Twitter', 'Other'], required: true },
  reason: { type: String, enum: ['Bored', 'Tired', 'Avoiding hard topic', 'Just checking', 'Procrastinating'], required: true },
  date: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
});

distractionSchema.index({ userId: 1, date: 1 });

export const Distraction = mongoose.model('Distraction', distractionSchema);
