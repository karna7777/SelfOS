import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../lib/api';
import { motion } from 'framer-motion';
import Link from 'next/link';
import AmbientBackground from '../components/AmbientBackground';
import Head from 'next/head';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid credentials'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative z-0 overflow-hidden p-6 text-zinc-100">
      <Head>
        <title>Sign In | SelfOS</title>
        <meta name="description" content="Sign in to SelfOS — Your personal growth operating system" />
      </Head>
      <AmbientBackground />

      {/* Glassmorphism Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="w-full max-w-md relative z-10 isolate"
      >
        <div className="card">
          {/* Logo Section */}
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
              className="flex justify-center mb-4"
            >
              <div className="w-20 h-20 rounded-3xl bg-black flex items-center justify-center shadow-[0_0_30px_rgba(212,175,55,0.3)] border-2 border-gold-primary/40 pulse-glow">
                <span className="text-4xl bg-gradient-to-br from-gold-primary to-gold-light bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(212,175,55,0.7)]">⚡</span>
              </div>
            </motion.div>
            <h1 className="headline-section mb-2">
              SelfOS
            </h1>
            <p className="text-zinc-400 text-sm">Your personal growth operating system</p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <label className="block text-xs font-semibold mb-1.5 text-zinc-400 uppercase tracking-wider">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
                required
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 }}
            >
              <label className="block text-xs font-semibold mb-1.5 text-zinc-400 uppercase tracking-wider">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
                required
              />
            </motion.div>

            {error && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-red-500/15 border border-red-500/30 text-red-300 px-4 py-3 rounded-xl text-sm flex items-center gap-2"
              >
                <span>⚠️</span>
                <span>{error}</span>
              </motion.div>
            )}

            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={loading}
              className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed py-4 text-base"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Signing in...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <span>🚀</span> Sign In
                </span>
              )}
            </motion.button>
          </form>

          {/* Signup Link */}
          <p className="text-center mt-8 text-zinc-500 text-sm">
            Don't have an account?{' '}
            <Link href="/signup" className="text-accent-blue font-semibold hover:text-accent-blue-soft underline underline-offset-4">
              Sign up →
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
