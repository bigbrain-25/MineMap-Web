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

interface R2Bucket {
  put(
    key: string,
    value: ArrayBuffer | ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>
  get(key: string): Promise<R2ObjectBody | null>
  delete(key: string): Promise<void>
}

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>
}

export interface Env {
  DB: D1Database
  ASSETS: AssetsFetcher
  VOUCHERS_BUCKET?: R2Bucket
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const { pathname } = url

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request)
    }

    try {
      // 健康檢查（供前端偵測 D1 Worker 是否在線）
      if (pathname === '/api/health' && request.method === 'GET') {
        await env.DB.prepare('SELECT 1').first()
        return jsonResponse({
          ok: true,
          backend: 'cloudflare-d1',
          r2Enabled: Boolean(env.VOUCHERS_BUCKET),
        })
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
                'SELECT id, trip_id, category, status, title, reference_code, booking_time, location, notes, file_path, file_name, preview_url, created_at FROM bookings WHERE trip_id = ? ORDER BY created_at DESC',
              ).bind(tripId)
            : env.DB.prepare(
                'SELECT id, trip_id, category, status, title, reference_code, booking_time, location, notes, file_path, file_name, preview_url, created_at FROM bookings ORDER BY created_at DESC',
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
            `INSERT INTO bookings (id, trip_id, category, status, title, reference_code, booking_time, location, notes, file_path, file_name, preview_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
              body.file_path ?? null,
              body.file_name ?? null,
              body.preview_url ?? null,
            )
            .run()

          const created = await env.DB.prepare(
            'SELECT id, trip_id, category, status, title, reference_code, booking_time, location, notes, file_path, file_name, preview_url, created_at FROM bookings WHERE id = ?',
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

          await env.DB.prepare(
            `UPDATE bookings
             SET category = COALESCE(?, category),
                 status = COALESCE(?, status),
                 title = COALESCE(?, title),
                 reference_code = COALESCE(?, reference_code),
                 booking_time = COALESCE(?, booking_time),
                 location = COALESCE(?, location),
                 notes = COALESCE(?, notes),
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
              body.file_path ?? null,
              body.file_name ?? null,
              body.preview_url ?? null,
              id,
            )
            .run()

          const updated = await env.DB.prepare(
            'SELECT id, trip_id, category, status, title, reference_code, booking_time, location, notes, file_path, file_name, preview_url, created_at FROM bookings WHERE id = ?',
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
                'SELECT id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, sort_order, created_at FROM itinerary_items WHERE trip_id = ? ORDER BY day_number ASC, start_time ASC',
              ).bind(tripId)
            : env.DB.prepare(
                'SELECT id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, sort_order, created_at FROM itinerary_items ORDER BY day_number ASC, start_time ASC',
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
            `INSERT INTO itinerary_items (id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
              Number(body.sort_order ?? 0),
            )
            .run()

          const created = await env.DB.prepare(
            'SELECT id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, sort_order, created_at FROM itinerary_items WHERE id = ?',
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
              body.sort_order ?? null,
              id,
            )
            .run()

          const updated = await env.DB.prepare(
            'SELECT id, trip_id, day_number, start_time, place_name, transport_mode, notes, latitude, longitude, booking_id, sort_order, created_at FROM itinerary_items WHERE id = ?',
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
        const key = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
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
