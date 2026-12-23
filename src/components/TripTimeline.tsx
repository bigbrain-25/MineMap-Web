import {
  ArrowDown,
  BedDouble,
  Bus,
  CalendarCheck,
  Car,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Footprints,
  List,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pencil,
  Plane,
  Plus,
  Search,
  Ship,
  Ticket,
  Train,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Booking, ItineraryItem, TransportMode, Trip } from '../types/minemap'
import { BookingDetailModal } from './BookingDetailModal'
import { TripMap } from './TripMap'

interface TripTimelineProps {
  trip: Trip | null
  items: ItineraryItem[]
  bookings: Booking[]
  onSaveItem: (item: Omit<ItineraryItem, 'id'>, existingId?: string) => Promise<void>
  onDeleteItem: (itemId: string) => Promise<void>
  onSaveBooking: (
    booking: Omit<Booking, 'id'>,
    file?: File | null,
    existingId?: string,
  ) => Promise<void>
}

const TRANSPORT_OPTIONS: { value: TransportMode; label: string }[] = [
  { value: 'walk', label: '步行' },
  { value: 'train', label: '鐵路 / 地鐵' },
  { value: 'flight', label: '航班' },
  { value: 'car', label: '自駕 / 計程車' },
  { value: 'bus', label: '巴士' },
  { value: 'ferry', label: '渡輪' },
  { value: 'other', label: '其他' },
]

function TransportIcon({ mode }: { mode: TransportMode }) {
  switch (mode) {
    case 'train':
      return <Train className="w-4 h-4" />
    case 'flight':
      return <Plane className="w-4 h-4" />
    case 'car':
      return <Car className="w-4 h-4" />
    case 'bus':
      return <Bus className="w-4 h-4" />
    case 'ferry':
      return <Ship className="w-4 h-4" />
    default:
      return <Footprints className="w-4 h-4" />
  }
}

const HOTEL_NAME_REGEX =
  /入住|check[\s-]?in|飯店|酒店|旅館|民宿|旅宿|青旅|度假村|渡假村|玻璃屋|木屋|hotel|hostel|airbnb|cabin|lodge|igloo|guesthouse|villa|resort|apartment|\binn\b/i

const OVERNIGHT_TRANSIT_REGEX =
  /過夜|夜車|臥鋪|臥舖|夜班機|紅眼|機上過夜|車上過夜|夜行|極地列車|聖誕老人特快|santa\s*claus\s*express|sleeper|overnight|night\s*train|red[\s-]?eye/i

const HOTEL_STATUS_META = {
  confirmed: { label: '已確認', color: '#B9DAA5' },
  pending: { label: '待確認', color: '#F6D27A' },
  not_booked: { label: '尚未預訂', color: '#F2A497' },
  cancelled: { label: '已取消', color: '#E5E0D8' },
} as const

type AccommodationKind = 'hotel' | 'flight' | 'train' | 'ferry'

function getDayDateLabel(startDateStr: string, dayNumber: number): string {
  const base = new Date(`${startDateStr}T00:00:00`)
  if (Number.isNaN(base.getTime())) return ''
  base.setDate(base.getDate() + (dayNumber - 1))
  return `${base.getMonth() + 1}/${base.getDate()}`
}

