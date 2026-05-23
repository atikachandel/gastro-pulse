import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, ArrowLeft, CheckCircle2, Smartphone, Volume2 } from 'lucide-react'

interface PlacementGuideProps {
  onReady: () => void
  onBack: () => void
}

const STEPS = [
  {
    title: 'Find a Quiet Space',
    description: 'Sit or lie down in a quiet environment. Background noise can interfere with bowel sound detection.',
    tip: 'Tip: A bed or couch works best. Avoid areas near fans or TVs.',
  },
  {
    title: 'Expose Your Abdomen',
    description: 'Gently lift or adjust your clothing to expose your belly area. Direct contact gives the clearest audio.',
    tip: 'Tip: Phone-on-skin captures 3x better signal than through fabric.',
  },
  {
    title: 'Place Phone on Abdomen',
    description: 'Place your phone flat (screen up) on your belly, just below and to the right of your navel. This is the ideal position for capturing gut sounds.',
    tip: 'Tip: The right lower quadrant (RLQ) has the most active bowel sounds.',
  },
  {
    title: 'Stay Still for 30 Seconds',
    description: 'Once recording starts, remain still and breathe normally. Avoid talking or moving — the mic will pick up everything.',
    tip: 'Tip: Close your eyes and relax. Normal breathing won\'t affect the reading.',
  },
]

export default function PlacementGuide({ onReady, onBack }: PlacementGuideProps) {
  const [step, setStep] = useState(0)

  const isLast = step === STEPS.length - 1
  const current = STEPS[step]

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="flex-1 flex flex-col items-center px-6 py-8 gap-6"
    >
      {/* Header */}
      <div className="w-full flex items-center justify-between max-w-sm">
        <button onClick={step === 0 ? onBack : () => setStep(step - 1)} className="text-slate-400 hover:text-slate-200">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-xs text-slate-500 font-medium">Step {step + 1} of {STEPS.length}</span>
        <div className="w-5" />
      </div>

      {/* Progress dots */}
      <div className="flex gap-2">
        {STEPS.map((_, i) => (
          <div
            key={i}
            className={`w-2 h-2 rounded-full transition-colors ${i <= step ? 'bg-primary-400' : 'bg-surface-200'}`}
          />
        ))}
      </div>

      {/* Illustration */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-sm flex flex-col items-center gap-5"
        >
          {/* SVG Demo Illustration */}
          <div className="w-64 h-64 relative flex items-center justify-center">
            {step === 0 && <QuietSpaceIllustration />}
            {step === 1 && <ExposeAbdomenIllustration />}
            {step === 2 && <PhonePlacementIllustration />}
            {step === 3 && <StayStillIllustration />}
          </div>

          {/* Text */}
          <div className="text-center space-y-2">
            <h2 className="text-xl font-bold text-slate-100">{current.title}</h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xs">{current.description}</p>
          </div>

          {/* Tip card */}
          <div className="w-full p-3 rounded-xl bg-primary-500/10 border border-primary-500/20">
            <p className="text-xs text-primary-300 text-center">{current.tip}</p>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Action Button */}
      <div className="mt-auto w-full max-w-sm">
        {isLast ? (
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={onReady}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-primary-500 to-teal-500 text-white font-semibold flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            I'm Ready — Start Scan
          </motion.button>
        ) : (
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setStep(step + 1)}
            className="w-full py-4 rounded-2xl bg-primary-500/20 border border-primary-500/30 text-primary-300 font-semibold flex items-center justify-center gap-2"
          >
            Next
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        )}
      </div>
    </motion.div>
  )
}

// ── SVG Illustrations ─────────────────────────────────────────────

