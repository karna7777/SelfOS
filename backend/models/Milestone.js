import mongoose from 'mongoose';

const milestoneSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  badge: { type: String, required: true, index: true },
  icon: String,
  image: String,
  description: String,
  requirement: String,
  unlockedAt: { type: Date, default: Date.now },
  category: { type: String, enum: ['hours', 'streak', 'tasks', 'habits', 'skills', 'special'] }
});

milestoneSchema.index({ userId: 1, badge: 1 }, { unique: true });

export const Milestone = mongoose.model('Milestone', milestoneSchema);
