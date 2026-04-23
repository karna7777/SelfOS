import { useEffect, useMemo, useState } from 'react';
import Layout from '../components/Layout';
import { motion } from 'framer-motion';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Tooltip,
} from 'chart.js';
import { Calendar, Lightbulb, Target, CheckCircle2, AlertTriangle, TrendingUp, Flame, Dumbbell, Zap, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler, Tooltip);

const STUDY_STORAGE_KEY = 'STUDY_SESSIONS_V1';
const EXAM_STORAGE_KEY = 'EXAM_PREP_DATA_V1';
const DISTRACTION_KEY = 'DAILY_DISTRACTIONS_V1';

// Weekly Motivational Quotes
const MOTIVATIONAL_QUOTES = [
  {
    text: "The expert in anything was once a beginner.",
    author: "Unknown",
    lesson: "Progress starts with the first step. Every master was once a student."
  },
  {
    text: "Success is not final, failure is not fatal: it is the courage to continue that counts.",
    author: "Winston Churchill",
    lesson: "Consistency beats perfection. Keep showing up, even when it's hard."
  },
  {
    text: "The only way to do great work is to love what you do.",
    author: "Steve Jobs",
    lesson: "Find purpose in your studies. Passion transforms hours into breakthroughs."
  },
  {
    text: "What lies behind us and what lies before us are tiny matters compared to what lies within us.",
    author: "Ralph Waldo Emerson",
    lesson: "Your potential is inside you. Believe in your ability to grow and transform."
  },
  {
    text: "A journey of a thousand miles begins with a single step.",
    author: "Lao Tzu",
    lesson: "Don't be overwhelmed by the end goal. Focus on today's effort."
  },
  {
    text: "The mind is everything. What you think you become.",
    author: "Buddha",
    lesson: "Your mindset shapes your reality. Think growth, become growth."
  },
  {
    text: "It always seems impossible until it's done.",
    author: "Nelson Mandela",
    lesson: "Difficult goals are possible. Persistence turns impossible into inevitable."
  }
];

