// ---- DATA ----
let complaints = [
  {
    id: 'LTO-2024-0001',
    passenger: 'Maria Santos',
    contact: '09171234567',
    email: 'maria@example.com',
    date: '2024-11-20',
    driverName: 'Pedro Reyes',
    plate: 'TRK 4521',
    route: 'Cubao – Araneta',
    category: 'Overcharging / Fare Dispute',
    description: 'Driver charged ₱50 instead of the standard ₱15 fare. Refused to give change and became hostile when questioned.',
    status: 'pending',
    filed: '2024-11-20',
    timeline: [
      { step: 'Filed', date: '2024-11-20', done: true },
      { step: 'Under Review', date: '2024-11-21', done: false },
      { step: 'Investigation', date: null, done: false },
      { step: 'Resolved', date: null, done: false }
    ]
  },
  {
    id: 'LTO-2024-0002',
    passenger: 'Jose Bautista',
    contact: '09281234567',
    email: 'jose@example.com',
    date: '2024-11-18',
    driverName: 'Unknown',
    plate: 'TRK 7890',
    route: 'SM Fairview – Commonwealth',
    category: 'Reckless Driving',
    description: 'Driver was swerving dangerously between lanes, nearly causing an accident near the intersection.',
    status: 'investigating',
    filed: '2024-11-18',
    timeline: [
      { step: 'Filed', date: '2024-11-18', done: true },
      { step: 'Under Review', date: '2024-11-19', done: true },
      { step: 'Investigation', date: '2024-11-20', done: false, active: true },
      { step: 'Resolved', date: null, done: false }
    ]
  },
  {
    id: 'LTO-2024-0003',
    passenger: 'Ana Villanueva',
    contact: '09391234567',
    email: 'ana@example.com',
    date: '2024-11-15',
    driverName: 'Carlo Mendoza',
    plate: 'TRK 3312',
    route: 'Quiapo – Divisoria',
    category: 'Harassment / Misconduct',
    description: 'Driver made inappropriate remarks and refused to stop when asked.',
    status: 'resolved',
    filed: '2024-11-15',
    resolution: 'Driver issued a formal warning and required to attend sensitivity training.',
    timeline: [
      { step: 'Filed', date: '2024-11-15', done: true },
      { step: 'Under Review', date: '2024-11-16', done: true },
      { step: 'Investigation', date: '2024-11-17', done: true },
      { step: 'Resolved', date: '2024-11-19', done: true }
    ]
  },
  {
    id: 'LTO-2024-0004',
    passenger: 'Renato Cruz',
    contact: '09451234567',
    email: 'renato@example.com',
    date: '2024-11-10',
    driverName: 'Unknown',
    plate: 'TRK 9901',
    route: 'Navotas Fish Port',
    category: 'Refusal of Service',
    description: 'Driver refused to take passenger despite the route being within his franchise area.',
    status: 'rejected',
    filed: '2024-11-10',
    rejectionReason: 'Insufficient evidence provided. No witnesses or documentation to substantiate the claim.',
    timeline: [
      { step: 'Filed', date: '2024-11-10', done: true },
      { step: 'Under Review', date: '2024-11-11', done: true },
      { step: 'Rejected', date: '2024-11-12', done: true, rejected: true },
    ]
  }
];

let currentOfficerFilter = 'all';
let activeComplaintId = null;

// ---- NAVIGATION ----
function showView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
  document.getElementById('view-' + id).classList.add('active');
  const idx = ['file','track','officer'].indexOf(id);
  document.querySelectorAll('nav button')[idx].classList.add('active');

  if (id === 'track') renderComplaints('all');
  if (id === 'officer') renderOfficerList();
}

