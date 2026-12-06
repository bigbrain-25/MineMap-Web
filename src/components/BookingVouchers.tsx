import {
  BedDouble,
  Car,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  MapPin,
  Pencil,
  Plane,
  Plus,
  Ticket,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Booking, BookingCategory, BookingStatus, Trip } from '../types/minemap'
import { TicketStampIllustration } from './EhonIllustrations'

interface BookingVouchersProps {
  trip: Trip | null
  bookings: Booking[]
  highlightedBooking: Booking | null
  onClearHighlight: () => void
  onSaveBooking: (
    booking: Omit<Booking, 'id'>,
    file?: File | null,
    existingId?: string,
  ) => Promise<void>
  onDeleteBooking: (bookingId: string) => Promise<void>
}

const CATEGORY_META: Record<BookingCategory, { label: string; color: string }> = {
  flight: { label: '機票', color: '#A8D3E6' },
  hotel: { label: '飯店住宿', color: '#F2A497' },
  car: { label: '租車', color: '#F6D27A' },
  ticket: { label: '門票 / 車票', color: '#B9DAA5' },
  other: { label: '其他憑證', color: '#EDE4D7' },
}

const STATUS_META: Record<BookingStatus, { label: string; color: string }> = {
  confirmed: { label: '已確認', color: '#B9DAA5' },
  pending: { label: '待確認', color: '#F6D27A' },
  not_booked: { label: '尚未預訂', color: '#F2A497' },
  cancelled: { label: '已取消', color: '#E5E0D8' },
}

function CategoryIcon({ category }: { category: BookingCategory }) {
  switch (category) {
    case 'flight':
      return <Plane className="w-4 h-4" />
    case 'hotel':
      return <BedDouble className="w-4 h-4" />
    case 'car':
      return <Car className="w-4 h-4" />
    default:
      return <Ticket className="w-4 h-4" />
  }
}

function StatusIcon({ status }: { status: BookingStatus }) {
  switch (status) {
    case 'confirmed':
      return <CheckCircle2 className="w-3.5 h-3.5" />
    case 'cancelled':
      return <XCircle className="w-3.5 h-3.5" />
    default:
      return <Clock3 className="w-3.5 h-3.5" />
  }
}

