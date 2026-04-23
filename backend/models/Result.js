import mongoose from 'mongoose';

const resultSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  label: { type: String, required: true, trim: true }, // subject/quiz label
  marks: { type: Number, required: true },
  totalMarks: { type: Number, default: 0 },
  date: { type: String, required: true }, // YYYY-MM-DD
}, {
  timestamps: true
});

// Index for efficient per-user queries
resultSchema.index({ userId: 1, date: -1 });
resultSchema.index({ userId: 1, label: 1 });

export const Result = mongoose.model('Result', resultSchema);
