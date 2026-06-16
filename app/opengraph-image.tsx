import { ImageResponse } from "next/og";

export const runtime = "edge";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background:
            "linear-gradient(135deg, rgba(11,59,46,1) 0%, rgba(15,163,107,1) 100%)",
          color: "#ECFFF7",
          padding: 72,
          position: "relative",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.14,
            background:
              "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 55%)",
          }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 18,
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(236,255,247,0.22)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 28,
                letterSpacing: 1,
              }}
            >
              MF
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.05 }}>
                M&amp;F Fintech Platform
              </div>
              <div
                style={{
                  marginTop: 10,
                  fontSize: 22,
                  opacity: 0.92,
                  lineHeight: 1.35,
                  maxWidth: 860,
                }}
              >
                Onboarding de comercios, aprobaciones y registro de ventas con evidencia GPS
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 32,
            }}
          >
            <div
              style={{
                display: "flex",
                gap: 14,
                flexWrap: "wrap",
                maxWidth: 900,
              }}
            >
              {[
                "Comercios",
                "Aprobaciones",
                "Ventas",
                "Evidencias",
                "Roles y permisos",
              ].map((label) => (
                <div
                  key={label}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 999,
                    background: "rgba(0,0,0,0.14)",
                    border: "1px solid rgba(236,255,247,0.18)",
                    fontSize: 18,
                    opacity: 0.96,
                  }}
                >
                  {label}
                </div>
              ))}
            </div>

            <div
              style={{
                fontSize: 18,
                opacity: 0.85,
                padding: "10px 14px",
                borderRadius: 14,
                background: "rgba(0,0,0,0.12)",
                border: "1px solid rgba(236,255,247,0.16)",
              }}
            >
              demo-financiera
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}
