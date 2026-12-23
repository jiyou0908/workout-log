import { PARTS, dateKey, parseNum, sameName, suggest, workedDays, readBackup } from './log.js'
import { ask } from './coach.js'

const $ = id => document.getElementById(id)
const main = $('main'), bar = $('bar'), sheet = $('sheet'), toastBox = $('toast')
let toastTimer // loadDays()가 시작하자마자 toast를 부를 수 있어 맨 위에 둔다

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el[k] = v
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...kids.flat().filter(k => k !== false && k != null))
  return el
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use')
  use.setAttribute('href', `#${name}`)
  svg.setAttribute('aria-hidden', 'true')
  svg.append(use)
  return svg
}

const button = (cls, label, onclick, props) => h('button', { type: 'button', class: cls, onclick, ...props }, label)
const iconButton = (name, label, onclick, props) => button('icon', icon(name), onclick, { 'aria-label': label, ...props })

// ── 저장 ──────────────────────────────────────────

function put(key, value) {
  try {
    localStorage.setItem(`workout.${key}`, value)
    return true
  } catch {
    toast('저장하지 못했어요. 폰 저장 공간을 확인해 주세요.')
    return false
  }
}

function loadDays() {
  const raw = localStorage.getItem('workout.log')
  if (!raw) return {}
  try {
    return readBackup(raw)
  } catch {
    put('broken', raw)
    toast('저장된 기록을 읽지 못했어요. 원본은 지우지 않고 따로 두었어요.')
    return {}
  }
}

function loadChat() {
  try { return JSON.parse(localStorage.getItem('workout.chat')) ?? [] } catch { return [] }
}

const dump = () => JSON.stringify({ days })
const dayOf = key => days[key] ??= { parts: [], items: [] }

function save() {
  for (const k in days) if (!days[k].items.length && !days[k].parts.length) delete days[k]
  return put('log', dump())
}

// ── 상태 ──────────────────────────────────────────

let days = loadDays()
let chat = loadChat()
let key = localStorage.getItem('workout.key')
let tab = 'log'
let today = dateKey()
let date = today
let picked = today
let month = today.slice(0, 7)
let waiting = false
let failed = ''

const toDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const say = (k, opts) => toDate(k).toLocaleDateString('ko-KR', opts)
const monthDay = k => say(k, { month: 'long', day: 'numeric' })
const weekday = k => say(k, { weekday: 'long' })

// ── 공통 조각 ─────────────────────────────────────

function toast(text, action, run) {
  toastBox.replaceChildren(h('span', {}, text), ...(action ? [button('', action, () => { toastBox.hidePopover(); run() })] : []))
  toastBox.hidePopover()
  toastBox.showPopover()
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toastBox.hidePopover(), 5000)
}

const setsView = sets => sets.length > 0 && h('div', { class: 'sets' },
  sets.map(({ w, r, s }) => h('span', {}, h('b', {}, String(w ?? '맨몸')), ` × ${r ?? '–'} × ${s ?? '–'}`)))

function openSheet(...kids) {
  // autofocus를 여기 두어야 창이 열릴 때 입력칸이 잡혀 키보드가 올라오지 않는다
  sheet.replaceChildren(h('div', { class: 'in', tabindex: -1, autofocus: true }, ...kids))
  sheet.showModal()
}
sheet.onclick = e => e.target === sheet && sheet.close()
sheet.onclose = () => draw()

// ── 기록 ──────────────────────────────────────────

function drawLog() {
  const { parts, items } = days[date] ?? { parts: [], items: [] }
  main.replaceChildren(
    h('div', { class: 'top' },
      h('h1', {}, monthDay(date), h('small', {}, weekday(date))),
      date !== today && button('cap soft', '오늘로', () => { date = today; draw() })),
    h('div', { class: 'caps' },
      parts.map(p => button('cap soft', p, partSheet)),
      button('cap', parts.length ? '부위 변경' : '부위 선택', partSheet)),
    h('ul', { class: 'list' }, items.map(item =>
      h('li', {}, button('', [h('div', { class: 'name' }, item.name), setsView(item.sets)], () => editSheet(item))))),
    ...(items.length ? [] : [h('p', { class: 'empty' }, '아래 칸에 운동 이름을 적으면 지난 기록이 함께 떠요.')]))
}

