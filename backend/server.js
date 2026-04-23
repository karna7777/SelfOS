import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import xss from 'xss-clean';
import hpp from 'hpp';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { auth, generateToken } from './middleware/auth.js';
import { body, validationResult } from 'express-validator';
import { User, Routine, Habit, HabitLog, Task, TimeLog, Skill, Mood, Note, Streak, Distraction, Milestone, FriendRequest, Friendship, Topic, Exam, Result, UserPreference } from './models.js';

dotenv.config();

const app = express();

// Security Middlewares
app.use(helmet()); // Set security HTTP headers
app.use(xss()); // Sanitize user input from malicious HTML
app.use(hpp()); // Prevent HTTP Parameter Pollution

// Tighten CORS for production
const corsOptions = {
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  optionsSuccessStatus: 200,
  credentials: true
};
app.use(cors(corsOptions));

app.use(express.json({ limit: '10kb' })); // Limit body size

// Rate Limiting: 1000 requests per 15 minutes per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// MongoDB connection with improved stability
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/selfos', {
      maxPoolSize: 50,
      minPoolSize: 5,
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 120000,
      family: 4,
      retryWrites: true,
      retryReads: true,
      maxIdleTimeMS: 60000,
      waitQueueTimeoutMS: 30000,
    });
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error('❌ MongoDB connection error:', err.message);
    setTimeout(connectDB, 15000); // Retry after 15 seconds
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('⚠️ MongoDB disconnected. Attempting reconnect...');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB error:', err.message);
});

mongoose.connection.on('reconnected', () => {
  console.log('✅ MongoDB reconnected');
});

connectDB();

// Global Async Wrapper to avoid try-catch boilerplate
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Validation middleware helper
const validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));
    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }
    res.status(400).json({ errors: errors.array() });
  };
};

const normalizeExamTopic = (topic) => {
  if (!topic) return topic;
  const raw = typeof topic.toObject === 'function' ? topic.toObject() : topic;
  const label = raw.topic || raw.name || '';
  return {
    ...raw,
    topic: label,
    name: raw.name || label,
  };
};

const normalizeExamSubject = (subject) => {
  if (!subject) return subject;
  const raw = typeof subject.toObject === 'function' ? subject.toObject() : subject;
  const sourceTopics = Array.isArray(raw.syllabus) && raw.syllabus.length
    ? raw.syllabus
    : Array.isArray(raw.topics)
      ? raw.topics
      : [];

  return {
    ...raw,
    syllabus: sourceTopics.map(normalizeExamTopic),
  };
};

const normalizeExam = (exam) => {
  if (!exam) return exam;
  const raw = typeof exam.toObject === 'function' ? exam.toObject() : exam;
  return {
    ...raw,
    subjects: Array.isArray(raw.subjects) ? raw.subjects.map(normalizeExamSubject) : [],
  };
};

const findExamSubject = (exam, subjectId) =>
  exam.subjects.find((subject) => String(subject._id) === String(subjectId) || String(subject.id) === String(subjectId));

const getSubjectTopics = (subject) => {
  if (Array.isArray(subject.syllabus)) return subject.syllabus;
  if (Array.isArray(subject.topics)) return subject.topics;
  subject.syllabus = [];
  return subject.syllabus;
};

const findExamTopic = (subject, topicId) =>
  getSubjectTopics(subject).find((topic) => String(topic._id) === String(topicId) || String(topic.id) === String(topicId));

const toDateOnly = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const calculateHabitStreakStats = (completedDates) => {
  const normalized = [...new Set(completedDates)]
    .map(toDateOnly)
    .filter(Boolean)
    .sort((a, b) => a.getTime() - b.getTime());

  let currentStreak = 0;
  let longestStreak = 0;
  let running = 0;
  let previous = null;

  normalized.forEach((date) => {
    if (!previous) {
      running = 1;
    } else {
      const diffDays = Math.round((date.getTime() - previous.getTime()) / 86400000);
      running = diffDays === 1 ? running + 1 : 1;
    }

    if (running > longestStreak) longestStreak = running;
    previous = date;
  });

  const today = toDateOnly(new Date());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  for (let i = normalized.length - 1; i >= 0; i -= 1) {
    const date = normalized[i];
    if (date.getTime() !== today.getTime() && date.getTime() !== yesterday.getTime()) {
      break;
    }

    currentStreak += 1;
    let cursor = new Date(date);
    cursor.setDate(cursor.getDate() - 1);

    for (let j = i - 1; j >= 0; j -= 1) {
      if (normalized[j].getTime() === cursor.getTime()) {
        currentStreak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else if (normalized[j].getTime() < cursor.getTime()) {
        break;
      }
    }
    break;
  }

  return {
    currentStreak,
    longestStreak,
    totalCount: normalized.length,
  };
};

// Prevent silent crashes
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ Unhandled Rejection:', reason);
  // Optional: Graceful shutdown in production
});

process.on('uncaughtException', (err) => {
  console.error('💥 Uncaught Exception:', err.message);
  process.exit(1); // Force exit for uncaught exceptions
});

// Request timeout middleware (30s)
app.use((req, res, next) => {
  req.setTimeout(30000, () => {
    if (!res.headersSent) {
      res.status(408).json({ error: 'Request timeout' });
    }
  });
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const states = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  res.json({
    status: dbState === 1 ? 'ok' : 'degraded',
    database: states[dbState] || 'unknown',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Auto-expire tasks after 29 hours (24h + 5h)
// Only run when MongoDB is connected
const checkExpiredTasks = async () => {
  // Skip if not connected
  if (mongoose.connection.readyState !== 1) {
    return;
  }
  
  const twentyNineHoursAgo = new Date(Date.now() - 29 * 60 * 60 * 1000);
  try {
    await Task.updateMany(
      { completed: false, expired: false, createdAt: { $lt: twentyNineHoursAgo } },
      { expired: true }
    );
  } catch (err) {
    // Silently handle errors - don't log every failure
    if (mongoose.connection.readyState === 1) {
      console.error('❌ Expired task update failed:', err.message);
    }
  }
};

// Check every 5 minutes instead of every minute to reduce load
setInterval(checkExpiredTasks, 5 * 60 * 1000);

// API Routes
app.post('/api/auth/signup', validate([
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('name').trim().notEmpty()
]), asyncHandler(async (req, res) => {
  const { email, password, name } = req.body;
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return res.status(400).json({ error: 'Email already in use' });
  }
  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({ email, password: hashedPassword, name });
  const token = generateToken(user._id);
  res.status(201).json({ token, user: { id: user._id, email: user.email, name: user.name } });
}));

app.post('/api/auth/login', validate([
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
]), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = generateToken(user._id);
  res.json({ token, user: { id: user._id, email: user.email, name: user.name } });
}));

// Central Error Handling Middleware
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  console.error(`[ERROR] ${req.method} ${req.url}:`, err.stack);
  res.status(statusCode).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
});

