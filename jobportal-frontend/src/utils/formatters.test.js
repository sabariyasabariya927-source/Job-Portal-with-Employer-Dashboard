import { render, screen } from "@testing-library/react";
import { extractErrorMessage, formatDate, getStatusBadgeStyle } from "./formatters";
import InlineBanner from "../components/InlineBanner";

describe("formatters utility", () => {
  test("formats valid ISO dates and handles missing/invalid dates", () => {
    expect(formatDate(null)).toBe("Not available");
    expect(formatDate("not-a-date")).toBe("Not available");
    expect(formatDate("2026-05-15T10:30:00")).toContain("2026");
  });

  test("maps all application statuses to distinct badge colors", () => {
    expect(getStatusBadgeStyle("Applied").color).toBe("#3157a4");
    expect(getStatusBadgeStyle("Under Review").color).toBe("#856404");
    expect(getStatusBadgeStyle("Shortlisted").color).toBe("#0369a1");
    expect(getStatusBadgeStyle("Selected").color).toBe("#146c43");
    expect(getStatusBadgeStyle("Rejected").color).toBe("#842029");
    expect(getStatusBadgeStyle("rejected").color).toBe("#842029");
  });

  test("extracts JSON message, string body, timeout, and fallback errors", () => {
    expect(extractErrorMessage({ response: { data: { message: "Bad status" } } }, "Fallback")).toBe("Bad status");
    expect(extractErrorMessage({ response: { data: "Plain error" } }, "Fallback")).toBe("Plain error");
    expect(extractErrorMessage({ code: "ECONNABORTED" }, "Fallback")).toMatch(/too long/i);
    expect(extractErrorMessage({}, "Fallback")).toBe("Fallback");
  });
});

describe("InlineBanner", () => {
  test("renders alert role for error banner and status role for success", () => {
    const { rerender } = render(<InlineBanner banner={{ type: "error", text: "Boom" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Boom");

    rerender(<InlineBanner banner={{ type: "success", text: "Saved" }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
  });
});
