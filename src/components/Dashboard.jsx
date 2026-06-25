import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const COLORS = ['#8B6220','#1D6B42','#9B3030','#5B7FA6','#7A5C8A','#4A7A6A','#8A6A3A','#5A6A8A']

const fmt = (n) => '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: 'var(--bg)', border: '1px solid var(--border2)', borderRadius: 8, padding: '10px 14px', boxShadow: 'var(--shadow2)' }}>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text2)', letterSpacing: '0.08em', marginBottom: 6 }}>{label}</div>
      {payload.map(p => (
        <div key={p.dataKey} style={{ fontFamily: 'var(--mono)', fontSize: 12, color: p.dataKey === 'income' ? 'var(--green)' : 'var(--red)', marginTop: 2 }}>
          {p.dataKey === 'income' ? '+' : '-'}{fmt(p.value)}
        </div>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    fetch('http://localhost:3001/api/stats').then(r => r.json()).then(setStats)
  }, [])

  if (!stats) return (
    <div className="dashboard" style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text3)', letterSpacing: '0.1em' }}>LOADING...</div>
    </div>
  )

  const categories = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1])
  const maxCat = categories[0]?.[1] || 1

  return (
    <div className="dashboard">
      <div className="dash-header">
        <div className="dash-title">
          Financial<br /><em>Overview</em>
        </div>
        <div className="dash-date">
          {new Date().toLocaleString('default', { month: 'long', year: 'numeric' }).toUpperCase()}
        </div>
      </div>

      <div className="stat-row">
        <div className="stat-card income">
          <div className="stat-label">Total Income</div>
          <div className="stat-value">{fmt(stats.totalIncome)}</div>
          <div className="stat-sub">all time</div>
        </div>
        <div className="stat-card expense">
          <div className="stat-label">Total Expenses</div>
          <div className="stat-value">{fmt(stats.totalExpense)}</div>
          <div className="stat-sub">all time</div>
        </div>
        <div className="stat-card balance">
          <div className="stat-label">Net Balance</div>
          <div className="stat-value" style={{ color: stats.balance >= 0 ? 'var(--green)' : 'var(--red)' }}>
            {stats.balance < 0 ? '-' : ''}{fmt(stats.balance)}
          </div>
          <div className="stat-sub">{stats.balance >= 0 ? 'surplus' : 'deficit'}</div>
        </div>
      </div>

      <div className="chart-grid">
        <div className="card">
          <div className="card-label">Income vs Expenses — Last 6 Months</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={stats.last6Months} barCategoryGap="35%" barGap={3}>
              <XAxis dataKey="month" tick={{ fontFamily: 'JetBrains Mono', fontSize: 10, fill: '#B8AFA4' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontFamily: 'JetBrains Mono', fontSize: 9, fill: '#B8AFA4' }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `$${(v/1000).toFixed(0)}k` : `$${v}`} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(139,98,32,0.05)' }} />
              <Bar dataKey="income" fill="var(--green)" radius={[3,3,0,0]} opacity={0.85} />
              <Bar dataKey="expense" fill="var(--red)" radius={[3,3,0,0]} opacity={0.85} />
            </BarChart>
          </ResponsiveContainer>
          <div className="chart-legend">
            <div className="legend-item"><div className="legend-dot" style={{ background: 'var(--green)' }} /> Income</div>
            <div className="legend-item"><div className="legend-dot" style={{ background: 'var(--red)' }} /> Expenses</div>
          </div>
        </div>

        <div className="card">
          <div className="card-label">Spending by Category</div>
          {categories.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 0' }}>
              <div className="empty-icon">📊</div>
              <p>No expenses yet</p>
            </div>
          ) : (
            <div className="cat-list">
              {categories.slice(0, 6).map(([name, amount], i) => (
                <div key={name} className="cat-item">
                  <div className="cat-top">
                    <span className="cat-name">{name}</span>
                    <span className="cat-amount">{fmt(amount)}</span>
                  </div>
                  <div className="cat-bar-track">
                    <div className="cat-bar-fill" style={{ width: `${(amount / maxCat) * 100}%`, background: COLORS[i % COLORS.length] }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