const getDateStats = async (userId, dateStr) => {
  await checkExpiredTasks();

  const habitLogs = await HabitLog.find({ userId, date: dateStr });
  const tasks = await Task.find({ userId, createdAt: { $gte: new Date(dateStr), $lt: new Date(new Date(dateStr).getTime() + 86400000) } });
  const timeLogs = await TimeLog.find({ userId, date: dateStr });

  const completedHabits = habitLogs.filter(h => h.completed).length;
  const completedTasks = tasks.filter(t => t.completed && !t.expired).length;
  const expiredTasks = tasks.filter(t => t.expired).length;
  const totalHabits = habitLogs.length;
  const totalTasks = tasks.filter(t => !t.expired).length;
  const skillHours = timeLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;

  const habitCompletion = totalHabits > 0 ? (completedHabits / totalHabits) * 100 : 0;
  const taskCompletion = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  const disciplinePenalty = expiredTasks * 5;

  const growthScore = Math.max(0, Math.round(
    (skillHours * 0.5) + (habitCompletion * 0.3) + (taskCompletion * 0.2) - disciplinePenalty
  ));

  return { completedHabits, completedTasks, totalHabits, totalTasks, skillHours, habitCompletion, taskCompletion, growthScore, expiredTasks };
};

app.get('/api/dashboard/stats', auth, asyncHandler(async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  const todayStats = await getDateStats(req.userId, today);
  const yesterdayStats = await getDateStats(req.userId, yesterday);

  const improvement = todayStats.growthScore - yesterdayStats.growthScore;
  const improvementPercent = yesterdayStats.growthScore > 0 ? Math.round((improvement / yesterdayStats.growthScore) * 100) : 0;

  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(Date.now() - i * 86400000);
    const dateStr = date.toISOString().split('T')[0];
    const stats = await getDateStats(req.userId, dateStr);
    last7Days.push({ date: dateStr, score: stats.growthScore });
  }

  res.json({
    today: todayStats,
    yesterday: yesterdayStats,
    improvement,
    improvementPercent,
    trend: last7Days
  });
}));

app.get('/api/analytics/monthly', auth, asyncHandler(async (req, res) => {
  // Optimized: Fetch all data in bulk instead of 30 separate queries
  const startDate = new Date(Date.now() - 29 * 86400000);
  const endDate = new Date();
  
  // Fetch all data in parallel
  const [habitLogs, tasks, timeLogs] = await Promise.all([
    HabitLog.find({ 
      userId: req.userId, 
      date: { $gte: startDate.toISOString().split('T')[0], $lte: endDate.toISOString().split('T')[0] }
    }),
    Task.find({ 
      userId: req.userId,
      createdAt: { $gte: startDate, $lte: new Date(endDate.getTime() + 86400000) }
    }),
    TimeLog.find({ 
      userId: req.userId,
      date: { $gte: startDate.toISOString().split('T')[0], $lte: endDate.toISOString().split('T')[0] }
    })
  ]);
  
  const stats = [];
  for (let i = 29; i >= 0; i--) {
    const date = new Date(Date.now() - i * 86400000);
    const dateStr = date.toISOString().split('T')[0];
    
    // Calculate from cached data
    const dayHabitLogs = habitLogs.filter(h => h.date === dateStr);
    const dayTasks = tasks.filter(t => {
      const taskDate = new Date(t.createdAt).toISOString().split('T')[0];
      return taskDate === dateStr;
    });
    const dayTimeLogs = timeLogs.filter(tl => tl.date === dateStr);
    
    const completedHabits = dayHabitLogs.filter(h => h.completed).length;
    const completedTasks = dayTasks.filter(t => t.completed && !t.expired).length;
    const expiredTasks = dayTasks.filter(t => t.expired).length;
    const totalHabits = dayHabitLogs.length;
    const totalTasks = dayTasks.filter(t => !t.expired).length;
    const skillHours = dayTimeLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;
    
    const habitCompletion = totalHabits > 0 ? (completedHabits / totalHabits) * 100 : 0;
    const taskCompletion = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    const disciplinePenalty = expiredTasks * 5;
    
    const growthScore = Math.max(0, Math.round(
      (skillHours * 0.5) + (habitCompletion * 0.3) + (taskCompletion * 0.2) - disciplinePenalty
    ));
    
    stats.push({ date: dateStr, score: growthScore });
  }
  res.json(stats);
}));

app.get('/api/analytics/yearly', auth, asyncHandler(async (req, res) => {
  // Optimized: Fetch all data for the year in bulk
  const yearAgo = new Date();
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  
  // Fetch all data in parallel
  const [habitLogs, tasks, timeLogs] = await Promise.all([
    HabitLog.find({ 
      userId: req.userId, 
      date: { $gte: yearAgo.toISOString().split('T')[0] }
    }),
    Task.find({ 
      userId: req.userId,
      createdAt: { $gte: yearAgo }
    }),
    TimeLog.find({ 
      userId: req.userId,
      date: { $gte: yearAgo.toISOString().split('T')[0] }
    })
  ]);
  
  const stats = [];
  for (let i = 11; i >= 0; i--) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
    const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    const monthStartStr = monthStart.toISOString().split('T')[0];
    const monthEndStr = monthEnd.toISOString().split('T')[0];
    
    // Filter data for this month
    const monthHabitLogs = habitLogs.filter(h => h.date >= monthStartStr && h.date <= monthEndStr);
    const monthTasks = tasks.filter(t => {
      const taskDate = new Date(t.createdAt);
      return taskDate >= monthStart && taskDate <= monthEnd;
    });
    const monthTimeLogs = timeLogs.filter(tl => tl.date >= monthStartStr && tl.date <= monthEndStr);
    
    let totalScore = 0;
    let days = 0;
    
    // Calculate for each day in the month
    for (let d = new Date(monthStart); d <= monthEnd; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      
      const dayHabitLogs = monthHabitLogs.filter(h => h.date === dateStr);
      const dayTasks = monthTasks.filter(t => {
        const taskDate = new Date(t.createdAt).toISOString().split('T')[0];
        return taskDate === dateStr;
      });
      const dayTimeLogs = monthTimeLogs.filter(tl => tl.date === dateStr);
      
      const completedHabits = dayHabitLogs.filter(h => h.completed).length;
      const completedTasks = dayTasks.filter(t => t.completed && !t.expired).length;
      const expiredTasks = dayTasks.filter(t => t.expired).length;
      const totalHabits = dayHabitLogs.length;
      const totalTasks = dayTasks.filter(t => !t.expired).length;
      const skillHours = dayTimeLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;
      
      const habitCompletion = totalHabits > 0 ? (completedHabits / totalHabits) * 100 : 0;
      const taskCompletion = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
      const disciplinePenalty = expiredTasks * 5;
      
      const growthScore = Math.max(0, Math.round(
        (skillHours * 0.5) + (habitCompletion * 0.3) + (taskCompletion * 0.2) - disciplinePenalty
      ));
      
      totalScore += growthScore;
      days++;
    }
    
    stats.push({
      month: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      avgScore: Math.round(totalScore / days)
    });
  }
  res.json(stats);
}));

// HABITS (Daily Compulsory)
app.get('/api/habits', auth, asyncHandler(async (req, res) => {
  const habits = await Habit.find({ userId: req.userId });
  const today = new Date().toISOString().split('T')[0];

  const habitsWithLogs = await Promise.all(habits.map(async (habit) => {
    let log = await HabitLog.findOne({ userId: req.userId, habitId: habit._id, date: today });
    if (!log) {
      log = await HabitLog.create({ userId: req.userId, habitId: habit._id, date: today });
    }
    return { ...habit.toObject(), logId: log._id, completed: log.completed, log: { completed: log.completed, date: log.date } };
  }));

  res.json(habitsWithLogs);
}));