// ---- FILE COMPLAINT ----
let ticketCounter = 5;
function submitComplaint() {
  const name = document.getElementById('p-name').value.trim();
  const cat = document.getElementById('d-cat').value;
  const desc = document.getElementById('d-desc').value.trim();

  if (!name || !cat || !desc) {
    alert('Please fill in your name, complaint category, and description.');
    return;
  }

  const id = 'LTO-2024-000' + ticketCounter++;
  const today = new Date().toISOString().split('T')[0];

  complaints.unshift({
    id,
    passenger: name,
    contact: document.getElementById('p-contact').value,
    email: document.getElementById('p-email').value,
    date: document.getElementById('p-date').value || today,
    driverName: document.getElementById('d-name').value || 'Unknown',
    plate: document.getElementById('d-plate').value || 'N/A',
    route: document.getElementById('d-route').value || 'N/A',
    category: cat,
    description: desc,
    status: 'pending',
    filed: today,
    timeline: [
      { step: 'Filed', date: today, done: true },
      { step: 'Under Review', date: null, done: false },
      { step: 'Investigation', date: null, done: false },
      { step: 'Resolved', date: null, done: false }
    ]
  });

  document.getElementById('gen-id').textContent = id;
  document.getElementById('success-banner').classList.add('show');
  document.getElementById('complaint-form').style.display = 'none';
  updateStats();
}

