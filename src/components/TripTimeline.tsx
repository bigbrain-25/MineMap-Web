import {
  ArrowDown,
  Bus,
  Car,
  Clock,
  Footprints,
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
import { useMemo, useState } from 'react'
import type { Booking, ItineraryItem, TransportMode, Trip } from '../types/minemap'
import { TripMap } from './TripMap'

interface TripTimelineProps {
  trip: Trip | null
  items: ItineraryItem[]
  bookings: Booking[]
  onSaveItem: (item: Omit<ItineraryItem, 'id'>, existingId?: string) => Promise<void>
  onDeleteItem: (itemId: string) => Promise<void>
  onOpenBooking: (booking: Booking) => void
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
  onOpenBooking,
}: TripTimelineProps) {
  const [activeDay, setActiveDay] = useState(1)
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ItineraryItem | null>(null)

  const [startTime, setStartTime] = useState('09:00')
  const [placeName, setPlaceName] = useState('')
  const [transportMode, setTransportMode] = useState<TransportMode>('walk')
  const [notes, setNotes] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [bookingId, setBookingId] = useState('')
  const [geocoding, setGeocoding] = useState(false)
  const [saving, setSaving] = useState(false)

  const totalDays = useMemo(() => {
    if (!trip) return 1
    const start = new Date(`${trip.start_date}T00:00:00`)
    const end = new Date(`${trip.end_date}T00:00:00`)
    return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
  }, [trip])

  const safeDay = activeDay > totalDays ? 1 : activeDay

  const dayItems = useMemo(() => {
    return items
      .filter((i) => i.day_number === safeDay)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
  }, [items, safeDay])

  if (!trip) {
    return (
      <div className="ehon-card p-8 text-center">
        <p className="font-bold text-lg">請先在「旅程總覽」選擇或建立一趟旅程</p>
      </div>
    )
  }

  const openCreateModal = () => {
    setEditingItem(null)
    setStartTime('09:30')
    setPlaceName('')
    setTransportMode('walk')
    setNotes('')
    setLatitude('')
    setLongitude('')
    setBookingId('')
    setModalOpen(true)
  }

  const openEditModal = (item: ItineraryItem) => {
    setEditingItem(item)
    setStartTime(item.start_time)
    setPlaceName(item.place_name)
    setTransportMode(item.transport_mode)
    setNotes(item.notes || '')
    setLatitude(item.latitude != null ? String(item.latitude) : '')
    setLongitude(item.longitude != null ? String(item.longitude) : '')
    setBookingId(item.booking_id || '')
    setModalOpen(true)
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
    setSaving(true)
    try {
      await onSaveItem(
        {
          trip_id: trip.id,
          day_number: safeDay,
          start_time: startTime,
          place_name: placeName.trim(),
          transport_mode: transportMode,
          notes: notes.trim(),
          latitude: latitude ? Number(latitude) : null,
          longitude: longitude ? Number(longitude) : null,
          booking_id: bookingId || null,
        },
        editingItem?.id,
      )
      setModalOpen(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-5">
      {/* 旅程標題列與 Day 分頁切換器 */}
      <div className="ehon-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[#3E3A39] bg-[#F6D27A]">
              {trip.country_flag} {trip.destination}
            </span>
            <h2 className="text-xl font-bold mt-1.5">{trip.title} — 每日時間軸</h2>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="ehon-btn px-4 py-2 bg-[#B9DAA5] font-bold flex items-center justify-center gap-2 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            新增 Day {safeDay} 行程
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {Array.from({ length: totalDays }, (_, idx) => idx + 1).map((day) => {
            const active = day === safeDay
            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  setActiveDay(day)
                  setFocusedItemId(null)
                }}
                className={`px-4 py-1.5 rounded-2xl border-[3px] border-[#3E3A39] text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'bg-[#F2A497] shadow-[2px_2px_0px_#3E3A39]' : 'bg-[#FFFCF6] hover:bg-[#F6D27A]/40'
                }`}
              >
                Day {day}
              </button>
            )
          })}
        </div>
      </div>

      {/* 時間軸與地圖雙欄（手機上下排列，桌面左右對照） */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-2.5">
          {dayItems.length === 0 ? (
            <div className="ehon-card p-8 text-center space-y-2">
              <p className="font-bold">Day {safeDay} 尚未安排行程</p>
              <p className="text-sm text-[#3E3A39]/75">點擊上方「新增 Day {safeDay} 行程」開始排程！</p>
            </div>
          ) : (
            dayItems.map((item, idx) => {
              const linkedBooking = bookings.find((b) => b.id === item.booking_id)
              const isFocused = item.id === focusedItemId
              const nextItem = dayItems[idx + 1]
              const transit = nextItem ? estimateTransit(item, nextItem) : null

              return (
                <div key={item.id} className="space-y-2.5">
                  <div
                    onClick={() => setFocusedItemId(item.id)}
                    className={`ehon-card-sm p-4 cursor-pointer transition-transform ${
                      isFocused ? 'bg-[#F6D27A]/35 -translate-y-0.5' : 'bg-[#FFFCF6]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="w-8 h-8 rounded-full border-[3px] border-[#3E3A39] bg-[#F6D27A] font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[#3E3A39] bg-[#A8D3E6]">
                              <Clock className="w-3 h-3" />
                              {item.start_time}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[#3E3A39] bg-[#FFFCF6]">
                              <TransportIcon mode={item.transport_mode} />
                              {TRANSPORT_OPTIONS.find((t) => t.value === item.transport_mode)?.label}
                            </span>
                          </div>
                          <h3 className="text-base font-bold">{item.place_name}</h3>
                          {item.notes && <p className="text-sm text-[#3E3A39]/80">{item.notes}</p>}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {item.latitude != null && item.longitude != null && (
                              <span className="inline-flex items-center gap-1 text-xs text-[#3E3A39]/75 font-medium">
                                <MapPin className="w-3.5 h-3.5" />
                                {item.latitude.toFixed(3)}, {item.longitude.toFixed(3)}
                              </span>
                            )}
                            {linkedBooking && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onOpenBooking(linkedBooking)
                                }}
                                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[#3E3A39] bg-[#B9DAA5] hover:bg-[#F6D27A] cursor-pointer"
                              >
                                <Ticket className="w-3.5 h-3.5" />
                                憑證：{linkedBooking.title}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-1.5 rounded-xl border-2 border-[#3E3A39] bg-[#FFFCF6] hover:bg-[#F6D27A] cursor-pointer"
                          aria-label="編輯行程"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="p-1.5 rounded-xl border-2 border-[#3E3A39] bg-[#FFFCF6] hover:bg-[#F2A497] cursor-pointer"
                          aria-label="刪除行程"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 行程與行程之間的交通時間預計連接列 */}
                  {transit && (
                    <div className="pl-6 pr-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full border-2 border-dashed border-[#3E3A39] bg-[#FFFCF6]">
                        <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                        <TransportIcon mode={transit.mode} />
                        <span>{transit.summary}</span>
                      </div>
                      {transit.mapsUrl && (
                        <a
                          href={transit.mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-xl border-2 border-[#3E3A39] bg-[#A8D3E6] hover:bg-[#F6D27A]"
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
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-4">
          <TripMap
            items={dayItems}
            focusedItemId={focusedItemId}
            onSelectItem={(id) => setFocusedItemId(id)}
          />
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#3E3A39]/45 flex items-center justify-center p-4">
          <div className="ehon-card w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">
                {editingItem ? '編輯行程節點' : `新增 Day ${safeDay} 行程`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl border-2 border-[#3E3A39] hover:bg-[#F2A497] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">時間</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="ehon-input w-full"
                  />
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
                    className="ehon-btn px-3 bg-[#A8D3E6] text-xs font-bold flex items-center gap-1 shrink-0"
                    title="使用 Nominatim 免費查詢經緯度"
                  >
                    <Search className="w-3.5 h-3.5" />
                    {geocoding ? '查詢中' : '找座標'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                  className="ehon-btn px-4 py-2 bg-[#FFFCF6] font-bold"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="ehon-btn px-5 py-2 bg-[#F6D27A] font-bold"
                >
                  {saving ? '儲存中...' : '儲存行程'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
