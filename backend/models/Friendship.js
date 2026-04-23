import mongoose from 'mongoose';

const friendshipSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  friendId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  acceptedAt: { type: Date, default: Date.now }
});

friendshipSchema.index({ userId: 1, friendId: 1 }, { unique: true });

export const Friendship = mongoose.model('Friendship', friendshipSchema);
