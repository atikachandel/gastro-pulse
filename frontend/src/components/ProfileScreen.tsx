import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Calendar,
  Clock,
  Pill,
  CheckCircle2,
  MapPin,
  User,
  Activity,
  FileText,
  Video,
  Building2,
} from 'lucide-react'
import { cn, API_BASE_URL, authHeaders, handleAuthError } from '../lib/utils'

interface Appointment {
  status: string
  provider?: string
  specialty?: string
  time?: string
  location?: string
  confirmation_id?: string
  booked_at?: string
  source?: string
}

interface Prescription {
  id: string
  medication: string
  dosage: string
  duration: string
  prescribed_by: string
  doctor_specialty?: string
  consultation_type?: 'clinic_visit' | 'virtual'
  clinic_name?: string | null
  date: string
  status: string
  notes: string
}

interface ProfileData {
  user_id: string
  name: string
  username: string
  member_since: string
  total_scans: number
  latest_score: number | null
  upcoming_appointments: Appointment[]
  past_appointments: Appointment[]
  prescriptions: Prescription[]
}

interface ProfileScreenProps {
  onBack: () => void
}

type Tab = 'upcoming' | 'past' | 'prescriptions'

export default function ProfileScreen({ onBack }: ProfileScreenProps) {
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('upcoming')

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/profile`, {
          headers: authHeaders(),
        })
        if (!res.ok) {
          handleAuthError(res)
        } else {
          const data = await res.json()
          setProfile(data)
        }
      } catch {
        // silent
      }
      setLoading(false)
    }
    fetchProfile()
  }, [])

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'upcoming', label: 'Scheduled', count: profile?.upcoming_appointments.length || 0 },
    { key: 'past', label: 'Past', count: profile?.past_appointments.length || 0 },
    { key: 'prescriptions', label: 'Prescriptions', count: profile?.prescriptions.length || 0 },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="flex-1 flex flex-col items-center px-6 py-6 overflow-y-auto"
    >
      {/* Header */}
      <div className="w-full max-w-md flex items-center gap-3 mb-6">
        <button onClick={onBack} className="text-slate-400 hover:text-slate-200">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-lg font-semibold">My Profile</h2>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-10">
          <Activity className="w-4 h-4 animate-pulse" /> Loading profile...
        </div>
      )}

      {!loading && profile && (
        <div className="w-full max-w-md space-y-5">
          {/* Profile Card */}
          <div className="p-4 rounded-2xl gradient-border space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-primary-500/20 flex items-center justify-center">
                <User className="w-6 h-6 text-primary-400" />
              </div>
              <div>
                <p className="text-base font-semibold">{profile.name}</p>
                <p className="text-xs text-slate-500">@{profile.username}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-surface-200">
              <div className="text-center">
                <p className="text-lg font-bold text-primary-400">{profile.total_scans}</p>
                <p className="text-[10px] text-slate-500">Scans</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-teal-400">{profile.latest_score ?? '—'}</p>
                <p className="text-[10px] text-slate-500">Latest Score</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-orange-400">{profile.upcoming_appointments.length}</p>
                <p className="text-[10px] text-slate-500">Upcoming</p>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex rounded-xl bg-surface-100 p-1 border border-surface-200">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors',
                  activeTab === tab.key
                    ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                    : 'text-slate-500 hover:text-slate-300'
                )}
              >
                {tab.label}
                {tab.count > 0 && (
                  <span className="w-4 h-4 rounded-full bg-primary-500/20 text-[9px] flex items-center justify-center">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="space-y-3">
            {activeTab === 'upcoming' && (
              <>
                {profile.upcoming_appointments.length === 0 ? (
                  <EmptyState icon={<Calendar className="w-8 h-8 text-slate-600" />} text="No scheduled appointments" />
                ) : (
                  profile.upcoming_appointments.map((apt, i) => (
                    <AppointmentCard key={i} appointment={apt} upcoming />
                  ))
                )}
              </>
            )}

            {activeTab === 'past' && (
              <>
                {profile.past_appointments.length === 0 ? (
                  <EmptyState icon={<Clock className="w-8 h-8 text-slate-600" />} text="No past appointments yet" />
                ) : (
                  profile.past_appointments.map((apt, i) => (
                    <AppointmentCard key={i} appointment={apt} />
                  ))
                )}
              </>
            )}

            {activeTab === 'prescriptions' && (
              <>
                {profile.prescriptions.length === 0 ? (
                  <EmptyState icon={<Pill className="w-8 h-8 text-slate-600" />} text="No prescriptions on file" />
                ) : (
                  profile.prescriptions.map((rx) => (
                    <PrescriptionCard key={rx.id} prescription={rx} />
                  ))
                )}
              </>
            )}
          </div>
        </div>
      )}
    </motion.div>
  )
}

function AppointmentCard({ appointment, upcoming }: { appointment: Appointment; upcoming?: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'p-4 rounded-xl border space-y-2',
        upcoming
          ? 'bg-primary-500/5 border-primary-500/20'
          : 'bg-surface-100 border-surface-200'
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-primary-400" />
          <span className="text-sm font-medium">{appointment.provider}</span>
        </div>
        <span className={cn(
          'text-[10px] px-2 py-0.5 rounded-full font-medium',
          upcoming ? 'bg-teal-500/10 text-teal-400' : 'bg-slate-500/10 text-slate-400'
        )}>
          {upcoming ? 'Upcoming' : 'Completed'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
        {appointment.time && (
          <div className="flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-slate-500" />
            {appointment.time}
          </div>
        )}
        {appointment.specialty && (
          <div className="flex items-center gap-1.5">
            <FileText className="w-3 h-3 text-slate-500" />
            {appointment.specialty}
          </div>
        )}
        {appointment.location && (
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3 h-3 text-slate-500" />
            {appointment.location}
          </div>
        )}
        {appointment.confirmation_id && (
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3 h-3 text-teal-400" />
            <span className="font-mono text-teal-400">{appointment.confirmation_id}</span>
          </div>
        )}
      </div>
      {appointment.source && (
        <p className="text-[10px] text-slate-600">
          Booked via {appointment.source === 'auto' ? 'AI auto-triage' : appointment.source === 'chat' ? 'AI Chat' : 'manual scheduling'}
        </p>
      )}
    </motion.div>
  )
}

function PrescriptionCard({ prescription }: { prescription: Prescription }) {
  const isActive = prescription.status === 'active'
  const isVirtual = prescription.consultation_type === 'virtual'
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'p-4 rounded-xl border space-y-2',
        isActive
          ? 'bg-teal-500/5 border-teal-500/20'
          : 'bg-surface-100 border-surface-200'
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Pill className={cn('w-4 h-4', isActive ? 'text-teal-400' : 'text-slate-500')} />
          <span className="text-sm font-medium">{prescription.medication}</span>
        </div>
        <span className={cn(
          'text-[10px] px-2 py-0.5 rounded-full font-medium',
          isActive ? 'bg-teal-500/10 text-teal-400' : 'bg-slate-500/10 text-slate-400'
        )}>
          {isActive ? 'Active' : 'Completed'}
        </span>
      </div>
      <div className="space-y-1.5 text-xs text-slate-400">
        <div className="flex justify-between">
          <span>Dosage</span>
          <span className="text-slate-300">{prescription.dosage}</span>
        </div>
        <div className="flex justify-between">
          <span>Duration</span>
          <span className="text-slate-300">{prescription.duration}</span>
        </div>
        <div className="flex justify-between items-center">
          <span>Prescribed by</span>
          <div className="text-right">
            <span className="text-slate-200 font-medium">{prescription.prescribed_by}</span>
            {prescription.doctor_specialty && (
              <p className="text-[10px] text-primary-400">{prescription.doctor_specialty}</p>
            )}
          </div>
        </div>
        <div className="flex justify-between items-center">
          <span>Consultation</span>
          <div className="flex items-center gap-1.5">
            {isVirtual ? (
              <>
                <Video className="w-3 h-3 text-blue-400" />
                <span className="text-blue-300">Virtual Video Call</span>
              </>
            ) : (
              <>
                <Building2 className="w-3 h-3 text-violet-400" />
                <span className="text-violet-300">Clinic Visit</span>
              </>
            )}
          </div>
        </div>
        {!isVirtual && prescription.clinic_name && (
          <div className="flex justify-between">
            <span>Clinic</span>
            <span className="text-slate-300 text-right max-w-[60%]">{prescription.clinic_name}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Date</span>
          <span className="text-slate-300">{prescription.date}</span>
        </div>
      </div>
      {prescription.notes && (
        <p className="text-[10px] text-slate-500 italic pt-1 border-t border-surface-200">
          {prescription.notes}
        </p>
      )}
    </motion.div>
  )
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 gap-3">
      {icon}
      <p className="text-xs text-slate-500">{text}</p>
    </div>
  )
}
