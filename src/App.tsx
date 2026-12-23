import {
  AlertTriangle,
  CalendarDays,
  Compass,
  Database,
  HardDrive,
  Home,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Ticket,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { BookingVouchers } from './components/BookingVouchers'
import { PaperPlaneIllustration } from './components/EhonIllustrations'
import { TripsOverview } from './components/TripsOverview'
import { TripTimeline } from './components/TripTimeline'
import { DEMO_BOOKINGS, DEMO_ITINERARY, DEMO_TRIPS } from './data/demoData'
import { useTheme } from './hooks/useTheme'
import {
  checkApiHealth,
  createBooking,
  createItineraryItem,
  createTrip,
  deleteBooking,
  deleteItineraryItem,
  deleteTrip,
  fetchAllData,
  updateBooking,
  updateItineraryItem,
  updateTrip,
  uploadVoucherFile,
} from './lib/api'
import type { Booking, ItineraryItem, Trip } from './types/minemap'

type TabKey = 'overview' | 'timeline' | 'vouchers'

const STORAGE_KEYS = {
  trips: 'minemap_web_demo_trips_v2',
  itinerary: 'minemap_web_demo_itinerary_v2',
  bookings: 'minemap_web_demo_bookings_v2',
}

function loadLocal<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T[]
  } catch {
    return fallback
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.readAsDataURL(file)
  })
}

