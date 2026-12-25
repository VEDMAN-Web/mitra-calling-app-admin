import type { MetadataRoute } from "next";

// Lets the panel be added to a phone's home screen and open without the browser bar.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Crush Call Admin",
    short_name: "Crush Call Admin",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F4F4FB",
    theme_color: "#F4F4FB",
    icons: [{ src: "/admin-icon-512.png", sizes: "512x512", type: "image/png" }],
  };
}
