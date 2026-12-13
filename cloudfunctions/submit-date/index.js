const http = require('http')
const tcb = require('@cloudbase/node-sdk')

const HOST = '0.0.0.0'
const PORT = Number(process.env.PORT) || 9000

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(',').map(value => value.trim()).filter(Boolean)

const app = tcb.init({ env: tcb.SYMBOL_DEFAULT_ENV })
const db = app.database()

// NOTE: also create a UNIQUE index on `submissionId` for the `date_responses`
// collection in the CloudBase console (one-time). The check-then-insert below
// prevents accidental double submits; the unique index closes the race window.
const RATE_LIMIT_WINDOW_MS = 60 * 1000
const RATE_LIMIT_MAX_REQUESTS = 5
const rateLimitBuckets = new Map()

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim()
  }
  return (req.socket && req.socket.remoteAddress) || 'unknown'
}

function isRateLimited(ip) {
  const now = Date.now()
  const bucket = rateLimitBuckets.get(ip) || []
  const fresh = bucket.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS)
  if (fresh.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(ip, fresh)
    return true
  }
  fresh.push(now)
  rateLimitBuckets.set(ip, fresh)

  // prune stale buckets so the map cannot grow without bound
  if (rateLimitBuckets.size > 5000) {
    for (const [key, stamps] of rateLimitBuckets) {
      if (stamps.length === 0 || now - stamps[stamps.length - 1] >= RATE_LIMIT_WINDOW_MS) {
        rateLimitBuckets.delete(key)
      }
    }
  }
  return false
}

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

function getCorsHeaders(origin) {
  if (!origin || !ALLOWED_ORIGINS.includes(origin)) {
    return {}
  }

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'OPTIONS, POST',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  }
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const [year, month, day] = value.split('-').map(Number)
  const dt = new Date(year, month - 1, day)
  // reject impossible dates like 2026-02-30 or 2026-13-01
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return false
  }

  // the date must be today or in the future
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return dt >= today
}

function isValidTime(value) {
  return /^\d{2}:\d{2}$/.test(value)
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, reason: 'invalid-payload' }
  }

  const { nickname = '', date, time, menu, submissionId } = payload

  if (typeof nickname !== 'string' || nickname.length > 30) {
    return { valid: false, reason: 'nickname' }
  }

  if (typeof date !== 'string' || !isValidDate(date)) {
    return { valid: false, reason: 'date' }
  }

  if (typeof time !== 'string' || !isValidTime(time)) {
    return { valid: false, reason: 'time' }
  }

  if (typeof menu !== 'string' || menu.trim().length === 0 || menu.length > 50) {
    return { valid: false, reason: 'menu' }
  }

  if (typeof submissionId !== 'string' || submissionId.trim().length === 0 || submissionId.length > 100) {
    return { valid: false, reason: 'submissionId' }
  }

  return { valid: true }
}

const MAX_BODY_BYTES = 10 * 1024

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    let tooLarge = false

    req.on('data', (chunk) => {
      if (tooLarge) return
      data += chunk
      if (Buffer.byteLength(data, 'utf8') > MAX_BODY_BYTES) {
        tooLarge = true
        reject(new Error('body-too-large'))
      }
    })

    req.on('end', () => {
      if (!data) {
        resolve({})
        return
      }

      try {
        resolve(JSON.parse(data))
      } catch {
        reject(new Error('invalid-json'))
      }
    })

    req.on('error', () => {
      reject(new Error('body-read-error'))
    })
  })
}

console.log('[submit-date] starting')

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || ''
  const corsHeaders = getCorsHeaders(origin)

  Object.entries(corsHeaders).forEach(([key, value]) => {
    res.setHeader(key, value)
  })

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders)
    res.end()
    return
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    sendJson(res, 405, { success: false, error: 'method-not-allowed' })
    return
  }

  if (isRateLimited(getClientIp(req))) {
    sendJson(res, 429, { success: false, error: 'too-many-requests' })
    return
  }

  if (!origin || !ALLOWED_ORIGINS.includes(origin)) {
    sendJson(res, 403, { success: false, error: 'forbidden-origin' })
    return
  }

  try {
    const payload = await readJsonBody(req)
    const validation = validatePayload(payload)

    if (!validation.valid) {
      sendJson(res, 400, { success: false, error: 'invalid-parameters' })
      return
    }

    const existing = await db.collection('date_responses').where({ submissionId: payload.submissionId }).get()
    if (existing && existing.data && existing.data.length > 0) {
      sendJson(res, 200, { success: true })
      return
    }

    await db.collection('date_responses').add({
      nickname: payload.nickname,
      date: payload.date,
      time: payload.time,
      menu: payload.menu,
      submissionId: payload.submissionId,
      submittedAt: new Date().toISOString(),
    })

    sendJson(res, 200, { success: true })
  } catch (err) {
    if (err && err.message === 'body-too-large') {
      sendJson(res, 413, { success: false, error: 'payload-too-large' })
      return
    }
    sendJson(res, 500, { success: false, error: 'internal-error' })
  }
})

server.listen(PORT, HOST, () => {
  if (PORT === 9000) {
    console.log('[submit-date] listening on 0.0.0.0:9000')
  } else {
    console.log(`[submit-date] listening on ${HOST}:${PORT}`)
  }
})
