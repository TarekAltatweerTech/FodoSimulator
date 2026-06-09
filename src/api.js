// Thin client for the Healthy Kitchen customer API.
// In dev, Vite proxies `/api` -> https://healthy_kitchen_backend.test (see vite.config.js).

const API_BASE = import.meta.env.VITE_API_BASE || '/api/customer/v1'
const STORAGE_KEY = 'fodo.auth'

export function loadAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveAuth(auth) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(auth))
}

export function clearAuth() {
  localStorage.removeItem(STORAGE_KEY)
}

async function request(path, { method = 'GET', body, token, lang = 'ar' } = {}) {
  const headers = { Accept: 'application/json', lang }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('تعذّر الاتصال بالخادم. تأكد أن المشروع يعمل على Laragon.')
  }

  let json = null
  try {
    json = await res.json()
  } catch {
    /* non-JSON response */
  }

  if (!res.ok || (json && json.success === false)) {
    const msg = (json && json.message) || `حدث خطأ (${res.status})`
    const err = new Error(msg)
    err.status = res.status
    throw err
  }

  return json ? json.data : null
}

// A stable per-browser device token (the API requires device_type + device_token).
function deviceToken() {
  let t = localStorage.getItem('fodo.device')
  if (!t) {
    t = 'web-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
    localStorage.setItem('fodo.device', t)
  }
  return t
}

export function login({ phone, password, lang = 'ar' }) {
  return request('/login', {
    method: 'POST',
    lang,
    body: {
      phone: phone.trim(),
      password,
      device_type: 'a', // backend accepts a (android) / i (ios)
      device_token: deviceToken(),
    },
  })
}

export function sendChat({ message, conversationId, token, lang = 'ar' }) {
  return request('/ai/chat', {
    method: 'POST',
    token,
    lang,
    body: { message, conversation_id: conversationId ?? null },
  })
}

export async function sendVoiceChat({ audio, conversationId, token, lang = 'ar' }) {
  const type = audio.type || 'audio/webm'
  const ext = type.includes('mp4') || type.includes('m4a')
    ? 'm4a'
    : type.includes('ogg')
      ? 'ogg'
      : type.includes('wav')
        ? 'wav'
        : 'webm'

  const form = new FormData()
  form.append('audio', audio, `voice.${ext}`)
  if (conversationId) form.append('conversation_id', conversationId)

  const headers = { Accept: 'application/json', lang }
  if (token) headers.Authorization = `Bearer ${token}`
  // NOTE: do not set Content-Type — the browser adds the multipart boundary.

  let res
  try {
    res = await fetch(`${API_BASE}/ai/chat/voice`, { method: 'POST', headers, body: form })
  } catch {
    throw new Error('تعذّر الاتصال بالخادم. تأكد أن المشروع يعمل على Laragon.')
  }

  let json = null
  try {
    json = await res.json()
  } catch {
    /* non-JSON */
  }

  if (!res.ok || (json && json.success === false)) {
    const msg = (json && json.message) || `حدث خطأ (${res.status})`
    const err = new Error(msg)
    err.status = res.status
    throw err
  }

  return json ? json.data : null
}

export function getConversations({ token, perPage = 30, lang = 'ar' }) {
  return request(`/ai/conversations?per_page=${perPage}`, { token, lang })
}

export function getMessages({ conversationId, token, lang = 'ar' }) {
  return request(`/ai/conversations/${conversationId}/messages?per_page=100`, {
    token,
    lang,
  })
}
