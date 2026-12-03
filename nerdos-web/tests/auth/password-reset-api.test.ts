import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ post: vi.fn(), parseApiError: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ apiClient: { post: mocks.post }, parseApiError: mocks.parseApiError }))

import { requestPasswordReset, resetPassword } from "../../src/features/auth/api/auth.api"

describe("password reset API", () => {
  beforeEach(() => { vi.clearAllMocks() })

  it("requests a link using the centralized endpoint", async () => {
    mocks.post.mockReturnValue({ json: vi.fn().mockResolvedValue({ message: "Check your email." }) })
    await expect(requestPasswordReset({ email: "user@example.com" })).resolves.toEqual({ message: "Check your email." })
    expect(mocks.post).toHaveBeenCalledWith("api/v1/auth/forgot-password", { json: { email: "user@example.com" } })
  })

  it("sends the token and new password without an email or OTP code", async () => {
    mocks.post.mockReturnValue({ json: vi.fn().mockResolvedValue({ message: "Password reset." }) })
    await resetPassword({ token: "reset-token", newPassword: "valid-password" })
    expect(mocks.post).toHaveBeenCalledWith("api/v1/auth/reset-password", { json: { token: "reset-token", newPassword: "valid-password" } })
  })

  it("routes failures through the centralized error parser", async () => {
    const error = new Error("upstream")
    const normalized = new Error("normalized")
    mocks.post.mockReturnValue({ json: vi.fn().mockRejectedValue(error) })
    mocks.parseApiError.mockResolvedValue(normalized)
    await expect(resetPassword({ token: "bad", newPassword: "valid-password" })).rejects.toBe(normalized)
    expect(mocks.parseApiError).toHaveBeenCalledWith(error)
  })
})
