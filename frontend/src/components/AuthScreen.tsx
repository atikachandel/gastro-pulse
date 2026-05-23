import { useState } from 'react'
import { motion } from 'framer-motion'
import { User, Lock, ArrowRight, UserPlus, LogIn } from 'lucide-react'
import { API_BASE_URL } from '../lib/utils'

interface AuthScreenProps {
  onAuth: (token: string, user: { user_id: string; username: string; name: string }) => void
}

export default function AuthScreen({ onAuth }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (mode === 'register') {
        const res = await fetch(`${API_BASE_URL}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
          body: JSON.stringify({ username, password, name }),
        })
        if (!res.ok) {
          const text = await res.text()
          const detail = text ? JSON.parse(text).detail : 'Registration failed'
          throw new Error(detail || 'Registration failed')
        }
        const data = await res.json()
        onAuth(data.access_token, data.user)
      } else {
        const formData = new URLSearchParams()
        formData.append('username', username)
        formData.append('password', password)

        const res = await fetch(`${API_BASE_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'ngrok-skip-browser-warning': 'true' },
          body: formData.toString(),
        })
        if (!res.ok) {
          const text = await res.text()
          const detail = text ? JSON.parse(text).detail : 'Login failed'
          throw new Error(detail || 'Login failed')
        }
        const data = await res.json()
        onAuth(data.access_token, data.user)
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="flex-1 flex flex-col items-center justify-center px-6 py-10 gap-8"
    >
      {/* Logo */}
      <div className="text-center space-y-2">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 glow-teal flex items-center justify-center mx-auto">
          <User className="w-8 h-8 text-white" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          {mode === 'login' ? 'Welcome Back' : 'Create Account'}
        </h2>
        <p className="text-xs text-slate-500">
          {mode === 'login'
            ? 'Sign in to access your gut health records'
            : 'Start monitoring your GI health today'}
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4">
        {mode === 'register' && (
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-100 border border-surface-200 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-primary-500 transition-colors"
            />
          </div>
        )}

        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-100 border border-surface-200 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-primary-500 transition-colors"
          />
        </div>

        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={4}
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-100 border border-surface-200 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-primary-500 transition-colors"
          />
        </div>

        {error && (
          <p className="text-xs text-red-400 text-center">{error}</p>
        )}

        <motion.button
          whileTap={{ scale: 0.97 }}
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white text-sm font-semibold disabled:opacity-50 transition-opacity"
        >
          {loading ? (
            <span className="animate-pulse">Authenticating...</span>
          ) : (
            <>
              {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {mode === 'login' ? 'Sign In' : 'Create Account'}
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </motion.button>
      </form>

      {/* Toggle mode */}
      <button
        onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}
        className="text-xs text-slate-500 hover:text-primary-400 transition-colors"
      >
        {mode === 'login'
          ? "Don't have an account? Register"
          : 'Already have an account? Sign In'}
      </button>
    </motion.div>
  )
}
