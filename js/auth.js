// ============================================================
// Auth Module — login, logout, session guard, officer profile
// ============================================================

import { supabase } from './supabase-client.js'

/**
 * Sign in with email + password.
 * Returns { session, error }
 */
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  return { session: data?.session ?? null, error }
}

/**
 * Sign out the current officer.
 */
export async function signOut() {
  await supabase.auth.signOut()
  window.location.replace('login.html')
}

/**
 * Returns the active session, or null if not logged in.
 */
export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

/**
 * Call at the top of any protected page.
 * Redirects to login.html if there is no session.
 */
export async function requireAuth() {
  const session = await getSession()
  if (!session) {
    window.location.replace('login.html')
    // Throw to halt module execution after the redirect is queued
    throw new Error('Unauthenticated — redirecting to login.')
  }
  return session
}

/**
 * Fetch the officer's profile row from the `officers` table.
 */
export async function getOfficerProfile() {
  const { data, error } = await supabase
    .from('officers')
    .select('*')
    .single()

  if (error) {
    console.warn('[Auth] Could not load officer profile:', error.message)
    return null
  }
  return data
}
