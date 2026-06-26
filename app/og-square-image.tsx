import { ImageResponse } from "next/og";

export const runtime = "edge";

export const size = {
  width: 400,
  height: 400,
};

export const contentType = "image/png";

export default function OgSquareImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          background: "#020817",
          color: "#F8FAFC",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.24,
            background:
              "radial-gradient(circle at 78% 20%, rgba(14,165,233,0.34) 0%, rgba(14,165,233,0) 36%), radial-gradient(circle at 20% 80%, rgba(59,130,246,0.22) 0%, rgba(59,130,246,0) 42%)",
          }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            gap: 24,
          }}
        >
          <div
            style={{
              width: 164,
              height: 164,
              borderRadius: 36,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(248,250,252,0.1)",
              border: "1px solid rgba(248,250,252,0.18)",
              fontSize: 68,
              fontWeight: 800,
              letterSpacing: -2,
            }}
          >
            MT
          </div>

          <div
            style={{
              fontSize: 48,
              fontWeight: 800,
              letterSpacing: -1.5,
              lineHeight: 1,
            }}
          >
            Appmototool
          </div>
        </div>
      </div>
    ),
    {
      width: 400,
      height: 400,
    },
  );
}
