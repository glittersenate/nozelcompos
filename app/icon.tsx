import { ImageResponse } from "next/server";

export const size = { width: 256, height: 256 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #1f3bff 0%, #5e8bff 100%)",
          borderRadius: "48px",
        }}
      >
        <div
          style={{
            fontSize: 170,
            fontWeight: 800,
            color: "#f5f7ff",
            textShadow: "0 10px 30px rgba(0,0,0,0.28)",
            fontFamily: "Inter, 'Helvetica Neue', Arial, sans-serif",
          }}
        >
          N
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
