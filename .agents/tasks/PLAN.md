## Sprint 9: Email Verification Page (6-Digit OTP) & Resend Flow

**Goal:** Replace the `/verify-email` placeholder with a modern, mobile-first 6-box verification code page using `shadcn/ui`'s `input-otp`, wire `POST /api/v1/auth/verify-email` and `POST /api/v1/auth/resend-verification` through the centralized `ky` client, and provide a frictionless recovery and resend flow for both new signups and returning unverified users.

### Tasks

#### 1. Install `shadcn/ui` OTP Primitive
- [x] Use `shadcn` MCP (or `pnpm dlx shadcn@latest add input-otp`) to install `src/components/ui/input-otp.tsx` (installs `input-otp`).

#### 2. Extend Auth Schemas & API Layer (`src/features/auth/`)
- [x] Update `src/features/auth/lib/auth.schemas.ts`:
  - Add `otpCodeSchema`: `z.string().trim().regex(/^\d{6}$/, "Please enter the 6-digit verification code.")`.
  - Add `verifyEmailFormSchema`: `z.object({ email: emailSchema, code: otpCodeSchema })`.
  - Add `resendVerificationFormSchema`: `z.object({ email: emailSchema })`.
- [x] Update `src/features/auth/api/auth.api.ts`:
  - Add `verifyEmail(payload: { email: string; code: string })` calling `apiClient.post(API_ENDPOINTS.auth.verifyEmail, { json: payload })` and returning the verified user profile.
  - Add `resendVerification(payload: { email: string })` calling `apiClient.post(API_ENDPOINTS.auth.resendVerification, { json: payload })` and returning the generic confirmation message.
  - Route all errors through `parseApiError()`.

#### 3. Build `VerifyEmailPage` (`src/features/auth/pages/VerifyEmailPage.tsx`)
- [x] Wrap the page in `AuthCardLayout` with a clear heading (*"Check your email"*) and concise instructions.
- [x] **Smart Email & Navigation State Handling:**
  - Read `{ email, fromLogin }` from router navigation state (passed from `/register` or `/login`).
  - When `email` is prefilled, display it prominently (*"Enter the 6-digit code sent to **user@example.com**"*) with a subtle `"Use a different email"` button that reveals the editable `Email` input.
  - When `fromLogin` is `true`, display a helpful non-intrusive hint (*"Need a fresh code? Tap **Resend code** below."*)—do **not** auto-resend on mount so an existing valid code isn't invalidated and rate limits aren't burned.
  - When `email` is missing (e.g., page refresh or direct visit), render the `Email` input (`text-base`, `autoComplete="email"`) by default so the user is never stranded.
- [x] **Modern 6-Box OTP Input:**
  - Render `<InputOTP maxLength={6} pattern={REGEXP_ONLY_DIGITS} inputMode="numeric" autoComplete="one-time-code">` with 6 `<InputOTPSlot index={0..5} />` boxes (grouped 3–3 with `<InputOTPSeparator />` or 6 evenly spaced boxes, `h-12 w-11 sm:h-12 sm:w-12 text-lg`).
  - Set `aria-invalid` on each `<InputOTPSlot />` when a validation or `INVALID_OR_EXPIRED_CODE` error is active.
  - Ensure full copy-paste support (pasting a 6-digit code fills all 6 boxes automatically).
- [x] **Verification Submit & Session Sync:**
  - Full-width `Verify email` button (`min-h-[44px]`), disabled while submitting or when `code.length < 6`.
  - On `200` success: hydrate/refresh the frontend auth session state with the returned user profile, then navigate to `/dashboard` (`replace: true`).
  - On error: display clear `<Alert variant="destructive">` feedback:
    - `INVALID_OR_EXPIRED_CODE` -> *"That code is invalid or has expired. Please try again or request a new code."* (clear and refocus the OTP input for effortless retry).
    - `RATE_LIMITED` / `SERVICE_UNAVAILABLE` -> clear retryable message.
- [x] **Resend Code Control + Cooldown:**
  - Add a `"Didn't receive a code? Resend code"` button that validates `email` and calls `resendVerification({ email })`.
  - Display the API's generic confirmation message (*"If an account exists for that email, a new verification code has been sent."*) so account existence is never leaked.
  - Start a 60-second client-side cooldown timer (`Resend code in 59s`) after each resend to prevent accidental spam and stay within backend rate limits.
- [x] Add a clean footer link back to `/login` (*"Already verified? Log in"*).
- [x] Wire `VerifyEmailPage` to `/verify-email` in the **Guest-Only Auth** route group in `src/app/` (replacing the placeholder).

#### 4. Wire Returning-User & Recovery Links
- [x] On `LoginPage.tsx` (`/login`): when `EMAIL_NOT_VERIFIED` is returned, ensure the link to `/verify-email` passes `{ email, fromLogin: true }` in navigation state.
- [x] On `SignupPage.tsx` (`/register`): add a subtle recovery link (*"Already signed up and need a new code? Verify email"*) pointing to `/verify-email` so users can recover if email delivery failed during registration.

#### 5. Verification (Playwright MCP + Typecheck & Build)
- [x] Run `pnpm exec tsc --noEmit && pnpm run build` and confirm zero errors.
- [x] Open `/verify-email` in local Playwright at **mobile (`375×812`)** and **desktop (`1440×900`)** (MCP Chrome unavailable; mocked API responses):
  - Confirm zero console errors and zero horizontal overflow on mobile (all 6 OTP boxes fit comfortably on `375px`).
  - **Direct visit / refresh check:** Confirm the fallback `Email` input renders when no navigation state is present.
  - **Typing & copy-paste check:** Type digits into the OTP slots, verify non-digits (e.g., `"abc"`) are ignored, and test pasting `"123456"` to confirm all 6 slots populate.
  - **Resend cooldown check:** Trigger resend and confirm the 60s cooldown timer activates and disables duplicate clicks.
  - **Returning unverified user check:** Navigate from `/login` (with `{ email, fromLogin: true }`) and confirm the email is prefilled, the fresh-code hint is visible, and no auto-resend fires on mount.
- [x] Mark all Sprint 9 tasks as `[x]` in `PLAN.md`.

### Verification & Local Commit
```bash
pnpm exec tsc --noEmit && pnpm run build
git add PLAN.md package.json pnpm-lock.yaml src/components/ui/input-otp.tsx src/features/auth/ src/app/
git commit -m "feat(auth): implement 6-digit OTP verification page and resend flow"
```