interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
  first<T = Record<string, unknown>>(): Promise<T | null>
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>
}

interface D1Database {
  prepare(query: string): D1PreparedStatement
}

interface R2ObjectBody {
  body: ReadableStream | null
  httpMetadata?: { contentType?: string }
}

interface R2Objects {
  objects: Array<{ key: string }>
  truncated: boolean
  cursor?: string
}

interface R2Bucket {
  put(
    key: string,
    value: ArrayBuffer | ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>
  get(key: string): Promise<R2ObjectBody | null>
  delete(key: string): Promise<void>
  list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<R2Objects>
}

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>
}

export interface Env {
  DB: D1Database
  ASSETS: AssetsFetcher
  VOUCHERS_BUCKET?: R2Bucket
}

export interface AppSummaryResponse {
  appId: 'minemap' | 'minecar' | 'minemoney' | 'minelist'
  name: string
  url: string
  version?: string
  status: 'healthy' | 'degraded' | 'offline'
  latencyMs: number
  checkedAt: string
  infra: {
    worker: 'ok' | 'error'
    d1: {
      status: 'ok' | 'error'
      recordCount?: number
    }
    r2: {
      status: 'ok' | 'error' | 'unconfigured'
      prefix: string
      objectCount?: number
    }
  }
  highlights: Array<{
    id: string
    level: 'info' | 'warning' | 'urgent'
    title: string
    detail?: string
    actionPath?: string
  }>
}

const APP_VERSION = 'v2.1.2'
const APP_URL = 'https://minemap.krkl.site'
const R2_PREFIX = 'minemap/'
const HKT_OFFSET_MS = 8 * 60 * 60 * 1000
const MS_PER_DAY = 86_400_000

function getTodayDateString(): string {
  return new Date(Date.now() + HKT_OFFSET_MS).toISOString().slice(0, 10)
}

function diffDays(fromYmd: string, toYmd: string): number {
  const fromMs = Date.parse(`${fromYmd}T00:00:00Z`)
  const toMs = Date.parse(`${toYmd}T00:00:00Z`)
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return 0
  return Math.round((toMs - fromMs) / MS_PER_DAY)
}

async function countR2ObjectsByPrefix(bucket: R2Bucket, prefix: string): Promise<number> {
  let count = 0
  let cursor: string | undefined
  for (let page = 0; page < 10; page += 1) {
    const listed = await bucket.list({ prefix, limit: 1000, cursor })
    count += listed.objects.length
    if (!listed.truncated || !listed.cursor) break
    cursor = listed.cursor
  }
  return count
}

