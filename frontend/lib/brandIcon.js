import { ImageResponse } from "next/og";

// Draws the MedFund mark (heartbeat line + green dot on brand blue) as a PNG.
// Made in code, so there are no image files to copy around.
// rounded: rounded corners (false for Android "maskable" and iPhone icons, which get cut to shape)
// mark: how big the heartbeat line is; smaller for maskable so Android's round crop never cuts it
export function brandIcon(size, { rounded = true, mark = 1 } = {}) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #1f76a8 0%, #145884 100%)",
          borderRadius: rounded ? size * 0.23 : 0,
        }}
      >
        <svg width={size * mark} height={size * mark} viewBox="0 0 100 100">
          <polyline
            points="20,51 39,51 46.5,31 55.5,69 62,51 80,51"
            fill="none"
            stroke="#fff"
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="80" cy="51" r="6.2" fill="#219a6f" stroke="#fff" strokeWidth="3.4" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}