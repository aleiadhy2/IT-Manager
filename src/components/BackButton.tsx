import React from 'react';
import { ArrowRight } from 'lucide-react';

interface BackButtonProps {
  onClick: () => void;
  className?: string;
}

export const BackButton: React.FC<BackButtonProps> = ({ onClick, className = '' }) => {
  return (
    <button
      onClick={onClick}
      className={`absolute top-4 right-4 p-2 rounded-full glass-button-t4 text-[#4A4A5A] hover:text-[#1A1A2E] z-10 shadow-sm transition-all active:scale-95 cursor-pointer ${className}`}
      title="رجوع للرئيسية"
    >
      <ArrowRight className="w-6 h-6" />
    </button>
  );
};