async function handleSummary(env: Env): Promise<Response> {
  const startedAt = Date.now()
  const today = getTodayDateString()
  const highlights: AppSummaryResponse['highlights'] = []

  const d1: AppSummaryResponse['infra']['d1'] = { status: 'error' }
  const r2: AppSummaryResponse['infra']['r2'] = env.VOUCHERS_BUCKET
    ? { status: 'error', prefix: R2_PREFIX }
    : { status: 'unconfigured', prefix: R2_PREFIX }

  const d1Task = (async () => {
    if (!env.DB) {
      throw new Error('D1 binding "DB" is not configured')
    }

    const countRow = await env.DB.prepare('SELECT COUNT(*) AS count FROM trips').first<{
      count: number
    }>()
    const recordCount = Number(countRow?.count ?? 0)
    d1.status = 'ok'
    d1.recordCount = recordCount

    const [activeTripsResult, pendingBookingsResult] = await Promise.all([
      env.DB.prepare(
        'SELECT id, title, country_flag, start_date, end_date FROM trips WHERE end_date >= ? ORDER BY start_date ASC LIMIT 2',
      )
        .bind(today)
        .all<{
          id: string
          title: string
          country_flag: string
          start_date: string
          end_date: string
        }>()
        .catch((err) => {
          console.error('[summary] active trips query failed:', err)
          return { results: [] }
        }),
      env.DB.prepare(
        `SELECT b.status AS status, COUNT(*) AS count
         FROM bookings b
         INNER JOIN trips t ON b.trip_id = t.id
         WHERE t.end_date >= ? AND b.status IN ('pending', 'not_booked')
         GROUP BY b.status`,
      )
        .bind(today)
        .all<{ status: string; count: number }>()
        .catch((err) => {
          console.error('[summary] pending bookings query failed:', err)
          return { results: [] }
        }),
    ])

    let nearestDaysUntil: number | null = null
    for (const trip of activeTripsResult.results) {
      const isOngoing = trip.start_date <= today && trip.end_date >= today
      if (isOngoing) {
        nearestDaysUntil = 0
        highlights.push({
          id: `trip-ongoing-${trip.id}`,
          level: 'info',
          title: `旅程進行中：${trip.country_flag} ${trip.title}`,
          detail: `${trip.start_date} – ${trip.end_date}`,
          actionPath: '/',
        })
      } else {
        const daysUntil = Math.max(1, diffDays(today, trip.start_date))
        if (nearestDaysUntil === null || daysUntil < nearestDaysUntil) {
          nearestDaysUntil = daysUntil
        }
        const level: 'info' | 'warning' | 'urgent' =
          daysUntil <= 7 ? 'urgent' : daysUntil <= 30 ? 'warning' : 'info'
        highlights.push({
          id: `trip-upcoming-${trip.id}`,
          level,
          title: `即將出發：${trip.country_flag} ${trip.title}（${daysUntil} 天後）`,
          detail: `${trip.start_date} – ${trip.end_date}`,
          actionPath: '/',
        })
      }
    }

    let pendingCount = 0
    let notBookedCount = 0
    for (const row of pendingBookingsResult.results) {
      if (row.status === 'pending') pendingCount += Number(row.count ?? 0)
      if (row.status === 'not_booked') notBookedCount += Number(row.count ?? 0)
    }
    const unresolvedCount = pendingCount + notBookedCount
    if (unresolvedCount > 0) {
      const parts: string[] = []
      if (notBookedCount > 0) parts.push(`未預訂 ${notBookedCount} 項`)
      if (pendingCount > 0) parts.push(`待確認 ${pendingCount} 項`)
      const isSoon = nearestDaysUntil !== null && nearestDaysUntil <= 14
      highlights.push({
        id: 'bookings-unresolved',
        level: isSoon ? 'urgent' : 'warning',
        title: `尚有 ${unresolvedCount} 項行程預訂待處理`,
        detail: parts.join('、'),
        actionPath: '/',
      })
    }

    if (highlights.length === 0) {
      highlights.push({
        id: 'minemap-overview',
        level: 'info',
        title: recordCount > 0 ? `已收錄 ${recordCount} 趟旅程` : '尚未建立旅程',
        detail: '旅程與預訂資料已連線至 D1',
        actionPath: '/',
      })
    }
  })().catch((err) => {
    console.error('[summary] D1 query failed:', err)
    d1.status = 'error'
    highlights.push({
      id: 'minemap-d1-error',
      level: 'warning',
      title: 'D1 資料庫連線異常',
      detail: '目前無法讀取旅程與預訂摘要',
      actionPath: '/',
    })
  })

  const r2Task = env.VOUCHERS_BUCKET
    ? countR2ObjectsByPrefix(env.VOUCHERS_BUCKET, R2_PREFIX)
        .then((objectCount) => {
          r2.status = 'ok'
          r2.objectCount = objectCount
        })
        .catch((err) => {
          console.error('[summary] R2 list failed:', err)
          r2.status = 'error'
        })
    : Promise.resolve()

  await Promise.all([d1Task, r2Task])

  const status: AppSummaryResponse['status'] =
    d1.status === 'ok' && (r2.status === 'ok' || r2.status === 'unconfigured')
      ? 'healthy'
      : 'degraded'

  const payload: AppSummaryResponse = {
    appId: 'minemap',
    name: 'MineMap',
    url: APP_URL,
    version: APP_VERSION,
    status,
    latencyMs: Math.max(0, Math.round(Date.now() - startedAt)),
    checkedAt: new Date().toISOString(),
    infra: {
      worker: 'ok',
      d1,
      r2,
    },
    highlights,
  }

  return jsonResponse(payload, 200)
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status)
}

