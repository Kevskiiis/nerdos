import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthCardLayout } from "@/features/auth/components/AuthCardLayout"
import { requestPasswordReset } from "@/features/auth/api/auth.api"
import { forgotPasswordFormSchema } from "@/features/auth/lib/auth.schemas"
import { ApiError, parseApiError } from "@/lib/api-client"

/** Lets a user request a password reset link without revealing account existence. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [emailError, setEmailError] = useState("")
  const [error, setError] = useState<ApiError | null>(null)
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [deadline, setDeadline] = useState(0)
  const [now, setNow] = useState(0)
  const inFlight = useRef(false)
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000))

  useEffect(() => {
    if (!deadline || deadline <= Date.now()) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [deadline])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current || remaining > 0) return
    const result = forgotPasswordFormSchema.safeParse({ email })
    if (!result.success) {
      setEmailError(result.error.flatten().fieldErrors.email?.[0] ?? "Enter a valid email address.")
      return
    }
    inFlight.current = true
    setSending(true)
    setEmailError("")
    setError(null)
    try {
      await requestPasswordReset(result.data)
      setEmail(result.data.email)
      setSent(true)
      const time = Date.now()
      setNow(time)
      setDeadline(time + 60_000)
    } catch (caught) {
      setError(await parseApiError(caught))
    } finally {
      inFlight.current = false
      setSending(false)
    }
  }

  const message = error?.code === "RATE_LIMITED" ? "Too many requests. Please wait a few minutes and try again." : error?.code === "NETWORK_ERROR" ? "We couldn't connect. Check your internet connection and try again." : "We couldn't send a reset link right now. Please try again."
  return <AuthCardLayout centeredHeader title="Reset your password" description="Enter your email and we’ll help you get back to learning." footer={<>Remember your password? <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">Sign in</Link></>}>
    {error && <Alert variant="destructive"><AlertDescription>{message}</AlertDescription></Alert>}
    {sent && <p role="status" className="text-sm text-muted-foreground">If an account exists for that email, we’ve sent a password reset link. Check your inbox and spam folder.</p>}
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="reset-request-email">Email</Label>
        <Input id="reset-request-email" type="email" className="h-11 rounded-lg text-base" autoComplete="email" inputMode="email" maxLength={254} required value={email} onChange={(event) => { setEmail(event.target.value); setEmailError("") }} aria-invalid={Boolean(emailError)} aria-describedby={emailError ? "reset-request-email-error" : undefined} />
        {emailError && <p id="reset-request-email-error" className="text-sm text-destructive">{emailError}</p>}
      </div>
      <Button type="submit" className="min-h-11 w-full rounded-lg" disabled={sending || remaining > 0}>{sending ? "Sending…" : remaining > 0 ? `Send again in ${remaining}s` : sent ? "Resend reset link" : "Send reset link"}</Button>
    </form>
  </AuthCardLayout>
}
