import "@workspace/ui/globals.css"
import "@fontsource-variable/inter"
import "@fontsource-variable/fraunces"
import "@fontsource-variable/fraunces/wght-italic.css"
import { brandName, description } from "@/lib/identity"
import "@fontsource/ibm-plex-mono/500.css"
import "maplibre-gl/dist/maplibre-gl.css"
import "./storefront.css"

const title = brandName + " · Capitol Hill, Seattle"
export const metadata = {
  title,
  description,
  applicationName: brandName,
  openGraph: { title, description, siteName: brandName, type: "website" },
  twitter: { card: "summary", title, description },
}
export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
