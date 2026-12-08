import { ImageResponse } from "next/og";

// Placeholder mark until the client supplies a real logo. Same "W" tile as
// icon.svg, rendered as PNG because iOS ignores SVG home-screen icons.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#2984FF",
          color: "#FFFFFF",
          fontSize: 110,
          fontWeight: 800,
        }}
      >
        W
      </div>
    ),
    size,
  );
}
