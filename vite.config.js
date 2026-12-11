import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Cloudflare Pages reads security headers from a `_headers` file in the build output. It is generated here so the
// content-security-policy can name the real API address (VITE_API_URL) instead of allowing every https host.
function securityHeaders(env) {
  let api = ''
  try {
    api = new URL(env.VITE_API_URL || '').origin
  } catch {
    // no valid API address configured: only same-origin requests are allowed
  }
  const csp = [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com/gsi/client",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${api} https://accounts.google.com/gsi/`.replace(/\s+/g, ' ').trim(),
    'frame-src https://accounts.google.com/gsi/',
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')

  return {
    name: 'security-headers',
    apply: 'build',
    generateBundle() {
      const lines = [
        '/*',
        `  Content-Security-Policy: ${csp}`,
        '  X-Content-Type-Options: nosniff',
        '  X-Frame-Options: DENY',
        '  Referrer-Policy: strict-origin-when-cross-origin',
        '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
        '',
        // Hashed build files never change, so browsers can keep them for a year.
        '/assets/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '',
      ]
      this.emitFile({ type: 'asset', fileName: '_headers', source: lines.join('\n') })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  return {
    plugins: [react(), tailwindcss(), securityHeaders(env)],
  }
})
