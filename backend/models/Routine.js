import mongoose from 'mongoose';

const routineSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  time: String,
  completed: { type: Boolean, default: false },
  date: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
});

export const Routine = mongoose.model('Routine', routineSchema);
