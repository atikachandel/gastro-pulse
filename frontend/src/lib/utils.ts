import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// API base URL - empty string means same-origin (works via Vite proxy on both laptop & phone/ngrok)
export const API_BASE_URL = import.meta.env.VITE_API_URL || ''

// Get stored auth token
export function getAuthToken(): string | null {
  return localStorage.getItem('gp_token')
}

// Get auth headers for API requests
export function authHeaders(): Record<string, string> {
  const token = getAuthToken()
  const headers: Record<string, string> = { 'ngrok-skip-browser-warning': 'true' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  return headers
}

// Handle 401 responses — clear stale token and reload to show login
export function handleAuthError(res: Response): void {
  if (res.status === 401) {
    localStorage.removeItem('gp_token')
    localStorage.removeItem('gp_user')
    window.location.reload()
  }
}
