// ============================================================
// track.js — Track Complaint Status page logic
// ============================================================

import { supabase } from './supabase-client.js'

const STATUS_BADGE = {
  pending:       'bg-primary-subtle text-primary',
  investigating: 'bg-warning-subtle text-warning',
  resolved:      'bg-success-subtle text-success',
  rejected:      'bg-danger-subtle text-danger'
}

// ── Auto-search from URL query param (?id=LTO-XXXX-XXXX) ──────
const urlId = new URLSearchParams(window.location.search).get('id')
if (urlId) {
  document.getElementById('track-input').value = urlId
  searchComplaint()
}

// ── Search handler ────────────────────────────────────────────
window.searchComplaint = async function () {
  const rawQ = document.getElementById('track-input').value.trim().toUpperCase()
  if (!rawQ) return

  const results = document.getElementById('track-results')
  results.innerHTML = `
    <div class="text-center py-5 text-muted">
      <div class="spinner-border text-accent mb-3" role="status"></div>
      <p>Searching…</p>
    </div>`

  // Query by exact tracking_id OR partial match
  const { data: complaints, error } = await supabase
    .from('complaints')
    .select('*')
    .or(`tracking_id.eq.${rawQ},tracking_id.ilike.%${rawQ}%`)
    .order('created_at', { ascending: false })

  if (error) {
    results.innerHTML = renderError(error.message)
    return
  }

  if (!complaints || complaints.length === 0) {
    results.innerHTML = `
      <div class="card lto-card">
        <div class="card-body text-center py-5 text-muted">
          <i class="bi bi-search fs-2 mb-3 d-block"></i>
          <h5>No complaints found</h5>
          <p class="small">Try a different tracking ID, e.g. <code>LTO-2024-0001</code></p>
        </div>
      </div>`
    return
  }

  results.innerHTML = complaints
    .map(c => renderComplaintCard(c))
    .join('')

  // Attach toggle handlers
  results.querySelectorAll('.complaint-header').forEach(header => {
    header.addEventListener('click', () => {
      const id = header.dataset.id
      const body    = document.getElementById(`body-${id}`)
      const chevron = document.getElementById(`chev-${id}`)
      const isOpen  = body.style.display !== 'none'
      body.style.display    = isOpen ? 'none' : 'block'
      chevron.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)'
    })
  })

  // Auto-expand if only one result
  if (complaints.length === 1) {
    const id = complaints[0].id
    document.getElementById(`body-${id}`).style.display = 'block'
    document.getElementById(`chev-${id}`).style.transform = 'rotate(180deg)'
  }
}

// ── Render a complaint card ───────────────────────────────────
function renderComplaintCard(c) {
  const badgeClass = STATUS_BADGE[c.status] || 'bg-secondary-subtle text-secondary'

  const detailItems = [
    { label: 'Route',          value: c.route },
    { label: 'Category',       value: c.category },
    { label: 'Date of Incident', value: c.incident_date },
    { label: 'Time of Incident', value: c.incident_time || 'N/A' },
    { label: 'Driver',         value: c.driver_name },
    { label: 'Plate',          value: c.plate_number },
    { label: 'Filed',          value: c.created_at?.slice(0, 10) }
  ]

  const resolutionBlock = c.resolution_action ? `
    <div class="alert alert-success small py-2 mb-3">
      <strong>Resolution:</strong> ${c.resolution_action}${c.resolution_notes ? ' — ' + c.resolution_notes : ''}
    </div>` : ''

  const rejectionBlock = c.rejection_reason ? `
    <div class="alert alert-danger small py-2 mb-3">
      <strong>Rejection Reason:</strong> ${c.rejection_reason}
    </div>` : ''

  return `
  <div class="card lto-card mb-3">
    <div class="card-header d-flex align-items-center justify-content-between py-3 complaint-header"
         data-id="${c.id}" role="button" style="cursor:pointer">
      <div>
        <div class="font-mono text-accent small mb-1">${c.tracking_id}</div>
        <div class="fw-500">${c.category}</div>
        <small class="text-muted">Filed ${c.created_at?.slice(0,10)} · Driver: ${c.driver_name} · ${c.plate_number}</small>
      </div>
      <div class="d-flex align-items-center gap-2">
        <span class="badge rounded-pill ${badgeClass} text-capitalize">${c.status}</span>
        <i class="bi bi-chevron-down text-muted" id="chev-${c.id}" style="transition:transform .2s"></i>
      </div>
    </div>
    <div class="card-body" id="body-${c.id}" style="display:none">
      <div class="row row-cols-2 row-cols-md-3 g-2 mb-3">
        ${detailItems.map(d => `
          <div class="col">
            <div class="detail-chip">
              <dt class="detail-dt">${d.label}</dt>
              <dd class="detail-dd">${d.value || 'N/A'}</dd>
            </div>
          </div>`).join('')}
      </div>
      <div class="p-3 rounded bg-light border small text-muted mb-3 lh-lg">${c.description}</div>
      ${resolutionBlock}
      ${rejectionBlock}
    </div>
  </div>`
}

// ── Render timeline steps ─────────────────────────────────────
function renderError(msg) {
  return `<div class="alert alert-danger"><i class="bi bi-exclamation-triangle me-2"></i>${msg}</div>`
}
