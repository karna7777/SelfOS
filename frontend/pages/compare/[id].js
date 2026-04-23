import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../components/Layout';
import api from '../../lib/api';
import { motion } from 'framer-motion';

export default function CompareFriend() {
  const router = useRouter();
  const { id } = router.query;
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api.get(`/friends/compare/${id}`)
      .then(({ data }) => {
        setComparison(data);
      })
      .catch((err) => {
        console.error('Failed to load comparison:', err);
        setError('Could not load comparison data. Your friend may not have shared their stats.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <Layout title="Compare">
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-gold-primary/30 border-t-gold-primary rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-400 text-lg">Loading comparison...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error || !comparison) {
    return (
      <Layout title="Compare">
        <div className="max-w-2xl mx-auto text-center py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="text-6xl mb-6">🤝</div>
            <h1 className="text-3xl font-bold mb-4 text-gray-200">
              Comparison Unavailable
            </h1>
            <p className="text-gray-400 text-lg mb-8">
              {error || 'No comparison data is available for this friend yet. Both of you need to log activity first.'}
            </p>
            <button
              onClick={() => router.push('/friends')}
              className="btn-primary px-8 py-3 text-lg"
            >
              ← Back to Friends
            </button>
          </motion.div>
        </div>
      </Layout>
    );
  }

  const you = comparison.user || {};
  const friend = comparison.friend || {};
  const friendName = friend.name || 'Friend';

  const statCards = [
    {
      label: 'Study Hours',
      yours: Number(you.totalHours || 0).toFixed(1),
      theirs: Number(friend.totalHours || 0).toFixed(1),
      icon: '⏱️',
      unit: 'h',
    },
    {
      label: 'Current Streak',
      yours: you.streak || 0,
      theirs: friend.streak || 0,
      icon: '🔥',
      unit: ' days',
    },
    {
      label: 'Tasks Completed',
      yours: you.completedTasks || 0,
      theirs: friend.completedTasks || 0,
      icon: '✅',
      unit: '',
    },
    {
      label: 'Skills Active',
      yours: you.skillsCount || 0,
      theirs: friend.skillsCount || 0,
      icon: '🎯',
      unit: '',
    },
    {
      label: 'Habits Active',
      yours: you.habitsCount || 0,
      theirs: friend.habitsCount || 0,
      icon: '🌱',
      unit: '',
    },
  ];

  return (
    <Layout title={`Compare with ${friendName}`}>
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <button
            onClick={() => router.push('/friends')}
            className="text-gray-400 hover:text-white transition-colors mb-6 inline-block"
          >
            ← Back to Friends
          </button>
          <h1 className="text-4xl md:text-5xl font-bold mb-3">
            <span className="gradient-text">Grow Together</span>
          </h1>
          <p className="text-gray-400 text-lg">
            You vs <span className="text-gold-primary font-semibold">{friendName}</span>
          </p>
        </motion.div>

        {/* VS Banner */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="card flex items-center justify-center gap-8 py-8"
        >
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-primary to-gold-light flex items-center justify-center text-2xl font-bold text-navy-deep shadow-lg mx-auto mb-2">
              You
            </div>
            <p className="text-sm text-gray-400">Your stats</p>
          </div>
          <div className="text-5xl font-black text-gold-primary animate-pulse">VS</div>
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-2xl font-bold text-white shadow-lg mx-auto mb-2">
              {friendName.charAt(0).toUpperCase()}
            </div>
            <p className="text-sm text-gray-400">{friendName}</p>
          </div>
        </motion.div>

        {/* Stat Comparison Cards */}
        <div className="space-y-4">
          {statCards.map((stat, i) => {
            const yoursNum = parseFloat(stat.yours) || 0;
            const theirsNum = parseFloat(stat.theirs) || 0;
            const total = yoursNum + theirsNum;
            const yoursPercent = total > 0 ? (yoursNum / total) * 100 : 50;
            const winning = yoursNum > theirsNum;
            const tied = yoursNum === theirsNum;

            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.08 }}
                className="card"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm text-gray-400 font-semibold uppercase tracking-wider">
                    {stat.icon} {stat.label}
                  </span>
                  {!tied && (
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                      winning ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      {winning ? '🏆 You lead' : '😤 Catch up!'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-2xl font-bold text-gold-primary w-24 text-right">
                    {stat.yours}{stat.unit}
                  </span>
                  <div className="flex-1 h-4 bg-gray-800 rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-gradient-to-r from-gold-primary to-gold-light transition-all duration-700 rounded-l-full"
                      style={{ width: `${yoursPercent}%` }}
                    />
                    <div
                      className="h-full bg-gradient-to-l from-purple-500 to-blue-500 transition-all duration-700 rounded-r-full"
                      style={{ width: `${100 - yoursPercent}%` }}
                    />
                  </div>
                  <span className="text-2xl font-bold text-purple-400 w-24">
                    {stat.theirs}{stat.unit}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </Layout>
  );
}
