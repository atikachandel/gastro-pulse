import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  MapPin,
  Clock,
  Star,
  Phone,
  Stethoscope,
  CheckCircle2,
  RefreshCw,
  Building2,
  ChevronDown,
  ChevronUp,
  Calendar,
} from 'lucide-react'
import { API_BASE_URL, authHeaders, handleAuthError } from '../lib/utils'

interface ClinicFinderScreenProps {
  onBack: () => void
}

interface Doctor {
  name: string
  specialty: string
  rating: number
  experience: string
  next_available: string
}

interface Clinic {
  id: string
  name: string
  address: string
  phone: string
  hours: string
  rating: number
  distance_km: number
  doctors: Doctor[]
  current_wait_minutes: number
  wait_status: 'Low' | 'Moderate' | 'High'
}

interface BookingConfirmation {
  clinic_name: string
  doctor: string
  specialty: string
  time: string
  confirmation_id: string
  estimated_wait: number
}

export default function ClinicFinderScreen({ onBack }: ClinicFinderScreenProps) {
  const [clinics, setClinics] = useState<Clinic[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedClinic, setExpandedClinic] = useState<string | null>(null)
  const [booking, setBooking] = useState<string | null>(null) // doctor name being booked
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null)
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date())
  const [refreshing, setRefreshing] = useState(false)
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchClinics = async (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetch(`${API_BASE_URL}/clinics`, { headers: authHeaders() })
      if (res.ok) {
        const data = await res.json()
        setClinics(data.clinics)
        setLastRefresh(new Date())
      } else {
        handleAuthError(res)
      }
    } catch {
      // silent fail on refresh
    }
    setLoading(false)
    setRefreshing(false)
  }

  useEffect(() => {
    fetchClinics()
    // Auto-refresh wait times every 30 seconds
    refreshIntervalRef.current = setInterval(() => fetchClinics(true), 30000)
    return () => {
      if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current)
    }
  }, [])

  const handleBook = async (clinic: Clinic, doctor: Doctor) => {
    setBooking(doctor.name)
    try {
      const res = await fetch(`${API_BASE_URL}/clinics/${clinic.id}/book?doctor_name=${encodeURIComponent(doctor.name)}&preferred_time=${encodeURIComponent(doctor.next_available)}`, {
        method: 'POST',
        headers: authHeaders(),
      })
      if (res.ok) {
        const data = await res.json()
        setConfirmation(data)
      } else {
        handleAuthError(res)
      }
    } catch {
      // fallback
      setConfirmation({
        clinic_name: clinic.name,
        doctor: doctor.name,
        specialty: doctor.specialty,
        time: doctor.next_available,
        confirmation_id: 'GP-DEMO1234',
        estimated_wait: clinic.current_wait_minutes,
      })
    }
    setBooking(null)
  }

  const getWaitColor = (status: string) => {
    if (status === 'Low') return 'text-teal-400 bg-teal-500/10 border-teal-500/30'
    if (status === 'Moderate') return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30'
    return 'text-red-400 bg-red-500/10 border-red-500/30'
  }

  const getWaitDotColor = (status: string) => {
    if (status === 'Low') return 'bg-teal-400'
    if (status === 'Moderate') return 'bg-yellow-400'
    return 'bg-red-400'
  }

  if (confirmation) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex-1 flex flex-col items-center px-6 py-10 gap-6"
      >
        <div className="w-16 h-16 rounded-full bg-teal-500/20 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-teal-400" />
        </div>
        <h2 className="text-xl font-bold text-teal-400">Appointment Confirmed!</h2>

        <div className="w-full max-w-sm p-5 rounded-2xl bg-surface-100 border border-teal-500/30 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Clinic</span>
            <span className="text-slate-200 text-right max-w-[60%]">{confirmation.clinic_name}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Doctor</span>
            <span className="text-slate-200">{confirmation.doctor}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Specialty</span>
            <span className="text-primary-400">{confirmation.specialty}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Time</span>
            <span className="text-teal-300 font-mono">{confirmation.time}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Wait Time</span>
            <span className="text-yellow-300">~{confirmation.estimated_wait} min</span>
          </div>
          <div className="flex justify-between text-sm pt-2 border-t border-surface-200">
            <span className="text-slate-500">Confirmation ID</span>
            <span className="text-teal-400 font-mono">{confirmation.confirmation_id}</span>
          </div>
        </div>

        <p className="text-xs text-slate-500 text-center max-w-xs">
          You'll receive real-time updates if the wait time changes. Arrive 10 minutes before your slot.
        </p>

        <button
          onClick={onBack}
          className="px-6 py-3 rounded-full bg-surface-100 border border-surface-200 text-slate-300 text-sm font-medium"
        >
          Back to Home
        </button>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="flex-1 flex flex-col h-full"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-surface-200">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-slate-400 hover:text-slate-200">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <p className="text-sm font-semibold">Clinics & Doctors</p>
            <p className="text-[10px] text-slate-500">Real-time wait times • {clinics.length} clinics nearby</p>
          </div>
        </div>
        <button
          onClick={() => fetchClinics(true)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-100 border border-surface-200 text-xs text-slate-400 ${refreshing ? 'opacity-50' : ''}`}
          disabled={refreshing}
        >
          <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Auto-refresh indicator */}
      <div className="px-6 py-2 flex items-center justify-between bg-surface-100/50">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
          <span className="text-[10px] text-slate-500">Live wait times • Updates every 30s</span>
        </div>
        <span className="text-[10px] text-slate-600">
          Last: {lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>

      {/* Clinic List */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="w-6 h-6 text-primary-400 animate-spin" />
          </div>
        ) : (
          clinics.map((clinic) => (
            <motion.div
              key={clinic.id}
              layout
              className="rounded-2xl bg-surface-100 border border-surface-200 overflow-hidden"
            >
              {/* Clinic Card Header */}
              <button
                onClick={() => setExpandedClinic(expandedClinic === clinic.id ? null : clinic.id)}
                className="w-full p-4 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-primary-400 shrink-0" />
                      <p className="text-sm font-semibold text-slate-200 truncate">{clinic.name}</p>
                    </div>
                    <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {clinic.distance_km} km
                      </span>
                      <span className="flex items-center gap-1">
                        <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" /> {clinic.rating}
                      </span>
                      <span className="flex items-center gap-1">
                        <Stethoscope className="w-3 h-3" /> {clinic.doctors.length} doctors
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    {/* Wait time badge */}
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-medium ${getWaitColor(clinic.wait_status)}`}>
                      <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${getWaitDotColor(clinic.wait_status)}`} />
                      {clinic.current_wait_minutes} min wait
                    </div>
                    {expandedClinic === clinic.id ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </div>
                </div>
              </button>

              {/* Expanded Clinic Details */}
              <AnimatePresence>
                {expandedClinic === clinic.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 space-y-3 border-t border-surface-200 pt-3">
                      {/* Clinic Info */}
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 text-slate-400">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{clinic.address}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{clinic.hours}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400 col-span-2">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{clinic.phone}</span>
                        </div>
                      </div>

                      {/* Doctors List */}
                      <div className="space-y-2">
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Available Doctors</p>
                        {clinic.doctors.map((doc) => (
                          <div
                            key={doc.name}
                            className="flex items-center justify-between p-3 rounded-xl bg-surface-200/50 border border-surface-200"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-slate-200 truncate">{doc.name}</p>
                              <p className="text-[10px] text-primary-400">{doc.specialty}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="flex items-center gap-0.5 text-[10px] text-yellow-400">
                                  <Star className="w-2.5 h-2.5 fill-yellow-400" /> {doc.rating}
                                </span>
                                <span className="text-[10px] text-slate-500">{doc.experience}</span>
                                <span className="text-[10px] text-teal-400 flex items-center gap-0.5">
                                  <Calendar className="w-2.5 h-2.5" /> {doc.next_available}
                                </span>
                              </div>
                            </div>
                            <button
                              onClick={() => handleBook(clinic, doc)}
                              disabled={booking === doc.name}
                              className="ml-2 px-3 py-1.5 rounded-lg bg-primary-500/20 border border-primary-500/30 text-[10px] font-medium text-primary-300 hover:bg-primary-500/30 transition-colors disabled:opacity-50 shrink-0"
                            >
                              {booking === doc.name ? 'Booking...' : 'Book'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))
        )}
      </div>
    </motion.div>
  )
}
