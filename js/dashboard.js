// ============================================================
// dashboard.js — Officer Dashboard logic
// ============================================================

import { supabase }         from './supabase-client.js'
import { requireAuth, getOfficerProfile } from './auth.js'
import { notifyInvestigating, notifyResolved,
         notifyDriverInvestigating, notifyDriverResolved } from './sms.js'

/**
 * Look up a tricycle operator's verified contact number from the registry
 * using the plate number on the complaint.
 * Falls back to the contact number entered on the complaint form (if any).
 */
async function resolveDriverContact(complaint) {
  if (!complaint.plate_number || complaint.plate_number === 'N/A') {
    return { name: complaint.driver_name, contact: complaint.driver_contact }
  }

  const { data } = await supabase
    .from('tricycle_operators')
    .select('full_name, contact_number')
    .ilike('plate_number', complaint.plate_number.trim())
    .maybeSingle()

  if (data) {
    // Registry match — use verified number
    return { name: data.full_name, contact: data.contact_number }
  }

  // No registry match — fall back to what the commuter provided
  return { name: complaint.driver_name, contact: complaint.driver_contact }
}

// ── Auth Guard ───────────────────────────────────────────────
await requireAuth()

// ── State ─────────────────────────────────────────────────────
let currentFilter = 'all'
let currentSearch = ''
let activeComplaint = null     // the complaint object being actioned
let selectedAction  = null     // resolve: selected action pill text

const bsComplaintModal = new bootstrap.Modal(document.getElementById('complaintModal'))
const bsResolveModal   = new bootstrap.Modal(document.getElementById('resolveModal'))

// ── Init ──────────────────────────────────────────────────────
;(async () => {
  const profile = await getOfficerProfile()
  if (profile) {
    document.getElementById('officer-name').textContent = profile.full_name
  }
  await loadDashboard()
  setupTabs()
  setupSearch()
  subscribeRealtime()
})()

// ── Load / Refresh ────────────────────────────────────────────
async function loadDashboard() {
  await Promise.all([loadStats(), loadComplaints()])
}

async function loadStats() {
  const { data } = await supabase.from('complaints').select('status')
  if (!data) return

  const counts = { total: data.length, pending: 0, investigating: 0, resolved: 0, rejected: 0 }
  data.forEach(c => { if (counts[c.status] !== undefined) counts[c.status]++ })

  document.getElementById('stat-total').textContent        = counts.total
  document.getElementById('stat-pending').textContent      = counts.pending
  document.getElementById('stat-investigating').textContent = counts.investigating
  document.getElementById('stat-resolved').textContent     = counts.resolved
}

async function loadComplaints() {
  const list = document.getElementById('officer-list')
  list.innerHTML = `<div class="text-center py-5 text-muted">
    <div class="spinner-border text-accent mb-3"></div><p>Loading complaints…</p></div>`

  let query = supabase.from('complaints').select('*').order('created_at', { ascending: false })

  if (currentFilter !== 'all') query = query.eq('status', currentFilter)

  const { data, error } = await query
  if (error) { list.innerHTML = renderError(error.message); return }

  let items = data || []

  // Client-side search filter
  if (currentSearch) {
    const q = currentSearch.toLowerCase()
    items = items.filter(c =>
      c.tracking_id?.toLowerCase().includes(q)  ||
      c.passenger_name?.toLowerCase().includes(q) ||
      c.category?.toLowerCase().includes(q)     ||
      c.plate_number?.toLowerCase().includes(q)  ||
      c.route?.toLowerCase().includes(q)
    )
  }

  if (!items.length) {
    list.innerHTML = `<div class="text-center py-5 text-muted">
      <i class="bi bi-check-circle-fill fs-2 mb-3 d-block text-success"></i>
      <h5>No complaints here</h5>
      <p class="small">All caught up!</p>
    </div>`
    return
  }

  list.innerHTML = items.map(renderQueueRow).join('')
}

// ── Queue Row ─────────────────────────────────────────────────
const STATUS_BADGE = {
  pending:       'bg-primary-subtle text-primary',
  investigating: 'bg-warning-subtle text-warning',
  resolved:      'bg-success-subtle text-success',
  rejected:      'bg-danger-subtle text-danger'
}

