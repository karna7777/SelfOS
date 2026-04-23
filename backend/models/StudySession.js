import mongoose from 'mongoose';

const studySessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // YYYY-MM-DD
    date: { type: String, required: true, index: true },
    hours: { type: Number, required: true, min: 0 },
    // Free-form labels used by the UI (e.g. [Exam Name, Subject Name])
    subjects: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

studySessionSchema.index({ userId: 1, date: 1 });

export const StudySession = mongoose.model('StudySession', studySessionSchema);

