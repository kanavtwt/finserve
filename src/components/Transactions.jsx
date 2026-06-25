import { useEffect, useState } from 'react'
import { Pencil, Trash2, Search } from 'lucide-react'
import EditModal from './EditModal'

const CATEGORY_ICONS = {
  Food: '🍔', Transport: '🚗', Shopping: '🛍️', Entertainment: '🎬',
  Health: '💊', Housing: '🏠', Utilities: '⚡', Income: '💰',
  Investment: '📈', Tech: '💻', Other: '📦'
}

export default function Transactions({ refresh }) {
  const [txs, setTxs] = useState([])
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState('')

  const load = () => fetch('http://localhost:3001/api/transactions').then(r => r.json()).then(setTxs)

  useEffect(() => { load() }, [refresh])

  const del = async (id) => {
    if (!confirm('Delete this transaction?')) return
    await fetch(`http://localhost:3001/api/transactions/${id}`, { method: 'DELETE' })
    load()
  }

  const filtered = txs.filter(t =>
    t.description?.toLowerCase().includes(search.toLowerCase()) ||
    t.category?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="transactions-page">
      <div className="tx-header">
        <div className="tx-title">Transaction <em>Ledger</em></div>
        <div className="search-wrap">
          <Search className="search-icon" />
          <input
            className="search-input"
            placeholder="Search entries..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="tx-table">
          <div className="empty-state">
            <div className="empty-icon">📋</div>
            <h3>No entries yet</h3>
            <p>Start chatting to log your first transaction</p>
          </div>
        </div>
      ) : (
        <div className="tx-table">
          <div className="tx-table-head">
            <div className="th">Description</div>
            <div className="th">Date</div>
            <div className="th">Category</div>
            <div className="th" style={{ textAlign: 'right' }}>Amount</div>
            <div className="th" />
          </div>
          {filtered.map(tx => (
            <div key={tx.id} className="tx-row">
              <div className="tx-cell-desc">
                <div className="tx-emoji">{CATEGORY_ICONS[tx.category] || '📦'}</div>
                <div className="tx-name">{tx.description || tx.category}</div>
              </div>
              <div className="tx-date-cell">
                {new Date(tx.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
              <div className="tx-cat-badge">{tx.category}</div>
              <div className={`tx-amount-cell ${tx.type}`}>
                {tx.type === 'income' ? '+' : '−'}${tx.amount.toFixed(2)}
              </div>
              <div className="tx-actions-cell">
                <button className="icon-btn" onClick={() => setEditing(tx)} title="Edit">
                  <Pencil size={11} />
                </button>
                <button className="icon-btn delete" onClick={() => del(tx.id)} title="Delete">
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <EditModal
          transaction={editing}
          onSave={() => { setEditing(null); load() }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