function renderQueueRow(c) {
  const badge  = STATUS_BADGE[c.status] || 'bg-secondary-subtle text-secondary'
  const filed  = c.created_at?.slice(0, 10)
  const actionBtns = c.status === 'pending' ? `
      <button class="btn btn-outline-success btn-sm" onclick="event.stopPropagation(); investigateComplaint('${c.id}')">
        <i class="bi bi-search me-1"></i>Investigate
      </button>` :
    c.status === 'investigating' ? `
      <button class="btn btn-accent btn-sm" onclick="event.stopPropagation(); openResolveModal('${c.id}')">
        <i class="bi bi-check-circle me-1"></i>Resolve
      </button>` : ''

  return `
  <div class="queue-row d-flex align-items-center justify-content-between gap-3 px-4 py-3 border-bottom"
       onclick="openComplaintDetail('${c.id}')" role="button">
    <div class="flex-grow-1 min-w-0">
      <div class="d-flex align-items-center gap-2 flex-wrap mb-1">
        <div class="font-mono text-accent small">${c.tracking_id}</div>
        <span class="badge rounded-pill ${badge} text-capitalize">${c.status}</span>
      </div>
      <div class="fw-500 text-truncate">${c.category}</div>
      <small class="text-muted">${c.passenger_name} · ${c.plate_number} · ${c.route}</small>
    </div>
    <div class="d-flex align-items-center gap-2 flex-shrink-0 flex-wrap justify-content-end">
      <div class="text-muted small d-none d-md-block">${filed}</div>
      ${actionBtns}
    </div>
  </div>`
}

// ── Open Complaint Detail Modal ───────────────────────────────
window.openComplaintDetail = async function (id) {
  const { data: c, error } = await supabase
    .from('complaints').select('*').eq('id', id).single()
  if (error || !c) return

  const { data: timeline } = await supabase
    .from('complaint_timeline').select('*')
    .eq('complaint_id', id).order('occurred_at', { ascending: true })

  activeComplaint = c
  const badge = STATUS_BADGE[c.status] || 'bg-secondary-subtle text-secondary'

  document.getElementById('modal-complaint-id').textContent = c.tracking_id
  document.getElementById('modal-complaint-cat').textContent = c.category

  document.getElementById('modal-body').innerHTML = `
    <div class="row row-cols-2 g-2 mb-3">
      ${[
        ['Passenger',  c.passenger_name],
        ['Contact',    c.contact_number],
        ['Email',      c.email || 'N/A'],
        ['Date',       c.incident_date],
        ['Time',       c.incident_time || 'N/A'],
        ['Driver',     c.driver_name],
        ['Plate',      c.plate_number],
        ['Route',      c.route],
        ['Status',     `<span class="badge ${badge} text-capitalize">${c.status}</span>`]
      ].map(([k,v]) => `
        <div class="col">
          <div class="detail-chip">
            <dt class="detail-dt">${k}</dt>
            <dd class="detail-dd">${v}</dd>
          </div>
        </div>`).join('')}
    </div>
    <div class="p-3 rounded bg-light border small lh-lg mb-3">${c.description}</div>
    ${c.evidence_url ? `
      <div class="mb-3">
        <a href="${c.evidence_url}" target="_blank" class="btn btn-sm btn-outline-secondary">
          <i class="bi bi-paperclip me-1"></i>View Evidence
        </a>
      </div>` : ''}
    ${c.resolution_action ? `
      <div class="alert alert-success small py-2 mb-3">
        <strong>Resolution:</strong> ${c.resolution_action} — ${c.resolution_notes || ''}
      </div>` : ''}
    ${c.rejection_reason ? `
      <div class="alert alert-danger small py-2 mb-3">
        <strong>Rejection Reason:</strong> ${c.rejection_reason}
      </div>` : ''}
    ${renderTimelineDetail(timeline || [])}
  `

  // Footer action buttons
  let footerHtml = `<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>`
  if (c.status === 'pending') {
    footerHtml = `
      <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>
      <button class="btn btn-outline-success" onclick="investigateComplaint('${c.id}')">
        <i class="bi bi-search me-1"></i>Start Investigation
      </button>`
  } else if (c.status === 'investigating') {
    footerHtml = `
      <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>
      <button class="btn btn-accent" onclick="bsComplaintModal.hide(); setTimeout(()=>openResolveModal('${c.id}'),200)">
        <i class="bi bi-check-circle me-1"></i>Resolve Complaint
      </button>`
  }
  document.getElementById('modal-footer').innerHTML = footerHtml
  bsComplaintModal.show()
}

