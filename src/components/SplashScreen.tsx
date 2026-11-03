import React, { useEffect, useState } from 'react';
import { Server, Wrench, Shield, Sparkles } from 'lucide-react';

import { db } from '../data/localDb';

interface SplashScreenProps {
  onFinish?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Trigger automatic pull sync from server to phone during splash screen
    db.syncFromServerToPhone().catch((err) => {
      console.warn('Background auto-sync during splash screen:', err);
    });

    // Smooth progress bar over 5 seconds (5000ms)
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 2;
      });
    }, 100);

    return () => clearInterval(interval);
  }, []);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#121422] via-[#1A1C30] to-[#0A0B14] text-white p-6 select-none overflow-hidden"
    >
      {/* Decorative ambient glowing backdrops */}
      <div className="absolute w-96 h-96 -top-20 -left-20 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute w-96 h-96 -bottom-20 -right-20 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full space-y-7 animate-in fade-in duration-700">
        {/* Animated App Logo with glowing concentric rings */}
        <div className="relative">
          {/* Pulsing glow ring */}
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-tr from-[#4A90D9] to-indigo-500 blur-xl opacity-60 animate-pulse" />
          
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-gradient-to-tr from-[#1E293B] via-[#2A3353] to-[#4A90D9] p-0.5 shadow-2xl border border-white/20 flex items-center justify-center">
            <div className="w-full h-full rounded-[22px] bg-[#141829]/90 flex items-center justify-center relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-b from-blue-500/20 to-transparent pointer-events-none" />
              <div className="relative flex items-center justify-center">
                <Server className="w-12 h-12 sm:w-14 sm:h-14 text-[#4A90D9] drop-shadow-lg" />
                <div className="absolute -bottom-1 -right-1 p-1.5 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-md">
                  <Wrench className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Brand & App Title */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-400/30 text-blue-300 text-xs font-bold tracking-wide">
            <Shield className="w-3.5 h-3.5 text-blue-400" />
            <span>الإدارة العامة لتقنية المعلومات</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-snug drop-shadow-md">
            نظام إدارة عمليات الصيانة والدعم الفني
          </h1>

          <p className="text-xs sm:text-sm text-gray-400 font-medium">
            منظومة إدارة الأصول التقنية والبلاغات وحوكمة المخزون
          </p>
        </div>

        {/* Smooth 3-Second Loading Progress Bar */}
        <div className="w-full max-w-xs space-y-2 pt-2">
          <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden p-0.5">
            <div
              className="h-full bg-gradient-to-r from-[#4A90D9] via-indigo-400 to-purple-400 rounded-full transition-all duration-150 ease-out shadow-sm shadow-[#4A90D9]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-gray-400 font-medium px-1">
            <span className="flex items-center gap-1 text-[#4A90D9]">
              <Sparkles className="w-3 h-3 animate-spin" />
              <span>جاري تهيئة النظام...</span>
            </span>
            <span className="font-mono text-gray-500">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
