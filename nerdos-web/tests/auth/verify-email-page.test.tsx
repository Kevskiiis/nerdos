// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter, Route, Routes } from "react-router-dom"

const mocks = vi.hoisted(() => ({ resend: vi.fn(), verify: vi.fn() }))

vi.mock("@/features/auth/api/auth.api", () => ({
  resendVerification: mocks.resend,
  verifyEmail: mocks.verify,
}))

import { VerifyEmailPage } from "../../src/features/auth/pages/VerifyEmailPage"

type EntryState = { email?: string; flow?: "signup" | "login" }

function show(state?: EntryState) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: "/verify-email", state }]}>
        <Routes>
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/dashboard" element={<p>Dashboard</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

beforeEach(() => { vi.clearAllMocks() })
afterEach(() => cleanup())

describe("email verification screen", () => {
  it("requires an email request before showing the OTP field on a direct visit", async () => {
    mocks.resend.mockResolvedValue({ message: "Done" })
    show()
    const user = userEvent.setup()

    expect(screen.queryByLabelText("Verification code")).toBeNull()
    await user.click(screen.getByRole("button", { name: "Send verification email" }))
    expect(screen.getByText("Enter an email address.")).toBeTruthy()

    await user.type(screen.getByLabelText("Email"), " User@Example.com ")
    await user.click(screen.getByRole("button", { name: "Send verification email" }))

    await screen.findByRole("status")
    expect(screen.getByRole("status").textContent).toContain("If an account exists")
    expect(screen.getByLabelText("Verification code")).toBeTruthy()
    expect(screen.queryByLabelText("Email")).toBeNull()
    expect(mocks.resend).toHaveBeenCalledWith({ email: "user@example.com" })
    expect((screen.getByRole("button", { name: /Resend code in \d+s/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("keeps the signup email fixed and confirms a resend without account-existence copy", async () => {
    mocks.resend.mockResolvedValue({ message: "Done" })
    show({ email: "new.user@example.com", flow: "signup" })
    const user = userEvent.setup()

    expect(screen.getByText("new.user@example.com")).toBeTruthy()
    expect(screen.getByLabelText("Verification code")).toBeTruthy()
    expect(screen.queryByText("Verification code")).toBeNull()
    expect(screen.queryByLabelText("Email")).toBeNull()
    expect(screen.queryByRole("button", { name: /different email/i })).toBeNull()
    await user.click(screen.getByRole("button", { name: "Resend code" }))

    await screen.findByRole("status")
    expect(screen.getByRole("status").textContent).toContain("A new verification code has been sent.")
    expect(screen.getByRole("status").textContent).not.toContain("If an account exists")
    expect(mocks.resend).toHaveBeenCalledWith({ email: "new.user@example.com" })
  })

  it("accepts a complete pasted OTP and verifies the known email", async () => {
    mocks.verify.mockResolvedValue({ id: "user-1", email: "new.user@example.com", emailVerified: true })
    const client = show({ email: "new.user@example.com", flow: "login" })
    const user = userEvent.setup()

    await user.click(screen.getByLabelText("Verification code"))
    await user.paste("123456")
    await user.click(screen.getByRole("button", { name: "Verify email" }))

    await screen.findByText("Dashboard")
    expect(mocks.verify).toHaveBeenCalledWith({ email: "new.user@example.com", code: "123456" })
    await waitFor(() => expect(client.getQueryData(["auth", "session"])).toBe(true))
  })
})
