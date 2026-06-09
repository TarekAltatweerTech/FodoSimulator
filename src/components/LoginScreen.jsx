import { useState } from 'react'
import { login } from '../api.js'

export default function LoginScreen({ onLogin }) {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!phone || !password) {
      setError('الرجاء إدخال رقم الهاتف وكلمة المرور.')
      return
    }
    setLoading(true)
    try {
      const data = await login({ phone, password })
      onLogin(data)
    } catch (err) {
      setError(err.message || 'فشل تسجيل الدخول.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login">
      <aside className="login__brand">
        <div className="brandmark">
          <span className="brandmark__leaf">
            <LeafIcon />
          </span>
          فودو
        </div>

        <span className="float-chip float-chip--1">
          🥑 أفوكادو طازج · <span>٢١٠ سعرة</span>
        </span>
        <span className="float-chip float-chip--2">
          🥗 سلطة الكينوا · <span>غنية بالألياف</span>
        </span>
        <span className="float-chip float-chip--3">
          🍓 سموثي التوت · <span>بلا سكر مضاف</span>
        </span>

        <div className="login__headline">
          <span className="login__eyebrow">مطبخ صحّي · ذكاء يفهمك</span>
          <h1>
            طعامٌ نظيف، <br /> ومساعدٌ ذكيّ <em>يعرف جسدك</em>.
          </h1>
          <p>
            سجّل دخولك لتبدأ محادثة مع شيف فودو الذكي — يقترح وجباتك،
            يحسب سعراتك، ويبدّل أطباق خطتك في لحظة.
          </p>
        </div>

        <div className="login__stats">
          <div className="login__stat">
            <span className="n">12K+</span>
            <span className="l">وجبة محضّرة</span>
          </div>
          <div className="login__stat">
            <span className="n">98%</span>
            <span className="l">رضا العملاء</span>
          </div>
          <div className="login__stat">
            <span className="n">24/7</span>
            <span className="l">مساعد متاح</span>
          </div>
        </div>
      </aside>

      <main className="login__form-side">
        <form className="login-card" onSubmit={handleSubmit}>
          <h2>أهلاً بعودتك 👋</h2>
          <p className="sub">سجّل الدخول للمتابعة إلى مطبخك ومساعدك الذكي.</p>

          {error && <div className="alert">{error}</div>}

          <div className="field">
            <label htmlFor="phone">رقم الهاتف أو البريد</label>
            <div className="field__wrap">
              <PhoneIcon />
              <input
                id="phone"
                type="text"
                inputMode="tel"
                placeholder="7XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="username"
                dir="ltr"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="password">كلمة المرور</label>
            <div className="field__wrap">
              <LockIcon />
              <input
                id="password"
                type={showPass ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="field__toggle"
                onClick={() => setShowPass((s) => !s)}
              >
                {showPass ? 'إخفاء' : 'إظهار'}
              </button>
            </div>
          </div>

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" /> جارٍ الدخول…
              </>
            ) : (
              <>
                تسجيل الدخول <ArrowIcon />
              </>
            )}
          </button>

          <p className="login-foot">
            تستخدم بيانات حساب العميل الخاصة بك في تطبيق فودو.
          </p>
        </form>
      </main>
    </div>
  )
}

/* ---- inline icons (no dependency) ---- */
function LeafIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14Z" fill="currentColor" />
      <path d="M5 19C9 13 13 11 17 9" stroke="#0f2419" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
function PhoneIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 4h4l1.5 4-2 1.5a12 12 0 0 0 5 5l1.5-2 4 1.5v4a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-2Z" strokeLinejoin="round" />
    </svg>
  )
}
function LockIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  )
}
function ArrowIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M14 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
