import mongoose from 'mongoose';

const examTopicSchema = new mongoose.Schema(
  {
    topic: { type: String, trim: true },
    name: { type: String, trim: true },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const examSubjectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    syllabus: [examTopicSchema],
    topics: [examTopicSchema],
  },
  { _id: true }
);

const examSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    // Stored as YYYY-MM-DD (frontend uses date input)
    date: { type: String, required: true },
    prepDays: { type: Number, default: 0 },
    locked: { type: Boolean, default: false },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
    subjects: [examSubjectSchema],
  },
  { timestamps: true }
);

// Speed up per-user exam listing
examSchema.index({ userId: 1, createdAt: -1 });

export const Exam = mongoose.model('Exam', examSchema);