function renderTimelineDetail(timeline) {
  if (!timeline.length) return ''
  return `
    <h6 class="small fw-600 text-muted text-uppercase ls-1 mt-3 mb-2">Timeline</h6>
    <div class="lto-timeline">
      ${timeline.map(t => `
        <div class="timeline-step">
          <div class="timeline-dot dot-done"><i class="bi bi-check"></i></div>
          <div class="timeline-content">
            <div class="fw-500 small">${t.step_label}</div>
            <div class="text-muted" style="font-size:.75rem">${t.occurred_at?.slice(0,10)}${t.notes ? ' — ' + t.notes : ''}</div>
          </div>
        </div>`).join('')}
    </div>`
}

// ── Actions ───────────────────────────────────────────────────
window.investigateComplaint = async function (id) {
  const c = await getComplaint(id)
  if (!c) return

  const { error } = await supabase.from('complaints').update({ status: 'investigating' }).eq('id', id)
  if (error) { alert('Error: ' + error.message); return }

  await supabase.from('complaint_timeline').insert([
    { complaint_id: id, step_label: 'Under Review', occurred_at: new Date().toISOString() },
    { complaint_id: id, step_label: 'Investigation', notes: 'Investigation started by LTO officer.' }
  ])

  notifyInvestigating(id, c.tracking_id, c.passenger_name, c.contact_number)
    .catch(e => console.warn('[SMS]', e))

  // Notify the operator to appear at the LTO office
  resolveDriverContact(c).then(driver => {
    notifyDriverInvestigating(id, c.tracking_id, driver.name, driver.contact)
      .catch(e => console.warn('[SMS]', e))
  })

  bsComplaintModal.hide()
  await loadDashboard()
}

window.openResolveModal = function (id) {
  activeComplaint = { id }   // will be refreshed on confirm
  selectedAction  = null
  document.querySelectorAll('.action-pill').forEach(p => p.classList.remove('active', 'btn-accent', 'btn-outline-secondary'))
  document.querySelectorAll('.action-pill').forEach(p => p.classList.add('btn-outline-secondary'))
  document.getElementById('resolve-notes').value = ''
  document.getElementById('action-error').classList.add('d-none')
  document.getElementById('notes-error').classList.add('d-none')
  activeComplaint.id = id
  bsResolveModal.show()
}

// Pill selection
document.querySelectorAll('.action-pill').forEach(pill => {
  pill.addEventListener('click', function () {
    document.querySelectorAll('.action-pill').forEach(p => {
      p.classList.remove('btn-accent')
      p.classList.add('btn-outline-secondary')
    })
    this.classList.remove('btn-outline-secondary')
    this.classList.add('btn-accent')
    selectedAction = this.dataset.action
    document.getElementById('action-error').classList.add('d-none')
  })
})

window.confirmResolve = async function () {
  const notes = document.getElementById('resolve-notes').value.trim()
  let valid = true

  if (!selectedAction) {
    document.getElementById('action-error').classList.remove('d-none')
    valid = false
  }
  if (!notes) {
    document.getElementById('notes-error').classList.remove('d-none')
    valid = false
  }
  if (!valid) return

  const id = activeComplaint.id
  const c  = await getComplaint(id)
  if (!c) return

  const btn = document.getElementById('confirm-resolve-btn')
  btn.disabled = true
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving…'

  const { error } = await supabase.from('complaints').update({
    status: 'resolved',
    resolution_action: selectedAction,
    resolution_notes:  notes
  }).eq('id', id)

  if (error) { alert('Error: ' + error.message); btn.disabled = false; btn.innerHTML = '<i class="bi bi-check-circle me-1"></i>Mark Resolved'; return }

  await supabase.from('complaint_timeline').insert({
    complaint_id: id, step_label: 'Resolved',
    notes: `${selectedAction}: ${notes}`
  })

  notifyResolved(id, c.tracking_id, c.passenger_name, c.contact_number, selectedAction)
    .catch(e => console.warn('[SMS]', e))

  // Auto-lookup operator from registry; falls back to form-entered contact
  resolveDriverContact(c).then(driver => {
    notifyDriverResolved(id, c.tracking_id, driver.name, driver.contact, selectedAction)
      .catch(e => console.warn('[SMS]', e))
  })

  bsResolveModal.hide()
  btn.disabled = false
  btn.innerHTML = '<i class="bi bi-check-circle me-1"></i>Mark Resolved'
  await loadDashboard()
}


