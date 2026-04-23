import { useEffect, useMemo, useState } from 'react';
import Layout from '../components/Layout';
import api from '../lib/api';
import { motion } from 'framer-motion';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Filler,
  Tooltip,
  Legend
);

export default function Results() {
  const [config, setConfig] = useState({
    totalPlannedExams: '',
    maxMarksPerExam: '',
  });
  const [records, setRecords] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedSubjectLabel, setSelectedSubjectLabel] = useState('');

  const [recordForm, setRecordForm] = useState({
    label: '',
    marks: '',
    totalMarks: '',
    date: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    const loadRecords = async () => {
      try {
        const [{ data }, preferencesRes] = await Promise.all([
          api.get('/results'),
          api.get('/preferences').catch(() => ({ data: null })),
        ]);

        if (preferencesRes?.data?.resultsConfig) {
          setConfig({
            totalPlannedExams: String(preferencesRes.data.resultsConfig.totalPlannedExams || ''),
            maxMarksPerExam: String(preferencesRes.data.resultsConfig.maxMarksPerExam || ''),
          });
        }

        if (Array.isArray(data)) {
           // map _id to id so the frontend continues to work with r.id
           setRecords(data.map(r => ({ ...r, id: r._id })));
        }
      } catch (err) {
        console.error('Failed to load results from API:', err);
      } finally {
        setIsLoaded(true);
      }
    };
    
    loadRecords();
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    api.patch('/preferences', {
      resultsConfig: {
        totalPlannedExams: Number(config.totalPlannedExams) || 0,
        maxMarksPerExam: Number(config.maxMarksPerExam) || 0,
      },
    }).catch((err) => {
      console.error('Failed to save result preferences:', err);
    });
  }, [config, isLoaded]);

  const addRecord = async (e) => {
    e.preventDefault();
    if (!recordForm.label || !recordForm.marks) return;
    const marks = Number(recordForm.marks);
    const totalMarks = Number(recordForm.totalMarks) || Number(config.maxMarksPerExam) || 0;
    if (Number.isNaN(marks)) return;
    
    // Validate marks against total marks
    if (totalMarks > 0 && marks > totalMarks) {
      alert(`Marks cannot exceed total marks (${totalMarks})`);
      return;
    }
    if (marks < 0) {
      alert('Marks cannot be negative');
      return;
    }

    try {
      const { data } = await api.post('/results', {
        label: recordForm.label.trim(),
        marks,
        totalMarks,
        date: recordForm.date,
      });
      
      setRecords((prev) => [
        ...prev,
        { ...data, id: data._id },
      ]);
      setRecordForm((prev) => ({ ...prev, label: '', marks: '', totalMarks: '' }));
    } catch (err) {
      console.error('Failed to save result:', err);
      alert('Failed to save result. Please try again.');
    }
  };

  const deleteRecord = async (id) => {
    if (!confirm('Are you sure you want to delete this result?')) return;
    try {
      await api.delete(`/results/${id}`);
      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error('Failed to delete result:', err);
      alert('Failed to delete result. Please try again.');
    }
  };

  const {
    attemptedCount,
    averageScore,
    bestScore,
    bestPercent,
    percentPerformance,
    chartLabels,
    chartMarks,
    predictedNext,
    trendLabel,
  } = useMemo(() => {
    if (!records.length) {
      return {
        attemptedCount: 0,
        averageScore: 0,
        bestScore: 0,
        bestPercent: 0,
        percentPerformance: 0,
        chartLabels: [],
        chartMarks: [],
        predictedNext: 0,
        trendLabel: 'Not enough data',
      };
    }

    const sorted = [...records].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    const marksArr = sorted.map((r) => r.marks);
    const totalMarksArr = sorted.map((r) => r.totalMarks || Number(config.maxMarksPerExam) || 100);
    const attempted = sorted.length;

    // Calculate percentage for each exam for fair comparison in charts
    const percentageArr = marksArr.map((m, idx) => {
      const tm = totalMarksArr[idx];
      return tm > 0 ? (m / tm) * 100 : 0;
    });

    // Calculate average using percentage for each exam (fair averaging across different total marks)
    let avg = 0;
    if (attempted > 0) {
      const totalPercentage = marksArr.reduce((acc, m, idx) => {
        const tm = totalMarksArr[idx];
        return acc + (tm > 0 ? (m / tm) * 100 : 0);
      }, 0);
      avg = totalPercentage / attempted;
    }
    
    const best = Math.max(...marksArr);
    
    // Best percentage performance
    const bestPercent = Math.max(...marksArr.map((m, idx) => {
      const tm = totalMarksArr[idx];
      return tm > 0 ? (m / tm) * 100 : 0;
    }));

    const percent = avg; // Average percentage performance

    // Simple linear prediction on index
    let predicted = marksArr[marksArr.length - 1];
    if (marksArr.length >= 2) {
      const xs = marksArr.map((_, idx) => idx + 1);
      const ys = marksArr;
      const n = xs.length;
      const sumX = xs.reduce((a, b) => a + b, 0);
      const sumY = ys.reduce((a, b) => a + b, 0);
      const sumXY = xs.reduce((acc, x, idx) => acc + x * ys[idx], 0);
      const sumX2 = xs.reduce((acc, x) => acc + x * x, 0);
      const denom = n * sumX2 - sumX * sumX;
      const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
      const intercept = sumY / n - (slope * sumX) / n;
      const nextX = n + 1;
      predicted = slope * nextX + intercept;
    }

    // Clamp prediction to 0-100 percentage scale
    const clampedPrediction =
      100 > 0 ? Math.min(Math.max(predicted, 0), 100) : predicted;

    let trend = 'Stable';
    if (marksArr.length >= 2) {
      const first = marksArr[0];
      const last = marksArr[marksArr.length - 1];
      const delta = last - first;
      if (delta > 0) trend = 'Improving';
      else if (delta < 0) trend = 'Dropping';
    }

    return {
      attemptedCount: attempted,
      averageScore: avg, // This is now average percentage
      bestScore: best, // Raw best marks
      bestPercent: bestPercent, // Best percentage
      percentPerformance: percent,
      chartLabels: sorted.map((r) => r.label || r.date),
      chartMarks: percentageArr,
      predictedNext: clampedPrediction,
      trendLabel: trend,
    };
  }, [records, config.maxMarksPerExam]);

  const subjectGroups = useMemo(() => {
    const map = new Map();
    if (!records.length) return map;

    records.forEach((r) => {
      const label = (r.label || '').trim() || 'Unknown';
      const total = Number(r.totalMarks) || Number(config.maxMarksPerExam) || 0;
      const marks = Number(r.marks) || 0;
      const percent = total > 0 ? (marks / total) * 100 : 0;
      const date = r.date;

      if (!map.has(label)) map.set(label, []);
      map.get(label).push({ date, marks, totalMarks: total, percent });
    });

    // Sort each subject by date ascending
    for (const [label, entries] of map.entries()) {
      entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      map.set(label, entries);
    }
    return map;
  }, [records, config.maxMarksPerExam]);

  const subjectLabels = useMemo(() => Array.from(subjectGroups.keys()), [subjectGroups]);

  useEffect(() => {
    if (!subjectLabels.length) return;
    if (!selectedSubjectLabel || !subjectLabels.includes(selectedSubjectLabel)) {
      setSelectedSubjectLabel(subjectLabels[0]);
    }
  }, [subjectLabels, selectedSubjectLabel]);

  const activeSubjectEntries = useMemo(() => {
    if (!selectedSubjectLabel) return [];
    return subjectGroups.get(selectedSubjectLabel) || [];
  }, [subjectGroups, selectedSubjectLabel]);

  const activeSubjectStats = useMemo(() => {
    const entries = activeSubjectEntries;
    if (!entries.length) return null;
    const attempts = entries.length;
    const percents = entries.map((e) => e.percent);
    const avgPercent = percents.reduce((a, b) => a + b, 0) / attempts;
    const bestPercent = Math.max(...percents);

    const trendDelta = percents.length >= 2 ? percents[percents.length - 1] - percents[0] : 0;
    let trend = 'Stable';
    if (trendDelta > 0) trend = 'Improving';
    if (trendDelta < 0) trend = 'Dropping';

    return {
      attempts,
      avgPercent,
      bestPercent,
      trend,
    };
  }, [activeSubjectEntries]);

  const performanceColor =
    percentPerformance >= 80
      ? 'text-emerald-400'
      : percentPerformance >= 60
      ? 'text-sky-400'
      : percentPerformance >= 40
      ? 'text-yellow-400'
      : 'text-red-400';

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
            <h1 className="text-4xl md:text-5xl font-bold mb-1 gradient-text drop-shadow-lg">
              Results Intelligence
            </h1>
            <p className="text-sm md:text-lg text-gray-400 flex items-center gap-2">
              <span className="text-lg md:text-2xl">📊</span>
              Turn raw scores into a performance signal.
            </p>
          </div>
        </motion.div>

        {/* Config + Quick Stats */}
        <div className="grid grid-cols-1 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-purple-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10 space-y-4">
              <h2 className="text-2xl font-bold text-gray-100">
                Exam Configuration
              </h2>
              <p className="text-base text-gray-400">
                Define the structure of your exam/contest ecosystem. All
                analytics are computed against this baseline.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-base font-medium text-gray-300 mb-1">
                    Total number of exams/contests in syllabus
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={config.totalPlannedExams}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        totalPlannedExams: e.target.value,
                      }))
                    }
                    className="input text-lg"
                    placeholder="e.g., 20"
                  />
                </div>
                <div>
                  <label className="block text-base font-medium text-gray-300 mb-1">
                    Total marks per exam
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={config.maxMarksPerExam}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        maxMarksPerExam: e.target.value,
                      }))
                    }
                    className="input text-lg"
                    placeholder="e.g., 100, 300"
                  />
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-emerald-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10 grid grid-cols-2 gap-4">
              <div>
                <p className="text-base uppercase tracking-wider text-gray-400 mb-1">
                  Attempted
                </p>
                <p className="text-4xl font-bold text-gray-100">
                  {attemptedCount}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Out of{' '}
                  {config.totalPlannedExams || '—'} planned in your syllabus.
                </p>
              </div>
              <div>
                <p className="text-base uppercase tracking-wider text-gray-400 mb-1">
                  Average score
                </p>
                <p className="text-4xl font-bold text-sky-400">
                  {averageScore.toFixed(1)}%
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Average percentage across all exams.
                </p>
              </div>
              <div>
                <p className="text-base uppercase tracking-wider text-gray-400 mb-1">
                  Best score
                </p>
                <p className="text-4xl font-bold text-emerald-400">
                  {(bestPercent || 0).toFixed(1)}%
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Highest percentage ({bestScore} marks).
                </p>
              </div>
              <div>
                <p className="text-base uppercase tracking-wider text-gray-400 mb-1">
                  Overall performance
                </p>
                <p className={`text-4xl font-bold ${performanceColor}`}>
                  {(percentPerformance || 0).toFixed(1)}%
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  As a percentage of maximum possible marks.
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Input form + Prediction */}
        <div className="grid grid-cols-1 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10 space-y-4">
              <h2 className="text-2xl font-bold text-gray-100">
                Record Exam / Contest
              </h2>
              <p className="text-base text-gray-400">
                Log your mock test or actual exam results to visualize your growth and performance trajectory.
              </p>
              <form onSubmit={addRecord} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-base text-gray-300 mb-1">
                    Exam / Contest name
                  </label>
                  <input
                    type="text"
                    value={recordForm.label}
                    onChange={(e) =>
                      setRecordForm((prev) => ({ ...prev, label: e.target.value }))
                    }
                    className="input text-lg"
                    placeholder="e.g., Mock 5, Weekly Contest 12"
                    required
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-base text-gray-300 mb-1">
                    Marks scored
                  </label>
                  <input
                    type="number"
                    value={recordForm.marks}
                    onChange={(e) =>
                      setRecordForm((prev) => ({ ...prev, marks: e.target.value }))
                    }
                    className="input text-lg"
                    placeholder="e.g., 74"
                    min="0"
                    max={recordForm.totalMarks || config.maxMarksPerExam || undefined}
                    required
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-base text-gray-300 mb-1">
                    Total marks
                  </label>
                  <input
                    type="number"
                    value={recordForm.totalMarks}
                    onChange={(e) =>
                      setRecordForm((prev) => ({ ...prev, totalMarks: e.target.value }))
                    }
                    className="input text-lg"
                    placeholder={config.maxMarksPerExam || "e.g., 100"}
                    min="1"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-base text-gray-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={recordForm.date}
                    onChange={(e) =>
                      setRecordForm((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="input text-lg"
                    required
                  />
                </div>
                <div className="sm:col-span-3">
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full btn-primary text-lg"
                  >
                    Add result
                  </motion.button>
                </div>
              </form>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {records.length === 0 && (
                  <p className="text-base text-gray-500">
                    No results recorded yet. Start logging to unlock performance
                    analytics and predictions.
                  </p>
                )}
                {records
                  .slice()
                  .sort(
                    (a, b) =>
                      new Date(b.date).getTime() - new Date(a.date).getTime()
                  )
                  .map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs"
                    >
                      <div className="flex flex-col">
                        <span className="font-semibold text-gray-100">
                          {r.label}
                        </span>
                        <span className="text-gray-500">
                          {new Date(r.date).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-sky-400">
                          {r.marks}
                          {r.totalMarks 
                            ? ` / ${r.totalMarks}` 
                            : config.maxMarksPerExam 
                              ? ` / ${config.maxMarksPerExam}` 
                              : ''}
                          {(r.totalMarks || config.maxMarksPerExam) && (
                            <span className="text-gray-500 text-xs ml-1">
                              ({Math.round((r.marks / (r.totalMarks || config.maxMarksPerExam)) * 100)}%)
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteRecord(r.id)}
                          className="w-7 h-7 rounded-lg bg-red-500/10 hover:bg-red-500/20 flex items-center justify-center text-red-400"
                          title="Delete"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-pink-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10 space-y-3">
              <h2 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                <span>Next Exam Prediction</span>
              </h2>
              <p className="text-xs text-gray-500">
                A simple data‑driven estimate using your historical scores and
                improvement trend.
              </p>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-gray-400 mb-1">Expected score</p>
                  <p className="text-3xl font-bold text-purple-300">
                    {predictedNext.toFixed(1)}%
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Not a guarantee—just a trajectory estimate.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400 mb-1">
                    Trend classification
                  </p>
                  <p className="text-sm font-semibold text-gray-100">
                    {trendLabel}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Use this to adjust strategy, not to judge yourself.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-purple-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10">
              <h2 className="text-lg font-bold text-gray-100 mb-4 flex items-center gap-2">
                <span>Score progression over time</span>
              </h2>
              <div className="h-64">
                {chartLabels.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-xs text-gray-500">
                    Log at least one result to see the progression curve.
                  </div>
                ) : (
                  <Line
                    data={{
                      labels: chartLabels,
                      datasets: [
                        {
                          label: 'Score',
                          data: chartMarks,
                          borderColor: '#a855f7',
                          backgroundColor: 'rgba(168, 85, 247, 0.15)',
                          tension: 0.3,
                          fill: true,
                          pointRadius: 4,
                          pointBackgroundColor: '#a855f7',
                          pointBorderColor: '#ffffff',
                          pointBorderWidth: 2,
                          borderWidth: 3,
                        },
                      ],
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
                          borderWidth: 1,
                          padding: 10,
                          displayColors: false,
                        },
                      },
                      scales: {
                        x: {
                          grid: { color: 'rgba(255, 255, 255, 0.05)' },
                          ticks: { color: '#9ca3af', font: { size: 11 } },
                        },
                        y: {
                          beginAtZero: true,
                          grid: { color: 'rgba(255, 255, 255, 0.05)' },
                          ticks: { color: '#9ca3af', font: { size: 11 } },
                        },
                      },
                    }}
                  />
                )}
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10">
              <h2 className="text-lg font-bold text-gray-100 mb-4 flex items-center gap-2">
                <span>Exam‑wise performance</span>
              </h2>
              <div className="h-64">
                {chartLabels.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-xs text-gray-500">
                    Log at least one result to see exam‑wise bars.
                  </div>
                ) : (
                  <Bar
                    data={{
                      labels: chartLabels,
                      datasets: [
                        {
                          label: 'Score',
                          data: chartMarks,
                          backgroundColor: 'rgba(56, 189, 248, 0.8)',
                          borderColor: '#38bdf8',
                          borderWidth: 1,
                          borderRadius: 6,
                        },
                      ],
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
                          borderColor: '#38bdf8',
                          borderWidth: 1,
                          padding: 10,
                          displayColors: false,
                        },
                      },
                      scales: {
                        x: {
                          grid: { color: 'rgba(255, 255, 255, 0.05)' },
                          ticks: { color: '#9ca3af', font: { size: 11 } },
                        },
                        y: {
                          beginAtZero: true,
                          grid: { color: 'rgba(255, 255, 255, 0.05)' },
                          ticks: { color: '#9ca3af', font: { size: 11 } },
                        },
                      },
                    }}
                  />
                )}
              </div>
            </div>
          </motion.div>

          {/* Subject History & Progress */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-emerald-500/10 to-transparent rounded-full blur-3xl" />
            <div className="relative z-10 p-0">
              <div className="p-6">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-gray-100 flex items-center gap-2">
                      <span>Subject History</span>
                      <span className="text-xs text-gray-400">• by label</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-1">
                      Treats each unique <span className="text-gray-100 font-semibold">label</span> as a subject and tracks performance over time.
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <select
                      value={selectedSubjectLabel || ''}
                      onChange={(e) => setSelectedSubjectLabel(e.target.value)}
                      className="input !text-white !py-2 !px-3 !text-sm"
                    >
                      {subjectLabels.length === 0 ? (
                        <option value="">No subjects</option>
                      ) : (
                        subjectLabels.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {activeSubjectStats ? (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
                    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                      <p className="text-xs text-gray-400 uppercase tracking-[0.16em]">Attempts</p>
                      <p className="text-3xl font-bold text-gray-100 mt-1">{activeSubjectStats.attempts}</p>
                    </div>
                    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                      <p className="text-xs text-gray-400 uppercase tracking-[0.16em]">Average</p>
                      <p className="text-3xl font-bold text-sky-300 mt-1">{activeSubjectStats.avgPercent.toFixed(1)}%</p>
                    </div>
                    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                      <p className="text-xs text-gray-400 uppercase tracking-[0.16em]">Best</p>
                      <p className="text-3xl font-bold text-emerald-300 mt-1">{activeSubjectStats.bestPercent.toFixed(1)}%</p>
                    </div>
                    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                      <p className="text-xs text-gray-400 uppercase tracking-[0.16em]">Trend</p>
                      <p className="text-3xl font-bold text-purple-300 mt-1">{activeSubjectStats.trend}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center py-10">
                    <p className="text-xs text-gray-500">Add results above to unlock subject-wise history.</p>
                  </div>
                )}

                {activeSubjectEntries.length > 0 && (
                  <div className="space-y-4">
                    <div className="h-64">
                      <Line
                        data={{
                          labels: activeSubjectEntries.map((e) => e.date),
                          datasets: [
                            {
                              label: `${selectedSubjectLabel} %`,
                              data: activeSubjectEntries.map((e) => e.percent),
                              borderColor: '#34d399',
                              backgroundColor: 'rgba(52, 211, 153, 0.15)',
                              tension: 0.3,
                              fill: true,
                              pointRadius: 3,
                              pointBackgroundColor: '#34d399',
                              pointBorderColor: '#ffffff',
                              pointBorderWidth: 2,
                              borderWidth: 2,
                            },
                          ],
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
                              borderColor: '#34d399',
                              borderWidth: 1,
                              padding: 10,
                              displayColors: false,
                            },
                          },
                          scales: {
                            x: {
                              grid: { color: 'rgba(255, 255, 255, 0.05)' },
                              ticks: { color: '#9ca3af', font: { size: 11 } },
                            },
                            y: {
                              beginAtZero: true,
                              max: 100,
                              grid: { color: 'rgba(255, 255, 255, 0.05)' },
                              ticks: { color: '#9ca3af', font: { size: 11 } },
                            },
                          },
                        }}
                      />
                    </div>

                    <div className="bg-white/5 rounded-xl border border-white/10 p-4">
                      <p className="text-xs text-gray-400 uppercase tracking-[0.16em] mb-3">
                        Entries ({activeSubjectEntries.length})
                      </p>
                      <div className="space-y-2">
                        {[...activeSubjectEntries]
                          .slice()
                          .reverse()
                          .slice(0, 12)
                          .map((e) => (
                            <div key={`${e.date}-${e.marks}`} className="flex items-center justify-between text-sm">
                              <span className="text-gray-300">{e.date}</span>
                              <span className="font-semibold text-emerald-300">{e.percent.toFixed(1)}%</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </Layout>
  );
}