export default function Dashboard() {
  const { user } = useAuth();
  const [studySessions, setStudySessions] = useState([]);
  const [exams, setExams] = useState([]);
  const [weeklyQuote, setWeeklyQuote] = useState(null);
  const [distractions, setDistractions] = useState({});
  const [timeRange, setTimeRange] = useState('week'); // week, month, year, all
  
  // New: habits and tasks for performance score
  const [habits, setHabits] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [habitHistory, setHabitHistory] = useState({});
  const [dashboardStats, setDashboardStats] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    // Load study sessions from API
    api.get('/time-logs').then(({ data }) => {
      if (Array.isArray(data)) {
        const mappedSessions = data.map(log => ({
          date: log.date,
          hours: log.minutes / 60
        }));
        setStudySessions(mappedSessions);
      }
    }).catch(err => {
      console.error('Failed to fetch study sessions', err);
    });

    // Load exams from API
    api.get('/exams').then(({ data }) => {
      if (Array.isArray(data)) {
        setExams(data);
      }
    }).catch(err => {
      console.error('Failed to fetch exams', err);
      setExams([]);
    });

    // Get weekly quote based on current week number
    const today = new Date();
    const weekNumber = Math.floor((today.getDate() - today.getDay() + 6) / 7) % MOTIVATIONAL_QUOTES.length;
    setWeeklyQuote(MOTIVATIONAL_QUOTES[Math.max(0, weekNumber)]);

    // Load distractions from API
    api.get('/distractions').then(({ data }) => {
      // Convert array to object grouped by date for compatibility
      const distractionsByDate = {};
      if (Array.isArray(data)) {
        data.forEach(d => {
          if (!distractionsByDate[d.date]) {
            distractionsByDate[d.date] = [];
          }
          distractionsByDate[d.date].push(d);
        });
      }
      setDistractions(distractionsByDate);
    }).catch(err => {
      console.error('Failed to fetch distractions', err);
      setDistractions({});
    });
    
    // Load habits and tasks for performance - with proper error handling
    const loadData = async () => {
      try {
        const [habitsRes, tasksRes, habitHistoryRes] = await Promise.all([
          api.get('/habits'),
          api.get('/tasks'),
          api.get('/habits/history?days=30')
        ]);
        
        if (Array.isArray(habitsRes.data)) {
          setHabits(habitsRes.data);
          console.log('Loaded habits:', habitsRes.data.length);
        }
        
        if (Array.isArray(tasksRes.data)) {
          setTasks(tasksRes.data);
          console.log('Loaded tasks:', tasksRes.data.length);
        }
        
        if (habitHistoryRes.data) {
          setHabitHistory(habitHistoryRes.data);
          console.log('Loaded habit history for', Object.keys(habitHistoryRes.data).length, 'days');
        }
      } catch (err) {
        console.error('Failed to load habits/tasks:', err);
      }
    };
    
    loadData();
  }, []);

  const today = useMemo(() => new Date(), []);

  // Calculate daily performance based on habits and tasks only
  const { dailyScores, trendLabel, trendType, trendMessage, yesterdayScore, todayScore } = useMemo(() => {
    const scores = {};
    const oneDayMs = 24 * 60 * 60 * 1000;
    const todayStr = today.toISOString().split('T')[0];
    
    // Determine number of days based on timeRange
    let daysToFetch = 7;
    if (timeRange === 'month') daysToFetch = 30;
    if (timeRange === 'year') daysToFetch = 365;
    if (timeRange === 'all') daysToFetch = 90; // Limit to 90 days for performance
    
    // Get last N days based on timeRange
    for (let i = daysToFetch - 1; i >= 0; i--) {
      const date = new Date(today.getTime() - i * oneDayMs);
      const dateStr = date.toISOString().split('T')[0];
      
      // Calculate habits completed for this date using historical data
      let completedHabitsOnDate = 0;
      if (dateStr === todayStr) {
        // For today, use the current habit log data
        completedHabitsOnDate = habits.filter(h => {
          return h.log && h.log.completed === true;
        }).length;
      } else if (habitHistory[dateStr]) {
        // For historical dates, use the habit history API data
        completedHabitsOnDate = habitHistory[dateStr].completed || 0;
      }
      
      const totalHabits = habits.length || 1;
      const habitPercent = (completedHabitsOnDate / totalHabits) * 100;
      
      // Calculate tasks completed on this date
      const completedTasksOnDate = tasks.filter(t => {
        if (!t.completedAt) return false;
        const completedDate = new Date(t.completedAt).toISOString().split('T')[0];
        return completedDate === dateStr;
      }).length;
      
      const totalTasks = tasks.length || 1;
      const taskPercent = (completedTasksOnDate / totalTasks) * 100;
      
      // Simple average of habit and task completion
      const performanceScore = Math.round((habitPercent + taskPercent) / 2);
      
      scores[dateStr] = {
        score: performanceScore,
        habits: { completed: completedHabitsOnDate, total: totalHabits },
        tasks: { completed: completedTasksOnDate, total: totalTasks }
      };
    }
    
    // Calculate trend
    const dates = Object.keys(scores).sort();
    let improvingDays = 0;
    let decliningDays = 0;
    
    for (let i = 1; i < dates.length; i++) {
      if (scores[dates[i]].score > scores[dates[i - 1]].score) {
        improvingDays++;
      } else if (scores[dates[i]].score < scores[dates[i - 1]].score) {
        decliningDays++;
      }
    }
    
    let trendLabel = (
      <span className="flex items-center gap-2">
        <TrendingUp className="w-4 h-4" />
        <span>Consistent</span>
      </span>
    );
    let trendType = 'consistent'; // For styling
    let trendMessage = '— try to level up!';
    if (improvingDays >= 3) {
      trendLabel = (
        <span className="flex items-center gap-2">
          <Flame className="w-4 h-4" />
          <span>You're on a streak!</span>
        </span>
      );
      trendType = 'streak';
      trendMessage = 'Keep going!';
    } else if (decliningDays >= 2) {
      trendLabel = (
        <span className="flex items-center gap-2">
          <Dumbbell className="w-4 h-4" />
          <span>Time to push harder!</span>
        </span>
      );
      trendType = 'push';
      trendMessage = 'You can do this!';
    }
    
    const yesterday = new Date(today.getTime() - oneDayMs).toISOString().split('T')[0];
    return {
      dailyScores: scores,
      trendLabel,
      trendType,
      trendMessage,
      yesterdayScore: scores[yesterday]?.score || 0,
      todayScore: scores[todayStr]?.score || 0
    };
  }, [habits, tasks, today, timeRange, habitHistory]);

  // First compute byDateStudy
  const { byDateStudy } = useMemo(() => {
    const byDate = new Map();
    studySessions.forEach((s) => {
      const d = new Date(s.date);
      if (isNaN(d)) return;
      const key = d.toISOString().split('T')[0];
      const hours = Number(s.hours) || 0;
      const existing = byDate.get(key) || 0;
      byDate.set(key, existing + hours);
    });
    return { byDateStudy: byDate };
  }, [studySessions]);

  // Then compute the rest
  const { todayHours, last7Labels, last7Hours, avgDaily30, daysActive30, upcomingExam, statusLabel, statusHint } = useMemo(() => {
    const oneDayMs = 24 * 60 * 60 * 1000;
    const byDate = byDateStudy;
    const todayIso = today.toISOString().split('T')[0];
    const todayHoursVal = byDate.get(todayIso) || 0;

    const last7LabelsArr = [];
    const last7HoursArr = [];
    const last30Start = new Date(today);
    last30Start.setDate(last30Start.getDate() - 29);
    let activeDays = 0;
    let sum30 = 0;

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today.getTime() - i * oneDayMs);
      const key = date.toISOString().split('T')[0];
      const h = byDate.get(key) || 0;
      last7LabelsArr.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
      last7HoursArr.push(h);
    }

    for (let i = 0; i < 30; i++) {
      const date = new Date(last30Start.getTime() + i * oneDayMs);
      const key = date.toISOString().split('T')[0];
      const h = byDate.get(key) || 0;
      if (h > 0) activeDays += 1;
      sum30 += h;
    }

    const avgDaily = sum30 / 30;

    let closest = null;
    const nowMs = today.getTime();
    exams.forEach((exam) => {
      const d = new Date(exam.date);
      if (isNaN(d)) return;
      const diffDays = Math.round((d.getTime() - nowMs) / oneDayMs);
      if (diffDays < 0) return;
      if (!closest || diffDays < closest.daysRemaining) {
        const subjects = exam.subjects || [];
        const subjectCompletion = subjects.length === 0 ? 0 : subjects.reduce((acc, s) => {
          if (!s.syllabus?.length) return acc;
          const subjectPercent = s.syllabus.reduce((sum, t) => sum + (typeof t.progress === 'number' ? t.progress : t.completed ? 100 : 0), 0) / s.syllabus.length;
          return acc + subjectPercent;
        }, 0) / subjects.length;

        closest = { name: exam.name, date: d, daysRemaining: diffDays, completion: isNaN(subjectCompletion) ? 0 : subjectCompletion };
      }
    });

    let label = 'Calibrating';
    let hint = 'Log a few study sessions to let the system understand your pace.';
    if (avgDaily >= 4 && activeDays >= 22) {
      label = 'On track';
      hint = 'Your current rhythm matches serious exam prep intensity.';
    } else if (avgDaily >= 2 && activeDays >= 15) {
      label = 'Needs one more gear';
      hint = 'Solid base. A slight increase in hours will compound strongly.';
    } else if (activeDays > 0) {
      label = 'Falling behind schedule';
      hint = 'Low volume detected. Protect one deep‑work block daily to regain control.';
    }

    return { todayHours: todayHoursVal, last7Labels: last7LabelsArr, last7Hours: last7HoursArr, avgDaily30: avgDaily, daysActive30: activeDays, upcomingExam: closest, statusLabel: label, statusHint: hint };
  }, [byDateStudy, exams, today]);

  // Time range data for graph
  const { graphLabels, graphData, totalHours, avgPerDay, activeDays: graphActiveDays } = useMemo(() => {
    const oneDayMs = 24 * 60 * 60 * 1000;
    const today = new Date();
    let days = 7;
    if (timeRange === 'month') days = 30;
    if (timeRange === 'year') days = 365;
    if (timeRange === 'all') {
      const dates = Array.from(byDateStudy.keys()).sort();
      if (dates.length > 0) {
        const firstDate = new Date(dates[0]);
        days = Math.ceil((today.getTime() - firstDate.getTime()) / oneDayMs) + 1;
      }
    }

    const labels = [];
    const data = [];
    let total = 0;
    let active = 0;

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today.getTime() - i * oneDayMs);
      const key = date.toISOString().split('T')[0];
      const h = byDateStudy.get(key) || 0;
      
      if (timeRange === 'week') {
        labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
      } else {
        labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      }
      
      data.push(h);
      total += h;
      if (h > 0) active += 1;
    }

    return { graphLabels: labels, graphData: data, totalHours: total, avgPerDay: days > 0 ? total / days : 0, activeDays: active };
  }, [byDateStudy, timeRange]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  return (
    <Layout>
      <div className="space-y-8 w-full">
        {/* Header - Executive Dashboard */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        >
          <div>
            <h1 className="text-4xl md:text-5xl font-bold mb-1 drop-shadow-lg">
              <span className="bg-gradient-to-r from-gold-primary via-gold-light to-gold-primary bg-clip-text text-transparent">
                {greeting}, {user?.name || 'Chief'}.
              </span>
            </h1>
            <p className="text-sm md:text-lg text-gray-200 flex items-center gap-2 font-medium">
              <Calendar className="w-5 h-5 text-gold-primary" />
              {today.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card !p-4 max-w-sm border-gold-dim bg-gold-primary/5 pulse-glow"
          >
            <p className="text-base uppercase tracking-wider text-gray-200 mb-1 font-bold">
              Performance Status
            </p>
            <p className="text-lg font-bold text-gold-primary mb-1">
              {statusLabel}
            </p>
            <p className="text-sm text-white font-medium">
              {statusHint}
            </p>
          </motion.div>
        </motion.div>

        {/* Weekly Motivational Quote */}
        {weeklyQuote && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden bg-gradient-to-r from-gold-primary/10 via-transparent to-emerald-500/10 border-gold-dim"
          >
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-gradient-to-br from-gold-primary/15 to-transparent rounded-full blur-3xl" />
            <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-gradient-to-tr from-emerald-400/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10">
              <div className="flex items-start gap-4">
                <Lightbulb className="w-10 h-10 text-gold-primary flex-shrink-0 mt-1" />
                <div className="flex-1">
                  <p className="text-sm uppercase tracking-widest text-gray-100 font-black mb-2">This Week's Reality Check</p>
                  <p className="text-xl md:text-2xl font-bold text-cream italic mb-3">
                    "{weeklyQuote.text}"
                  </p>
                  <p className="text-base text-gold-light font-bold mb-2">— {weeklyQuote.author}</p>
                  <p className="text-lg text-gray-100 font-medium leading-relaxed border-l-2 border-gold-primary pl-4">
                    {weeklyQuote.lesson}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Today's Performance + Upcoming Exam */}
        <div className="grid grid-cols-1 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden border-gold-dim bg-gradient-to-br from-gold-primary/5 to-transparent"
          >
            <div className="absolute top-0 right-0 w-52 h-52 bg-gradient-to-br from-gold-primary/15 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-wider text-gray-100 mb-1 font-black">
                  Today's Logged Study
                </p>
                <p className="text-5xl font-black text-gold-primary">
                  {todayHours.toFixed(1)}h
                </p>
                <p className="text-sm text-white mt-1 font-bold">
                  Premium performance metrics—excellence in execution.
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm uppercase tracking-wider text-gray-100 mb-1 font-black">
                  Activity Summary
                </p>
                <p className="text-lg font-black text-white">
                  {daysActive30} / 30 days active
                </p>
                <p className="text-lg font-black text-white">
                  {avgDaily30.toFixed(1)}h daily average
                </p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden border-gold-dim bg-gradient-to-br from-emerald-500/5 to-transparent"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-emerald-400/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10">
              <p className="text-sm uppercase tracking-wider text-gray-100 mb-1 font-black">
                Closest Exam
              </p>
              {upcomingExam ? (
                <>
                  <p className="text-lg font-black text-white mb-1">
                    {upcomingExam.name}
                  </p>
                  <p className="text-base text-white mt-1 font-bold">
                    {upcomingExam.date.toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                  <div className="mt-3 text-lg font-black text-gold-primary">
                    {upcomingExam.daysRemaining} day
                    {upcomingExam.daysRemaining === 1 ? '' : 's'} remaining
                  </div>
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-sm text-white font-black">
                      <span>Preparation Progress</span>
                      <span className="text-white font-black">
                        {Math.round(upcomingExam.completion)}%
                      </span>
                    </div>
                    <div className="progress-bar h-3">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(upcomingExam.completion || 0, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-base text-gray-300 font-bold">
                  No upcoming exam configured. Add one in the Exam Prep page.
                </p>
              )}
            </div>
          </motion.div>
        </div>

        {/* Daily Performance Score Chart */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="card relative overflow-hidden border-gold-dim bg-gradient-to-br from-emerald-500/5 to-transparent"
        >
          <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-emerald-500/15 to-transparent rounded-full blur-3xl" />
          <div className="relative z-10">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 gap-4">
              <h2 className="text-lg font-black text-white flex items-center gap-2 w-full sm:w-auto">
                <Target className="w-5 h-5 text-emerald-400" />
                <span>Performance Graph</span>
              </h2>
              
              <div className="flex flex-wrap items-center gap-2">
                {/* Time Range Filters */}
                <div className="flex items-center gap-1 bg-navy-rich p-1 rounded-xl border border-white/10">
                  {['week', 'month', 'year', 'all'].map((range) => (
                    <button
                      key={range}
                      onClick={() => setTimeRange(range)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all
                        ${timeRange === range 
                          ? 'bg-white text-black shadow-md scale-105' 
                          : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>
              {/* Trend Indicator */}
              <div className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl mt-2 sm:mt-0 ${todayScore >= yesterdayScore ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                {todayScore >= yesterdayScore ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span className="text-emerald-400 font-black text-sm">
                      +{todayScore - yesterdayScore}% vs yesterday
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                    <span className="text-red-400 font-black text-sm">
                      {todayScore - yesterdayScore}% vs yesterday
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Motivational Status Label */}
            <div className={`mb-4 px-4 py-2 rounded-lg text-center font-bold ${trendType === 'streak' ? 'bg-orange-500/20 text-orange-400' : trendType === 'push' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'}`}>
              {trendLabel} {trendMessage}
            </div>

            {/* Bar Chart */}
            <div className="h-56">
              {dailyScores && Object.keys(dailyScores).length > 0 ? (
                <Line
                  data={{
                    labels: Object.keys(dailyScores).map(d => {
                      const date = new Date(d);
                      if (timeRange === 'week' || timeRange === 'month') {
                        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                      } else {
                        return date.toLocaleDateString('en-US', { year: '2-digit', month: 'short' });
                      }
                    }),
                    datasets: [
                      {
                        label: 'Performance Score',
                        data: Object.values(dailyScores).map(d => d.score),
                        backgroundColor: 'rgba(52, 211, 153, 0.1)',
                        borderColor: '#34d399',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.3,
                        pointRadius: 0,
                        pointHoverRadius: 6,
                        pointBackgroundColor: '#34d399',
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: 'rgba(15, 23, 42, 0.95)',
                        titleColor: '#fef3c7',
                        bodyColor: '#e2e8f0',
                        borderColor: '#34d399',
                        borderWidth: 1,
                        padding: 10,
                        callbacks: {
                          label: (ctx) => {
                            const dateKey = Object.keys(dailyScores)[ctx.dataIndex];
                            const data = dailyScores[dateKey];
                            return [
                              `Score: ${data?.score || 0}%`,
                              `Habits: ${data?.habits?.completed || 0}/${data?.habits?.total || 0}`,
                              `Tasks: ${data?.tasks?.completed || 0}/${data?.tasks?.total || 0}`
                            ];
                          },
                        },
                      },
                    },
                    scales: {
                      x: {
                        grid: { display: false },
                        ticks: { color: '#9ca3af', font: { size: 13 } },
                      },
                      y: {
                        beginAtZero: true,
                        max: 100,
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: { 
                          color: '#9ca3af', 
                          font: { size: 13 },
                          callback: (val) => `${val}%`
                        },
                      },
                    },
                  }}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-sm text-gray-200 font-bold">
                  Complete habits and tasks to see your performance score.
                </div>
              )}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center gap-6 mt-4 text-xs text-gray-400">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-gold-primary" />
                <span>≥50% Score</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-emerald-500" />
                <span>Improving vs Yesterday</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-red-500" />
                <span>Declining vs Yesterday</span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </Layout>
  );
}