function App() {
  const { preference: themePreference, cycleTheme } = useTheme()
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const [isD1Connected, setIsD1Connected] = useState(false)
  const [r2Enabled, setR2Enabled] = useState(false)
  const [d1Error, setD1Error] = useState<string | null>(null)
  const [isSyncingD1, setIsSyncingD1] = useState(false)

  const [trips, setTrips] = useState<Trip[]>(() => loadLocal(STORAGE_KEYS.trips, DEMO_TRIPS))
  const [itineraryItems, setItineraryItems] = useState<ItineraryItem[]>(() =>
    loadLocal(STORAGE_KEYS.itinerary, DEMO_ITINERARY),
  )
  const [bookings, setBookings] = useState<Booking[]>(() =>
    loadLocal(STORAGE_KEYS.bookings, DEMO_BOOKINGS),
  )

  const [selectedTripId, setSelectedTripId] = useState<string | null>(
    () => loadLocal(STORAGE_KEYS.trips, DEMO_TRIPS)[0]?.id ?? null,
  )
  const [highlightedBooking, setHighlightedBooking] = useState<Booking | null>(null)

  // 偵測並同步 Cloudflare Worker D1 API（不再靜默吞錯）
  const syncFromD1 = useCallback(async () => {
    setIsSyncingD1(true)
    try {
      const health = await checkApiHealth()
      if (!health.ok) {
        setIsD1Connected(false)
        return
      }

      const data = await fetchAllData()
      setIsD1Connected(true)
      setR2Enabled(Boolean(health.r2Enabled))

      if (data.trips !== null) {
        const nextTrips = data.trips
        setTrips(nextTrips)
        setSelectedTripId((prev) =>
          prev && nextTrips.some((t) => t.id === prev) ? prev : nextTrips[0]?.id ?? null,
        )
      }
      if (data.bookings !== null) {
        setBookings(data.bookings)
      }
      if (data.items !== null) {
        setItineraryItems(data.items)
      }

      if (data.errors.length > 0) {
        setD1Error(`部分 D1 資料表同步失敗：${data.errors.join('；')}`)
      } else {
        setD1Error(null)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知錯誤'
      setIsD1Connected(false)
      setD1Error(`Cloudflare D1 讀取失敗，目前暫時顯示本機資料（不會同步到雲端）：${msg}`)
    } finally {
      setIsSyncingD1(false)
    }
  }, [])

  useEffect(() => {
    void syncFromD1()
  }, [syncFromD1])

  // 本機體驗模式自動儲存至 localStorage
  useEffect(() => {
    if (!isD1Connected) {
      localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify(trips))
    }
  }, [trips, isD1Connected])

  useEffect(() => {
    if (!isD1Connected) {
      localStorage.setItem(STORAGE_KEYS.itinerary, JSON.stringify(itineraryItems))
    }
  }, [itineraryItems, isD1Connected])

  useEffect(() => {
    if (!isD1Connected) {
      localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings))
    }
  }, [bookings, isD1Connected])

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) ?? null,
    [trips, selectedTripId],
  )

  const tripBookings = useMemo(
    () => (selectedTrip ? bookings.filter((b) => b.trip_id === selectedTrip.id) : []),
    [bookings, selectedTrip],
  )

  const tripItems = useMemo(
    () => (selectedTrip ? itineraryItems.filter((i) => i.trip_id === selectedTrip.id) : []),
    [itineraryItems, selectedTrip],
  )

  // CRUD：Trips
  const handleSaveTrip = async (data: Omit<Trip, 'id'>, existingId?: string) => {
    if (isD1Connected) {
      try {
        if (existingId) {
          const updated = await updateTrip(existingId, data)
          setTrips((prev) => prev.map((t) => (t.id === existingId ? updated : t)))
        } else {
          const created = await createTrip(data)
          setTrips((prev) => [...prev, created])
          setSelectedTripId(created.id)
        }
        setD1Error(null)
      } catch (err) {
        setD1Error(`儲存旅程到 D1 失敗：${err instanceof Error ? err.message : '未知錯誤'}`)
      }
      return
    }

    if (existingId) {
      setTrips((prev) => prev.map((t) => (t.id === existingId ? { ...t, ...data } : t)))
    } else {
      const newTrip: Trip = { ...data, id: crypto.randomUUID() }
      setTrips((prev) => [...prev, newTrip])
      setSelectedTripId(newTrip.id)
    }
  }

  const handleDeleteTrip = async (tripId: string) => {
    if (isD1Connected) {
      try {
        await deleteTrip(tripId)
        setD1Error(null)
      } catch (err) {
        setD1Error(`從 D1 刪除旅程失敗：${err instanceof Error ? err.message : '未知錯誤'}`)
        return
      }
    }
    setTrips((prev) => {
      const next = prev.filter((t) => t.id !== tripId)
      if (selectedTripId === tripId) {
        setSelectedTripId(next[0]?.id ?? null)
      }
      return next
    })
    setItineraryItems((prev) => prev.filter((i) => i.trip_id !== tripId))
    setBookings((prev) => prev.filter((b) => b.trip_id !== tripId))
  }

  // CRUD：Itinerary Items
  const handleSaveItem = async (data: Omit<ItineraryItem, 'id'>, existingId?: string) => {
    if (isD1Connected) {
      try {
        if (existingId) {
          const updated = await updateItineraryItem(existingId, data)
          setItineraryItems((prev) => prev.map((i) => (i.id === existingId ? updated : i)))
        } else {
          const created = await createItineraryItem(data)
          setItineraryItems((prev) => [...prev, created])
        }
        setD1Error(null)
      } catch (err) {
        setD1Error(`儲存行程到 D1 失敗：${err instanceof Error ? err.message : '未知錯誤'}`)
      }
      return
    }

    if (existingId) {
      setItineraryItems((prev) => prev.map((i) => (i.id === existingId ? { ...i, ...data } : i)))
    } else {
      setItineraryItems((prev) => [...prev, { ...data, id: crypto.randomUUID() }])
    }
  }

  const handleDeleteItem = async (itemId: string) => {
    if (isD1Connected) {
      try {
        await deleteItineraryItem(itemId)
        setD1Error(null)
      } catch (err) {
        setD1Error(`從 D1 刪除行程失敗：${err instanceof Error ? err.message : '未知錯誤'}`)
        return
      }
    }
    setItineraryItems((prev) => prev.filter((i) => i.id !== itemId))
  }

  // CRUD：Bookings & Voucher Upload
  const handleSaveBooking = async (
    data: Omit<Booking, 'id'>,
    file?: File | null,
    existingId?: string,
  ) => {
    let filePath = data.file_path ?? null
    let previewUrl = data.preview_url ?? null

    if (file) {
      if (isD1Connected && r2Enabled) {
        const uploaded = await uploadVoucherFile(file)
        if (uploaded) {
          filePath = uploaded.file_path
          previewUrl = uploaded.preview_url
        } else {
          previewUrl = await fileToDataUrl(file)
        }
      } else {
        previewUrl = await fileToDataUrl(file)
      }
    }

    const payload: Omit<Booking, 'id'> = {
      ...data,
      file_path: filePath,
      file_name: file?.name ?? data.file_name ?? null,
      preview_url: previewUrl,
    }

    if (isD1Connected) {
      try {
        if (existingId) {
          const updated = await updateBooking(existingId, payload)
          setBookings((prev) => prev.map((b) => (b.id === existingId ? updated : b)))
        } else {
          const created = await createBooking(payload)
          setBookings((prev) => [created, ...prev])
        }
        setD1Error(null)
      } catch (err) {
        setD1Error(`儲存預訂憑證到 D1 失敗：${err instanceof Error ? err.message : '未知錯誤'}`)
      }
      return
    }

    if (existingId) {
      setBookings((prev) => prev.map((b) => (b.id === existingId ? { ...b, ...payload } : b)))
    } else {
      setBookings((prev) => [{ ...payload, id: crypto.randomUUID() }, ...prev])
    }
  }

  const handleDeleteBooking = async (bookingId: string) => {
    if (isD1Connected) {
      try {
        await deleteBooking(bookingId)
        setD1Error(null)
      } catch (err) {
        setD1Error(`從 D1 刪除預訂憑證失敗：${err instanceof Error ? err.message : '未知錯誤'}`)
        return
      }
    }
    setBookings((prev) => prev.filter((b) => b.id !== bookingId))
    setItineraryItems((prev) =>
      prev.map((item) => (item.booking_id === bookingId ? { ...item, booking_id: null } : item)),
    )
  }

  const themeLabel =
    themePreference === 'system' ? '跟隨系統' : themePreference === 'light' ? '淺色' : '暗色'

  return (
    <div className="min-h-screen bg-[var(--ehon-bg)] text-[var(--ehon-ink)] pb-28 md:pb-12">
      <header className="max-w-7xl mx-auto px-3 sm:px-5 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] md:pt-5 pb-2 md:pb-3">
        <div className="ehon-card px-3.5 py-3 sm:px-6 sm:py-4 flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PaperPlaneIllustration className="w-11 h-11 sm:w-14 sm:h-14 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                  MineMap-Web
                </h1>
                <span className="hidden sm:inline-block text-xs font-bold px-2.5 py-0.5 rounded-full border-2 border-[var(--ehon-border)] bg-[#B9DAA5] text-[var(--ehon-pill-ink)]">
                  旅遊隨身助理
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--ehon-ink-muted)] mt-0.5 flex items-center gap-1.5 truncate">
                {isD1Connected ? (
                  <>
                    <Database className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      <span className="sm:hidden">D1 雲端同步中</span>
                      <span className="hidden sm:inline">
                        Cloudflare D1 雲端資料庫同步中{r2Enabled ? '（含 R2 憑證儲存）' : ''}
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      <span className="sm:hidden">本機體驗模式</span>
                      <span className="hidden sm:inline">
                        本機體驗模式（部署至 Cloudflare Workers 並綁定 D1 後自動雲端同步）
                      </span>
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Mac / 桌面版頂部導覽分頁 */}
            <nav aria-label="主導覽" className="hidden md:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`ehon-btn px-3.5 py-2 text-sm font-bold flex items-center gap-1.5 ${
                  activeTab === 'overview'
                    ? 'bg-[#F6D27A] text-[var(--ehon-pill-ink)]'
                    : 'bg-[var(--ehon-surface)] text-[var(--ehon-ink)]'
                }`}
              >
                <Compass className="w-4 h-4" />
                旅程總覽
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('timeline')}
                className={`ehon-btn px-3.5 py-2 text-sm font-bold flex items-center gap-1.5 ${
                  activeTab === 'timeline'
                    ? 'bg-[#F2A497] text-[var(--ehon-pill-ink)]'
                    : 'bg-[var(--ehon-surface)] text-[var(--ehon-ink)]'
                }`}
              >
                <CalendarDays className="w-4 h-4" />
                時間軸 & 地圖
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('vouchers')}
                className={`ehon-btn px-3.5 py-2 text-sm font-bold flex items-center gap-1.5 ${
                  activeTab === 'vouchers'
                    ? 'bg-[#A8D3E6] text-[var(--ehon-pill-ink)]'
                    : 'bg-[var(--ehon-surface)] text-[var(--ehon-ink)]'
                }`}
              >
                <Ticket className="w-4 h-4" />
                預訂憑證
              </button>
            </nav>

            {/* 返回 MineHub 入口按鈕 */}
            <a
              href="https://krkl.site"
              aria-label="返回 MineHub"
              title="返回 MineHub"
              className="ehon-btn p-2 sm:px-3 sm:py-2 bg-[var(--ehon-surface)] text-[var(--ehon-ink)] hover:bg-[#A8D3E6] hover:text-[var(--ehon-pill-ink)] flex items-center gap-1.5 shrink-0"
            >
              <Home className="w-4 h-4" />
              <span className="hidden lg:inline text-xs font-bold">MineHub</span>
            </a>

            {/* 三段主題切換按鈕（跟隨系統 → 淺色 → 暗色） */}
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`切換主題（目前：${themeLabel}）`}
              title={`主題：${themeLabel}（點擊切換）`}
              className="ehon-btn p-2 sm:px-3 sm:py-2 bg-[var(--ehon-surface)] text-[var(--ehon-ink)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] flex items-center gap-1.5 shrink-0"
            >
              {themePreference === 'system' ? (
                <Monitor className="w-4 h-4" />
              ) : themePreference === 'light' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
              <span className="hidden lg:inline text-xs font-bold">{themeLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {d1Error && (
        <div className="max-w-7xl mx-auto px-3 sm:px-5 mt-2">
          <div
            role="alert"
            className="ehon-card px-3.5 py-2.5 sm:px-4 sm:py-3 bg-[#F2A497]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--ehon-ink)]" />
              <p className="text-xs sm:text-sm font-bold text-[var(--ehon-ink)] break-words">
                {d1Error}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                disabled={isSyncingD1}
                onClick={() => void syncFromD1()}
                className="ehon-btn px-3 py-1.5 text-xs font-bold bg-[#F6D27A] text-[var(--ehon-pill-ink)] flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingD1 ? 'animate-spin' : ''}`} />
                {isSyncingD1 ? '同步中...' : '重新同步 D1'}
              </button>
              <button
                type="button"
                onClick={() => setD1Error(null)}
                aria-label="關閉錯誤提示"
                className="ehon-btn p-1.5 bg-[var(--ehon-surface)] text-[var(--ehon-ink)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-3 sm:px-5 mt-2">
        {activeTab === 'overview' && (
          <TripsOverview
            trips={trips}
            selectedTripId={selectedTripId}
            onSelectTrip={(id) => {
              setSelectedTripId(id)
              setActiveTab('timeline')
            }}
            onSaveTrip={handleSaveTrip}
            onDeleteTrip={handleDeleteTrip}
          />
        )}

        {activeTab === 'timeline' && (
          <TripTimeline
            trip={selectedTrip}
            items={tripItems}
            bookings={tripBookings}
            onSaveItem={handleSaveItem}
            onDeleteItem={handleDeleteItem}
            onSaveBooking={handleSaveBooking}
          />
        )}

        {activeTab === 'vouchers' && (
          <BookingVouchers
            trip={selectedTrip}
            bookings={tripBookings}
            highlightedBooking={highlightedBooking}
            onClearHighlight={() => setHighlightedBooking(null)}
            onSaveBooking={handleSaveBooking}
            onDeleteBooking={handleDeleteBooking}
          />
        )}
      </main>

      {/* iPhone / 行動端底部固定 Tab Bar（避開 Home Indicator 安全區） */}
      <nav
        aria-label="行動端主導覽"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pt-2 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] bg-[var(--ehon-tabbar-bg)] backdrop-blur-sm border-t-[3px] border-[var(--ehon-border)]"
      >
        <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`ehon-btn py-2 px-2 text-xs font-bold flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'overview'
                ? 'bg-[#F6D27A] text-[var(--ehon-pill-ink)]'
                : 'bg-[var(--ehon-surface)] text-[var(--ehon-ink)]'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>旅程總覽</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`ehon-btn py-2 px-2 text-xs font-bold flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'timeline'
                ? 'bg-[#F2A497] text-[var(--ehon-pill-ink)]'
                : 'bg-[var(--ehon-surface)] text-[var(--ehon-ink)]'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>時間軸</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vouchers')}
            className={`ehon-btn py-2 px-2 text-xs font-bold flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'vouchers'
                ? 'bg-[#A8D3E6] text-[var(--ehon-pill-ink)]'
                : 'bg-[var(--ehon-surface)] text-[var(--ehon-ink)]'
            }`}
          >
            <Ticket className="w-4 h-4" />
            <span>預訂憑證</span>
          </button>
        </div>
      </nav>
    </div>
  )
}

export default App
