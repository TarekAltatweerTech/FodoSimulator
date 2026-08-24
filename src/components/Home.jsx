const DISHES = [
  { emoji: '🥗', t: 'سلطة الكينوا', kcal: '٣٢٠', note: 'سعرة' },
  { emoji: '🍲', t: 'شوربة العدس', kcal: '١٨٠', note: 'سعرة' },
  { emoji: '🥑', t: 'توست الأفوكادو', kcal: '٢٧٠', note: 'سعرة' },
  { emoji: '🍓', t: 'سموثي التوت', kcal: '١٤٠', note: 'سعرة' },
]

export default function Home({ auth, userName, onLogout, onOpenChat }) {
  const name = userName || auth.user?.name || 'عميلنا العزيز'
  const initial = name.trim().charAt(0) || 'ف'

  return (
    <div className="home">
      <nav className="nav">
        <div className="brandmark" style={{ color: 'var(--espresso)' }}>
          <span className="brandmark__leaf">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14Z" fill="currentColor" />
            </svg>
          </span>
          فودو
        </div>

        <div className="nav__links">
          <a href="#menu">القائمة</a>
          <a href="#chef">شيف فودو</a>
          <a href="#story">عن المطبخ</a>
          <a href="#contact">تواصل معنا</a>
        </div>

        <div className="user-chip">
          <span className="avatar">{initial}</span>
          <span className="name">{name}</span>
          <button className="logout" onClick={onLogout}>
            خروج
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero__copy">
          <div className="tag-row">
            <span className="tag">
              <span className="dot" /> مساعدك متصل الآن
            </span>
            <span className="tag">طازج · يوميًا</span>
          </div>

          <h1>
            وجبتك القادمة <br />
            تبدأ بـ <span className="underline">محادثة</span> مع{' '}
            <span className="accent">شيف فودو</span>.
          </h1>
          <p className="lead">
            مرحبًا {name.split(' ')[0]} 🌿 — اسأل كوتش المساعد الصحي عن سعرات وجبتك،
            اطلب اقتراحات تناسب خطتك الغذائية، أو بدّل طبقًا في ثوانٍ. كل ذلك من هاتفك،
            في أي وقت.
          </p>

          <div className="hero__cta">
            <button type="button" className="btn-solid" onClick={onOpenChat}>
              ابدأ المحادثة
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M14 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <a href="#menu" className="btn-ghost">
              تصفّح القائمة
            </a>
          </div>

          <div className="dish-strip" id="menu">
            {DISHES.map((d) => (
              <div className="dish" key={d.t}>
                <div className="emoji">{d.emoji}</div>
                <div className="t">{d.t}</div>
                <div className="kcal">
                  {d.kcal} <span>{d.note}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
