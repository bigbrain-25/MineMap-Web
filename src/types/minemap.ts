export type ThemeAccent = '#F2A497' | '#F6D27A' | '#A8D3E6' | '#B9DAA5'

export type TransportMode =
  | 'walk'
  | 'train'
  | 'flight'
  | 'car'
  | 'bus'
  | 'ferry'
  | 'other'

export type BookingCategory = 'flight' | 'hotel' | 'car' | 'ticket' | 'other'

export type BookingStatus = 'confirmed' | 'pending' | 'not_booked' | 'cancelled'

export interface Trip {
  id: string
  user_id?: string
  title: string
  destination: string
  country_flag: string
  start_date: string // YYYY-MM-DD
  end_date: string // YYYY-MM-DD
  notes: string
  theme_color: ThemeAccent
  created_at?: string
}

export interface Booking {
  id: string
  user_id?: string
  trip_id: string
  category: BookingCategory
  status?: BookingStatus
  title: string
  reference_code: string
  booking_time: string // ISO or YYYY-MM-DD HH:mm
  location: string
  notes: string
  booking_url?: string | null
  file_path?: string | null
  file_name?: string | null
  preview_url?: string | null // local object/data URL for demo mode or R2 URL
  created_at?: string
}

export interface ItineraryItem {
  id: string
  user_id?: string
  trip_id: string
  day_number: number
  start_time: string // HH:mm
  place_name: string
  transport_mode: TransportMode
  notes: string
  latitude?: number | null
  longitude?: number | null
  booking_id?: string | null
  is_accommodation?: boolean | number
  sort_order?: number
  created_at?: string
}
