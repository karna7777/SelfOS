import { useEffect, useMemo, useState } from 'react';
import Layout from '../components/Layout';
import api, { getApiErrorMessage } from '../lib/api';
import { motion } from 'framer-motion';

export default function Habits() {
  const [habits, setHabits] = useState([]);
  const [days, setDays] = useState([]);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHabits = async () => {
    try {
      setLoading(true);
      const [habitsRes, statsRes] = await Promise.all([
        api.get('/habits'),
        api.get('/habits/stats'),
      ]);

      const habitsList = Array.isArray(habitsRes.data) ? habitsRes.data : [];
      const statsPayload = statsRes.data || {};
      const statsById = new Map(
        (Array.isArray(statsPayload.habits) ? statsPayload.habits : []).map((habit) => [habit._id, habit])
      );

      const merged = habitsList.map((habit) => {
        const stats = statsById.get(habit._id) || {};
        return {
          ...habit,
          currentStreak: stats.currentStreak || 0,
          longestStreak: stats.longestStreak || 0,
          totalCount: stats.totalCount || 0,
          recentMap: stats.recentMap || {},
        };
      });

      setHabits(merged);
      setDays(Array.isArray(statsPayload.days) ? statsPayload.days : []);
      setError(null);
    } catch (err) {
      console.error('Failed to load habits:', err);
      setHabits([]);
      setDays([]);
      setError(getApiErrorMessage(err, 'Unable to load habits.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHabits();
  }, []);

  const addHabit = async (event) => {
    event.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) return;

    try {
      await api.post('/habits', {
        title: cleanedTitle,
        time: time || '09:00',
      });
      setTitle('');
      setTime('');
      loadHabits();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to add habit.'));
    }
  };

  const toggleHabit = async (habit) => {
    try {
      await api.patch(`/habits/${habit.logId}/log`, { completed: !habit.completed });
      loadHabits();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to update habit.'));
    }
  };

  const deleteHabit = async (habitId) => {
    if (!confirm('Delete this habit?')) return;
    try {
      await api.delete(`/habits/${habitId}`);
      loadHabits();
    } catch (err) {
      alert(getApiErrorMessage(err, 'Failed to delete habit.'));
    }
  };

  const summary = useMemo(() => {
    const currentStreak = habits.reduce((max, habit) => Math.max(max, habit.currentStreak || 0), 0);
    const longestStreak = habits.reduce((max, habit) => Math.max(max, habit.longestStreak || 0), 0);
    const totalCheckins = habits.reduce((sum, habit) => sum + (habit.totalCount || 0), 0);
    return { currentStreak, longestStreak, totalCheckins };
  }, [habits]);

  const formattedDays = useMemo(() => {
    return days.map((day) => {
      const date = new Date(day);
      return {
        key: day,
        dayOfMonth: date.getDate(),
        weekday: date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
      };
    });
  }, [days]);

  return (
    <Layout title="Habits">
      <div className="space-y-8 w-full">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6"
        >
          <div>
            <h1 className="text-5xl md:text-6xl font-bold mb-3">
              <span className="font-display text-zinc-100 tracking-[-0.05em]">Daily Habits</span>
            </h1>
            <p className="text-base text-gray-300">
              A clean habit board with recent check-ins, current streak, longest streak, and total completions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card border border-emerald-500/20">
              <p className="text-sm text-gray-400 uppercase tracking-wider mb-1">Current Streak</p>
              <p className="text-4xl font-bold text-emerald-400">{summary.currentStreak}</p>
            </div>
            <div className="card border border-green-500/20">
              <p className="text-sm text-gray-400 uppercase tracking-wider mb-1">Longest Streak</p>
              <p className="text-4xl font-bold text-green-400">{summary.longestStreak}</p>
            </div>
            <div className="card border border-white/10">
              <p className="text-sm text-gray-400 uppercase tracking-wider mb-1">Total Count</p>
              <p className="text-4xl font-bold text-gray-100">{summary.totalCheckins}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card"
        >
          <form onSubmit={addHabit} className="grid grid-cols-1 md:grid-cols-[1fr_180px_auto] gap-4">
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Add a habit..."
              className="input"
              required
            />
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="input"
            />
            <button type="submit" className="btn-primary bg-emerald-500 text-black hover:bg-emerald-400">
              + Add Habit
            </button>
          </form>
        </motion.div>

        {loading && (
          <div className="card text-center py-16">
            <p className="text-gray-300">Loading habits...</p>
          </div>
        )}

        {error && !loading && (
          <div className="card text-center py-16 border border-red-500/20">
            <p className="text-red-300">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="card overflow-x-auto"
          >
            <div className="min-w-[1100px]">
              <div className="grid grid-cols-[220px_repeat(18,1fr)_110px_110px_110px] border-b border-white/10 pb-3 mb-3 items-end">
                <div className="text-sm text-gray-400 font-semibold uppercase tracking-wider">All Habits</div>
                {formattedDays.map((day) => (
                  <div key={day.key} className="text-center">
                    <div className="text-sm text-gray-500">{day.weekday}</div>
                    <div className="text-2xl font-semibold text-gray-100">{day.dayOfMonth}</div>
                  </div>
                ))}
                <div className="text-center text-sm text-gray-400 font-semibold">Current</div>
                <div className="text-center text-sm text-gray-400 font-semibold">Longest</div>
                <div className="text-center text-sm text-gray-400 font-semibold">Total</div>
              </div>

              <div className="space-y-2">
                {habits.map((habit) => (
                  <div
                    key={habit._id}
                    className="grid grid-cols-[220px_repeat(18,1fr)_110px_110px_110px] items-center border-b border-white/5 last:border-b-0 py-2"
                  >
                    <div className="flex items-center gap-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleHabit(habit)}
                        className={`w-7 h-7 rounded-full border flex items-center justify-center ${
                          habit.completed
                            ? 'bg-emerald-500 border-emerald-400 text-black'
                            : 'border-gray-600 text-gray-500'
                        }`}
                      >
                        {habit.completed ? '✓' : ''}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-medium text-gray-100 truncate">{habit.title}</p>
                        <p className="text-xs text-gray-500">{habit.time || 'No time set'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteHabit(habit._id)}
                        className="text-red-400 hover:text-red-300 text-sm"
                      >
                        ✕
                      </button>
                    </div>

                    {formattedDays.map((day) => (
                      <div key={`${habit._id}-${day.key}`} className="flex justify-center">
                        <div
                          className={`w-8 h-8 rounded-md border ${
                            habit.recentMap?.[day.key]
                              ? 'bg-emerald-500 border-emerald-400'
                              : 'bg-gray-900 border-gray-800'
                          }`}
                        />
                      </div>
                    ))}

                    <div className="text-center text-lg font-semibold text-emerald-400">{habit.currentStreak || 0}</div>
                    <div className="text-center text-lg font-semibold text-green-400">{habit.longestStreak || 0}</div>
                    <div className="text-center text-lg font-semibold text-gray-100">{habit.totalCount || 0}</div>
                  </div>
                ))}
              </div>

              {habits.length === 0 && (
                <div className="py-14 text-center text-gray-500">No habits yet. Add one to start tracking.</div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