function getDayDateIso(startDateStr: string, dayNumber: number): string | null {
  const base = new Date(`${startDateStr}T00:00:00`)
  if (Number.isNaN(base.getTime())) return null
  base.setDate(base.getDate() + (dayNumber - 1))
  const y = base.getFullYear()
  const m = String(base.getMonth() + 1).padStart(2, '0')
  const d = String(base.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function isAccommodationItem(item: ItineraryItem, bookings: Booking[]): boolean {
  if (item.is_accommodation) return true
  if (item.booking_id) {
    const linked = bookings.find((b) => b.id === item.booking_id)
    if (linked?.category === 'hotel') return true
  }
  if (HOTEL_NAME_REGEX.test(item.place_name)) return true
  return (
    OVERNIGHT_TRANSIT_REGEX.test(item.place_name) ||
    OVERNIGHT_TRANSIT_REGEX.test(item.notes || '')
  )
}

function getAccommodationKind(
  item: ItineraryItem,
  linkedBooking?: Booking,
): AccommodationKind {
  const text = `${item.place_name} ${item.notes || ''} ${linkedBooking?.title || ''}`
  if (
    item.transport_mode === 'flight' ||
    linkedBooking?.category === 'flight' ||
    /航班|飛機|班機|紅眼|機上過夜|red[\s-]?eye|\bflight\b/i.test(text)
  ) {
    return 'flight'
  }
  if (
    item.transport_mode === 'train' ||
    /火車|臥鋪|臥舖|夜車|列車|極地列車|santa\s*claus\s*express|sleeper|night\s*train|\btrain\b/i.test(
      text,
    )
  ) {
    return 'train'
  }
  if (
    item.transport_mode === 'ferry' ||
    /渡輪|郵輪|船上過夜|夜航|ferry|cruise/i.test(text)
  ) {
    return 'ferry'
  }
  return 'hotel'
}

function getAccommodationDisplayMeta(kind: AccommodationKind) {
  switch (kind) {
    case 'flight':
      return { prefix: '機上過夜', navLabel: '導航至機場', badgeColor: '#A8D3E6' }
    case 'train':
      return { prefix: '臥鋪夜車', navLabel: '導航至車站', badgeColor: '#B9DAA5' }
    case 'ferry':
      return { prefix: '船上過夜', navLabel: '導航至碼頭', badgeColor: '#A8D3E6' }
    default:
      return { prefix: '入住', navLabel: '導航回飯店', badgeColor: '#F6D27A' }
  }
}

function AccommodationKindIcon({ kind }: { kind: AccommodationKind }) {
  switch (kind) {
    case 'flight':
      return <Plane className="w-3 h-3" />
    case 'train':
      return <Train className="w-3 h-3" />
    case 'ferry':
      return <Ship className="w-3 h-3" />
    default:
      return <BedDouble className="w-3 h-3" />
  }
}

function bookingCoversDay(booking: Booking, dayIso: string | null): boolean {
  if (!dayIso || !booking.booking_time) return false
  const matches = booking.booking_time.match(/\d{4}-\d{2}-\d{2}/g)
  if (!matches || matches.length === 0) return false
  if (matches.length >= 2) {
    const [startIso, endIso] = matches
    if (startIso === endIso) return dayIso === startIso
    return dayIso >= startIso && dayIso < endIso
  }
  return dayIso === matches[0]
}

function getTodayDayNumber(trip: Trip | null): number | null {
  if (!trip) return null
  const start = new Date(`${trip.start_date}T00:00:00`)
  const end = new Date(`${trip.end_date}T00:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (today < start || today > end) return null

  return Math.round((today.getTime() - start.getTime()) / 86400000) + 1
}

function getCurrentMinutesOfDay(): number {
  const now = new Date()
  return now.getHours() * 60 + now.getMinutes()
}

function parseTimeToMinutes(timeStr: string): number | null {
  const parts = timeStr.split(':')
  if (parts.length < 2) return null
  const h = Number(parts[0])
  const m = Number(parts[1])
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

function formatCountdown(diffMinutes: number): string {
  if (diffMinutes <= 1) return '即將開始'
  if (diffMinutes < 60) return `${diffMinutes} 分後`
  const hrs = Math.floor(diffMinutes / 60)
  const mins = diffMinutes % 60
  return mins === 0 ? `${hrs} 小時後` : `${hrs} 小時 ${mins} 分後`
}

function getSafeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null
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

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, '0'))
const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, idx) => String(idx * 5).padStart(2, '0'))

function normalize24hTime(raw: string, fallback = '09:00'): string {
  const cleaned = raw.trim().replace(/[：.]/g, ':')
  if (!cleaned) return fallback

  let h: number
  let m: number

  if (cleaned.includes(':')) {
    const [hStr, mStr] = cleaned.split(':')
    h = Number(hStr)
    m = mStr === '' ? 0 : Number(mStr)
  } else if (/^\d{3,4}$/.test(cleaned)) {
    const padded = cleaned.padStart(4, '0')
    h = Number(padded.slice(0, 2))
    m = Number(padded.slice(2, 4))
  } else if (/^\d{1,2}$/.test(cleaned)) {
    h = Number(cleaned)
    m = 0
  } else {
    return fallback
  }

  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return fallback
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function split24hTime(timeStr: string): { hour: string; minute: string } {
  const normalized = normalize24hTime(timeStr, '09:00')
  const [hour, minute] = normalized.split(':')
  return { hour, minute }
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function formatDuration(minutes: number): string {
  const rounded = Math.max(5, Math.round(minutes / 5) * 5)
  const hrs = Math.floor(rounded / 60)
  const mins = rounded % 60
  if (hrs === 0) return `約 ${mins} 分鐘`
  if (mins === 0) return `約 ${hrs} 小時`
  return `約 ${hrs} 小時 ${mins} 分`
}

function estimateTransit(from: ItineraryItem, to: ItineraryItem) {
  const mode = to.transport_mode
  const modeLabel = TRANSPORT_OPTIONS.find((t) => t.value === mode)?.label ?? '移動'

  if (
    typeof from.latitude === 'number' &&
    typeof from.longitude === 'number' &&
    typeof to.latitude === 'number' &&
    typeof to.longitude === 'number'
  ) {
    // 實際道路距離約為直線距離 1.25 倍（航空除外）
    const straightKm = haversineKm(from.latitude, from.longitude, to.latitude, to.longitude)
    const distanceKm = mode === 'flight' ? straightKm : straightKm * 1.25

    let speedKmh = 45
    let bufferMin = 0
    if (mode === 'walk') {
      speedKmh = 4.5
    } else if (mode === 'car' || mode === 'bus') {
      speedKmh = distanceKm > 35 ? 65 : 35
    } else if (mode === 'train') {
      speedKmh = distanceKm > 80 ? 110 : 50
    } else if (mode === 'ferry') {
      speedKmh = 28
    } else if (mode === 'flight') {
      speedKmh = 750
      bufferMin = 45
    }

    const minutes = (distanceKm / speedKmh) * 60 + bufferMin
    const distText =
      distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`

    return {
      mode,
      modeLabel,
      summary: `${modeLabel} ${formatDuration(minutes)}（${distText}）`,
      mapsUrl: `https://www.google.com/maps/dir/?api=1&origin=${from.latitude},${from.longitude}&destination=${to.latitude},${to.longitude}`,
    }
  }

  // 若無座標則依開始時間差顯示間隔
  const [h1, m1] = from.start_time.split(':').map(Number)
  const [h2, m2] = to.start_time.split(':').map(Number)
  const diffMin = h2 * 60 + m2 - (h1 * 60 + m1)
  return {
    mode,
    modeLabel,
    summary: diffMin > 0 ? `${modeLabel}（間隔 ${formatDuration(diffMin)}）` : `${modeLabel}前往下一站`,
    mapsUrl: null,
  }
}

export function TripTimeline({
  trip,
  items,
  bookings,
  onSaveItem,
  onDeleteItem,
  onSaveBooking,
}: TripTimelineProps) {
  const todayDay = useMemo(() => getTodayDayNumber(trip), [trip])

  const [activeDay, setActiveDay] = useState<number>(() => getTodayDayNumber(trip) ?? 1)
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list')
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null)
  const [viewingBookingId, setViewingBookingId] = useState<string | null>(null)
  const [nowMinutes, setNowMinutes] = useState<number>(() => getCurrentMinutesOfDay())
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'duplicate'>('create')
  const [editingItem, setEditingItem] = useState<ItineraryItem | null>(null)
  const [formDay, setFormDay] = useState<number>(1)
  const dayButtonRefs = useRef<Record<number, HTMLButtonElement | null>>({})

  const [startTime, setStartTime] = useState('09:00')
  const [placeName, setPlaceName] = useState('')
  const [transportMode, setTransportMode] = useState<TransportMode>('walk')
  const [notes, setNotes] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [bookingId, setBookingId] = useState('')
  const [isAccommodation, setIsAccommodation] = useState(false)
  const [geocoding, setGeocoding] = useState(false)
  const [saving, setSaving] = useState(false)

  // 切換旅程時，自動對齊該旅程的「今天」或 Day 1
  const tripId = trip?.id ?? null
  useEffect(() => {
    setActiveDay(todayDay ?? 1)
    setFocusedItemId(null)
  }, [tripId, todayDay])

  useEffect(() => {
    if (!modalOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [modalOpen])

  const totalDays = useMemo(() => {
    if (!trip) return 1
    const start = new Date(`${trip.start_date}T00:00:00`)
    const end = new Date(`${trip.end_date}T00:00:00`)
    return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
  }, [trip])

  const safeDay = activeDay > totalDays ? 1 : activeDay
  const isViewingToday = todayDay !== null && safeDay === todayDay

  // 自動將橫向 Day 切換列捲動到目前選中的天數
  useEffect(() => {
    const btn = dayButtonRefs.current[safeDay]
    if (btn) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }
  }, [safeDay, tripId])

  // 檢視「今天」行程時，每分鐘更新一次系統時間以刷新時間提示
  useEffect(() => {
    if (!isViewingToday) return
    setNowMinutes(getCurrentMinutesOfDay())
    const timer = window.setInterval(() => {
      setNowMinutes(getCurrentMinutesOfDay())
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [isViewingToday])

  const dayItems = useMemo(() => {
    return items
      .filter((i) => i.day_number === safeDay)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
  }, [items, safeDay])

  const { regularDayItems, accommodationItems } = useMemo(() => {
    const regular: ItineraryItem[] = []
    const lodging: ItineraryItem[] = []
    for (const item of dayItems) {
      if (isAccommodationItem(item, bookings)) {
        lodging.push(item)
      } else {
        regular.push(item)
      }
    }
    return { regularDayItems: regular, accommodationItems: lodging }
  }, [dayItems, bookings])

  const currentDayIso = useMemo(
    () => (trip ? getDayDateIso(trip.start_date, safeDay) : null),
    [trip, safeDay],
  )

  const fallbackHotelBookings = useMemo(() => {
    const linkedIds = new Set(
      accommodationItems.map((item) => item.booking_id).filter((id): id is string => Boolean(id)),
    )
    return bookings.filter(
      (b) => b.category === 'hotel' && !linkedIds.has(b.id) && bookingCoversDay(b, currentDayIso),
    )
  }, [bookings, accommodationItems, currentDayIso])

  // 計算今天目前進行中與下一站索引（針對一般日間行程）
  const todayTimeStatus = useMemo(() => {
    if (!isViewingToday || regularDayItems.length === 0) {
      return { currentIdx: -1, nextIdx: -1, nextDiffMin: 0 }
    }
    let currentIdx = -1
    let nextIdx = -1
    let nextDiffMin = 0

    regularDayItems.forEach((item, idx) => {
      const mins = parseTimeToMinutes(item.start_time)
      if (mins === null) return
      if (mins <= nowMinutes) {
        currentIdx = idx
      } else if (nextIdx === -1) {
        nextIdx = idx
        nextDiffMin = mins - nowMinutes
      }
    })

    return { currentIdx, nextIdx, nextDiffMin }
  }, [isViewingToday, regularDayItems, nowMinutes])

  const geoCount = useMemo(
    () =>
      dayItems.filter(
        (item) => typeof item.latitude === 'number' && typeof item.longitude === 'number',
      ).length,
    [dayItems],
  )

  const viewingBooking = useMemo(
    () => (viewingBookingId ? bookings.find((b) => b.id === viewingBookingId) ?? null : null),
    [bookings, viewingBookingId],
  )

  if (!trip) {
    return (
      <div className="ehon-card p-8 text-center">
        <p className="font-bold text-lg">請先在「旅程總覽」選擇或建立一趟旅程</p>
      </div>
    )
  }

  const openCreateModal = (presetTime = '09:30', presetAccommodation = false) => {
    setModalMode('create')
    setEditingItem(null)
    setFormDay(safeDay)
    setStartTime(presetTime)
    setPlaceName('')
    setTransportMode('walk')
    setNotes('')
    setLatitude('')
    setLongitude('')
    setBookingId('')
    setIsAccommodation(presetAccommodation)
    setModalOpen(true)
  }

  const openEditModal = (item: ItineraryItem) => {
    setModalMode('edit')
    setEditingItem(item)
    setFormDay(item.day_number)
    setStartTime(normalize24hTime(item.start_time))
    setPlaceName(item.place_name)
    setTransportMode(item.transport_mode)
    setNotes(item.notes || '')
    setLatitude(item.latitude != null ? String(item.latitude) : '')
    setLongitude(item.longitude != null ? String(item.longitude) : '')
    setBookingId(item.booking_id || '')
    setIsAccommodation(isAccommodationItem(item, bookings))
    setModalOpen(true)
  }

  const openDuplicateModal = (item: ItineraryItem) => {
    setModalMode('duplicate')
    setEditingItem(null)
    setFormDay(item.day_number)
    setStartTime(normalize24hTime(item.start_time))
    setPlaceName(item.place_name)
    setTransportMode(item.transport_mode)
    setNotes(item.notes || '')
    setLatitude(item.latitude != null ? String(item.latitude) : '')
    setLongitude(item.longitude != null ? String(item.longitude) : '')
    setBookingId(item.booking_id || '')
    setIsAccommodation(isAccommodationItem(item, bookings))
    setModalOpen(true)
  }

  const handleConfirmDelete = (item: ItineraryItem) => {
    if (window.confirm(`確定要刪除行程「${item.place_name}」嗎？`)) {
      void onDeleteItem(item.id)
    }
  }

  const handleGeocode = async () => {
    if (!placeName.trim()) return
    setGeocoding(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          placeName.trim(),
        )}`,
      )
      const data = (await res.json()) as Array<{ lat: string; lon: string }>
      if (data.length > 0) {
        setLatitude(Number(data[0].lat).toFixed(5))
        setLongitude(Number(data[0].lon).toFixed(5))
      }
    } finally {
      setGeocoding(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!placeName.trim()) return
    const normalizedTime = normalize24hTime(startTime)
    const targetDay = Math.min(totalDays, Math.max(1, formDay))
    setSaving(true)
    try {
      await onSaveItem(
        {
          trip_id: trip.id,
          day_number: targetDay,
          start_time: normalizedTime,
          place_name: placeName.trim(),
          transport_mode: transportMode,
          notes: notes.trim(),
          latitude: latitude ? Number(latitude) : null,
          longitude: longitude ? Number(longitude) : null,
          booking_id: bookingId || null,
          is_accommodation: isAccommodation,
        },
        modalMode === 'edit' ? editingItem?.id : undefined,
      )
      if (targetDay !== safeDay) {
        setActiveDay(targetDay)
        setFocusedItemId(null)
      }
      setModalOpen(false)
    } finally {
      setSaving(false)
    }
  }

  const { hour: selectedHour, minute: selectedMinute } = split24hTime(startTime)
  const minuteSelectOptions = MINUTE_OPTIONS.includes(selectedMinute)
    ? MINUTE_OPTIONS
    : [...MINUTE_OPTIONS, selectedMinute].sort()

  return (
    <section className="space-y-4 sm:space-y-5">
      {/* 旅程標題列與 Day 分頁切換器 */}
      <div className="ehon-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[#F6D27A] text-[var(--ehon-pill-ink)]">
                {trip.country_flag} {trip.destination}
              </span>
              {isViewingToday && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[#B9DAA5] text-[var(--ehon-pill-ink)] inline-flex items-center gap-1">
                  <CalendarCheck className="w-3.5 h-3.5" />
                  今天行程（Day {todayDay}）
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold mt-1.5">{trip.title} — 每日時間軸</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {todayDay !== null && safeDay !== todayDay && (
              <button
                type="button"
                onClick={() => {
                  setActiveDay(todayDay)
                  setFocusedItemId(null)
                }}
                className="ehon-btn px-3.5 py-2.5 bg-[#F6D27A] text-[var(--ehon-pill-ink)] text-sm font-bold flex items-center justify-center gap-1.5"
              >
                <CalendarCheck className="w-4 h-4" />
                回到今天 (Day {todayDay})
              </button>
            )}
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="ehon-btn px-4 py-2.5 bg-[#B9DAA5] text-[var(--ehon-pill-ink)] font-bold flex items-center justify-center gap-2 shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              新增 Day {safeDay} 行程
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
          {Array.from({ length: totalDays }, (_, idx) => idx + 1).map((day) => {
            const active = day === safeDay
            const isToday = day === todayDay
            const dateLabel = getDayDateLabel(trip.start_date, day)
            return (
              <button
                key={day}
                ref={(el) => {
                  dayButtonRefs.current[day] = el
                }}
                type="button"
                onClick={() => {
                  setActiveDay(day)
                  setFocusedItemId(null)
                }}
                className={`px-3.5 py-1.5 rounded-2xl border-[3px] border-[var(--ehon-border)] text-sm font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#F2A497] text-[var(--ehon-pill-ink)] shadow-[2px_2px_0px_var(--ehon-shadow)]'
                    : isToday
                      ? 'bg-[#B9DAA5]/85 text-[var(--ehon-pill-ink)] hover:bg-[#B9DAA5]'
                      : 'bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#F6D27A]/35'
                }`}
              >
                <span>Day {day}</span>
                {dateLabel && <span className="text-xs opacity-80 font-medium">{dateLabel}</span>}
                {isToday && (
                  <span className="text-[11px] px-1.5 py-0.2 rounded-full border-[1.5px] border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-[var(--ehon-ink)]">
                    今天
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* iPhone / 平板窄螢幕：行程列表 vs 路線地圖快速切換 */}
        <div className="lg:hidden grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={`ehon-btn py-2 px-3 text-sm font-bold flex items-center justify-center gap-1.5 ${
              mobileView === 'list'
                ? 'bg-[#F6D27A] text-[var(--ehon-pill-ink)]'
                : 'bg-[var(--ehon-bg)] text-[var(--ehon-ink)]'
            }`}
          >
            <List className="w-4 h-4" />
            行程列表 ({dayItems.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileView('map')}
            className={`ehon-btn py-2 px-3 text-sm font-bold flex items-center justify-center gap-1.5 ${
              mobileView === 'map'
                ? 'bg-[#A8D3E6] text-[var(--ehon-pill-ink)]'
                : 'bg-[var(--ehon-bg)] text-[var(--ehon-ink)]'
            }`}
          >
            <MapIcon className="w-4 h-4" />
            路線地圖 ({geoCount})
          </button>
        </div>
      </div>

      {/* 時間軸與地圖雙欄（iPhone 依切換顯示，Mac 左右並排對照） */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div
          className={`lg:col-span-7 space-y-2.5 ${
            mobileView === 'map' ? 'hidden lg:block' : 'block'
          }`}
        >
          {regularDayItems.length === 0 ? (
            <div className="ehon-card p-8 text-center space-y-2">
              <p className="font-bold">
                {accommodationItems.length > 0
                  ? `Day ${safeDay} 尚未安排日間景點（今晚住宿顯示於下方）`
                  : `Day ${safeDay} 尚未安排行程`}
              </p>
              <p className="text-sm text-[var(--ehon-ink-muted)]">
                點擊上方「新增 Day {safeDay} 行程」開始排程！
              </p>
            </div>
          ) : (
            regularDayItems.map((item, idx) => {
              const linkedBooking = bookings.find((b) => b.id === item.booking_id)
              const isFocused = item.id === focusedItemId
              const nextItem = regularDayItems[idx + 1]
              const transit = nextItem ? estimateTransit(item, nextItem) : null
              const hasCoords = item.latitude != null && item.longitude != null

              const isCurrentNow = isViewingToday && idx === todayTimeStatus.currentIdx
              const isNextUp = isViewingToday && idx === todayTimeStatus.nextIdx
              const isPast =
                isViewingToday &&
                todayTimeStatus.currentIdx !== -1 &&
                idx < todayTimeStatus.currentIdx

              return (
                <div key={item.id} className="space-y-2.5">
                  <div
                    onClick={() => setFocusedItemId(item.id)}
                    className={`ehon-card-sm p-3.5 sm:p-4 cursor-pointer transition-transform ${
                      isFocused
                        ? 'bg-[#F6D27A]/25 -translate-y-0.5'
                        : isCurrentNow
                          ? 'bg-[#B9DAA5]/20 ring-2 ring-[var(--ehon-border)]'
                          : isNextUp
                            ? 'bg-[#F6D27A]/15'
                            : ''
                    } ${isPast ? 'opacity-75' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-full border-[3px] border-[var(--ehon-border)] text-[var(--ehon-pill-ink)] font-bold text-sm flex items-center justify-center shrink-0 mt-0.5 ${
                            isCurrentNow
                              ? 'bg-[#B9DAA5]'
                              : isNextUp
                                ? 'bg-[#F2A497]'
                                : 'bg-[#F6D27A]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[#A8D3E6] text-[var(--ehon-pill-ink)]">
                              <Clock className="w-3 h-3" />
                              {item.start_time}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)]">
                              <TransportIcon mode={item.transport_mode} />
                              {TRANSPORT_OPTIONS.find((t) => t.value === item.transport_mode)?.label}
                            </span>
                            {isCurrentNow && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[#B9DAA5] text-[var(--ehon-pill-ink)]">
                                進行中
                              </span>
                            )}
                            {isNextUp && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[#F2A497] text-[var(--ehon-pill-ink)]">
                                下一站 · {formatCountdown(todayTimeStatus.nextDiffMin)}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold leading-snug">{item.place_name}</h3>
                          {item.notes && <p className="text-sm text-[var(--ehon-ink-muted)]">{item.notes}</p>}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {hasCoords && (
                              <>
                                <span className="hidden lg:inline-flex items-center gap-1 text-xs text-[var(--ehon-ink-muted)] font-medium">
                                  <MapPin className="w-3.5 h-3.5" />
                                  {item.latitude!.toFixed(3)}, {item.longitude!.toFixed(3)}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setFocusedItemId(item.id)
                                    setMobileView('map')
                                  }}
                                  className="lg:hidden inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#A8D3E6] text-[var(--ehon-pill-ink)] cursor-pointer"
                                >
                                  <MapPin className="w-3.5 h-3.5" />
                                  地圖定位
                                </button>
                              </>
                            )}
                            {linkedBooking && (() => {
                              const safeBookingUrl = getSafeHttpUrl(linkedBooking.booking_url)
                              if (safeBookingUrl) {
                                return (
                                  <span className="inline-flex items-center gap-1">
                                    <a
                                      href={safeBookingUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#B9DAA5] hover:bg-[#F6D27A] text-[var(--ehon-pill-ink)]"
                                    >
                                      <Ticket className="w-3.5 h-3.5 shrink-0" />
                                      <span>憑證：{linkedBooking.title}</span>
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        setViewingBookingId(linkedBooking.id)
                                      }}
                                      className="p-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                                      aria-label="查看或修改憑證詳情"
                                      title="查看或修改憑證詳情"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                  </span>
                                )
                              }
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setViewingBookingId(linkedBooking.id)
                                  }}
                                  className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#B9DAA5] hover:bg-[#F6D27A] text-[var(--ehon-pill-ink)] cursor-pointer"
                                >
                                  <Ticket className="w-3.5 h-3.5" />
                                  憑證：{linkedBooking.title}
                                </button>
                              )
                            })()}
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openDuplicateModal(item)}
                          className="p-2.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#A8D3E6] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                          aria-label="複製行程"
                          title="複製行程到同日或其他 Day"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-2.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                          aria-label="編輯行程"
                          title="編輯行程"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(item)}
                          className="p-2.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#F2A497] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                          aria-label="刪除行程"
                          title="刪除行程"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 行程與行程之間的交通時間預計連接列 */}
                  {transit && (
                    <div className="pl-4 sm:pl-6 pr-1 sm:pr-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full border-2 border-dashed border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-[var(--ehon-ink)]">
                        <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                        <TransportIcon mode={transit.mode} />
                        <span>{transit.summary}</span>
                      </div>
                      {transit.mapsUrl && (
                        <a
                          href={transit.mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[#A8D3E6] hover:bg-[#F6D27A] text-[var(--ehon-pill-ink)]"
                        >
                          <Navigation className="w-3 h-3" />
                          路線導航
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}

          {/* 當日住宿獨立醒目區塊（置於當天行程下方） */}
          <div className="ehon-card overflow-hidden mt-4">
            <div className="px-4 py-2.5 border-b-[3px] border-[var(--ehon-border)] bg-[#F2A497] text-[var(--ehon-pill-ink)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BedDouble className="w-4 h-4 shrink-0 stroke-[2.5]" />
                <span className="text-sm font-bold truncate">
                  Day {safeDay} 今晚住宿
                  {getDayDateLabel(trip.start_date, safeDay)
                    ? `（${getDayDateLabel(trip.start_date, safeDay)}）`
                    : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openCreateModal('18:00', true)}
                className="text-xs font-bold px-2.5 py-1 rounded-full border-2 border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-[var(--ehon-ink)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] cursor-pointer shrink-0 flex items-center gap-1"
              >
                <Plus className="w-3 h-3 stroke-[3]" />
                新增住宿
              </button>
            </div>

            <div className="p-3.5 sm:p-4 space-y-3">
              {accommodationItems.length === 0 && fallbackHotelBookings.length === 0 ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm">
                  <p className="text-[var(--ehon-ink-muted)] font-medium">
                    Day {safeDay} 尚未設定今晚住宿（支援飯店、過夜飛機與臥鋪火車）
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreateModal('18:00', true)}
                    className="ehon-btn px-3 py-1.5 bg-[#F6D27A] text-[var(--ehon-pill-ink)] text-xs font-bold shrink-0 self-start sm:self-center"
                  >
                    ＋ 新增今晚住宿
                  </button>
                </div>
              ) : (
                <>
                  {accommodationItems.map((item) => {
                    const linkedBooking = bookings.find((b) => b.id === item.booking_id)
                    const kind = getAccommodationKind(item, linkedBooking)
                    const kindMeta = getAccommodationDisplayMeta(kind)
                    const safeBookingUrl = linkedBooking
                      ? getSafeHttpUrl(linkedBooking.booking_url)
                      : null
                    const hasCoords = item.latitude != null && item.longitude != null
                    const mapsQuery = hasCoords
                      ? `${item.latitude},${item.longitude}`
                      : encodeURIComponent(linkedBooking?.location || item.place_name)
                    const statusMeta =
                      linkedBooking?.status && HOTEL_STATUS_META[linkedBooking.status]
                        ? HOTEL_STATUS_META[linkedBooking.status]
                        : null
                    const isFocused = item.id === focusedItemId

                    return (
                      <div
                        key={item.id}
                        onClick={() => setFocusedItemId(item.id)}
                        className={`ehon-card-sm p-3.5 sm:p-4 cursor-pointer transition-transform ${
                          isFocused ? 'bg-[#F2A497]/20 -translate-y-0.5' : 'bg-[var(--ehon-bg)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] text-[var(--ehon-pill-ink)]"
                                style={{ backgroundColor: kindMeta.badgeColor }}
                              >
                                <AccommodationKindIcon kind={kind} />
                                {kindMeta.prefix} {item.start_time}
                              </span>
                              {statusMeta && (
                                <span
                                  className="inline-flex items-center text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] text-[var(--ehon-pill-ink)]"
                                  style={{ backgroundColor: statusMeta.color }}
                                >
                                  {statusMeta.label}
                                </span>
                              )}
                              {linkedBooking?.reference_code && (
                                <code className="px-2 py-0.5 rounded-lg border border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-xs font-bold">
                                  {linkedBooking.reference_code}
                                </code>
                              )}
                            </div>

                            <h3 className="text-base sm:text-lg font-bold leading-snug">
                              {item.place_name}
                            </h3>

                            {linkedBooking?.location && (
                              <p className="text-xs sm:text-sm text-[var(--ehon-ink-muted)] flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 shrink-0" />
                                <span>{linkedBooking.location}</span>
                              </p>
                            )}

                            {item.notes && (
                              <p className="text-sm text-[var(--ehon-ink-muted)]">{item.notes}</p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#A8D3E6] hover:bg-[#F6D27A] text-[var(--ehon-pill-ink)]"
                              >
                                <Navigation className="w-3 h-3" />
                                {kindMeta.navLabel}
                              </a>

                              {hasCoords && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setFocusedItemId(item.id)
                                    setMobileView('map')
                                  }}
                                  className="lg:hidden inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-[var(--ehon-ink)] cursor-pointer"
                                >
                                  <MapPin className="w-3.5 h-3.5" />
                                  地圖定位
                                </button>
                              )}

                              {linkedBooking && safeBookingUrl && (
                                <a
                                  href={safeBookingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#B9DAA5] hover:bg-[#F6D27A] text-[var(--ehon-pill-ink)]"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                  開啟訂房連結
                                </a>
                              )}

                              {linkedBooking && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setViewingBookingId(linkedBooking.id)
                                  }}
                                  className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#F6D27A] hover:bg-[#B9DAA5] text-[var(--ehon-pill-ink)] cursor-pointer"
                                >
                                  <Ticket className="w-3.5 h-3.5" />
                                  查看 / 修改憑證
                                </button>
                              )}
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => openDuplicateModal(item)}
                              className="p-2 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-[var(--ehon-ink)] hover:bg-[#A8D3E6] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                              aria-label="複製住宿行程"
                              title="複製住宿到其他 Day"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-2 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-[var(--ehon-ink)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                              aria-label="編輯住宿行程"
                              title="編輯住宿行程"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(item)}
                              className="p-2 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-[var(--ehon-ink)] hover:bg-[#F2A497] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                              aria-label="刪除住宿行程"
                              title="刪除住宿行程"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}

                  {fallbackHotelBookings.map((hotel) => {
                    const safeBookingUrl = getSafeHttpUrl(hotel.booking_url)
                    const statusMeta =
                      hotel.status && HOTEL_STATUS_META[hotel.status]
                        ? HOTEL_STATUS_META[hotel.status]
                        : HOTEL_STATUS_META.confirmed
                    const mapsQuery = encodeURIComponent(hotel.location || hotel.title)

                    return (
                      <div
                        key={hotel.id}
                        className="ehon-card-sm p-3.5 sm:p-4 bg-[var(--ehon-bg)] space-y-1.5"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[#A8D3E6] text-[var(--ehon-pill-ink)]">
                            <BedDouble className="w-3 h-3" />
                            連住憑證
                          </span>
                          <span
                            className="inline-flex items-center text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] text-[var(--ehon-pill-ink)]"
                            style={{ backgroundColor: statusMeta.color }}
                          >
                            {statusMeta.label}
                          </span>
                          {hotel.reference_code && (
                            <code className="px-2 py-0.5 rounded-lg border border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-xs font-bold">
                              {hotel.reference_code}
                            </code>
                          )}
                        </div>

                        <h3 className="text-base sm:text-lg font-bold leading-snug">
                          {hotel.title}
                        </h3>

                        {hotel.booking_time && (
                          <p className="text-xs sm:text-sm text-[var(--ehon-ink-muted)] flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>{hotel.booking_time}</span>
                          </p>
                        )}

                        {hotel.location && (
                          <p className="text-xs sm:text-sm text-[var(--ehon-ink-muted)] flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>{hotel.location}</span>
                          </p>
                        )}

                        {hotel.notes && (
                          <p className="text-sm text-[var(--ehon-ink-muted)]">{hotel.notes}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#A8D3E6] hover:bg-[#F6D27A] text-[var(--ehon-pill-ink)]"
                          >
                            <Navigation className="w-3 h-3" />
                            導航回飯店
                          </a>
                          {safeBookingUrl && (
                            <a
                              href={safeBookingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#B9DAA5] hover:bg-[#F6D27A] text-[var(--ehon-pill-ink)]"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              開啟訂房連結
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewingBookingId(hotel.id)}
                            className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#F6D27A] hover:bg-[#B9DAA5] text-[var(--ehon-pill-ink)] cursor-pointer"
                          >
                            <Ticket className="w-3.5 h-3.5" />
                            查看 / 修改憑證
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </>
              )}
            </div>
          </div>
        </div>

        <div
          className={`lg:col-span-5 lg:sticky lg:top-4 ${
            mobileView === 'list' ? 'hidden lg:block' : 'block'
          }`}
        >
          <TripMap
            items={dayItems}
            focusedItemId={focusedItemId}
            onSelectItem={(id) => setFocusedItemId(id)}
          />
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--ehon-backdrop)] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="ehon-sheet w-full max-w-lg px-5 pt-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-[var(--ehon-border)]/50 mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">
                {modalMode === 'edit'
                  ? '編輯行程節點'
                  : modalMode === 'duplicate'
                    ? '複製行程節點'
                    : `新增 Day ${formDay} 行程`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl border-2 border-[var(--ehon-border)] hover:bg-[#F2A497] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                aria-label="關閉視窗"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">所屬天數 (Day)</label>
                  <select
                    value={formDay}
                    onChange={(e) => setFormDay(Number(e.target.value))}
                    className="ehon-input w-full"
                  >
                    {Array.from({ length: totalDays }, (_, idx) => idx + 1).map((day) => {
                      const dateLabel = getDayDateLabel(trip.start_date, day)
                      return (
                        <option key={day} value={day}>
                          Day {day}
                          {dateLabel ? ` · ${dateLabel}` : ''}
                        </option>
                      )
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">交通方式</label>
                  <select
                    value={transportMode}
                    onChange={(e) => setTransportMode(e.target.value as TransportMode)}
                    className="ehon-input w-full"
                  >
                    {TRANSPORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">時間（24 小時制，可直打或點選）</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    onBlur={() => setStartTime((prev) => normalize24hTime(prev))}
                    placeholder="例如 09:30 或 1930"
                    className="ehon-input w-full font-bold tracking-wide"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="選擇小時 (24小時制)"
                      value={selectedHour}
                      onChange={(e) => setStartTime(`${e.target.value}:${selectedMinute}`)}
                      className="ehon-input w-full"
                    >
                      {HOUR_OPTIONS.map((hr) => (
                        <option key={hr} value={hr}>
                          {hr} 時
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="選擇分鐘"
                      value={selectedMinute}
                      onChange={(e) => setStartTime(`${selectedHour}:${e.target.value}`)}
                      className="ehon-input w-full"
                    >
                      {minuteSelectOptions.map((min) => (
                        <option key={min} value={min}>
                          {min} 分
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">地點名稱</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={placeName}
                    onChange={(e) => setPlaceName(e.target.value)}
                    placeholder="例如：清水寺、嵐山小火車"
                    className="ehon-input w-full"
                  />
                  <button
                    type="button"
                    onClick={handleGeocode}
                    disabled={geocoding || !placeName.trim()}
                    className="ehon-btn px-3 bg-[#A8D3E6] text-[var(--ehon-pill-ink)] text-xs font-bold flex items-center gap-1 shrink-0"
                    title="使用 Nominatim 免費查詢經緯度"
                  >
                    <Search className="w-3.5 h-3.5" />
                    {geocoding ? '查詢中' : '找座標'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">緯度 (選填)</label>
                  <input
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="35.0116"
                    className="ehon-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">經度 (選填)</label>
                  <input
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="135.7681"
                    className="ehon-input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">關聯預訂憑證 (選填)</label>
                <select
                  value={bookingId}
                  onChange={(e) => setBookingId(e.target.value)}
                  className="ehon-input w-full"
                >
                  <option value="">不關聯憑證</option>
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.reference_code || '無編號'})
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-2xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isAccommodation}
                  onChange={(e) => setIsAccommodation(e.target.checked)}
                  className="w-4 h-4 accent-[#F2A497] cursor-pointer"
                />
                <span className="text-sm font-bold flex items-center gap-1.5">
                  <BedDouble className="w-4 h-4 shrink-0" />
                  設為今晚住宿（飯店、過夜飛機、臥鋪火車或夜航渡輪）
                </span>
              </label>

              <div>
                <label className="block text-sm font-bold mb-1">備註</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="停留時間、美食或注意事項..."
                  className="ehon-input w-full"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="ehon-btn px-4 py-2.5 bg-[var(--ehon-bg)] text-[var(--ehon-ink)] font-bold"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="ehon-btn px-5 py-2.5 bg-[#F6D27A] text-[var(--ehon-pill-ink)] font-bold"
                >
                  {saving ? '儲存中...' : modalMode === 'duplicate' ? '建立複製行程' : '儲存行程'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BookingDetailModal
        booking={viewingBooking}
        onClose={() => setViewingBookingId(null)}
        onSaveBooking={onSaveBooking}
      />
    </section>
  )
}
