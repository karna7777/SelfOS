import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api, { getApiErrorMessage } from '../lib/api';
import { motion } from 'framer-motion';

export default function Routines() {
  const [routines, setRoutines] = useState([]);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');

  const loadRoutines = async () => {
    try {
      const { data } = await api.get('/routines');
      setRoutines(data);
    } catch (err) {
      console.error('Failed to load routines:', err.message);
    }
  };

  useEffect(() => {
    loadRoutines();
  }, []);

  const addRoutine = async (e) => {
    e.preventDefault();
    const cleanedTitle = title.trim();
    const cleanedTime = (time || '').trim();
    const todayIsoDay = new Date().toISOString().split('T')[0];

    if (!cleanedTitle) {
      alert('Please enter a routine title.');
      return;
    }
    // Backend requires `time` (non-empty). If user leaves it blank, default.
    const resolvedTime =
      cleanedTime && cleanedTime !== '--:--' && /^\d{2}:\d{2}$/.test(cleanedTime)
        ? cleanedTime
        : '09:00';
    try {
      await api.post('/routines', {
        title: cleanedTitle,
        time: resolvedTime,
        date: todayIsoDay,
      });
      setTitle('');
      setTime('');
      loadRoutines();
    } catch (err) {
      console.error('Failed to add routine:', err.message);
      alert(getApiErrorMessage(err, 'Failed to add routine'));
    }
  };

  const toggleRoutine = async (id, completed) => {
    try {
      await api.patch(`/routines/${id}`, { completed });
      loadRoutines();
    } catch (err) {
      console.error('Failed to toggle routine:', err.message);
    }
  };

  const deleteRoutine = async (id) => {
    try {
      await api.delete(`/routines/${id}`);
      loadRoutines();
    } catch (err) {
      console.error('Failed to delete routine:', err.message);
    }
  };

  const completedCount = routines.filter(r => r.completed).length;
  const consistency = routines.length > 0 ? Math.round((completedCount / routines.length) * 100) : 0;

  return (
    <Layout>
      <div className="space-y-8 w-full">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-4xl md:text-5xl font-display font-bold tracking-tight text-gray-100">
              Daily Routines
            </h1>
            <p className="text-sm md:text-base text-gray-400 mt-1">
              Keep your day moving with small, repeatable check-ins.
            </p>
          </div>
          <div className="card px-5 py-3">
            <div className="text-3xl font-bold text-emerald-300">{consistency}%</div>
            <div className="text-xs text-gray-400">Consistency</div>
          </div>
        </div>

        <div className="card relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-purple-500/10 to-transparent rounded-full blur-3xl" />
          <form onSubmit={addRoutine} className="flex flex-col md:flex-row gap-4 relative z-10">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add routine..."
              className="input flex-1"
              required
            />
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="input w-full md:w-40"
            />
            <motion.button
              type="submit"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.97 }}
              className="btn-primary whitespace-nowrap"
            >
              Add Routine
            </motion.button>
          </form>
        </div>

        <div className="space-y-2">
          {routines.map((routine, i) => (
            <motion.div
              key={routine._id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03, duration: 0.2 }}
              className="card flex items-center gap-4 hover:border-purple-500/30"
            >
              <motion.input
                type="checkbox"
                checked={routine.completed}
                onChange={(e) => toggleRoutine(routine._id, e.target.checked)}
                whileTap={{ scale: 0.9 }}
                className="w-6 h-6 rounded-lg border-2 border-gray-700 checked:bg-purple-600 checked:border-purple-600 transition-all duration-200"
              />
              <span className={`flex-1 text-lg ${routine.completed ? 'line-through text-gray-600' : ''}`}>
                {routine.title}
              </span>
              {routine.time && <span className="text-sm text-gray-500">{routine.time}</span>}
              <button
                onClick={() => deleteRoutine(routine._id)}
                className="text-gray-600 hover:text-red-400 transition-colors duration-200"
                type="button"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