function QuietSpaceIllustration() {
  return (
    <svg viewBox="0 0 200 200" className="w-full h-full" fill="none">
      {/* Room outline */}
      <rect x="30" y="50" width="140" height="110" rx="8" stroke="currentColor" className="text-surface-200" strokeWidth="1.5" />
      {/* Bed/couch */}
      <rect x="50" y="110" width="100" height="35" rx="6" className="fill-surface-100 stroke-primary-500/40" strokeWidth="1.5" />
      <rect x="55" y="115" width="30" height="25" rx="4" className="fill-primary-500/10" />
      {/* Person silhouette lying down */}
      <ellipse cx="100" cy="120" rx="35" ry="8" className="fill-primary-500/20" />
      <circle cx="72" cy="118" r="8" className="fill-slate-600" />
      <rect x="78" y="114" width="50" height="10" rx="5" className="fill-slate-700" />
      {/* Quiet waves crossed out */}
      <g className="text-slate-500">
        <path d="M150 70 Q155 65 160 70 Q165 75 170 70" stroke="currentColor" strokeWidth="1.5" fill="none" opacity="0.4" />
        <line x1="148" y1="62" x2="172" y2="78" stroke="currentColor" strokeWidth="2" className="text-red-400" />
      </g>
      {/* Moon/quiet symbol */}
      <path d="M55 70 A12 12 0 1 0 55 94 A9 9 0 1 1 55 70" className="fill-primary-400/30" />
    </svg>
  )
}

function ExposeAbdomenIllustration() {
  return (
    <svg viewBox="0 0 200 200" className="w-full h-full" fill="none">
      {/* Person torso */}
      <path d="M70 60 Q100 55 130 60 L135 160 Q100 165 65 160 Z" className="fill-slate-700/50 stroke-surface-200" strokeWidth="1.5" />
      {/* Exposed belly area */}
      <ellipse cx="100" cy="125" rx="28" ry="22" className="fill-amber-500/10 stroke-primary-400/50" strokeWidth="1.5" strokeDasharray="4 3" />
      {/* T-shirt rolled up */}
      <path d="M68 60 Q100 55 132 60 L130 95 Q100 100 70 95 Z" className="fill-surface-100 stroke-surface-200" strokeWidth="1.5" />
      {/* Arrow pointing to belly */}
      <path d="M155 125 L135 125" stroke="currentColor" className="text-primary-400" strokeWidth="2" markerEnd="url(#arrowhead)" />
      <text x="150" y="115" className="fill-primary-400 text-[8px]" textAnchor="middle">expose</text>
      <defs>
        <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6" fill="none" stroke="currentColor" className="text-primary-400" strokeWidth="1" />
        </marker>
      </defs>
    </svg>
  )
}

function PhonePlacementIllustration() {
  return (
    <svg viewBox="0 0 200 200" className="w-full h-full" fill="none">
      {/* Person torso lying */}
      <ellipse cx="100" cy="120" rx="50" ry="35" className="fill-slate-700/30 stroke-surface-200" strokeWidth="1.5" />
      {/* Belly button */}
      <circle cx="100" cy="115" r="2.5" className="fill-slate-500" />
      {/* Quadrant lines */}
      <line x1="100" y1="88" x2="100" y2="152" stroke="currentColor" className="text-surface-200" strokeWidth="0.5" strokeDasharray="3 3" />
      <line x1="52" y1="120" x2="148" y2="120" stroke="currentColor" className="text-surface-200" strokeWidth="0.5" strokeDasharray="3 3" />
      {/* Right Lower Quadrant highlight */}
      <path d="M100 120 L100 150 Q75 150 60 135 L60 120 Z" className="fill-primary-500/15 stroke-primary-500/40" strokeWidth="1" />
      <text x="80" y="140" className="fill-primary-400/60 text-[6px]" textAnchor="middle">RLQ</text>
      {/* Phone placed */}
      <rect x="72" y="122" width="22" height="38" rx="4" className="fill-slate-800 stroke-primary-400" strokeWidth="2">
        <animate attributeName="opacity" values="1;0.7;1" dur="2s" repeatCount="indefinite" />
      </rect>
      {/* Phone screen */}
      <rect x="74" y="125" width="18" height="30" rx="2" className="fill-primary-500/20" />
      {/* Mic icon on phone */}
      <circle cx="83" cy="138" r="4" className="fill-primary-500/30" />
      <rect x="81.5" y="134" width="3" height="6" rx="1.5" className="fill-primary-400" />
      {/* Placement arrow */}
      <path d="M120 95 Q105 105 90 125" stroke="currentColor" className="text-teal-400" strokeWidth="1.5" fill="none" strokeDasharray="4 2" markerEnd="url(#arrow2)" />
      <text x="128" y="92" className="fill-teal-400 text-[7px]" textAnchor="middle">place here</text>
      {/* Sound waves from belly */}
      <path d="M65 130 Q60 125 65 120" stroke="currentColor" className="text-primary-400" strokeWidth="1" opacity="0.5">
        <animate attributeName="opacity" values="0.5;1;0.5" dur="1.5s" repeatCount="indefinite" />
      </path>
      <path d="M58 133 Q52 125 58 117" stroke="currentColor" className="text-primary-400" strokeWidth="1" opacity="0.3">
        <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1.5s" repeatCount="indefinite" begin="0.3s" />
      </path>
      <defs>
        <marker id="arrow2" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6" fill="none" stroke="currentColor" className="text-teal-400" strokeWidth="1" />
        </marker>
      </defs>
    </svg>
  )
}