// ── SMS Log ───────────────────────────────────────────────────
window.loadSMSLog = async function () {
  const body = document.getElementById('sms-log-body')
  body.innerHTML = `<div class="text-center py-4 text-muted"><div class="spinner-border text-accent"></div></div>`

  const { data, error } = await supabase
    .from('sms_logs').select('*').order('sent_at', { ascending: false }).limit(50)

  if (error || !data?.length) {
    body.innerHTML = `<div class="text-center py-5 text-muted">
      <i class="bi bi-phone fs-2 mb-2 d-block"></i>
      <p class="small">${error ? error.message : 'No SMS logs yet.'}</p></div>`
    return
  }

  const EVENT_BADGE = {
    filed:         'bg-primary-subtle text-primary',
    investigating: 'bg-warning-subtle text-warning',
    resolved:      'bg-success-subtle text-success',
    rejected:      'bg-danger-subtle text-danger'
  }
  const STATUS_COLOR = { sent: 'text-success', failed: 'text-danger' }

  body.innerHTML = `<div class="list-group list-group-flush">
    ${data.map(s => `
      <div class="list-group-item px-4 py-3">
        <div class="d-flex align-items-start justify-content-between gap-2 mb-1">
          <div>
            <span class="fw-500 small">${s.recipient_name || 'Unknown'}</span>
            <span class="font-mono text-muted small ms-2">${s.recipient_number}</span>
          </div>
          <div class="d-flex gap-2 align-items-center flex-shrink-0">
            <span class="badge rounded-pill ${EVENT_BADGE[s.event_type] || 'bg-secondary-subtle text-secondary'}">${s.event_type}</span>
            <span class="small ${STATUS_COLOR[s.status] || 'text-muted'}">${s.status}</span>
          </div>
        </div>
        <p class="small text-muted mb-1 lh-lg">${s.message}</p>
        <small class="text-muted">${s.sent_at?.slice(0,16).replace('T',' ')}</small>
      </div>`).join('')}
  </div>`
}

// ── Tabs ──────────────────────────────────────────────────────
function setupTabs() {
  document.querySelectorAll('#status-tabs .nav-link').forEach(btn => {
    btn.addEventListener('click', async function () {
      document.querySelectorAll('#status-tabs .nav-link').forEach(b => b.classList.remove('active'))
      this.classList.add('active')
      currentFilter = this.dataset.filter
      await loadComplaints()
    })
  })
}

function setupSearch() {
  document.getElementById('dash-search').addEventListener('input', debounce(async (e) => {
    currentSearch = e.target.value.trim()
    await loadComplaints()
  }, 350))
}

// ── Realtime ──────────────────────────────────────────────────
function subscribeRealtime() {
  supabase.channel('dashboard-complaints')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'complaints' }, async () => {
      await loadDashboard()
    })
    .subscribe()
}

// ── Helpers ───────────────────────────────────────────────────
async function getComplaint(id) {
  const { data, error } = await supabase.from('complaints').select('*').eq('id', id).single()
  if (error) { console.error(error); return null }
  return data
}

function renderError(msg) {
  return `<div class="alert alert-danger m-4"><i class="bi bi-exclamation-triangle me-2"></i>${msg}</div>`
}

function debounce(fn, delay) {
  let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay) }
}

window.logoutOfficer = async function () {
  const { signOut } = await import('./auth.js')
  await signOut()
}

