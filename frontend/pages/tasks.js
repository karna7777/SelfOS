import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api, { getApiErrorMessage } from '../lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, BarChart3, Zap, Lock, AlertCircle, AlertTriangle, CheckCircle, Clock, XCircle, Pencil, X, Trash2 } from 'lucide-react';

/** Extended day-boundary window: 11 PM (previous day) through 5:30 AM (current day).
 *  This allows task creation during late night study sessions. */
function isWithinTaskCreationWindow() {
  const now = new Date();
  const hour = now.getHours();
  const minute = now.getMinutes();
  const currentMinute = hour * 60 + minute;
  
  // 11 PM = 23:00 = 1380 minutes
  // 5:30 AM = 05:30 = 330 minutes (next day)
  // Window spans midnight, so check if:
  // - Time is >= 23:00 (11 PM to midnight)
  // - OR time is < 05:30 (midnight to 5:30 AM)
  
  const startMinute = 23 * 60; // 11 PM = 1380
  const endMinute = 5 * 60 + 30; // 5:30 AM = 330
  
  return currentMinute >= startMinute || currentMinute < endMinute;
}

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [filter, setFilter] = useState('active');
  const [editingTask, setEditingTask] = useState(null);

  const loadTasks = async () => {
    try {
      const { data } = await api.get('/tasks');
      setTasks(data);
    } catch (err) {
      console.error('Failed to load tasks:', err.message);
    }
  };

  useEffect(() => {
    loadTasks();
    const interval = setInterval(loadTasks, 60000);
    return () => clearInterval(interval);
  }, []);

  const addTask = async (e) => {
    e.preventDefault();
    if (!isWithinTaskCreationWindow()) {
      alert(
        'Tasks can only be added during the extended window: from 11:00 PM to 5:30 AM (your local time). This supports late night study sessions.'
      );
      return;
    }
    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      alert('Please enter a task title.');
      return;
    }
    const em = Number(estimatedMinutes);
    if (!Number.isFinite(em) || em < 1) {
      alert('Please enter a valid estimated time in minutes (>= 1).');
      return;
    }
    try {
      await api.post('/tasks', { title: cleanedTitle, priority, estimatedMinutes: Math.floor(em) });
      setTitle('');
      setEstimatedMinutes(30);
      loadTasks();
    } catch (err) {
      console.error('Failed to add task:', err.message);
      alert(getApiErrorMessage(err, 'Failed to add task'));
    }
  };

  const toggleTask = async (id, completed) => {
    try {
      await api.patch(`/tasks/${id}`, { completed });
      loadTasks();
    } catch (err) {
      alert(err.response?.data?.error || 'Cannot modify this task');
    }
  };

  const lockTask = async (id) => {
    try {
      await api.patch(`/tasks/${id}`, { locked: true });
      loadTasks();
    } catch (err) {
      alert(err.response?.data?.error || 'Cannot lock this task');
    }
  };

  const updateTask = async (id, updates) => {
    try {
      await api.patch(`/tasks/${id}`, updates);
      loadTasks();
    } catch (err) {
      alert(err.response?.data?.error || 'Cannot modify this task');
    }
  };

  const deleteTask = async (id) => {
    const task = tasks.find(t => t._id === id);
    if (task?.locked) {
      alert('Locked tasks cannot be deleted');
      return;
    }
    try {
      await api.delete(`/tasks/${id}`);
      loadTasks();
    } catch (err) {
      alert(err.response?.data?.error || 'Cannot delete this task');
    }
  };

  const filteredTasks = tasks.filter(t => {
    if (filter === 'completed') return t.completed;
    if (filter === 'expired') return t.expired;
    return !t.completed && !t.expired;
  });

  const activeTasks = tasks.filter(t => !t.completed && !t.expired);
  const completedTasks = tasks.filter(t => t.completed && !t.expired).length;
  const expiredCount = tasks.filter(t => t.expired).length;
  const totalTasks = tasks.length;
  const progress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  const priorityColors = {
    high: 'badge-danger',
    medium: 'badge-warning',
    low: 'badge-success'
  };

  const canAddTaskNow = isWithinTaskCreationWindow();

  const getTimeRemaining = (expiresAt) => {
    const remaining = new Date(expiresAt) - Date.now();
    if (remaining <= 0) return 'EXPIRED';
    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    return `${hours}h ${minutes}m`;
  };

  return (
    <Layout>
      <div className="space-y-8 w-full">
        {/* Header with Progress - Premium */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div>
            <h1 className="text-5xl md:text-6xl font-bold mb-3">
              <span className="font-display text-zinc-100 tracking-[-0.05em]">
                Chief's Tasks
              </span>
            </h1>
            <p className="text-base text-gray-200 flex items-center gap-2 font-medium">
              <Crown className="w-6 h-6 text-gold-primary" />
              Your command center. Execute with precision.
            </p>
          </div>

          {/* Progress Card - Premium */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card relative overflow-hidden"
          >
            <div className="absolute -top-32 -right-32 w-64 h-64 bg-gradient-to-br from-gold-primary/10 to-transparent rounded-full blur-3xl" />
            <div className="absolute -bottom-20 -left-20 w-48 h-48 bg-gradient-to-tr from-accent-sapphire/8 to-transparent rounded-full blur-2xl" />
            
            <div className="relative z-10 p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-gold-primary/20 to-gold-light/10 flex items-center justify-center shadow-lg">
                <BarChart3 className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-black text-white">Daily Progress</h3>
                <p className="text-base text-gray-100 font-bold">Keep pushing forward!</p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-5xl font-black text-zinc-100">
                {completedTasks}/{totalTasks}
              </div>
              <p className="text-base text-gray-100 font-black">tasks completed</p>
            </div>
          </div>

          {/* Animated Progress Bar */}
          <div className="h-3 bg-navy-light/50 rounded-full overflow-hidden border border-gold-primary/30">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 1, delay: 0.3 }}
              className="h-full bg-gradient-to-r from-gold-primary to-gold-light shadow-lg shadow-gold-primary/50 relative"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse" />
            </motion.div>
          </div>

          {expiredCount > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6 flex items-center gap-3 text-accent-ruby bg-accent-ruby/10 px-5 py-3 rounded-xl border border-accent-ruby/30 font-black"
            >
              <AlertTriangle className="w-6 h-6" />
              <span className="text-lg">{expiredCount} task(s) expired - Discipline penalty applied</span>
            </motion.div>
          )}
        </div>
      </motion.div>
    </motion.div>

    {/* Add Task Form - Premium */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="card relative overflow-hidden"
    >
      <div className="absolute -top-32 -right-32 w-64 h-64 bg-gradient-to-br from-accent-sapphire/10 to-transparent rounded-full blur-3xl" />
      
      <form onSubmit={addTask} className="flex flex-col md:flex-row gap-4 relative z-10">
        <div className="flex-1">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add task (29 hour deadline)..."
            className="input !text-white font-bold text-base"
            required
          />
        </div>
        <div className="w-full md:w-40">
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="input !text-white font-bold text-base"
          >
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
          </select>
        </div>
        <div className="w-full md:w-40">
          <input
            type="number"
            value={estimatedMinutes}
            onChange={(e) => {
              const v = e.target.value;
              setEstimatedMinutes(v === '' ? 30 : Number(v));
            }}
            className="input !text-white font-bold text-base"
            min="1"
            max="480"
            title="Estimated time in minutes"
            placeholder="Minutes"
          />
        </div>
        <motion.button
          whileHover={{ scale: canAddTaskNow ? 1.05 : 1 }}
          whileTap={{ scale: canAddTaskNow ? 0.95 : 1 }}
          type="submit"
          className="btn-primary whitespace-nowrap !text-navy-deep font-black text-base"
        >
          <span className="flex items-center gap-2">
            <span>➕</span> Add Task
          </span>
        </motion.button>
      </form>
      <p className="text-sm text-gray-100 font-black mt-4 flex items-center gap-2">
        <Zap className="w-4 h-4" />
        Extended window: 11 PM → 5:30 AM | Tasks expire in 29 hours | <Lock className="w-4 h-4 inline" /> Lock to prevent edits/deletion | Est. time in minutes
      </p>
    </motion.div>

    {/* Filter Buttons - Premium */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="flex gap-3 flex-wrap"
    >
      {['active', 'completed', 'expired'].map((f, i) => (
        <motion.button
          key={f}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          onClick={() => setFilter(f)}
          className={`px-7 py-3 rounded-2xl text-base font-black transition-all duration-300 ${
            filter === f 
              ? 'bg-gradient-to-r from-gold-primary to-gold-light text-navy-deep shadow-lg shadow-gold-primary/30' 
              : 'bg-white/5 text-white hover:bg-white/8 border border-gold-dim hover:border-gold-primary/50'
          }`}
        >
          {f === 'active' && '🎯 '}
          {f === 'completed' && '✅ '}
          {f === 'expired' && '⏰ '}
          {f.charAt(0).toUpperCase() + f.slice(1)}
          {filter === f && <span className="ml-2">•</span>}
        </motion.button>
      ))}
    </motion.div>

    {/* Task List */}
    <div className="space-y-3">
      <AnimatePresence>
        {filteredTasks.map((task, i) => (
          <motion.div
            key={task._id}
            initial={{ opacity: 0, x: -30, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.95 }}
            transition={{ delay: i * 0.03, type: "spring", stiffness: 200 }}
            className={`card group relative overflow-hidden transition-all duration-300 ${
              task.expired 
                ? 'border-accent-ruby/40 bg-accent-ruby/5 hover:border-accent-ruby/60' 
                : task.completed 
                ? 'border-accent-emerald/40 bg-accent-emerald/5 hover:border-accent-emerald/60'
                : 'hover:border-gold-primary/50'
            }`}
          >
            {/* Hover Gradient */}
            <div className="absolute inset-0 bg-gradient-to-r from-gold-primary/0 via-gold-primary/5 to-gold-primary/0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
            
            <div className="flex items-center gap-5 relative z-10 flex-wrap md:flex-nowrap">
              {/* Custom Checkbox */}
              <motion.label
                whileHover={{ scale: task.locked ? 1 : 1.1 }}
                whileTap={{ scale: task.locked ? 1 : 0.9 }}
                className={`relative cursor-pointer flex-shrink-0 ${task.locked ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={(e) => {
                    if (task.locked) {
                      alert('This task is locked and cannot be modified.');
                      return;
                    }
                    toggleTask(task._id, e.target.checked);
                  }}
                  disabled={task.expired || task.locked}
                  className="sr-only"
                />
                <div className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-all duration-300 ${
                  task.completed 
                    ? 'bg-gradient-to-br from-accent-emerald to-emerald-500 border-transparent shadow-lg shadow-accent-emerald/50' 
                    : task.expired
                    ? 'border-accent-ruby/60 opacity-50 cursor-not-allowed bg-accent-ruby/5'
                    : 'border-gold-primary/50 hover:border-gold-primary bg-gold-primary/5 hover:bg-gold-primary/10'
                }`}>
                  {task.completed && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="text-white text-lg font-black"
                    >
                      ✓
                    </motion.span>
                  )}
                </div>
              </motion.label>

              {/* Task Content */}
              <div className="flex-1 min-w-0">
                <span className={`text-xl font-black transition-all duration-300 block truncate ${
                  task.completed || task.expired ? 'line-through text-gray-400 opacity-60' : 'text-white'
                }`}>
                  {task.title}
                </span>
              </div>

                  {/* Priority Badge - Clean Icons */}
                  <div className={`px-4 py-2 rounded-xl font-bold text-lg flex items-center gap-2 flex-shrink-0 ${
                    task.priority === 'high' 
                      ? 'bg-accent-ruby/15 text-accent-ruby border border-accent-ruby/30'
                      : task.priority === 'medium'
                      ? 'bg-gold-primary/15 text-gold-primary border border-gold-primary/30'
                      : 'bg-accent-emerald/15 text-accent-emerald border border-accent-emerald/30'
                  }`}>
                    {task.priority === 'high' && <AlertCircle className="w-4 h-4" />}
                    {task.priority === 'medium' && <AlertTriangle className="w-4 h-4" />}
                    {task.priority === 'low' && <CheckCircle className="w-4 h-4" />}
                    <span className="hidden sm:inline capitalize">{task.priority}</span>
                  </div>

                  {/* Time Remaining */}
                  {!task.completed && !task.expired && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={`text-lg font-bold px-4 py-2 rounded-xl flex items-center gap-2 flex-shrink-0 ${
                        new Date(task.expiresAt) - Date.now() < 3600000 
                          ? 'bg-accent-ruby/15 text-accent-ruby border border-accent-ruby/30' 
                          : 'bg-gold-primary/10 text-gold-primary border border-gold-primary/30'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                      <span className="hidden sm:inline">{getTimeRemaining(task.expiresAt)}</span>
                    </motion.div>
                  )}

                  {/* Expired Badge */}
                  {task.expired && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-ruby/15 text-accent-ruby border border-accent-ruby/30 font-bold text-lg flex-shrink-0"
                    >
                      <XCircle className="w-4 h-4" />
                      <span className="hidden sm:inline">EXPIRED</span>
                    </motion.div>
                  )}

                  {/* Locked Badge */}
                  {task.locked && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-primary/15 text-gold-primary border border-gold-primary/30 font-bold text-lg flex-shrink-0"
                    >
                      <Lock className="w-4 h-4" />
                      <span className="hidden sm:inline">LOCKED</span>
                    </motion.div>
                  )}

                  {/* Action Buttons - Show for unlocked tasks only */}
                  {!task.locked && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {/* Edit button - only for active, unlocked tasks */}
                      {!task.completed && !task.expired && (
                        <motion.button
                          onClick={() => setEditingTask(task)}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          className="text-gold-primary hover:text-gold-light transition-all text-base font-bold px-3 py-2 rounded-lg hover:bg-gold-primary/10 border border-gold-primary/30"
                        >
                          <Pencil className="w-4 h-4" />
                        </motion.button>
                      )}
                      {/* Lock button - only for active (non-completed) tasks */}
                      {!task.completed && !task.expired && (
                        <motion.button
                          onClick={() => lockTask(task._id)}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          className="text-gold-light hover:text-gold-primary transition-all text-base font-bold px-3 py-2 rounded-lg hover:bg-gold-primary/10 border border-gold-primary/30"
                        >
                          <Lock className="w-4 h-4" />
                        </motion.button>
                      )}
                      {/* Delete button - for any unlocked task */}
                      <motion.button
                        onClick={() => deleteTask(task._id)}
                        whileHover={{ scale: 1.2, rotate: 90 }}
                        whileTap={{ scale: 0.9 }}
                        className="w-10 h-10 rounded-lg bg-accent-ruby/15 hover:bg-accent-ruby/25 flex items-center justify-center transition-all duration-300 border border-accent-ruby/30"
                      >
                        <X className="w-4 h-4 text-accent-ruby" />
                      </motion.button>
                    </div>
                  )}
                  
                  {/* Locked tasks show a locked indicator instead of actions */}
                  {task.locked && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-gray-500 text-sm font-bold italic">No actions available</span>
                    </div>
                  )}

                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Edit Task Modal */}
      <AnimatePresence>
        {editingTask && (
          <EditTaskModal
            task={editingTask}
            onClose={() => setEditingTask(null)}
            onSave={(updates) => updateTask(editingTask._id, updates)}
          />
        )}
      </AnimatePresence>
    </Layout>
  );
}

// Edit Modal Component
function EditTaskModal({ task, onClose, onSave }) {
  const [title, setTitle] = useState(task?.title || '');
  const [priority, setPriority] = useState(task?.priority || 'medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState(task?.estimatedMinutes || 30);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ title, priority, estimatedMinutes });
    onClose();
  };

  if (!task) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="card max-w-md w-full p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-2xl font-bold text-gray-100 mb-6">Edit Task</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Task Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input w-full"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="input w-full"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Estimated Time (minutes)</label>
            <input
              type="number"
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              className="input w-full"
              min="1"
            />
          </div>
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-300 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold transition-all"
            >
              Save Changes
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
