import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../components/Layout';
import api from '../../lib/api';
import { motion } from 'framer-motion';
import { Line, Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Filler, Tooltip, Legend } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Filler, Tooltip, Legend);

export default function SkillDetail() {
  const router = useRouter();
  const { id } = router.query;
  const [skill, setSkill] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newTopic, setNewTopic] = useState('');
  const [showLogModal, setShowLogModal] = useState(false);
  const [logMinutes, setLogMinutes] = useState('');

  const addTopic = async (e) => {
    e.preventDefault();
    if (!newTopic.trim()) return;
    try {
      await api.post(`/skills/${id}/topics`, { name: newTopic });
      setNewTopic('');
      loadSkillData();
    } catch (err) {
      console.error(err);
    }
  };

  const toggleTopic = async (topicId, completed) => {
    try {
      await api.patch(`/topics/${topicId}`, { completed });
      await loadSkillData();
      
      // Check if all topics are now completed
      const updatedSkill = await api.get(`/skills/${id}`);
      const topicsList = updatedSkill.data.topics || [];
      const allCompleted = topicsList.length > 0 && topicsList.every(t => t.completed);
      
      if (allCompleted) {
        // Show achievement notification
        alert(`🎉 Congratulations! You've completed all topics in "${updatedSkill.data.name}"!\n\nSkill Mastered! Keep up the excellent work!`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteTopic = async (topicId) => {
    if (!confirm('Delete this topic?')) return;
    try {
      await api.delete(`/topics/${topicId}`);
      loadSkillData();
    } catch (err) {
      console.error(err);
    }
  };

  const addLog = async () => {
    if (!logMinutes || isNaN(logMinutes) || logMinutes <= 0) {
      alert('Please enter valid minutes');
      return;
    }
    try {
      await api.post('/time-logs', {
        category: skill.name,
        minutes: parseInt(logMinutes),
        date: new Date().toISOString().split('T')[0]
      });
      setShowLogModal(false);
      setLogMinutes('');
      loadSkillData();
    } catch (err) {
      console.error(err);
      alert('Failed to log time');
    }
  };

  useEffect(() => {
    if (id) {
      loadSkillData();
    }
  }, [id]);

  const loadSkillData = async () => {
    try {
      const [skillRes, logsRes] = await Promise.all([
        api.get(`/skills/${id}`),
        api.get(`/skills/${id}/history`)
      ]);
      setSkill(skillRes.data);
      setHistory(logsRes.data);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const deleteSession = async (logId) => {
    if (!confirm('Delete this session?')) return;
    try {
      await api.delete(`/time-logs/${logId}`);
      loadSkillData();
    } catch (err) {
      console.error(err);
      alert('Failed to delete session');
    }
  };

  const aggregatedHistory = useMemo(() => {
    const agg = {};
    history.forEach(log => {
      const d = log.date;
      if (!agg[d]) agg[d] = 0;
      agg[d] += log.minutes;
    });
    return Object.entries(agg)
      .sort((a, b) => new Date(a[0]) - new Date(b[0]))
      .map(([date, minutes]) => ({ date, minutes }));
  }, [history]);

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-400">Loading skill data...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (!skill) {
    return (
      <Layout>
        <div className="text-center py-12">
          <p className="text-gray-400">Skill not found</p>
          <button onClick={() => router.push('/skills')} className="mt-4 btn-primary">
            Back to Skills
          </button>
        </div>
      </Layout>
    );
  }

  const level = Math.floor((skill?.totalHours || 0) / 10) + 1;
  const topicsList = skill.topics || [];
  const totalTopics = topicsList.length;
  const completedTopics = topicsList.filter(t => t.completed).length;
  const progress = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0;

  return (
    <Layout>
      <div className="space-y-6 w-full">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/skills')}
            className="text-gray-400 hover:text-white transition-colors"
          >
            ← Back
          </button>
          <div className="flex-1 flex items-center gap-4">
            <h1 className="text-4xl font-bold">{skill.name}</h1>
            {skill.locked && <span className="text-yellow-400">🔒</span>}
          </div>
          <button
            onClick={() => setShowLogModal(true)}
            className="btn-primary py-2 px-6 shadow-lg shadow-purple-500/30"
          >
            + Log Time Offline
          </button>
        </div>

        {showLogModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="card max-w-sm w-full">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold">Log Session</h3>
                <button onClick={() => setShowLogModal(false)} className="text-gray-400 hover:text-white">✕</button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Minutes Studied Today</label>
                  <input
                    type="number"
                    value={logMinutes}
                    onChange={(e) => setLogMinutes(e.target.value)}
                    placeholder="e.g. 120"
                    className="input w-full"
                  />
                </div>
                <button onClick={addLog} className="btn-primary w-full py-3">Submit</button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card text-center">
            <p className="text-sm text-gray-400 mb-2">Level</p>
            <p className="text-5xl font-bold text-purple-400">Lv {level}</p>
          </div>
          <div className="card text-center">
            <p className="text-sm text-gray-400 mb-2">Total Hours</p>
            <p className="text-5xl font-bold text-blue-400">{skill.totalHours.toFixed(1)}h</p>
          </div>
          <div className="card text-center">
            <p className="text-sm text-gray-400 mb-2">This Week</p>
            <p className="text-5xl font-bold text-green-400">{skill.weekHours.toFixed(1)}h</p>
            <p className="text-xs text-gray-500 mt-2">Goal: {skill.weeklyGoal}h</p>
          </div>
        </div>

        <div className="card">
          <h2 className="text-2xl font-bold mb-4">Topic Progress</h2>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden mb-3 border border-white/5">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(progress, 100)}%` }}
              className={`h-full ${progress >= 100 ? 'bg-green-500' : 'bg-gradient-to-r from-purple-600 to-blue-600'}`}
            />
          </div>
          <p className="text-sm font-bold text-gray-400 tracking-wider">
            {progress >= 100 && totalTopics > 0 ? '✅ All Topics Completed!' : `${completedTopics} / ${totalTopics} Topics Finished (${Math.round(progress)}%)`}
          </p>
        </div>

        {/* Topics List Add */}
        <div className="card">
          <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
            <span>📚</span> Topics Tracker
          </h2>
          
          <form onSubmit={addTopic} className="flex gap-3 mb-6">
            <input
              type="text"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder="Add a new topic (e.g. Hooks in React)"
              className="input flex-1 bg-gray-900 focus:bg-gray-800 border border-purple-500/30 font-semibold"
            />
            <button type="submit" className="btn-primary px-8">Add Topic</button>
          </form>

          <div className="space-y-3">
            {topicsList.length > 0 ? topicsList.map((t, i) => (
              <motion.div
                key={t._id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                  t.completed ? 'bg-green-600/10 border-green-500/30' : 'bg-gray-800/40 border-gray-700 hover:border-purple-500/50'
                }`}
              >
                <div className="flex items-center gap-4 flex-1">
                  <button
                    onClick={() => toggleTopic(t._id, !t.completed)}
                    className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                      t.completed ? 'bg-green-500 text-black' : 'bg-gray-700 hover:bg-gray-600'
                    }`}
                  >
                    {t.completed && <span className="font-bold text-sm">✓</span>}
                  </button>
                  <span className={`text-lg font-bold tracking-wide ${t.completed ? 'text-gray-400 line-through' : 'text-gray-100'}`}>
                    {t.topic || t.name}
                  </span>
                </div>
                <button onClick={() => deleteTopic(t._id)} className="text-gray-500 hover:text-red-400 p-2">
                  🗑️
                </button>
              </motion.div>
            )) : (
              <div className="py-6 text-center text-gray-500 font-bold tracking-wider">
                No topics added yet. Break this skill into chunks!
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card">
            <h2 className="text-2xl font-bold mb-6">6-Month Progress</h2>
            <Line
              data={{
                labels: skill.monthlyData.map(m => m.month),
                datasets: [{
                  label: 'Hours',
                  data: skill.monthlyData.map(m => m.hours),
                  borderColor: '#8b5cf6',
                  backgroundColor: 'rgba(139, 92, 246, 0.1)',
                  tension: 0.4,
                  fill: true,
                  pointRadius: 5,
                  pointBackgroundColor: '#8b5cf6',
                  borderWidth: 3
                }]
              }}
              options={{
                responsive: true,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: '#111',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#8b5cf6',
                    borderWidth: 1
                  }
                },
                scales: {
                  x: { grid: { color: '#222' }, ticks: { color: '#888' } },
                  y: { beginAtZero: true, grid: { color: '#222' }, ticks: { color: '#888' } }
                }
              }}
            />
          </div>

          <div className="card">
            <h2 className="text-2xl font-bold mb-6">Daily Activity (Last 30 Days)</h2>
            <Bar
              data={{
                labels: aggregatedHistory.map(h => new Date(h.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
                datasets: [{
                  label: 'Minutes',
                  data: aggregatedHistory.map(h => h.minutes),
                  backgroundColor: 'rgba(139, 92, 246, 0.8)',
                  borderColor: '#8b5cf6',
                  borderWidth: 1
                }]
              }}
              options={{
                responsive: true,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: '#111',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#8b5cf6',
                    borderWidth: 1
                  }
                },
                scales: {
                  x: { grid: { color: '#222' }, ticks: { color: '#888', maxRotation: 45 } },
                  y: { beginAtZero: true, grid: { color: '#222' }, ticks: { color: '#888' } }
                }
              }}
            />
          </div>
        </div>

        <div className="card">
          <h2 className="text-2xl font-bold mb-4">Session History</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {history.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No sessions recorded yet</p>
            ) : (
              history.map((log, i) => (
                <motion.div
                  key={log._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.02 }}
                  className="flex items-center justify-between p-3 bg-gray-800/50 rounded-xl hover:bg-gray-800 transition-colors group"
                >
                  <span className="text-sm text-gray-400">
                    {new Date(log.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-purple-400">{log.minutes} min</span>
                    <button
                      onClick={() => deleteSession(log._id)}
                      className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-300 transition-all text-sm"
                    >
                      🗑️
                    </button>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card text-center">
            <p className="text-xs text-gray-400 mb-1">Avg/Day</p>
            <p className="text-2xl font-bold text-purple-400">
              {history.length > 0 ? (history.reduce((sum, h) => sum + h.minutes, 0) / history.length).toFixed(0) : 0} min
            </p>
          </div>
          <div className="card text-center">
            <p className="text-xs text-gray-400 mb-1">Best Day</p>
            <p className="text-2xl font-bold text-green-400">
              {history.length > 0 ? Math.max(...history.map(h => h.minutes)) : 0} min
            </p>
          </div>
          <div className="card text-center">
            <p className="text-xs text-gray-400 mb-1">Total Sessions</p>
            <p className="text-2xl font-bold text-blue-400">{history.length}</p>
          </div>
          <div className="card text-center">
            <p className="text-xs text-gray-400 mb-1">Category</p>
            <p className="text-2xl font-bold text-yellow-400">{skill.category}</p>
          </div>
        </div>
      </div>
    </Layout>
  );
}
