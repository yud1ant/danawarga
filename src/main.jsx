import './lib/penjagaPerubahan'; // harus paling awal, sebelum router
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts/inter.css'
import './index.css'
import App from './App.jsx'
import useAuthStore from './store/authStore'
import { registerServiceWorker } from './lib/pushNotifications'
import { scrubStoredPasswords } from './lib/passwordAuth'

const isLocalDevHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)

if (isLocalDevHost && 'serviceWorker' in navigator) {
  const wasControlledByServiceWorker = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.getRegistrations()
    .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
    .then(() => {
      if ('caches' in window) return caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      return null
    })
    .then(() => {
      if (!wasControlledByServiceWorker) return
      const reloadKey = 'danawarga-local-sw-cleaned'
      if (sessionStorage.getItem(reloadKey)) return
      sessionStorage.setItem(reloadKey, '1')
      window.location.reload()
    })
    .catch(err => console.warn('[PWA] Local service worker cleanup failed:', err))
} else {
  registerServiceWorker().catch(err => console.warn('[PWA] Service worker registration failed:', err))
}

// Kalau file halaman (chunk) versi lama sudah tidak ada di server setelah deploy,
// muat ulang sekali supaya mengambil versi terbaru (dibatasi agar tidak loop).
window.addEventListener('vite:preloadError', (event) => {
  const reloadKey = 'danawarga-preload-error-reload-at'
  let lastReload = 0
  try { lastReload = Number(sessionStorage.getItem(reloadKey) || 0) } catch { /* sessionStorage tidak tersedia */ }
  if (Date.now() - lastReload < 30000) return
  try { sessionStorage.setItem(reloadKey, String(Date.now())) } catch { /* sessionStorage tidak tersedia */ }
  event.preventDefault()
  window.location.reload()
})

// Pulihkan sesi login dari localStorage SEBELUM render pertama, supaya refresh
// tetap di halaman yang sama (tidak dilempar ke /login → /hub).
// Sebelumnya: hapus password yang terlanjur tersimpan di HP (sesi, akun, cache warga).
scrubStoredPasswords()
useAuthStore.getState().checkSession()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
