"use client"
import { caseNumber } from "@/lib/identity"
import { useEffect, useRef, useState } from "react"
import type { Map, Marker } from "maplibre-gl"
import { AreaPicker, type Bounds } from "./area-picker"
import type { Space } from "@/lib/types"
import { Plus, Minus, Maximize, Layers, Check } from "lucide-react"

export default function StreetMap({
  spaces,
  active,
  hover,
  onPick,
  bounds,
  select,
}: {
  spaces: Space[]
  active: string
  hover: string
  onPick: (id: string) => void
  bounds?: Bounds
  select: (b: Bounds | null) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Map>()
  const [failed, setFailed] = useState(false)
  const pins = useRef<Record<string, Marker>>({})
  const [detailed, setDetailed] = useState(false)
  const [layers, setLayers] = useState(false)
  function fit(m: Map, duration = 500) {
    m.fitBounds(
      [
        [-122.327, 47.6126],
        [-122.312, 47.624],
      ],
      {
        padding: { top: 75, bottom: 72, left: 48, right: 48 },
        maxZoom: 15.4,
        duration,
      }
    )
  }
  useEffect(() => {
    let unmounted = false,
      m: Map | undefined
    import("maplibre-gl")
      .then(({ Map }) => {
        if (unmounted || !host.current) return
        m = new Map({
          container: host.current,
          style: "https://tiles.openfreemap.org/styles/positron",
          center: [-122.3195, 47.6184],
          zoom: 14.5,
          attributionControl: { compact: true },
          maxZoom: 19,
          minZoom: 10,
        })
        m.on("error", () => {
          if (!m?.isStyleLoaded() && !m?.getStyle()?.layers?.length)
            setFailed(true)
        })
        m.on("style.load", () => {
          if (!m) return
          setFailed(false)
          if (m.getLayer("park")) {
            for (const [name, property, color] of [
              ["background", "background-color", "#eeeae3"],
              ["park", "fill-color", "#bcd6af"],
              ["landcover_wood", "fill-color", "#c7dcbb"],
              ["landuse_residential", "fill-color", "#efede6"],
              ["building", "fill-color", "#d9d6cb"],
              ["water", "fill-color", "#a4cedc"],
              ["highway_major_inner", "line-color", "#ffffff"],
              ["highway_minor", "line-color", "#ffffff"],
            ] as const) {
              if (m.getLayer(name)) m.setPaintProperty(name, property, color)
            }
          }
        })
        fit(m, 0)
        setMap(m)
      })
      .catch(() => setFailed(true))
    return () => {
      unmounted = true
      m?.remove()
    }
  }, [])
  useEffect(() => {
    if (!map) return
    let cancelled = false
    import("maplibre-gl").then(({ Marker }) => {
      if (cancelled) return
      for (const p of spaces) {
        const el = document.createElement("button")
        el.className = "pin"
        el.dataset.space = p.id
        el.setAttribute("aria-label", p.address)
        const dot = document.createElement("span")
        dot.textContent = "#" + caseNumber(p.id)
        if (p.flag) dot.classList.add("marked")
        el.appendChild(dot)
        const preview = document.createElement("div")
        preview.className = "pinPreview"
        const address = document.createElement("strong")
        address.textContent =
          p.address +
          (p.size
            ? " · " + p.size.toLocaleString("en-US") + " sf"
            : " · " + p.type)
        preview.append(address, document.createTextNode(p.headline))
        el.appendChild(preview)
        el.onclick = () => onPick(p.id)
        pins.current[p.id] = new Marker({ element: el, anchor: "bottom" })
          .setLngLat([p.lng, p.lat])
          .addTo(map)
      }
    })
    return () => {
      cancelled = true
      Object.values(pins.current).forEach((p) => p.remove())
      pins.current = {}
    }
  }, [map, spaces, onPick])
  useEffect(() => {
    if (!map) return
    const frame = requestAnimationFrame(() => {
      for (const [id, p] of Object.entries(pins.current)) {
        p.getElement().classList.toggle("lit", id === (hover || active))
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [map, active, hover, spaces])
  const selected = spaces.find((s) => s.id === active)
  const lng = selected?.lng,
    lat = selected?.lat
  useEffect(() => {
    if (map && lng !== undefined && lat !== undefined)
      map.flyTo({
        center: [lng, lat],
        zoom: 16.35,
        duration: 700,
      })
    else if (map && bounds) {
      const [w, s, e, n] = bounds
      map.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        {
          padding: { left: 52, right: 52, top: 96, bottom: 88 },
          maxZoom: 17,
          duration: 450,
        }
      )
    } else if (map) fit(map)
  }, [map, lng, lat, bounds])
  return (
    <div className="mapWrap">
      <div ref={host} className="canvas" />
      {failed && (
        <div className="maperror">
          Map unavailable. Browse the listings in the list view.
        </div>
      )}
      {map && <AreaPicker map={map} bounds={bounds} select={select} />}
      <div className="tools">
        <button title="Fit neighborhood" onClick={() => map && fit(map)}>
          <Maximize />
        </button>
        <div>
          <button title="Zoom in" onClick={() => map?.zoomIn()}>
            <Plus />
          </button>
          <button title="Zoom out" onClick={() => map?.zoomOut()}>
            <Minus />
          </button>
        </div>
      </div>
      <div className="layerbox">
        {layers && (
          <div className="choices">
            {["Light", "Detailed"].map((name, i) => (
              <button
                key={name}
                onClick={() => {
                  setDetailed(!!i)
                  map?.setStyle(
                    "https://tiles.openfreemap.org/styles/" +
                      (i ? "liberty" : "positron")
                  )
                  setLayers(false)
                }}
              >
                {name}
                {!!i === detailed && <Check size={15} />}
              </button>
            ))}
          </div>
        )}
        <button className="layer" onClick={() => setLayers(!layers)}>
          <Layers size={17} /> Map style
        </button>
      </div>
    </div>
  )
}