app.get('/api/habits/stats', auth, asyncHandler(async (req, res) => {
  const habits = await Habit.find({ userId: req.userId }).sort({ createdAt: 1 });
  const habitIds = habits.map((habit) => habit._id);
  const logs = await HabitLog.find({
    userId: req.userId,
    habitId: { $in: habitIds },
  }).sort({ date: 1 });

  const logsByHabit = new Map();
  logs.forEach((log) => {
    const key = String(log.habitId);
    if (!logsByHabit.has(key)) logsByHabit.set(key, []);
    logsByHabit.get(key).push(log);
  });

  const recentDays = [];
  for (let i = 17; i >= 0; i -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    recentDays.push(date.toISOString().split('T')[0]);
  }

  const payload = habits.map((habit) => {
    const habitLogs = logsByHabit.get(String(habit._id)) || [];
    const completedDates = habitLogs.filter((log) => log.completed).map((log) => log.date);
    const streakStats = calculateHabitStreakStats(completedDates);
    const recentMap = {};

    recentDays.forEach((date) => {
      recentMap[date] = false;
    });

    habitLogs.forEach((log) => {
      if (recentMap[log.date] !== undefined) {
        recentMap[log.date] = !!log.completed;
      }
    });

    return {
      ...habit.toObject(),
      ...streakStats,
      recentMap,
    };
  });

  res.json({ days: recentDays, habits: payload });
}));

// HABIT HISTORY - Get historical habit logs
app.get('/api/habits/history', auth, asyncHandler(async (req, res) => {
  const { days = 30 } = req.query;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  const logs = await HabitLog.find({
    userId: req.userId,
    date: { $gte: since }
  }).sort({ date: 1 });
  
  // Group by date
  const byDate = {};
  logs.forEach(log => {
    if (!byDate[log.date]) {
      byDate[log.date] = { completed: 0, total: 0 };
    }
    byDate[log.date].total += 1;
    if (log.completed) {
      byDate[log.date].completed += 1;
    }
  });
  
  res.json(byDate);
}));

app.post('/api/habits', auth, validate([
  body('title').trim().notEmpty(),
  body('time').trim().notEmpty()
]), asyncHandler(async (req, res) => {
  const { title, time } = req.body;
  const habit = await Habit.create({ userId: req.userId, title, time });
  res.json(habit);
}));

app.patch('/api/habits/:id/log', auth, validate([
  body('completed').isBoolean()
]), asyncHandler(async (req, res) => {
  const { completed } = req.body;
  const log = await HabitLog.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { completed },
    { new: true }
  );
  if (!log) return res.status(404).json({ error: 'Habit log not found' });
  res.json({ success: true, log });
}));

app.delete('/api/habits/:id', auth, asyncHandler(async (req, res) => {
  const habit = await Habit.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!habit) return res.status(404).json({ error: 'Habit not found' });
  await HabitLog.deleteMany({ habitId: req.params.id });
  res.json({ success: true });
}));

// ROUTINES
app.get('/api/routines', auth, asyncHandler(async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const routines = await Routine.find({ userId: req.userId, date: today });
  res.json(routines);
}));

app.post('/api/routines', auth, validate([
  body('title').trim().notEmpty(),
  body('time').trim().notEmpty(),
  body('date').isISO8601()
]), asyncHandler(async (req, res) => {
  const { title, time, date } = req.body;
  const routine = await Routine.create({ userId: req.userId, title, time, date });
  res.json(routine);
}));

app.patch('/api/routines/:id', auth, validate([
  body('completed').isBoolean()
]), asyncHandler(async (req, res) => {
  const { completed } = req.body;
  const routine = await Routine.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { completed },
    { new: true }
  );
  if (!routine) return res.status(404).json({ error: 'Routine not found' });
  res.json({ success: true, routine });
}));

app.delete('/api/routines/:id', auth, asyncHandler(async (req, res) => {
  const routine = await Routine.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!routine) return res.status(404).json({ error: 'Routine not found' });
  res.json({ success: true });
}));

// EXAMS (Exam Preparation)
app.get('/api/exams', auth, asyncHandler(async (req, res) => {
  const exams = await Exam.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.json(exams.map(normalizeExam));
}));

app.post('/api/exams', auth, validate([
  body('name').trim().notEmpty(),
  body('date').isISO8601(),
  body('subjects').optional().isArray()
]), asyncHandler(async (req, res) => {
  const { name, date, prepDays, subjects } = req.body;
  const exam = await Exam.create({
    userId: req.userId,
    name,
    date,
    prepDays: prepDays || 0,
    subjects: subjects || []
  });
  res.json(normalizeExam(exam));
}));

app.get('/api/exams/:id', auth, asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.userId });
  if (!exam) return res.status(404).json({ error: 'Exam not found' });
  res.json(normalizeExam(exam));
}));

app.patch('/api/exams/:id', auth, validate([
  body('name').optional().trim().notEmpty(),
  body('date').optional().isISO8601(),
  body('prepDays').optional().isInt({ min: 0 }),
  body('locked').optional().isBoolean(),
  body('completed').optional().isBoolean()
]), asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.userId });
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const { name, date, prepDays, locked, completed } = req.body;
  if (name) exam.name = name;
  if (date) exam.date = date;
  if (prepDays !== undefined) exam.prepDays = prepDays;
  if (locked !== undefined) exam.locked = locked;
  if (completed !== undefined) {
    exam.completed = completed;
    if (completed) exam.completedAt = new Date();
  }

  await exam.save();
  res.json(normalizeExam(exam));
}));

app.delete('/api/exams/:id', auth, asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.userId });
  if (!exam) return res.status(404).json({ error: 'Exam not found' });
  if (exam.locked) return res.status(403).json({ error: 'Cannot delete locked exam' });

  await Exam.findByIdAndDelete(req.params.id);
  res.json({ success: true });
}));

// EXAM SUBJECTS & TOPICS
app.post('/api/exams/:id/subjects', auth, validate([
  body('name').trim().notEmpty()
]), asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.userId });
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const subject = {
    name: req.body.name.trim(),
    syllabus: []
  };

  exam.subjects.push(subject);
  await exam.save();
  res.json(normalizeExamSubject(exam.subjects[exam.subjects.length - 1]));
}));

app.post('/api/exams/:id/subjects/:subjectId/topics', auth, validate([
  body('name').trim().notEmpty()
]), asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.userId });
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const subject = findExamSubject(exam, req.params.subjectId);
  if (!subject) return res.status(404).json({ error: 'Subject not found' });

  const topic = {
    topic: req.body.name.trim(),
    name: req.body.name.trim(),
    completed: false
  };

  getSubjectTopics(subject).push(topic);
  await exam.save();
  res.json(normalizeExamTopic(getSubjectTopics(subject)[getSubjectTopics(subject).length - 1]));
}));

app.patch('/api/exams/:id/subjects/:subjectId/topics/:topicId', auth, validate([
  body('completed').optional().isBoolean(),
  body('topic').optional().trim().notEmpty(),
  body('name').optional().trim().notEmpty()
]), asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, userId: req.userId });
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const subject = findExamSubject(exam, req.params.subjectId);
  if (!subject) return res.status(404).json({ error: 'Subject not found' });

  const topic = findExamTopic(subject, req.params.topicId);
  if (!topic) return res.status(404).json({ error: 'Topic not found' });

  if (req.body.completed !== undefined) topic.completed = req.body.completed;
  if (req.body.topic || req.body.name) {
    const nextLabel = (req.body.topic || req.body.name).trim();
    topic.topic = nextLabel;
    topic.name = nextLabel;
  }

  await exam.save();
  res.json(normalizeExamTopic(topic));
}));

