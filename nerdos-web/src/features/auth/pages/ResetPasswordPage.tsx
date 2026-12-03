import { useRef, useState, type FormEvent } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Eye, EyeOff } from "lucide-react"
import { Link } from "react-router-dom"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthCardLayout } from "@/features/auth/components/AuthCardLayout"
import { resetPassword } from "@/features/auth/api/auth.api"
import { resetPasswordFormSchema } from "@/features/auth/lib/auth.schemas"
import { clearResetToken, getResetToken } from "@/features/auth/lib/reset-token"
import { ApiError, parseApiError } from "@/lib/api-client"

/** Lets a user set a new password using an emailed reset link. */
export function ResetPasswordPage() {
  const [token, setToken] = useState(getResetToken)
  const [password, setPassword] = useState("")
  const [passwordError, setPasswordError] = useState("")
  const [error, setError] = useState<ApiError | null>(null)
  const [visible, setVisible] = useState(false)
  const [sending, setSending] = useState(false)
  const [complete, setComplete] = useState(false)
  const inFlight = useRef(false)
  const queryClient = useQueryClient()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const result = resetPasswordFormSchema.safeParse({ token, newPassword: password })
    if (!result.success) {
      setPasswordError(result.error.flatten().fieldErrors.newPassword?.[0] ?? "Enter a valid password.")
      return
    }
    inFlight.current = true
    setSending(true)
    setPasswordError("")
    setError(null)
    try {
      await resetPassword(result.data)
      clearResetToken()
      setToken(null)
      setPassword("")
      await queryClient.cancelQueries({ queryKey: ["auth", "session"] })
      queryClient.removeQueries({ queryKey: ["auth", "user"] })
      queryClient.setQueryData(["auth", "session"], false)
      setComplete(true)
    } catch (caught) {
      const parsed = await parseApiError(caught)
      setError(parsed)
      if (parsed.code === "INVALID_OR_EXPIRED_CODE") {
        clearResetToken()
        setToken(null)
      }
    } finally {
      inFlight.current = false
      setSending(false)
    }
  }

  const errorMessage = error?.code === "RATE_LIMITED" ? "Too many attempts. Please wait a few minutes and try again." : error?.code === "NETWORK_ERROR" ? "We couldn't connect. Check your internet connection and try again." : "We couldn't reset your password right now. Please try again."
  return <AuthCardLayout centeredHeader title={complete ? "Password reset" : "Choose a new password"} description={complete ? "Your password has been changed. Sign in with your new password." : "Create a new password for your Nerdos account."} footer={<Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">Back to sign in</Link>}>
    {complete ? <Link to="/login" className="flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/80">Sign in</Link> : !token ? <div role="alert" className="space-y-4 text-sm text-muted-foreground"><p>This reset link is missing, invalid, or has expired. Reopen the link from your email or request a new one.</p><Link to="/forgot-password" className="font-medium text-primary underline underline-offset-4">Request a new link</Link></div> : <>
      {error && <Alert variant="destructive"><AlertDescription>{errorMessage}</AlertDescription></Alert>}
      <form className="space-y-4" noValidate onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="reset-new-password">New password</Label>
          <div className="relative">
            <Input id="reset-new-password" className="h-11 rounded-lg pr-12 text-base" type={visible ? "text" : "password"} autoComplete="new-password" required maxLength={128} value={password} onChange={(event) => { setPassword(event.target.value); setPasswordError("") }} aria-invalid={Boolean(passwordError)} aria-describedby={passwordError ? "reset-password-error" : "reset-password-help"} />
            <button type="button" className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>{visible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button>
          </div>
          {passwordError ? <p id="reset-password-error" className="text-sm text-destructive">{passwordError}</p> : <p id="reset-password-help" className="text-xs text-muted-foreground">At least 12 characters.</p>}
        </div>
        <Button type="submit" className="min-h-11 w-full rounded-lg" disabled={sending}>{sending ? "Saving…" : "Reset password"}</Button>
      </form>
    </>}
  </AuthCardLayout>
}
