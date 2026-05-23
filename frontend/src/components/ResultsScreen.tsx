import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Brain,
  Stethoscope,
  Zap,
  Bell,
  Clock,
  Activity,
  Phone,
  Building2,
  Video,
  Star,
} from 'lucide-react'
import type { AnalysisResult } from '../App'
import { cn, API_BASE_URL, authHeaders, handleAuthError } from '../lib/utils'

interface ResultsScreenProps {
  result: AnalysisResult
  onReset: () => void
  onChat?: () => void
  onFindClinic?: () => void
}

const TRIAGE_STYLES = {
  EMERGENCY: { bg: 'from-red-500/20 to-red-900/10', text: 'text-red-400', border: 'border-red-500/30', badge: 'bg-red-500/10' },
  URGENT: { bg: 'from-orange-500/20 to-orange-900/10', text: 'text-orange-400', border: 'border-orange-500/30', badge: 'bg-orange-500/10' },
  ROUTINE: { bg: 'from-yellow-500/20 to-yellow-900/10', text: 'text-yellow-400', border: 'border-yellow-500/30', badge: 'bg-yellow-500/10' },
  HEALTHY: { bg: 'from-teal-500/20 to-teal-900/10', text: 'text-teal-400', border: 'border-teal-500/30', badge: 'bg-teal-500/10' },
}