function clearForm() {
  ['p-name','p-contact','p-email','p-date','d-name','d-plate','d-route','d-desc'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('d-cat').value = '';
}

function goTrack() {
  showView('track');
}

// ---- TRACK ----
function searchComplaint() {
  const q = document.getElementById('track-input').value.trim().toUpperCase();
  renderComplaints(q);
}

function renderComplaints(filter) {
  const list = document.getElementById('complaint-list');
  let items = complaints;

  if (filter && filter !== 'all') {
    items = complaints.filter(c => c.id === filter || c.status === filter);
  }

  if (!items.length) {
    list.innerHTML = `<div class="empty-state"><div class="icon">🔍</div><h3>No complaints found</h3><p>Try a different tracking ID.</p></div>`;
    return;
  }

  list.innerHTML = items.map(c => `
    <div class="complaint-card">
      <div class="complaint-header" onclick="toggleComplaint('${c.id}')">
        <div>
          <div class="complaint-id">${c.id}</div>
          <div class="complaint-title">${c.category}</div>
          <div class="complaint-meta">Filed ${c.filed} · Driver: ${c.driverName} · ${c.plate}</div>
        </div>
        <span class="badge badge-${c.status}">${c.status}</span>
      </div>
      <div class="complaint-body" id="body-${c.id}">
        <dl class="detail-row">
          <div class="detail-item"><dt>Route</dt><dd>${c.route}</dd></div>
          <div class="detail-item"><dt>Category</dt><dd>${c.category}</dd></div>
          <div class="detail-item"><dt>Date of Incident</dt><dd>${c.date}</dd></div>
        </dl>
        <div style="background:var(--surface2);border:1px solid var(--border);border-radius:7px;padding:1rem;margin-bottom:1.5rem;font-size:0.88rem;color:var(--muted);line-height:1.6;">
          ${c.description}
        </div>
        ${c.resolution ? `<div style="background:rgba(46,160,67,0.08);border:1px solid rgba(46,160,67,0.3);border-radius:7px;padding:1rem;margin-bottom:1.5rem;font-size:0.88rem;"><strong style="color:var(--green)">Resolution:</strong> ${c.resolution}</div>` : ''}
        ${c.rejectionReason ? `<div style="background:rgba(218,54,51,0.08);border:1px solid rgba(218,54,51,0.3);border-radius:7px;padding:1rem;margin-bottom:1.5rem;font-size:0.88rem;"><strong style="color:var(--red)">Reason for Rejection:</strong> ${c.rejectionReason}</div>` : ''}
        <div class="timeline">
          ${c.timeline.map(t => `
            <div class="timeline-step ${!t.done && !t.active ? 'inactive' : ''}">
              <div class="timeline-dot ${t.done ? (t.rejected ? 'rejected-dot' : 'done') : (t.active ? 'active' : '')}">
                ${t.done ? '✓' : (t.active ? '●' : '')}
              </div>
              <div class="timeline-content">
                <h4>${t.step}</h4>
                <p>${t.date || 'Pending'}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `).join('');
}

function toggleComplaint(id) {
  const body = document.getElementById('body-' + id);
  body.classList.toggle('open');
}

// ---- OFFICER ----
function officerTab(btn, filter) {
  document.querySelectorAll('.officer-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  currentOfficerFilter = filter;
  renderOfficerList();
}

function renderOfficerList() {
  const list = document.getElementById('officer-list');
  let items = complaints;
  if (currentOfficerFilter !== 'all') {
    items = complaints.filter(c => c.status === currentOfficerFilter);
  }

  if (!items.length) {
    list.innerHTML = `<div class="empty-state"><div class="icon">✅</div><h3>No complaints in this category</h3><p>All caught up!</p></div>`;
    return;
  }

  list.innerHTML = items.map(c => `
    <div class="queue-item" onclick="openOfficerModal('${c.id}')">
      <div class="queue-left">
        <div class="queue-id">${c.id}</div>
        <div class="queue-complaint">${c.category}</div>
        <div class="queue-sub">${c.passenger} · ${c.plate} · ${c.route}</div>
      </div>
      <div class="queue-right">
        <span class="badge badge-${c.status}">${c.status}</span>
        ${c.status === 'pending' ? `
          <button class="btn btn-success btn-sm" onclick="event.stopPropagation(); investigateComplaint('${c.id}')">Investigate</button>
          <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); rejectPrompt('${c.id}')">Reject</button>
        ` : ''}
        ${c.status === 'investigating' ? `
          <button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); resolvePrompt('${c.id}')">Resolve</button>
        ` : ''}
      </div>
    </div>
  `).join('');
}

function investigateComplaint(id) {
  const c = complaints.find(x => x.id === id);
  if (!c) return;
  c.status = 'investigating';
  const today = new Date().toISOString().split('T')[0];
  c.timeline[1].done = true;
  c.timeline[1].date = today;
  if (c.timeline[2]) { c.timeline[2].active = true; c.timeline[2].date = today; }
  updateStats();
  renderOfficerList();
  closeModal();
}

function rejectPrompt(id) {
  activeComplaintId = id;
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = 'Reject Complaint';
  document.getElementById('modal-body').innerHTML = `
    <p style="color:var(--muted);font-size:0.88rem;margin-bottom:1rem;">Provide a reason for rejection. The passenger will be notified.</p>
    <div class="form-group">
      <label>Rejection Reason</label>
      <textarea id="reject-reason" placeholder="e.g. Insufficient evidence provided..."></textarea>
    </div>
  `;
  document.getElementById('modal-actions').innerHTML = `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-danger" onclick="confirmReject()">Confirm Rejection</button>
  `;
  overlay.classList.add('open');
}

function confirmReject() {
  const reason = document.getElementById('reject-reason').value.trim();
  if (!reason) { alert('Please enter a rejection reason.'); return; }
  const c = complaints.find(x => x.id === activeComplaintId);
  if (!c) return;
  const today = new Date().toISOString().split('T')[0];
  c.status = 'rejected';
  c.rejectionReason = reason;
  c.timeline = [
    { step: 'Filed', date: c.filed, done: true },
    { step: 'Under Review', date: today, done: true },
    { step: 'Rejected', date: today, done: true, rejected: true }
  ];
  updateStats();
  renderOfficerList();
  closeModal();
}

function resolvePrompt(id) {
  activeComplaintId = id;
  document.getElementById('modal-title').textContent = 'Resolve Complaint';
  document.getElementById('modal-body').innerHTML = `
    <p style="color:var(--muted);font-size:0.88rem;margin-bottom:1rem;">Enter the resolution details. Both the passenger and driver will be notified.</p>
    <div class="form-group" style="margin-bottom:1rem">
      <label>Action Taken</label>
      <div class="radio-group" id="action-radios">
        <div class="radio-pill" onclick="selectPill(this)">Written Warning</div>
        <div class="radio-pill" onclick="selectPill(this)">License Suspension</div>
        <div class="radio-pill" onclick="selectPill(this)">Mandatory Seminar</div>
        <div class="radio-pill" onclick="selectPill(this)">Franchise Revocation</div>
        <div class="radio-pill" onclick="selectPill(this)">Dismissed</div>
      </div>
    </div>
    <div class="form-group">
      <label>Resolution Notes</label>
      <textarea id="resolve-notes" placeholder="Describe the resolution in detail..."></textarea>
    </div>
  `;
  document.getElementById('modal-actions').innerHTML = `
    <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
    <button class="btn btn-success" onclick="confirmResolve()">Mark Resolved</button>
  `;
  document.getElementById('modal-overlay').classList.add('open');
}

function selectPill(el) {
  document.querySelectorAll('.radio-pill').forEach(p => p.classList.remove('selected'));
  el.classList.add('selected');
}

function confirmResolve() {
  const notes = document.getElementById('resolve-notes').value.trim();
  const selected = document.querySelector('.radio-pill.selected');
  if (!notes || !selected) { alert('Please select an action and enter resolution notes.'); return; }
  const c = complaints.find(x => x.id === activeComplaintId);
  if (!c) return;
  const today = new Date().toISOString().split('T')[0];
  c.status = 'resolved';
  c.resolution = `${selected.textContent}: ${notes}`;
  c.timeline.forEach(t => { t.done = true; t.active = false; t.date = t.date || today; });
  updateStats();
  renderOfficerList();
  closeModal();
}

function openOfficerModal(id) {
  const c = complaints.find(x => x.id === id);
  if (!c) return;
  activeComplaintId = id;
  document.getElementById('modal-title').textContent = `Complaint Details — ${c.id}`;
  document.getElementById('modal-body').innerHTML = `
    <dl class="detail-row" style="margin-bottom:1rem">
      <div class="detail-item"><dt>Passenger</dt><dd>${c.passenger}</dd></div>
      <div class="detail-item"><dt>Plate / Body #</dt><dd>${c.plate}</dd></div>
      <div class="detail-item"><dt>Route</dt><dd>${c.route}</dd></div>
      <div class="detail-item"><dt>Category</dt><dd>${c.category}</dd></div>
    </dl>
    <div style="background:var(--surface2);border:1px solid var(--border);border-radius:7px;padding:1rem;font-size:0.88rem;color:var(--muted);line-height:1.6;">${c.description}</div>
    <div style="margin-top:1rem;display:flex;align-items:center;gap:8px;">Status: <span class="badge badge-${c.status}">${c.status}</span></div>
  `;
  const actions = [];
  if (c.status === 'pending') {
    actions.push(`<button class="btn btn-success" onclick="investigateComplaint('${c.id}')">Start Investigation</button>`);
    actions.push(`<button class="btn btn-danger" onclick="closeModal(); setTimeout(()=>rejectPrompt('${c.id}'),100)">Reject</button>`);
  } else if (c.status === 'investigating') {
    actions.push(`<button class="btn btn-primary" onclick="closeModal(); setTimeout(()=>resolvePrompt('${c.id}'),100)">Resolve Complaint</button>`);
  }
  actions.push(`<button class="btn btn-ghost" onclick="closeModal()">Close</button>`);
  document.getElementById('modal-actions').innerHTML = actions.join('');
  document.getElementById('modal-overlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
}

document.getElementById('modal-overlay').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

function updateStats() {
  document.getElementById('stat-total').textContent = complaints.length;
  document.getElementById('stat-pending').textContent = complaints.filter(c => c.status === 'pending').length;
  document.getElementById('stat-resolved').textContent = complaints.filter(c => c.status === 'resolved').length;
  document.getElementById('stat-rejected').textContent = complaints.filter(c => c.status === 'rejected').length;
}

// Init
renderComplaints('all');
renderOfficerList();
document.getElementById('p-date').valueAsDate = new Date();