function buildAddBar() {
  const hints = h('ul', { class: 'hints', 'aria-label': '지난 기록' })
  const input = h('input', { class: 'field', placeholder: '운동 추가', 'aria-label': '운동 추가', autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'done', maxlength: 60 })

  const add = (name, sets) => {
    const item = { name, sets: structuredClone(sets ?? []) }
    dayOf(date).items.push(item)
    save()
    input.value = ''
    hints.replaceChildren()
    input.blur()
    draw()
    main.querySelector('.list > li:last-child').classList.add('fresh')
    main.scrollTop = main.scrollHeight
    if (!sets) editSheet(item, true)
  }
  const submit = () => {
    const name = input.value.trim()
    if (!name) return
    const known = suggest(days, name, Infinity).find(x => sameName(x.name, name))
    add(known?.name ?? name, known?.sets)
  }

  input.oninput = () => {
    const name = input.value.trim()
    const found = suggest(days, name)
    hints.replaceChildren(
      ...found.map(x => h('li', {}, button('', [
        h('div', { class: 'line' }, h('span', { class: 'name' }, x.name), h('span', {}, monthDay(x.date))),
        setsView(x.sets),
      ], () => add(x.name, x.sets)))),
      ...(name && !found.some(x => sameName(x.name, name)) ? [h('li', {}, button('new', `‘${name}’ 새로 추가`, submit))] : []))
  }
  // 누르는 순간 키보드가 내려가며 목록이 움직이면 엉뚱한 줄이 눌린다
  hints.onpointerdown = e => e.pointerType === 'mouse' && e.preventDefault()

  bar.replaceChildren(h('form', { onsubmit: e => { e.preventDefault(); submit() } }, hints, input))
}

function partSheet() {
  const day = dayOf(date)
  openSheet(
    h('div', { class: 'top' }, h('h2', {}, '운동 부위')),
    h('div', { class: 'caps' }, PARTS.map(p => button('cap big', p, e => {
      const on = !day.parts.includes(p)
      day.parts = on ? [...day.parts, p] : day.parts.filter(x => x !== p)
      days[date] = day
      e.currentTarget.setAttribute('aria-pressed', on)
      save()
    }, { 'aria-pressed': String(day.parts.includes(p)) }))),
    h('div', { class: 'top' }, h('span'), button('cap big main', '완료', () => sheet.close())))
}

function editSheet(item, fresh) {
  const at = date
  const show = v => v === null ? '' : String(v)
  const rows = item.sets.length ? item.sets.map(s => [show(s.w), show(s.r), show(s.s)]) : [['', '', '']]
  const list = h('div')

  const sync = () => {
    item.sets = rows.map(r => r.map(parseNum)).filter(r => r.some(v => v !== null)).map(([w, r, s]) => ({ w, r, s: s ?? 1 }))
    save()
  }
  const fill = () => list.replaceChildren(...rows.map((row, i) => h('div', { class: 'row' },
    ['무게', '횟수', '세트'].map((label, j) => {
      const input = h('input', { class: 'field', inputmode: j ? 'numeric' : 'decimal', autocomplete: 'off', maxlength: 7, 'aria-label': `${i + 1}번째 줄 ${label}`, placeholder: j ? '' : '맨몸' })
      input.value = row[j]
      input.onfocus = () => input.select()
      input.oninput = () => {
        const bad = input.value.trim() !== '' && parseNum(input.value) === null
        input.setAttribute('aria-invalid', bad)
        if (bad) return // 빈 값(맨몸)으로 저장되지 않게 직전 값을 둔다
        row[j] = input.value
        sync()
      }
      return input
    }),
    iconButton('close', `${i + 1}번째 줄 삭제`, () => {
      rows.splice(i, 1)
      if (!rows.length) rows.push(['', '', ''])
      sync()
      fill()
    }))))
  fill()

  const title = h('input', { class: 'title', 'aria-label': '운동 이름', autocomplete: 'off', maxlength: 60 })
  title.value = item.name
  title.oninput = () => { if (title.value.trim()) { item.name = title.value.trim(); save() } }

  openSheet(
    h('div', { class: 'top' }, title, button('danger', '운동 삭제', () => {
      const i = days[at].items.indexOf(item)
      days[at].items.splice(i, 1)
      save()
      sheet.close()
      toast(`${item.name} 기록을 지웠어요.`, '되돌리기', () => { dayOf(at).items.splice(i, 0, item); save(); draw() })
    })),
    h('div', { class: 'row head' }, h('span', {}, '무게 kg'), h('span', {}, '횟수'), h('span', {}, '세트')),
    list,
    h('div', { class: 'top' },
      button('cap big soft', '세트 추가', () => {
        rows.push([...rows.at(-1)])
        sync()
        fill()
        list.lastChild.querySelector('input').focus()
      }),
      button('cap big main', '완료', () => sheet.close())))
  if (fresh) list.querySelector('input').focus()
}

// ── 달력 ──────────────────────────────────────────

const PART_COLOR = { 가슴: 'chest', 등: 'back', 하체: 'legs', 어깨: 'shoulder', 이두: 'arm', 삼두: 'arm' }

