/** 独立版的对话栏：读本机会话消息，发送新消息，工具动作由服务端模型循环执行。 */
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Words } from '../ui/words.js'
import { post, request } from '../request.js'
import { useSessionRev } from './sse.js'

interface DisplayMessage {
  readonly id: string
  readonly role: 'user' | 'assistant' | 'error' | 'notice'
  readonly text: string
  readonly at: string
}

interface ChatSnapshot {
  readonly messages: readonly DisplayMessage[]
  readonly running: boolean
  readonly streaming?: string | undefined
}

export const CHAT_STYLES = `
.gr-chat-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; padding: 10px 12px 14px; gap: 8px; }
.gr-chat-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 6px 4px 10px; scrollbar-width: thin; }
.gr-chat-empty { margin: auto; padding: 20px 16px; color: var(--dt2-muted); font-size: 13px; text-align: center; line-height: 1.7; }
.gr-msg { max-width: 92%; padding: 10px 14px; border-radius: 18px; font-size: 14px; line-height: 1.65; overflow-wrap: anywhere; }
.gr-msg-user { align-self: flex-end; border-bottom-right-radius: 6px; background: var(--dt2-fill); color: var(--dt2-on-fill); }
.gr-msg-assistant { align-self: flex-start; border-bottom-left-radius: 6px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-1); }
.gr-msg-error { align-self: stretch; max-width: 100%; background: var(--dt2-red-tint); color: var(--dt2-red); font-size: 13px; }
.gr-msg-notice { align-self: stretch; max-width: 100%; background: var(--dt2-amber-tint); color: var(--dt2-amber-ink); font-size: 13px; }
.gr-streaming { position: relative; }
.gr-typing { align-self: flex-start; color: var(--dt2-muted); font-size: 13px; padding: 4px 8px; animation: dt2-breathe 1.4s ease-in-out infinite alternate; }
.gr-composer { flex: 0 0 auto; display: flex; align-items: flex-end; gap: 8px; padding: 8px; border-radius: 20px; background: var(--dt2-raised); box-shadow: var(--dt2-lift-2); }
.gr-composer:focus-within { box-shadow: 0 0 0 1.5px var(--dt2-accent), 12px 12px 28px -16px rgba(65,118,230,.4); }
.gr-composer textarea { flex: 1 1 auto; min-width: 0; min-height: 44px; max-height: 130px; padding: 9px 10px; border: 0; background: none; color: inherit; font: inherit; font-size: 14px; line-height: 1.5; resize: none; outline: none; field-sizing: content; }
.gr-composer textarea::placeholder { color: var(--dt2-faint); }
.gr-composer button { flex: none; min-height: 36px; margin: 2px; padding: 0 14px; border: 0; border-radius: 12px; background: var(--dt2-fill); color: var(--dt2-on-fill); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.gr-composer button:disabled { opacity: .45; cursor: default; }
`

export function ChatPanel({ sessionId }: { readonly sessionId: string }): ReactNode {
  const rev = useSessionRev(sessionId)
  const [snapshot, setSnapshot] = useState<ChatSnapshot>({ messages: [], running: false })
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const list = useRef<HTMLDivElement | null>(null)
  const ticket = useRef(0)

  const load = useCallback(async (): Promise<void> => {
    const mine = ++ticket.current
    try {
      const next = await request<ChatSnapshot>(`/messages?sessionId=${encodeURIComponent(sessionId)}`, { patience: 12_000 }, 'chat')
      if (mine !== ticket.current) return
      setSnapshot({ messages: next.messages ?? [], running: next.running === true, ...(next.streaming === undefined ? {} : { streaming: next.streaming }) })
      setFailed(false)
    } catch { if (mine === ticket.current) setFailed(true) }
  }, [sessionId])

  useEffect(() => {
    ticket.current += 1
    setSnapshot({ messages: [], running: false })
    void load()
  }, [sessionId, load])

  useEffect(() => {
    const timer = setTimeout(() => { void load() }, 100)
    return () => clearTimeout(timer)
  }, [rev, load])

  useEffect(() => {
    if (!snapshot.running) return undefined
    const timer = setInterval(() => { void load() }, 1500)
    return () => clearInterval(timer)
  }, [snapshot.running, load])

  useEffect(() => {
    const el = list.current
    if (el) el.scrollTop = el.scrollHeight
  }, [snapshot.messages.length, snapshot.streaming, snapshot.running])

  const send = useCallback(async (text: string): Promise<void> => {
    const clean = text.trim()
    if (!clean || sending) return
    setSending(true)
    setInput('')
    try {
      await post('/send', { sessionId, text: clean }, 'chat')
      await load()
    } catch {
      setFailed(true)
      setInput(clean)
    } finally {
      setSending(false)
    }
  }, [sending, sessionId, load])

  const submit = (event: FormEvent): void => {
    event.preventDefault()
    void send(input)
  }
  const key = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    void send(input)
  }

  const empty = snapshot.messages.length === 0 && !snapshot.streaming
  return (
    <div className="gr-chat-body" data-gr-chat={sessionId}>
      <style>{CHAT_STYLES}</style>
      <div className="gr-chat-list" ref={list}>
        {empty && (
          <p className="gr-chat-empty">
            {snapshot.running ? '导师正在准备…' : '有问题可以在这里问，也可以直接在白板或课程页里操作。'}
          </p>
        )}
        {snapshot.messages.map((message) => (
          <div key={message.id} className={`gr-msg gr-msg-${message.role}`} data-gr-msg={message.role}>
            {message.role === 'error' || message.role === 'notice' ? message.text : <Words text={message.text} />}
          </div>
        ))}
        {snapshot.streaming !== undefined && snapshot.streaming.length > 0 && (
          <div className="gr-msg gr-msg-assistant gr-streaming" data-gr-msg="streaming">
            <Words text={snapshot.streaming} />
          </div>
        )}
        {snapshot.running && !snapshot.streaming && <div className="gr-typing">导师正在想…</div>}
        {failed && <div className="gr-msg gr-msg-error">对话暂时读不到，请检查本地服务是否还在运行。</div>}
      </div>
      <form className="gr-composer" onSubmit={submit}>
        <textarea
          value={input}
          rows={1}
          maxLength={4000}
          placeholder="和导师说点什么…（Enter 发送，Shift+Enter 换行）"
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={key}
        />
        <button type="submit" disabled={sending || input.trim().length === 0}>{sending ? '发送中' : '发送'}</button>
      </form>
    </div>
  )
}
