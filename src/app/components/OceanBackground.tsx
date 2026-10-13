// Decorative, animated undersea scene behind the sign-in card. Hidden from screen readers.
// Negative animation delays put every creature mid-swim on first paint.

type FishSpec = {
  top: string
  size: number
  duration: number
  delay: number
  body: string
  fin: string
  reverse?: boolean
}

const FISH: FishSpec[] = [
  { top: '14%', size: 74, duration: 28, delay: -6, body: '#FF9F43', fin: '#FF6B35' },
  {
    top: '26%',
    size: 48,
    duration: 22,
    delay: -15,
    body: '#FFD23F',
    fin: '#F7B32B',
    reverse: true,
  },
  { top: '42%', size: 90, duration: 34, delay: -22, body: '#FF7AA2', fin: '#E8507E' },
  { top: '58%', size: 56, duration: 25, delay: -3, body: '#A78BFA', fin: '#7C5CE0', reverse: true },
  { top: '68%', size: 40, duration: 19, delay: -11, body: '#5FE0D6', fin: '#23B8B0' },
  { top: '34%', size: 36, duration: 17, delay: -8, body: '#FFD23F', fin: '#FF9F43', reverse: true },
]

const BUBBLES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37 + 7) % 100,
  size: 6 + ((i * 7) % 14),
  duration: 9 + ((i * 5) % 8),
  delay: -((i * 3.1) % 15),
}))

const SEAWEED = [
  { left: '3%', height: 190, delay: 0, color: '#2E9E6B' },
  { left: '6%', height: 140, delay: -1.2, color: '#3DBE84' },
  { left: '24%', height: 110, delay: -0.6, color: '#2E9E6B' },
  { left: '78%', height: 130, delay: -2, color: '#3DBE84' },
  { left: '91%', height: 200, delay: -0.4, color: '#2E9E6B' },
  { left: '95%', height: 150, delay: -1.6, color: '#3DBE84' },
]

const CORAL = [
  { left: '10%', size: 170, color: '#FF7F6E' },
  { left: '64%', size: 140, color: '#F25C78' },
  { left: '83%', size: 115, color: '#FF9E7A' },
]

function Fish({ body, fin }: { body: string; fin: string }) {
  return (
    <svg className="fish-svg" viewBox="0 -4 64 44">
      <path d="M14 20 L1 7 Q4 20 1 33 Z" fill={fin} />
      <ellipse cx="35" cy="20" rx="23" ry="13" fill={body} />
      <path d="M28 8 Q37 -2 47 9 Z" fill={fin} />
      <path
        d="M27 9 Q22 20 27 31"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.55"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="49" cy="16" r="3.6" fill="#fff" />
      <circle cx="50" cy="16" r="1.9" fill="#0B2545" />
    </svg>
  )
}

function Jellyfish() {
  return (
    <svg viewBox="0 0 60 100">
      <g fill="none" stroke="#FFC6E3" strokeWidth="2.5" strokeLinecap="round" opacity="0.8">
        <path d="M15 36 q-5 12 0 24 t0 24" />
        <path d="M25 36 q5 12 0 24 t0 22" />
        <path d="M35 36 q-5 12 0 24 t0 26" />
        <path d="M45 36 q5 12 0 24 t0 20" />
      </g>
      <path
        d="M5 36 Q5 5 30 5 Q55 5 55 36 Q48 31 42 36 Q36 31 30 36 Q24 31 18 36 Q12 31 5 36 Z"
        fill="#FF9FCF"
        fillOpacity="0.85"
      />
      <ellipse cx="22" cy="17" rx="7" ry="4" fill="#fff" fillOpacity="0.45" />
    </svg>
  )
}

function Seaweed({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 40 200" preserveAspectRatio="none">
      <path
        d="M20 200 C6 160 34 130 18 95 C6 65 30 40 20 4"
        fill="none"
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Coral({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 120">
      <path
        d="M60 120 V70 M60 92 L35 62 V36 M35 62 L20 46 M60 82 L85 52 V26 M85 52 L101 38 M60 70 V46 L50 30 M60 46 L71 28"
        fill="none"
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function OceanBackground() {
  return (
    <div className="ocean" aria-hidden="true">
      <div className="ocean-rays">
        {[8, 28, 52, 70, 88].map((left, i) => (
          <span
            key={left}
            className="ocean-ray"
            style={{ left: `${left}%`, animationDelay: `${-i * 1.7}s` }}
          />
        ))}
      </div>

      {[
        { top: '22%', left: '6%', delay: 0 },
        { top: '50%', left: '84%', delay: -3 },
      ].map((j) => (
        <div
          key={j.left}
          className="jellyfish"
          style={{ top: j.top, left: j.left, animationDelay: `${j.delay}s` }}
        >
          <Jellyfish />
        </div>
      ))}

      {FISH.map((f) => (
        <div
          key={`${f.top}-${f.body}`}
          className={f.reverse ? 'fish fish--reverse' : 'fish'}
          style={{
            top: f.top,
            width: f.size,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
          }}
        >
          <div className="fish-bob" style={{ animationDelay: `${f.delay / 3}s` }}>
            <Fish body={f.body} fin={f.fin} />
          </div>
        </div>
      ))}

      {BUBBLES.map((b, i) => (
        <span
          key={i}
          className="bubble"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.size,
            animationDuration: `${b.duration}s`,
            animationDelay: `${b.delay}s`,
          }}
        />
      ))}

      {SEAWEED.map((s) => (
        <div
          key={s.left}
          className="seaweed"
          style={{ left: s.left, height: s.height, animationDelay: `${s.delay}s` }}
        >
          <Seaweed color={s.color} />
        </div>
      ))}

      {CORAL.map((c) => (
        <div key={c.left} className="coral" style={{ left: c.left, width: c.size, height: c.size }}>
          <Coral color={c.color} />
        </div>
      ))}

      <svg className="sand" viewBox="0 0 1200 120" preserveAspectRatio="none">
        <path d="M0 50 Q150 15 300 45 T600 40 T900 52 T1200 35 V120 H0 Z" fill="#E8C88A" />
        <path d="M0 75 Q200 50 400 70 T800 65 T1200 72 V120 H0 Z" fill="#F3D9A4" />
      </svg>
    </div>
  )
}