// RESULTS (Quiz Scores)
app.get('/api/results', auth, asyncHandler(async (req, res) => {
  const results = await Result.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.json(results);
}));

app.post('/api/results', auth, validate([
  body('label').trim().notEmpty(),
  body('marks').isInt({ min: 0 }),
  body('totalMarks').optional().isInt({ min: 0 }),
  body('date').optional().trim()
]), asyncHandler(async (req, res) => {
  const { label, marks, totalMarks = 0, date = new Date().toISOString().split('T')[0] } = req.body;
  const result = await Result.create({ userId: req.userId, label, marks, totalMarks, date });
  res.json(result);
}));

app.get('/api/preferences', auth, asyncHandler(async (req, res) => {
  const preferences = await UserPreference.findOne({ userId: req.userId });
  res.json(preferences || {
    userId: req.userId,
    resultsConfig: {
      totalPlannedExams: 0,
      maxMarksPerExam: 0,
    },
  });
}));

app.patch('/api/preferences', auth, asyncHandler(async (req, res) => {
  const nextResultsConfig = req.body?.resultsConfig || {};
  const preferences = await UserPreference.findOneAndUpdate(
    { userId: req.userId },
    {
      $set: {
        'resultsConfig.totalPlannedExams': Number(nextResultsConfig.totalPlannedExams) || 0,
        'resultsConfig.maxMarksPerExam': Number(nextResultsConfig.maxMarksPerExam) || 0,
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  res.json(preferences);
}));

app.delete('/api/results/:id', auth, asyncHandler(async (req, res) => {
  const result = await Result.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!result) return res.status(404).json({ error: 'Result not found' });
  res.json({ message: 'Result deleted' });
}));

// TASKS (Military Discipline)
app.get('/api/tasks', auth, asyncHandler(async (req, res) => {
  await checkExpiredTasks();
  const tasks = await Task.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.json(tasks);
}));

app.post('/api/tasks', auth, validate([
  body('title').trim().notEmpty(),
  body('priority').isIn(['low', 'medium', 'high']),
  body('estimatedMinutes').optional().isInt({ min: 1 })
]), asyncHandler(async (req, res) => {
  const { title, priority, estimatedMinutes } = req.body;
  const expiresAt = new Date(Date.now() + 29 * 60 * 60 * 1000); // 29 hours
  const task = await Task.create({ userId: req.userId, title, priority, expiresAt, estimatedMinutes: estimatedMinutes || 30 });
  res.json(task);
}));

app.patch('/api/tasks/:id', auth, validate([
  body('completed').optional().isBoolean(),
  body('title').optional().trim().notEmpty(),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('locked').optional().isBoolean()
]), asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, userId: req.userId });
  if (!task) return res.status(404).json({ error: 'Task not found' });
  
  // Locked tasks cannot be modified in any way
  if (task.locked && (req.body.title || req.body.priority || req.body.completed !== undefined)) {
    return res.status(403).json({ error: 'Task is locked and cannot be modified' });
  }
  
  if (task.completed && req.body.completed === false) return res.status(403).json({ error: 'Cannot uncomplete finished task' });

  const { completed, title, priority, locked } = req.body;

  if (completed !== undefined) {
    task.completed = completed;
    if (completed) task.completedAt = new Date();
  }
  if (title) task.title = title;
  if (priority) task.priority = priority;
  if (locked !== undefined) task.locked = locked;

  await task.save();
  res.json(task);
}));

app.delete('/api/tasks/:id', auth, asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, userId: req.userId });
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (task.completed) return res.status(403).json({ error: 'Cannot delete completed task' });
  if (task.locked) return res.status(403).json({ error: 'Cannot delete locked task' });

  await Task.findByIdAndDelete(req.params.id);
  res.json({ success: true });
}));

app.get('/api/skills/:id', auth, asyncHandler(async (req, res) => {
  const skill = await Skill.findOne({ _id: req.params.id, userId: req.userId });
  if (!skill) return res.status(404).json({ error: 'Skill not found' });

  const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
  const logs = await TimeLog.find({ userId: req.userId, category: skill.name, date: { $gte: weekStart } });
  const weekHours = logs.reduce((sum, log) => sum + log.minutes, 0) / 60;

  const monthlyData = [];
  for (let i = 5; i >= 0; i--) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    const monthStr = date.toISOString().slice(0, 7);
    const monthLogs = await TimeLog.find({ userId: req.userId, category: skill.name, month: monthStr });
    const monthHours = monthLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;
    monthlyData.push({ month: date.toLocaleDateString('en-US', { month: 'short' }), hours: monthHours });
  }

  const topics = await Topic.find({ userId: req.userId, skillId: skill._id });

  res.json({ ...skill.toObject(), weekHours, monthlyData, topics });
}));

app.post('/api/skills/:id/topics', auth, validate([
  body('name').trim().notEmpty()
]), asyncHandler(async (req, res) => {
  const skill = await Skill.findOne({ _id: req.params.id, userId: req.userId });
  if (!skill) return res.status(404).json({ error: 'Skill not found' });
  const topic = await Topic.create({ userId: req.userId, skillId: skill._id, name: req.body.name });
  res.json(topic);
}));

app.patch('/api/topics/:id', auth, validate([
  body('completed').isBoolean()
]), asyncHandler(async (req, res) => {
  const topic = await Topic.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { completed: req.body.completed },
    { new: true }
  );
  if (!topic) return res.status(404).json({ error: 'Topic not found' });
  res.json(topic);
}));

app.delete('/api/topics/:id', auth, asyncHandler(async (req, res) => {
  const topic = await Topic.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!topic) return res.status(404).json({ error: 'Topic not found' });
  res.json({ success: true });
}));

app.get('/api/skills/:id/history', auth, asyncHandler(async (req, res) => {
  const skill = await Skill.findOne({ _id: req.params.id, userId: req.userId });
  if (!skill) return res.status(404).json({ error: 'Skill not found' });

  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
  const logs = await TimeLog.find({
    userId: req.userId,
    category: skill.name,
    date: { $gte: thirtyDaysAgo }
  }).sort({ date: 1 });

  res.json(logs);
}));

app.get('/api/skills', auth, asyncHandler(async (req, res) => {
  const skills = await Skill.find({ userId: req.userId });
  const today = new Date();
  const dayOfWeek = today.getDay();
  const isMonday = dayOfWeek === 1;

  const skillsWithStats = await Promise.all(skills.map(async (skill) => {
    const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    const logs = await TimeLog.find({ userId: req.userId, category: skill.name, date: { $gte: weekStart } });
    const weekHours = logs.reduce((sum, log) => sum + log.minutes, 0) / 60;

    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const monthStr = date.toISOString().slice(0, 7);
      const monthLogs = await TimeLog.find({ userId: req.userId, category: skill.name, month: monthStr });
      const monthHours = monthLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;
      monthlyData.push({
        month: date.toLocaleDateString('en-US', { month: 'short' }),
        hours: monthHours
      });
    }

    if (isMonday && weekHours < skill.weeklyGoal && !skill.locked) {
      await Skill.findByIdAndUpdate(skill._id, { $inc: { weeklyGoal: 1 } });
      skill.weeklyGoal += 1;
    }

    return { ...skill.toObject(), weekHours, monthlyData };
  }));
  res.json(skillsWithStats);
}));

