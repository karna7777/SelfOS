import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api from '../lib/api';
import { motion } from 'framer-motion';
import { Line, Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Filler, Tooltip, Legend } from 'chart.js';
import { BarChart3, Flame, Activity, Target, AlertTriangle, Timer, Calendar, TrendingUp, Award, Zap, Clock, BookOpen, Sprout, CheckCircle2, XCircle, Trophy } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Filler, Tooltip, Legend);

export default function Analytics() {
  const [monthlyData, setMonthlyData] = useState([]);
  const [yearlyData, setYearlyData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState({ currentStreak: 0, longestStreak: 0 });
  const [distractions, setDistractions] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [showDistractionModal, setShowDistractionModal] = useState(false);
  const [distractionForm, setDistractionForm] = useState({ minutes: 5, source: 'Instagram', reason: 'Bored' });
  const [tasks, setTasks] = useState([]);
  const [estimatedHours, setEstimatedHours] = useState(0);
  const [actualHours, setActualHours] = useState(0);
  const [timeEstimation, setTimeEstimation] = useState({
    today: { estimatedHours: 0, actualHours: 0, accuracyRate: 0, status: 'no-data', taskCount: 0, logCount: 0 },
    thisWeek: { estimatedHours: 0, actualHours: 0, accuracyRate: 0, status: 'no-data', taskCount: 0, logCount: 0 },
    allTime: { estimatedHours: 0, actualHours: 0, accuracyRate: 0, status: 'no-data', taskCount: 0, logCount: 0 }
  });
  const [activeTimePeriod, setActiveTimePeriod] = useState('today');
  const [habits, setHabits] = useState([]);
  const [skills, setSkills] = useState([]);
  const [showScoringGuide, setShowScoringGuide] = useState(false);
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    // Load critical data first for fast initial render
    Promise.all([
      api.get('/streak').catch(err => {
        console.error('Streak error:', err);
        return { data: { currentStreak: 0, longestStreak: 0 } };
      }),
      api.get('/tasks').catch(err => {
        console.error('Tasks error:', err);
        return { data: [] };
      }),
      api.get('/time-logs').catch(err => {
        console.error('Time-logs error:', err);
        return { data: [] };
      }),
      api.get('/habits').catch(err => {
        console.error('Habits error:', err);
        return { data: [] };
      }),
      api.get('/skills').catch(err => {
        console.error('Skills error:', err);
        return { data: [] };
      }),
      api.get('/distractions').catch(err => {
        console.error('Distractions error:', err);
        return { data: [] };
      }),
      api.get('/analytics/time-estimation').catch(err => {
        console.error('Time estimation error:', err);
        return { data: { today: {}, thisWeek: {}, allTime: {} } };
      })
    ]).then(([streakRes, tasksRes, timeLogsRes, habitsRes, skillsRes, distractionsRes, timeEstRes]) => {
      // FIX ERROR 2: Safe streak access
      setStreak({
        currentStreak: streakRes.data?.currentStreak || 0,
        longestStreak: streakRes.data?.longestStreak || 0
      });
      
      // FIX ERROR 3, 5, 6: Ensure arrays before using reduce
      const tasksData = Array.isArray(tasksRes.data) ? tasksRes.data : [];
      const timeLogsData = Array.isArray(timeLogsRes.data) ? timeLogsRes.data : [];
      const habitsData = Array.isArray(habitsRes.data) ? habitsRes.data : [];
      const skillsData = Array.isArray(skillsRes.data) ? skillsRes.data : [];
      const distractionsData = Array.isArray(distractionsRes.data) ? distractionsRes.data : [];
      
      setTasks(tasksData);
      setHabits(habitsData);
      setSkills(skillsData);
      setDistractions(distractionsData);
      
      // FIX ERROR 7: Ensure timeEstimation structure is complete
      const timeEstData = timeEstRes.data || {};
      setTimeEstimation({
        today: { estimatedHours: 0, actualHours: 0, accuracyRate: 0, status: 'no-data', taskCount: 0, logCount: 0, ...timeEstData.today },
        thisWeek: { estimatedHours: 0, actualHours: 0, accuracyRate: 0, status: 'no-data', taskCount: 0, logCount: 0, ...timeEstData.thisWeek },
        allTime: { estimatedHours: 0, actualHours: 0, accuracyRate: 0, status: 'no-data', taskCount: 0, logCount: 0, ...timeEstData.allTime }
      });
      
      const totalEstimatedMinutes = tasksData.reduce((sum, task) => {
        return sum + (task.estimatedMinutes || 0);
      }, 0);
      
      const totalActualMinutes = timeLogsData.reduce((sum, log) => sum + (log.minutes || 0), 0);
      
      setEstimatedHours(totalEstimatedMinutes / 60);
      setActualHours(totalActualMinutes / 60);
      
      // Remove loading screen - show page with available data
      setLoading(false);
      
      // Load heavy analytics data in background
      Promise.all([
        api.get('/analytics/monthly').catch(err => {
          console.error('Monthly analytics error:', err);
          return { data: [] };
        }),
        api.get('/analytics/yearly').catch(err => {
          console.error('Yearly analytics error:', err);
          return { data: [] };
        }),
        api.get('/milestones').catch(err => {
          console.error('Milestones error:', err);
          return { data: [] };
        })
      ]).then(([monthly, yearly, milestonesRes]) => {
        // Ensure arrays
        setMonthlyData(Array.isArray(monthly.data) ? monthly.data : []);
        setYearlyData(Array.isArray(yearly.data) ? yearly.data : []);
        setMilestones(Array.isArray(milestonesRes.data) ? milestonesRes.data : []);
      });
      
      // Update streak and milestones in background
      api.post('/streak/update').catch(err => console.error('Streak update error:', err.message));
      api.post('/milestones/check').catch(err => console.error('Milestones check error:', err.message));
    }).catch(err => {
      console.error('Analytics load error:', err.message);
      // FIX ERROR 9: Set user-friendly error message
      setApiError('Failed to load analytics data. Please refresh the page.');
      setLoading(false);
    });
  }, []);

  const logDistraction = async () => {
    try {
      await api.post('/distractions', distractionForm);
      setShowDistractionModal(false);
      const { data } = await api.get('/distractions');
      setDistractions(Array.isArray(data) ? data : []);
      setDistractionForm({ minutes: 5, source: 'Instagram', reason: 'Bored' });
    } catch (err) {
      console.error('Failed to log distraction:', err.message);
      alert(err.response?.data?.error || 'Failed to log distraction');
    }
  };

  // FIX ERROR 3: Safe distraction calculation
  const totalDistractionMinutes = Array.isArray(distractions) 
    ? distractions.reduce((sum, d) => sum + (d.minutes || 0), 0) 
    : 0;
  
  // FIX ERROR 4: Prevent division by zero
  const consistencyPercent = Array.isArray(monthlyData) && monthlyData.length > 0 
    ? Math.round((monthlyData.filter(d => d.score > 0).length / monthlyData.length) * 100) 
    : 0;

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <motion.div
              animate={{ 
                rotate: 360,
                scale: [1, 1.2, 1]
              }}
              transition={{ 
                rotate: { duration: 2, repeat: Infinity, ease: "linear" },
                scale: { duration: 1, repeat: Infinity, ease: "easeInOut" }
              }}
              className="w-20 h-20 border-4 border-purple-500/30 border-t-purple-500 rounded-full mx-auto mb-6"
            />
            <p className="text-xl font-semibold gradient-text">Loading analytics...</p>
            <p className="text-gray-300 mt-2">Crunching your performance data</p>
          </div>
        </div>
      </Layout>
    );
  }

  // FIX ERROR 9: Show API error if exists
  if (apiError) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full">
          <div className="text-center card p-8">
            <AlertTriangle className="w-16 h-16 text-red-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-red-400 mb-4">Error Loading Analytics</h2>
            <p className="text-gray-300 mb-6">{apiError}</p>
            <button 
              onClick={() => window.location.reload()}
              className="btn-primary"
            >
              Refresh Page
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-8 w-full">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        >
          <div>
            <h1 className="text-4xl md:text-5xl font-bold mb-2 drop-shadow-lg">
              <span className="bg-gradient-to-r from-gold-primary via-gold-light to-gold-primary bg-clip-text text-transparent">
                Performance Analytics
              </span>
            </h1>
            <p className="text-sm md:text-lg text-gray-300 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-gold-primary" />
              Track your growth journey
            </p>
          </div>
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="hidden md:block"
          >
            <div className="badge-primary text-lg px-6 py-3">
              <Target className="w-5 h-5 mr-2 inline" /> Data-driven growth
            </div>
          </motion.div>
        </motion.div>

        {/* ─── How Scoring Works (Info Card) ─── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.02 }}
          className="card relative overflow-hidden border-2 border-gold-primary/30"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-gold-primary/10 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10">
            <button
              onClick={() => setShowScoringGuide(!showScoringGuide)}
              className="w-full flex items-center justify-between text-left"
            >
              <h2 className="text-2xl md:text-3xl font-bold flex items-center gap-3">
                <Zap className="w-8 h-8 text-gold-primary" />
                <span className="bg-gradient-to-r from-gold-primary to-gold-light bg-clip-text text-transparent">
                  How Your Growth Score Works
                </span>
              </h2>
              <motion.div
                animate={{ rotate: showScoringGuide ? 180 : 0 }}
                transition={{ duration: 0.3 }}
                className="text-3xl text-gold-primary"
              >
                ▼
              </motion.div>
            </button>

            <motion.div
              initial={false}
              animate={{
                height: showScoringGuide ? 'auto' : 0,
                opacity: showScoringGuide ? 1 : 0,
                marginTop: showScoringGuide ? 24 : 0
              }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="overflow-hidden"
            >
              <div className="space-y-6 pt-4 border-t border-gray-700/50">
                {/* Score Formula */}
                <div className="bg-gradient-to-br from-navy-dark to-navy-light p-6 rounded-2xl border border-gold-primary/20">
                  <h3 className="text-xl font-bold text-gold-primary mb-4 flex items-center gap-2">
                    <span>🧮</span> Score Formula
                  </h3>
                  <div className="bg-navy-dark/50 p-4 rounded-xl font-mono text-sm md:text-base text-gray-300 mb-4">
                    <p className="text-center">
                      <span className="text-green-400">Growth Score</span> = 
                      (<span className="text-blue-400">Skill Hours</span> × 0.5) + 
                      (<span className="text-purple-400">Habit %</span> × 0.3) + 
                      (<span className="text-orange-400">Task %</span> × 0.2) - 
                      (<span className="text-red-400">Expired Tasks</span> × 5)
                    </p>
                  </div>
                  <p className="text-sm text-gray-400 text-center">
                    💪 <strong>Higher score = Better productivity!</strong> Aim for 50+ points daily
                  </p>
                </div>

                {/* What Contributes to Score */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Skill Time */}
                  <div className="bg-gradient-to-br from-blue-500/10 to-purple-500/10 p-5 rounded-xl border border-blue-500/20">
                    <div className="flex items-start gap-3 mb-3">
                      <Timer className="w-8 h-8 text-blue-400 flex-shrink-0 mt-1" />
                      <div className="flex-1">
                        <h4 className="font-bold text-blue-400 text-lg mb-1">Skill Study Time (50%)</h4>
                        <p className="text-xs text-gray-400 mb-2">BIGGEST impact on your score!</p>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between text-gray-300">
                        <span>30 minutes</span>
                        <span className="text-green-400 font-bold">= 0.25 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>1 hour</span>
                        <span className="text-green-400 font-bold">= 0.5 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>2 hours</span>
                        <span className="text-green-400 font-bold">= 1.0 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>4 hours</span>
                        <span className="text-green-400 font-bold">= 2.0 pts</span>
                      </div>
                    </div>
                    <div className="mt-3 p-3 bg-blue-500/10 rounded-lg">
                      <p className="text-xs text-blue-300">
                        <CheckCircle2 className="w-4 h-4 inline mr-1" /> <strong>How to earn:</strong> Use the Skill Timer when studying. Go to Skills page → Select skill → Start timer!
                      </p>
                    </div>
                  </div>

                  {/* Habits */}
                  <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 p-5 rounded-xl border border-green-500/20">
                    <div className="flex items-start gap-3 mb-3">
                      <Sprout className="w-8 h-8 text-green-400 flex-shrink-0 mt-1" />
                      <div className="flex-1">
                        <h4 className="font-bold text-green-400 text-lg mb-1">Daily Habits (30%)</h4>
                        <p className="text-xs text-gray-400 mb-2">Complete all habits for max points</p>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between text-gray-300">
                        <span>0% completion</span>
                        <span className="text-red-400 font-bold">= 0 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>50% completion</span>
                        <span className="text-yellow-400 font-bold">= 15 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>80% completion</span>
                        <span className="text-green-400 font-bold">= 24 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>100% completion</span>
                        <span className="text-green-400 font-bold">= 30 pts</span>
                      </div>
                    </div>
                    <div className="mt-3 p-3 bg-green-500/10 rounded-lg">
                      <p className="text-xs text-green-300">
                        <CheckCircle2 className="w-4 h-4 inline mr-1" /> <strong>How to earn:</strong> Create 3-5 daily habits. Mark them complete every day! Quality over quantity.
                      </p>
                    </div>
                  </div>

                  {/* Tasks */}
                  <div className="bg-gradient-to-br from-orange-500/10 to-yellow-500/10 p-5 rounded-xl border border-orange-500/20">
                    <div className="flex items-start gap-3 mb-3">
                      <CheckCircle2 className="w-8 h-8 text-orange-400 flex-shrink-0 mt-1" />
                      <div className="flex-1">
                        <h4 className="font-bold text-orange-400 text-lg mb-1">Task Completion (20%)</h4>
                        <p className="text-xs text-gray-400 mb-2">Finish tasks before deadline</p>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between text-gray-300">
                        <span>0% completion</span>
                        <span className="text-red-400 font-bold">= 0 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>50% completion</span>
                        <span className="text-yellow-400 font-bold">= 10 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>80% completion</span>
                        <span className="text-green-400 font-bold">= 16 pts</span>
                      </div>
                      <div className="flex justify-between text-gray-300">
                        <span>100% completion</span>
                        <span className="text-green-400 font-bold">= 20 pts</span>
                      </div>
                    </div>
                    <div className="mt-3 p-3 bg-red-500/10 rounded-lg">
                      <p className="text-xs text-red-300">
                        <AlertTriangle className="w-4 h-4 inline mr-1" /> <strong>Penalty:</strong> Each expired task = <strong>-5 points</strong>! Better to have fewer tasks and complete them all.
                      </p>
                    </div>
                  </div>

                  {/* Distractions */}
                  <div className="bg-gradient-to-br from-red-500/10 to-rose-500/10 p-5 rounded-xl border border-red-500/20">
                    <div className="flex items-start gap-3 mb-3">
                      <AlertTriangle className="w-8 h-8 text-red-400 flex-shrink-0 mt-1" />
                      <div className="flex-1">
                        <h4 className="font-bold text-red-400 text-lg mb-1">Distractions (Tracked)</h4>
                        <p className="text-xs text-gray-400 mb-2">Does NOT affect score directly</p>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm text-gray-300">
                      <p className="flex items-center gap-2"><BarChart3 className="w-4 h-4" /> Logged for awareness only</p>
                      <p className="flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Helps identify time-wasters</p>
                      <p className="flex items-center gap-2"><Target className="w-4 h-4" /> Reduce over time for better focus</p>
                    </div>
                    <div className="mt-3 p-3 bg-orange-500/10 rounded-lg">
                      <p className="text-xs text-orange-300">
                        <Zap className="w-4 h-4 inline mr-1" /> <strong>Tip:</strong> Log distractions honestly. Awareness is the first step to improvement!
                      </p>
                    </div>
                  </div>
                </div>

                {/* Example Calculation */}
                <div className="bg-gradient-to-br from-navy-dark to-navy-light p-6 rounded-2xl border border-gold-primary/20">
                  <h3 className="text-xl font-bold text-gold-primary mb-4 flex items-center gap-2">
                    <span>📝</span> Example Score Calculation
                  </h3>
                  <div className="space-y-3">
                    <div className="bg-navy-dark/50 p-4 rounded-xl">
                      <p className="text-sm font-semibold text-gray-300 mb-2">Your Day:</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                        <p className="text-gray-400 flex items-center gap-2"><Timer className="w-4 h-4" /> Studied skills: <span className="text-blue-400 font-bold">6 hours</span></p>
                        <p className="text-gray-400 flex items-center gap-2"><Sprout className="w-4 h-4" /> Habits completed: <span className="text-green-400 font-bold">4/5 (80%)</span></p>
                        <p className="text-gray-400 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Tasks completed: <span className="text-orange-400 font-bold">3/4 (75%)</span></p>
                        <p className="text-gray-400 flex items-center gap-2"><XCircle className="w-4 h-4" /> Tasks expired: <span className="text-red-400 font-bold">1 task</span></p>
                      </div>
                    </div>
                    <div className="bg-navy-dark/50 p-4 rounded-xl">
                      <p className="text-sm font-semibold text-gray-300 mb-2">Score Breakdown:</p>
                      <div className="space-y-2 font-mono text-sm">
                        <p className="text-gray-300">Skill Hours: <span className="text-blue-400">6 × 0.5</span> = <span className="text-green-400">3.0</span></p>
                        <p className="text-gray-300">Habit Completion: <span className="text-purple-400">80 × 0.3</span> = <span className="text-green-400">24.0</span></p>
                        <p className="text-gray-300">Task Completion: <span className="text-orange-400">75 × 0.2</span> = <span className="text-green-400">15.0</span></p>
                        <p className="text-gray-300">Expired Penalty: <span className="text-red-400">1 × 5</span> = <span className="text-red-400">-5.0</span></p>
                        <div className="border-t border-gray-600 pt-2 mt-2">
                          <p className="text-lg font-bold text-gold-primary">
                            Total Score: <span className="text-2xl">37.0 points</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tips to Increase Score */}
                <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 p-6 rounded-2xl border border-green-500/30">
                  <h3 className="text-xl font-bold text-green-400 mb-4 flex items-center gap-2">
                    <span>🚀</span> Quick Tips to Boost Your Score
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gold-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-gold-primary font-bold text-sm">1</span>
                        </div>
                        <div>
                          <p className="font-semibold text-gray-200">Study More (Highest Impact!)</p>
                          <p className="text-sm text-gray-400">Use Skill Timer every time. 2 hours = 1 point. 4 hours = 2 points!</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gold-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-gold-primary font-bold text-sm">2</span>
                        </div>
                        <div>
                          <p className="font-semibold text-gray-200">Complete ALL Habits Daily</p>
                          <p className="text-sm text-gray-400">Keep 3-5 habits max. 100% completion = 30 points!</p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gold-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-gold-primary font-bold text-sm">3</span>
                        </div>
                        <div>
                          <p className="font-semibold text-gray-200">Finish Tasks On Time</p>
                          <p className="text-sm text-gray-400">Set realistic deadlines. Each expired task = -5 points!</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gold-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-gold-primary font-bold text-sm">4</span>
                        </div>
                        <div>
                          <p className="font-semibold text-gray-200">Quality Over Quantity</p>
                          <p className="text-sm text-gray-400">Better to complete 2 tasks than have 5 expire!</p>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 p-4 bg-green-500/20 rounded-xl border border-green-500/30">
                    <p className="text-sm text-green-300">
                      <Target className="w-4 h-4 inline mr-1" /> <strong>Daily Goal:</strong> Aim for 50+ points = Excellent productivity! Study 4hrs + 100% habits + 100% tasks = ~52 points
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* ─── Complete Analytics Summary ─── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {/* Streak Stats */}
          <div className="card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-orange-500/10 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center shadow-lg">
                  <Flame className="w-7 h-7 text-orange-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Current Streak</p>
                  <p className="text-3xl font-bold text-orange-400">{streak.currentStreak || 0}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500">Longest: {streak.longestStreak || 0} days</p>
            </div>
          </div>

          {/* Habits Stats */}
          <div className="card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-green-500/10 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center shadow-lg">
                  <Activity className="w-7 h-7 text-green-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Active Habits</p>
                  <p className="text-3xl font-bold text-green-400">{Array.isArray(habits) ? habits.length : 0}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500">Daily tracking habits</p>
            </div>
          </div>

          {/* Skills Stats */}
          <div className="card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-purple-500/10 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center shadow-lg">
                  <Target className="w-7 h-7 text-purple-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Skills</p>
                  <p className="text-3xl font-bold text-purple-400">{Array.isArray(skills) ? skills.length : 0}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500">
                {Array.isArray(skills) ? skills.reduce((sum, s) => sum + (s.totalHours || 0), 0).toFixed(1) : '0.0'}h total
              </p>
            </div>
          </div>

          {/* Distractions Stats */}
          <div className="card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-red-500/10 to-transparent rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center shadow-lg">
                  <AlertTriangle className="w-7 h-7 text-red-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Distractions</p>
                  <p className="text-3xl font-bold text-red-400">{(totalDistractionMinutes / 60).toFixed(1)}h</p>
                </div>
              </div>
              <p className="text-xs text-gray-500">{Array.isArray(distractions) ? distractions.length : 0} sessions logged</p>
            </div>
          </div>
        </motion.div>

        {/* Estimated vs Actual Hours - WITH TIME PERIOD TABS */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-purple-500/10 to-transparent rounded-full blur-3xl" />
          <h2 className="text-3xl font-bold mb-6 flex items-center gap-3 relative z-10">
            <Timer className="w-10 h-10 text-purple-400" />
            <span>Time Estimation Accuracy</span>
          </h2>
          
          {/* Time Period Tabs */}
          <div className="flex gap-3 mb-6 relative z-10">
            {[
              { key: 'today', icon: <BarChart3 className="w-5 h-5" />, label: 'Today' },
              { key: 'thisWeek', icon: <Calendar className="w-5 h-5" />, label: 'This Week' },
              { key: 'allTime', icon: <TrendingUp className="w-5 h-5" />, label: 'All Time' }
            ].map((period) => (
              <button
                key={period.key}
                onClick={() => setActiveTimePeriod(period.key)}
                className={`flex-1 py-3 px-4 rounded-xl font-semibold transition-all ${
                  activeTimePeriod === period.key
                    ? 'bg-gradient-to-r from-gold-primary to-gold-light text-navy-dark shadow-lg'
                    : 'bg-gray-800/50 text-gray-300 hover:bg-gray-700/70 hover:text-white border border-gray-700/50 hover:border-gold-primary/30'
                }`}
              >
                <span className="mr-2">{period.icon}</span>
                {period.label}
              </button>
            ))}
          </div>
          
          {/* Active Period Data */}
          <div className="relative z-10">
            {(() => {
              // FIX ERROR 5, 6, 7: Safe access with defaults
              const data = timeEstimation[activeTimePeriod] || { estimatedHours: 0, actualHours: 0, accuracyRate: 0, status: 'no-data', taskCount: 0, logCount: 0 };
              const safeEstimated = data.estimatedHours || 0;
              const safeActual = data.actualHours || 0;
              const safeAccuracy = data.accuracyRate || 0;
              const safeStatus = data.status || 'no-data';
              const safeTaskCount = data.taskCount || 0;
              const safeLogCount = data.logCount || 0;
              
              const labels = { today: 'Today', thisWeek: 'This Week', allTime: 'All Time' };
              const statusMessages = {
                'over-delivered': (
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Over-delivered!
                  </span>
                ),
                'under-target': (
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" /> Under target
                  </span>
                ),
                'no-data': (
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4" /> No data yet
                  </span>
                )
              };
              
              return (
                <>
                  {/* Period Label */}
                  <p className="text-sm text-gray-400 mb-4">
                    Showing: <strong className="text-gold-primary">{labels[activeTimePeriod]}</strong>
                  </p>
                  
                  {/* Stats Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                    <motion.div
                      key={`estimated-${activeTimePeriod}`}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="text-center p-6 rounded-2xl bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-500/20"
                    >
                      <p className="text-base text-gray-300 mb-2">Estimated Hours</p>
                      <p className="text-5xl font-bold text-blue-400">{safeEstimated.toFixed(1)}h</p>
                      <p className="text-sm text-gray-400 mt-2">{safeTaskCount} tasks</p>
                    </motion.div>
                    
                    <motion.div
                      key={`actual-${activeTimePeriod}`}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="text-center p-6 rounded-2xl bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/20"
                    >
                      <p className="text-base text-gray-300 mb-2">Actual Hours</p>
                      <p className="text-5xl font-bold text-green-400">{safeActual.toFixed(1)}h</p>
                      <p className="text-sm text-gray-400 mt-2">{safeLogCount} sessions</p>
                    </motion.div>
                    
                    <motion.div
                      key={`accuracy-${activeTimePeriod}`}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="text-center p-6 rounded-2xl bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20"
                    >
                      <p className="text-base text-gray-300 mb-2">Accuracy Rate</p>
                      <p className="text-5xl font-bold text-white">
                        {safeAccuracy}%
                      </p>
                      <p className="text-sm text-gray-400 mt-2">
                        {statusMessages[safeStatus] || '📝 No data yet'}
                      </p>
                    </motion.div>
                  </div>
                  
                  {/* Comparison Bar */}
                  <div className="mt-6">
                    <div className="flex justify-between text-base mb-2">
                      <span className="text-blue-400 font-semibold">Estimated: {safeEstimated.toFixed(1)}h</span>
                      <span className="text-green-400 font-semibold">Actual: {safeActual.toFixed(1)}h</span>
                    </div>
                    <div className="relative h-6 bg-gray-800 rounded-full overflow-hidden">
                      <motion.div
                        key={`bar-estimated-${activeTimePeriod}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${(safeEstimated === 0 && safeActual === 0) ? 0 : Math.min((safeEstimated / Math.max(safeEstimated, safeActual)) * 100, 100) || 0}%` }}
                        transition={{ duration: 1.5, delay: 0.3 }}
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-600 to-blue-400 opacity-60"
                      />
                      <motion.div
                        key={`bar-actual-${activeTimePeriod}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${(safeEstimated === 0 && safeActual === 0) ? 0 : Math.min((safeActual / Math.max(safeEstimated, safeActual)) * 100, 100) || 0}%` }}
                        transition={{ duration: 1.5, delay: 0.5 }}
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-green-600 to-green-400 opacity-80"
                      />
                    </div>
                    <p className="text-sm text-gray-400 mt-3 text-center">
                      Visual comparison of planned vs actual study time for {labels[activeTimePeriod].toLowerCase()}
                    </p>
                  </div>
                </>
              );
            })()}
          </div>
        </motion.div>


        <div className="grid grid-cols-1 gap-6">
          {/* 30-Day Growth Score Chart */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-purple-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10">
              <h2 className="text-3xl font-bold mb-8 flex items-center gap-3">
                <TrendingUp className="w-10 h-10 text-purple-400" />
                <span>30-Day Growth Score</span>
              </h2>
              <div className="h-80">
                {Array.isArray(monthlyData) && monthlyData.length > 0 ? (
                  <Bar
                    data={{
                      labels: monthlyData.map(d => new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
                      datasets: [{
                        label: 'Growth Score',
                        data: monthlyData.map(d => d.score || 0),
                        backgroundColor: monthlyData.map(d => {
                          const score = d.score || 0;
                          if (score >= 80) return 'rgba(34, 197, 94, 0.8)'; // Green
                          if (score >= 50) return 'rgba(139, 92, 246, 0.8)'; // Purple
                          return 'rgba(239, 68, 68, 0.8)'; // Red
                        }),
                        borderColor: monthlyData.map(d => {
                          const score = d.score || 0;
                          if (score >= 80) return '#22c55e';
                          if (score >= 50) return '#a855f7';
                          return '#ef4444';
                        }),
                        borderWidth: 2,
                        borderRadius: 8,
                      }]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                        tooltip: {
                          backgroundColor: 'rgba(0, 0, 0, 0.9)',
                          titleColor: '#fff',
                          bodyColor: '#fff',
                          borderColor: '#a855f7',
                          borderWidth: 2,
                          padding: 12,
                          cornerRadius: 8,
                          displayColors: false,
                          callbacks: {
                            label: function(context) {
                              return 'Score: ' + context.parsed.y;
                            }
                          }
                        }
                      },
                      scales: {
                        x: {
                          grid: { color: 'rgba(255,255,255,0.05)' },
                          ticks: { 
                            color: '#888',
                            font: { size: 13 }
                          }
                        },
                        y: {
                          beginAtZero: true,
                          grid: { color: 'rgba(255,255,255,0.05)' },
                          ticks: { 
                            color: '#888',
                            font: { size: 13 }
                          }
                        }
                      }
                    }}
                  />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-gray-400 text-lg">No monthly data available yet</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {/* 12-Month Average Performance */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10">
              <h2 className="text-3xl font-bold mb-8 flex items-center gap-3">
                <span className="text-4xl">📉</span>
                <span>12-Month Average Performance</span>
              </h2>
              <div className="h-80">
                {Array.isArray(yearlyData) && yearlyData.length > 0 ? (
                  <Line
                    data={{
                      labels: yearlyData.map(d => d.month),
                      datasets: [{
                        label: 'Avg Growth Score',
                        data: yearlyData.map(d => d.avgScore || 0),
                        borderColor: '#60a5fa',
                        backgroundColor: 'rgba(96, 165, 250, 0.15)',
                        tension: 0.4,
                        fill: true,
                        pointRadius: 6,
                        pointBackgroundColor: '#60a5fa',
                        pointBorderColor: '#fff',
                        pointBorderWidth: 3,
                        borderWidth: 4,
                      }]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                        tooltip: {
                          backgroundColor: 'rgba(0, 0, 0, 0.9)',
                          titleColor: '#fff',
                          bodyColor: '#fff',
                          borderColor: '#60a5fa',
                          borderWidth: 2,
                          padding: 12,
                          cornerRadius: 8,
                          displayColors: false,
                          callbacks: {
                            label: function(context) {
                              return 'Avg Score: ' + context.parsed.y;
                            }
                          }
                        }
                      },
                      scales: {
                        x: {
                          grid: { color: 'rgba(255,255,255,0.05)' },
                          ticks: { 
                            color: '#888',
                            font: { size: 13 }
                          }
                        },
                        y: {
                          beginAtZero: true,
                          grid: { color: 'rgba(255,255,255,0.05)' },
                          ticks: { 
                            color: '#888',
                            font: { size: 13 }
                          }
                        }
                      }
                    }}
                  />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-gray-400 text-lg">No yearly data available yet</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="card text-center relative overflow-hidden group hover:border-purple-500/50 transition-all duration-300"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-orange-500/20 flex items-center justify-center shadow-lg">
                  <Flame className="w-9 h-9 text-orange-400" />
                </div>
                <p className="text-base text-gray-400 font-semibold uppercase tracking-wider mb-2">Current Streak</p>
                <p className="text-5xl font-bold bg-gradient-to-r from-orange-400 to-red-400 bg-clip-text text-transparent">
                  {streak.currentStreak || 0}
                </p>
                <p className="text-sm text-gray-500 mt-2">days in a row</p>
              </div>
            </motion.div>
          
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="card text-center relative overflow-hidden group hover:border-green-500/50 transition-all duration-300"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-green-500/20 flex items-center justify-center shadow-lg">
                  <Award className="w-9 h-9 text-green-400" />
                </div>
                <p className="text-base text-gray-400 font-semibold uppercase tracking-wider mb-2">Longest Streak</p>
                <p className="text-5xl font-bold bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
                  {streak.longestStreak || 0}
                </p>
                <p className="text-sm text-gray-500 mt-2">personal best</p>
              </div>
            </motion.div>
          
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="card text-center relative overflow-hidden group hover:border-blue-500/50 transition-all duration-300"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-blue-500/20 flex items-center justify-center shadow-lg">
                  <BarChart3 className="w-9 h-9 text-blue-400" />
                </div>
                <p className="text-base text-gray-400 font-semibold uppercase tracking-wider mb-2">Consistency</p>
                <p className="text-5xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
                  {consistencyPercent}%
                </p>
                <p className="text-sm text-gray-500 mt-2">last 30 days</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="card text-center relative overflow-hidden group hover:border-pink-500/50 transition-all duration-300 cursor-pointer"
              onClick={() => setShowDistractionModal(true)}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-pink-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-pink-500/20 flex items-center justify-center shadow-lg">
                  <AlertTriangle className="w-9 h-9 text-pink-400" />
                </div>
                <p className="text-base text-gray-400 font-semibold uppercase tracking-wider mb-2">Time Wasted</p>
                <p className="text-5xl font-bold bg-gradient-to-r from-pink-400 to-rose-400 bg-clip-text text-transparent">
                  {totalDistractionMinutes}
                </p>
                <p className="text-sm text-gray-500 mt-2">minutes (30 days) - Click to log</p>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Milestones Section */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-yellow-500/10 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold mb-8 flex items-center gap-3">
              <Trophy className="w-10 h-10 text-yellow-400" />
              <span>Milestones & Achievements</span>
            </h2>
            {!Array.isArray(milestones) || milestones.length === 0 ? (
              <div className="text-center py-12">
                <motion.div
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="text-6xl mb-4"
                >
                  🎯
                </motion.div>
                <p className="text-gray-400 text-lg">No milestones unlocked yet</p>
                <p className="text-gray-500 mt-2 text-base">Keep grinding to unlock badges!</p>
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
                    <div className="text-6xl mb-3">{milestone.icon || '🏅'}</div>
                    <h3 className="text-xl font-bold text-yellow-400 mb-2">{milestone.badge || 'Unknown Badge'}</h3>
                    <p className="text-base text-gray-400 mb-3">{milestone.description || 'No description'}</p>
                    <p className="text-sm text-gray-500">
                      Unlocked {milestone.unlockedAt ? new Date(milestone.unlockedAt).toLocaleDateString() : 'Unknown date'}
                    </p>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Distraction Log Modal */}
      {showDistractionModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card max-w-md w-full relative"
          >
            <button
              onClick={() => setShowDistractionModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white text-2xl"
            >
              ✕
            </button>
            <h3 className="text-2xl font-bold mb-6 gradient-text">Log Distraction</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-300">Duration (minutes)</label>
                <input
                  type="number"
                  value={distractionForm.minutes}
                  onChange={(e) => setDistractionForm({ ...distractionForm, minutes: parseInt(e.target.value) || 0 })}
                  className="input"
                  min="1"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-300">Source</label>
                <select
                  value={distractionForm.source}
                  onChange={(e) => setDistractionForm({ ...distractionForm, source: e.target.value })}
                  className="input"
                >
                  <option value="Instagram">Instagram</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Reddit">Reddit</option>
                  <option value="Twitter">Twitter</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-300">Reason</label>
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
              <button onClick={logDistraction} className="w-full btn-primary">
                Log Distraction
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </Layout>
  );
}
