import type { Booking, ItineraryItem, Trip } from '../types/minemap'

export interface HealthStatus {
  ok: boolean
  backend?: string
  r2Enabled?: boolean
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(errBody?.error || `HTTP ${res.status}`)
  }
  return (await res.json()) as T
}

export async function checkApiHealth(): Promise<HealthStatus> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' })
    if (!res.ok) return { ok: false }
    const data = (await res.json()) as HealthStatus
    return { ok: Boolean(data.ok), backend: data.backend, r2Enabled: data.r2Enabled }
  } catch {
    return { ok: false }
  }
}

export interface FetchAllResult {
  trips: Trip[] | null
  bookings: Booking[] | null
  items: ItineraryItem[] | null
  errors: string[]
}

export async function fetchAllData(): Promise<FetchAllResult> {
  const [tripsResult, bookingsResult, itemsResult] = await Promise.allSettled([
    requestJson<{ trips: Trip[] }>('/api/trips'),
    requestJson<{ bookings: Booking[] }>('/api/bookings'),
    requestJson<{ items: ItineraryItem[] }>('/api/itinerary'),
  ])

  const errors: string[] = []
  const trips =
    tripsResult.status === 'fulfilled'
      ? (tripsResult.value.trips ?? [])
      : (errors.push(
          `旅程 (/api/trips)：${tripsResult.reason instanceof Error ? tripsResult.reason.message : String(tripsResult.reason)}`,
        ),
        null)

  const bookings =
    bookingsResult.status === 'fulfilled'
      ? (bookingsResult.value.bookings ?? [])
      : (errors.push(
          `預訂憑證 (/api/bookings)：${bookingsResult.reason instanceof Error ? bookingsResult.reason.message : String(bookingsResult.reason)}`,
        ),
        null)

  const items =
    itemsResult.status === 'fulfilled'
      ? (itemsResult.value.items ?? [])
      : (errors.push(
          `每日行程 (/api/itinerary)：${itemsResult.reason instanceof Error ? itemsResult.reason.message : String(itemsResult.reason)}`,
        ),
        null)

  if (trips === null && bookings === null && items === null) {
    throw new Error(errors.join('；'))
  }

  return { trips, bookings, items, errors }
}

// Trips CRUD
export async function createTrip(data: Omit<Trip, 'id'>): Promise<Trip> {
  const res = await requestJson<{ trip: Trip }>('/api/trips', {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return res.trip
}

export async function updateTrip(id: string, data: Omit<Trip, 'id'>): Promise<Trip> {
  const res = await requestJson<{ trip: Trip }>(`/api/trips/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
  return res.trip
}

export async function deleteTrip(id: string): Promise<void> {
  await requestJson(`/api/trips/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

// Itinerary CRUD
export async function createItineraryItem(data: Omit<ItineraryItem, 'id'>): Promise<ItineraryItem> {
  const res = await requestJson<{ item: ItineraryItem }>('/api/itinerary', {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return res.item
}

export async function updateItineraryItem(
  id: string,
  data: Omit<ItineraryItem, 'id'>,
): Promise<ItineraryItem> {
  const res = await requestJson<{ item: ItineraryItem }>(
    `/api/itinerary/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(data),
    },
  )
  return res.item
}

export async function deleteItineraryItem(id: string): Promise<void> {
  await requestJson(`/api/itinerary/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

// Bookings CRUD & Voucher Upload
export async function uploadVoucherFile(
  file: File,
): Promise<{ file_path: string | null; file_name: string; preview_url: string } | null> {
  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetch('/api/vouchers/upload', {
      method: 'POST',
      body: formData,
    })
    if (!res.ok) return null
    return (await res.json()) as {
      file_path: string | null
      file_name: string
      preview_url: string
    }
  } catch {
    return null
  }
}

export async function createBooking(data: Omit<Booking, 'id'>): Promise<Booking> {
  const res = await requestJson<{ booking: Booking }>('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return res.booking
}

export async function updateBooking(id: string, data: Omit<Booking, 'id'>): Promise<Booking> {
  const res = await requestJson<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
  return res.booking
}

export async function deleteBooking(id: string): Promise<void> {
  await requestJson(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
