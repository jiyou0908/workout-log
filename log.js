export const PARTS = ['가슴', '등', '어깨', '하체', '이두', '삼두', '복근', '유산소']

export const dateKey = (d = new Date()) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')

export function parseNum(text) {
  const t = text.trim().replace(',', '.')
  return /^\d{1,4}(\.\d*)?$/.test(t) ? Number(t) : null
}

// NFKD가 한글을 자모로 풀어서, 조합 중인 "렛ㅍ"도 "렛풀"의 앞부분이 된다
const plain = s => s.normalize('NFKD').replace(/\s/g, '').toLowerCase()

export const sameName = (a, b) => plain(a) === plain(b)

export const workedDays = days => Object.keys(days).filter(k => days[k].items.length).sort()

export function suggest(days, query, limit = 5) {
  const q = plain(query)
  if (!q) return []
  const found = new Map()
  for (const date of workedDays(days).reverse())
    for (const { name, sets } of days[date].items.toReversed()) {
      const key = plain(name)
      if (key.includes(q) && !found.has(key)) found.set(key, { name, sets, date })
    }
  return [...found.values()].slice(0, limit)
}

export function readBackup(text) {
  const check = ok => { if (!ok) throw new Error('운동 기록 백업 파일이 아니에요.') }
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v)
  const num = v => { check(v === null || (Number.isFinite(v) && v >= 0 && v < 10000)); return v }

  let data
  try { data = JSON.parse(text) } catch { check(false) }
  check(isObj(data) && isObj(data.days))
  return Object.fromEntries(Object.entries(data.days).map(([date, day]) => {
    const [y, m, d] = date.split('-').map(Number)
    check(dateKey(new Date(y, m - 1, d)) === date)
    check(isObj(day) && Array.isArray(day.parts) && Array.isArray(day.items))
    return [date, {
      parts: day.parts.filter(p => PARTS.includes(p)),
      items: day.items.map(item => {
        check(isObj(item) && typeof item.name === 'string' && item.name.trim() && Array.isArray(item.sets))
        return { name: item.name, sets: item.sets.map(s => { check(isObj(s)); return { w: num(s.w), r: num(s.r), s: num(s.s) } }) }
      }),
    }]
  }))
}

const setText = ({ w, r, s }) =>
  [w === null ? '맨몸' : `${w}kg`, r !== null && `${r}회`, s !== null && `${s}세트`].filter(Boolean).join('×')

export const asText = (days, n = 30) => workedDays(days).slice(-n).map(date => [
  `${date} (${days[date].parts.join(', ')})`.replace(' ()', ''),
  ...days[date].items.map(({ name, sets }) => `- ${name}${sets.length ? ': ' : ''}${sets.map(setText).join(', ')}`),
].join('\n')).join('\n')
