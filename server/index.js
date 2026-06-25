import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { v4 as uuidv4 } from 'uuid'
import db from './db.js'

const app = express()
app.use(cors())
app.use(express.json())

const OPENROUTER_KEY = process.env.API_KEY

async function callLLM(system, messages) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENROUTER_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:5173',
    },
    body: JSON.stringify({
      model: process.env.MODEL,
      max_tokens: 1024,
      messages: [{ role: 'system', content: system }, ...messages]
    })
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message || 'OpenRouter error')
  return data.choices[0].message.content
}

const SYSTEM_PROMPT = `You are a finance tracking assistant. Your job is to parse user messages and extract transaction data, or answer finance questions using their transaction history.

When the user describes a transaction (spending, income, etc.), respond with a JSON block in this exact format:
<transaction>
{
  "action": "add",
  "amount": 45.50,
  "type": "expense",
  "category": "Food",
  "description": "Lunch at cafe",
  "date": "2024-01-15"
}
</transaction>

For multiple transactions in one message, include multiple <transaction> blocks.

For undo/delete requests, respond with:
<transaction>
{"action": "undo"}
</transaction>

Categories to use: Food, Transport, Shopping, Entertainment, Health, Housing, Utilities, Tech, Income, Investment, Other

For income, use type "income". For everything else, use "expense".

Use today's date if no date is mentioned. Date format: YYYY-MM-DD.

After the transaction block, add a brief friendly confirmation message (1 sentence max).

If the user asks a question about their finances (like "how much did I spend on food?"), just answer conversationally — no transaction block needed.

If the message isn't about finances at all, politely redirect.`

// GET all transactions
app.get('/api/transactions', async (req, res) => {
  await db.read()
  res.json(db.data.transactions.sort((a, b) => new Date(b.date) - new Date(a.date)))
})

// POST new transaction manually
app.post('/api/transactions', async (req, res) => {
  await db.read()
  const tx = { id: uuidv4(), createdAt: new Date().toISOString(), ...req.body }
  db.data.transactions.push(tx)
  await db.write()
  res.json(tx)
})

// PATCH edit transaction
app.patch('/api/transactions/:id', async (req, res) => {
  await db.read()
  const idx = db.data.transactions.findIndex(t => t.id === req.params.id)
  if (idx === -1) return res.status(404).json({ error: 'Not found' })
  db.data.transactions[idx] = { ...db.data.transactions[idx], ...req.body }
  await db.write()
  res.json(db.data.transactions[idx])
})

// DELETE transaction
app.delete('/api/transactions/:id', async (req, res) => {
  await db.read()
  db.data.transactions = db.data.transactions.filter(t => t.id !== req.params.id)
  await db.write()
  res.json({ ok: true })
})

// GET stats
app.get('/api/stats', async (req, res) => {
  await db.read()
  const txs = db.data.transactions
  const now = new Date()

  // Use all-time totals (so date skew from LLM doesn't break the dashboard)
  const totalIncome = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const totalExpense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

  const byCategory = {}
  txs.filter(t => t.type === 'expense').forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount
  })

  const last6Months = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const label = d.toLocaleString('default', { month: 'short' })
    const monthTxs = txs.filter(t => {
      const td = new Date(t.date)
      return td.getMonth() === d.getMonth() && td.getFullYear() === d.getFullYear()
    })
    last6Months.push({
      month: label,
      income: monthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      expense: monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
    })
  }

  res.json({ totalIncome, totalExpense, balance: totalIncome - totalExpense, byCategory, last6Months })
})

// POST chat
app.post('/api/chat', async (req, res) => { try {
  const { message, history } = req.body

  await db.read()
  const txs = db.data.transactions
  const recentTxs = txs.slice(-10).map(t => `${t.date} | ${t.type} | ${t.category} | $${t.amount} | ${t.description}`).join('\n')

  const contextMessage = recentTxs
    ? `\n\nUser's recent transactions:\n${recentTxs}`
    : ''

  const today = new Date().toISOString().split('T')[0]
  const systemWithDate = SYSTEM_PROMPT + `\n\nToday's date is ${today}. Always use this date when the user says "today", "yesterday", etc.`

  const messages = [
    ...(history || []),
    { role: 'user', content: message + contextMessage }
  ]

  const content = await callLLM(systemWithDate, messages)
  const addedTransactions = []

  // Parse transaction blocks
  const txRegex = /<transaction>([\s\S]*?)<\/transaction>/g
  let match
  while ((match = txRegex.exec(content)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim())
      if (parsed.action === 'add') {
        const newTx = {
          id: uuidv4(),
          createdAt: new Date().toISOString(),
          amount: parsed.amount,
          type: parsed.type || 'expense',
          category: parsed.category || 'Other',
          description: parsed.description || '',
          date: parsed.date || new Date().toISOString().split('T')[0]
        }
        db.data.transactions.push(newTx)
        addedTransactions.push(newTx)
      } else if (parsed.action === 'undo') {
        db.data.transactions.pop()
      }
    } catch {}
  }

  if (addedTransactions.length > 0 || content.includes('"action": "undo"')) {
    await db.write()
  }

  // Strip transaction blocks from displayed message
  const displayText = content.replace(/<transaction>[\s\S]*?<\/transaction>/g, '').trim()

  res.json({ reply: displayText, transactions: addedTransactions })
  } catch (err) {
    console.error(err)
    res.status(500).json({ reply: `Error: ${err.message}`, transactions: [] })
  }
})

app.listen(3001, () => console.log('FinServe API running on http://localhost:3001'))
