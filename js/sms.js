// ============================================================
// SMS Helper — calls the Supabase Edge Function `send-sms`
// The Edge Function holds the Semaphore API key server-side.
// ============================================================

import { supabase } from './supabase-client.js'

const TRACK_URL = `${window.location.origin}/track.html`

/**
 * Internal dispatcher — all public functions route through here.
 * Failures are non-fatal (won't block complaint submission).
 */
async function dispatch(to, number, message, eventType, complaintId) {
  if (!number) return   // no number → skip silently

  try {
    // Call the Supabase Edge Function
    const { error: fnErr } = await supabase.functions.invoke('send-sms', {
      body: { to: number, message, senderName: 'LTO' }
    })
    if (fnErr) throw fnErr

    // Log the sent SMS to the sms_logs table for officer review
    await supabase.from('sms_logs').insert({
      complaint_id:     complaintId ?? null,
      recipient_name:   to,
      recipient_number: number,
      message,
      event_type:       eventType,
      status:           'sent'
    })
  } catch (err) {
    console.warn('[SMS] Non-fatal send failure:', err.message)
    // Log as failed so officers can see it in the dashboard
    await supabase.from('sms_logs').insert({
      complaint_id:     complaintId ?? null,
      recipient_name:   to,
      recipient_number: number,
      message,
      event_type:       eventType,
      status:           'failed'
    }).catch(() => {})  // ignore secondary failure
  }
}

// ── Public SMS events ─────────────────────────────────────────

export async function notifyComplaintFiled(complaintId, trackingId, passengerName, contactNumber) {
  const msg = `LTO: Hi ${passengerName}, your complaint ${trackingId} has been received and is under review. Track status: ${TRACK_URL}?id=${trackingId}`
  await dispatch(passengerName, contactNumber, msg, 'filed', complaintId)
}

export async function notifyInvestigating(complaintId, trackingId, passengerName, contactNumber) {
  const msg = `LTO: Your complaint ${trackingId} is now under active investigation. Our officers are looking into your report. You will be notified of updates.`
  await dispatch(passengerName, contactNumber, msg, 'investigating', complaintId)
}

export async function notifyResolved(complaintId, trackingId, passengerName, contactNumber, action) {
  const msg = `LTO: Your complaint ${trackingId} has been RESOLVED. Action taken: ${action}. Track details: ${TRACK_URL}?id=${trackingId}`
  await dispatch(passengerName, contactNumber, msg, 'resolved', complaintId)
}

export async function notifyRejected(complaintId, trackingId, passengerName, contactNumber, reason) {
  const shortReason = reason.length > 80 ? reason.slice(0, 77) + '...' : reason
  const msg = `LTO: Your complaint ${trackingId} has been rejected. Reason: ${shortReason}. Contact your local LTO office for appeals.`
  await dispatch(passengerName, contactNumber, msg, 'rejected', complaintId)
}

export async function notifyDriverInvestigating(complaintId, trackingId, driverName, driverContact) {
  if (!driverContact) return
  const msg = `LTO CALABARZON: A complaint (${trackingId}) has been filed against you and is now under investigation. You are required to appear at the LTO Calabarzon office within 3 working days to explain your side. Failure to appear may result in suspension of your franchise.`
  await dispatch(driverName, driverContact, msg, 'investigating', complaintId)
}

export async function notifyDriverResolved(complaintId, trackingId, driverName, driverContact, action) {
  if (!driverContact) return
  const msg = `LTO: A complaint (${trackingId}) filed against you has been resolved. Action imposed: ${action}. Contact LTO Calabarzon for details.`
  await dispatch(driverName, driverContact, msg, 'resolved', complaintId)
}

export async function notifyDriverRejected(complaintId, trackingId, driverName, driverContact) {
  if (!driverContact) return
  const msg = `LTO: A complaint (${trackingId}) filed against you has been reviewed and rejected due to insufficient evidence. No action will be taken.`
  await dispatch(driverName, driverContact, msg, 'rejected', complaintId)
}
