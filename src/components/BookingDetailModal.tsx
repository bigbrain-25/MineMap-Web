import {
  BedDouble,
  Car,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Link2,
  Pencil,
  Plane,
  Ticket,
  Upload,
  X,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Booking, BookingCategory, BookingStatus } from '../types/minemap'

interface BookingDetailModalProps {
  booking: Booking | null
  onClose: () => void
  onSaveBooking: (
    booking: Omit<Booking, 'id'>,
    file?: File | null,
    existingId?: string,
  ) => Promise<void>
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
      return <Plane className="w-3.5 h-3.5" />
    case 'hotel':
      return <BedDouble className="w-3.5 h-3.5" />
    case 'car':
      return <Car className="w-3.5 h-3.5" />
    default:
      return <Ticket className="w-3.5 h-3.5" />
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

export function BookingDetailModal({
  booking,
  onClose,
  onSaveBooking,
}: BookingDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [copied, setCopied] = useState(false)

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

  useEffect(() => {
    if (!booking) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isEditing) setIsEditing(false)
        else onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [booking, isEditing, onClose])

  if (!booking) return null

  const startEditing = () => {
    setCategory(booking.category)
    setStatus(booking.status ?? 'confirmed')
    setTitle(booking.title)
    setReferenceCode(booking.reference_code)
    setBookingTime(booking.booking_time)
    setLocation(booking.location)
    setBookingUrl(booking.booking_url ?? '')
    setNotes(booking.notes)
    setSelectedFile(null)
    setIsEditing(true)
  }

  const handleClose = () => {
    setIsEditing(false)
    setSelectedFile(null)
    onClose()
  }

  const handleCopyCode = async () => {
    if (!booking.reference_code) return
    try {
      await navigator.clipboard.writeText(booking.reference_code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // 若不支援剪貼簿 API 則靜默略過
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      await onSaveBooking(
        {
          trip_id: booking.trip_id,
          category,
          status,
          title: title.trim(),
          reference_code: referenceCode.trim(),
          booking_time: bookingTime.trim(),
          location: location.trim(),
          booking_url: normalizeBookingUrl(bookingUrl),
          notes: notes.trim(),
          file_path: booking.file_path ?? null,
          file_name: selectedFile?.name ?? booking.file_name ?? null,
          preview_url: booking.preview_url ?? null,
        },
        selectedFile,
        booking.id,
      )
      setSelectedFile(null)
      setIsEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const categoryMeta = CATEGORY_META[booking.category]
  const currentStatus: BookingStatus = booking.status ?? 'confirmed'
  const statusMeta = STATUS_META[currentStatus]
  const safeUrl = normalizeBookingUrl(booking.booking_url)

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--ehon-backdrop)] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="ehon-sheet w-full max-w-lg px-5 pt-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-[var(--ehon-border)]/50 mx-auto sm:hidden" />

        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xl font-bold leading-snug min-w-0 truncate">
            {isEditing ? '修改預訂憑證' : booking.title}
          </h3>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isEditing && (
              <button
                type="button"
                onClick={startEditing}
                className="ehon-btn px-3 py-1.5 bg-[#F6D27A] text-[var(--ehon-pill-ink)] text-xs font-bold flex items-center gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                編輯憑證
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="p-2 rounded-xl border-2 border-[var(--ehon-border)] hover:bg-[#F2A497] hover:text-[var(--ehon-pill-ink)] cursor-pointer"
              aria-label="關閉憑證視窗"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!isEditing ? (
          <>
            <div className="ehon-card-sm p-4 space-y-2.5 text-sm bg-[var(--ehon-bg)]">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] text-xs font-bold text-[var(--ehon-pill-ink)]"
                  style={{ backgroundColor: categoryMeta.color }}
                >
                  <CategoryIcon category={booking.category} />
                  {categoryMeta.label}
                </span>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] text-xs font-bold text-[var(--ehon-pill-ink)]"
                  style={{ backgroundColor: statusMeta.color }}
                >
                  <StatusIcon status={currentStatus} />
                  {statusMeta.label}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <strong>預訂編號：</strong>
                <span>{booking.reference_code || '無'}</span>
                {booking.reference_code && (
                  <button
                    type="button"
                    onClick={() => void handleCopyCode()}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border-2 border-[var(--ehon-border)] bg-[#F6D27A] text-[var(--ehon-pill-ink)] text-xs font-bold cursor-pointer"
                  >
                    {copied ? (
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
                {booking.booking_time || '未指定'}
              </p>
              <p>
                <strong>地點：</strong>
                {booking.location || '未指定'}
              </p>

              <div className="flex items-center gap-2 flex-wrap pt-0.5">
                <strong>憑證連結：</strong>
                {safeUrl ? (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 border-[var(--ehon-border)] bg-[#A8D3E6] hover:bg-[#F6D27A] text-xs font-bold text-[var(--ehon-pill-ink)]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    直接訪問連結
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border-2 border-dashed border-[var(--ehon-border)] bg-[var(--ehon-surface)] text-[var(--ehon-ink)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] text-xs font-bold cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    尚未填寫（點此貼上連結）
                  </button>
                )}
              </div>

              {booking.notes && (
                <p>
                  <strong>備註：</strong>
                  {booking.notes}
                </p>
              )}
            </div>

            {booking.preview_url ? (
              <div className="border-[3px] border-[var(--ehon-border)] rounded-2xl overflow-hidden bg-white p-2">
                {booking.file_name?.toLowerCase().endsWith('.pdf') ? (
                  <iframe
                    src={booking.preview_url}
                    title={booking.file_name}
                    className="w-full h-72 rounded-xl"
                  />
                ) : (
                  <img
                    src={booking.preview_url}
                    alt={booking.file_name || booking.title}
                    className="w-full max-h-80 object-contain rounded-xl"
                  />
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={startEditing}
                className="w-full p-4 rounded-2xl border-2 border-dashed border-[var(--ehon-border)] bg-[var(--ehon-bg)] text-[var(--ehon-ink)] hover:bg-[#A8D3E6]/25 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {booking.file_name
                  ? `已記錄檔名：${booking.file_name}（點此重新上傳以即時預覽）`
                  : '尚未上傳憑證截圖 / PDF（點此快速上傳）'}
              </button>
            )}
          </>
        ) : (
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
                  placeholder="https://...（貼上後在行程可直接點擊開啟）"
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
                    : booking.file_name || '選擇截圖或 PDF 憑證（選填）'}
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
                onClick={() => setIsEditing(false)}
                className="ehon-btn px-4 py-2.5 bg-[var(--ehon-bg)] text-[var(--ehon-ink)] font-bold"
              >
                返回詳情
              </button>
              <button
                type="submit"
                disabled={saving}
                className="ehon-btn px-5 py-2.5 bg-[#F6D27A] text-[var(--ehon-pill-ink)] font-bold"
              >
                {saving ? '儲存中...' : '儲存修改'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
