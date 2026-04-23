import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { Award, Clock, Flame, CheckCircle2, Sprout, Target, Star, Trophy, Zap } from 'lucide-react';

export default function ProfileEnhanced() {
  const { user } = useAuth();
  const [notes, setNotes] = useState([]);
  const [content, setContent] = useState('');
  const [mood, setMood] = useState('');
  const [streak, setStreak] = useState({ currentStreak: 0, longestStreak: 0 });
  const [habits, setHabits] = useState([]);
  const [consistencyData, setConsistencyData] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/notes').catch(() => ({ data: [] })),
      api.get('/streak').catch(() => ({ data: { currentStreak: 0, longestStreak: 0 } })),
      api.get('/habits').catch(() => ({ data: [] })),
      api.get('/milestones').catch(() => ({ data: [] })),
      api.get('/time-logs').catch(() => ({ data: [] })),
    ]).then(([notesRes, streakRes, habitsRes, milestonesRes, timeLogsRes]) => {
      setNotes(Array.isArray(notesRes.data) ? notesRes.data : []);
      setStreak(streakRes.data || { currentStreak: 0, longestStreak: 0 });
      setHabits(Array.isArray(habitsRes.data) ? habitsRes.data : []);
      setMilestones(Array.isArray(milestonesRes.data) ? milestonesRes.data : []);
      
      // Generate real consistency data from time-logs
      const timeLogs = Array.isArray(timeLogsRes.data) ? timeLogsRes.data : [];
      generateConsistencyData(timeLogs);
    }).catch((err) => {
      console.error('Failed to load profile data:', err);
    }).finally(() => {
      setLoading(false);
    });
  }, []);

  const generateConsistencyData = (timeLogs) => {
    const today = new Date();
    const data = [];
    
    // Build a map of date -> total minutes from REAL time-log data
    const logsByDate = {};
    timeLogs.forEach(log => {
      const d = log.date;
      if (!logsByDate[d]) logsByDate[d] = 0;
      logsByDate[d] += (log.minutes || 0);
    });
    
    for (let i = 83; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      const dayOfWeek = date.getDay();
      
      // Use real data instead of Math.random()
      const totalMinutes = logsByDate[dateStr] || 0;
      const hours = totalMinutes / 60;
      const completed = totalMinutes > 0 ? 1 : 0;
      
      let intensity = 0;
      if (hours > 0 && hours <= 1) intensity = 1;
      else if (hours > 1 && hours <= 2) intensity = 2;
      else if (hours > 2 && hours <= 4) intensity = 3;
      else if (hours > 4) intensity = 4;
      
      data.push({
        date: dateStr,
        day: dayOfWeek,
        completed,
        intensity,
        hours: Math.round(hours * 10) / 10,
      });
    }
    
    setConsistencyData(data);
  };

  const addNote = async (e) => {
    e.preventDefault();
    try {
      await api.post('/notes', { content, type: 'reflection' });
      setContent('');
      const { data } = await api.get('/notes');
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to add note:', err);
      alert('Failed to save note. Please try again.');
    }
  };

  const saveMood = async (selectedMood) => {
    if (!selectedMood) return;
    try {
      await api.post('/mood', { mood: selectedMood, date: new Date().toISOString().split('T')[0] });
      setMood(selectedMood);
    } catch (err) {
      console.error('Failed to save mood:', err);
    }
  };

  const moods = ['😊', '😐', '😔', '😤', '🤩'];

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

  return (
    <Layout title="Edit Profile">
      <div className="space-y-8 max-w-6xl w-full mx-auto pb-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        >
          <div>
            <h1 className="text-5xl font-bold mb-3 gradient-text drop-shadow-lg">Profile</h1>
            <p className="text-xl text-gray-400 flex items-center gap-2">
              <span className="text-2xl">👤</span>
              Welcome back, {user?.name}!
            </p>
          </div>
        </motion.div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-orange-600 to-red-600 flex items-center justify-center shadow-lg pulse-glow text-3xl">
                🔥
              </div>
              <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-2">Current Streak</p>
              <p className="text-5xl font-bold text-stat-warm">
                {streak.currentStreak || 0}
              </p>
              <p className="text-xs text-gray-500 mt-2">days</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="card text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-green-600 to-emerald-600 flex items-center justify-center shadow-lg pulse-glow text-3xl">
                🏆
              </div>
              <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-2">Longest Streak</p>
              <p className="text-5xl font-bold text-stat-green">
                {streak.longestStreak || 0}
              </p>
              <p className="text-xs text-gray-500 mt-2">personal best</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="card text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center shadow-lg pulse-glow text-3xl">
                🎯
              </div>
              <p className="text-sm text-gray-400 font-semibold uppercase tracking-wider mb-2">Daily Habits</p>
              <p className="text-5xl font-bold font-display text-zinc-100 tracking-[-0.05em]">
                {habits.length}
              </p>
              <p className="text-xs text-gray-500 mt-2">active habits</p>
            </div>
          </motion.div>
        </div>

        {/* Consistency Heatmap - REAL DATA */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-green-500/10 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
              <span className="text-4xl">📅</span>
              <span>Study Activity (Last 12 Weeks)</span>
            </h2>
            
            {/* Heatmap Grid */}
            <div className="flex gap-1">
              {/* Day Labels */}
              <div className="flex flex-col gap-1">
                <div className="h-3"></div>
                {['Mon', '', 'Thu', '', 'Sat'].map((day, i) => (
                  <div key={i} className="h-3 text-xs text-gray-500 w-6">
                    {day}
                  </div>
                ))}
              </div>

              {/* Actual Grid */}
              <div className="grid grid-rows-7 gap-1 flex-1">
                {Array.from({ length: 7 }).map((_, rowIndex) => (
                  <div key={rowIndex} className="grid grid-cols-12 gap-1">
                    {Array.from({ length: 12 }).map((_, colIndex) => {
                      const cellIndex = rowIndex * 12 + colIndex;
                      const cell = consistencyData[cellIndex] || { intensity: 0, date: '', hours: 0 };
                      return (
                        <motion.div
                          key={cellIndex}
                          initial={{ opacity: 0, scale: 0 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: cellIndex * 0.002 }}
                          className={`aspect-square rounded-sm ${getColorClass(cell.intensity)} 
                            hover:ring-2 hover:ring-white hover:ring-opacity-50 cursor-pointer transition-all group relative`}
                        >
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-10 shadow-lg">
                            <div className="font-semibold">{cell.date}</div>
                            <div className="text-gray-300">{cell.hours || 0}h studied</div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-2 mt-4 text-xs text-gray-400">
              <span>Less</span>
              <div className="w-3 h-3 rounded-sm bg-gray-800 border border-gray-700"></div>
              <div className="w-3 h-3 rounded-sm bg-emerald-950 border border-emerald-800"></div>
              <div className="w-3 h-3 rounded-sm bg-emerald-700 border border-emerald-600"></div>
              <div className="w-3 h-3 rounded-sm bg-emerald-500 border border-emerald-400"></div>
              <div className="w-3 h-3 rounded-sm bg-emerald-400 border border-emerald-300"></div>
              <span>More</span>
            </div>
          </div>
        </motion.div>

        {/* Milestones Section */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-yellow-500/10 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
              <Trophy className="w-10 h-10 text-yellow-400" />
              <span>Achievements</span>
            </h2>
            {milestones.length === 0 ? (
              <div className="text-center py-12">
                <motion.div
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="mb-4"
                >
                  <Target className="w-16 h-16 text-gold-primary mx-auto" />
                </motion.div>
                <p className="text-gray-400 text-lg">No achievements unlocked yet</p>
                <p className="text-gray-500 mt-2">Keep grinding to earn your first badge!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {milestones.map((milestone, i) => (
                  <motion.div
                    key={milestone._id || i}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.1 }}
                    className="bg-gradient-to-br from-yellow-500/10 to-orange-500/10 border border-yellow-500/30 rounded-2xl p-6 text-center hover:scale-105 transition-transform"
                  >
                    <div className="mb-3">
                      <Award className="w-16 h-16 text-yellow-400 mx-auto" />
                    </div>
                    <h3 className="text-xl font-bold text-yellow-400 mb-2">{milestone.badge}</h3>
                    <p className="text-sm text-gray-400">{milestone.description}</p>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </motion.div>

        {/* Mood Tracker - FIXED RACE CONDITION */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-pink-500/10 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
              <span className="text-4xl">😊</span>
              <span>Mood Tracker</span>
            </h2>
            <div className="flex gap-4 flex-wrap">
              {moods.map((m) => (
                <motion.button
                  key={m}
                  whileHover={{ scale: 1.2 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => saveMood(m)}
                  className={`text-5xl p-4 rounded-2xl transition-all ${
                    mood === m
                      ? 'bg-gold-primary/20 ring-2 ring-gold-primary/50 shadow-lg'
                      : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  {m}
                </motion.button>
              ))}
            </div>
            {mood && (
              <p className="text-sm text-gray-400 mt-4">
                Today's mood: <span className="text-2xl">{mood}</span> — saved ✓
              </p>
            )}
          </div>
        </motion.div>

        {/* Daily Reflection */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
              <span className="text-4xl">📝</span>
              <span>Daily Reflection</span>
            </h2>
            <form onSubmit={addNote} className="space-y-4">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your thoughts..."
                className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-2xl focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all duration-300 backdrop-blur-sm min-h-[150px]"
                required
              />
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                className="btn-primary w-full md:w-auto"
              >
                Save Note
              </motion.button>
            </form>

            <div className="mt-8 space-y-4">
              {notes.map((note, i) => (
                <motion.div
                  key={note._id || i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="p-5 bg-white/5 rounded-2xl border border-white/10 hover:border-purple-500/30 transition-all"
                >
                  <p className="text-gray-200">{note.content}</p>
                  <p className="text-sm text-gray-500 mt-3">
                    {new Date(note.createdAt).toLocaleDateString('en-US', { 
                      weekday: 'long', 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric' 
                    })}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </Layout>
  );
}
