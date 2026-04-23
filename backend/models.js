import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const routineSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  time: String,
  completed: { type: Boolean, default: false },
  date: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
});

const habitSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  time: String,
  isDaily: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

const habitLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  habitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true },
  date: { type: String, required: true, index: true },
  completed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const taskSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  priority: { type: String, default: 'medium' },
  type: { type: String, default: 'daily' },
  deadline: String,
  estimatedMinutes: { type: Number, default: 30 },
  completed: { type: Boolean, default: false },
  locked: { type: Boolean, default: false },
  expired: { type: Boolean, default: false },
  expiresAt: { type: Date },
  completedAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

const timeLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  category: { type: String, required: true },
  minutes: { type: Number, required: true },
  date: { type: String, required: true, index: true },
  month: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
});

const skillSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true },
  category: { type: String, required: true },
  totalHours: { type: Number, default: 0 },
  weeklyGoal: { type: Number, default: 10 },
  locked: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const moodSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  mood: { type: String, required: true },
  note: String,
  date: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
});

const noteSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  content: String,
  type: { type: String, default: 'reflection' },
  createdAt: { type: Date, default: Date.now }
});

const streakSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true, unique: true },
  currentStreak: { type: Number, default: 0 },
  longestStreak: { type: Number, default: 0 },
  lastActiveDate: String,
  updatedAt: { type: Date, default: Date.now }
});

const distractionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  minutes: { type: Number, required: true },
  source: { type: String, enum: ['Instagram', 'YouTube', 'Reddit', 'Twitter', 'Other'], required: true },
  reason: { type: String, enum: ['Bored', 'Tired', 'Avoiding hard topic', 'Just checking', 'Procrastinating'], required: true },
  date: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
});

const topicSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  skillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true, index: true },
  name: { type: String, required: true },
  completed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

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

const milestoneSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  badge: { type: String, required: true },
  icon: String,
  image: String,
  description: String,
  requirement: String,
  unlockedAt: { type: Date, default: Date.now },
  category: { type: String, enum: ['hours', 'streak', 'tasks', 'habits', 'skills', 'special'] }
});

const friendRequestSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
  createdAt: { type: Date, default: Date.now }
});

const friendshipSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  friendId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  acceptedAt: { type: Date, default: Date.now }
});

export const User = mongoose.model('User', userSchema);
export const Routine = mongoose.model('Routine', routineSchema);
export const Habit = mongoose.model('Habit', habitSchema);
export const HabitLog = mongoose.model('HabitLog', habitLogSchema);
export const Task = mongoose.model('Task', taskSchema);
export const TimeLog = mongoose.model('TimeLog', timeLogSchema);
export const Skill = mongoose.model('Skill', skillSchema);
export const Mood = mongoose.model('Mood', moodSchema);
export const Note = mongoose.model('Note', noteSchema);
export const Streak = mongoose.model('Streak', streakSchema);
export const Distraction = mongoose.model('Distraction', distractionSchema);
export const Milestone = mongoose.model('Milestone', milestoneSchema);
export const FriendRequest = mongoose.model('FriendRequest', friendRequestSchema);
export const Friendship = mongoose.model('Friendship', friendshipSchema);
export const Topic = mongoose.model('Topic', topicSchema);
export const Exam = mongoose.model('Exam', examSchema);

const resultSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  label: { type: String, required: true, trim: true },
  marks: { type: Number, required: true },
  totalMarks: { type: Number, default: 0 },
  date: { type: String, required: true },
}, { timestamps: true });

resultSchema.index({ userId: 1, date: -1 });
resultSchema.index({ userId: 1, label: 1 });

export const Result = mongoose.model('Result', resultSchema);

const userPreferenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    resultsConfig: {
      totalPlannedExams: { type: Number, default: 0 },
      maxMarksPerExam: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

export const UserPreference = mongoose.model('UserPreference', userPreferenceSchema);
