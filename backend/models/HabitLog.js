import mongoose from 'mongoose';

const habitLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  habitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true, index: true },
  date: { type: String, required: true, index: true },
  completed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

// Compound index for faster lookups of a user's logs for a specific day
habitLogSchema.index({ userId: 1, date: 1 });

export const HabitLog = mongoose.model('HabitLog', habitLogSchema);
