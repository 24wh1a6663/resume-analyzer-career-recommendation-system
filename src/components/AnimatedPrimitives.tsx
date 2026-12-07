import React from 'react';
import { motion } from 'motion/react';

export function CareerLensLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="clBrandGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#635BFF" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#clBrandGrad)" />
      <path
        d="M10.5 11.5C10.5 10.6716 11.1716 10 12 10H20C20.8284 10 21.5 10.6716 21.5 11.5V15.5C21.5 18.5376 19.0376 21 16 21C12.9624 21 10.5 18.5376 10.5 15.5V11.5Z"
        stroke="white"
        strokeWidth="2"
      />
      <path d="M13 23.5H19" stroke="white" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="15" r="2" fill="white" />
    </svg>
  );
}

export function PageTransition({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function CircularScoreGauge({
  score,
  label,
  size = 148,
}: {
  score: number;
  label?: string;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 80 ? '#16A36A' : clamped >= 60 ? '#635BFF' : '#F59E0B';
  const tierText =
    clamped >= 80 ? 'Strong Readiness' : clamped >= 60 ? 'Competitive' : 'Needs Improvement';

  return (
    <div className="flex flex-col items-center">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="currentColor"
            className="text-slate-100 dark:text-slate-800"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-3xl font-bold text-[#171B2D] dark:text-white tabular-nums">
            {clamped}
          </span>
          <span className="text-[11px] font-medium text-[#747B91] dark:text-slate-400">out of 100</span>
        </div>
      </div>
      <p className="mt-3 text-xs font-semibold" style={{ color: strokeColor }}>
        {label || tierText}
      </p>
    </div>
  );
}

export function AnimatedProgressBar({
  value,
  color = '#635BFF',
  height = 'h-2',
}: {
  value: number;
  color?: string;
  height?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={`w-full ${height} bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
      />
    </div>
  );
}
