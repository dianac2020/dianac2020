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
          background: "#020817",
          color: "#F8FAFC",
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
            opacity: 0.22,
            background:
              "radial-gradient(circle at 78% 20%, rgba(14,165,233,0.35) 0%, rgba(14,165,233,0) 38%), radial-gradient(circle at 20% 80%, rgba(59,130,246,0.22) 0%, rgba(59,130,246,0) 42%)",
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
                background: "rgba(248,250,252,0.1)",
                border: "1px solid rgba(248,250,252,0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 28,
                letterSpacing: 1,
              }}
            >
              MT
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.05 }}>
                Appmototool
              </div>
              <div
                style={{
                  marginTop: 10,
                  fontSize: 22,
                  opacity: 0.92,
                  lineHeight: 1.35,
                  maxWidth: 900,
                }}
              >
                Aplicación para la vinculación de comercios, registro de ventas y captura de evidencias con GPS para el flujo de comercialización.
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
                maxWidth: 820,
              }}
            >
              {[
                "Comercios",
                "Ventas",
                "Evidencias GPS",
                "Aprobaciones",
              ].map((label) => (
                <div
                  key={label}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 999,
                    background: "rgba(15,23,42,0.55)",
                    border: "1px solid rgba(248,250,252,0.14)",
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
                opacity: 0.92,
                padding: "10px 14px",
                borderRadius: 14,
                background: "rgba(2,132,199,0.18)",
                border: "1px solid rgba(56,189,248,0.24)",
                color: "#38BDF8",
              }}
            >
              MT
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
