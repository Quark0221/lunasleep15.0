
import React, { useState, useEffect, useRef } from 'react';

interface Props {
  stardust: number;
  onUpdateStardust: (val: number) => void;
  activeRingtone: string;
}

const STORAGE_KEY = 'luna_focus_timer_v2';
const GOAL_SECONDS = 300; 

const BedtimeMonitor: React.FC<Props> = ({ stardust, onUpdateStardust, activeRingtone }) => {
  const [isActive, setIsActive] = useState(false);
  const [isAlerting, setIsAlerting] = useState(false);
  const [elapsed, setElapsed] = useState(0); 
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const { startAt, active } = JSON.parse(saved);
      if (active) {
        setIsActive(true);
        const diff = Math.floor((Date.now() - startAt) / 1000);
        if (diff >= GOAL_SECONDS) handleSuccess();
        else setElapsed(diff);
      }
    }
  }, []);

  const handleSuccess = () => {
    localStorage.removeItem(STORAGE_KEY);
    setIsActive(false);
    onUpdateStardust(100);
    alert("🌙 挑战成功！Luna 奖赏了你 100 ✦！");
    setElapsed(0);
    stopAlarm();
  };

  useEffect(() => {
    if (!isActive) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      stopAlarm();
      return;
    }

    const check = () => {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const { startAt } = JSON.parse(saved);
      const currentElapsed = Math.floor((Date.now() - startAt) / 1000);
      setElapsed(currentElapsed);

      // 如果回到页面发现还没到时间，响铃
      if (!document.hidden && currentElapsed < GOAL_SECONDS) {
        startAlarm();
      }

      if (currentElapsed >= GOAL_SECONDS) handleSuccess();
    };

    intervalRef.current = window.setInterval(check, 1000);
    
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // 用户锁屏或退到后台：停止声音（满足用户“锁屏即停”的要求）
        stopAlarm();
      } else if (isActive && elapsed < GOAL_SECONDS) {
        // 用户回到页面：如果挑战还没结束，立刻重新响铃（提醒用户放下手机）
        startAlarm();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isActive, activeRingtone, elapsed]);

  const startAlarm = () => {
    setIsAlerting(true);
    if (audioRef.current) {
      audioRef.current.loop = true;
      audioRef.current.play().catch(() => {
        // 浏览器可能拦截自动播放，通常需要用户点击后再切回来才能生效
      });
      if (window.navigator.vibrate) window.navigator.vibrate([500, 200, 500]);
    }
  };

  const stopAlarm = () => {
    setIsAlerting(false);
    if (audioRef.current) {
      audioRef.current.pause();
    }
  };

  const formatTime = (s: number) => {
    const rem = Math.max(0, GOAL_SECONDS - s);
    const m = Math.floor(rem / 60);
    const sc = rem % 60;
    return `${m}:${sc.toString().padStart(2, '0')}`;
  };

  return (
    <div className={`sketch-border p-4 sm:p-8 relative overflow-hidden transition-all duration-700 ${isAlerting ? 'ring-[15px] ring-red-400 bg-red-50' : 'bg-white shadow-sm'}`}>
      <audio ref={audioRef} src={activeRingtone} preload="auto" crossOrigin="anonymous" />
      
      {/* 调整 flex 布局确保手机端标题和按钮在一行 */}
      <div className="flex flex-row items-center justify-between mb-6 relative z-10 gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg sm:text-2xl font-hand text-slate-800 tracking-tight leading-tight">睡前离线挑战</h3>
          <p className={`text-[8px] sm:text-[10px] font-black uppercase tracking-widest mt-0.5 ${isAlerting ? 'text-red-500 animate-pulse' : 'text-slate-400'}`}>
            {isAlerting ? '立即锁屏！' : (isActive ? 'Luna 守望中...' : '5 分钟不看手机')}
          </p>
        </div>
        <button 
          onClick={() => {
            if(!isActive) {
              localStorage.setItem(STORAGE_KEY, JSON.stringify({ startAt: Date.now(), active: true }));
              setIsActive(true);
              // 开始时如果已经在应用内，立即响铃提醒
              startAlarm();
            } else {
              if(confirm("确定放弃吗？")) {
                localStorage.removeItem(STORAGE_KEY);
                setIsActive(false);
                setElapsed(0);
                stopAlarm();
              }
            }
          }}
          className={`px-4 py-2 sm:px-6 sm:py-4 sketch-border font-hand text-sm sm:text-lg transition-all active:scale-95 shadow-sm whitespace-nowrap shrink-0 ${
            isActive ? 'bg-red-50 text-red-400' : 'bg-[#FFB7C5] text-white'
          }`}
        >
          {isActive ? '放弃挑战' : '开始挑战'}
        </button>
      </div>

      <div className="flex flex-col items-center py-4 relative z-10">
        <div className={`w-28 h-28 sm:w-36 sm:h-36 sketch-border flex items-center justify-center text-5xl sm:text-6xl mb-6 transition-all duration-700 ${
          isAlerting ? 'bg-red-400 scale-105 rotate-6' : (isActive ? 'bg-indigo-50 shadow-inner' : 'bg-slate-50 opacity-40')
        }`}>
          {isAlerting ? '🤯' : (isActive ? '💤' : '🌙')}
        </div>

        <div className="text-center w-full">
          {isActive ? (
            <div className="space-y-3">
              <p className={`text-base sm:text-xl font-hand ${isAlerting ? 'text-red-600 font-bold' : 'text-slate-600'}`}>
                {isAlerting ? '锁屏是唯一的解药！' : '倒计时结束前请勿开启：'}
              </p>
              <div className={`text-5xl sm:text-6xl font-hand bg-white sketch-border inline-block px-8 py-3 shadow-sm ${isAlerting ? 'text-red-500 border-red-500 border-4 animate-shake' : 'text-indigo-400'}`}>
                {formatTime(elapsed)}
              </div>
            </div>
          ) : (
            <div className="space-y-1 opacity-60">
              <p className="text-slate-400 font-hand text-sm italic tracking-tight">“如果不放下，Luna 就要大吵大闹了。”</p>
            </div>
          )}
        </div>
      </div>
      
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px) rotate(-1deg); }
          75% { transform: translateX(5px) rotate(1deg); }
        }
        .animate-shake { animation: shake 0.2s ease-in-out infinite; }
      `}</style>
    </div>
  );
};

export default BedtimeMonitor;