app.post('/api/skills', auth, validate([
  body('name').trim().notEmpty(),
  body('category').trim().notEmpty(),
  body('weeklyGoal').isInt({ min: 1 })
]), asyncHandler(async (req, res) => {
  const { name, category, weeklyGoal } = req.body;
  const skill = await Skill.create({ userId: req.userId, name, category, weeklyGoal });
  res.json(skill);
}));

app.patch('/api/skills/:id', auth, validate([
  body('name').optional().trim().notEmpty(),
  body('weeklyGoal').optional().isInt({ min: 1 }),
  body('locked').optional().isBoolean()
]), asyncHandler(async (req, res) => {
  const skill = await Skill.findOne({ _id: req.params.id, userId: req.userId });
  if (!skill) return res.status(404).json({ error: 'Skill not found' });
  if (skill.locked && req.body.name) return res.status(403).json({ error: 'Cannot modify locked skill' });

  const { name, weeklyGoal, locked } = req.body;
  if (name) skill.name = name;
  if (weeklyGoal) skill.weeklyGoal = weeklyGoal;
  if (locked !== undefined) skill.locked = locked;

  await skill.save();
  res.json(skill);
}));

app.delete('/api/skills/:id', auth, asyncHandler(async (req, res) => {
  const skill = await Skill.findOne({ _id: req.params.id, userId: req.userId });
  if (!skill) return res.status(404).json({ error: 'Skill not found' });
  if (skill.locked) return res.status(403).json({ error: 'Cannot delete locked skill' });

  await Skill.findByIdAndDelete(req.params.id);
  await TimeLog.deleteMany({ userId: req.userId, category: skill.name });
  res.json({ success: true });
}));

app.get('/api/time-logs', auth, async (req, res) => {
  try {
    const { date } = req.query;
    const filter = { userId: req.userId };
    if (date) {
      filter.date = date;
    }
    const logs = await TimeLog.find(filter);
    res.json(logs);
  } catch (error) {
    console.error('Get time logs error:', error);
    res.status(500).json({ error: 'Failed to load time logs' });
  }
});

app.post('/api/time-logs', auth, async (req, res) => {
  try {
    const { category, minutes, date } = req.body;
    const month = date.slice(0, 7);
    const log = await TimeLog.create({ userId: req.userId, category, minutes, date, month });
    await Skill.findOneAndUpdate({ userId: req.userId, name: category }, { $inc: { totalHours: minutes / 60 } });
    res.json(log);
  } catch (error) {
    console.error('Create time log error:', error);
    res.status(500).json({ error: 'Failed to create time log' });
  }
});

app.delete('/api/time-logs/:id', auth, async (req, res) => {
  try {
    const log = await TimeLog.findOne({ _id: req.params.id, userId: req.userId });
    if (!log) return res.status(404).json({ error: 'Log not found' });

    await Skill.findOneAndUpdate({ userId: req.userId, name: log.category }, { $inc: { totalHours: -(log.minutes / 60) } });
    await TimeLog.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    console.error('Delete time log error:', error);
    res.status(500).json({ error: 'Failed to delete time log' });
  }
});

// Time Estimation Analytics (Today, This Week, All-Time)
app.get('/api/analytics/time-estimation', auth, asyncHandler(async (req, res) => {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  
  // Calculate start of week (Monday)
  const dayOfWeek = now.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() + mondayOffset);
  weekStart.setHours(0, 0, 0, 0);
  const weekStartStr = weekStart.toISOString().split('T')[0];
  
  // Fetch all tasks and time logs
  const [allTasks, allTimeLogs] = await Promise.all([
    Task.find({ userId: req.userId }).lean(),
    TimeLog.find({ userId: req.userId }).lean()
  ]);
  
  // Helper function to calculate metrics for a date range
  const calculateMetrics = (startDate, endDate, startDateStr, endDateStr) => {
    const tasksInRange = allTasks.filter(task => {
      const taskDate = new Date(task.createdAt);
      return taskDate >= startDate && taskDate <= endDate;
    });
    
    const timeLogsInRange = allTimeLogs.filter(log => {
      return log.date >= startDateStr && log.date <= endDateStr;
    });
    
    const estimatedMinutes = tasksInRange.reduce((sum, task) => sum + (task.estimatedMinutes || 0), 0);
    const actualMinutes = timeLogsInRange.reduce((sum, log) => sum + (log.minutes || 0), 0);
    
    const estimatedHours = estimatedMinutes / 60;
    const actualHours = actualMinutes / 60;
    const accuracyRate = estimatedHours > 0 ? Math.min(Math.round((actualHours / estimatedHours) * 100), 999) : 0;
    const status = actualHours >= estimatedHours && estimatedHours > 0 ? 'over-delivered' : 
                   estimatedHours === 0 && actualHours === 0 ? 'no-data' : 'under-target';
    
    return {
      estimatedHours: Math.round(estimatedHours * 10) / 10,
      actualHours: Math.round(actualHours * 10) / 10,
      accuracyRate,
      status,
      taskCount: tasksInRange.length,
      logCount: timeLogsInRange.length
    };
  };
  
  // Today's metrics
  const today = calculateMetrics(
    new Date(todayStr),
    new Date(new Date(todayStr).getTime() + 86400000),
    todayStr,
    todayStr
  );
  
  // This week's metrics
  const thisWeek = calculateMetrics(
    weekStart,
    new Date(weekStart.getTime() + 7 * 86400000),
    weekStartStr,
    now.toISOString().split('T')[0]
  );
  
  // All-time metrics
  const allTime = calculateMetrics(
    new Date(0),
    now,
    '2000-01-01',
    todayStr
  );
  
  res.json({
    today,
    thisWeek,
    allTime
  });
}));

app.post('/api/mood', auth, async (req, res) => {
  try {
    const { mood, note, date } = req.body;
    const entry = await Mood.create({ userId: req.userId, mood, note, date });
    res.json(entry);
  } catch (error) {
    console.error('Create mood error:', error);
    res.status(500).json({ error: 'Failed to save mood' });
  }
});

app.get('/api/notes', auth, async (req, res) => {
  try {
    const notes = await Note.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(10);
    res.json(notes);
  } catch (error) {
    console.error('Get notes error:', error);
    res.status(500).json({ error: 'Failed to load notes' });
  }
});

app.post('/api/notes', auth, async (req, res) => {
  try {
    const { content, type } = req.body;
    const note = await Note.create({ userId: req.userId, content, type });
    res.json(note);
  } catch (error) {
    console.error('Create note error:', error);
    res.status(500).json({ error: 'Failed to create note' });
  }
});

// Streak endpoints
app.get('/api/streak', auth, async (req, res) => {
  try {
    let streak = await Streak.findOne({ userId: req.userId });
    if (!streak) {
      streak = await Streak.create({ userId: req.userId });
    }
    res.json(streak);
  } catch (error) {
    console.error('Get streak error:', error);
    res.status(500).json({ error: 'Failed to load streak' });
  }
});

