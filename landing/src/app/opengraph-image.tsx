import { ImageResponse } from "next/og";

// Link preview (WhatsApp, Slack, social) until the client supplies a real logo.
export const alt = "Watch Bidder — Luxury Watch Marketplace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0F172A",
          color: "#FFFFFF",
        }}
      >
        <div
          style={{
            width: 140,
            height: 140,
            borderRadius: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#2984FF",
            fontSize: 90,
            fontWeight: 800,
          }}
        >
          W
        </div>
        <div style={{ marginTop: 40, fontSize: 76, fontWeight: 800 }}>
          Watch Bidder
        </div>
        <div style={{ marginTop: 12, fontSize: 34, color: "#94A3B8" }}>
          Luxury watch marketplace
        </div>
      </div>
    ),
    size,
  );
}