function drawCal() {
  const [y, m] = month.split('-').map(Number)
  const move = by => { month = dateKey(new Date(y, m - 1 + by, 1)).slice(0, 7); draw() }
  const worked = new Set(workedDays(days))
  const first = new Date(y, m - 1, 1).getDay()
  const last = new Date(y, m, 0).getDate()

  const cells = Array.from({ length: last }, (_, i) => {
    const k = `${month}-${String(i + 1).padStart(2, '0')}`
    const on = worked.has(k)
    const part = on ? days[k].parts[0] ?? '' : ''
    const el = button(on ? 'day worked' : 'day', [h('b', {}, String(i + 1)), h('small', {}, part)], () => { picked = k; draw() }, {
      disabled: k > today,
      'aria-pressed': String(k === picked),
      'aria-current': k === today && 'date',
      'aria-label': `${monthDay(k)}, ${on ? `${part} 운동함` : '기록 없음'}`,
    })
    if (on) el.style.setProperty('--part', `var(--${PART_COLOR[part] ?? 'other'})`)
    if (i === 0) el.style.gridColumnStart = first + 1
    return el
  })

  const day = worked.has(picked) && days[picked]
  main.replaceChildren(
    h('div', { class: 'top' },
      h('h1', {}, `${m}월`, h('small', {}, `${y}년`)),
      h('div', { class: 'top' },
        iconButton('prev', '이전 달', () => move(-1)),
        iconButton('next', '다음 달', () => move(1), { disabled: month >= today.slice(0, 7) }))),
    h('div', { class: 'cal' }, [...'일월화수목금토'].map(d => h('span', {}, d)), cells),
    h('div', { class: 'top' },
      h('h2', {}, `${monthDay(picked)} ${weekday(picked)}`, day && h('small', {}, day.parts.join(', '))),
      button('cap soft', day ? '수정' : '기록하기', () => { date = picked; show('log') })),
    day
      ? h('ul', { class: 'list' }, day.items.map(x => h('li', {}, h('div', { class: 'name' }, x.name), setsView(x.sets))))
      : h('p', { class: 'sub' }, '이날은 운동 기록이 없어요.'))
}

// ── 코치 ──────────────────────────────────────────

const QUICK = {
  '오늘 피드백': '오늘 운동 어땠는지 피드백해 줘.',
  '루틴 훈수': '최근 기록을 보고 내 루틴에 훈수 좀 둬 줘.',
  '다음 무게': '운동별로 다음에 들 무게와 횟수를 추천해 줘.',
}

function drawCoach() {
  const top = h('div', { class: 'top' }, h('h1', {}, '코치'), iconButton('settings', '설정', settingsSheet))
  if (!key) {
    const input = h('input', { class: 'field', type: 'password', autocomplete: 'off', placeholder: 'API 키 붙여넣기', 'aria-label': '제미나이 API 키' })
    main.replaceChildren(top,
      h('p', {}, '제미나이를 연결하면 운동 기록을 보고 피드백과 루틴 조언을 해 줘요.'),
      h('ol', { class: 'steps' },
        h('li', {}, h('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener' }, 'Google AI Studio'), '에서 API 키를 만들어요.'),
        h('li', {}, '키를 복사해 아래에 붙여넣어요.')),
      h('form', { onsubmit: e => {
        e.preventDefault()
        const value = input.value.trim()
        if (value && put('key', value)) { key = value; show('coach') }
      } }, input, h('div', { class: 'top' }, h('span'), h('button', { class: 'cap big main' }, '연결하기'))),
      h('p', { class: 'note' }, '키는 이 폰에만 저장돼요. 질문하면 최근 30일치 운동 기록이 구글로 전송되고, 무료 등급에서는 구글이 제품 개선에 쓸 수 있어요.'))
    return
  }
  main.replaceChildren(top,
    ...(chat.length ? [] : [h('p', { class: 'empty' }, '운동 기록을 보고 답해 드려요. 무엇이든 물어보세요.')]),
    ...chat.map(({ role, text }) => h('div', { class: role === 'user' ? 'me' : 'ai' }, text)),
    h('div', { role: 'status' },
      waiting && h('p', { class: 'sub' }, '기록을 보고 있어요…'),
      failed && h('p', { class: 'error' }, failed)),
    ...(failed ? [button('cap soft', '다시 보내기', () => answer())] : []))
  main.scrollTop = main.scrollHeight
}

function buildAskBar() {
  if (!key) return bar.replaceChildren()
  const input = h('input', { class: 'field', placeholder: '물어보기', 'aria-label': '코치에게 물어보기', autocomplete: 'off', enterkeyhint: 'send', maxlength: 1000 })
  bar.replaceChildren(
    h('div', { class: 'caps' }, Object.entries(QUICK).map(([label, text]) => button('cap soft', label, () => send(text)))),
    h('form', { class: 'ask', onsubmit: e => {
      e.preventDefault()
      if (send(input.value.trim())) input.value = ''
    } }, input, h('button', { 'aria-label': '보내기' }, icon('send'))))
}

