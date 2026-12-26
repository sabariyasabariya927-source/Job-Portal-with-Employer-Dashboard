import React from "react";

const TONES = {
  success: {
    backgroundColor: "#e6f7ed",
    color: "#146c43",
    border: "1px solid #badbcc"
  },
  warning: {
    backgroundColor: "#fff8e1",
    color: "#7a5200",
    border: "1px solid #ffe69c"
  },
  error: {
    backgroundColor: "#fdecea",
    color: "#842029",
    border: "1px solid #f5c2c7"
  }
};

function InlineBanner({ banner, onDismiss }) {
  if (!banner || !banner.text) return null;
  const tone = TONES[banner.type] || TONES.warning;

  return (
    <div
      role={banner.type === "error" ? "alert" : "status"}
      style={{
        ...tone,
        padding: "12px 16px",
        borderRadius: "8px",
        marginBottom: "18px",
        fontSize: "14px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "12px",
        lineHeight: 1.45
      }}
    >
      <span>{banner.text}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          style={{
            border: "none",
            background: "transparent",
            cursor: "pointer",
            fontWeight: "bold",
            fontSize: "18px",
            lineHeight: 1,
            color: "inherit",
            padding: "0 4px"
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

export default InlineBanner;
