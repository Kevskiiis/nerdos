// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter } from "react-router-dom"
import { ApiError } from "../../src/lib/api-client"

const mocks = vi.hoisted(() => ({ request: vi.fn(), reset: vi.fn(), token: "valid-token" as string | null, clear: vi.fn() }))
vi.mock("@/features/auth/api/auth.api", () => ({ requestPasswordReset: mocks.request, resetPassword: mocks.reset }))
vi.mock("@/features/auth/lib/reset-token", () => ({ getResetToken: () => mocks.token, clearResetToken: mocks.clear }))

import { ForgotPasswordPage } from "../../src/features/auth/pages/ForgotPasswordPage"
import { ResetPasswordPage } from "../../src/features/auth/pages/ResetPasswordPage"

function show(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter>{page}</MemoryRouter></QueryClientProvider>)
  return client
}

beforeEach(() => { vi.clearAllMocks(); mocks.token = "valid-token" })
afterEach(() => cleanup())

describe("forgot password screen", () => {
  it("validates email, shows generic confirmation and prevents immediate resends", async () => {
    mocks.request.mockResolvedValue({ message: "Done" })
    show(<ForgotPasswordPage />)
    const user = userEvent.setup()
    await user.click(screen.getByRole("button", { name: "Send reset link" }))
    expect(screen.getByText("Enter an email address.")).toBeTruthy()
    await user.type(screen.getByLabelText("Email"), "User@example.com")
    await user.click(screen.getByRole("button", { name: "Send reset link" }))
    await screen.findByRole("status")
    expect(screen.getByRole("status").textContent).toContain("If an account exists")
    expect((screen.getByRole("button", { name: /Send again in/ }) as HTMLButtonElement).disabled).toBe(true)
    expect(mocks.request).toHaveBeenCalledWith({ email: "user@example.com" })
  })
})

describe("reset password screen", () => {
  it("offers a new link if the token is missing", () => {
    mocks.token = null
    show(<ResetPasswordPage />)
    expect(screen.getByRole("link", { name: "Request a new link" })).toBeTruthy()
  })

  it("validates the password and clears session state after success", async () => {
    mocks.reset.mockResolvedValue({ message: "Password reset." })
    const client = show(<ResetPasswordPage />)
    client.setQueryData(["auth", "session"], true)
    const user = userEvent.setup()
    const input = screen.getByLabelText("New password")
    await user.type(input, "short")
    await user.click(screen.getByRole("button", { name: "Reset password" }))
    expect(screen.getByText("Password must be at least 12 characters.")).toBeTruthy()
    await user.clear(input)
    await user.type(input, "valid-password")
    await user.click(screen.getByRole("button", { name: "Reset password" }))
    await screen.findByRole("heading", { name: "Password reset" })
    expect(mocks.reset).toHaveBeenCalledWith({ token: "valid-token", newPassword: "valid-password" })
    expect(mocks.clear).toHaveBeenCalled()
    expect(client.getQueryData(["auth", "session"])).toBe(false)
  })

  it("offers a new link when the server rejects the token", async () => {
    mocks.reset.mockRejectedValue(new ApiError({ status: 400, code: "INVALID_OR_EXPIRED_CODE", message: "Invalid token" }))
    show(<ResetPasswordPage />)
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "valid-password" } })
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }))
    await waitFor(() => expect(screen.getByRole("link", { name: "Request a new link" })).toBeTruthy())
    expect(mocks.clear).toHaveBeenCalled()
  })
})
