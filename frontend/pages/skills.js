import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api from '../lib/api';
import { motion } from 'framer-motion';
import { useRouter } from 'next/router';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip } from 'chart.js';
import { Target, TrendingUp, Code, Palette, Dumbbell, BookOpen, Music, PenTool, Pin, Lock, Trash2, CheckCircle2 } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip);

export default function Skills() {
  const [skills, setSkills] = useState([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [weeklyGoal, setWeeklyGoal] = useState(10);
  const router = useRouter();

  const loadSkills = async () => {
    try {
      const { data } = await api.get('/skills');
      // Load topics for each skill
      const skillsWithTopics = await Promise.all(
        data.map(async (skill) => {
          try {
            const { data: skillDetail } = await api.get(`/skills/${skill._id}`);
            return {
              ...skill,
              topics: skillDetail.topics || [],
              weekHours: skillDetail.weekHours || 0,
              monthlyData: skillDetail.monthlyData || []
            };
          } catch (err) {
            console.error(`Failed to load topics for skill ${skill._id}:`, err);
            return { ...skill, topics: [], weekHours: 0, monthlyData: [] };
          }
        })
      );
      setSkills(skillsWithTopics);
    } catch (err) {
      console.error('Failed to load skills:', err.message);
    }
  };

  useEffect(() => {
    loadSkills();
  }, []);

  const addSkill = async (e) => {
    e.preventDefault();
    try {
      await api.post('/skills', { name, category, weeklyGoal });
      setName('');
      setCategory('');
      loadSkills();
    } catch (err) {
      console.error('Failed to add skill:', err.message);
      alert(err.response?.data?.error || 'Failed to add skill');
    }
  };

  const lockSkill = async (id) => {
    try {
      await api.patch(`/skills/${id}`, { locked: true });
      loadSkills();
    } catch (err) {
      alert(err.response?.data?.error || 'Cannot lock skill');
    }
  };

  const deleteSkill = async (id) => {
    if (!confirm('Delete this skill and all its time logs?')) return;
    try {
      await api.delete(`/skills/${id}`);
      loadSkills();
    } catch (err) {
      alert(err.response?.data?.error || 'Cannot delete locked skill');
    }
  };

  const categories = ['Coding', 'Painting', 'Fitness', 'Reading', 'Music', 'Writing'];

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
              <span className="bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                Skill Development
              </span>
            </h1>
            <p className="text-sm md:text-lg text-gray-300 flex items-center gap-2">
              <Target className="w-6 h-6 text-purple-400" />
              Master your craft, level up your life
            </p>
          </div>
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="hidden md:block"
          >
            <div className="badge-primary text-lg px-6 py-3">
              <TrendingUp className="w-5 h-5 mr-2 inline" /> Track your growth
            </div>
          </motion.div>
        </motion.div>

        {/* Add Skill Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-3xl" />
          
          <form onSubmit={addSkill} className="space-y-4 relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Skill name..."
                  className="input"
                  required
                />
              </div>
              <div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input"
                  required
                >
                  <option value="">Select category...</option>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <input
                  type="number"
                  value={weeklyGoal}
                  onChange={(e) => setWeeklyGoal(e.target.value)}
                  placeholder="Weekly goal (hours)"
                  className="input"
                  min="1"
                />
              </div>
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="submit" 
              className="btn-primary w-full md:w-auto text-lg font-semibold"
            >
              <span className="flex items-center justify-center gap-2">
                <span>➕</span> Add New Skill
              </span>
            </motion.button>
          </form>
        </motion.div>

        {/* Skills Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {skills.map((skill, i) => {
            const topicsList = skill.topics || [];
            const totalTopics = topicsList.length;
            const completedTopics = topicsList.filter(t => t.completed).length;
            const progress = totalTopics > 0 ? (completedTopics / totalTopics) * 100 : 0;
            const level = Math.floor(skill.totalHours / 10) + 1;
            const categoryIcons = {
              'Coding': <Code className="w-full h-full" />,
              'Painting': <Palette className="w-full h-full" />,
              'Fitness': <Dumbbell className="w-full h-full" />,
              'Reading': <BookOpen className="w-full h-full" />,
              'Music': <Music className="w-full h-full" />,
              'Writing': <PenTool className="w-full h-full" />
            };
            
            return (
              <motion.div
                key={skill._id}
                initial={{ opacity: 0, y: 30, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: i * 0.05, type: "spring", stiffness: 150 }}
                onClick={() => {
                  if (!skill?._id) return;
                  router.push({
                    pathname: '/skills/[id]',
                    query: { id: skill._id },
                  });
                }}
                className={`card group hover:border-purple-500/50 transition-all duration-300 relative overflow-hidden ${
                  skill?._id ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {/* Hover Gradient Effect */}
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/0 via-purple-500/5 to-blue-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                
                {/* Category Icon Background */}
                <div className="absolute -top-6 -right-6 text-9xl opacity-5 group-hover:opacity-10 transition-opacity duration-500 transform group-hover:scale-110 rotate-12">
                  <Pin className="w-full h-full" />
                </div>

                <div className="relative z-10">
                  {/* Header Section */}
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center shadow-lg pulse-glow p-3 text-white">
                        {categoryIcons[skill.category] || <Pin className="w-full h-full" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-2xl font-bold text-white group-hover:text-purple-300 transition-colors">
                            {skill.name}
                          </h3>
                          {skill.locked && (
                            <motion.span
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className="text-yellow-400"
                            >
                              <Lock className="w-5 h-5" />
                            </motion.span>
                          )}
                        </div>
                        <p className="text-base text-gray-400 font-medium">{skill.category}</p>
                      </div>
                    </div>
                    
                    {/* Level Badge */}
                    <div className="text-right">
                      <motion.div
                        initial={{ scale: 0.5 }}
                        animate={{ scale: 1 }}
                        className="text-4xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent drop-shadow-lg"
                      >
                        Lv {level}
                      </motion.div>
                      <div className="text-base text-gray-400 font-semibold mt-1">
                        {skill.totalHours.toFixed(1)}h total
                      </div>
                    </div>
                  </div>

                  {/* Progress Section */}
                  <div className="space-y-4 mb-6">
                    <div>
                      <div className="flex justify-between text-lg mb-3">
                        <span className="text-gray-400 font-medium">Topic Mastery</span>
                        <span className={`font-bold ${progress >= 100 && totalTopics > 0 ? 'text-green-400' : 'text-purple-400'}`}>
                          {completedTopics} / {totalTopics} Topics
                        </span>
                      </div>
                      <div className="progress-bar h-3">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(progress, 100)}%` }}
                          transition={{ duration: 1, delay: i * 0.1 }}
                          className={`progress-fill ${progress >= 100 && totalTopics > 0 ? 'bg-gradient-to-r from-green-500 to-emerald-500' : ''}`}
                        />
                      </div>
                      {progress >= 100 && totalTopics > 0 && (
                        <motion.p
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="text-base text-green-400 font-semibold mt-2 flex items-center gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4" /> All topics mastered!
                        </motion.p>
                      )}
                    </div>

                    {/* Growth Percentage */}
                    <div className="flex items-center justify-between text-lg p-3 rounded-xl bg-white/5">
                      <span className="text-gray-400">Growth Rate</span>
                      <motion.span
                        initial={{ scale: 0.8 }}
                        animate={{ scale: 1 }}
                        className="text-green-400 font-bold flex items-center gap-2"
                      >
                        <TrendingUp className="w-4 h-4" />
                        {skill.totalHours > 0 ? `+${((skill.weekHours / Math.max(skill.totalHours, 1)) * 100).toFixed(0)}%` : '+0%'}
                      </motion.span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-2 pt-4 border-t border-white/10">
                    {!skill.locked ? (
                      <>
                        <motion.button
                          onClick={(e) => {
                            e.stopPropagation();
                            lockSkill(skill._id);
                          }}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="flex-1 text-base px-4 py-3 bg-yellow-500/20 text-yellow-400 rounded-xl hover:bg-yellow-500/30 transition-all font-semibold flex items-center justify-center gap-2"
                        >
                          <Lock className="w-4 h-4" /> Lock Skill
                        </motion.button>
                        <motion.button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSkill(skill._id);
                          }}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="flex-1 text-base px-4 py-3 bg-red-500/20 text-red-400 rounded-xl hover:bg-red-500/30 transition-all font-semibold flex items-center justify-center gap-2"
                        >
                          <Trash2 className="w-4 h-4" /> Delete
                        </motion.button>
                      </>
                    ) : (
                      <div className="flex-1 text-center py-3 text-base text-gray-500 font-semibold bg-white/5 rounded-xl flex items-center justify-center gap-2">
                        <Lock className="w-4 h-4" /> Locked - Cannot modify or delete
                      </div>
                    )}
                  </div>

                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </Layout>
  );
}
