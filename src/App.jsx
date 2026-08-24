import { useState, useEffect } from 'react'
import LoginScreen from './components/LoginScreen.jsx'
import Home from './components/Home.jsx'
import ChatPage from './components/ChatPage.jsx'
import { loadAuth, saveAuth, clearAuth } from './api.js'

export default function App() {
  const [auth, setAuth] = useState(() => loadAuth())
  const [view, setView] = useState('home') // 'home' | 'chat'

  useEffect(() => {
    document.body.dataset.screen = auth ? view : 'login'
  }, [auth, view])

  function handleLogin(data) {
    const next = {
      token: data.access_token,
      tokenType: data.token_type,
      user: data.user || null,
    }
    saveAuth(next)
    setAuth(next)
    setView('home')
  }

  function handleLogout() {
    clearAuth()
    setAuth(null)
    setView('home')
  }

  if (!auth) {
    return <LoginScreen onLogin={handleLogin} />
  }

  const name = auth.user?.name || 'عميلنا العزيز'

  if (view === 'chat') {
    return <ChatPage auth={auth} userName={name} onBack={() => setView('home')} />
  }

  return (
    <>
      <Home auth={auth} userName={name} onLogout={handleLogout} onOpenChat={() => setView('chat')} />

      {/* Floating chat button — always visible on the home view */}
      <button className="fab" onClick={() => setView('chat')} aria-label="تحدّث مع شيف فودو">
        <span className="fab__badge">1</span>
        <span className="fab__label">تحدّث مع كوتش فودو 👨‍🍳</span>
        <svg className="fab__icon" viewBox="0 0 24 24" aria-hidden="true">
          {/* chat bubble */}
          <path
            fill="#ffffff"
            d="M12 2.6C6.5 2.6 2 6.4 2 11.1c0 2.3 1.1 4.4 2.9 5.9L3.7 21.4l4.9-1.6c1.1.3 2.2.5 3.4.5 5.5 0 10-3.8 10-8.7S17.5 2.6 12 2.6Z"
          />
          {/* chef hat (brand orange) */}
          <g fill="#ec6a1e">
            <circle cx="8.9" cy="9.7" r="2.1" />
            <circle cx="12" cy="8.7" r="2.5" />
            <circle cx="15.1" cy="9.7" r="2.1" />
            <rect x="8.6" y="9.4" width="6.8" height="4" />
            <rect x="8" y="13.2" width="8" height="1.9" rx="0.95" />
          </g>
        </svg>
      </button>
    </>
  )
}
