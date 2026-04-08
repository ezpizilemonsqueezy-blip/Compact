// ============================================================
// reports.js — Reports & Analytics page logic
// ============================================================

import { supabase }         from './supabase-client.js'
import { requireAuth, signOut } from './auth.js'

await requireAuth()

let allComplaints = []

;(async () => {
  await loadData()
  renderCharts()
  renderTables()
  renderStats()
})()

async function loadData() {
  const { data, error } = await supabase
    .from('complaints')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) { console.error(error); return }
  allComplaints = data || []
}

// ── Stats ─────────────────────────────────────────────────────
function renderStats() {
  const total    = allComplaints.length
  const pending  = allComplaints.filter(c => c.status === 'pending').length
  const resolved = allComplaints.filter(c => c.status === 'resolved').length
  const rate     = total ? Math.round((resolved / total) * 100) : 0

  document.getElementById('r-total').textContent    = total
  document.getElementById('r-pending').textContent  = pending
  document.getElementById('r-resolved').textContent = resolved
  document.getElementById('r-rate').textContent     = rate + '%'
}

// ── Charts ────────────────────────────────────────────────────
const ACCENT   = '#d48500'
const PALETTE  = ['#1a6fd4','#d48500','#2ecc71','#cf2929','#8b5cf6','#06b6d4']
const STATUS_COLORS = {
  pending:       '#1a6fd4',
  investigating: '#d48500',
  resolved:      '#1a7f37',
  rejected:      '#cf2929'
}

function renderCharts() {
  renderCategoryChart()
  renderStatusChart()
  renderTrendChart()
}

function renderCategoryChart() {
  const counts = {}
  allComplaints.forEach(c => { counts[c.category] = (counts[c.category] || 0) + 1 })
  const labels = Object.keys(counts)
  const values = Object.values(counts)

  new Chart(document.getElementById('chart-category'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Complaints',
        data: values,
        backgroundColor: PALETTE,
        borderRadius: 6,
        borderSkipped: false
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 },
          grid: { color: '#f0f2f5' }
        },
        x: { grid: { display: false } }
      }
    }
  })
}

function renderStatusChart() {
  const statuses = ['pending','investigating','resolved','rejected']
  const counts   = statuses.map(s => allComplaints.filter(c => c.status === s).length)

  new Chart(document.getElementById('chart-status'), {
    type: 'doughnut',
    data: {
      labels: statuses.map(s => s.charAt(0).toUpperCase() + s.slice(1)),
      datasets: [{
        data: counts,
        backgroundColor: statuses.map(s => STATUS_COLORS[s]),
        borderWidth: 2,
        borderColor: '#fff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { padding: 16, font: { size: 12 } } }
      }
    }
  })
}

function renderTrendChart() {
  // Group complaints by month
  const monthCounts = {}
  allComplaints.forEach(c => {
    const month = c.created_at?.slice(0, 7) // YYYY-MM
    if (month) monthCounts[month] = (monthCounts[month] || 0) + 1
  })
  const labels = Object.keys(monthCounts).sort()
  const values = labels.map(m => monthCounts[m])

  new Chart(document.getElementById('chart-trend'), {
    type: 'line',
    data: {
      labels: labels.map(m => {
        const [yr, mo] = m.split('-')
        return new Date(yr, mo - 1).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' })
      }),
      datasets: [{
        label: 'Complaints Filed',
        data: values,
        borderColor: ACCENT,
        backgroundColor: ACCENT + '18',
        fill: true,
        tension: 0.4,
        pointBackgroundColor: ACCENT,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f0f2f5' } },
        x: { grid: { display: false } }
      }
    }
  })
}

// ── Tables ────────────────────────────────────────────────────
function renderTables() {
  renderRouteTable()
  renderRecentTable()
}

function renderRouteTable() {
  const routeCounts = {}
  allComplaints.forEach(c => {
    if (c.route && c.route !== 'N/A') {
      routeCounts[c.route] = (routeCounts[c.route] || 0) + 1
    }
  })

  const sorted = Object.entries(routeCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)

  const tbody = document.getElementById('route-table-body')
  if (!sorted.length) {
    tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted py-4">No data</td></tr>'
    return
  }

  tbody.innerHTML = sorted.map(([route, count], i) => `
    <tr>
      <td class="text-muted small">${i + 1}</td>
      <td class="small">${route}</td>
      <td class="text-end">
        <span class="badge bg-primary-subtle text-primary">${count}</span>
      </td>
    </tr>`).join('')
}

function renderRecentTable() {
  const recent = [...allComplaints]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 10)

  const STATUS_BADGE = {
    pending:       'bg-primary-subtle text-primary',
    investigating: 'bg-warning-subtle text-warning',
    resolved:      'bg-success-subtle text-success',
    rejected:      'bg-danger-subtle text-danger'
  }

  const tbody = document.getElementById('recent-table-body')
  tbody.innerHTML = recent.map(c => `
    <tr>
      <td class="font-mono text-accent small">${c.tracking_id}</td>
      <td class="small">${c.category}</td>
      <td><span class="badge rounded-pill ${STATUS_BADGE[c.status]} text-capitalize">${c.status}</span></td>
      <td class="text-muted small">${c.created_at?.slice(0,10)}</td>
    </tr>`).join('')
}

// ── CSV Export ────────────────────────────────────────────────
window.exportCSV = function () {
  if (!allComplaints.length) { alert('No data to export.'); return }

  const headers = [
    'Tracking ID','Passenger Name','Contact','Email','Incident Date',
    'Driver Name','Plate','Route','Category','Description',
    'Status','Resolution Action','Resolution Notes','Rejection Reason',
    'Date Filed'
  ]

  const rows = allComplaints.map(c => [
    c.tracking_id, c.passenger_name, c.contact_number, c.email || '',
    c.incident_date, c.driver_name, c.plate_number, c.route,
    c.category, `"${(c.description || '').replace(/"/g,'""')}"`,
    c.status, c.resolution_action || '', c.resolution_notes || '',
    c.rejection_reason || '', c.created_at?.slice(0,10)
  ])

  const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url
  a.download = `lto-complaints-${new Date().toISOString().slice(0,10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

window.logoutOfficer = async function () {
  const { signOut } = await import('./auth.js')
  await signOut()
}
