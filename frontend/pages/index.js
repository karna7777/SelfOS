import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      router.push(user ? '/dashboard' : '/login');
    }
  }, [user, loading, router]);
  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-6">
      {/* Animated Background */}
      <div className="absolute inset-0 animated-gradient opacity-20" />

      {/* Floating Orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/30 rounded-full blur-3xl float animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/30 rounded-full blur-3xl float animate-pulse delay-1000" />
      <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl float animate-pulse delay-2000" />

      {/* Centered Splash */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 w-full max-w-lg text-center"
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.15, type: 'spring', stiffness: 200 }}
          className="flex justify-center mb-6"
        >
          <div className="w-20 h-20 rounded-3xl bg-black flex items-center justify-center shadow-[0_0_30px_rgba(212,175,55,0.3)] border-2 border-gold-primary/40 pulse-glow">
            <span className="text-4xl bg-gradient-to-br from-gold-primary to-gold-light bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(212,175,55,0.7)]">⚡</span>
          </div>
        </motion.div>

        <h1 className="text-5xl font-bold mb-3 drop-shadow-2xl">
          <span className="bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
            SelfOS
          </span>
        </h1>
        <p className="text-gray-300 text-lg mb-8">
          Preparing your personal growth operating system...
        </p>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="inline-flex items-center gap-3 px-6 py-4 rounded-2xl bg-black/50 border border-white/10 shadow-2xl card"
        >
          <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold text-gray-200">
            Checking your session and redirecting
          </span>
        </motion.div>
      </motion.div>
    </div>
  );
}
