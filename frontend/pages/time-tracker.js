import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api from '../lib/api';
import { motion } from 'framer-motion';

export default function TimeTracker() {
  const [skills, setSkills] = useState([]);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [offlineHours, setOfflineHours] = useState('');
  const [isNightTime, setIsNightTime] = useState(false);
  
  // Local state for date selection and entries (no timer context needed)
  const [currentDate, setCurrentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [entries, setEntries] = useState({});
  const [showDistractionModal, setShowDistractionModal] = useState(false);
  const [distractionForm, setDistractionForm] = useState({ minutes: 5, source: 'Instagram', reason: 'Bored' });
  const [showAllDays, setShowAllDays] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState(null);

  const loadData = async () => {
    try {
      const [skillsRes, logsRes] = await Promise.all([
        api.get('/skills'),
        api.get('/time-logs')
      ]);
      const loadedSkills = skillsRes.data;
      setSkills(loadedSkills);
      
      const newEntries = {};
      logsRes.data.forEach(log => {
        const d = log.date;
        if (!newEntries[d]) newEntries[d] = {};
        const skillObj = loadedSkills.find(s => s.name === log.category);
        const skillId = skillObj ? skillObj._id : 'self_default';
        
        if (!newEntries[d][skillId]) {
           newEntries[d][skillId] = { seconds: 0 };
        }
        newEntries[d][skillId].seconds += log.minutes * 60;
      });
      setEntries(newEntries);
    } catch (err) {
      console.error('Failed to load data:', err.message);
    }
  };

  const addOfflineHours = async () => {
    const hours = parseFloat(offlineHours);
    if (isNaN(hours) || hours <= 0) {
      alert('Please enter valid hours');
      return;
    }
    const minutes = Math.round(hours * 60);

    try {
      await api.post('/time-logs', {
        category: selectedSkill ? skills.find(s => s._id === selectedSkill)?.name || 'General Study' : 'General Study',
        minutes: minutes,
        date: currentDate
      });
      setShowOfflineModal(false);
      setOfflineHours('');
      loadData();
    } catch (err) {
      console.error('Failed to log time:', err.message);
      alert('Failed to log time');
    }
  };

  const addDistraction = async () => {
    try {
      await api.post('/distractions', distractionForm);
      setShowDistractionModal(false);
      setDistractionForm({ minutes: 5, source: 'Instagram', reason: 'Bored' });
      alert('Distraction logged successfully! View details in Analytics.');
    } catch (err) {
      console.error('Failed to log distraction:', err.message);
      alert(err.response?.data?.error || 'Failed to log distraction');
    }
  };

  // Night time check (11 PM to 4 AM)
  useEffect(() => {
    const checkNightTime = () => {
      const hour = new Date().getHours();
      setIsNightTime(hour >= 23 || hour < 4);
    };
    checkNightTime();
    const interval = setInterval(checkNightTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Load entries and skills from API
  useEffect(() => {
    loadData();
  }, []);

  const formatTime = (seconds) => {
    const s = Number(seconds);
    if (isNaN(s)) return '00:00:00';
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h.toString().padStart(2, '0')}:${m
      .toString()
      .padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const formatHours = (seconds) => {
    const s = Number(seconds);
    if (isNaN(s)) return '0m';
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const getSkillName = (id) => {
    if (id === 'self_default') return 'Self / General Study';
    return skills.find((s) => s._id === id)?.name || 'Deleted Skill';
  };

  const getTotalForSkill = (skillId, date = currentDate) => {
    const dateEntries = entries?.[date] || {};
    const entry = dateEntries[skillId];
    const seconds = typeof entry === 'number' ? entry : (entry?.seconds || 0);
    return Number(seconds || 0);
  };

  const getDayTotal = (date) => {
    const dateEntries = entries?.[date] || {};
    let total = Object.values(dateEntries).reduce((sum, val) => {
      const seconds = typeof val === 'number' ? val : (val?.seconds || 0);
      return sum + Number(seconds || 0);
    }, 0);
    return Number(total || 0);
  };

  const totalTodaySeconds = getDayTotal(currentDate);

  // Generate last 30 days
  const last30Days = [];
  for (let i = 0; i < 30; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    last30Days.push(date.toISOString().split('T')[0]);
  }
  
  const today = new Date().toISOString().split('T')[0];
  const daysWithEntries = last30Days.filter(date => {
    return date === today || getDayTotal(date) > 0;
  });

  // Use filtered days or fallback to last 7/30 days if none
  const displayDays = daysWithEntries.length > 0 
    ? (showAllDays ? daysWithEntries : daysWithEntries.slice(0, 7))
    : (showAllDays ? last30Days : last30Days.slice(0, 7));

  return (
    <Layout>
      {/* Night Time Warning */}
      {isNightTime && (
        <div className="fixed top-20 left-0 right-0 z-50 bg-amber-500/20 border-b border-amber-500/50 backdrop-blur-sm">
          <div className="max-w-[1920px] mx-auto px-4 py-2 flex items-center justify-center gap-2 text-amber-400 text-sm font-semibold">
            <span>🌙</span>
            <span>Night Mode Active (11 PM - 4 AM)</span>
          </div>
        </div>
      )}
      {/* Offline Hours Modal */}
      {showOfflineModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card max-w-md w-full">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-100">Log Study Hours</h2>
              <button
                onClick={() => setShowOfflineModal(false)}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400"
              >
                ✕
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Select Skill (Optional)</label>
                <select
                  value={selectedSkill || ''}
                  onChange={(e) => setSelectedSkill(e.target.value)}
                  className="input mb-4"
                >
                  <option value="">General Study</option>
                  {skills.map((s) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Hours Studied on {currentDate === new Date().toISOString().split('T')[0] ? 'Today' : currentDate}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={offlineHours}
                  onChange={(e) => setOfflineHours(e.target.value)}
                  placeholder="Enter hours (e.g., 2.5)"
                  className="input"
                />
              </div>
              <button
                onClick={addOfflineHours}
                className="w-full py-4 bg-gradient-to-r from-emerald-500 to-green-500 text-white rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition-all"
              >
                Log {offlineHours || 0}h to Today
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Distraction Log Modal */}
      {showDistractionModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card max-w-md w-full">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-100">Log Distractions</h2>
              <button
                onClick={() => setShowDistractionModal(false)}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400"
              >
                ✕
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Duration (minutes)</label>
                <input
                  type="number"
                  value={distractionForm.minutes}
                  onChange={(e) => setDistractionForm({ ...distractionForm, minutes: parseInt(e.target.value) || 0 })}
                  className="input mb-4"
                  min="1"
                />
                <label className="block text-sm font-medium text-gray-300 mb-2">Source</label>
                <select
                  value={distractionForm.source}
                  onChange={(e) => setDistractionForm({ ...distractionForm, source: e.target.value })}
                  className="input mb-4"
                >
                  <option value="Instagram">Instagram</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Reddit">Reddit</option>
                  <option value="Twitter">Twitter</option>
                  <option value="Other">Other</option>
                </select>
                <label className="block text-sm font-medium text-gray-300 mb-2">Reason</label>
                <select
                  value={distractionForm.reason}
                  onChange={(e) => setDistractionForm({ ...distractionForm, reason: e.target.value })}
                  className="input"
                >
                  <option value="Bored">Bored</option>
                  <option value="Tired">Tired</option>
                  <option value="Avoiding hard topic">Avoiding hard topic</option>
                  <option value="Just checking">Just checking</option>
                  <option value="Procrastinating">Procrastinating</option>
                </select>
              </div>
              <button
                onClick={addDistraction}
                className="w-full py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition-all"
              >
                Log Distraction
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="space-y-8 w-full">
        {/* Header - Premium */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-center md:justify-between gap-6"
        >
          <div>
            <h1 className="text-5xl md:text-6xl font-bold mb-3">
              <span className="bg-gradient-to-r from-gold-primary via-gold-light to-gold-primary bg-clip-text text-transparent">
                Time Tracker
              </span>
            </h1>
            <p className="text-base text-gray-200 flex items-center gap-2 font-medium">
              <span className="text-2xl">⏱️</span>
              Track your daily study time for each skill.
            </p>
          </div>
          
          {/* Date Navigator - Premium */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                const prev = new Date(currentDate);
                prev.setDate(prev.getDate() - 1);
                setCurrentDate(prev.toISOString().split('T')[0]);
              }}
              className="px-4 py-3 rounded-xl bg-gold-primary/10 hover:bg-gold-primary/20 text-gold-primary border border-gold-primary/30 transition-all duration-300 font-semibold"
            >
              ←
            </button>
            <button
              onClick={() => setShowOfflineModal(true)}
              className="px-4 py-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 transition-all duration-300 font-semibold text-sm"
              title="Log study hours"
            >
              + Log Study
            </button>
            <button
              onClick={() => setShowDistractionModal(true)}
              className="px-4 py-3 rounded-xl bg-pink-500/20 hover:bg-pink-500/30 text-pink-400 border border-pink-500/30 transition-all duration-300 font-semibold text-sm"
              title="Log distractions"
            >
              + Log Distractions
            </button>
            <div className="px-5 py-3 rounded-xl bg-navy-rich/60 border border-gold-primary/30 backdrop-blur-sm shadow-inner">
              <input
                type="date"
                value={currentDate}
                max={new Date().toISOString().split('T')[0]}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val <= new Date().toISOString().split('T')[0]) {
                    setCurrentDate(val);
                  }
                }}
                className="bg-transparent text-gray-100 font-bold text-center focus:outline-none placeholder:text-gray-400"
              />
            </div>
            <button
              onClick={() => {
                const next = new Date(currentDate);
                next.setDate(next.getDate() + 1);
                if (next <= new Date()) {
                  setCurrentDate(next.toISOString().split('T')[0]);
                }
              }}
              disabled={currentDate >= new Date().toISOString().split('T')[0]}
              className="px-4 py-3 rounded-xl bg-gold-primary/10 hover:bg-gold-primary/20 text-gold-primary border border-gold-primary/30 transition-all duration-300 font-semibold disabled:opacity-40"
            >
              →
            </button>
          </div>
          
          {/* Total Hours Card - Premium */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 200 }}
            className="card relative overflow-hidden min-w-[220px] text-center !bg-navy-rich/40 border-gold-primary/40 shadow-xl"
          >
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-gradient-to-br from-gold-primary/20 to-transparent rounded-full blur-3xl" />
            <div className="absolute -bottom-12 -left-12 w-32 h-32 bg-gradient-to-tr from-accent-sapphire/15 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10 py-6">
              <p className="text-sm uppercase tracking-wider text-gray-100 font-bold mb-3 drop-shadow-md">Daily Total</p>
              <div className="text-5xl font-bold bg-gradient-to-r from-gold-primary to-gold-light bg-clip-text text-transparent mb-2 drop-shadow-lg">
                {formatHours(totalTodaySeconds)}
              </div>
              <p className="text-sm font-bold text-gray-200 uppercase tracking-widest bg-gold-primary/10 py-1 rounded-lg">
                {currentDate === new Date().toISOString().split('T')[0] ? '📅 Today' : currentDate}
              </p>
            </div>
          </motion.div>
        </motion.div>

        {/* Daily Time Log - Premium */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card relative overflow-hidden !bg-navy-rich/20 border-white/5 shadow-2xl"
        >
          <div className="absolute -top-32 -right-32 w-64 h-64 bg-gradient-to-br from-accent-sapphire/15 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-bold flex items-center gap-3">
                <span className="text-4xl drop-shadow-md">📊</span>
                <span className="gradient-text">Daily Time Log</span>
              </h2>
              {daysWithEntries.length > 7 && (
                <button
                  onClick={() => setShowAllDays(!showAllDays)}
                  className="text-sm text-gold-primary hover:text-gold-light font-black uppercase tracking-widest transition-colors duration-300"
                >
                  {showAllDays ? '← Less' : 'More →'}
                </button>
              )}
            </div>
            
            {/* Table Header */}
            <div className="grid grid-cols-[120px_1fr_80px] gap-3 text-sm text-gray-100 uppercase tracking-wider font-black pb-4 border-b border-gold-primary/30 mb-6 drop-shadow-sm">
              <div>Date</div>
              <div className="text-right">Time</div>
              <div className="text-right">Status</div>
              <div></div>
            </div>

            {/* Day Rows */}
            <div className="space-y-3 max-h-96 overflow-y-auto pr-2 custom-scrollbar">
              {displayDays.map((date, i) => {
                const dayTotal = getDayTotal(date);
                const dateEntries = entries[date] || {};
                
                // Collect skill names + self
                const skillsWithTime = skills
                  .map(s => {
                    const entry = dateEntries[s._id];
                    const time = entry ? (typeof entry === 'number' ? entry : entry.seconds || 0) : 0;
                    return { name: s.name, time };
                  })
                  .filter(s => s.time > 0);
                  
                const selfEntry = dateEntries['self_default'];
                const selfTime = selfEntry ? (typeof selfEntry === 'number' ? selfEntry : selfEntry.seconds || 0) : 0;
                if (selfTime > 0) {
                  skillsWithTime.push({ name: 'General', time: selfTime });
                }

                const isToday = date === new Date().toISOString().split('T')[0];
                const isSelected = date === currentDate;
                
                return (
                  <motion.div
                    key={date}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.02 }}
                    onClick={() => setCurrentDate(date)}
                    className={`grid grid-cols-[120px_1fr_80px] gap-3 p-5 rounded-2xl cursor-pointer transition-all duration-300 ${
                      isSelected 
                        ? 'bg-gold-primary/20 border-2 border-gold-primary/70 shadow-[0_10px_30px_rgba(212,175,55,0.15)] scale-[1.01]' 
                        : isToday
                        ? 'bg-navy-rich/60 border border-gold-primary/40 hover:bg-navy-rich/80'
                        : 'bg-navy-rich/30 border border-white/5 hover:bg-navy-rich/50 hover:border-gold-primary/30'
                    }`}
                  >
                    {/* Date */}
                    <div className="flex flex-col justify-center">
                      <span className={`text-base font-black tracking-wide transition-colors ${isToday ? 'text-accent-emerald' : isSelected ? 'text-gold-primary' : 'text-gray-100'}`}>
                        {new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                      <span className={`text-xs uppercase font-bold tracking-wider transition-colors ${isToday ? 'text-accent-emerald/80' : 'text-gray-400'}`}>
                        {new Date(date).toLocaleDateString('en-US', { weekday: 'long' })}
                      </span>
                    </div>
                    
                    {/* Total Time */}
                    <div className="text-right flex items-center justify-end">
                      <span className={`text-xl font-black tabular-nums transition-colors ${dayTotal > 0 ? 'text-gold-primary' : 'text-gray-500'}`}>
                        {formatHours(dayTotal)}
                      </span>
                    </div>
                    
                    {/* Status Badge */}
                    <div className="text-right flex items-center justify-end">
                      {dayTotal > 0 ? (
                        <span className="text-xs px-3 py-1.5 bg-accent-emerald/20 text-accent-emerald rounded-lg font-black uppercase tracking-widest border border-accent-emerald/30 shadow-sm">
                          ✓ ACTIVE
                        </span>
                      ) : (
                        <span className="text-xs px-3 py-1.5 bg-white/5 text-gray-500 rounded-lg font-black uppercase tracking-widest border border-white/5">
                          —
                        </span>
                      )}
                    </div>
                    
                    {/* Indicator */}
                    <div className="flex items-center justify-end">
                      {isSelected && (
                        <motion.span
                          layoutId="active-indicator"
                          className="w-2.5 h-2.5 rounded-full bg-gold-primary shadow-[0_0_10px_rgba(212,175,55,0.8)] animate-pulse"
                        />
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Summary Footer */}
            <div className="mt-8 pt-6 border-t border-gold-primary/30 flex justify-between items-center">
              <span className="text-sm text-gray-200 font-bold uppercase tracking-wider">
                Last {displayDays.length} days Performance
              </span>
              <div className="flex flex-col items-end">
                <span className="text-sm text-gray-400 font-bold uppercase tracking-widest mb-1">Cumulative Time</span>
                <span className="text-3xl text-gold-primary font-black drop-shadow-lg tabular-nums">
                  {formatHours(displayDays.reduce((sum, d) => sum + getDayTotal(d), 0))}
                </span>
              </div>
            </div>
          </div>
        </motion.div>


      </div>
    </Layout>
  );
}
