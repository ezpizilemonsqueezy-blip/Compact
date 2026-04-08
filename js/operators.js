// ============================================================
// operators.js — Tricycle Operator Registry page logic
// ============================================================

import { supabase }              from './supabase-client.js'
import { requireAuth, signOut }  from './auth.js'

await requireAuth()

// ── State ─────────────────────────────────────────────────────
let allOperators   = []
let currentFilter  = 'all'
let currentSearch  = ''
let pendingDeleteId = null

const bsOperatorModal = new bootstrap.Modal(document.getElementById('operatorModal'))
const bsHistoryModal  = new bootstrap.Modal(document.getElementById('historyModal'))
const bsDeleteModal   = new bootstrap.Modal(document.getElementById('deleteModal'))

// ── Init ──────────────────────────────────────────────────────
await loadOperators()
setupTabs()
setupSearch()

// ── Load ──────────────────────────────────────────────────────
async function loadOperators() {
  const { data, error } = await supabase
    .from('tricycle_operators')
    .select('*')
    .order('full_name', { ascending: true })

  if (error) {
    document.getElementById('operator-table-body').innerHTML =
      `<tr><td colspan="7" class="text-center text-danger py-4">${error.message}</td></tr>`
    return
  }

  allOperators = data || []
  renderStats()
  renderTable()
}

// ── Stats ─────────────────────────────────────────────────────
function renderStats() {
  document.getElementById('stat-total').textContent     = allOperators.length
  document.getElementById('stat-active').textContent    = allOperators.filter(o => o.status === 'active').length
  document.getElementById('stat-suspended').textContent = allOperators.filter(o => o.status === 'suspended').length
  document.getElementById('stat-revoked').textContent   = allOperators.filter(o => o.status === 'revoked').length
}

// ── Table ─────────────────────────────────────────────────────
const STATUS_BADGE = {
  active:    'bg-success-subtle text-success',
  suspended: 'bg-warning-subtle text-warning',
  revoked:   'bg-danger-subtle text-danger'
}

