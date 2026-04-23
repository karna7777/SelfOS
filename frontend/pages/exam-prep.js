import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'framer-motion';
import Layout from '../components/Layout';
import api from '../lib/api';

function getExamTopicStats(exam) {
  const subjects = Array.isArray(exam?.subjects) ? exam.subjects : [];
  let totalTopics = 0;
  let completedTopics = 0;

  subjects.forEach((subject) => {
    const topics = Array.isArray(subject?.syllabus) ? subject.syllabus : [];
    totalTopics += topics.length;
    completedTopics += topics.filter((topic) => topic.completed).length;
  });

  return {
    totalTopics,
    completedTopics,
    topicPercent: totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0,
  };
}

export default function ExamPrep() {
  const router = useRouter();
  const [exams, setExams] = useState([]);
  const [pastExams, setPastExams] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [viewMode, setViewMode] = useState('active');
  const [creatingExam, setCreatingExam] = useState(false);
  const [examForm, setExamForm] = useState({ name: '', date: '' });

  const loadData = async () => {
    try {
      const [examsRes, tasksRes] = await Promise.all([
        api.get('/exams'),
        api.get('/tasks').catch(() => ({ data: [] })),
      ]);

      const allExams = Array.isArray(examsRes.data) ? examsRes.data : [];
      setExams(allExams.filter((exam) => !exam.completed));
      setPastExams(allExams.filter((exam) => exam.completed));
      setTasks(Array.isArray(tasksRes.data) ? tasksRes.data : []);
    } catch (err) {
      console.error('Failed to load exam prep data:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const taskCompletionRate = useMemo(() => {
    if (!tasks.length) return 0;
    const completedCount = tasks.filter((task) => task.completed && !task.expired).length;
    return Math.round((completedCount / tasks.length) * 100);
  }, [tasks]);

  const activeExamCards = useMemo(() => {
    const now = new Date();
    return exams.map((exam) => {
      const { totalTopics, completedTopics, topicPercent } = getExamTopicStats(exam);
      const prepPercent = Math.round(topicPercent * 0.7 + taskCompletionRate * 0.3);
      const examDate = new Date(exam.date);
      const daysLeft = Math.max(
        0,
        Math.ceil((examDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      );

      return {
        ...exam,
        totalTopics,
        completedTopics,
        topicPercent,
        prepPercent,
        daysLeft,
      };
    });
  }, [exams, taskCompletionRate]);

  const completedExamCards = useMemo(() => {
    return pastExams.map((exam) => {
      const { totalTopics, completedTopics, topicPercent } = getExamTopicStats(exam);
      return {
        ...exam,
        totalTopics,
        completedTopics,
        finalPrepPercent: Math.round(topicPercent * 0.7 + taskCompletionRate * 0.3),
      };
    });
  }, [pastExams, taskCompletionRate]);

  const addExam = async (e) => {
    e.preventDefault();
    if (!examForm.name.trim() || !examForm.date) return;

    try {
      const { data } = await api.post('/exams', {
        name: examForm.name.trim(),
        date: examForm.date,
        subjects: [],
      });
      setCreatingExam(false);
      setExamForm({ name: '', date: '' });
      router.push(`/exam-prep/${data._id}`);
    } catch (err) {
      console.error('Failed to create exam:', err);
      alert('Failed to create exam');
    }
  };

  const completeExam = async (examId) => {
    try {
      await api.patch(`/exams/${examId}`, { completed: true });
      loadData();
    } catch (err) {
      console.error('Failed to complete exam:', err);
      alert('Failed to mark exam as complete');
    }
  };

  const deleteExam = async (examId) => {
    if (!confirm('Delete this exam?')) return;
    try {
      await api.delete(`/exams/${examId}`);
      loadData();
    } catch (err) {
      console.error('Failed to delete exam:', err);
      alert('Failed to delete exam');
    }
  };

  return (
    <Layout title="Exam Prep">
      <div className="space-y-8 w-full">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6"
        >
          <div>
            <h1 className="text-5xl md:text-6xl font-bold mb-3">
              <span className="bg-gradient-to-r from-emerald-300 via-green-400 to-emerald-500 bg-clip-text text-transparent">
                Exam Prep
              </span>
            </h1>
            <p className="text-base md:text-lg text-gray-300">
              Open each exam separately, build subjects and topics inside it, and track readiness with a green prep score.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-[280px]">
            <div className="card border border-emerald-500/20">
              <p className="text-sm text-gray-400 uppercase tracking-wider mb-1">Task Completion Rate</p>
              <p className="text-4xl font-bold text-emerald-400">{taskCompletionRate}%</p>
              <p className="text-xs text-gray-500 mt-1">Used as 30% of exam readiness</p>
            </div>
            <div className="card border border-green-500/20">
              <p className="text-sm text-gray-400 uppercase tracking-wider mb-1">Active Exams</p>
              <p className="text-4xl font-bold text-green-400">{activeExamCards.length}</p>
              <p className="text-xs text-gray-500 mt-1">Each exam opens its own workspace</p>
            </div>
          </div>
        </motion.div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setViewMode('active')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
              viewMode === 'active'
                ? 'bg-emerald-500 text-black'
                : 'bg-white/5 text-gray-300 hover:bg-white/10'
            }`}
          >
            Active Exams ({activeExamCards.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
              viewMode === 'history'
                ? 'bg-emerald-500 text-black'
                : 'bg-white/5 text-gray-300 hover:bg-white/10'
            }`}
          >
            History ({completedExamCards.length})
          </button>
          <button
            type="button"
            onClick={() => setCreatingExam(true)}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-500 text-black font-bold hover:scale-[1.02] transition-transform"
          >
            + Add Exam
          </button>
        </div>

        {viewMode === 'active' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AnimatePresence>
              {activeExamCards.map((exam, index) => (
                <motion.div
                  key={exam._id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ delay: index * 0.05 }}
                  className="card border border-emerald-500/20 hover:border-emerald-400/40 transition-all"
                >
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <div>
                      <p className="text-sm text-emerald-300 uppercase tracking-[0.2em] mb-1">Exam Workspace</p>
                      <h2 className="text-2xl font-bold text-gray-100">{exam.name}</h2>
                      <p className="text-sm text-gray-400 mt-1">
                        {new Date(exam.date).toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-4xl font-bold text-emerald-400">{exam.prepPercent}%</p>
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Prep Score</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-3 text-sm">
                      <div className="rounded-2xl bg-white/5 p-3 border border-white/5">
                        <p className="text-gray-400 mb-1">Subjects</p>
                        <p className="text-xl font-bold text-green-400">{exam.subjects?.length || 0}</p>
                      </div>
                      <div className="rounded-2xl bg-white/5 p-3 border border-white/5">
                        <p className="text-gray-400 mb-1">Topics</p>
                        <p className="text-xl font-bold text-green-400">{exam.completedTopics}/{exam.totalTopics}</p>
                      </div>
                      <div className="rounded-2xl bg-white/5 p-3 border border-white/5">
                        <p className="text-gray-400 mb-1">Days Left</p>
                        <p className="text-xl font-bold text-green-400">{exam.daysLeft}</p>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-gray-400">Topic coverage</span>
                        <span className="text-green-400 font-semibold">{exam.topicPercent}%</span>
                      </div>
                      <div className="h-3 rounded-full bg-gray-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-400"
                          style={{ width: `${exam.topicPercent}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-gray-400">Overall readiness</span>
                        <span className="text-green-400 font-semibold">
                          70% topic completion + 30% task completion
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-gray-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-300"
                          style={{ width: `${exam.prepPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-6">
                    <button
                      type="button"
                      onClick={() => router.push(`/exam-prep/${exam._id}`)}
                      className="px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold hover:bg-emerald-400 transition-colors"
                    >
                      Open Exam
                    </button>
                    <button
                      type="button"
                      onClick={() => completeExam(exam._id)}
                      className="px-4 py-2 rounded-xl bg-green-500/15 text-green-300 hover:bg-green-500/25 transition-colors"
                    >
                      Mark Complete
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteExam(exam._id)}
                      className="px-4 py-2 rounded-xl bg-red-500/10 text-red-300 hover:bg-red-500/20 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {activeExamCards.length === 0 && (
              <div className="card border border-dashed border-emerald-500/20 text-center py-12 lg:col-span-2">
                <p className="text-xl text-gray-300 mb-2">No active exams yet.</p>
                <p className="text-sm text-gray-500">Create one and it will open as its own dedicated prep page.</p>
              </div>
            )}
          </div>
        )}

        {viewMode === 'history' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {completedExamCards.map((exam) => (
              <div key={exam._id} className="card border border-white/5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-100">{exam.name}</h3>
                    <p className="text-sm text-gray-400">{new Date(exam.date).toLocaleDateString()}</p>
                  </div>
                  <p className="text-3xl font-bold text-green-400">{exam.finalPrepPercent}%</p>
                </div>
                <div className="mt-4 flex items-center justify-between text-sm text-gray-400">
                  <span>{exam.completedTopics}/{exam.totalTopics} topics completed</span>
                  <button
                    type="button"
                    onClick={() => deleteExam(exam._id)}
                    className="text-red-300 hover:text-red-200"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {creatingExam && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setCreatingExam(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="card max-w-md w-full"
              onClick={(event) => event.stopPropagation()}
            >
              <h2 className="text-2xl font-bold mb-4 text-gray-100">Create Exam</h2>
              <form onSubmit={addExam} className="space-y-4">
                <input
                  type="text"
                  value={examForm.name}
                  onChange={(event) => setExamForm((prev) => ({ ...prev, name: event.target.value }))}
                  placeholder="e.g. NEET Mock Series"
                  className="input"
                  required
                />
                <input
                  type="date"
                  value={examForm.date}
                  onChange={(event) => setExamForm((prev) => ({ ...prev, date: event.target.value }))}
                  className="input"
                  required
                />
                <div className="flex gap-3">
                  <button type="submit" className="btn-primary flex-1 bg-emerald-500 text-black hover:bg-emerald-400">
                    Create and Open
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatingExam(false)}
                    className="px-4 py-2 rounded-xl bg-white/5 text-gray-300 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
