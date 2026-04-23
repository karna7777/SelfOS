import mongoose from 'mongoose';

const skillSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, index: true },
  category: { type: String, required: true },
  totalHours: { type: Number, default: 0 },
  weeklyGoal: { type: Number, default: 10 },
  locked: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

// Ensure unique skill names per user
skillSchema.index({ userId: 1, name: 1 }, { unique: true });

export const Skill = mongoose.model('Skill', skillSchema);
