// ============================================================
// Supabase Client — single source of truth
// Replace the two values below with your own project credentials:
//   Supabase Dashboard → Project Settings → API
// ============================================================

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'

const SUPABASE_URL     = 'https://uxrtgkscjonpifcskjcy.supabase.co'   // e.g. https://xyzxyz.supabase.co
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4cnRna3Njam9ucGlmY3NramN5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0NzUwMzgsImV4cCI6MjA5MTA1MTAzOH0.gz6nppNJrR596mEwdLJK3tJeoJuteWS9BgtatQXX8zg'     // safe to expose in the browser

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
