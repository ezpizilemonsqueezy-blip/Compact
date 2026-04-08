// ============================================================
// Supabase Edge Function: send-sms
// Deploy: supabase functions deploy send-sms
// Secret:  supabase secrets set SEMAPHORE_API_KEY=your_key_here
//
// Uses Semaphore (semaphore.co) — Philippine SMS gateway
// ============================================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  try {
    const { to, message, senderName = 'LTO' } = await req.json()

    if (!to || !message) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: to, message' }),
        { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      )
    }

    // Normalize Philippine number: strip spaces/dashes, ensure 09XXXXXXXXX format
    const normalised = to.replace(/[\s\-+]/g, '').replace(/^639/, '09')

    const apiKey = Deno.env.get('SEMAPHORE_API_KEY')
    if (!apiKey) {
      console.error('[send-sms] SEMAPHORE_API_KEY secret is not set.')
      return new Response(
        JSON.stringify({ error: 'SMS service not configured.' }),
        { status: 503, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      )
    }

    // Call Semaphore API
    const semaphoreRes = await fetch('https://api.semaphore.co/api/v4/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apikey:     apiKey,
        number:     normalised,
        message:    message,
        sendername: senderName,
      }),
    })

    const result = await semaphoreRes.json()

    if (!semaphoreRes.ok) {
      console.error('[send-sms] Semaphore error:', result)
      return new Response(
        JSON.stringify({ error: 'SMS gateway error', detail: result }),
        { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`[send-sms] Sent to ${normalised} — message ID: ${result[0]?.message_id}`)

    return new Response(
      JSON.stringify({ success: true, message_id: result[0]?.message_id }),
      { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    )

  } catch (err) {
    console.error('[send-sms] Unexpected error:', err)
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    )
  }
})
