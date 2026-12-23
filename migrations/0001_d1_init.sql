-- MineMap-Web Cloudflare D1 初始化結構 (SQLite)
-- 執行方式：npx wrangler d1 migrations apply minemap-db --local (或 --remote)

PRAGMA foreign_keys = ON;

-- 1. 旅程總覽表 (trips)
CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  destination TEXT NOT NULL,
  country_flag TEXT NOT NULL DEFAULT '🗺️',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  theme_color TEXT NOT NULL DEFAULT '#A8D3E6',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. 預訂憑證表 (bookings)
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('flight', 'hotel', 'car', 'ticket', 'other')),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'pending', 'not_booked', 'cancelled')),
  title TEXT NOT NULL,
  reference_code TEXT NOT NULL DEFAULT '',
  booking_time TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  booking_url TEXT,
  file_path TEXT,
  file_name TEXT,
  preview_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
);

-- 3. 每日行程時間軸表 (itinerary_items)
CREATE TABLE IF NOT EXISTS itinerary_items (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL,
  day_number INTEGER NOT NULL CHECK (day_number >= 1),
  start_time TEXT NOT NULL DEFAULT '09:00',
  place_name TEXT NOT NULL,
  transport_mode TEXT NOT NULL DEFAULT 'walk' CHECK (transport_mode IN ('walk', 'train', 'flight', 'car', 'bus', 'ferry', 'other')),
  notes TEXT NOT NULL DEFAULT '',
  latitude REAL,
  longitude REAL,
  booking_id TEXT,
  is_accommodation INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL
);

-- 索引優化
CREATE INDEX IF NOT EXISTS idx_trips_start_date ON trips(start_date);
CREATE INDEX IF NOT EXISTS idx_bookings_trip_id ON bookings(trip_id, created_at);
CREATE INDEX IF NOT EXISTS idx_itinerary_trip_day ON itinerary_items(trip_id, day_number, start_time);
