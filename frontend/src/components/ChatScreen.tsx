import { useState, useRef, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, Send, Bot, User, Sparkles, Calendar, CheckCircle2, Stethoscope, Star, MapPin, Mic, MicOff } from 'lucide-react'
import { API_BASE_URL, authHeaders, handleAuthError } from '../lib/utils'
import type { AnalysisResult } from '../App'

interface ChatScreenProps {
  onBack: () => void
  lastResult?: AnalysisResult | null
}

interface Slot {
  time: string
  provider: string
  specialty: string
  location: string
}

interface Doctor {
  name: string
  specialty: string
  location: string
  rating: number
  experience: string
  available: boolean
  reviews?: number
  languages?: string
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  action?: string
  slots?: Slot[]
  doctors?: Doctor[]
  appointment?: { time: string; provider: string; specialty: string; location: string; confirmation_id: string }
  followUp?: boolean
}

const QUICK_PROMPTS = [
  'What does my gut score mean?',
  'Schedule an appointment',
  'When should I see a doctor?',
  'Tips to improve gut health',
]

export default function ChatScreen({ onBack, lastResult }: ChatScreenProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)

  // ── Speech Recognition Setup ──
  const startListening = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Try Chrome or Safari.')
      return
    }

    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.interimResults = true
    recognition.continuous = false
    recognition.maxAlternatives = 1

    recognition.onstart = () => setIsListening(true)

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((result: any) => result[0].transcript)
        .join('')
      setInput(transcript)
    }

    recognition.onend = () => setIsListening(false)
    recognition.onerror = () => setIsListening(false)

    recognitionRef.current = recognition
    recognition.start()
  }, [])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
    }
    setIsListening(false)
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (text?: string) => {
    const content = text || input.trim()
    if (!content || loading) return

    const userMsg: Message = { role: 'user', content }
    const updatedMessages = [...messages, userMsg]
    setMessages(updatedMessages)
    setInput('')
    setLoading(true)

    try {
      const res = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({
          messages: updatedMessages.map(m => ({ role: m.role, content: m.content })),
          context: lastResult ? JSON.stringify(lastResult) : null,
        }),
      })

      if (res.ok) {
        const data = await res.json()
        const isTaskDone = data.action === 'appointment_booked'
        const assistantMsg: Message = {
          role: 'assistant',
          content: data.content,
          action: data.action,
          slots: data.slots,
          doctors: data.doctors,
          appointment: data.appointment,
          followUp: isTaskDone,
        }
        setMessages([...updatedMessages, assistantMsg])
      } else {
        handleAuthError(res)
        setMessages([...updatedMessages, { role: 'assistant', content: 'Sorry, I couldn\'t process that. Please try again.' }])
      }
    } catch {
      setMessages([...updatedMessages, { role: 'assistant', content: 'Unable to reach the server. Check your connection.' }])
    }

    setLoading(false)
  }

  const handleSlotSelect = async (slot: Slot) => {
    setLoading(true)
    const userMsg: Message = { role: 'user', content: `Book the ${slot.time} slot with ${slot.provider}` }
    const updatedMessages = [...messages, userMsg]
    setMessages(updatedMessages)

    try {
      const res = await fetch(`${API_BASE_URL}/chat/schedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({ time: slot.time }),
      })

      if (res.ok) {
        const data = await res.json()
        if (data.status === 'scheduled') {
          const confirmMsg: Message = {
            role: 'assistant',
            content: `Your appointment has been booked!\n\n**Category:** Colonoscopy\n**Sub-Category:** Bowel Analysis\n**Time:** ${data.time}\n**Doctor:** ${data.provider} (${data.specialty})\n**Location:** ${data.location}\n**Confirmation:** ${data.confirmation_id}\n\nYou'll receive a reminder before your visit.`,
            action: 'appointment_booked',
            appointment: data,
            followUp: true,
          }
          setMessages([...updatedMessages, confirmMsg])
        } else {
          setMessages([...updatedMessages, { role: 'assistant', content: data.message || 'That slot is no longer available. Try asking me to schedule again.' }])
        }
      } else {
        handleAuthError(res)
        setMessages([...updatedMessages, { role: 'assistant', content: 'Failed to book the slot. Please try again.' }])
      }
    } catch {
      setMessages([...updatedMessages, { role: 'assistant', content: 'Connection error. Please try again.' }])
    }

    setLoading(false)
  }

  const handleDoctorSelect = (doctor: Doctor) => {
    sendMessage(`Book with Dr. ${doctor.name.split(' ').pop()}`)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="flex-1 flex flex-col h-full"
    >
      {/* Chat Header */}
      <div className="flex items-center gap-3 px-6 py-3 border-b border-surface-200">
        <button onClick={onBack} className="text-slate-400 hover:text-slate-200">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary-500/20 flex items-center justify-center">
            <Bot className="w-4 h-4 text-primary-400" />
          </div>
          <div>
            <p className="text-sm font-semibold">Gut Pulse AI</p>
            <p className="text-[10px] text-slate-500">Powered by Llama 3.3</p>
          </div>
        </div>
        {lastResult && (
          <div className="ml-auto px-2 py-1 rounded-full bg-primary-500/10 border border-primary-500/20">
            <span className="text-[10px] text-primary-400">Score: {lastResult.score}</span>
          </div>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-4 py-10">
            <div className="w-16 h-16 rounded-full bg-primary-500/10 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-primary-400" />
            </div>
            <div className="text-center space-y-1">
              <p className="text-sm font-medium text-slate-300">Ask me anything about gut health</p>
              <p className="text-xs text-slate-500">
                {lastResult
                  ? 'I can see your latest scan — ask me to explain your results!'
                  : 'Diet tips, symptom questions, or when to see a doctor'}
              </p>
            </div>

            {/* Quick prompts */}
            <div className="flex flex-wrap gap-2 justify-center max-w-sm">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  className="px-3 py-1.5 rounded-full bg-surface-100 border border-surface-200 text-xs text-slate-400 hover:text-primary-400 hover:border-primary-500/30 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-primary-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-3.5 h-3.5 text-primary-400" />
              </div>
            )}
            <div className="max-w-[80%] space-y-2">
              <div
                className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-primary-500/20 text-slate-200 rounded-br-md'
                    : 'bg-surface-100 text-slate-300 rounded-bl-md border border-surface-200'
                }`}
              >
                {msg.content.split('\n').map((line, li) => (
                  <span key={li}>
                    {line.startsWith('**') ? <strong>{line.replace(/\*\*/g, '')}</strong> : line}
                    {li < msg.content.split('\n').length - 1 && <br />}
                  </span>
                ))}
              </div>
              {/* Slot selection buttons */}
              {msg.action === 'show_slots' && msg.slots && msg.slots.length > 0 && (
                <div className="space-y-1.5 pl-1">
                  {msg.slots.map((slot, si) => (
                    <button
                      key={si}
                      onClick={() => handleSlotSelect(slot)}
                      disabled={loading}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-primary-500/10 border border-primary-500/20 text-left hover:border-primary-500/40 transition-colors disabled:opacity-50"
                    >
                      <Calendar className="w-3.5 h-3.5 text-primary-400 shrink-0" />
                      <div className="flex-1">
                        <p className="text-xs font-medium text-primary-300">{slot.time}</p>
                        <p className="text-[10px] text-slate-500">{slot.provider} — {slot.location}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {/* Doctor selection cards */}
              {msg.action === 'show_doctors' && msg.doctors && msg.doctors.length > 0 && (
                <div className="space-y-1.5 pl-1">
                  {msg.doctors.map((doc, di) => (
                    <button
                      key={di}
                      onClick={() => handleDoctorSelect(doc)}
                      disabled={loading}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-surface-100 border border-surface-200 text-left hover:border-primary-500/40 transition-colors disabled:opacity-50"
                    >
                      <div className="w-8 h-8 rounded-full bg-primary-500/10 flex items-center justify-center shrink-0">
                        <Stethoscope className="w-4 h-4 text-primary-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-slate-200 truncate">{doc.name}</p>
                        <p className="text-[10px] text-primary-400">{doc.specialty}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="flex items-center gap-0.5 text-[10px] text-yellow-400">
                            <Star className="w-2.5 h-2.5 fill-yellow-400" /> {doc.rating} ({doc.reviews || 0})
                          </span>
                          <span className="text-[10px] text-slate-500">{doc.experience}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="flex items-center gap-0.5 text-[10px] text-slate-500">
                            <MapPin className="w-2.5 h-2.5" /> {doc.location}
                          </span>
                          {doc.languages && <span className="text-[10px] text-slate-600">• {doc.languages}</span>}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {/* Booked appointment confirmation */}
              {msg.action === 'appointment_booked' && msg.appointment && (
                <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 space-y-1.5 ml-1">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
                    <span className="text-xs font-semibold text-teal-400">Appointment Confirmed</span>
                  </div>
                  <div className="text-[10px] text-slate-400 space-y-0.5">
                    <p><span className="text-slate-500">Category:</span> Colonoscopy</p>
                    <p><span className="text-slate-500">Sub-Category:</span> Bowel Analysis</p>
                    <p><span className="text-slate-500">Time:</span> {msg.appointment.time}</p>
                    <p><span className="text-slate-500">Doctor:</span> {msg.appointment.provider}</p>
                    <p><span className="text-slate-500">Location:</span> {msg.appointment.location}</p>
                    <p><span className="text-slate-500">ID:</span> <span className="font-mono text-teal-300">{msg.appointment.confirmation_id}</span></p>
                  </div>
                </div>
              )}
              {/* Follow-up: Can I help with anything else? */}
              {msg.followUp && i === messages.length - 1 && (
                <div className="mt-2 p-3 rounded-xl bg-surface-100 border border-surface-200 space-y-2 ml-1">
                  <p className="text-xs text-slate-300">Can I help you with anything else?</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const userMsg: Message = { role: 'user', content: 'Yes, I have another question' }
                        setMessages(prev => [...prev, userMsg, { role: 'assistant', content: 'Sure! What else can I help you with?' }])
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-primary-500/20 border border-primary-500/30 text-xs font-medium text-primary-300 hover:bg-primary-500/30 transition-colors"
                    >
                      Yes
                    </button>
                    <button
                      onClick={onBack}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-700/50 border border-slate-600/30 text-xs font-medium text-slate-400 hover:bg-slate-700 transition-colors"
                    >
                      No, I'm done
                    </button>
                  </div>
                </div>
              )}
            </div>
            {msg.role === 'user' && (
              <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
              </div>
            )}
          </motion.div>
        ))}

        {loading && (
          <div className="flex gap-2.5">
            <div className="w-7 h-7 rounded-full bg-primary-500/20 flex items-center justify-center shrink-0">
              <Bot className="w-3.5 h-3.5 text-primary-400" />
            </div>
            <div className="px-4 py-3 rounded-2xl rounded-bl-md bg-surface-100 border border-surface-200">
              <div className="flex gap-1">
                <div className="w-2 h-2 rounded-full bg-primary-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 rounded-full bg-primary-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 rounded-full bg-primary-400 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-surface-200">
        <div className="flex items-center gap-2 max-w-sm mx-auto">
          <button
            onClick={isListening ? stopListening : startListening}
            disabled={loading}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all disabled:opacity-30 ${
              isListening
                ? 'bg-red-500/20 border border-red-500/50 text-red-400 animate-pulse'
                : 'bg-surface-100 border border-surface-200 text-slate-400 hover:text-primary-400 hover:border-primary-500/30'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? 'Listening...' : 'Ask about your gut health...'}
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-xl bg-surface-100 border border-surface-200 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-primary-500 transition-colors disabled:opacity-50"
          />
          <button
            onClick={() => { stopListening(); sendMessage() }}
            disabled={!input.trim() || loading}
            className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center text-white disabled:opacity-30 transition-opacity"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        {isListening && (
          <p className="text-center text-[10px] text-red-400 mt-1.5 animate-pulse">🎙️ Speak now — tap mic again or send when done</p>
        )}
      </div>
    </motion.div>
  )
}
