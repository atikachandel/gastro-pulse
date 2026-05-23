import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ClipboardList, LogOut, MessageCircle, UserCircle } from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import HomeScreen from './components/HomeScreen'
import ScanningScreen from './components/ScanningScreen'
import ResultsScreen from './components/ResultsScreen'
import HistoryScreen from './components/HistoryScreen'
import ChatScreen from './components/ChatScreen'
import ProfileScreen from './components/ProfileScreen'
import PlacementGuide from './components/PlacementGuide'
import ClinicFinderScreen from './components/ClinicFinderScreen'

export type Screen = 'home' | 'placement' | 'scanning' | 'results' | 'history' | 'chat' | 'profile' | 'clinics'

export interface TriageInfo {
  triage_level: 'EMERGENCY' | 'URGENT' | 'ROUTINE' | 'HEALTHY'
  triage_color: string
  urgency: string
  finding?: string
  auto_schedule: boolean
}

export interface AppointmentInfo {
  status: string
  provider?: string
  specialty?: string
  time?: string
  location?: string
  confirmation_id?: string
  clinic_notified?: boolean
  patient_alert_sent?: boolean
  message?: string
}

export interface AnalysisResult {
  score: number
  diagnosis: string
  details: string
  sounds_per_minute?: number
  pattern?: string
  red_flags?: string[]
  action_required: boolean
  recommendation: string
  triage?: TriageInfo
  appointment?: AppointmentInfo | null
  scan_id?: string
  timestamp?: string
}

export interface UserInfo {
  user_id: string
  username: string
  name: string
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('gp_token'))
  const [user, setUser] = useState<UserInfo | null>(() => {
    const saved = localStorage.getItem('gp_user')
    return saved ? JSON.parse(saved) : null
  })

  const handleAuth = (newToken: string, newUser: UserInfo) => {
    setToken(newToken)
    setUser(newUser)
    localStorage.setItem('gp_token', newToken)
    localStorage.setItem('gp_user', JSON.stringify(newUser))
  }

  const handleLogout = () => {
    setToken(null)
    setUser(null)
    localStorage.removeItem('gp_token')
    localStorage.removeItem('gp_user')
    setScreen('home')
    setResult(null)
  }

  const handleScanComplete = (data: AnalysisResult) => {
    setResult(data)
    setScreen('results')
  }

  const handleReset = () => {
    setResult(null)
    setScreen('home')
  }

  // If not authenticated, show auth screen
  if (!token || !user) {
    return (
      <div className="flex flex-col min-h-dvh">
        <header className="flex items-center justify-center py-4 px-6 border-b border-surface-200">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-primary-500 animate-pulse-glow" />
            <h1 className="text-lg font-semibold tracking-tight">
              Gut <span className="text-primary-400">Pulse</span>
            </h1>
          </div>
        </header>
        <main className="flex-1 flex flex-col">
          <AuthScreen onAuth={handleAuth} />
        </main>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-dvh">
      {/* Header */}
      <header className="flex items-center justify-between py-4 px-6 border-b border-surface-200">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-primary-500 animate-pulse-glow" />
          <h1 className="text-lg font-semibold tracking-tight">
            Gut <span className="text-primary-400">Pulse</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-[10px] text-slate-500 hidden sm:block">{user.name}</span>
          <button
            onClick={() => setScreen('profile')}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-full bg-surface-100 border border-surface-200 text-[10px] sm:text-xs text-slate-400 hover:text-slate-200 transition-colors"
          >
            <UserCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Profile</span>
          </button>
          <button
            onClick={() => setScreen('chat')}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/30 text-[10px] sm:text-xs text-primary-400 hover:text-primary-300 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Chat</span>
          </button>
          <button
            onClick={() => setScreen('history')}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-full bg-surface-100 border border-surface-200 text-[10px] sm:text-xs text-slate-400 hover:text-slate-200 transition-colors"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">History</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        <AnimatePresence mode="wait">
          {screen === 'home' && (
            <HomeScreen key="home" onStart={() => setScreen('placement')} />
          )}
          {screen === 'placement' && (
            <PlacementGuide key="placement" onReady={() => setScreen('scanning')} onBack={() => setScreen('home')} />
          )}
          {screen === 'scanning' && (
            <ScanningScreen key="scanning" onComplete={handleScanComplete} />
          )}
          {screen === 'results' && result && (
            <ResultsScreen key="results" result={result} onReset={handleReset} onChat={() => setScreen('chat')} onFindClinic={() => setScreen('clinics')} />
          )}
          {screen === 'history' && (
            <HistoryScreen key="history" onBack={() => setScreen('home')} />
          )}
          {screen === 'chat' && (
            <ChatScreen key="chat" onBack={() => setScreen('home')} lastResult={result} />
          )}
          {screen === 'profile' && (
            <ProfileScreen key="profile" onBack={() => setScreen('home')} />
          )}
          {screen === 'clinics' && (
            <ClinicFinderScreen key="clinics" onBack={() => setScreen(result ? 'results' : 'home')} />
          )}
        </AnimatePresence>
      </main>

      {/* Logout Button - hidden on results/scanning screens */}
      {screen !== 'results' && screen !== 'scanning' && (
        <button
          onClick={handleLogout}
          className="fixed bottom-4 right-4 flex items-center gap-1.5 px-3 py-2 rounded-full bg-surface-100 border border-surface-200 text-xs text-slate-400 hover:text-red-400 hover:border-red-500/30 transition-colors shadow-lg z-50"
        >
          <LogOut className="w-3.5 h-3.5" />
          Logout
        </button>
      )}
    </div>
  )
}
