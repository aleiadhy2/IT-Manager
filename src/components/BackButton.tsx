import React from 'react';
import { ArrowRight } from 'lucide-react';

interface BackButtonProps {
  onClick: () => void;
  className?: string;
}

export const BackButton: React.FC<BackButtonProps> = ({ onClick, className = '' }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-button-t4 text-[#4A4A5A] hover:text-[#1A1A2E] text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer ${className}`}
      title="رجوع للرئيسية"
      aria-label="رجوع للرئيسية"
    >
      <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
      <span>رجوع للرئيسية</span>
    </button>
  );
};