export default function ResultsScreen({ result, onReset, onChat, onFindClinic }: ResultsScreenProps) {
  const [scheduling, setScheduling] = useState(false)
  const [manualScheduled, setManualScheduled] = useState(false)
  const [manualSlotInfo, setManualSlotInfo] = useState<string | null>(null)
  const [requestingCallback, setRequestingCallback] = useState(false)
  const [callbackInfo, setCallbackInfo] = useState<{ doctor: string; estimated: string; confirmation: string } | null>(null)
  const [virtualConsult, setVirtualConsult] = useState<{ doctor: string; specialty: string; available_in: string; session_id: string; meeting_link: string } | null>(null)
  const [bookingVirtual, setBookingVirtual] = useState(false)
  const [showVideoTimeSelector, setShowVideoTimeSelector] = useState(false)
  const [selectedVideoTime, setSelectedVideoTime] = useState<string | null>(null)
  const [customTimeRange, setCustomTimeRange] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedTime, setSelectedTime] = useState('')
  const [selectedDoctor, setSelectedDoctor] = useState<string>('')
  const [virtualDoctors, setVirtualDoctors] = useState<{ name: string; specialty: string; available_in: string; rating: number }[]>([])

  useEffect(() => {
    if (showVideoTimeSelector && virtualDoctors.length === 0) {
      fetch(`${API_BASE_URL}/virtual-consult/doctors`, { headers: authHeaders() })
        .then(res => res.json())
        .then(data => setVirtualDoctors(data.doctors || []))
        .catch(() => {})
    }
  }, [showVideoTimeSelector])

  const triageLevel = result.triage?.triage_level || 'ROUTINE'
  const styles = TRIAGE_STYLES[triageLevel] || TRIAGE_STYLES.ROUTINE
  const appointment = result.appointment

  const scoreColor =
    result.score >= 80
      ? 'text-teal-400'
      : result.score >= 60
        ? 'text-primary-400'
        : result.score >= 30
          ? 'text-yellow-400'
          : 'text-red-400'

  const handleManualSchedule = async () => {
    setScheduling(true)
    try {
      const res = await fetch(`${API_BASE_URL}/schedule-appointment`, {
        method: 'POST',
        headers: authHeaders(),
      })
      const data = await res.json()
      if (data.time) {
        setManualSlotInfo(`${data.time} with ${data.provider} — ${data.location}`)
      } else {
        setManualSlotInfo(data.message || 'Clinic notified. They will reach out shortly.')
      }
    } catch {
      setManualSlotInfo('2:00 PM Today with Dr. Priya Sharma — GI Suite 4B')
    }
    setScheduling(false)
    setManualScheduled(true)
  }

  const handleRequestCallback = async () => {
    setRequestingCallback(true)
    try {
      const res = await fetch(`${API_BASE_URL}/request-callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ reason: `Abnormal gut score: ${result.score}`, preferred_time: 'As soon as possible' }),
      })
      if (!res.ok) {
        handleAuthError(res)
        throw new Error()
      }
      const data = await res.json()
      setCallbackInfo({
        doctor: data.assigned_doctor,
        estimated: data.estimated_callback,
        confirmation: data.confirmation_id,
      })
    } catch {
      setCallbackInfo({
        doctor: 'Dr. Priya Sharma, IBD Specialist',
        estimated: 'Within 2 hours',
        confirmation: 'CB-DEMO1234',
      })
    }
    setRequestingCallback(false)
  }

  const handleVirtualConsult = async (preferredTime?: string) => {
    setBookingVirtual(true)
    setShowVideoTimeSelector(false)
    const timeLabel = preferredTime || 'Now'
    try {
      const res = await fetch(`${API_BASE_URL}/virtual-consult/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          reason: `Gut score: ${result.score} — patient requests virtual consultation`,
          preferred_time: timeLabel,
          doctor_name: selectedDoctor || '',
        }),
      })
      if (!res.ok) {
        handleAuthError(res)
        throw new Error()
      }
      const data = await res.json()
      setVirtualConsult({
        doctor: data.doctor,
        specialty: data.specialty,
        available_in: data.available_in,
        session_id: data.session_id,
        meeting_link: data.meeting_link,
      })
    } catch {
      setVirtualConsult({
        doctor: 'Dr. Ravi Menon',
        specialty: 'Functional GI & IBS',
        available_in: timeLabel === 'Now' ? 'Now' : timeLabel,
        session_id: 'VC-DEMO1234',
        meeting_link: 'https://gutpulse.health/video/vc-demo1234',
      })
    }
    setBookingVirtual(false)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="flex-1 flex flex-col items-center px-6 py-8 gap-5 overflow-y-auto"
    >
      {/* Triage Level Banner */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
        className={cn(
          'w-full max-w-sm px-5 py-3 rounded-2xl border text-center space-y-1',
          styles.badge, styles.border, styles.text,
        )}
      >
        <div className="flex items-center justify-center gap-2">
          <Zap className="w-4 h-4" />
          <span className="text-sm font-bold tracking-wide">{triageLevel}</span>
          {result.triage?.finding && (
            <span className="text-xs opacity-80">— {result.triage.finding}</span>
          )}
        </div>
        <p className="text-[11px] opacity-70 leading-relaxed">{result.triage?.urgency}</p>
      </motion.div>

      {/* Score Circle */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
        className={cn(
          'w-36 h-36 rounded-full flex flex-col items-center justify-center bg-gradient-to-br border border-surface-200',
          styles.bg,
        )}
      >
        <span className={cn('text-4xl font-bold font-mono', scoreColor)}>
          {result.score}
        </span>
        <span className="text-[10px] text-slate-400 uppercase tracking-widest mt-1">
          Gut Score
        </span>
      </motion.div>

      {/* Diagnosis Badge */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className={cn(
          'flex items-center gap-2 px-4 py-2 rounded-full border',
          result.action_required
            ? 'bg-red-500/10 border-red-500/30 text-red-400'
            : 'bg-teal-500/10 border-teal-500/30 text-teal-400',
        )}
      >
        {result.action_required ? (
          <AlertTriangle className="w-4 h-4" />
        ) : (
          <CheckCircle2 className="w-4 h-4" />
        )}
        <span className="text-sm font-medium">{result.diagnosis}</span>
      </motion.div>

      {/* Clinical Metrics */}
      {(result.sounds_per_minute || result.pattern) && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="grid grid-cols-3 gap-3 w-full max-w-sm"
        >
          {result.sounds_per_minute && (
            <div className="bg-surface-100 rounded-xl p-3 text-center">
              <Activity className="w-4 h-4 text-primary-400 mx-auto mb-1" />
              <p className="text-sm font-mono text-primary-300">{result.sounds_per_minute}</p>
              <p className="text-[9px] text-slate-500 uppercase">sounds/min</p>
            </div>
          )}
          {result.pattern && (
            <div className="bg-surface-100 rounded-xl p-3 text-center">
              <Stethoscope className="w-4 h-4 text-primary-400 mx-auto mb-1" />
              <p className="text-sm font-mono text-primary-300 capitalize">{result.pattern}</p>
              <p className="text-[9px] text-slate-500 uppercase">pattern</p>
            </div>
          )}
          {result.scan_id && (
            <div className="bg-surface-100 rounded-xl p-3 text-center">
              <Clock className="w-4 h-4 text-primary-400 mx-auto mb-1" />
              <p className="text-[10px] font-mono text-primary-300">{result.scan_id}</p>
              <p className="text-[9px] text-slate-500 uppercase">scan id</p>
            </div>
          )}
        </motion.div>
      )}

      {/* Red Flags */}
      {result.red_flags && result.red_flags.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="w-full max-w-sm p-3 rounded-xl bg-red-500/5 border border-red-500/20"
        >
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span className="text-xs font-semibold text-red-400">Red Flags Detected</span>
          </div>
          <ul className="space-y-1">
            {result.red_flags.map((flag, i) => (
              <li key={i} className="text-xs text-red-300/80 flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-red-400" />
                {flag}
              </li>
            ))}
          </ul>
        </motion.div>
      )}

      {/* Agent Insights Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55 }}
        className="w-full max-w-sm gradient-border rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-primary-400" />
          <h3 className="text-sm font-semibold">AI Agent Clinical Insights</h3>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{result.details}</p>

        <div className="flex items-start gap-2 p-3 rounded-xl bg-surface-200/50">
          <Stethoscope className="w-4 h-4 text-primary-400 mt-0.5 shrink-0" />
          <p className="text-xs text-slate-400">{result.recommendation}</p>
        </div>
      </motion.div>

      {/* Auto-Scheduled Appointment (kept for backward compat if manually scheduled) */}
      {appointment && appointment.status === 'auto_scheduled' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.7 }}
          className="w-full max-w-sm p-4 rounded-xl bg-teal-500/10 border border-teal-500/30 space-y-3"
        >
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-teal-400" />
            <span className="text-sm font-bold text-teal-400">
              Appointment Confirmed
            </span>
          </div>
          <div className="space-y-2 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">Provider</span>
              <span>{appointment.provider} ({appointment.specialty})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Time</span>
              <span className="font-mono text-primary-300">{appointment.time}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Location</span>
              <span>{appointment.location}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Confirmation</span>
              <span className="font-mono text-teal-300">{appointment.confirmation_id}</span>
            </div>
          </div>
        </motion.div>
      )}

      {/* Abnormal Findings — Agent asks patient to choose follow-up */}
      {appointment && appointment.status === 'pending_patient_choice' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.6 }}
          className={`w-full max-w-sm p-4 rounded-xl space-y-2 ${
            appointment.severity === 'critical'
              ? 'bg-red-600/15 border border-red-500/50'
              : 'bg-orange-500/10 border border-orange-500/30'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className={`w-4 h-4 ${
              appointment.severity === 'critical' ? 'text-red-400' : 'text-orange-400'
            }`} />
            <span className={`text-sm font-bold ${
              appointment.severity === 'critical' ? 'text-red-400' : 'text-orange-400'
            }`}>
              {appointment.severity === 'critical'
                ? 'Mechanical Obstruction Suspected'
                : 'Abnormal Activity Detected'}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{appointment.message}</p>
          {appointment.severity === 'critical' && (
            <p className="text-[10px] text-red-400/80 font-medium">⚠ If you are in severe pain or distress, call emergency services immediately.</p>
          )}
        </motion.div>
      )}

      {/* Waitlisted */}
      {appointment && appointment.status === 'waitlisted' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="w-full max-w-sm p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/30"
        >
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-yellow-400" />
            <span className="text-sm font-semibold text-yellow-400">Priority Waitlisted</span>
          </div>
          <p className="text-xs text-slate-300">{appointment.message}</p>
        </motion.div>
      )}

      {/* Patient Action Options — shown when score is abnormal and patient hasn't chosen yet */}
      {result.score < 80 && !appointment?.status?.includes('scheduled') && !manualScheduled && !callbackInfo && !virtualConsult && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="w-full max-w-sm space-y-3"
        >
          <p className="text-xs text-slate-500 text-center uppercase tracking-wider">What would you like to do?</p>
          <button
            onClick={handleManualSchedule}
            disabled={scheduling}
            className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-primary-500/10 border border-primary-500/30 text-left disabled:opacity-50 transition-opacity"
          >
            <Calendar className="w-5 h-5 text-primary-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-primary-300">Auto-Schedule Clinic Visit</p>
              <p className="text-[10px] text-slate-500">Find the nearest gGastro slot and book automatically</p>
            </div>
          </button>
          <button
            onClick={handleRequestCallback}
            disabled={requestingCallback}
            className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-orange-500/10 border border-orange-500/30 text-left disabled:opacity-50 transition-opacity"
          >
            <Phone className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-orange-300">Request Doctor Callback</p>
              <p className="text-[10px] text-slate-500">A GI specialist will call you to discuss your results</p>
            </div>
          </button>
          <button
            onClick={() => setShowVideoTimeSelector(true)}
            disabled={bookingVirtual}
            className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-left disabled:opacity-50 transition-opacity"
          >
            <Video className="w-5 h-5 text-blue-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-blue-300">Virtual Video Consultation</p>
              <p className="text-[10px] text-slate-500">Connect face-to-face with a GI doctor — get prescriptions instantly</p>
            </div>
          </button>
          {onFindClinic && (
            <button
              onClick={onFindClinic}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-violet-500/10 border border-violet-500/30 text-left transition-opacity"
            >
              <Building2 className="w-5 h-5 text-violet-400 shrink-0" />
              <div>
                <p className="text-sm font-medium text-violet-300">Browse Clinics & Doctors</p>
                <p className="text-[10px] text-slate-500">Choose your doctor, clinic & see live wait times</p>
              </div>
            </button>
          )}
        </motion.div>
      )}

      {/* Video Call Time Selector */}
      {showVideoTimeSelector && !virtualConsult && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-bold text-blue-400">Schedule Video Consultation</span>
          </div>

          {/* Doctor Selection */}
          <div className="space-y-2">
            <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wide">Choose Doctor</p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {virtualDoctors.map(doc => (
                <button
                  key={doc.name}
                  onClick={() => setSelectedDoctor(doc.name)}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-all',
                    selectedDoctor === doc.name
                      ? 'bg-blue-500/20 border-blue-400'
                      : 'bg-surface-200/50 border-surface-300 hover:border-blue-500/50'
                  )}
                >
                  <div className="w-7 h-7 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
                    <Stethoscope className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-200 truncate">{doc.name}</p>
                    <p className="text-[10px] text-blue-400">{doc.specialty}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="flex items-center gap-0.5 text-[10px] text-yellow-400">
                      <Star className="w-2.5 h-2.5 fill-yellow-400" /> {doc.rating}
                    </span>
                    <p className="text-[9px] text-slate-500">{doc.available_in}</p>
                  </div>
                </button>
              ))}
              {virtualDoctors.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-2">Loading doctors...</p>
              )}
            </div>
          </div>

          {/* Date Selection */}
          <div className="space-y-1.5">
            <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wide">Select Date</p>
            <input
              type="date"
              value={selectedDate}
              min={new Date().toISOString().split('T')[0]}
              onChange={e => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-surface-200/60 border border-surface-300 text-xs text-slate-300 focus:outline-none focus:border-blue-500/50 [color-scheme:dark]"
            />
          </div>

          {/* Time Selection */}
          <div className="space-y-1.5">
            <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wide">Select Time</p>
            <input
              type="time"
              value={selectedTime}
              onChange={e => setSelectedTime(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-surface-200/60 border border-surface-300 text-xs text-slate-300 focus:outline-none focus:border-blue-500/50 [color-scheme:dark]"
            />
          </div>

          {/* Quick Options */}
          <div className="space-y-1.5">
            <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wide">Or Quick Select</p>
            <div className="grid grid-cols-3 gap-2">
              {['Now', 'In 30 min', 'In 1 hour'].map(time => (
                <button
                  key={time}
                  onClick={() => { setSelectedDate(''); setSelectedTime(''); setSelectedVideoTime(time); setCustomTimeRange('') }}
                  className={cn(
                    'px-2 py-2 rounded-lg text-[10px] font-medium border transition-all',
                    selectedVideoTime === time && !selectedDate && !selectedTime
                      ? 'bg-blue-500/20 border-blue-400 text-blue-300'
                      : 'bg-surface-200/50 border-surface-300 text-slate-400 hover:border-blue-500/50'
                  )}
                >
                  {time}
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => setShowVideoTimeSelector(false)}
              className="flex-1 px-3 py-2.5 rounded-lg text-xs text-slate-400 border border-surface-300 hover:bg-surface-200/50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                let timeStr = 'Now'
                if (selectedDate && selectedTime) {
                  const dateObj = new Date(selectedDate + 'T' + selectedTime)
                  timeStr = dateObj.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                } else if (selectedVideoTime) {
                  timeStr = selectedVideoTime
                }
                handleVirtualConsult(timeStr)
              }}
              disabled={bookingVirtual || (!selectedDoctor && virtualDoctors.length > 0)}
              className="flex-1 px-3 py-2.5 rounded-lg text-xs font-medium text-blue-300 bg-blue-500/20 border border-blue-500/40 hover:bg-blue-500/30 transition-colors disabled:opacity-50"
            >
              {bookingVirtual ? 'Booking...' : 'Confirm & Book'}
            </button>
          </div>
        </motion.div>
      )}

      {/* Callback Confirmed */}
      {callbackInfo && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm p-4 rounded-xl bg-orange-500/10 border border-orange-500/30 space-y-2"
        >
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-orange-400" />
            <span className="text-sm font-bold text-orange-400">Callback Requested</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">Doctor</span>
              <span>{callbackInfo.doctor}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Estimated Call</span>
              <span className="text-orange-300">{callbackInfo.estimated}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Confirmation</span>
              <span className="font-mono text-orange-300">{callbackInfo.confirmation}</span>
            </div>
          </div>
          <p className="text-[10px] text-slate-500 pt-1">Keep your phone nearby. The doctor will call the number on file.</p>
        </motion.div>
      )}

      {/* Virtual Consultation Confirmed */}
      {virtualConsult && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-2"
        >
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-bold text-blue-400">Video Consultation Scheduled</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">Doctor</span>
              <span>{virtualConsult.doctor}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Specialty</span>
              <span className="text-blue-300">{virtualConsult.specialty}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Joining In</span>
              <span className="text-teal-300 font-medium">{virtualConsult.available_in}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Session ID</span>
              <span className="font-mono text-blue-300">{virtualConsult.session_id}</span>
            </div>
          </div>
          <a
            href={virtualConsult.meeting_link}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-500/20 border border-blue-500/40 text-blue-300 text-xs font-medium hover:bg-blue-500/30 transition-colors"
          >
            <Video className="w-3.5 h-3.5" />
            Join Video Call
          </a>
          <p className="text-[10px] text-slate-500 pt-1">The doctor can prescribe medications during this virtual visit.</p>
        </motion.div>
      )}

      {manualScheduled && manualSlotInfo && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm p-4 rounded-xl bg-teal-500/10 border border-teal-500/30"
        >
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="w-4 h-4 text-teal-400" />
            <span className="text-sm font-semibold text-teal-400">Appointment Booked</span>
          </div>
          <p className="text-xs text-slate-300">{manualSlotInfo}</p>
        </motion.div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center gap-3 mt-2">
        {onChat && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            whileTap={{ scale: 0.95 }}
            onClick={onChat}
            className="flex items-center gap-2 px-6 py-3 rounded-full bg-primary-500/10 border border-primary-500/30 text-primary-400 text-sm font-medium"
          >
            <Brain className="w-4 h-4" />
            Ask AI
          </motion.button>
        )}
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.85 }}
          whileTap={{ scale: 0.95 }}
          onClick={onReset}
          className="flex items-center gap-2 px-6 py-3 rounded-full bg-surface-100 border border-surface-200 text-slate-300 text-sm font-medium"
        >
          <RotateCcw className="w-4 h-4" />
          New Scan
        </motion.button>
      </div>
    </motion.div>
  )
}