function renderTable() {
  const tbody = document.getElementById('operator-table-body')
  let items   = allOperators

  if (currentFilter !== 'all') {
    items = items.filter(o => o.status === currentFilter)
  }

  if (currentSearch) {
    const q = currentSearch.toLowerCase()
    items = items.filter(o =>
      o.full_name?.toLowerCase().includes(q)     ||
      o.plate_number?.toLowerCase().includes(q)  ||
      o.contact_number?.includes(q)              ||
      o.route?.toLowerCase().includes(q)         ||
      o.license_number?.toLowerCase().includes(q)
    )
  }

  if (!items.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center text-muted py-5">
          <i class="bi bi-person-x fs-2 d-block mb-2"></i>
          No operators found.
        </td>
      </tr>`
    return
  }

  tbody.innerHTML = items.map(o => {
    const badge = STATUS_BADGE[o.status] || 'bg-secondary-subtle text-secondary'
    return `
    <tr>
      <td class="font-mono fw-500 text-accent">${o.plate_number}</td>
      <td class="fw-500">${o.full_name}</td>
      <td class="font-mono small">${o.contact_number}</td>
      <td class="small text-muted">${o.route || '—'}</td>
      <td class="small text-muted">${o.license_number || '—'}</td>
      <td><span class="badge rounded-pill ${badge} text-capitalize">${o.status}</span></td>
      <td class="text-end">
        <div class="d-flex gap-1 justify-content-end">
          <button class="btn btn-sm btn-outline-secondary" title="View complaints"
            onclick="viewHistory('${o.id}')">
            <i class="bi bi-clock-history"></i>
          </button>
          <button class="btn btn-sm btn-outline-secondary" title="Edit"
            onclick="openEditModal('${o.id}')">
            <i class="bi bi-pencil"></i>
          </button>
          <button class="btn btn-sm btn-outline-danger" title="Delete"
            onclick="openDeleteModal('${o.id}', '${o.full_name.replace(/'/g,"\\'")}')">
            <i class="bi bi-trash"></i>
          </button>
        </div>
      </td>
    </tr>`
  }).join('')
}

// ── Add / Edit Modal ──────────────────────────────────────────
window.openAddModal = function () {
  document.getElementById('operator-modal-title').textContent = 'Add Operator'
  document.getElementById('op-id').value       = ''
  document.getElementById('op-plate').value    = ''
  document.getElementById('op-name').value     = ''
  document.getElementById('op-contact').value  = ''
  document.getElementById('op-license').value  = ''
  document.getElementById('op-route').value    = ''
  document.getElementById('op-status').value   = 'active'
  document.getElementById('op-notes').value    = ''
  document.getElementById('op-error').classList.add('d-none')
  clearValidation()
}

window.openEditModal = function (id) {
  const op = allOperators.find(o => o.id === id)
  if (!op) return

  document.getElementById('operator-modal-title').textContent = 'Edit Operator'
  document.getElementById('op-id').value       = op.id
  document.getElementById('op-plate').value    = op.plate_number
  document.getElementById('op-name').value     = op.full_name
  document.getElementById('op-contact').value  = op.contact_number
  document.getElementById('op-license').value  = op.license_number || ''
  document.getElementById('op-route').value    = op.route || ''
  document.getElementById('op-status').value   = op.status
  document.getElementById('op-notes').value    = op.notes || ''
  document.getElementById('op-error').classList.add('d-none')
  clearValidation()
  bsOperatorModal.show()
}

window.saveOperator = async function () {
  const id      = document.getElementById('op-id').value.trim()
  const plate   = document.getElementById('op-plate').value.trim().toUpperCase()
  const name    = document.getElementById('op-name').value.trim()
  const contact = document.getElementById('op-contact').value.trim()
  const license = document.getElementById('op-license').value.trim()
  const route   = document.getElementById('op-route').value.trim()
  const status  = document.getElementById('op-status').value
  const notes   = document.getElementById('op-notes').value.trim()

  // Validate
  let valid = true
  const setV = (elId, ok) => {
    document.getElementById(elId).classList.toggle('is-invalid', !ok)
    if (!ok) valid = false
  }
  setV('op-plate',   !!plate)
  setV('op-name',    !!name)
  setV('op-contact', !!contact)
  if (!valid) return

  const btn = document.getElementById('op-save-btn')
  btn.disabled = true
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving…'

  const payload = {
    plate_number:   plate,
    full_name:      name,
    contact_number: contact,
    license_number: license || null,
    route:          route   || null,
    status,
    notes:          notes   || null
  }

  let error
  if (id) {
    // Update existing
    ;({ error } = await supabase
      .from('tricycle_operators')
      .update(payload)
      .eq('id', id))
  } else {
    // Insert new
    ;({ error } = await supabase
      .from('tricycle_operators')
      .insert(payload))
  }

  btn.disabled = false
  btn.innerHTML = '<i class="bi bi-check-circle me-1"></i>Save Operator'

  if (error) {
    const errEl = document.getElementById('op-error')
    errEl.textContent = error.message.includes('unique')
      ? `Plate number "${plate}" is already registered.`
      : error.message
    errEl.classList.remove('d-none')
    return
  }

  bsOperatorModal.hide()
  await loadOperators()
}

// ── Delete ────────────────────────────────────────────────────
window.openDeleteModal = function (id, name) {
  pendingDeleteId = id
  document.getElementById('delete-op-name').textContent = name
  bsDeleteModal.show()
}

window.confirmDelete = async function () {
  if (!pendingDeleteId) return

  const btn = document.getElementById('confirm-delete-btn')
  btn.disabled = true
  btn.textContent = 'Deleting…'

  const { error } = await supabase
    .from('tricycle_operators')
    .delete()
    .eq('id', pendingDeleteId)

  btn.disabled = false
  btn.textContent = 'Delete'

  if (error) { alert('Error: ' + error.message); return }

  pendingDeleteId = null
  bsDeleteModal.hide()
  await loadOperators()
}

// ── Complaint History ─────────────────────────────────────────
window.viewHistory = async function (id) {
  const op = allOperators.find(o => o.id === id)
  if (!op) return

  document.getElementById('history-modal-title').textContent = `${op.full_name} — Complaint History`
  document.getElementById('history-modal-sub').textContent   = `${op.plate_number} · ${op.route || 'N/A'}`
  document.getElementById('history-modal-body').innerHTML    =
    `<div class="text-center py-4"><div class="spinner-border text-accent"></div></div>`

  bsHistoryModal.show()

  // Look up complaints by plate number
  const { data: complaints, error } = await supabase
    .from('complaints')
    .select('tracking_id, category, status, created_at, passenger_name')
    .ilike('plate_number', op.plate_number)
    .order('created_at', { ascending: false })

  const body = document.getElementById('history-modal-body')

  if (error) {
    body.innerHTML = `<div class="text-danger p-4 small">${error.message}</div>`
    return
  }

  if (!complaints || !complaints.length) {
    body.innerHTML = `
      <div class="text-center py-5 text-muted">
        <i class="bi bi-check-circle-fill fs-2 d-block mb-2 text-success"></i>
        <p class="small">No complaints filed against this operator.</p>
      </div>`
    return
  }

  const STATUS_BADGE = {
    pending:       'bg-primary-subtle text-primary',
    investigating: 'bg-warning-subtle text-warning',
    resolved:      'bg-success-subtle text-success',
    rejected:      'bg-danger-subtle text-danger'
  }

  body.innerHTML = `
    <div class="table-responsive">
      <table class="table table-hover lto-table mb-0">
        <thead>
          <tr>
            <th>Tracking ID</th>
            <th>Category</th>
            <th>Filed By</th>
            <th>Status</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          ${complaints.map(c => `
            <tr>
              <td class="font-mono text-accent small">${c.tracking_id}</td>
              <td class="small">${c.category}</td>
              <td class="small">${c.passenger_name}</td>
              <td>
                <span class="badge rounded-pill ${STATUS_BADGE[c.status]} text-capitalize">
                  ${c.status}
                </span>
              </td>
              <td class="text-muted small">${c.created_at?.slice(0,10)}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div class="px-4 py-2 border-top bg-light">
      <small class="text-muted">${complaints.length} complaint${complaints.length !== 1 ? 's' : ''} total</small>
    </div>`
}

// ── Tabs & Search ─────────────────────────────────────────────
function setupTabs() {
  document.querySelectorAll('#status-tabs .nav-link').forEach(btn => {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#status-tabs .nav-link').forEach(b => b.classList.remove('active'))
      this.classList.add('active')
      currentFilter = this.dataset.filter
      renderTable()
    })
  })
}

function setupSearch() {
  document.getElementById('operator-search').addEventListener('input', debounce(e => {
    currentSearch = e.target.value.trim()
    renderTable()
  }, 300))
}

// ── Helpers ───────────────────────────────────────────────────
function clearValidation() {
  ['op-plate','op-name','op-contact'].forEach(id =>
    document.getElementById(id).classList.remove('is-invalid'))
}

function debounce(fn, ms) {
  let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms) }
}

window.logoutOfficer = async function () {
  await signOut()
}

// ── Exported lookup helper (used by dashboard.js) ─────────────
export async function lookupOperatorByPlate(plateNumber) {
  if (!plateNumber || plateNumber === 'N/A') return null
  const { data } = await supabase
    .from('tricycle_operators')
    .select('full_name, contact_number, status')
    .ilike('plate_number', plateNumber.trim())
    .single()
  return data ?? null
}