app.post('/api/streak/update', auth, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    let streak = await Streak.findOne({ userId: req.userId });

    if (!streak) {
      streak = await Streak.create({ userId: req.userId, currentStreak: 1, longestStreak: 1, lastActiveDate: today });
    } else {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

      if (streak.lastActiveDate === today) {
        return res.json(streak);
      } else if (streak.lastActiveDate === yesterday) {
        streak.currentStreak += 1;
        streak.longestStreak = Math.max(streak.longestStreak, streak.currentStreak);
        streak.lastActiveDate = today;
      } else {
        streak.currentStreak = 1;
        streak.lastActiveDate = today;
      }
      await streak.save();
    }
    res.json(streak);
  } catch (error) {
    console.error('Update streak error:', error);
    res.status(500).json({ error: 'Failed to update streak' });
  }
});

// Distraction endpoints
app.get('/api/distractions', auth, async (req, res) => {
  try {
    const startDate = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    const distractions = await Distraction.find({
      userId: req.userId,
      date: { $gte: startDate }
    }).sort({ createdAt: -1 });
    res.json(distractions);
  } catch (error) {
    console.error('Get distractions error:', error);
    res.status(500).json({ error: 'Failed to load distractions' });
  }
});

app.post('/api/distractions', auth, async (req, res) => {
  try {
    const { minutes, source, reason } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const distraction = await Distraction.create({
      userId: req.userId,
      minutes,
      source,
      reason,
      date: today
    });
    res.json(distraction);
  } catch (error) {
    console.error('Create distraction error:', error);
    res.status(500).json({ error: 'Failed to log distraction' });
  }
});

// ── All 30 milestone definitions ──
const ALL_MILESTONES = [
  // Study Hours (8)
  { badge: 'First Hour', icon: '⏱️', image: 'first_hour.png', description: 'Logged your very first hour of study', requirement: 'Log 1 total hour', category: 'hours', check: (d) => d.totalHours >= 1 },
  { badge: 'Bronze Learner', icon: '🥉', image: 'bronze_learner.png', description: 'Completed 10 hours of learning', requirement: 'Log 10 total hours', category: 'hours', check: (d) => d.totalHours >= 10 },
  { badge: 'Silver Scholar', icon: '🥈', image: 'silver_scholar.png', description: 'Reached 50 hours of study', requirement: 'Log 50 total hours', category: 'hours', check: (d) => d.totalHours >= 50 },
  { badge: 'Gold Academic', icon: '🥇', image: 'gold_academic.png', description: 'Crushed 100 hours of focused learning', requirement: 'Log 100 total hours', category: 'hours', check: (d) => d.totalHours >= 100 },
  { badge: 'Platinum Grinder', icon: '💠', image: 'platinum_grinder.png', description: '200 hours of relentless effort', requirement: 'Log 200 total hours', category: 'hours', check: (d) => d.totalHours >= 200 },
  { badge: 'Diamond Mind', icon: '💎', image: 'diamond_mind.png', description: 'Half a thousand hours invested in yourself', requirement: 'Log 500 total hours', category: 'hours', check: (d) => d.totalHours >= 500 },
  { badge: 'Master Scholar', icon: '📜', description: '750 hours — you are in the top tier', requirement: 'Log 750 total hours', category: 'hours', check: (d) => d.totalHours >= 750 },
  { badge: 'Legendary Sage', icon: '🌟', description: '1,000 hours — transcendent dedication', requirement: 'Log 1000 total hours', category: 'hours', check: (d) => d.totalHours >= 1000 },

  // Streak (7)
  { badge: '3‑Day Spark', icon: '🔥', description: 'Kept the fire burning for 3 days straight', requirement: '3-day streak', category: 'streak', check: (d) => d.longestStreak >= 3 },
  { badge: 'Week Warrior', icon: '⚔️', description: '7 consecutive days of grinding', requirement: '7-day streak', category: 'streak', check: (d) => d.longestStreak >= 7 },
  { badge: 'Fortnight Fighter', icon: '🛡️', description: '14 days without breaking the chain', requirement: '14-day streak', category: 'streak', check: (d) => d.longestStreak >= 14 },
  { badge: 'Monthly Machine', icon: '⚙️', description: '30 days of daily consistency', requirement: '30-day streak', category: 'streak', check: (d) => d.longestStreak >= 30 },
  { badge: 'Quarter Crusher', icon: '🏋️', description: '90 straight days — a full quarter of commitment', requirement: '90-day streak', category: 'streak', check: (d) => d.longestStreak >= 90 },
  { badge: 'Half‑Year Hero', icon: '🦸', description: '180 days running — half a year of fire', requirement: '180-day streak', category: 'streak', check: (d) => d.longestStreak >= 180 },
  { badge: 'Year of Fire', icon: '👑', description: '365 consecutive days — absolute legend', requirement: '365-day streak', category: 'streak', check: (d) => d.longestStreak >= 365 },

  // Task Completion (5)
  { badge: 'First Blood', icon: '🗡️', description: 'Completed your first ever task', requirement: 'Complete 1 task', category: 'tasks', check: (d) => d.completedTasks >= 1 },
  { badge: 'Task Slayer', icon: '⚡', description: '25 tasks down — building momentum', requirement: 'Complete 25 tasks', category: 'tasks', check: (d) => d.completedTasks >= 25 },
  { badge: 'Centurion', icon: '🏛️', description: '100 tasks executed with discipline', requirement: 'Complete 100 tasks', category: 'tasks', check: (d) => d.completedTasks >= 100 },
  { badge: 'Task Titan', icon: '🌋', description: '250 tasks — you are a productivity machine', requirement: 'Complete 250 tasks', category: 'tasks', check: (d) => d.completedTasks >= 250 },
  { badge: 'Task Legend', icon: '🏆', description: '500 tasks — legendary output', requirement: 'Complete 500 tasks', category: 'tasks', check: (d) => d.completedTasks >= 500 },
  { badge: 'Exam Planner', icon: '🗂️', description: 'Created your first exam workspace', requirement: 'Create 1 exam', category: 'tasks', check: (d) => d.totalExams >= 1 },
  { badge: 'Exam Finisher', icon: '✅', description: 'Successfully marked an exam as completed', requirement: 'Complete 1 exam', category: 'tasks', check: (d) => d.completedExams >= 1 },

  // Habit Consistency (5)
  { badge: 'Habit Seed', icon: '🌱', description: 'Planted the seed — 3 days of habits', requirement: 'Complete habits for 3 days', category: 'habits', check: (d) => d.habitDays >= 3 },
  { badge: 'Habit Sprout', icon: '🌿', description: '7 days of habit completion', requirement: 'Complete habits for 7 days', category: 'habits', check: (d) => d.habitDays >= 7 },
  { badge: 'Habit Tree', icon: '🌳', description: '30 days — your habits are rooted deep', requirement: 'Complete habits for 30 days', category: 'habits', check: (d) => d.habitDays >= 30 },
  { badge: 'Habit Forest', icon: '🌲', description: '60 days — an entire forest of discipline', requirement: 'Complete habits for 60 days', category: 'habits', check: (d) => d.habitDays >= 60 },
  { badge: 'Habit Mountain', icon: '🏔️', description: '100 days — unshakeable consistency', requirement: 'Complete habits for 100 days', category: 'habits', check: (d) => d.habitDays >= 100 },

  // Skill Mastery (3)
  { badge: 'Skill Explorer', icon: '🧭', description: 'Added 3 different skills to track', requirement: 'Add 3 skills', category: 'skills', check: (d) => d.totalSkills >= 3 },
  { badge: 'Skill Specialist', icon: '🎯', description: 'Invested 50 hours into a single skill', requirement: 'Any skill reaches 50h', category: 'skills', check: (d) => d.maxSkillHours >= 50 },
  { badge: 'Skill Master', icon: '🧠', description: '200 hours into one skill — mastery level', requirement: 'Any skill reaches 200h', category: 'skills', check: (d) => d.maxSkillHours >= 200 },
  { badge: 'Score Starter', icon: '📈', description: 'Saved your first result entry', requirement: 'Add 1 result', category: 'skills', check: (d) => d.totalResults >= 1 },
  { badge: 'Top Scorer', icon: '🥇', description: 'Hit 80% or above in any recorded result', requirement: 'Best result >= 80%', category: 'skills', check: (d) => d.bestResultPercent >= 80 },

  // Special (2)
  { badge: 'Night Owl', icon: '🦉', description: 'Logged a study session after midnight', requirement: 'Log study after midnight', category: 'special', check: (d) => d.hasNightSession },
  { badge: 'Weekend Warrior', icon: '🎸', description: 'Studied on 10 different weekends', requirement: 'Study on 10 weekends', category: 'special', check: (d) => d.weekendDays >= 10 },
];

