import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import Head from 'next/head';

const LIGHT_MODE_KEY = 'selfos_light_mode';

export default function Layout({ children, title }) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [lightMode, setLightMode] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const profileRef = useRef(null);
  const mobileMenuRef = useRef(null);

  // Load light mode preference from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(LIGHT_MODE_KEY);
      if (saved === 'true') {
        setLightMode(true);
        document.body.classList.add('light');
      }
    } catch (e) {
      // Ignore
    }
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setProfileOpen(false);
  }, [router.pathname]);

  // Close profile dropdown & mobile menu on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target) && !e.target.closest('[data-mobile-toggle]')) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems = useMemo(
    () => [
      { name: 'Dashboard', path: '/dashboard', icon: '📊' },
      { name: 'Exam Prep', path: '/exam-prep', icon: '📚' },
      { name: 'Results', path: '/results', icon: '📈' },
      { name: 'Habits', path: '/habits', icon: '🌱' },
      { name: 'Tasks', path: '/tasks', icon: '✅' },
      { name: 'Skills', path: '/skills', icon: '🎯' },
      { name: 'Time Tracker', path: '/time-tracker', icon: '⏱️' },
      { name: 'Analytics', path: '/analytics', icon: '📉' },
      { name: 'Friends', path: '/friends', icon: '👥' },
      { name: 'Profile', path: '/profile', icon: '👤' },
    ],
    []
  );

  const toggleMode = useCallback(() => {
    setLightMode((prev) => {
      const next = !prev;
      if (next) {
        document.body.classList.add('light');
      } else {
        document.body.classList.remove('light');
      }
      try {
        localStorage.setItem(LIGHT_MODE_KEY, String(next));
      } catch (e) {
        // Ignore
      }
      return next;
    });
  }, []);

  const initials = useMemo(() => {
    if (!user?.name) return 'EX';
    return user.name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }, [user]);

  // Page title
  const pageTitle = title
    ? `${title} | SelfOS`
    : (() => {
        const path = router.pathname.replace('/', '');
        if (!path) return 'SelfOS';
        const name = path.split('/')[0].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        return `${name} | SelfOS`;
      })();

  return (
    <div className="min-h-screen flex flex-col">
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content="SelfOS — Your personal growth operating system" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      {/* Top Navigation - Executive Style */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-navy-deep/80 border-b border-gold-dim shadow-lg">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-10 h-20 flex items-center justify-between gap-4">
          {/* Brand - Premium Badge */}
          <div className="flex items-center gap-4">
            {/* Mobile hamburger */}
            <button
              data-mobile-toggle="true"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-gold-primary transition-all duration-200 border border-gold-dim"
              aria-label="Toggle menu"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                {mobileMenuOpen ? (
                  <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                ) : (
                  <>
                    <path d="M3 5H17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M3 10H17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M3 15H17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </>
                )}
              </svg>
            </button>

            <Link href="/dashboard">
              <div className="w-14 h-14 rounded-2xl bg-black flex items-center justify-center shadow-[0_0_20px_rgba(212,175,55,0.2)] border border-gold-primary/30 hover:scale-105 transition-transform duration-300">
                <span className="text-3xl bg-gradient-to-br from-gold-primary to-gold-light bg-clip-text text-transparent drop-shadow-[0_0_8px_rgba(212,175,55,0.6)]">⚡</span>
              </div>
            </Link>
            <div className="leading-tight">
              <Link href="/dashboard">
                <p className="text-base font-bold text-gold-primary tracking-wide hover:text-gold-light transition-colors cursor-pointer">SELF OS</p>
              </Link>
            </div>
          </div>

          {/* Center Nav - Refined (Desktop) */}
          <nav className="hidden md:flex items-center gap-2 overflow-x-auto">
            {navItems.map((item) => {
              const active = router.pathname === item.path;
              return (
                <Link key={item.path} href={item.path}>
                  <button
                    className={`relative px-5 py-2.5 rounded-xl text-base font-semibold transition-all duration-200 ${
                      active
                        ? 'bg-gold-primary/15 text-gold-primary shadow-lg ring-1 ring-gold-primary/30'
                        : 'text-gray-300 hover:text-gold-primary hover:bg-white/5'
                    }`}
                  >
                    {active && (
                      <span className="absolute inset-0 bg-gradient-to-r from-gold-primary/10 to-transparent rounded-xl pointer-events-none" />
                    )}
                    <span className="relative z-10">{item.name}</span>
                  </button>
                </Link>
              );
            })}
          </nav>

          {/* Right Side: Status + Profile - Elegant */}
          <div className="flex items-center gap-4">
            {/* Premium Status Indicator */}
            <div className="hidden sm:flex items-center gap-2.5 px-4 py-2 rounded-xl bg-gold-primary/10 border border-gold-primary/20">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-gold-strong" />
              <span className="text-sm text-gold-primary font-semibold tracking-wide">
                Premium Access
              </span>
            </div>

            {/* Theme toggle - Minimalist */}
            <button
              onClick={toggleMode}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-gold-primary transition-all duration-200 border border-gold-dim hover:border-gold-primary"
              title={lightMode ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {lightMode ? '🌙' : '☀️'}
            </button>

            {/* Profile Avatar / Dropdown - Sophisticated */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-all duration-200 border border-transparent hover:border-gold-dim"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-gold-primary to-gold-light flex items-center justify-center text-base font-bold text-navy-deep shadow-lg flex-shrink-0">
                  {initials}
                </div>
                <span className="hidden sm:block text-base text-gold-primary font-semibold max-w-[150px] truncate">
                  {user?.name || 'Executive'}
                </span>
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-navy-rich/95 border border-gold-dim shadow-2xl backdrop-blur-xl overflow-hidden"
                  >
                    <div className="px-5 py-4 border-b border-gold-dim/30 bg-gold-primary/5">
                      <p className="text-sm text-gray-400 font-semibold mb-1 tracking-wide">Signed in as</p>
                      <p className="text-base font-bold text-gold-primary truncate">
                        {user?.email || 'executive@selfos.com'}
                      </p>
                    </div>
                    <div className="py-2">
                      <button
                        onClick={() => {
                          setProfileOpen(false);
                          router.push('/profile');
                        }}
                        className="w-full flex items-center gap-3 px-5 py-3 text-base text-gray-200 hover:bg-gold-primary/10 transition-all"
                      >
                        <span>👤</span>
                        <span className="font-semibold">Profile Analytics</span>
                      </button>
                      <button
                        onClick={() => {
                          setProfileOpen(false);
                          router.push('/profile-enhanced');
                        }}
                        className="w-full flex items-center gap-3 px-5 py-3 text-base text-gray-200 hover:bg-gold-primary/10 transition-all"
                      >
                        <span>✏️</span>
                        <span className="font-semibold">Edit Profile</span>
                      </button>
                      <button
                        onClick={() => {
                          toggleMode();
                          setProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-5 py-3 text-base text-gray-200 hover:bg-gold-primary/10 transition-all md:hidden"
                      >
                        <span>{lightMode ? '🌙' : '☀️'}</span>
                        <span className="font-semibold">{lightMode ? 'Dark Mode' : 'Light Mode'}</span>
                      </button>
                    </div>
                    <div className="border-t border-gold-dim/30 bg-red-500/5">
                      <button
                        onClick={logout}
                        className="w-full flex items-center gap-3 px-5 py-3.5 text-base text-red-400 hover:bg-red-500/10 transition-all font-semibold"
                      >
                        <span>🚪</span>
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 md:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
            {/* Drawer */}
            <motion.nav
              ref={mobileMenuRef}
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed top-0 left-0 bottom-0 w-72 bg-navy-deep/95 backdrop-blur-xl border-r border-gold-dim z-40 md:hidden overflow-y-auto"
            >
              {/* Drawer Header */}
              <div className="flex items-center gap-3 px-6 py-6 border-b border-gold-dim/30">
                <div className="w-10 h-10 rounded-xl bg-black flex items-center justify-center border border-gold-primary/30">
                  <span className="text-xl bg-gradient-to-br from-gold-primary to-gold-light bg-clip-text text-transparent">⚡</span>
                </div>
                <span className="text-lg font-bold text-gold-primary tracking-wide">SELF OS</span>
              </div>

              {/* Nav Items */}
              <div className="py-4 px-3 space-y-1">
                {navItems.map((item) => {
                  const active = router.pathname === item.path;
                  return (
                    <Link key={item.path} href={item.path}>
                      <button
                        onClick={() => setMobileMenuOpen(false)}
                        className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-base font-semibold transition-all duration-200 ${
                          active
                            ? 'bg-gold-primary/15 text-gold-primary ring-1 ring-gold-primary/30'
                            : 'text-gray-300 hover:text-gold-primary hover:bg-white/5'
                        }`}
                      >
                        <span className="text-lg">{item.icon}</span>
                        <span>{item.name}</span>
                      </button>
                    </Link>
                  );
                })}
              </div>

              {/* Drawer Footer */}
              <div className="border-t border-gold-dim/30 px-3 py-4 mt-auto">
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-gold-primary/5">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-primary to-gold-light flex items-center justify-center text-sm font-bold text-navy-deep">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gold-primary truncate">{user?.name || 'Executive'}</p>
                    <p className="text-xs text-gray-500 truncate">{user?.email || ''}</p>
                  </div>
                </div>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>

      {/* Main Content - Premium Spacing */}
      <main className="flex-1 w-full">
        <div className="w-full h-full p-6 sm:p-8 lg:p-10 xl:p-12 max-w-[1920px] mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="w-full h-full"
          >
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