async function parseBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T
  } catch {
    return null
  }
}

function sanitizeBookingUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(candidate)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

const REQUIRED_COLUMNS: Record<string, Array<{ name: string; definition: string }>> = {
  trips: [
    { name: 'country_flag', definition: "TEXT NOT NULL DEFAULT '🗺️'" },
    { name: 'notes', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'theme_color', definition: "TEXT NOT NULL DEFAULT '#A8D3E6'" },
    { name: 'created_at', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'updated_at', definition: "TEXT NOT NULL DEFAULT ''" },
  ],
  bookings: [
    { name: 'status', definition: "TEXT NOT NULL DEFAULT 'confirmed'" },
    { name: 'reference_code', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'booking_time', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'location', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'notes', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'booking_url', definition: 'TEXT' },
    { name: 'file_path', definition: 'TEXT' },
    { name: 'file_name', definition: 'TEXT' },
    { name: 'preview_url', definition: 'TEXT' },
    { name: 'created_at', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'updated_at', definition: "TEXT NOT NULL DEFAULT ''" },
  ],
  itinerary_items: [
    { name: 'start_time', definition: "TEXT NOT NULL DEFAULT '09:00'" },
    { name: 'transport_mode', definition: "TEXT NOT NULL DEFAULT 'walk'" },
    { name: 'notes', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'latitude', definition: 'REAL' },
    { name: 'longitude', definition: 'REAL' },
    { name: 'booking_id', definition: 'TEXT' },
    { name: 'is_accommodation', definition: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'sort_order', definition: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'created_at', definition: "TEXT NOT NULL DEFAULT ''" },
    { name: 'updated_at', definition: "TEXT NOT NULL DEFAULT ''" },
  ],
}

let schemaReadyPromise: Promise<void> | null = null

