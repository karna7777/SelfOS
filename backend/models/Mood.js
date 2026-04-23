import mongoose from 'mongoose';

const moodSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  mood: { type: String, required: true },
  note: String,
  date: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
});

moodSchema.index({ userId: 1, date: 1 });

export const Mood = mongoose.model('Mood', moodSchema);
