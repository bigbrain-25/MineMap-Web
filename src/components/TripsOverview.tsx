import { Calendar, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ThemeAccent, Trip } from '../types/minemap'
import { CompassIllustration } from './EhonIllustrations'

interface TripsOverviewProps {
  trips: Trip[]
  selectedTripId: string | null
  onSelectTrip: (tripId: string) => void
  onSaveTrip: (trip: Omit<Trip, 'id'>, existingId?: string) => Promise<void>
  onDeleteTrip: (tripId: string) => Promise<void>
}

const ACCENT_OPTIONS: { label: string; value: ThemeAccent }[] = [
  { label: '珊瑚粉', value: '#F2A497' },
  { label: '山吹黃', value: '#F6D27A' },
  { label: '水色', value: '#A8D3E6' },
  { label: '若竹綠', value: '#B9DAA5' },
]

function getCountdownInfo(startDateStr: string, endDateStr: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(`${startDateStr}T00:00:00`)
  const end = new Date(`${endDateStr}T00:00:00`)

  const diffStart = Math.ceil((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  const diffEnd = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

  if (diffStart > 0) {
    return {
      badge: `還有 ${diffStart} 天出發`,
      sub: `${Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)} 天旅程`,
      bg: '#F6D27A',
    }
  }
  if (diffStart <= 0 && diffEnd >= 0) {
    return {
      badge: `旅程第 ${Math.abs(diffStart) + 1} 天進行中`,
      sub: '享受每一刻風景',
      bg: '#B9DAA5',
    }
  }
  return {
    badge: '美好回憶已收藏',
    sub: `${startDateStr} 出發`,
    bg: '#A8D3E6',
  }
}

export function TripsOverview({
  trips,
  selectedTripId,
  onSelectTrip,
  onSaveTrip,
  onDeleteTrip,
}: TripsOverviewProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null)
  const [title, setTitle] = useState('')
  const [destination, setDestination] = useState('')
  const [countryFlag, setCountryFlag] = useState('🇯🇵')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [notes, setNotes] = useState('')
  const [themeColor, setThemeColor] = useState<ThemeAccent>('#F2A497')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!modalOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [modalOpen])

  const openCreateModal = () => {
    setEditingTrip(null)
    setTitle('')
    setDestination('')
    setCountryFlag('✈️')
    const today = new Date().toISOString().slice(0, 10)
    setStartDate(today)
    setEndDate(today)
    setNotes('')
    setThemeColor('#F2A497')
    setModalOpen(true)
  }

  const openEditModal = (trip: Trip) => {
    setEditingTrip(trip)
    setTitle(trip.title)
    setDestination(trip.destination)
    setCountryFlag(trip.country_flag || '🗺️')
    setStartDate(trip.start_date)
    setEndDate(trip.end_date)
    setNotes(trip.notes || '')
    setThemeColor(trip.theme_color || '#F2A497')
    setModalOpen(true)
  }

  const handleConfirmDelete = (trip: Trip) => {
    if (window.confirm(`確定要刪除旅程「${trip.title}」嗎？此操作將一併移除該旅程的行程與憑證。`)) {
      void onDeleteTrip(trip.id)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !destination.trim() || !startDate || !endDate) return
    setSaving(true)
    try {
      await onSaveTrip(
        {
          title: title.trim(),
          destination: destination.trim(),
          country_flag: countryFlag.trim() || '🗺️',
          start_date: startDate,
          end_date: endDate < startDate ? startDate : endDate,
          notes: notes.trim(),
          theme_color: themeColor,
        },
        editingTrip?.id,
      )
      setModalOpen(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4 sm:space-y-5">
      <div className="ehon-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <CompassIllustration className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
          <div>
            <h2 className="text-lg sm:text-xl font-bold">我的旅程手帳與出發倒數</h2>
            <p className="text-xs sm:text-sm text-[var(--ehon-ink-muted)]">
              點選旅程卡片即可切換每日行程時間軸、地圖與預訂憑證。
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="ehon-btn px-4 py-2.5 bg-[#B9DAA5] text-[var(--ehon-pill-ink)] font-bold flex items-center justify-center gap-2 shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          新增旅程
        </button>
      </div>

      {trips.length === 0 ? (
        <div className="ehon-card p-10 text-center space-y-3">
          <p className="text-lg font-bold">還沒有任何旅程記錄</p>
          <p className="text-sm text-[var(--ehon-ink-muted)]">點擊「新增旅程」，開始規劃你的下一趟冒險！</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {trips.map((trip) => {
            const countdown = getCountdownInfo(trip.start_date, trip.end_date)
            const isSelected = trip.id === selectedTripId
            return (
              <article
                key={trip.id}
                onClick={() => onSelectTrip(trip.id)}
                className={`ehon-card p-4 sm:p-5 cursor-pointer transition-transform ${
                  isSelected ? 'ring-4 ring-[var(--ehon-border)]/45 -translate-y-0.5' : 'hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-12 h-12 rounded-2xl border-[3px] border-[var(--ehon-border)] flex items-center justify-center text-2xl shrink-0"
                      style={{ backgroundColor: trip.theme_color || '#A8D3E6' }}
                    >
                      {trip.country_flag || '🗺️'}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base sm:text-lg font-bold leading-snug">{trip.title}</h3>
                        {isSelected && (
                          <span className="text-xs px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[#F6D27A] text-[var(--ehon-pill-ink)] font-bold">
                            目前檢視中
                          </span>
                        )}
                      </div>
                      <p className="text-sm flex items-center gap-1.5 mt-0.5 text-[var(--ehon-ink-muted)]">
                        <MapPin className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                        <span className="truncate">{trip.destination}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => openEditModal(trip)}
                      className="p-2.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                      aria-label="編輯旅程"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmDelete(trip)}
                      className="p-2.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#F2A497] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                      aria-label="刪除旅程"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-dashed border-[var(--ehon-border)]/50">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <Calendar className="w-4 h-4 stroke-[2.5]" />
                    <span>
                      {trip.start_date} → {trip.end_date}
                    </span>
                  </div>
                  <span
                    className="px-3 py-1 rounded-full border-2 border-[var(--ehon-border)] text-xs font-bold text-[var(--ehon-pill-ink)]"
                    style={{ backgroundColor: countdown.bg }}
                  >
                    {countdown.badge}
                  </span>
                </div>

                {trip.notes && (
                  <p className="mt-3 text-sm text-[var(--ehon-ink-muted)] line-clamp-2">{trip.notes}</p>
                )}
              </article>
            )
          })}
        </div>
      )}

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
              <h3 className="text-xl font-bold">{editingTrip ? '編輯旅程' : '新增旅程'}</h3>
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
              <div className="grid grid-cols-4 gap-3">
                <div className="col-span-3">
                  <label className="block text-sm font-bold mb-1">旅程名稱</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例如：京都・鎌倉繪本散步"
                    className="ehon-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">圖示</label>
                  <input
                    type="text"
                    value={countryFlag}
                    onChange={(e) => setCountryFlag(e.target.value)}
                    placeholder="🇯🇵"
                    className="ehon-input w-full text-center"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">目的地摘要</label>
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="例如：日本・京都 / 嵐山"
                  className="ehon-input w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">出發日期</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="ehon-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">結束日期</label>
                  <input
                    type="date"
                    required
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="ehon-input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1.5">手帳標籤色</label>
                <div className="flex flex-wrap gap-2.5">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setThemeColor(opt.value)}
                      className={`px-3.5 py-2 rounded-xl border-[3px] border-[var(--ehon-border)] text-xs font-bold text-[var(--ehon-pill-ink)] cursor-pointer ${
                        themeColor === opt.value ? 'ring-2 ring-[var(--ehon-ink)]' : 'opacity-75'
                      }`}
                      style={{ backgroundColor: opt.value }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">旅程備註</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="記錄必訪清單或行前提醒..."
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
                  {saving ? '儲存中...' : '儲存旅程'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
