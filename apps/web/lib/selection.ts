import { z } from "zod"
import type { Space } from "./types"

const coord = z.number().finite()
export const areaBounds = z
  .tuple([coord, coord, coord, coord])
  .refine(
    ([w, s, e, n]) =>
      w < e &&
      s < n &&
      w < -122.295 &&
      e > -122.34 &&
      s < 47.642 &&
      n > 47.606 &&
      e - w <= 0.05 &&
      n - s <= 0.04
  )
export type Bounds = z.infer<typeof areaBounds>
export const inside = ([w, s, e, n]: Bounds, p: Pick<Space, "lat" | "lng">) =>
  p.lng >= w && p.lng <= e && p.lat >= s && p.lat <= n