function normalizeBookingUrl(raw?: string | null): string | null {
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

export function BookingVouchers({
  trip,
  bookings,
  highlightedBooking,
  onClearHighlight,
  onSaveBooking,
  onDeleteBooking,
}: BookingVouchersProps) {
  const [filter, setFilter] = useState<'all' | BookingCategory>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null)
  const [previewBooking, setPreviewBooking] = useState<Booking | null>(highlightedBooking)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [category, setCategory] = useState<BookingCategory>('flight')
  const [status, setStatus] = useState<BookingStatus>('confirmed')
  const [title, setTitle] = useState('')
  const [referenceCode, setReferenceCode] = useState('')
  const [bookingTime, setBookingTime] = useState('')
  const [location, setLocation] = useState('')
  const [bookingUrl, setBookingUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const activePreview = highlightedBooking || previewBooking

  const closePreview = () => {
    setPreviewBooking(null)
    onClearHighlight()
  }

  useEffect(() => {
    if (!modalOpen && !activePreview) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modalOpen) setModalOpen(false)
        else if (activePreview) closePreview()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [modalOpen, activePreview])

  if (!trip) {
    return (
      <div className="ehon-card p-8 text-center">
        <p className="font-bold text-lg">請先選擇一趟旅程以管理預訂憑證</p>
      </div>
    )
  }

  const filteredBookings = bookings.filter((b) => {
    const matchCategory = filter === 'all' || b.category === filter
    const currentStatus: BookingStatus = b.status ?? 'confirmed'
    const matchStatus = statusFilter === 'all' || currentStatus === statusFilter
    return matchCategory && matchStatus
  })

  const handleCopyCode = async (id: string, code: string) => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopiedId(id)
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev))
      }, 1800)
    } catch {
      // 若不支援剪貼簿 API 則靜默略過
    }
  }

  const handleConfirmDelete = (booking: Booking) => {
    if (window.confirm(`確定要刪除預訂憑證「${booking.title}」嗎？`)) {
      void onDeleteBooking(booking.id)
    }
  }

  const openCreateModal = () => {
    setEditingBooking(null)
    setCategory('flight')
    setStatus('confirmed')
    setTitle('')
    setReferenceCode('')
    setBookingTime(`${trip.start_date} 10:00`)
    setLocation('')
    setBookingUrl('')
    setNotes('')
    setSelectedFile(null)
    setModalOpen(true)
  }

  const openEditModal = (booking: Booking) => {
    setEditingBooking(booking)
    setCategory(booking.category)
    setStatus(booking.status ?? 'confirmed')
    setTitle(booking.title)
    setReferenceCode(booking.reference_code)
    setBookingTime(booking.booking_time)
    setLocation(booking.location)
    setBookingUrl(booking.booking_url ?? '')
    setNotes(booking.notes)
    setSelectedFile(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      await onSaveBooking(
        {
          trip_id: trip.id,
          category,
          status,
          title: title.trim(),
          reference_code: referenceCode.trim(),
          booking_time: bookingTime.trim(),
          location: location.trim(),
          booking_url: normalizeBookingUrl(bookingUrl),
          notes: notes.trim(),
          file_path: editingBooking?.file_path ?? null,
          file_name: selectedFile?.name ?? editingBooking?.file_name ?? null,
          preview_url: editingBooking?.preview_url ?? null,
        },
        selectedFile,
        editingBooking?.id,
      )
      setModalOpen(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4 sm:space-y-5">
      <div className="ehon-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <TicketStampIllustration className="w-11 h-11 sm:w-12 sm:h-12 shrink-0" />
            <div>
              <h2 className="text-lg sm:text-xl font-bold">{trip.title} — 預訂憑證夾</h2>
              <p className="text-xs sm:text-sm text-[var(--ehon-ink-muted)]">
                集中整理機票、住宿、租車與門票編號、預訂狀態及截圖檔案。
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="ehon-btn px-4 py-2.5 bg-[#B9DAA5] text-[var(--ehon-pill-ink)] font-bold flex items-center justify-center gap-2 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            新增憑證
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-full border-2 border-[var(--ehon-border)] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 ${
                filter === 'all'
                  ? 'bg-[var(--ehon-ink)] text-[var(--ehon-bg)]'
                  : 'bg-[var(--ehon-bg)] text-[var(--ehon-ink)]'
              }`}
            >
              全部 ({bookings.length})
            </button>
            {(Object.keys(CATEGORY_META) as BookingCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3.5 py-1.5 rounded-full border-2 border-[var(--ehon-border)] text-xs font-bold text-[var(--ehon-pill-ink)] whitespace-nowrap cursor-pointer shrink-0 ${
                  filter === cat ? 'ring-2 ring-[var(--ehon-ink)]' : 'opacity-85'
                }`}
                style={{ backgroundColor: CATEGORY_META[cat].color }}
              >
                {CATEGORY_META[cat].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-bold">預訂狀態：</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | BookingStatus)}
              className="px-3 py-1.5 rounded-full border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] text-xs font-bold cursor-pointer"
            >
              <option value="all">全部狀態</option>
              {(Object.keys(STATUS_META) as BookingStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredBookings.length === 0 ? (
        <div className="ehon-card p-8 text-center">
          <p className="font-bold">目前此篩選條件下沒有預訂憑證</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBookings.map((booking) => {
            const meta = CATEGORY_META[booking.category]
            const currentStatus: BookingStatus = booking.status ?? 'confirmed'
            const statusMeta = STATUS_META[currentStatus]
            const isCopied = copiedId === booking.id

            return (
              <article key={booking.id} className="ehon-card-sm p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] text-xs font-bold text-[var(--ehon-pill-ink)]"
                        style={{ backgroundColor: meta.color }}
                      >
                        <CategoryIcon category={booking.category} />
                        {meta.label}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] text-xs font-bold text-[var(--ehon-pill-ink)]"
                        style={{ backgroundColor: statusMeta.color }}
                      >
                        <StatusIcon status={currentStatus} />
                        {statusMeta.label}
                      </span>
                    </div>
                    <h3 className="text-base font-bold leading-snug">{booking.title}</h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewBooking(booking)}
                      className="p-2.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[#A8D3E6] text-[var(--ehon-pill-ink)] hover:bg-[#F6D27A] cursor-pointer"
                      aria-label="查看憑證詳情"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(booking)}
                      className="p-2.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                      aria-label="編輯憑證"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmDelete(booking)}
                      className="p-2.5 rounded-xl border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#F2A497] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
                      aria-label="刪除憑證"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-sm space-y-1.5 text-[var(--ehon-ink-muted)]">
                  {booking.reference_code && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-[var(--ehon-ink)]">預訂編號：</span>
                      <code className="px-2 py-0.5 rounded bg-[#F6D27A] text-[var(--ehon-pill-ink)] border border-[var(--ehon-border)] text-xs font-bold">
                        {booking.reference_code}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyCode(booking.id, booking.reference_code)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border-2 border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#B9DAA5] hover:text-[var(--ehon-pill-ink)] text-xs font-bold cursor-pointer"
                        aria-label="複製預訂編號"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3" />
                            已複製
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            複製
                          </>
                        )}
                      </button>
                    </div>
                  )}
                  {booking.booking_time && (
                    <p>
                      <span className="font-bold text-[var(--ehon-ink)]">時間：</span>
                      {booking.booking_time}
                    </p>
                  )}
                  {booking.location && (
                    <p className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{booking.location}</span>
                    </p>
                  )}
                  {normalizeBookingUrl(booking.booking_url) && (
                    <div className="pt-1">
                      <a
                        href={normalizeBookingUrl(booking.booking_url)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#A8D3E6] hover:bg-[#F6D27A] text-xs font-bold text-[var(--ehon-pill-ink)]"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        開啟憑證連結
                      </a>
                    </div>
                  )}
                </div>

                {booking.file_name && (
                  <div className="pt-2 border-t-2 border-dashed border-[var(--ehon-border)]/45 flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      {booking.file_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewBooking(booking)}
                      className="underline cursor-pointer shrink-0"
                    >
                      開啟預覽
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {/* 憑證詳情與檔案預覽 Modal */}
      {activePreview && (
        <div
          className="fixed inset-0 z-50 bg-[var(--ehon-backdrop)] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={closePreview}
        >
          <div
            className="ehon-sheet w-full max-w-lg px-5 pt-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-[var(--ehon-border)]/50 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xl font-bold leading-snug">{activePreview.title}</h3>
              <button
                type="button"
                onClick={closePreview}
                className="p-2 rounded-xl border-2 border-[var(--ehon-border)] hover:bg-[#F2A497] hover:text-[var(--ehon-pill-ink)] cursor-pointer shrink-0"
                aria-label="關閉預覽"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="ehon-card-sm p-4 space-y-2 text-sm bg-[var(--ehon-bg)]">
              <p>
                <strong>分類：</strong>
                {CATEGORY_META[activePreview.category].label}
              </p>
              <p>
                <strong>預訂狀態：</strong>
                {STATUS_META[activePreview.status ?? 'confirmed'].label}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <strong>預訂編號：</strong>
                <span>{activePreview.reference_code || '無'}</span>
                {activePreview.reference_code && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyCode(`preview-${activePreview.id}`, activePreview.reference_code)
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border-2 border-[var(--ehon-border)] bg-[#F6D27A] text-[var(--ehon-pill-ink)] text-xs font-bold cursor-pointer"
                  >
                    {copiedId === `preview-${activePreview.id}` ? (
                      <>
                        <Check className="w-3 h-3" />
                        已複製
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        複製編號
                      </>
                    )}
                  </button>
                )}
              </div>
              <p>
                <strong>時間：</strong>
                {activePreview.booking_time || '未指定'}
              </p>
              <p>
                <strong>地點：</strong>
                {activePreview.location || '未指定'}
              </p>
              {normalizeBookingUrl(activePreview.booking_url) && (
                <div className="flex items-center gap-2 flex-wrap pt-0.5">
                  <strong>憑證連結：</strong>
                  <a
                    href={normalizeBookingUrl(activePreview.booking_url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#A8D3E6] hover:bg-[#F6D27A] text-xs font-bold text-[var(--ehon-pill-ink)]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    直接訪問連結
                  </a>
                </div>
              )}
              {activePreview.notes && (
                <p>
                  <strong>備註：</strong>
                  {activePreview.notes}
                </p>
              )}
            </div>

            {activePreview.preview_url ? (
              <div className="border-[3px] border-[var(--ehon-border)] rounded-2xl overflow-hidden bg-white p-2">
                {activePreview.file_name?.toLowerCase().endsWith('.pdf') ? (
                  <iframe
                    src={activePreview.preview_url}
                    title={activePreview.file_name}
                    className="w-full h-72 rounded-xl"
                  />
                ) : (
                  <img
                    src={activePreview.preview_url}
                    alt={activePreview.file_name || activePreview.title}
                    className="w-full max-h-80 object-contain rounded-xl"
                  />
                )}
              </div>
            ) : (
              activePreview.file_name && (
                <div className="p-4 rounded-2xl border-2 border-dashed border-[var(--ehon-border)] text-sm text-center">
                  已記錄附件檔名：<strong>{activePreview.file_name}</strong>
                  （上傳新檔案即可即時預覽）
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* 新增 / 編輯憑證 Modal */}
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
                {editingBooking ? '編輯預訂憑證' : '新增預訂憑證'}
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
                  <label className="block text-sm font-bold mb-1">憑證分類</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BookingCategory)}
                    className="ehon-input w-full"
                  >
                    {(Object.keys(CATEGORY_META) as BookingCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">預訂狀態</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BookingStatus)}
                    className="ehon-input w-full"
                  >
                    {(Object.keys(STATUS_META) as BookingStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">憑證名稱</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例如：去程班機 CX506"
                    className="ehon-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">預訂編號</label>
                  <input
                    type="text"
                    value={referenceCode}
                    onChange={(e) => setReferenceCode(e.target.value)}
                    placeholder="例如：MM-8492CX"
                    className="ehon-input w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">時間</label>
                  <input
                    type="text"
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    placeholder="2026-12-24 08:40"
                    className="ehon-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">地點</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="機場 / 飯店地址"
                    className="ehon-input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">憑證網址 / 訂位連結 (選填)</label>
                <div className="relative">
                  <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ehon-ink-muted)] pointer-events-none" />
                  <input
                    type="text"
                    inputMode="url"
                    value={bookingUrl}
                    onChange={(e) => setBookingUrl(e.target.value)}
                    placeholder="https://...（在行程頁點擊憑證即可直接開啟）"
                    className="ehon-input w-full pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">憑證圖片 / PDF 檔案</label>
                <label className="ehon-input w-full flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 shrink-0" />
                  <span className="text-sm truncate">
                    {selectedFile
                      ? selectedFile.name
                      : editingBooking?.file_name || '選擇截圖或 PDF 憑證（選填）'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">備註</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="報到櫃台、取車須知或退改規定..."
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
                  {saving ? '儲存中...' : '儲存憑證'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
