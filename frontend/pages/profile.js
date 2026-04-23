import { useEffect, useMemo, useState, useCallback } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../lib/api';
import { Award, Clock, Flame, CheckCircle2, Sprout, Target, Star, Trophy } from 'lucide-react';

const CATEGORIES = [
  { key: 'all', label: 'All', icon: <Trophy className="w-5 h-5" /> },
  { key: 'hours', label: 'Hours', icon: <Clock className="w-5 h-5" /> },
  { key: 'streak', label: 'Streak', icon: <Flame className="w-5 h-5" /> },
  { key: 'tasks', label: 'Tasks', icon: <CheckCircle2 className="w-5 h-5" /> },
  { key: 'habits', label: 'Habits', icon: <Sprout className="w-5 h-5" /> },
  { key: 'skills', label: 'Skills', icon: <Target className="w-5 h-5" /> },
  { key: 'special', label: 'Special', icon: <Star className="w-5 h-5" /> },
];

const CATEGORY_GRADIENTS = {
  hours: 'from-amber-500/20 to-orange-500/20',
  streak: 'from-red-500/20 to-orange-500/20',
  tasks: 'from-emerald-500/20 to-teal-500/20',
  habits: 'from-green-500/20 to-lime-500/20',
  skills: 'from-blue-500/20 to-indigo-500/20',
  special: 'from-purple-500/20 to-pink-500/20',
};

const CATEGORY_BORDERS = {
  hours: 'border-amber-500/30',
  streak: 'border-red-500/30',
  tasks: 'border-emerald-500/30',
  habits: 'border-green-500/30',
  skills: 'border-blue-500/30',
  special: 'border-purple-500/30',
};

const CATEGORY_TEXT = {
  hours: 'text-amber-400',
  streak: 'text-red-400',
  tasks: 'text-emerald-400',
  habits: 'text-green-400',
  skills: 'text-blue-400',
  special: 'text-purple-400',
};

