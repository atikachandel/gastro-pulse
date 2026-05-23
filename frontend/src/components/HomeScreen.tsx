import { motion } from 'framer-motion'
import { Activity, Mic, Shield, Zap, Calendar } from 'lucide-react'

interface HomeScreenProps {
  onStart: () => void
}

export default function HomeScreen({ onStart }: HomeScreenProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="flex-1 flex flex-col items-center justify-center px-6 py-10 gap-10"
    >
      {/* Status Badge */}
      <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-surface-100 border border-surface-200">
        <div className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
        <span className="text-xs font-medium text-slate-400">Acoustic IoT Sensor Ready</span>
      </div>

      {/* Hero Section */}
      <div className="text-center space-y-3">
        <h1 className="text-4xl font-bold tracking-tight">
          Gut Pulse
        </h1>
        <h2 className="text-lg font-medium text-slate-300">
          AI-Powered Gut Health Monitoring, Anytime, Anywhere!
        </h2>
        <p className="text-sm text-slate-400 max-w-xs mx-auto leading-relaxed">
          Turning your smartphone into an Acoustic IoT sensor.
          Record bowel sounds, detect GI flares early, and auto-schedule clinic triage — all from home.
        </p>
      </div>

      {/* Initiate Scan Button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={onStart}
        className="relative w-44 h-44 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 glow-teal-lg flex flex-col items-center justify-center gap-2 cursor-pointer transition-all"
      >
        <Activity className="w-10 h-10 text-white" />
        <span className="text-sm font-semibold text-white tracking-wide">
          INITIATE SCAN
        </span>

        {/* Outer ring animation */}
        <div className="absolute inset-[-8px] rounded-full border-2 border-primary-400/30 animate-ping" />
        <div className="absolute inset-[-16px] rounded-full border border-primary-500/10 animate-pulse" />
      </motion.button>

      {/* Pipeline Info Cards */}
      <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
        <div className="gradient-border p-4 rounded-2xl">
          <Mic className="w-5 h-5 text-primary-400 mb-2" />
          <p className="text-xs font-medium text-slate-300">Acoustic Capture</p>
          <p className="text-[10px] text-slate-500 mt-1">30s high-fidelity borborygmi recording via smartphone mic</p>
        </div>
        <div className="gradient-border p-4 rounded-2xl">
          <Shield className="w-5 h-5 text-primary-400 mb-2" />
          <p className="text-xs font-medium text-slate-300">AI Agent Analysis</p>
          <p className="text-[10px] text-slate-500 mt-1">Whisper + Llama 3.3 agentic clinical reasoning pipeline</p>
        </div>
        <div className="gradient-border p-4 rounded-2xl">
          <Zap className="w-5 h-5 text-yellow-400 mb-2" />
          <p className="text-xs font-medium text-slate-300">Auto-Triage</p>
          <p className="text-[10px] text-slate-500 mt-1">Instant severity classification: Emergency → Routine</p>
        </div>
        <div className="gradient-border p-4 rounded-2xl">
          <Calendar className="w-5 h-5 text-teal-400 mb-2" />
          <p className="text-xs font-medium text-slate-300">Smart Scheduling</p>
          <p className="text-[10px] text-slate-500 mt-1">Flare detected? Auto-books the nearest gGastro slot</p>
        </div>
      </div>
    </motion.div>
  )
}
