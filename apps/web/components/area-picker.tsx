"use client"

import { useEffect, useRef, useState, type PointerEvent } from "react"
import { Scan, X } from "lucide-react"
import type { Map } from "maplibre-gl"

export type Bounds = [number, number, number, number]
type Point = [number, number]
type Drag = { start: Point; end: Point }

export function AreaPicker({
  map,
  bounds,
  select,
}: {
  map: Map
  bounds?: Bounds
  select: (bounds: Bounds | null) => void
}) {
  const [drawing, setDrawing] = useState(false)
  const [drag, setDrag] = useState<Drag>()
  const surface = useRef<HTMLDivElement>(null)
  const polygon = useRef<SVGPolygonElement>(null)
  const pressed = useRef<number | undefined>(undefined)
  function cancel() {
    setDrawing(false)
    setDrag(undefined)
    pressed.current = undefined
  }
  useEffect(() => {
    if (!drawing) return
    // A tap synthesizes a click after the overlay closes. Keep it off the listing below.
    const layer = surface.current
    const suppressClick = (e: TouchEvent) => e.preventDefault()
    layer?.addEventListener("touchstart", suppressClick, { passive: false })
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel()
    }
    window.addEventListener("keydown", escape)
    return () => {
      layer?.removeEventListener("touchstart", suppressClick)
      window.removeEventListener("keydown", escape)
    }
  }, [drawing])
  useEffect(() => {
    if (!bounds) return
    const [w, s, e, n] = bounds
    const refresh = () => {
      const corners: Point[] = [
        [w, n],
        [e, n],
        [e, s],
        [w, s],
      ]
      polygon.current?.setAttribute(
        "points",
        corners
          .map((c) => {
            const p = map.project(c)
            return p.x + "," + p.y
          })
          .join(" ")
      )
    }
    refresh()
    map.on("move", refresh)
    return () => {
      map.off("move", refresh)
    }
  }, [map, bounds, drawing])
  function point(e: PointerEvent<HTMLDivElement>): Point {
    const r = e.currentTarget.getBoundingClientRect()
    return [
      Math.max(0, Math.min(r.width, e.clientX - r.left)),
      Math.max(0, Math.min(r.height, e.clientY - r.top)),
    ]
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    if (!drag || pressed.current !== e.pointerId) return
    const { start } = drag
    const end = point(e)
    pressed.current = undefined
    if (Math.abs(start[0] - end[0]) < 9 || Math.abs(start[1] - end[1]) < 9)
      return
    const a = map.unproject(start),
      b = map.unproject(end)
    cancel()
    select([
      Math.min(a.lng, b.lng),
      Math.min(a.lat, b.lat),
      Math.max(a.lng, b.lng),
      Math.max(a.lat, b.lat),
    ])
  }
  return (
    <>
      {bounds && !drawing && (
        <svg className="selectedBounds" aria-hidden="true">
          <polygon ref={polygon} />
        </svg>
      )}
      {drawing && (
        <div
          ref={surface}
          className="drawSurface"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            const end = point(e)
            pressed.current = e.pointerId
            setDrag({ start: drag?.start ?? end, end })
          }}
          onPointerMove={(e) => {
            if (!drag || !e.isPrimary) return
            const end = point(e)
            setDrag({ ...drag, end })
          }}
          onPointerUp={finish}
          onPointerCancel={cancel}
        >
          {drag && (
            <div
              className="drawBox"
              style={{
                left: Math.min(drag.start[0], drag.end[0]),
                top: Math.min(drag.start[1], drag.end[1]),
                width: Math.abs(drag.end[0] - drag.start[0]),
                height: Math.abs(drag.end[1] - drag.start[1]),
              }}
            />
          )}
        </div>
      )}
      <div className="drawControls">
        <button
          className="areaTrigger"
          aria-pressed={drawing}
          onClick={() => {
            if (drawing) {
              cancel()
              return
            }
            map.stop()
            map.jumpTo({ bearing: 0, pitch: 0 })
            setDrawing(true)
          }}
        >
          {drawing ? (
            <>
              <X size={16} />
              Cancel
            </>
          ) : (
            <>
              <Scan size={17} />
              {bounds ? "Redraw area" : "Analyze area"}
            </>
          )}
        </button>
        {bounds && !drawing && (
          <button aria-label="Clear area" onClick={() => select(null)}>
            <X size={17} />
          </button>
        )}
      </div>
      {drawing && (
        <div className="drawTip" role="status">
          {drag
            ? "Release or tap the opposite corner"
            : "Drag a box or tap two corners to search"}
        </div>
      )}
    </>
  )
}
