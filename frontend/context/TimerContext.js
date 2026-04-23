import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../lib/api';

const TimerContext = createContext();

const TIMER_KEY = 'TIME_TRACKER_STATE_V1';
const TIME_ENTRIES_KEY = 'TIME_ENTRIES_V1';
const LAST_ACTIVITY_KEY = 'LAST_ACTIVITY_TIME';
const INACTIVITY_THRESHOLD = 2 * 60 * 60 * 1000; // 2 hours in milliseconds

export const TimerProvider = ({ children }) => {
  const [entries, setEntries] = useState({});
  const [state, setState] = useState({
    runningSkillId: null,
    startedAt: null,
    currentDate: new Date().toISOString().split('T')[0],
    totals: {},
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [tick, setTick] = useState(0);

  const pauseTimer = useCallback((customEndTime = null) => {
    setState((prev) => {
      if (!prev.runningSkillId || !prev.startedAt) return prev;
      
      const endTime = customEndTime || Date.now();
      const elapsed = Math.floor(
        (endTime - new Date(prev.startedAt).getTime()) / 1000
      );
      
      const date = prev.currentDate;
      const skillId = prev.runningSkillId;
      
      setEntries((prevEntries) => {
        const newEntries = { ...prevEntries };
        if (!newEntries[date]) newEntries[date] = {};
        const entry = newEntries[date][skillId];
        const base = entry ? (typeof entry === 'number' ? entry : entry.seconds || 0) : 0;
        
        newEntries[date][skillId] = {
          seconds: base + Math.max(elapsed, 0),
          locked: true
        };
        return newEntries;
      });
      
      return {
        runningSkillId: null,
        startedAt: null,
        currentDate: date,
        totals: {},
      };
    });
  }, []);

  // Load state and entries from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const rawEntries = window.localStorage.getItem(TIME_ENTRIES_KEY);
        if (rawEntries) setEntries(JSON.parse(rawEntries));
        
        const rawState = window.localStorage.getItem(TIMER_KEY);
        if (rawState) {
          const parsed = JSON.parse(rawState);
          const today = new Date().toISOString().split('T')[0];
          if (parsed.currentDate !== today) {
            parsed.currentDate = today;
          }
          
          // Check for inactivity on mount (handle tab reopen)
          if (parsed.runningSkillId && parsed.startedAt) {
            const lastActivity = parseInt(localStorage.getItem(LAST_ACTIVITY_KEY) || Date.now());
            if (Date.now() - lastActivity > INACTIVITY_THRESHOLD) {
              console.log('Detected long inactivity on mount. Retroactively pausing.');
              pauseTimer(lastActivity + INACTIVITY_THRESHOLD);
            } else {
              setState(parsed);
            }
          } else {
            setState(parsed);
          }
        }
      } catch (err) {
        console.error('Failed to load timer state:', err);
      } finally {
        setIsLoaded(true);
      }
    }
  }, [pauseTimer]);

  // Persist state and entries
  useEffect(() => {
    if (typeof window !== 'undefined' && isLoaded) {
      window.localStorage.setItem(TIME_ENTRIES_KEY, JSON.stringify(entries));
      window.localStorage.setItem(TIMER_KEY, JSON.stringify(state));
    }
  }, [entries, state, isLoaded]);

  // Global Tick
  useEffect(() => {
    let interval;
    if (state.runningSkillId && state.startedAt) {
      interval = setInterval(() => {
        setTick(t => t + 1);
        
        // Check for inactivity
        const lastActivity = parseInt(localStorage.getItem(LAST_ACTIVITY_KEY) || Date.now());
        if (Date.now() - lastActivity > INACTIVITY_THRESHOLD) {
          console.log('Inactivity threshold reached. Pausing timer.');
          pauseTimer();
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [state.runningSkillId, state.startedAt, pauseTimer]);



  const startTimer = useCallback((skillId) => {
    const nowIso = new Date().toISOString();
    const today = nowIso.split('T')[0];
    
    setState((prev) => {
      // If another timer was running, pause it first
      if (prev.runningSkillId && prev.startedAt) {
        const elapsed = Math.floor(
          (Date.now() - new Date(prev.startedAt).getTime()) / 1000
        );
        
        const prevDate = prev.currentDate;
        const prevSkillId = prev.runningSkillId;
        
        setEntries((prevEntries) => {
          const newEntries = { ...prevEntries };
          if (!newEntries[prevDate]) newEntries[prevDate] = {};
          const prevEntry = newEntries[prevDate][prevSkillId];
          const prevTotal = prevEntry ? (typeof prevEntry === 'number' ? prevEntry : prevEntry.seconds || 0) : 0;
          
          newEntries[prevDate][prevSkillId] = {
            seconds: prevTotal + Math.max(elapsed, 0),
            locked: true
          };
          return newEntries;
        });
      }
      
      return {
        runningSkillId: skillId,
        startedAt: nowIso,
        currentDate: today,
        totals: {},
      };
    });
    
    // Update last activity whenever a timer starts
    localStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());
  }, []);

  const clearSkillTime = useCallback((skillId) => {
    setState((prev) => {
      const date = prev.currentDate;
      setEntries((prevEntries) => {
        const newEntries = { ...prevEntries };
        if (newEntries[date]) {
          const entry = newEntries[date][skillId];
          if (entry && entry.locked) return prevEntries; // Cannot delete locked
          delete newEntries[date][skillId];
        }
        return newEntries;
      });
      
      if (prev.runningSkillId === skillId) {
        return { ...prev, runningSkillId: null, startedAt: null };
      }
      return prev;
    });
  }, []);

  const changeTimerDate = useCallback((date) => {
    setState((prev) => {
      if (prev.runningSkillId && prev.startedAt) {
        // We could auto-pause here, or just change the context date
        // Let's auto-pause to be safe when changing dates
        pauseTimer();
      }
      return { ...prev, currentDate: date };
    });
  }, [pauseTimer]);

  return (
    <TimerContext.Provider value={{ 
      entries, 
      setEntries,
      state, 
      setState,
      tick,
      startTimer,
      pauseTimer,
      clearSkillTime,
      changeTimerDate,
      LAST_ACTIVITY_KEY
    }}>
      {children}
    </TimerContext.Provider>
  );
};

export const useTimer = () => useContext(TimerContext);
