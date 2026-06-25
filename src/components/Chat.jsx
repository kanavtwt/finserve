import { useState, useRef, useEffect } from 'react'
import { Send, Sparkles } from 'lucide-react'

const CATEGORY_ICONS = {
  Food: '🍔', Transport: '🚗', Shopping: '🛍️', Entertainment: '🎬',
  Health: '💊', Housing: '🏠', Utilities: '⚡', Income: '💰',
  Investment: '📈', Tech: '💻', Other: '📦'
}

const HINTS = [
  'Spent $45 on groceries',
  'Got paid $3000 salary',
  'Uber $22',
  'Netflix $15',
  'Bought AirPods $180',
  'Undo last entry',
]

const INITIAL_MSG = {
  role: 'bot',
  text: "Hello. Describe your spending or income in plain English and I'll log it automatically — try **\"lunch $18\"** or **\"got paid $2500\"**.",
  transactions: []
}

const STORAGE_KEY = 'finserve_chat'

export default function Chat({ onTransactionAdded }) {
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved ? JSON.parse(saved) : [INITIAL_MSG]
    } catch { return [INITIAL_MSG] }
  })
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages)) } catch {}
  }, [messages])

  const clearHistory = () => {
    setMessages([INITIAL_MSG])
    localStorage.removeItem(STORAGE_KEY)
  }

  const send = async (text) => {
    const msg = text || input.trim()
    if (!msg || loading) return
    setInput('')

    setMessages(prev => [...prev, { role: 'user', text: msg }])
    setLoading(true)

    const history = messages
      .filter((_, i) => i > 0)
      .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))

    try {
      const res = await fetch('http://localhost:3001/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, history })
      })
      const data = await res.json()
      setMessages(prev => [...prev, { role: 'bot', text: data.reply, transactions: data.transactions || [] }])
      if (data.transactions?.length > 0) onTransactionAdded?.()
    } catch {
      setMessages(prev => [...prev, { role: 'bot', text: 'Connection error. Make sure the server is running on port 3001.', transactions: [] }])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }

  return (
    <div className="chat-page">
      <div className="chat-header">
        <div className="chat-title">AI <em>Assistant</em></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="chat-status">
            <div className="status-dot" />
            Connected
          </div>
          <button
            onClick={clearHistory}
            style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text3)', background: 'none', border: 'none', cursor: 'pointer', letterSpacing: '0.08em', textTransform: 'uppercase', padding: 0 }}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="chat-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`msg ${msg.role}`}>
            <div className="msg-avatar">
              {msg.role === 'user' ? 'U' : <Sparkles size={13} />}
            </div>
            <div className="msg-content">
              <div className="msg-bubble">
                <span dangerouslySetInnerHTML={{ __html: msg.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
              </div>
              {msg.transactions?.length > 0 && (
                <div className="tx-pills">
                  {msg.transactions.map((tx, j) => (
                    <span key={j} className={`tx-pill ${tx.type}`}>
                      {CATEGORY_ICONS[tx.category] || '📦'}&nbsp;
                      {tx.type === 'income' ? '+' : '−'}${tx.amount.toFixed(2)} · {tx.category}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="msg bot">
            <div className="msg-avatar"><Sparkles size={13} /></div>
            <div className="msg-content">
              <div className="msg-bubble">
                <div className="typing"><span /><span /><span /></div>
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="chat-input-area">
        <div className="hint-row">
          {HINTS.map(h => (
            <button key={h} className="hint-chip" onClick={() => send(h)}>{h}</button>
          ))}
        </div>
        <div className="input-row">
          <textarea
            className="chat-input"
            placeholder="e.g. spent $60 on groceries yesterday..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button className="send-btn" onClick={() => send()} disabled={!input.trim() || loading}>
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
