import { afterEach, describe, expect, it, vi } from "vitest"
import { forgotPasswordFormSchema, resetPasswordFormSchema } from "../../src/features/auth/lib/auth.schemas"

describe("password reset validation", () => {
  it("normalizes valid email and rejects invalid addresses", () => {
    expect(forgotPasswordFormSchema.parse({ email: " User@Example.com " }).email).toBe("user@example.com")
    expect(forgotPasswordFormSchema.safeParse({ email: "not-an-email" }).success).toBe(false)
  })

  it("requires a token and a password that satisfies signup rules", () => {
    expect(resetPasswordFormSchema.safeParse({ token: "", newPassword: "valid-password" }).success).toBe(false)
    expect(resetPasswordFormSchema.safeParse({ token: "token", newPassword: "short" }).success).toBe(false)
    expect(resetPasswordFormSchema.safeParse({ token: "token", newPassword: "valid-password" }).success).toBe(true)
  })
})

describe("reset token handling", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

  it("keeps a token in memory and removes it from browser history", async () => {
    const replaceState = vi.fn()
    vi.stubGlobal("window", { location: { href: "https://app.example/reset-password?token=secret&other=value" }, history: { state: { key: "x" }, replaceState } })
    const token = await import("../../src/features/auth/lib/reset-token")
    expect(token.getResetToken()).toBe("secret")
    expect(replaceState).toHaveBeenCalledWith({ key: "x" }, "", "/reset-password?other=value")
    token.clearResetToken()
    expect(token.getResetToken()).toBeNull()
  })

  it("rejects a redirect containing an error even if it also contains a token", async () => {
    const replaceState = vi.fn()
    vi.stubGlobal("window", { location: { href: "https://app.example/reset-password?error=INVALID_TOKEN&token=secret" }, history: { state: null, replaceState } })
    const token = await import("../../src/features/auth/lib/reset-token")
    expect(token.getResetToken()).toBeNull()
    expect(replaceState).toHaveBeenCalledWith(null, "", "/reset-password")
  })
})