export default function Profile() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [newlyUnlocked, setNewlyUnlocked] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [showCelebration, setShowCelebration] = useState(false);
  const [loading, setLoading] = useState(true);
  const [backendData, setBackendData] = useState({
    habits: [],
    tasks: [],
    skills: [],
    timeLogs: [],
    streak: { currentStreak: 0, longestStreak: 0 },
  });

  // Load ALL data from backend APIs
  useEffect(() => {
    const loadAllData = async () => {
      try {
        setLoading(true);
        
        // Fetch all backend data in parallel
        const [habitsRes, tasksRes, skillsRes, timeLogsRes, streakRes] = await Promise.all([
          api.get('/habits').catch(() => ({ data: [] })),
          api.get('/tasks').catch(() => ({ data: [] })),
          api.get('/skills').catch(() => ({ data: [] })),
          api.get('/time-logs').catch(() => ({ data: [] })),
          api.get('/streak').catch(() => ({ data: { currentStreak: 0, longestStreak: 0 } })),
        ]);

        setBackendData({
          habits: habitsRes.data || [],
          tasks: tasksRes.data || [],
          skills: skillsRes.data || [],
          timeLogs: timeLogsRes.data || [],
          streak: streakRes.data || { currentStreak: 0, longestStreak: 0 },
        });

        // Convert time-logs to session format for heatmap
        const timeLogs = timeLogsRes.data || [];
        console.log('📊 Time logs fetched:', timeLogs.length, timeLogs);
        const sessionsByDate = {};
        timeLogs.forEach(log => {
          if (!sessionsByDate[log.date]) {
            sessionsByDate[log.date] = { date: log.date, hours: 0, subjects: [] };
          }
          sessionsByDate[log.date].hours += log.minutes / 60;
          if (log.category && !sessionsByDate[log.date].subjects.includes(log.category)) {
            sessionsByDate[log.date].subjects.push(log.category);
          }
        });

        const sessionsArray = Object.values(sessionsByDate);
        console.log('📈 Sessions created:', sessionsArray.length, sessionsArray);
        setSessions(sessionsArray);

      } catch (err) {
        console.error('Failed to load profile data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadAllData();
  }, []);

  // Load milestones from backend
  const loadMilestones = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.post('/milestones/check');
      setMilestones(data.all || []);
      if (data.newlyUnlocked && data.newlyUnlocked.length > 0) {
        setNewlyUnlocked(data.newlyUnlocked);
        setShowCelebration(true);
        setTimeout(() => setShowCelebration(false), 4000);
      }
    } catch (err) {
      console.error('Failed to load milestones:', err);
      // Fallback: try the GET endpoint
      try {
        const { data } = await api.get('/milestones/all');
        setMilestones(data || []);
      } catch {
        setMilestones([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMilestones();
  }, [loadMilestones]);

  const today = useMemo(() => new Date(), []);

  // ─── Study analytics (reuse existing logic) ───
  const {
    heatmapData,
    byDate,
    currentStreak,
    longestStreak,
    consistency30,
    totalHoursYear,
    peakWeekLabel,
    totalActiveDays,
  } = useMemo(() => {
    const byDate = new Map();

    sessions.forEach((s) => {
      const d = new Date(s.date);
      if (isNaN(d)) return;
      const key = s.date; // Use date string directly from session
      const hours = Number(s.hours) || 0;
      const subjects = Array.isArray(s.subjects) ? s.subjects : [];
      const existing = byDate.get(key);
      if (!existing) {
        byDate.set(key, { hours, subjects: new Set(subjects) });
      } else {
        existing.hours += hours;
        subjects.forEach((subj) => existing.subjects.add(subj));
      }
    });

    const oneDayMs = 24 * 60 * 60 * 1000;
    const start = new Date(today);
    start.setDate(start.getDate() - 364);

    const heatmap = [];
    const streaks = [];
    let current = 0;
    let longest = 0;

    const last30Start = new Date(today);
    last30Start.setDate(last30Start.getDate() - 29);
    let activeDays30 = 0;
    let hoursThisYear = 0;
    let activeDaysTotal = 0;
    const dailyHours = [];

    // Use backend streak if available, otherwise calculate from sessions
    const backendStreak = backendData.streak;
    const useBackendStreak = backendStreak.currentStreak > 0 || backendStreak.longestStreak > 0;

    for (let i = 0; i < 365; i++) {
      const date = new Date(start.getTime() + i * oneDayMs);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; // Local date format
      const entry = byDate.get(key);
      const hours = entry?.hours || 0;

      let intensity = 0;
      if (hours > 0 && hours <= 1) intensity = 1;
      else if (hours > 1 && hours <= 2) intensity = 2;
      else if (hours > 2 && hours <= 4) intensity = 3;
      else if (hours > 4) intensity = 4;

      const isInRange = date <= today;

      if (isInRange) {
        heatmap.push({ date, iso: key, hours, subjects: entry ? Array.from(entry.subjects) : [], intensity });
      } else {
        heatmap.push({ date, iso: key, hours: 0, subjects: [], intensity: 0 });
      }

      const isActive = hours > 0 && isInRange;
      if (isActive) {
        current += 1;
        longest = Math.max(longest, current);
        activeDaysTotal += 1;
      } else {
        streaks.push(current);
        current = 0;
      }

      if (date >= last30Start && date <= today && isActive) activeDays30 += 1;
      if (date.getFullYear() === today.getFullYear()) hoursThisYear += hours;
      dailyHours.push({ date, hours: isInRange ? hours : 0 });
    }
    streaks.push(current);
    longest = Math.max(longest, ...streaks);

    // Use backend streak data if available and more accurate
    const finalCurrentStreak = useBackendStreak ? Math.max(current, backendStreak.currentStreak) : current;
    const finalLongestStreak = useBackendStreak ? Math.max(longest, backendStreak.longestStreak) : longest;

    const consistency = Math.round((activeDays30 / 30) * 100) || 0;

    let maxWeekHours = 0;
    let maxWeekStart = null;
    for (let i = 0; i <= dailyHours.length - 7; i++) {
      const windowSlice = dailyHours.slice(i, i + 7);
      const sum = windowSlice.reduce((acc, d) => acc + d.hours, 0);
      if (sum > maxWeekHours) {
        maxWeekHours = sum;
        maxWeekStart = windowSlice[0].date;
      }
    }

    const peakLabel =
      maxWeekStart && maxWeekHours > 0
        ? `${maxWeekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}  →  ${new Date(
          maxWeekStart.getTime() + 6 * oneDayMs
        ).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
        : 'Not enough data yet';

    return {
      heatmapData: heatmap,
      byDate,
      currentStreak: finalCurrentStreak,
      longestStreak: finalLongestStreak,
      consistency30: consistency,
      totalHoursYear: Math.round(hoursThisYear * 10) / 10,
      peakWeekLabel: peakLabel,
      totalActiveDays: activeDaysTotal,
    };
  }, [sessions, today, backendData.streak]);

  const getColorClass = (intensity) => {
    if (intensity === 0) return 'bg-gray-800 border border-gray-700';
    if (intensity === 1) return 'bg-emerald-950 border border-emerald-800';
    if (intensity === 2) return 'bg-emerald-700 border border-emerald-600';
    if (intensity === 3) return 'bg-emerald-500 border border-emerald-400';
    if (intensity === 4) return 'bg-emerald-400 border border-emerald-300';
    return 'bg-gray-800 border border-gray-700';
  };

  const getMonthName = (monthIndex) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[monthIndex];
  };

  const monthLabels = useMemo(() => {
    const labels = [];
    const start = new Date(today);
    start.setDate(start.getDate() - 364);
    const monthsSeen = new Set();
    for (let i = 0; i < 365; i++) {
      const date = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
      const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
      if (!monthsSeen.has(monthKey)) {
        monthsSeen.add(monthKey);
        labels.push({ index: labels.length, month: date.getMonth(), year: date.getFullYear() });
      }
    }
    return labels;
  }, [today]);

  const psychologicalLabel = useMemo(() => {
    if (consistency30 >= 80 && currentStreak >= 7) return 'On track';
    if (consistency30 < 50) return 'Falling behind schedule';
    if (longestStreak >= 21) return 'Peak consistency week';
    return 'Calibrating your rhythm';
  }, [consistency30, currentStreak, longestStreak]);

  // ─── Milestone analytics ───
  const unlockedCount = milestones.filter((m) => m.unlocked).length;
  const totalCount = milestones.length || 30;

  const filteredMilestones = useMemo(() => {
    if (activeCategory === 'all') return milestones;
    return milestones.filter((m) => m.category === activeCategory);
  }, [milestones, activeCategory]);

  const categoryStats = useMemo(() => {
    const stats = {};
    CATEGORIES.forEach(({ key }) => {
      if (key === 'all') return;
      const catMilestones = milestones.filter((m) => m.category === key);
      stats[key] = {
        total: catMilestones.length,
        unlocked: catMilestones.filter((m) => m.unlocked).length,
      };
    });
    return stats;
  }, [milestones]);

  return (
    <Layout>
      <div className="space-y-8 w-full">
        {/* ─── Celebration overlay ─── */}
        <AnimatePresence>
          {showCelebration && newlyUnlocked.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
              onClick={() => setShowCelebration(false)}
            >
              <motion.div
                initial={{ scale: 0.5, opacity: 0, y: 40 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.8, opacity: 0, y: -20 }}
                transition={{ type: 'spring', damping: 15, stiffness: 200 }}
                className="relative p-8 rounded-3xl bg-gradient-to-br from-yellow-500/20 to-orange-500/20 border border-yellow-500/40 max-w-md text-center"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-6xl animate-bounce">🎉</div>
                <h2 className="text-3xl font-bold text-yellow-400 mt-4 mb-2">
                  Badge Unlocked!
                </h2>
                {newlyUnlocked.map((badge, i) => (
                  <div key={i} className="mt-4">
                    <div className="text-5xl mb-2">{badge.icon}</div>
                    <h3 className="text-xl font-bold text-white">{badge.badge}</h3>
                    <p className="text-sm text-gray-300 mt-1">{badge.description}</p>
                  </div>
                ))}
                <button
                  onClick={() => setShowCelebration(false)}
                  className="mt-6 px-6 py-2 rounded-xl bg-yellow-500/20 border border-yellow-500/40 text-yellow-400 text-sm font-semibold hover:bg-yellow-500/30 transition-colors"
                >
                  Awesome!
                </button>

                {/* Sparkle particles */}
                {[...Array(12)].map((_, i) => (
                  <motion.div
                    key={i}
                    className="absolute w-2 h-2 rounded-full bg-yellow-400"
                    initial={{
                      x: 0,
                      y: 0,
                      opacity: 1,
                      scale: 1,
                    }}
                    animate={{
                      x: (Math.random() - 0.5) * 300,
                      y: (Math.random() - 0.5) * 300,
                      opacity: 0,
                      scale: 0,
                    }}
                    transition={{
                      duration: 1.5 + Math.random(),
                      delay: Math.random() * 0.5,
                      repeat: Infinity,
                      repeatDelay: 1,
                    }}
                    style={{
                      left: '50%',
                      top: '50%',
                    }}
                  />
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ─── Header ─── */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        >
          <div>
            <h1 className="text-4xl md:text-5xl font-bold mb-2 drop-shadow-lg">
              <span className="bg-gradient-to-r from-gold-primary via-gold-light to-gold-primary bg-clip-text text-transparent">
                Profile Analytics
              </span>
            </h1>
            <p className="text-sm md:text-lg text-gray-300 flex items-center gap-2">
              <span className="text-lg md:text-2xl">👤</span>
              {user?.name || 'Serious aspirant'}, this is your year in study hours.
            </p>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card !p-4 text-sm flex flex-col gap-1 min-w-[220px]"
          >
            <span className="text-sm uppercase tracking-wider text-gray-400">
              Momentum signal
            </span>
            <span className="text-lg font-semibold text-gray-100 flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${psychologicalLabel === 'On track'
                    ? 'bg-emerald-400 animate-pulse'
                    : psychologicalLabel === 'Falling behind schedule'
                      ? 'bg-red-400'
                      : 'bg-sky-400'
                  }`}
              />
              {psychologicalLabel}
            </span>
            <span className="text-sm text-gray-400">
              Based purely on your last 30 days of study behaviour.
            </span>
          </motion.div>
        </motion.div>

        {/* ─── Stats Overview ─── */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-orange-500/10 to-transparent" />
            <div className="relative z-10">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-orange-500/20 flex items-center justify-center shadow-lg">
                <Flame className="w-8 h-8 text-orange-400" />
              </div>
              <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-1">
                Current streak
              </p>
              <p className="text-4xl font-bold bg-gradient-to-r from-orange-300 to-red-300 bg-clip-text text-transparent">
                {currentStreak}
              </p>
              <p className="text-sm text-gray-400 mt-1">consecutive active days</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.05 }}
            className="card text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-transparent" />
            <div className="relative z-10">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-500 flex items-center justify-center shadow-lg text-2xl">
                🏆
              </div>
              <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-1">
                Longest streak
              </p>
              <p className="text-4xl font-bold bg-gradient-to-r from-emerald-300 to-green-300 bg-clip-text text-transparent">
                {longestStreak}
              </p>
              <p className="text-sm text-gray-400 mt-1">record run</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="card text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-sky-500/10 to-transparent" />
            <div className="relative z-10">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-500 flex items-center justify-center shadow-lg text-2xl">
                📈
              </div>
              <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-1">
                30‑day consistency
              </p>
              <p className="text-4xl font-bold bg-gradient-to-r from-sky-300 to-blue-300 bg-clip-text text-transparent">
                {consistency30}%
              </p>
              <p className="text-sm text-gray-400 mt-1">days with study logged</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15 }}
            className="card text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-transparent" />
            <div className="relative z-10">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center shadow-lg text-2xl">
                ⏱
              </div>
              <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-1">
                Hours this year
              </p>
              <p className="text-4xl font-bold bg-gradient-to-r from-purple-300 to-blue-300 bg-clip-text text-transparent">
                {totalHoursYear.toFixed(1)}
              </p>
              <p className="text-sm text-gray-400 mt-1">logged study time</p>
            </div>
          </motion.div>
        </div>

        {/* ─── Complete Activity Summary (All Features) ─── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {/* Habits Stats */}
          <div className="card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-green-500/10 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center text-2xl shadow-lg">
                  🌱
                </div>
                <div>
                  <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider">Habits</p>
                  <p className="text-2xl font-bold text-green-400">{backendData.habits.length}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500">Active daily habits</p>
            </div>
          </div>

          {/* Tasks Stats */}
          <div className="card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center text-2xl shadow-lg">
                  ✅
                </div>
                <div>
                  <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider">Tasks</p>
                  <p className="text-2xl font-bold text-blue-400">
                    {backendData.tasks.filter(t => t.completed).length}/{backendData.tasks.length}
                  </p>
                </div>
              </div>
              <p className="text-xs text-gray-500">Completed vs Total tasks</p>
            </div>
          </div>

          {/* Skills Stats */}
          <div className="card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-purple-500/10 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl shadow-lg">
                  🎯
                </div>
                <div>
                  <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider">Skills</p>
                  <p className="text-2xl font-bold text-purple-400">{backendData.skills.length}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500">
                {backendData.skills.reduce((sum, s) => sum + (s.totalHours || 0), 0).toFixed(1)}h total
              </p>
            </div>
          </div>

          {/* Time Logged Stats */}
          <div className="card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-orange-500/10 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-2xl shadow-lg">
                  ⏱️
                </div>
                <div>
                  <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider">Time Logged</p>
                  <p className="text-2xl font-bold text-orange-400">
                    {(backendData.timeLogs.reduce((sum, log) => sum + (log.minutes || 0), 0) / 60).toFixed(1)}h
                  </p>
                </div>
              </div>
              <p className="text-xs text-gray-500">Total study time tracked</p>
            </div>
          </div>
        </motion.div>


        {/* ─── LeetCode Style Heatmap ─── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card relative overflow-hidden w-full"
        >
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-emerald-500/10 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10 w-full overflow-x-auto">
            <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
              <span>Study Activity (Last 365 Days)</span>
            </h2>

            <div className="flex flex-wrap gap-4 mb-4">
              {monthLabels.map((monthItem, idx) => {
                const daysInMonth = new Date(monthItem.year, monthItem.month + 1, 0).getDate();
                const monthStart = new Date(monthItem.year, monthItem.month, 1);
                const monthStartDay = monthStart.getDay();

                const monthCells = [];
                for (let d = 1; d <= daysInMonth; d++) {
                  const date = new Date(monthItem.year, monthItem.month, d);
                  if (date > today) continue;
                  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; // Local date format
                  const entry = byDate?.get?.(key) || sessions.find((s) => s.date === key);
                  const hours = entry?.hours || 0;
                  let intensity = 0;
                  if (hours > 0 && hours <= 1) intensity = 1;
                  else if (hours > 1 && hours <= 2) intensity = 2;
                  else if (hours > 2 && hours <= 4) intensity = 3;
                  else if (hours > 4) intensity = 4;
                  monthCells.push({ date, hours, intensity });
                }

                return (
                  <div key={idx} className="flex flex-col gap-1">
                    <div className="text-xs text-gray-400 mb-1 px-1">{getMonthName(monthItem.month)}</div>
                    <div className="grid grid-cols-7 gap-1">
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, di) => (
                        <div key={di} className="w-4 h-4 flex items-center justify-center text-[10px] text-gray-500">
                          {di === 0 || di === 6 ? '' : day}
                        </div>
                      ))}
                      {Array.from({ length: monthStartDay }).map((_, i) => (
                        <div key={`empty-${i}`} className="w-4 h-4" />
                      ))}
                      {monthCells.map((cell, ci) => {
                        const dayName = cell.date.toLocaleDateString('en-US', { weekday: 'short' });
                        const dateStr = cell.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                        return (
                          <motion.div
                            key={ci}
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: idx * 0.02 + ci * 0.001 }}
                            className={`group relative w-4 h-4 rounded-sm ${getColorClass(cell.intensity)} hover:ring-2 hover:ring-white/60 cursor-pointer transition-all`}
                          >
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-10 shadow-lg">
                              <div className="font-semibold">{dateStr}</div>
                              <div className="text-gray-300">{cell.hours.toFixed(1)}h • {dayName}</div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 text-sm text-gray-400">
              <span className="mr-2">Less</span>
              <div className="w-4 h-4 rounded-sm bg-gray-800"></div>
              <div className="w-4 h-4 rounded-sm bg-emerald-950"></div>
              <div className="w-4 h-4 rounded-sm bg-emerald-700"></div>
              <div className="w-4 h-4 rounded-sm bg-emerald-500"></div>
              <div className="w-4 h-4 rounded-sm bg-emerald-400"></div>
              <span className="ml-1">More</span>
            </div>
          </div>
        </motion.div>

        {/* ─── Peak consistency week ─── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-yellow-500/10 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold mb-1 flex items-center gap-2">
                <span className="text-3xl">📌</span>
                <span>Peak consistency week</span>
              </h2>
              <p className="text-sm text-gray-400">
                The seven‑day window where you stacked the most hours.
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-semibold text-gray-100">{peakWeekLabel}</p>
              <p className="text-[11px] text-gray-500 mt-1">
                Use this as a reference for what your best rhythm actually looks like.
              </p>
            </div>
          </div>
        </motion.div>

        {/* ═══════════════════════════════════════
            ═══ ACHIEVEMENT MILESTONES SECTION ═══
            ═══════════════════════════════════════ */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-yellow-500/5 to-purple-500/5 rounded-full blur-3xl" />
          <div className="relative z-10">
            {/* Section Header with Progress */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
              <div>
                <h2 className="text-3xl font-bold flex items-center gap-3">
                  <span className="text-4xl">🏅</span>
                  <span>Achievement Milestones</span>
                </h2>
                <p className="text-sm text-gray-400 mt-1">
                  Unlock badges by reaching milestones across your journey. Max timeline: 1 year.
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-center">
                  <div className="relative w-20 h-20">
                    <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 80 80">
                      <circle cx="40" cy="40" r="34" stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="none" />
                      <circle
                        cx="40"
                        cy="40"
                        r="34"
                        stroke="url(#progressGrad)"
                        strokeWidth="6"
                        fill="none"
                        strokeLinecap="round"
                        strokeDasharray={`${(unlockedCount / totalCount) * 213.6} 213.6`}
                      />
                      <defs>
                        <linearGradient id="progressGrad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#facc15" />
                          <stop offset="100%" stopColor="#f97316" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-bold text-yellow-400">{unlockedCount}</span>
                      <span className="text-xs text-gray-500">/{totalCount}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex flex-wrap gap-2 mb-6">
              {CATEGORIES.map(({ key, label, icon }) => {
                const isActive = activeCategory === key;
                const stat = categoryStats[key];
                return (
                  <button
                    key={key}
                    onClick={() => setActiveCategory(key)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-medium transition-all duration-300 ${isActive
                        ? 'bg-white/10 text-white shadow-lg ring-1 ring-white/20'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                  >
                    {icon}
                    <span>{label}</span>
                    {stat && (
                      <span className="text-[11px] ml-1 opacity-60">
                        {stat.unlocked}/{stat.total}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Badge Grid */}
            {loading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-2 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-gray-500">Loading milestones...</p>
              </div>
            ) : filteredMilestones.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">
                No milestones in this category yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {filteredMilestones.map((badge, i) => (
                  <motion.div
                    key={badge.badge}
                    initial={{ opacity: 0, scale: 0.8, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ delay: i * 0.03, type: 'spring', damping: 20 }}
                    className={`group relative p-4 rounded-2xl border text-center transition-all duration-300 ${badge.unlocked
                        ? `bg-gradient-to-br ${CATEGORY_GRADIENTS[badge.category] || 'from-yellow-500/20 to-orange-500/20'} ${CATEGORY_BORDERS[badge.category] || 'border-yellow-500/30'
                        } hover:scale-105 hover:shadow-xl hover:shadow-yellow-500/10`
                        : 'bg-gray-900/50 border-gray-800 opacity-50 hover:opacity-70'
                      }`}
                  >
                    {/* Badge Image or Icon */}
                    <div className="relative mb-3">
                      {badge.image && badge.unlocked ? (
                        <div className="w-16 h-16 mx-auto rounded-2xl overflow-hidden shadow-lg">
                          <img
                            src={`/badges/${badge.image}`}
                            alt={badge.badge}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.target.style.display = 'none';
                              e.target.nextSibling.style.display = 'flex';
                            }}
                          />
                          <div className="w-16 h-16 items-center justify-center text-3xl hidden">
                            {badge.icon}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-3xl ${badge.unlocked
                              ? 'bg-gradient-to-br from-white/10 to-white/5 shadow-lg'
                              : 'bg-gray-800/60'
                            }`}
                        >
                          {badge.unlocked ? badge.icon : '🔒'}
                        </div>
                      )}

                      {/* Glow effect for unlocked */}
                      {badge.unlocked && (
                        <div className="absolute inset-0 w-16 h-16 mx-auto rounded-2xl bg-yellow-500/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
                      )}
                    </div>

                    {/* Badge Info */}
                    <h3
                      className={`text-xs font-bold mb-1 leading-tight ${badge.unlocked
                          ? CATEGORY_TEXT[badge.category] || 'text-yellow-400'
                          : 'text-gray-500'
                        }`}
                    >
                      {badge.badge}
                    </h3>
                    <p className="text-[10px] text-gray-400 leading-tight line-clamp-2">
                      {badge.unlocked ? badge.description : badge.requirement || badge.description}
                    </p>

                    {/* Unlock date */}
                    {badge.unlocked && badge.unlockedAt && (
                      <p className="text-[9px] text-gray-500 mt-2">
                        🗓 {new Date(badge.unlockedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    )}
                  </motion.div>
                ))}
              </div>
            )}

            {/* Category summary bar */}
            <div className="mt-8 grid grid-cols-2 md:grid-cols-6 gap-3">
              {CATEGORIES.filter((c) => c.key !== 'all').map(({ key, label, icon }) => {
                const stat = categoryStats[key] || { total: 0, unlocked: 0 };
                const pct = stat.total > 0 ? Math.round((stat.unlocked / stat.total) * 100) : 0;
                return (
                  <div
                    key={key}
                    className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-center"
                  >
                    <div className="text-xl mb-1">{icon}</div>
                    <div className="text-[11px] text-gray-400 font-medium">{label}</div>
                    <div className="mt-2 h-1.5 rounded-full bg-gray-800 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ delay: 0.5, duration: 0.8, ease: 'easeOut' }}
                        className={`h-full rounded-full bg-gradient-to-r ${CATEGORY_GRADIENTS[key]?.replace('/20', '/80') || 'from-yellow-500 to-orange-500'
                          }`}
                        style={{
                          background:
                            key === 'hours'
                              ? 'linear-gradient(to right, #f59e0b, #f97316)'
                              : key === 'streak'
                                ? 'linear-gradient(to right, #ef4444, #f97316)'
                                : key === 'tasks'
                                  ? 'linear-gradient(to right, #10b981, #14b8a6)'
                                  : key === 'habits'
                                    ? 'linear-gradient(to right, #22c55e, #84cc16)'
                                    : key === 'skills'
                                      ? 'linear-gradient(to right, #3b82f6, #6366f1)'
                                      : 'linear-gradient(to right, #a855f7, #ec4899)',
                        }}
                      />
                    </div>
                    <div className="text-[10px] text-gray-500 mt-1">
                      {stat.unlocked}/{stat.total}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </Layout>
  );
}
