import type { MetadataRoute } from "next";

// Lets the panel be added to a phone's home screen and open without the browser bar.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Crush Call Admin",
    short_name: "Crush Call Admin",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F5F7FA",
    theme_color: "#ffffff",
    icons: [{ src: "/mitra-icon.png", sizes: "512x512", type: "image/png" }],
  };
}
