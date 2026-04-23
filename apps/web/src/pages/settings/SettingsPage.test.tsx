import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import SettingsPage from "./SettingsPage";

vi.mock("@/lib/api", () => ({
  tenantsApi: {
    getCurrent: vi.fn().mockResolvedValue({
      name: "Acme Corp",
      legalName: "Acme Corporation LLC",
      supportEmail: "support@acme.com",
      supportPhone: "+1-555-0100",
      websiteUrl: "https://acme.com",
      publicAppBaseUrl: "https://app.acme.com",
      signingRedirectBaseUrl: "https://sign.acme.com",
      allowedSigningRedirectOrigin: "https://sign.acme.com",
      defaultSigningPathTemplate: "/esign/envelope/{redirectToken}",
      defaultLocale: "en-US",
      defaultTimezone: "UTC",
      dateFormat: "MM/DD/YYYY",
      emailReplyTo: "reply@acme.com",
    }),
    update: vi.fn(),
  },
}));

vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

describe("SettingsPage", () => {
  it("renders signing redirect settings fields", async () => {
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <SettingsPage />
      </QueryClientProvider>,
    );

    expect(
      await screen.findByLabelText("Public App Base URL"),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Signing Redirect Base URL"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Allowed Signing Origin")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Default Signing Path Template"),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("https://app.acme.com"),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("/esign/envelope/{redirectToken}"),
    ).toBeInTheDocument();
  });
});