async function runSchemaCheck(db: D1Database): Promise<void> {
  for (const [table, columns] of Object.entries(REQUIRED_COLUMNS)) {
    const info = await db.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>()
    if (info.results.length === 0) continue
    const existing = new Set(info.results.map((col) => col.name))
    for (const col of columns) {
      if (existing.has(col.name)) continue
      try {
        await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${col.name} ${col.definition}`).run()
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (!msg.toLowerCase().includes('duplicate column name')) {
          throw err
        }
      }
    }
  }
}

async function ensureSchema(db: D1Database): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = runSchemaCheck(db).catch((err) => {
      schemaReadyPromise = null
      throw err
    })
  }
  await schemaReadyPromise
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const { pathname } = url

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request)
    }

    try {
      if (env.DB) {
        await ensureSchema(env.DB)
      }

      // 健康檢查（供前端偵測 D1 Worker 是否在線）
      if (pathname === '/api/health' && request.method === 'GET') {
        await env.DB.prepare('SELECT 1').first()
        return jsonResponse({
          ok: true,
          backend: 'cloudflare-d1',
          r2Enabled: Boolean(env.VOUCHERS_BUCKET),
        })
      }

      // 輕量唯讀狀態摘要（供 MineHub Service Binding 聚合）
      if (pathname === '/api/summary' && request.method === 'GET') {
        return await handleSummary(env)
      }

      // 1. Trips 路由
      if (pathname === '/api/trips') {
        if (request.method === 'GET') {
          const { results } = await env.DB.prepare(
            'SELECT id, title, destination, country_flag, start_date, end_date, notes, theme_color, created_at FROM trips ORDER BY start_date ASC',
          ).all()
          return jsonResponse({ trips: results })
        }

        if (request.method === 'POST') {
          const body = await parseBody<Record<string, unknown>>(request)
          if (!body || !body.title || !body.destination || !body.start_date || !body.end_date) {
            return errorResponse('Missing required trip fields', 400)
          }
          const id = typeof body.id === 'string' && body.id ? body.id : crypto.randomUUID()
          await env.DB.prepare(
            `INSERT INTO trips (id, title, destination, country_flag, start_date, end_date, notes, theme_color)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(
              id,
              String(body.title),
              String(body.destination),
              String(body.country_flag ?? '🗺️'),
              String(body.start_date),
              String(body.end_date),
              String(body.notes ?? ''),
              String(body.theme_color ?? '#A8D3E6'),
            )
            .run()

          const created = await env.DB.prepare(
            'SELECT id, title, destination, country_flag, start_date, end_date, notes, theme_color, created_at FROM trips WHERE id = ?',
          )
            .bind(id)
            .first()
          return jsonResponse({ trip: created }, 201)
        }
      }

      const tripMatch = pathname.match(/^\/api\/trips\/([^/]+)$/)
      if (tripMatch) {
        const id = decodeURIComponent(tripMatch[1])
        if (request.method === 'PATCH' || request.method === 'PUT') {
          const body = await parseBody<Record<string, unknown>>(request)
          if (!body) return errorResponse('Invalid JSON body', 400)

          await env.DB.prepare(
            `UPDATE trips
             SET title = COALESCE(?, title),
                 destination = COALESCE(?, destination),
                 country_flag = COALESCE(?, country_flag),
                 start_date = COALESCE(?, start_date),
                 end_date = COALESCE(?, end_date),
                 notes = COALESCE(?, notes),
                 theme_color = COALESCE(?, theme_color),
                 updated_at = datetime('now')
             WHERE id = ?`,
          )
            .bind(
              body.title ?? null,
              body.destination ?? null,
              body.country_flag ?? null,
              body.start_date ?? null,
              body.end_date ?? null,
              body.notes ?? null,
              body.theme_color ?? null,
              id,
            )
            .run()

          const updated = await env.DB.prepare(
            'SELECT id, title, destination, country_flag, start_date, end_date, notes, theme_color, created_at FROM trips WHERE id = ?',
          )
            .bind(id)
            .first()
          if (!updated) return errorResponse('Trip not found', 404)
          return jsonResponse({ trip: updated })
        }

        if (request.method === 'DELETE') {
          await env.DB.prepare('DELETE FROM trips WHERE id = ?').bind(id).run()
          return jsonResponse({ deleted: true, id })
        }
      }

      // 2. Bookings 路由
      if (pathname === '/api/bookings') {
        if (request.method === 'GET') {
          const tripId = url.searchParams.get('trip_id')
          const stmt = tripId
            ? env.DB.prepare(
                'SELECT id, trip_id, category, status, title, reference_code, booking_time, location, notes, booking_url, file_path, file_name, preview_url, created_at FROM bookings WHERE trip_id = ? ORDER BY created_at DESC',
              ).bind(tripId)
            : env.DB.prepare(
                'SELECT id, trip_id, category, status, title, reference_code, booking_time, location, notes, booking_url, file_path, file_name, preview_url, created_at FROM bookings ORDER BY created_at DESC',
              )
          const { results } = await stmt.all()
          return jsonResponse({ bookings: results })
        }

        if (request.method === 'POST') {
          const body = await parseBody<Record<string, unknown>>(request)
          if (!body || !body.trip_id || !body.category || !body.title) {
            return errorResponse('Missing required booking fields', 400)
          }
          const id = typeof body.id === 'string' && body.id ? body.id : crypto.randomUUID()
          await env.DB.prepare(
            `INSERT INTO bookings (id, trip_id, category, status, title, reference_code, booking_time, location, notes, booking_url, file_path, file_name, preview_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(
              id,
              String(body.trip_id),
              String(body.category),
              String(body.status ?? 'confirmed'),
              String(body.title),
              String(body.reference_code ?? ''),
              String(body.booking_time ?? ''),
              String(body.location ?? ''),
              String(body.notes ?? ''),
              sanitizeBookingUrl(body.booking_url),
              body.file_path ?? null,
              body.file_name ?? null,
              body.preview_url ?? null,
            )
            .run()

          const created = await env.DB.prepare(
            'SELECT id, trip_id, category, status, title, reference_code, booking_time, location, notes, booking_url, file_path, file_name, preview_url, created_at FROM bookings WHERE id = ?',
          )
            .bind(id)
            .first()
          return jsonResponse({ booking: created }, 201)
        }
      }

      const bookingMatch = pathname.match(/^\/api\/bookings\/([^/]+)$/)
      if (bookingMatch) {
        const id = decodeURIComponent(bookingMatch[1])
        if (request.method === 'PATCH' || request.method === 'PUT') {
          const body = await parseBody<Record<string, unknown>>(request)
          if (!body) return errorResponse('Invalid JSON body', 400)

          const hasBookingUrl = Object.prototype.hasOwnProperty.call(body, 'booking_url')
          await env.DB.prepare(
            `UPDATE bookings
             SET category = COALESCE(?, category),
                 status = COALESCE(?, status),
                 title = COALESCE(?, title),
                 reference_code = COALESCE(?, reference_code),
                 booking_time = COALESCE(?, booking_time),
                 location = COALESCE(?, location),
                 notes = COALESCE(?, notes),
                 booking_url = CASE WHEN ? = 1 THEN ? ELSE booking_url END,
                 file_path = COALESCE(?, file_path),
                 file_name = COALESCE(?, file_name),
                 preview_url = COALESCE(?, preview_url),
                 updated_at = datetime('now')
             WHERE id = ?`,
          )
            .bind(
              body.category ?? null,
              body.status ?? null,
              body.title ?? null,
              body.reference_code ?? null,
              body.booking_time ?? null,
              body.location ?? null,
              body.notes ?? null,
              hasBookingUrl ? 1 : 0,
              hasBookingUrl ? sanitizeBookingUrl(body.booking_url) : null,
              body.file_path ?? null,
              body.file_name ?? null,
              body.preview_url ?? null,
              id,
            )
            .run()

          const updated = await env.DB.prepare(
            'SELECT id, trip_id, category, status, title, reference_code, booking_time, location, notes, booking_url, file_path, file_name, preview_url, created_at FROM bookings WHERE id = ?',
          )
            .bind(id)
            .first()
          if (!updated) return errorResponse('Booking not found', 404)
          return jsonResponse({ booking: updated })
        }

        if (request.method === 'DELETE') {
          await env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(id).run()
          return jsonResponse({ deleted: true, id })
        }
      }

      // 3. Itinerary 路由
      if (pathname === '/api/itinerary') {
        if (request.method === 'GET') {
          const tripId = url.searchParams.get('trip_id')
          const stmt = tripId
            ? env.DB.prepare(
                'SELECT id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, is_accommodation, sort_order, created_at FROM itinerary_items WHERE trip_id = ? ORDER BY day_number ASC, start_time ASC',
              ).bind(tripId)
            : env.DB.prepare(
                'SELECT id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, is_accommodation, sort_order, created_at FROM itinerary_items ORDER BY day_number ASC, start_time ASC',
              )
          const { results } = await stmt.all()
          return jsonResponse({ items: results })
        }

        if (request.method === 'POST') {
          const body = await parseBody<Record<string, unknown>>(request)
          if (!body || !body.trip_id || !body.place_name || body.day_number == null) {
            return errorResponse('Missing required itinerary fields', 400)
          }
          const id = typeof body.id === 'string' && body.id ? body.id : crypto.randomUUID()
          await env.DB.prepare(
            `INSERT INTO itinerary_items (id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, is_accommodation, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(
              id,
              String(body.trip_id),
              Number(body.day_number),
              String(body.start_time ?? '09:00'),
              String(body.place_name),
              String(body.transport_mode ?? 'walk'),
              String(body.notes ?? ''),
              body.latitude ?? null,
              body.longitude ?? null,
              body.booking_id ?? null,
              body.is_accommodation ? 1 : 0,
              Number(body.sort_order ?? 0),
            )
            .run()

          const created = await env.DB.prepare(
            'SELECT id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, is_accommodation, sort_order, created_at FROM itinerary_items WHERE id = ?',
          )
            .bind(id)
            .first()
          return jsonResponse({ item: created }, 201)
        }
      }

      const itineraryMatch = pathname.match(/^\/api\/itinerary\/([^/]+)$/)
      if (itineraryMatch) {
        const id = decodeURIComponent(itineraryMatch[1])
        if (request.method === 'PATCH' || request.method === 'PUT') {
          const body = await parseBody<Record<string, unknown>>(request)
          if (!body) return errorResponse('Invalid JSON body', 400)

          const hasIsAccommodation = Object.prototype.hasOwnProperty.call(body, 'is_accommodation')
          await env.DB.prepare(
            `UPDATE itinerary_items
             SET day_number = COALESCE(?, day_number),
                 start_time = COALESCE(?, start_time),
                 place_name = COALESCE(?, place_name),
                 transport_mode = COALESCE(?, transport_mode),
                 notes = COALESCE(?, notes),
                 latitude = ?,
                 longitude = ?,
                 booking_id = ?,
                 is_accommodation = CASE WHEN ? = 1 THEN ? ELSE is_accommodation END,
                 sort_order = COALESCE(?, sort_order),
                 updated_at = datetime('now')
             WHERE id = ?`,
          )
            .bind(
              body.day_number ?? null,
              body.start_time ?? null,
              body.place_name ?? null,
              body.transport_mode ?? null,
              body.notes ?? null,
              body.latitude ?? null,
              body.longitude ?? null,
              body.booking_id ?? null,
              hasIsAccommodation ? 1 : 0,
              body.is_accommodation ? 1 : 0,
              body.sort_order ?? null,
              id,
            )
            .run()

          const updated = await env.DB.prepare(
            'SELECT id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, is_accommodation, sort_order, created_at FROM itinerary_items WHERE id = ?',
          )
            .bind(id)
            .first()
          if (!updated) return errorResponse('Itinerary item not found', 404)
          return jsonResponse({ item: updated })
        }

        if (request.method === 'DELETE') {
          await env.DB.prepare('DELETE FROM itinerary_items WHERE id = ?').bind(id).run()
          return jsonResponse({ deleted: true, id })
        }
      }

      // 4. 預留 R2 憑證檔案上傳與讀取路由（當綁定 VOUCHERS_BUCKET 時啟用）
      if (pathname === '/api/vouchers/upload' && request.method === 'POST') {
        if (!env.VOUCHERS_BUCKET) {
          return errorResponse('R2 VOUCHERS_BUCKET not configured', 501)
        }
        const formData = await request.formData()
        const file = formData.get('file')
        if (!(file instanceof File)) {
          return errorResponse('Missing file field', 400)
        }
        const key = `${R2_PREFIX}${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
        await env.VOUCHERS_BUCKET.put(key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type || 'application/octet-stream' },
        })
        return jsonResponse({
          file_path: key,
          file_name: file.name,
          preview_url: `/api/vouchers/${encodeURIComponent(key)}`,
        })
      }

      const voucherFileMatch = pathname.match(/^\/api\/vouchers\/([^/]+)$/)
      if (voucherFileMatch && request.method === 'GET') {
        if (!env.VOUCHERS_BUCKET) {
          return errorResponse('R2 VOUCHERS_BUCKET not configured', 501)
        }
        const key = decodeURIComponent(voucherFileMatch[1])
        const obj = await env.VOUCHERS_BUCKET.get(key)
        if (!obj || !obj.body) return errorResponse('File not found', 404)
        return new Response(obj.body, {
          headers: {
            'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          },
        })
      }

      return errorResponse('API route not found', 404)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal server error'
      return errorResponse(message, 500)
    }
  },
}
