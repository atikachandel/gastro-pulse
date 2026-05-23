import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Minus,
  Activity,
  Calendar,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'
import { cn, API_BASE_URL, authHeaders, handleAuthError } from '../lib/utils'

interface ScanRecord {
  scan_id: string
  timestamp: string
  score: number
  diagnosis: string
  triage_level: string
  appointment: {
    status: string
    provider?: string
    time?: string
    location?: string
    confirmation_id?: string
  } | null
}

interface HistoryData {
  patient_id: string
  total_scans: number
  scans: ScanRecord[]
  trend: string
}

interface HistoryScreenProps {
  onBack: () => void
}

const TRIAGE_COLORS: Record<string, string> = {
  EMERGENCY: 'text-red-400 bg-red-500/10 border-red-500/30',
  URGENT: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
  ROUTINE: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
  HEALTHY: 'text-teal-400 bg-teal-500/10 border-teal-500/30',
}

export default function HistoryScreen({ onBack }: HistoryScreenProps) {
  const [history, setHistory] = useState<HistoryData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/patient-history`, {
          headers: authHeaders(),
        })
        if (!res.ok) {
          handleAuthError(res)
        } else {
          const data = await res.json()
          setHistory(data)
        }
      } catch {
        // Backend unreachable
      }
      setLoading(false)
    }
    fetchHistory()
  }, [])

  const TrendIcon = () => {
    if (!history) return null
    if (history.trend === 'improving') return <TrendingUp className="w-4 h-4 text-teal-400" />
    if (history.trend === 'declining') return <TrendingDown className="w-4 h-4 text-red-400" />
    return <Minus className="w-4 h-4 text-slate-400" />
  }

  const trendLabel = (trend: string) => {
    if (trend === 'improving') return 'Improving'
    if (trend === 'declining') return 'Declining'
    if (trend === 'stable') return 'Stable'
    return 'Not enough data'
  }

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp)
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="flex-1 flex flex-col px-6 py-6 gap-5 overflow-y-auto"
    >
      {/* Back Button */}
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 self-start"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </motion.button>

      {/* Title */}
      <div className="text-center space-y-1">
        <h2 className="text-xl font-bold tracking-tight">Patient History</h2>
        <p className="text-xs text-slate-500">All acoustic scans from this session</p>
      </div>

      {loading && (
        <div className="flex-1 flex items-center justify-center">
          <Activity className="w-6 h-6 text-primary-400 animate-pulse" />
        </div>
      )}

      {!loading && (!history || history.total_scans === 0) && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <Activity className="w-10 h-10 text-slate-600" />
          <p className="text-sm text-slate-500">No scans recorded yet.</p>
          <p className="text-xs text-slate-600">Complete a gut health scan to see history here.</p>
        </div>
      )}

      {!loading && history && history.total_scans > 0 && (
        <>
          {/* Summary Card */}
          <div className="gradient-border rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Total Scans</p>
                <p className="text-2xl font-bold font-mono text-primary-300">{history.total_scans}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 uppercase tracking-wider">Trend</p>
                <div className="flex items-center gap-1.5 justify-end mt-1">
                  <TrendIcon />
                  <span className={cn(
                    'text-sm font-medium',
                    history.trend === 'improving' && 'text-teal-400',
                    history.trend === 'declining' && 'text-red-400',
                    history.trend === 'stable' && 'text-slate-400',
                  )}>
                    {trendLabel(history.trend)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Scan List */}
          <div className="space-y-3">
            {history.scans.map((scan, i) => (
              <motion.div
                key={scan.scan_id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="bg-surface-100 rounded-xl p-4 space-y-3 border border-surface-200"
              >
                {/* Top Row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center font-mono font-bold text-sm',
                      scan.score >= 80 ? 'bg-teal-500/20 text-teal-400' :
                      scan.score >= 60 ? 'bg-primary-500/20 text-primary-400' :
                      scan.score >= 30 ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-red-500/20 text-red-400',
                    )}>
                      {scan.score}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-200">{scan.diagnosis}</p>
                      <p className="text-[10px] text-slate-500 font-mono">{scan.scan_id}</p>
                    </div>
                  </div>
                  <span className={cn(
                    'text-[10px] font-bold px-2 py-1 rounded-full border',
                    TRIAGE_COLORS[scan.triage_level] || TRIAGE_COLORS.ROUTINE,
                  )}>
                    {scan.triage_level}
                  </span>
                </div>

                {/* Timestamp */}
                <p className="text-[10px] text-slate-500">{formatTime(scan.timestamp)}</p>

                {/* Appointment info if any */}
                {scan.appointment && scan.appointment.status === 'auto_scheduled' && (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-teal-500/5 border border-teal-500/20">
                    <Calendar className="w-3.5 h-3.5 text-teal-400" />
                    <span className="text-[11px] text-teal-300">
                      Booked: {scan.appointment.time} — {scan.appointment.provider}
                    </span>
                  </div>
                )}

                {scan.triage_level === 'EMERGENCY' || scan.triage_level === 'URGENT' ? (
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3 h-3 text-red-400" />
                    <span className="text-[10px] text-red-400">Action was required</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3 h-3 text-teal-400/60" />
                    <span className="text-[10px] text-slate-500">No action needed</span>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </>
      )}
    </motion.div>
  )
}