// Milestone endpoints
app.get('/api/milestones', auth, async (req, res) => {
  const milestones = await Milestone.find({ userId: req.userId }).sort({ unlockedAt: -1 });
  res.json(milestones);
});

// Get all badge definitions with user unlock status
app.get('/api/milestones/all', auth, async (req, res) => {
  const unlocked = await Milestone.find({ userId: req.userId });
  const unlockedMap = new Map(unlocked.map(m => [m.badge, m]));

  const all = ALL_MILESTONES.map(({ check, ...def }) => {
    const entry = unlockedMap.get(def.badge);
    return {
      ...def,
      unlocked: !!entry,
      unlockedAt: entry?.unlockedAt || null,
    };
  });
  res.json(all);
});

app.post('/api/milestones/check', auth, async (req, res) => {
  try {
    // Gather all user statistics in parallel
    const [timeLogs, streak, tasks, habitLogs, skills, results, exams] = await Promise.all([
      TimeLog.find({ userId: req.userId }),
      Streak.findOne({ userId: req.userId }),
      Task.find({ userId: req.userId }),
      HabitLog.find({ userId: req.userId, completed: true }),
      Skill.find({ userId: req.userId }),
      Result.find({ userId: req.userId }),
      Exam.find({ userId: req.userId }),
    ]);

    const totalMinutes = timeLogs.reduce((sum, log) => sum + log.minutes, 0);
    const totalHours = totalMinutes / 60;
    const longestStreak = streak?.longestStreak || 0;
    const completedTasks = tasks.filter(t => t.completed).length;

    // Unique days with at least one completed habit
    const habitDaysSet = new Set(habitLogs.map(h => h.date));
    const habitDays = habitDaysSet.size;

    const totalSkills = skills.length;
    const maxSkillHours = skills.reduce((max, s) => Math.max(max, s.totalHours || 0), 0);
    const totalResults = results.length;
    const bestResultPercent = results.reduce((best, result) => {
      if (!result.totalMarks) return best;
      return Math.max(best, (result.marks / result.totalMarks) * 100);
    }, 0);
    const totalExams = exams.length;
    const completedExams = exams.filter((exam) => exam.completed).length;

    // Special: night sessions (created between midnight-5am)
    const hasNightSession = timeLogs.some(log => {
      const hour = new Date(log.createdAt).getHours();
      return hour >= 0 && hour < 5;
    });

    // Special: weekend study days
    const weekendDaysSet = new Set();
    timeLogs.forEach(log => {
      const d = new Date(log.date);
      if (d.getDay() === 0 || d.getDay() === 6) {
        weekendDaysSet.add(log.date);
      }
    });
    const weekendDays = weekendDaysSet.size;

    const data = {
      totalHours,
      longestStreak,
      completedTasks,
      habitDays,
      totalSkills,
      maxSkillHours,
      hasNightSession,
      weekendDays,
      totalResults,
      bestResultPercent,
      totalExams,
      completedExams,
    };

    const existingMilestones = await Milestone.find({ userId: req.userId });
    const existingSet = new Set(existingMilestones.map(m => m.badge));

    const newlyUnlocked = [];

    for (const milestone of ALL_MILESTONES) {
      if (existingSet.has(milestone.badge)) continue;
      if (milestone.check(data)) {
        const { check, ...rest } = milestone;
        try {
          const alreadyExists = await Milestone.findOne({ userId: req.userId, badge: rest.badge });
          if (alreadyExists) continue;
          await Milestone.create({ userId: req.userId, ...rest });
          newlyUnlocked.push(rest);
        } catch (milestoneError) {
          console.error(`Milestone unlock failed for ${rest.badge}:`, milestoneError.message);
        }
      }
    }

    // Return all badges with status
    const allUnlocked = await Milestone.find({ userId: req.userId });
    const unlockedMap = new Map(allUnlocked.map(m => [m.badge, m]));
    const all = ALL_MILESTONES.map(({ check, ...def }) => {
      const entry = unlockedMap.get(def.badge);
      return { ...def, unlocked: !!entry, unlockedAt: entry?.unlockedAt || null };
    });

    res.json({ newlyUnlocked, all });
  } catch (error) {
    console.error('Milestones Check Error:', error);
    res.status(500).json({ error: 'Failed to check milestones' });
  }
});

// ═══════════════════════════════════════════════════════════
// FRIENDS SYSTEM - Friend Requests & Friendships
// ═══════════════════════════════════════════════════════════

// Search users by name or email
app.get('/api/friends/search', auth, async (req, res) => {
  try {
    const { query } = req.query;
    if (!query || query.length < 2) {
      return res.json([]);
    }
    
    const users = await User.find({
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } }
      ],
      _id: { $ne: req.userId } // Exclude current user
    }).select('-password').limit(10);
    
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Search failed' });
  }
});

// Send friend request
app.post('/api/friends/request', auth, async (req, res) => {
  try {
    const { receiverId } = req.body;
    
    if (!receiverId) {
      return res.status(400).json({ error: 'Receiver ID required' });
    }
    
    if (receiverId === req.userId) {
      return res.status(400).json({ error: 'Cannot send request to yourself' });
    }
    
    // Check if already friends
    const existingFriendship = await Friendship.findOne({
      $or: [
        { userId: req.userId, friendId: receiverId },
        { userId: receiverId, friendId: req.userId }
      ]
    });
    
    if (existingFriendship) {
      return res.status(400).json({ error: 'Already friends' });
    }
    
    // Check if pending request exists
    const existingRequest = await FriendRequest.findOne({
      senderId: req.userId,
      receiverId: receiverId,
      status: 'pending'
    });
    
    if (existingRequest) {
      return res.status(400).json({ error: 'Request already sent' });
    }
    
    const request = await FriendRequest.create({
      senderId: req.userId,
      receiverId: receiverId
    });
    
    res.json(request);
  } catch (error) {
    res.status(500).json({ error: 'Failed to send request' });
  }
});

