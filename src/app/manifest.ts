import type { MetadataRoute } from "next";

/** Lets Tonia add the app to her phone's home screen (opens full screen, without the browser bar). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tonia · Allenamento & Alimentazione",
    short_name: "Tonia",
    description: "Schede di allenamento e piani alimentari",
    start_url: "/",
    display: "standalone",
    background_color: "#f8faf8",
    theme_color: "#f8faf8",
    lang: "it",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
