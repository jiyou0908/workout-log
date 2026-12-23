import { asText, dateKey } from './log.js'

const MODEL = 'gemini-3.5-flash-lite'

const guide = days => `너는 헬스 코치다. 아래 운동 기록을 근거로 답한다.
- 한국어 존댓말로 짧고 구체적으로, 마크다운 없이 일반 문장으로 쓴다.
- 잘한 점과 고칠 점을 솔직하게 말한다. 기록에 없는 일은 지어내지 말고, 정보가 부족하면 물어본다.
- 통증이나 부상 이야기가 나오면 그 운동을 멈추고 병원에 가 보라고 권한다.
- 기록은 무게×횟수×세트이고, 맨몸은 추가 무게가 없다는 뜻이다.
오늘은 ${dateKey()}이다.

운동 기록:
${asText(days) || '(아직 없음)'}`

const reason = (status, body) => {
  if (body.includes('API_KEY_INVALID') || status === 401 || status === 403) return '제미나이가 API 키를 거절했어요. 설정에서 키를 지우고 다시 넣어 주세요.'
  if (status === 429) return '제미나이 사용 한도를 넘었어요. 잠시 뒤나 내일 다시 보내 주세요.'
  if (status >= 500) return '제미나이가 지금 붐벼요. 잠시 뒤 다시 보내 주세요.'
  return `제미나이가 요청을 처리하지 못했어요. (오류 ${status})`
}

export async function ask(key, history, days) {
  let res
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: guide(days) }] },
        contents: history.map(({ role, text }) => ({ role, parts: [{ text }] })),
      }),
      signal: AbortSignal.timeout(60_000),
    })
  } catch {
    throw new Error('제미나이에 연결하지 못했어요. 인터넷을 확인하고 다시 보내 주세요.')
  }
  const body = await res.text()
  if (!res.ok) throw new Error(reason(res.status, body))
  const parts = JSON.parse(body).candidates?.[0]?.content?.parts ?? []
  const text = parts.filter(p => p.text && !p.thought).map(p => p.text).join('').replaceAll('**', '').trim()
  if (!text) throw new Error('제미나이가 빈 답을 보냈어요. 질문을 바꿔서 다시 보내 주세요.')
  return text
}