// Get received friend requests
app.get('/api/friends/requests/received', auth, async (req, res) => {
  try {
    const requests = await FriendRequest.find({
      receiverId: req.userId,
      status: 'pending'
    }).populate('senderId', 'name email');
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// Get sent friend requests
app.get('/api/friends/requests/sent', auth, async (req, res) => {
  try {
    const requests = await FriendRequest.find({
      senderId: req.userId,
      status: 'pending'
    }).populate('receiverId', 'name email');
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sent requests' });
  }
});

// Accept friend request
app.patch('/api/friends/request/:id/accept', auth, async (req, res) => {
  try {
    const request = await FriendRequest.findOne({
      _id: req.params.id,
      receiverId: req.userId,
      status: 'pending'
    });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    request.status = 'accepted';
    await request.save();
    
    // Create friendship (bidirectional)
    await Friendship.create({
      userId: req.userId,
      friendId: request.senderId
    });
    
    await Friendship.create({
      userId: request.senderId,
      friendId: req.userId
    });
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to accept request' });
  }
});

// Decline friend request
app.patch('/api/friends/request/:id/decline', auth, async (req, res) => {
  try {
    const request = await FriendRequest.findOne({
      _id: req.params.id,
      receiverId: req.userId,
      status: 'pending'
    });
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    request.status = 'declined';
    await request.save();
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to decline request' });
  }
});

// Get friends list
app.get('/api/friends/list', auth, async (req, res) => {
  try {
    const friendships = await Friendship.find({
      userId: req.userId
    }).populate('friendId', 'name email');
    
    const friends = friendships.map(f => f.friendId);
    res.json(friends);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch friends' });
  }
});

// Remove friend
app.delete('/api/friends/:friendId', auth, async (req, res) => {
  try {
    await Friendship.deleteMany({
      $or: [
        { userId: req.userId, friendId: req.params.friendId },
        { userId: req.params.friendId, friendId: req.userId }
      ]
    });
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove friend' });
  }
});

// Compare with friend
app.get('/api/friends/compare/:friendId', auth, async (req, res) => {
  try {
    const friendId = req.params.friendId;
    
    // Verify friendship exists
    const friendship = await Friendship.findOne({
      $or: [
        { userId: req.userId, friendId: friendId },
        { userId: friendId, friendId: req.userId }
      ]
    });
    
    if (!friendship) {
      return res.status(403).json({ error: 'Not friends with this user' });
    }
    
    // Get both users' data
    const [userData, friendData] = await Promise.all([
      // Current user's stats
      (async () => {
        const today = new Date().toISOString().split('T')[0];
        const streak = await Streak.findOne({ userId: req.userId }) || { currentStreak: 0, longestStreak: 0 };
        const tasks = await Task.find({ userId: req.userId });
        const skills = await Skill.find({ userId: req.userId });
        const timeLogs = await TimeLog.find({ userId: req.userId });
        const habits = await Habit.find({ userId: req.userId });
        
        const completedTasks = tasks.filter(t => t.completed).length;
        const totalHours = timeLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;
        
        // Get last 7 days growth scores
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
          const date = new Date(Date.now() - i * 86400000);
          const dateStr = date.toISOString().split('T')[0];
          const habitLogs = await HabitLog.find({ userId: req.userId, date: dateStr });
          const dayTasks = await Task.find({ userId: req.userId, createdAt: { $gte: new Date(dateStr), $lt: new Date(new Date(dateStr).getTime() + 86400000) } });
          const dayTimeLogs = await TimeLog.find({ userId: req.userId, date: dateStr });
          
          const completedHabits = habitLogs.filter(h => h.completed).length;
          const completedDayTasks = dayTasks.filter(t => t.completed && !t.expired).length;
          const totalHabits = habitLogs.length;
          const totalDayTasks = dayTasks.filter(t => !t.expired).length;
          const skillHours = dayTimeLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;
          
          const habitCompletion = totalHabits > 0 ? (completedHabits / totalHabits) * 100 : 0;
          const taskCompletion = totalDayTasks > 0 ? (completedDayTasks / totalDayTasks) * 100 : 0;
          
          const growthScore = Math.max(0, Math.round(
            (skillHours * 0.5) + (habitCompletion * 0.3) + (taskCompletion * 0.2)
          ));
          
          last7Days.push({ date: dateStr, score: growthScore });
        }
        
        return {
          name: 'You',
          streak: streak.currentStreak,
          longestStreak: streak.longestStreak,
          totalHours: Math.round(totalHours * 10) / 10,
          completedTasks,
          totalTasks: tasks.length,
          taskCompletionRate: tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0,
          skillsCount: skills.length,
          habitsCount: habits.length,
          last7Days
        };
      })(),
      
      // Friend's stats
      (async () => {
        const friendUser = await User.findById(friendId);
        const streak = await Streak.findOne({ userId: friendId }) || { currentStreak: 0, longestStreak: 0 };
        const tasks = await Task.find({ userId: friendId });
        const skills = await Skill.find({ userId: friendId });
        const timeLogs = await TimeLog.find({ userId: friendId });
        const habits = await Habit.find({ userId: friendId });
        
        const completedTasks = tasks.filter(t => t.completed).length;
        const totalHours = timeLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;
        
        // Get last 7 days growth scores
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
          const date = new Date(Date.now() - i * 86400000);
          const dateStr = date.toISOString().split('T')[0];
          const habitLogs = await HabitLog.find({ userId: friendId, date: dateStr });
          const dayTasks = await Task.find({ userId: friendId, createdAt: { $gte: new Date(dateStr), $lt: new Date(new Date(dateStr).getTime() + 86400000) } });
          const dayTimeLogs = await TimeLog.find({ userId: friendId, date: dateStr });
          
          const completedHabits = habitLogs.filter(h => h.completed).length;
          const completedDayTasks = dayTasks.filter(t => t.completed && !t.expired).length;
          const totalHabits = habitLogs.length;
          const totalDayTasks = dayTasks.filter(t => !t.expired).length;
          const skillHours = dayTimeLogs.reduce((sum, log) => sum + log.minutes, 0) / 60;
          
          const habitCompletion = totalHabits > 0 ? (completedHabits / totalHabits) * 100 : 0;
          const taskCompletion = totalDayTasks > 0 ? (completedDayTasks / totalDayTasks) * 100 : 0;
          
          const growthScore = Math.max(0, Math.round(
            (skillHours * 0.5) + (habitCompletion * 0.3) + (taskCompletion * 0.2)
          ));
          
          last7Days.push({ date: dateStr, score: growthScore });
        }
        
        return {
          name: friendUser?.name || 'Friend',
          streak: streak.currentStreak,
          longestStreak: streak.longestStreak,
          totalHours: Math.round(totalHours * 10) / 10,
          completedTasks,
          totalTasks: tasks.length,
          taskCompletionRate: tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0,
          skillsCount: skills.length,
          habitsCount: habits.length,
          last7Days
        };
      })()
    ]);
    
    res.json({ user: userData, friend: friendData });
  } catch (error) {
    console.error('Comparison error:', error);
    res.status(500).json({ error: 'Failed to compare data' });
  }
});

// Global error handler - catches anything missed by route-level try/catch
app.use((err, req, res, next) => {
  console.error('💥 Unhandled Express error:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
