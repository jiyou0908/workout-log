import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dateKey, parseNum, sameName, suggest, workedDays, readBackup, asText } from './log.js'

const set = (w, r, s) => ({ w, r, s })
const days = {
  '2026-12-13': { parts: ['등'], items: [{ name: '렛풀다운(클로즈그립)', sets: [set(30, 12, 3)] }] },
  '2026-12-20': {
    parts: ['등', '이두'],
    items: [
      { name: '풀 오버', sets: [set(17.5, 12, 2), set(20, 10, 2)] },
      { name: '티바로우', sets: [set(null, 12, 2), set(10, null, 1)] },
      { name: '렛풀다운(클로즈그립)', sets: [set(35, 12, 1), set(40, 10, 3)] },
    ],
  },
  '2026-12-21': { parts: ['가슴', '삼두'], items: [{ name: '펙덱 플라이', sets: [set(30, 12, 3)] }] },
  '2026-12-22': { parts: ['하체'], items: [] },
}
const names = q => suggest(days, q).map(x => x.name)

test('날짜는 현지 날짜', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 0, 30)), '2026-01-05')
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 30)), '2026-01-05')
})

test('숫자 해석', () => {
  assert.equal(parseNum('12,5'), 12.5)
  assert.equal(parseNum(' 17.5 '), 17.5)
  assert.equal(parseNum('0'), 0)
  for (const bad of ['', '1.2.3', '-5', 'abc', '1e3', '10000']) assert.equal(parseNum(bad), null, bad)
})

test('추천은 가장 최근 기록만', () => {
  const hit = suggest(days, '렛풀')
  assert.equal(hit.length, 1)
  assert.equal(hit[0].date, '2026-12-20')
  assert.deepEqual(hit[0].sets, [set(35, 12, 1), set(40, 10, 3)])
})

test('추천은 띄어쓰기와 조합 중인 글자를 견딘다', () => {
  assert.deepEqual(names('풀오버'), ['풀 오버'])
  for (const q of ['레', '렛', '렛ㅍ', '렛푸', '렛풀', '클로즈']) assert.ok(names(q).includes('렛풀다운(클로즈그립)'), q)
  assert.deepEqual(names('  '), [])
  assert.deepEqual(names('스쿼트'), [])
  assert.ok(sameName('풀 오버', '풀오버'))
})

test('최근에 한 운동이 먼저', () => {
  assert.equal(names('ㅍ')[0], '펙덱 플라이')
})

test('운동이 없는 날은 쉰 날', () => {
  assert.deepEqual(workedDays(days), ['2026-12-13', '2026-12-20', '2026-12-21'])
})

test('백업은 그대로 돌아온다', () => {
  assert.deepEqual(readBackup(JSON.stringify({ days })), days)
})

test('이상한 백업은 거절한다', () => {
  const item = o => JSON.stringify({ days: { '2026-12-20': { parts: [], items: [{ name: '로우', sets: [], ...o }] } } })
  const bad = ['', 'null', '[]', '{}', '{"days":[]}', '{"days":{"어제":{"parts":[],"items":[]}}}',
    '{"days":{"2026-12-20":null}}', '{"days":{"2026-13-45":{"parts":[],"items":[]}}}',
    item({ name: 3 }), item({ name: ' ' }), item({ sets: null }), item({ sets: [{ w: '40', r: 1, s: 1 }] }), item({ sets: [{ w: -1, r: 1, s: 1 }] })]
  for (const text of bad) assert.throws(() => readBackup(text), text)
})

test('백업의 모르는 필드와 부위는 버린다', () => {
  const got = readBackup('{"key":"비밀","days":{"2026-12-20":{"parts":["등","<b>"],"x":1,"items":[{"name":"로우","y":2,"sets":[{"w":1,"r":2,"s":3,"z":4}]}]}}}')
  assert.deepEqual(got, { '2026-12-20': { parts: ['등'], items: [{ name: '로우', sets: [set(1, 2, 3)] }] } })
})

test('코치에게 보낼 글', () => {
  assert.equal(asText(days, 2), [
    '2026-12-20 (등, 이두)',
    '- 풀 오버: 17.5kg×12회×2세트, 20kg×10회×2세트',
    '- 티바로우: 맨몸×12회×2세트, 10kg×1세트',
    '- 렛풀다운(클로즈그립): 35kg×12회×1세트, 40kg×10회×3세트',
    '2026-12-21 (가슴, 삼두)',
    '- 펙덱 플라이: 30kg×12회×3세트',
  ].join('\n'))
  assert.equal(asText({}), '')
})
