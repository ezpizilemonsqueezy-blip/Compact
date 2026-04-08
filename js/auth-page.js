// ============================================================
// auth-page.js — login.html logic
// ============================================================

import { supabase } from './supabase-client.js'
import { signIn, getSession } from './auth.js'

// If already logged in, go straight to dashboard
;(async () => {
  const session = await getSession()
  if (session) window.location.replace('dashboard.html')
})()

const form    = document.getElementById('login-form')
const errBox  = document.getElementById('login-error')
const errMsg  = document.getElementById('login-error-msg')
const btn     = document.getElementById('login-btn')
const spinner = document.getElementById('login-spinner')
const icon    = document.getElementById('login-icon')

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  errBox.classList.add('d-none')

  const email    = document.getElementById('login-email').value.trim()
  const password = document.getElementById('login-password').value

  if (!email || !password) {
    showError('Please enter your email and password.')
    return
  }

  // Loading state
  btn.disabled  = true
  spinner.classList.remove('d-none')
  icon.classList.add('d-none')

  const { session, error } = await signIn(email, password)

  if (error || !session) {
    showError(error?.message || 'Invalid email or password. Please try again.')
    btn.disabled = false
    spinner.classList.add('d-none')
    icon.classList.remove('d-none')
    return
  }

  // Success → redirect
  window.location.replace('dashboard.html')
})

function showError(msg) {
  errMsg.textContent = msg
  errBox.classList.remove('d-none')
}

window.togglePassword = function () {
  const input = document.getElementById('login-password')
  const icon  = document.getElementById('pw-icon')
  if (input.type === 'password') {
    input.type = 'text'
    icon.className = 'bi bi-eye-slash'
  } else {
    input.type = 'password'
    icon.className = 'bi bi-eye'
  }
}
