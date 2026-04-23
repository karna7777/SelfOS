import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import Layout from '../../components/Layout';
import api from '../../lib/api';

function getTaskCompletionRate(tasks) {
  if (!tasks.length) return 0;
  const completedCount = tasks.filter((task) => task.completed && !task.expired).length;
  return Math.round((completedCount / tasks.length) * 100);
}

export default function ExamWorkspace() {
  const router = useRouter();
  const { id } = router.query;
  const [exam, setExam] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creatingSubject, setCreatingSubject] = useState(false);
  const [subjectName, setSubjectName] = useState('');
  const [topicTarget, setTopicTarget] = useState(null);
  const [topicName, setTopicName] = useState('');

  const loadExam = async () => {
    if (!id) return;
    try {
      const [examRes, tasksRes] = await Promise.all([
        api.get(`/exams/${id}`),
        api.get('/tasks').catch(() => ({ data: [] })),
      ]);
      setExam(examRes.data);
      setTasks(Array.isArray(tasksRes.data) ? tasksRes.data : []);
    } catch (err) {
      console.error('Failed to load exam workspace:', err);
      setExam(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExam();
  }, [id]);

  const subjectStats = useMemo(() => {
    const subjects = Array.isArray(exam?.subjects) ? exam.subjects : [];
    return subjects.map((subject) => {
      const topics = Array.isArray(subject?.syllabus) ? subject.syllabus : [];
      const completedTopics = topics.filter((topic) => topic.completed).length;
      return {
        ...subject,
        topics,
        completedTopics,
        progress: topics.length ? Math.round((completedTopics / topics.length) * 100) : 0,
      };
    });
  }, [exam]);

  const readiness = useMemo(() => {
    const totalTopics = subjectStats.reduce((sum, subject) => sum + subject.topics.length, 0);
    const completedTopics = subjectStats.reduce((sum, subject) => sum + subject.completedTopics, 0);
    const topicProgress = totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0;
    const taskCompletionRate = getTaskCompletionRate(tasks);
    const prepPercent = Math.round(topicProgress * 0.7 + taskCompletionRate * 0.3);
    return { totalTopics, completedTopics, topicProgress, taskCompletionRate, prepPercent };
  }, [subjectStats, tasks]);

  const addSubject = async (event) => {
    event.preventDefault();
    if (!subjectName.trim()) return;

    try {
      await api.post(`/exams/${id}/subjects`, { name: subjectName.trim() });
      setSubjectName('');
      setCreatingSubject(false);
      loadExam();
    } catch (err) {
      console.error('Failed to add subject:', err);
      alert('Failed to add subject');
    }
  };

  const addTopic = async (event) => {
    event.preventDefault();
    if (!topicTarget || !topicName.trim()) return;

    try {
      await api.post(`/exams/${id}/subjects/${topicTarget}/topics`, { name: topicName.trim() });
      setTopicName('');
      setTopicTarget(null);
      loadExam();
    } catch (err) {
      console.error('Failed to add topic:', err);
      alert('Failed to add topic');
    }
  };

  const toggleTopic = async (subjectId, topicId, completed) => {
    try {
      await api.patch(`/exams/${id}/subjects/${subjectId}/topics/${topicId}`, { completed });
      loadExam();
    } catch (err) {
      console.error('Failed to update topic:', err);
      alert('Failed to update topic');
    }
  };

  if (loading) {
    return (
      <Layout title="Exam Workspace">
        <div className="card text-center py-20">
          <p className="text-lg text-gray-300">Loading exam workspace...</p>
        </div>
      </Layout>
    );
  }

  if (!exam) {
    return (
      <Layout title="Exam Workspace">
        <div className="card text-center py-20">
          <p className="text-lg text-gray-300">This exam was not found.</p>
          <button
            type="button"
            onClick={() => router.push('/exam-prep')}
            className="mt-4 px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold"
          >
            Back to Exam Prep
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={exam.name}>
      <div className="space-y-8 w-full">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div>
            <button
              type="button"
              onClick={() => router.push('/exam-prep')}
              className="text-sm text-emerald-300 hover:text-emerald-200 mb-3"
            >
              ← Back to exams
            </button>
            <h1 className="text-5xl font-bold mb-3 text-gray-100">{exam.name}</h1>
            <p className="text-base text-gray-400">
              Build your subjects and topics here. Your prep score is driven by topic completion and task completion.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 min-w-[300px]">
            <div className="card border border-emerald-500/20">
              <p className="text-sm text-gray-400 uppercase tracking-wider mb-1">Prep Score</p>
              <p className="text-4xl font-bold text-emerald-400">{readiness.prepPercent}%</p>
              <p className="text-xs text-gray-500 mt-1">Overall readiness</p>
            </div>
            <div className="card border border-green-500/20">
              <p className="text-sm text-gray-400 uppercase tracking-wider mb-1">Task Rate</p>
              <p className="text-4xl font-bold text-green-400">{readiness.taskCompletionRate}%</p>
              <p className="text-xs text-gray-500 mt-1">Used as 30%</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card border border-white/5">
            <p className="text-sm text-gray-400 uppercase tracking-wider mb-2">Exam Date</p>
            <p className="text-2xl font-bold text-gray-100">
              {new Date(exam.date).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          </div>
          <div className="card border border-white/5">
            <p className="text-sm text-gray-400 uppercase tracking-wider mb-2">Topic Completion</p>
            <p className="text-2xl font-bold text-emerald-400">
              {readiness.completedTopics}/{readiness.totalTopics}
            </p>
          </div>
          <div className="card border border-white/5">
            <p className="text-sm text-gray-400 uppercase tracking-wider mb-2">Coverage</p>
            <p className="text-2xl font-bold text-green-400">{readiness.topicProgress}%</p>
          </div>
        </div>

        <div className="card border border-emerald-500/20">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-100">Subject Planner</h2>
              <p className="text-sm text-gray-400">Open a subject and check off topics as you finish them.</p>
            </div>
            <button
              type="button"
              onClick={() => setCreatingSubject(true)}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold"
            >
              + Add Subject
            </button>
          </div>

          <div className="space-y-4">
            {subjectStats.map((subject) => (
              <motion.div
                key={subject._id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-3xl border border-white/5 bg-white/[0.03] p-5"
              >
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-100">{subject.name}</h3>
                    <p className="text-sm text-gray-400">
                      {subject.completedTopics}/{subject.topics.length} topics complete
                    </p>
                  </div>
                  <div className="text-right min-w-[120px]">
                    <p className="text-3xl font-bold text-emerald-400">{subject.progress}%</p>
                    <p className="text-xs text-gray-500 uppercase tracking-wider">subject score</p>
                  </div>
                </div>

                <div className="h-3 rounded-full bg-gray-800 overflow-hidden mb-4">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-400"
                    style={{ width: `${subject.progress}%` }}
                  />
                </div>

                <div className="space-y-2">
                  {subject.topics.map((topic) => (
                    <label
                      key={topic._id}
                      className={`flex items-center gap-3 rounded-2xl px-4 py-3 border transition-colors ${
                        topic.completed
                          ? 'border-emerald-500/30 bg-emerald-500/10'
                          : 'border-white/5 bg-black/20'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={topic.completed}
                        onChange={(event) => toggleTopic(subject._id, topic._id, event.target.checked)}
                        className="w-5 h-5 accent-emerald-500"
                      />
                      <span className={topic.completed ? 'text-emerald-300 line-through' : 'text-gray-200'}>
                        {topic.topic || topic.name}
                      </span>
                    </label>
                  ))}

                  {subject.topics.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-sm text-gray-500">
                      No topics yet for this subject.
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setTopicTarget(subject._id)}
                  className="mt-4 px-4 py-2 rounded-xl bg-green-500/10 text-green-300 hover:bg-green-500/20 transition-colors"
                >
                  + Add Topic
                </button>
              </motion.div>
            ))}

            {subjectStats.length === 0 && (
              <div className="rounded-3xl border border-dashed border-emerald-500/20 px-6 py-12 text-center">
                <p className="text-lg text-gray-300 mb-2">No subjects yet.</p>
                <p className="text-sm text-gray-500">Start by adding one subject, then break it into topics.</p>
              </div>
            )}
          </div>
        </div>

        {creatingSubject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setCreatingSubject(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="card max-w-md w-full"
              onClick={(event) => event.stopPropagation()}
            >
              <h2 className="text-2xl font-bold mb-4">Add Subject</h2>
              <form onSubmit={addSubject} className="space-y-4">
                <input
                  type="text"
                  value={subjectName}
                  onChange={(event) => setSubjectName(event.target.value)}
                  placeholder="e.g. Organic Chemistry"
                  className="input"
                  required
                />
                <div className="flex gap-3">
                  <button type="submit" className="flex-1 px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold">
                    Save Subject
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatingSubject(false)}
                    className="px-4 py-2 rounded-xl bg-white/5 text-gray-300"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}

        {topicTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setTopicTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="card max-w-md w-full"
              onClick={(event) => event.stopPropagation()}
            >
              <h2 className="text-2xl font-bold mb-4">Add Topic</h2>
              <form onSubmit={addTopic} className="space-y-4">
                <input
                  type="text"
                  value={topicName}
                  onChange={(event) => setTopicName(event.target.value)}
                  placeholder="e.g. Integration by parts"
                  className="input"
                  required
                />
                <div className="flex gap-3">
                  <button type="submit" className="flex-1 px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold">
                    Save Topic
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopicTarget(null)}
                    className="px-4 py-2 rounded-xl bg-white/5 text-gray-300"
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
