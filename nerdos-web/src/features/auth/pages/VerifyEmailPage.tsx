import { useEffect, useRef, useState, type FormEvent } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { AuthCardLayout } from "@/features/auth/components/AuthCardLayout"
import { resendVerification, verifyEmail } from "@/features/auth/api/auth.api"
import { resendVerificationFormSchema, verifyEmailFormSchema } from "@/features/auth/lib/auth.schemas"
import { ApiError, parseApiError } from "@/lib/api-client"

type VerificationFlow = "signup" | "login"
type VerificationLocationState = { email?: unknown; flow?: unknown } | null
type VerificationStage = "request" | "verify"

function friendlyError(error: ApiError): string {
  switch (error.code) {
    case "INVALID_OR_EXPIRED_CODE": return "That code is invalid or has expired. Please try again or request a new code."
    case "RATE_LIMITED": return "Too many attempts. Please wait a few minutes and try again."
    case "SERVICE_UNAVAILABLE": return "Verification is temporarily unavailable. Please try again shortly."
    case "NETWORK_ERROR": return "We couldn't connect. Check your internet connection and try again."
    case "REQUEST_TIMEOUT": return "The request took too long. Please try again."
    default: return "We couldn't complete your request. Please try again."
  }
}

function getKnownFlow(state: VerificationLocationState): VerificationFlow | null {
  if (typeof state?.email !== "string") return null
  return state.flow === "signup" || state.flow === "login" ? state.flow : null
}

/** Verifies an email address after a code is requested or supplied by a known auth flow. */
export function VerifyEmailPage() {
  const location = useLocation()
  const state = location.state as VerificationLocationState
  const knownFlow = getKnownFlow(state)
  const initialEmail = knownFlow && typeof state?.email === "string" ? state.email : ""
  const [email, setEmail] = useState(initialEmail)
  const [stage, setStage] = useState<VerificationStage>(knownFlow ? "verify" : "request")
  const [code, setCode] = useState("")
  const [emailError, setEmailError] = useState("")
  const [codeError, setCodeError] = useState("")
  const [error, setError] = useState<ApiError | null>(null)
  const [confirmation, setConfirmation] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [now, setNow] = useState(0)
  const otpRef = useRef<HTMLInputElement>(null)
  const inFlight = useRef(false)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000))
  const invalidCode = Boolean(codeError || error?.code === "INVALID_OR_EXPIRED_CODE")

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [cooldownUntil])

  useEffect(() => {
    if (stage === "verify") otpRef.current?.focus()
  }, [stage])

  function beginCooldown() {
    const time = Date.now()
    setNow(time)
    setCooldownUntil(time + 60_000)
  }

  async function requestCode() {
    if (inFlight.current || remaining > 0) return
    const result = resendVerificationFormSchema.safeParse({ email })
    if (!result.success) {
      setEmailError(result.error.flatten().fieldErrors.email?.[0] ?? "Enter a valid email address.")
      return
    }

    inFlight.current = true
    setResending(true)
    setError(null)
    setConfirmation("")
    setEmailError("")
    try {
      await resendVerification(result.data)
      setEmail(result.data.email)
      setStage("verify")
      setConfirmation(
        knownFlow
          ? "A new verification code has been sent."
          : "If an account exists for that email, a verification code has been sent.",
      )
      beginCooldown()
    } catch (caught) {
      setError(await parseApiError(caught))
    } finally {
      inFlight.current = false
      setResending(false)
    }
  }

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await requestCode()
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const result = verifyEmailFormSchema.safeParse({ email, code })
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors
      setEmailError(fields.email?.[0] ?? "")
      setCodeError(fields.code?.[0] ?? "")
      return
    }

    inFlight.current = true
    setSubmitting(true)
    setError(null)
    try {
      const user = await verifyEmail(result.data)
      queryClient.setQueryData(["auth", "user"], user)
      queryClient.setQueryData(["auth", "session"], true)
      await navigate("/dashboard", { replace: true })
    } catch (caught) {
      const apiError = await parseApiError(caught)
      setError(apiError)
      if (apiError.code === "INVALID_OR_EXPIRED_CODE") {
        setCode("")
        otpRef.current?.focus()
      }
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  const isKnownSignup = knownFlow === "signup"
  const title = stage === "request" ? "Verify your email" : "Check your email"
  const description = stage === "request"
    ? "Enter your email and we’ll send a verification code."
    : isKnownSignup
      ? <>
          <span>We sent a verification code to:</span>
          <span className="mt-1 block break-all font-medium text-foreground">{email}</span>
        </>
      : <>Enter the 6-digit verification code sent to <strong className="break-all text-foreground">{email}</strong>.</>

  return <AuthCardLayout title={title} description={description} footer={<>Already verified? <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">Sign in</Link></>}>
    {error && <Alert variant="destructive" className="motion-feedback"><AlertDescription>{friendlyError(error)}</AlertDescription></Alert>}
    {confirmation && <p role="status" className="motion-feedback text-sm text-muted-foreground">{confirmation}</p>}

    {stage === "request" ? <form onSubmit={handleRequest} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="verify-email">Email</Label>
        <Input id="verify-email" type="email" className="h-11 rounded-lg text-base" autoComplete="email" inputMode="email" autoCapitalize="none" maxLength={254} value={email} onChange={(event) => { setEmail(event.target.value); setEmailError(""); setError(null) }} aria-invalid={Boolean(emailError)} aria-describedby={emailError ? "verify-email-error" : undefined} />
        {emailError && <p id="verify-email-error" className="text-sm text-destructive">{emailError}</p>}
      </div>
      <Button type="submit" className="min-h-11 w-full rounded-lg" disabled={resending || remaining > 0}>{resending ? "Sending…" : "Send verification email"}</Button>
    </form> : <>
      <form onSubmit={handleVerify} noValidate className="space-y-5">
        <div className="space-y-2">
          <InputOTP ref={otpRef} id="verification-code" aria-label="Verification code" maxLength={6} pattern={REGEXP_ONLY_DIGITS} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(value) => { setCode(value); setCodeError(""); setError(null) }} aria-invalid={invalidCode} aria-describedby={codeError ? "verification-code-error" : undefined} containerClassName="w-full">
            <InputOTPGroup className="w-full justify-center">
              {Array.from({ length: 6 }, (_, index) => <InputOTPSlot key={index} index={index} aria-invalid={invalidCode} className="h-12 w-10 text-lg sm:h-14 sm:w-12 sm:text-xl" />)}
            </InputOTPGroup>
          </InputOTP>
          {codeError && <p id="verification-code-error" className="text-sm text-destructive">{codeError}</p>}
        </div>
        <Button type="submit" className="min-h-11 w-full rounded-lg" disabled={submitting || resending || code.length < 6}>{submitting ? "Verifying…" : "Verify email"}</Button>
      </form>
      <div className="text-center text-sm text-muted-foreground">Didn't receive a code? <button type="button" className="min-h-11 font-medium text-primary underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-60" disabled={remaining > 0 || resending || submitting} onClick={requestCode}>{remaining > 0 ? `Resend code in ${remaining}s` : resending ? "Sending…" : "Resend code"}</button></div>
    </>}
  </AuthCardLayout>
}
