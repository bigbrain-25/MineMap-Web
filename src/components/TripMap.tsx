import {
  GeoJSONSource,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  type StyleSpecification,
} from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ItineraryItem } from '../types/minemap'

interface TripMapProps {
  items: ItineraryItem[]
  focusedItemId: string | null
  onSelectItem: (itemId: string) => void
}

const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'

const OSM_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
}

export function TripMap({ items, focusedItemId, onSelectItem }: TripMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Marker[]>([])
  const [useOsmFallback, setUseOsmFallback] = useState(false)

  const geoItems = useMemo(
    () =>
      items.filter(
        (item) => typeof item.latitude === 'number' && typeof item.longitude === 'number',
      ),
    [items],
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container || mapRef.current) return

    const initialCenter: [number, number] =
      geoItems.length > 0
        ? [geoItems[0].longitude as number, geoItems[0].latitude as number]
        : [135.7681, 35.0116]

    const map = new MapLibreMap({
      container,
      style: useOsmFallback ? OSM_RASTER_STYLE : OPENFREEMAP_STYLE,
      center: initialCenter,
      zoom: geoItems.length > 0 ? 11 : 4,
    })

    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')

    let switchedToFallback = useOsmFallback
    map.on('error', () => {
      if (!switchedToFallback) {
        switchedToFallback = true
        setUseOsmFallback(true)
        map.setStyle(OSM_RASTER_STYLE)
      }
    })

    map.on('load', () => {
      map.resize()
    })

    const resizeObserver = new ResizeObserver(() => {
      map.resize()
    })
    resizeObserver.observe(container)

    mapRef.current = map

    return () => {
      resizeObserver.disconnect()
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 切換底圖樣式
  const handleToggleBaseMap = () => {
    const next = !useOsmFallback
    setUseOsmFallback(next)
    if (mapRef.current) {
      mapRef.current.setStyle(next ? OSM_RASTER_STYLE : OPENFREEMAP_STYLE)
    }
  }

  // 更新 DOM 標記與路線（標記不依賴 style.load，確保永遠可見）
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []

    geoItems.forEach((item, index) => {
      const isFocused = item.id === focusedItemId
      const el = document.createElement('button')
      el.type = 'button'
      el.textContent = String(index + 1)
      el.style.width = isFocused ? '36px' : '30px'
      el.style.height = isFocused ? '36px' : '30px'
      el.style.borderRadius = '9999px'
      el.style.border = '3px solid #3E3A39'
      el.style.backgroundColor = isFocused ? '#F2A497' : '#F6D27A'
      el.style.color = '#3E3A39'
      el.style.fontWeight = '700'
      el.style.fontSize = '13px'
      el.style.boxShadow = '2px 2px 0px #3E3A39'
      el.style.cursor = 'pointer'

      el.addEventListener('click', () => {
        onSelectItem(item.id)
      })

      const popup = new Popup({ offset: 18 }).setHTML(
        `<div style="font-family: Huninn, sans-serif; color: var(--ehon-ink); padding: 2px 4px;">
          <strong>${item.start_time} ${item.place_name}</strong>
        </div>`,
      )

      const marker = new Marker({ element: el })
        .setLngLat([item.longitude as number, item.latitude as number])
        .setPopup(popup)
        .addTo(map)

      markersRef.current.push(marker)
    })

    const drawRouteLayer = () => {
      const coordinates = geoItems.map((i) => [i.longitude as number, i.latitude as number])
      const routeGeoJson = {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'LineString' as const,
          coordinates,
        },
      }

      if (map.getSource('day-route')) {
        ;(map.getSource('day-route') as GeoJSONSource).setData(routeGeoJson)
      } else if (map.isStyleLoaded()) {
        map.addSource('day-route', {
          type: 'geojson',
          data: routeGeoJson,
        })
        map.addLayer({
          id: 'day-route-line',
          type: 'line',
          source: 'day-route',
          paint: {
            'line-color': '#3E3A39',
            'line-width': 3,
            'line-dasharray': [2, 2],
          },
        })
      }
    }

    if (map.isStyleLoaded()) {
      drawRouteLayer()
    } else {
      map.once('styledata', drawRouteLayer)
    }

    if (geoItems.length === 1) {
      map.flyTo({
        center: [geoItems[0].longitude as number, geoItems[0].latitude as number],
        zoom: 12.5,
        duration: 650,
      })
    } else if (geoItems.length > 1 && !focusedItemId) {
      const bounds = new LngLatBounds()
      geoItems.forEach((item) => {
        bounds.extend([item.longitude as number, item.latitude as number])
      })
      map.fitBounds(bounds, { padding: 48, maxZoom: 13.5, duration: 650 })
    }
  }, [geoItems, focusedItemId, onSelectItem, useOsmFallback])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !focusedItemId) return
    const target = geoItems.find((i) => i.id === focusedItemId)
    if (target) {
      map.flyTo({
        center: [target.longitude as number, target.latitude as number],
        zoom: 13.5,
        duration: 600,
      })
    }
  }, [focusedItemId, geoItems])

  return (
    <div className="ehon-card overflow-hidden">
      <div className="px-4 py-2.5 border-b-[3px] border-[var(--ehon-border)] bg-[#A8D3E6] flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-[var(--ehon-pill-ink)] truncate">
          路線地圖（{geoItems.length} 個已定位景點）
        </span>
        <button
          type="button"
          onClick={handleToggleBaseMap}
          className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--ehon-surface)] text-[var(--ehon-ink)] border-2 border-[var(--ehon-border)] hover:bg-[#F6D27A] hover:text-[var(--ehon-pill-ink)] cursor-pointer shrink-0"
        >
          {useOsmFallback ? 'OSM 標準圖磚' : 'OpenFreeMap 圖磚'}
        </button>
      </div>
      <div
        ref={containerRef}
        className="w-full h-[58dvh] min-h-[340px] lg:h-[calc(100vh-14rem)] lg:min-h-[420px] lg:max-h-[680px] bg-[var(--ehon-bg)]"
      />
    </div>
  )
}
