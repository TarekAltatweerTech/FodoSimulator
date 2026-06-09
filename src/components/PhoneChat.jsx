import { useState, useRef, useEffect, useCallback } from 'react'
import { sendChat, sendVoiceChat, getMessages } from '../api.js'

const SUGGESTIONS = [
  'كم سعرة في وجبة اليوم؟',
  'اقترح لي وجبة عشاء خفيفة',
  'ما هي خطتي الغذائية؟',
  'بدّل طبق الغداء',
]

function clockNow() {
  return new Intl.DateTimeFormat('ar', { hour: '2-digit', minute: '2-digit' }).format(new Date())
}

// Server datetimes look like "2026-06-07 14:30:00". Format to a short clock.
function clockFrom(dt) {
  if (!dt) return clockNow()
  const d = new Date(dt.replace(' ', 'T'))
  if (isNaN(d)) return ''
  return new Intl.DateTimeFormat('ar', { hour: '2-digit', minute: '2-digit' }).format(d)
}

function formatWhen(dt) {
  if (!dt) return 'جديدة'
  const d = new Date(dt.replace(' ', 'T'))
  if (isNaN(d)) return ''
  const sameDay = d.toDateString() === new Date().toDateString()
  return new Intl.DateTimeFormat('ar', sameDay
    ? { hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short' }).format(d)
}

function welcome(firstName) {
  return {
    role: 'assistant',
    content: `أهلاً ${firstName}! 👨‍🍳 أنا شيف فودو، مساعدك الغذائي.\nاسألني عن سعراتك، وجباتك، أو خطتك — وسأساعدك فورًا.`,
    time: clockNow(),
  }
}

/**
 * PhoneChat
 * - preview=true → static teaser; clicking calls onOpen().
 * - otherwise interactive. If `conversationId` is given, its history is loaded;
 *   if null, a fresh chat starts. `onCreated(id)` fires when a new conversation
 *   is created; `onActivity()` fires after every successful reply.
 *
 * NOTE: the parent should remount this component (via React `key`) when the
 * user switches to a *different* conversation, so history reloads cleanly.
 */
export default function PhoneChat({
  auth,
  userName,
  conversationId = null,
  preview = false,
  conversations = [],
  activeId = null,
  loadingList = false,
  onOpen,
  onCreated,
  onActivity,
  onSelectConversation,
  onNewConversation,
}) {
  const firstName = (userName || '').split(' ')[0] || 'صديقي'
  const [drawerOpen, setDrawerOpen] = useState(false)

  const [messages, setMessages] = useState(() => (conversationId ? [] : [welcome(firstName)]))
  const [convId, setConvId] = useState(conversationId)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(Boolean(conversationId))
  const [showSuggestions, setShowSuggestions] = useState(!conversationId)
  const [recording, setRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(0)
  const [processingVoice, setProcessingVoice] = useState(false)

  const bodyRef = useRef(null)
  const inputRef = useRef(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const streamRef = useRef(null)
  const timerRef = useRef(null)
  const cancelledRef = useRef(false)

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    const el = bodyRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior })
  }, [])

  // Load history once on mount when opened on an existing conversation.
  useEffect(() => {
    if (preview || !conversationId) return
    let cancelled = false
    setLoadingHistory(true)
    getMessages({ conversationId, token: auth.token })
      .then((res) => {
        if (cancelled) return
        // getSuccessPagination puts the array directly in `data` (not data.data).
        const arr = Array.isArray(res) ? res : res?.data || []
        const list = arr.map((m) => ({
          role: m.role,
          content: m.content,
          time: clockFrom(m.created_at),
        }))
        setMessages(list.length ? list : [welcome(firstName)])
      })
      .catch(() => {
        if (!cancelled) setMessages([{ role: 'assistant', content: '⚠️ تعذّر تحميل هذه المحادثة.', time: clockNow() }])
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingHistory(false)
          requestAnimationFrame(() => scrollToBottom('auto'))
        }
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!preview) scrollToBottom()
  }, [messages, sending, preview, scrollToBottom])

  async function submit(text) {
    if (preview) {
      onOpen?.()
      return
    }
    const message = (text ?? input).trim()
    if (!message || sending) return

    const wasNew = !convId
    setShowSuggestions(false)
    setInput('')
    setMessages((prev) => [...prev, { role: 'user', content: message, time: clockNow() }])
    setSending(true)

    try {
      const data = await sendChat({ message, conversationId: convId, token: auth.token })
      const newId = data?.conversation_id
      if (newId) {
        setConvId(newId)
        if (wasNew) onCreated?.(newId)
      }
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data?.reply || 'لم أتمكّن من الرد، حاول مرة أخرى.', time: clockNow() },
      ])
      onActivity?.()
    } catch (err) {
      const msg =
        err.status === 401
          ? '⚠️ انتهت صلاحية الجلسة. الرجاء تسجيل الدخول من جديد.'
          : `⚠️ ${err.message || 'تعذّر إرسال الرسالة.'}`
      setMessages((prev) => [...prev, { role: 'assistant', content: msg, time: clockNow() }])
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  // ---- voice recording ----
  async function startRecording() {
    if (sending || loadingHistory || recording) return
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: '⚠️ متصفّحك لا يدعم التسجيل الصوتي.', time: clockNow() },
      ])
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      cancelledRef.current = false

      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop())
        streamRef.current = null
        if (cancelledRef.current) return
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        if (blob.size > 0) submitVoice(blob)
      }

      recorder.start()
      setRecording(true)
      setRecSeconds(0)
      setShowSuggestions(false)
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000)
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: '⚠️ تعذّر الوصول إلى الميكروفون. تأكد من منح الإذن.', time: clockNow() },
      ])
    }
  }

  function stopRecording(send = true) {
    cancelledRef.current = !send
    clearInterval(timerRef.current)
    setRecording(false)
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }

  async function submitVoice(blob) {
    const wasNew = !convId
    setProcessingVoice(true)
    setSending(true)
    try {
      const data = await sendVoiceChat({ audio: blob, conversationId: convId, token: auth.token })
      const newId = data?.conversation_id
      if (newId) {
        setConvId(newId)
        if (wasNew) onCreated?.(newId)
      }
      setMessages((prev) => [
        ...prev,
        { role: 'user', content: data?.transcribed_text || '🎤 رسالة صوتية', time: clockNow(), voice: true },
        { role: 'assistant', content: data?.reply || 'لم أتمكّن من الرد، حاول مرة أخرى.', time: clockNow() },
      ])
      onActivity?.()
    } catch (err) {
      const msg =
        err.status === 401
          ? '⚠️ انتهت صلاحية الجلسة. الرجاء تسجيل الدخول من جديد.'
          : `⚠️ ${err.message || 'تعذّر معالجة الرسالة الصوتية.'}`
      setMessages((prev) => [...prev, { role: 'assistant', content: msg, time: clockNow() }])
    } finally {
      setProcessingVoice(false)
      setSending(false)
    }
  }

  // cleanup on unmount: stop any active recording/stream/timer
  useEffect(() => {
    return () => {
      clearInterval(timerRef.current)
      const recorder = recorderRef.current
      cancelledRef.current = true
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  function fmtTime(s) {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${String(sec).padStart(2, '0')}`
  }

  const headStatus = preview
    ? 'متصل · اضغط للبدء'
    : recording
      ? '🔴 يسجّل…'
      : processingVoice
        ? 'يستمع لرسالتك…'
        : sending
          ? 'يفكّر الآن…'
          : 'متصل · يردّ خلال ثوانٍ'

  return (
    <div
      className={`phone${preview ? ' phone--preview' : ''}`}
      onClick={preview ? () => onOpen?.() : undefined}
      role={preview ? 'button' : undefined}
      tabIndex={preview ? 0 : undefined}
      onKeyDown={preview ? (e) => (e.key === 'Enter' || e.key === ' ') && onOpen?.() : undefined}
      aria-label={preview ? 'افتح محادثة شيف فودو' : undefined}
    >
      <div className="phone__screen">
        <div className="island" />

        {preview && (
          <div className="phone__overlay">
            <span className="open-pill">
              افتح المحادثة
              <ChatIcon />
            </span>
          </div>
        )}

        <div className="statusbar">
          <span>{clockNow()}</span>
          <span className="sigs">
            <SignalIcon />
            <WifiIcon />
            <span className="battery">
              <i />
            </span>
          </span>
        </div>

        <header className="chat-head">
          <div className="chat-head__avatar">
            👨‍🍳<span className="live" />
          </div>
          <div>
            <div className="chat-head__name">شيف فودو</div>
            <div className="chat-head__status">{headStatus}</div>
          </div>
          <button
            className="chat-head__back"
            title="المحادثات"
            aria-label="عرض المحادثات"
            onClick={preview ? undefined : () => setDrawerOpen((o) => !o)}
            tabIndex={preview ? -1 : 0}
          >
            ⋮
          </button>
        </header>

        {!preview && drawerOpen && (
          <div className="convo-drawer">
            <div className="convo-drawer__head">
              <span>محادثاتك</span>
              <button onClick={() => setDrawerOpen(false)} aria-label="إغلاق">
                ✕
              </button>
            </div>

            <button
              className="new-chat-btn"
              onClick={() => {
                setDrawerOpen(false)
                onNewConversation?.()
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
              محادثة جديدة
            </button>

            <div className="convo-list">
              {loadingList ? (
                <>
                  <div className="convo-skeleton" />
                  <div className="convo-skeleton" />
                  <div className="convo-skeleton" />
                </>
              ) : conversations.length === 0 ? (
                <div className="convo-empty">
                  <span className="big">💬</span>
                  لا توجد محادثات بعد.
                </div>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    className={`convo-item${c.id === activeId ? ' active' : ''}`}
                    onClick={() => {
                      setDrawerOpen(false)
                      onSelectConversation?.(c.id)
                    }}
                  >
                    <span className="convo-item__ic">🍽️</span>
                    <span className="convo-item__body">
                      <span className="convo-item__title">{c.title || `محادثة #${c.id}`}</span>
                      <span className="convo-item__meta">
                        <span className="count">{c.messages_count ?? 0} رسالة</span>
                        <span>·</span>
                        <span>{formatWhen(c.last_message_at || c.created_at)}</span>
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        <div className="chat-body" ref={bodyRef}>
          <span className="day-sep">{convId ? 'المحادثة' : 'اليوم'}</span>

          {loadingHistory ? (
            <div className="thinking" aria-label="جارٍ التحميل">
              <span className="thinking__avatar">👨‍🍳</span>
              <span className="thinking__text">جارٍ تحميل المحادثة</span>
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`msg msg--${m.role === 'user' ? 'user' : 'bot'}`}>
                {m.voice && <span className="msg__voice">🎤</span>}
                {m.content}
                <span className="time">{m.time}</span>
              </div>
            ))
          )}

          {sending && (
            <div className="thinking" aria-label="مساعدك يفكّر">
              <span className="thinking__avatar">👨‍🍳</span>
              <span className="thinking__text">{processingVoice ? 'يحوّل رسالتك الصوتية' : 'مساعدك يفكّر'}</span>
              <span className="dots">
                <i />
                <i />
                <i />
              </span>
            </div>
          )}
        </div>

        {showSuggestions && !loadingHistory && (
          <div className="suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => submit(s)} disabled={sending} tabIndex={preview ? -1 : 0}>
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="chat-input">
          {recording ? (
            <div className="rec-bar">
              <button className="rec-cancel" onClick={() => stopRecording(false)} aria-label="إلغاء التسجيل">
                ✕
              </button>
              <span className="rec-wave" aria-hidden="true">
                {Array.from({ length: 16 }).map((_, i) => (
                  <i key={i} style={{ animationDelay: `${(i % 8) * 0.09}s` }} />
                ))}
              </span>
              <span className="rec-time">{fmtTime(recSeconds)}</span>
              <button className="send" onClick={() => stopRecording(true)} aria-label="إرسال التسجيل">
                <SendIcon />
              </button>
            </div>
          ) : (
            <>
              {!preview && (
                <button
                  className="mic"
                  onClick={startRecording}
                  disabled={sending || loadingHistory}
                  aria-label="تسجيل رسالة صوتية"
                >
                  <MicIcon />
                </button>
              )}
              <input
                ref={inputRef}
                type="text"
                placeholder={preview ? 'اضغط لبدء المحادثة…' : 'اكتب رسالتك…'}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                onFocus={preview ? () => onOpen?.() : undefined}
                readOnly={preview}
                disabled={sending || loadingHistory}
              />
              <button
                className="send"
                onClick={() => submit()}
                disabled={!preview && (sending || loadingHistory || !input.trim())}
                aria-label="إرسال"
                tabIndex={preview ? -1 : 0}
              >
                <SendIcon />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---- inline icons ---- */
function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 5 4 12l16 7-3-7 3-7Z" strokeLinejoin="round" transform="scale(-1,1) translate(-24,0)" />
    </svg>
  )
}
function MicIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="2.5" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" strokeLinecap="round" />
      <path d="M12 17.5V21M8.5 21h7" strokeLinecap="round" />
    </svg>
  )
}
function ChatIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.6A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
    </svg>
  )
}
function SignalIcon() {
  return (
    <svg width="17" height="13" viewBox="0 0 18 14" fill="currentColor">
      <rect x="0" y="9" width="3" height="5" rx="1" />
      <rect x="5" y="6" width="3" height="8" rx="1" />
      <rect x="10" y="3" width="3" height="11" rx="1" />
      <rect x="15" y="0" width="3" height="14" rx="1" />
    </svg>
  )
}
function WifiIcon() {
  return (
    <svg width="16" height="13" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M1 4a12 12 0 0 1 16 0M4 7.5a7 7 0 0 1 10 0" strokeLinecap="round" />
      <circle cx="9" cy="11.5" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  )
}
