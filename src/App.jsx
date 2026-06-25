import { useState } from 'react'
import { LayoutDashboard, MessageSquare, List } from 'lucide-react'
import Dashboard from './components/Dashboard'
import Chat from './components/Chat'
import Transactions from './components/Transactions'
import './index.css'

export default function App() {
  const [page, setPage] = useState('chat')
  const [txRefresh, setTxRefresh] = useState(0)

  const onTransactionAdded = () => setTxRefresh(r => r + 1)

  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric'
  }).toUpperCase()

  return (
    <div className="app">
      <nav className="topnav">
        <div className="logo-mark">FinServe</div>

        <div className="nav-links">
          {[
            { id: 'dashboard',    label: 'Overview', icon: <LayoutDashboard size={13} /> },
            { id: 'chat',         label: 'Chat',     icon: <MessageSquare size={13} /> },
            { id: 'transactions', label: 'Ledger',   icon: <List size={13} /> },
          ].map(({ id, label, icon }) => (
            <button
              key={id}
              className={`nav-item ${page === id ? 'active' : ''}`}
              onClick={() => setPage(id)}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        <div className="nav-date">{dateStr}</div>
      </nav>

      <main className="main">
        {page === 'dashboard'    && <Dashboard key={txRefresh} />}
        {page === 'chat'         && <Chat onTransactionAdded={onTransactionAdded} />}
        {page === 'transactions' && <Transactions refresh={txRefresh} />}
      </main>
    </div>
  )
}