function StayStillIllustration() {
  return (
    <svg viewBox="0 0 200 200" className="w-full h-full" fill="none">
      {/* Person lying peacefully */}
      <ellipse cx="100" cy="125" rx="55" ry="25" className="fill-slate-700/20 stroke-surface-200" strokeWidth="1" />
      {/* Head */}
      <circle cx="50" cy="118" r="12" className="fill-slate-600" />
      {/* Body */}
      <rect x="60" y="112" width="70" height="18" rx="9" className="fill-slate-700" />
      {/* Phone on belly with glow */}
      <rect x="95" y="107" width="14" height="24" rx="3" className="fill-slate-800 stroke-primary-400" strokeWidth="1.5" />
      <rect x="97" y="109" width="10" height="18" rx="1.5" className="fill-primary-500/20" />
      {/* Circular recording pulse */}
      <circle cx="102" cy="119" r="18" className="stroke-primary-400" strokeWidth="0.5" fill="none" opacity="0.3">
        <animate attributeName="r" values="18;28;18" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.3;0;0.3" dur="2s" repeatCount="indefinite" />
      </circle>
      <circle cx="102" cy="119" r="12" className="stroke-primary-400" strokeWidth="0.5" fill="none" opacity="0.5">
        <animate attributeName="r" values="12;22;12" dur="2s" repeatCount="indefinite" begin="0.5s" />
        <animate attributeName="opacity" values="0.5;0;0.5" dur="2s" repeatCount="indefinite" begin="0.5s" />
      </circle>
      {/* Timer badge */}
      <rect x="130" y="80" width="45" height="22" rx="11" className="fill-surface-100 stroke-primary-500/30" strokeWidth="1" />
      <text x="152" y="94" className="fill-primary-400 text-[9px]" textAnchor="middle">0:30</text>
      {/* Breathing indicator */}
      <path d="M48 145 Q65 138 82 145 Q99 152 116 145" stroke="currentColor" className="text-teal-400/40" strokeWidth="1" fill="none">
        <animate attributeName="d" values="M48 145 Q65 138 82 145 Q99 152 116 145;M48 145 Q65 142 82 145 Q99 148 116 145;M48 145 Q65 138 82 145 Q99 152 116 145" dur="3s" repeatCount="indefinite" />
      </path>
      <text x="82" y="160" className="fill-teal-400/50 text-[6px]" textAnchor="middle">breathe normally</text>
      {/* Checkmarks */}
      <g className="text-teal-400" opacity="0.6">
        <circle cx="160" cy="130" r="8" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M156 130 L159 133 L165 127" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </g>
    </svg>
  )
}
