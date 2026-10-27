// Deterministic generators for arithmetic-style questions. They compute every answer
// from the numbers, so the bank never contains a hand-typed arithmetic mistake.
// Each returns [{ q, a, w: [wrong, wrong, wrong] }].

// Small seeded PRNG so the generated questions are the same every time.
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1))

/** First three distinct candidates that differ from the answer and pass `ok`. */
function wrongs(answer, candidates, ok = () => true) {
  const out = []
  for (const c of candidates) {
    if (c !== answer && ok(c) && !out.includes(c)) out.push(c)
    if (out.length === 3) return out
  }
  throw new Error(`not enough distractors for ${answer}: ${candidates}`)
}

const positive = (n) => n > 0

/** Collects `count` questions from `make`, skipping repeats. */
function collect(count, seed, make) {
  const r = rng(seed)
  const seen = new Set()
  const out = []
  let guard = 0
  while (out.length < count && guard++ < 1000) {
    let item
    try {
      item = make(r)
    } catch {
      continue // not enough distinct wrong answers for these numbers; try others
    }
    if (seen.has(item.q)) continue
    seen.add(item.q)
    out.push(item)
  }
  return out
}

export const multiplicationFacts = (count, seed = 1) =>
  collect(count, seed, (r) => {
    const a = int(r, 2, 10)
    const b = int(r, 2, 10)
    const p = a * b
    return {
      q: `${a} × ${b} = ?`,
      a: String(p),
      w: wrongs(p, [p + a, p - b, p + b, p - a, p + 10, p - 10], positive).map(String),
    }
  })

export const divisionFacts = (count, seed = 2) =>
  collect(count, seed, (r) => {
    const d = int(r, 2, 10)
    const q = int(r, 2, 10)
    return {
      q: `${d * q} ÷ ${d} = ?`,
      a: String(q),
      w: wrongs(q, [q + 1, q - 1, q + 2, d, q + 10, q - 2], positive).map(String),
    }
  })

export const addSubtract = (count, seed = 3) =>
  collect(count, seed, (r) => {
    const a = int(r, 120, 600)
    const b = int(r, 110, 390)
    if (r() < 0.5) {
      const s = a + b
      return {
        q: `${a} + ${b} = ?`,
        a: String(s),
        w: wrongs(s, [s - 10, s + 10, s - 100, s + 100, s + 1], positive).map(String),
      }
    }
    const [big, small] = a > b ? [a, b] : [b, a]
    const d = big - small
    return {
      q: `${big} − ${small} = ?`,
      a: String(d),
      w: wrongs(d, [d + 10, d - 10, d + 100, d - 100, d + 1], positive).map(String),
    }
  })

export const perimeterArea = (count, seed = 4) =>
  collect(count, seed, (r) => {
    const w = int(r, 2, 9)
    const l = int(r, w + 1, 12)
    const perimeter = 2 * (l + w)
    const area = l * w
    const askPerimeter = r() < 0.5
    const answer = askPerimeter ? perimeter : area
    const other = askPerimeter ? area : perimeter
    return {
      q: `A rectangle is ${l} units long and ${w} units wide. What is its ${askPerimeter ? 'perimeter' : 'area'}?`,
      a: String(answer),
      w: wrongs(answer, [other, l + w, answer + 2, answer - 2, answer + l], positive).map(String),
    }
  })

export const multiDigitMultiplication = (count, seed = 5) =>
  collect(count, seed, (r) => {
    const a = r() < 0.6 ? int(r, 12, 99) : int(r, 101, 499)
    const b = int(r, 3, 9)
    const p = a * b
    return {
      q: `${a} × ${b} = ?`,
      a: String(p),
      w: wrongs(p, [p + 10, p - 10, p + 100, p - 100, p + b, p - 1], positive).map(String),
    }
  })

export const divisionWithRemainders = (count, seed = 6) =>
  collect(count, seed, (r) => {
    const d = int(r, 3, 9)
    const q = int(r, 4, 15)
    const rem = int(r, 1, d - 1)
    const n = d * q + rem
    const fmt = (quo, re) => `${quo} R ${re}`
    return {
      q: `${n} ÷ ${d} = ? (give the quotient and remainder)`,
      a: fmt(q, rem),
      // A remainder is always smaller than the divisor, so distractors keep that rule.
      w: wrongs(
        fmt(q, rem),
        [
          fmt(q + 1, rem),
          fmt(q, rem + 1),
          fmt(q, rem - 1),
          fmt(q - 1, rem),
          fmt(q + 1, rem - 1),
          fmt(q - 1, rem + 1),
        ],
        (c) => {
          const [, re] = c.split(' R ').map(Number)
          return re >= 0 && re < d
        },
      ),
    }
  })

const isPrime = (n) => {
  if (n < 2) return false
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false
  return true
}

