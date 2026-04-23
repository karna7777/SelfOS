import mongoose from 'mongoose';

const habitSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  time: String,
  isDaily: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

export const Habit = mongoose.model('Habit', habitSchema);
