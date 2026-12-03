// Capture and remove the token before React renders or other pages can navigate.
const currentUrl = new URL(window.location.href)
const isResetPage = currentUrl.pathname === "/reset-password"
let resetToken = isResetPage && !currentUrl.searchParams.has("error") ? currentUrl.searchParams.get("token") : null

if (isResetPage && (currentUrl.searchParams.has("token") || currentUrl.searchParams.has("error"))) {
  currentUrl.searchParams.delete("token")
  currentUrl.searchParams.delete("error")
  window.history.replaceState(window.history.state, "", `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`)
}

/** Returns the reset token held in memory for the current page load. */
export function getResetToken(): string | null {
  return resetToken
}

/** Removes the reset token after it has been used or rejected. */
export function clearResetToken(): void {
  resetToken = null
}