export const factorsAndMultiples = (count, seed = 7) =>
  collect(count, seed, (r) => {
    const kind = int(r, 0, 2)
    if (kind === 0) {
      const n = [12, 18, 20, 24, 28, 30, 36, 40, 42, 48][int(r, 0, 9)]
      const factors = []
      for (let i = 1; i <= n; i++) if (n % i === 0) factors.push(i)
      const f = factors[int(r, 1, factors.length - 2)]
      const nonFactors = []
      for (let i = 3; i < n && nonFactors.length < 6; i++)
        if (n % i !== 0 && i !== f) nonFactors.push(i)
      return {
        q: `Which number is a factor of ${n}?`,
        a: String(f),
        w: nonFactors.slice(0, 3).map(String),
      }
    }
    if (kind === 1) {
      const n = int(r, 3, 9)
      const m = n * int(r, 3, 9)
      const bad = [m + 1, m - 1, m + 2, m - 2, m + n + 1].filter((x) => x % n !== 0)
      return {
        q: `Which number is a multiple of ${n}?`,
        a: String(m),
        w: wrongs(m, bad).map(String),
      }
    }
    const n = int(r, 3, 9)
    const base = n * int(r, 3, 8)
    const notMultiples = [base + 1, base + 2, base - 1].filter((x) => x % n !== 0)
    return {
      q: `Which number is NOT a multiple of ${n}?`,
      a: String(notMultiples[int(r, 0, notMultiples.length - 1)]),
      w: [base, base + n, base - n].map(String),
    }
  })

export const primesAndGcf = (count, seed = 8) =>
  collect(count, seed, (r) => {
    if (r() < 0.5) {
      const primes = [11, 13, 17, 19, 23, 29, 31, 37]
      const composites = [15, 21, 25, 27, 33, 35, 39, 49, 51, 55]
      const p = primes[int(r, 0, primes.length - 1)]
      const shuffled = composites.slice().sort(() => r() - 0.5)
      return { q: 'Which number is prime?', a: String(p), w: shuffled.slice(0, 3).map(String) }
    }
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b))
    const g = int(r, 2, 9)
    const x = g * int(r, 2, 6)
    let y = g * int(r, 2, 6)
    if (x === y) y += g
    const ans = gcd(x, y)
    return {
      q: `What is the greatest common factor of ${x} and ${y}?`,
      a: String(ans),
      w: wrongs(
        ans,
        [ans * 2, ans + 1, Math.max(1, ans - 1), x - y > 0 ? x - y : y - x, 1, ans + 2],
        positive,
      ).map(String),
    }
  })

// Decimals are computed in hundredths so there are no floating point surprises.
const dec = (hundredths) => {
  const s = (hundredths / 100).toFixed(2)
  return s.replace(/0+$/, '').replace(/\.$/, '')
}

export const decimalOperations = (count, seed = 9) =>
  collect(count, seed, (r) => {
    const a = int(r, 120, 990)
    const b = int(r, 110, 880)
    if (r() < 0.5) {
      const s = a + b
      return {
        q: `${dec(a)} + ${dec(b)} = ?`,
        a: dec(s),
        w: wrongs(dec(s), [dec(s + 10), dec(s - 10), dec(s + 100), dec(s - 100), dec(s + 1)]),
      }
    }
    const [big, small] = a > b ? [a, b] : [b, a]
    const d = big - small
    return {
      q: `${dec(big)} − ${dec(small)} = ?`,
      a: dec(d),
      w: wrongs(
        dec(d),
        [dec(d + 10), dec(d - 10), dec(d + 100), dec(d + 1), dec(d - 1)],
        (c) => c !== '0' && !c.startsWith('-'),
      ),
    }
  })

export const orderOfOperations = (count, seed = 10) =>
  collect(count, seed, (r) => {
    const a = int(r, 2, 9)
    const b = int(r, 2, 9)
    const c = int(r, 2, 9)
    const forms = [
      { q: `${a} + ${b} × ${c}`, v: a + b * c, left: (a + b) * c },
      { q: `(${a} + ${b}) × ${c}`, v: (a + b) * c, left: a + b * c },
      { q: `${a} × ${b} + ${c}`, v: a * b + c, left: a * (b + c) },
      { q: `${a * b + c} − ${a * b} ÷ ${a}`, v: a * b + c - b, left: (c * 1) / a },
    ]
    const f = forms[int(r, 0, 3)]
    return {
      q: `${f.q} = ?`,
      a: String(f.v),
      w: wrongs(
        f.v,
        [f.left, f.v + 1, f.v - 1, f.v + a, f.v - a, f.v + 10],
        (x) => x > 0 && Number.isInteger(x),
      ).map(String),
    }
  })

export const volume = (count, seed = 11) =>
  collect(count, seed, (r) => {
    const l = int(r, 2, 9)
    const w = int(r, 2, 8)
    const h = int(r, 2, 7)
    const v = l * w * h
    return {
      q: `A box is ${l} cm long, ${w} cm wide, and ${h} cm tall. What is its volume in cubic cm?`,
      a: String(v),
      w: wrongs(
        v,
        [l + w + h, 2 * (l * w + w * h + l * h), l * w, v + l, v - w, v + 10],
        positive,
      ).map(String),
    }
  })