function send(text) {
  if (!text || waiting) return false
  chat.push({ role: 'user', text })
  answer()
  return true
}

async function answer() {
  const mine = chat
  waiting = true
  failed = ''
  put('chat', JSON.stringify(mine.slice(-40)))
  draw()
  let error = ''
  try {
    const recent = mine.slice(-20)
    const text = await ask(key, recent.slice(recent.findIndex(x => x.role === 'user')), days)
    mine.push({ role: 'model', text })
  } catch (e) {
    error = e.message
  }
  if (chat !== mine) return // 기다리는 동안 대화를 지웠다
  waiting = false
  failed = error
  put('chat', JSON.stringify(mine.slice(-40)))
  if (tab === 'coach' && !sheet.open) draw()
}

// ── 설정 ──────────────────────────────────────────

function resetChat() {
  chat = []
  waiting = false
  failed = ''
  localStorage.removeItem('workout.chat')
}

function settingsSheet() {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => file.files[0] && restore(file.files[0]) })
  const line = (name, sub, run) => h('li', {}, button('', [h('div', { class: 'name' }, name), h('div', { class: 'sub' }, sub)], run))
  openSheet(
    h('div', { class: 'top' }, h('h2', {}, '설정'), button('cap', '닫기', () => sheet.close())),
    h('ul', { class: 'list' },
      line('백업 내보내기', '운동 기록을 파일로 저장해요. API 키는 들어가지 않아요.', backup),
      line('백업 불러오기', '지금 기록을 파일에 있는 기록으로 바꿔요.', () => file.click()),
      chat.length > 0 && line('대화 지우기', '코치와 나눈 대화만 지워요.', () => { resetChat(); sheet.close() }),
      key && line('API 키 지우기', '제미나이 연결을 끊어요. 운동 기록은 그대로예요.', () => {
        key = null
        localStorage.removeItem('workout.key')
        sheet.close()
        show('coach')
      })),
    file)
}

async function backup() {
  const file = new File([dump()], `workout-${today}.json`, { type: 'application/json' })
  sheet.close()
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }) } catch (e) { if (e.name === 'AbortError') return }
  }
  const url = URL.createObjectURL(file)
  h('a', { href: url, download: file.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

async function restore(file) {
  let next
  try {
    next = readBackup(await file.text())
  } catch (e) {
    sheet.close()
    return toast(e.message)
  }
  sheet.close()
  const count = d => workedDays(d).length
  if (!confirm(`지금 기록 ${count(days)}일치를 지우고 파일의 ${count(next)}일치로 바꿀까요?`)) return
  const before = days
  days = next
  if (!save()) { days = before; return }
  draw()
  toast(`${count(days)}일치 기록을 불러왔어요.`, '되돌리기', () => { days = before; save(); draw() })
}

// ── 화면 전환 ─────────────────────────────────────

const TABS = {
  log: ['기록', drawLog, buildAddBar],
  cal: ['달력', drawCal, () => bar.replaceChildren()],
  coach: ['코치', drawCoach, buildAskBar],
}

const draw = () => TABS[tab][1]()

function show(next) {
  tab = next
  $('tabs').replaceChildren(...Object.entries(TABS).map(([id, [label]]) =>
    button('', [icon(id), label], () => show(id), { 'aria-current': id === tab && 'page' })))
  TABS[tab][2]()
  draw()
  main.scrollTop = tab === 'coach' ? main.scrollHeight : 0
}

// 앱을 켜둔 채 자정이 지나면 보던 "오늘"도 새 날짜로 옮긴다
document.addEventListener('visibilitychange', () => {
  const now = dateKey()
  if (document.hidden || now === today) return
  if (date === today) date = now
  if (picked === today) { picked = now; month = now.slice(0, 7) }
  today = now
  if (!sheet.open) draw()
})

addEventListener('storage', e => {
  if (e.key !== 'workout.log' || sheet.open) return
  days = loadDays()
  draw()
})

function fitKeyboard() {
  const v = visualViewport
  const hidden = Math.max(0, innerHeight - v.height - v.offsetTop)
  document.documentElement.style.setProperty('--top', `${v.offsetTop}px`)
  document.documentElement.style.setProperty('--bottom', `${hidden}px`)
  document.body.classList.toggle('keyboard', innerHeight - v.height > 120)
}
visualViewport.addEventListener('resize', fitKeyboard)
visualViewport.addEventListener('scroll', fitKeyboard)

show('log')
navigator.storage?.persist?.()
navigator.serviceWorker?.register('sw.js')
