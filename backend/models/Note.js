import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  content: String,
  type: { type: String, default: 'reflection' },
  createdAt: { type: Date, default: Date.now, index: true }
});

export const Note = mongoose.model('Note', noteSchema);
