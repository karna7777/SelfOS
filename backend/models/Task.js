import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  type: { type: String, default: 'daily' },
  deadline: String,
  estimatedMinutes: { type: Number, default: 30 },
  completed: { type: Boolean, default: false },
  locked: { type: Boolean, default: false },
  expired: { type: Boolean, default: false },
  expiresAt: { type: Date, index: true },
  completedAt: { type: Date },
  createdAt: { type: Date, default: Date.now, index: true }
});

// Compound index for dashboard queries
taskSchema.index({ userId: 1, createdAt: 1 });
taskSchema.index({ userId: 1, completed: 1, expired: 1 });

export const Task = mongoose.model('Task', taskSchema);
