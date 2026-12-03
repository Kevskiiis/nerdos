import type { ReactNode } from "react"
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"

import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { SessionLoading } from "@/components/auth/SessionLoading"
import { useAuthSession } from "@/app/auth-session"
import { Outlet, Link } from "react-router-dom"
import { AppShell } from "@/components/layout/AppShell"

// Page imports
import { DashboardPage } from "@/features/dashboard/pages/DashboardPage"
import { DailyReviewPage } from "@/features/dashboard/pages/DailyReviewPage"
import { CardSetPage } from "@/features/library/pages/CardSetPage"
import { FolderPage } from "@/features/library/pages/FolderPage"
import { LibraryPage } from "@/features/library/pages/LibraryPage"
import { NotePage } from "@/features/library/pages/NotePage"
import { SettingsPage } from "@/features/settings/pages/SettingsPage"
import { LoginPage } from "@/features/auth/pages/LoginPage"
import { SignupPage } from "@/features/auth/pages/SignupPage"
import { VerifyEmailPage } from "@/features/auth/pages/VerifyEmailPage"
import { ForgotPasswordPage } from "@/features/auth/pages/ForgotPasswordPage"
import { ResetPasswordPage } from "@/features/auth/pages/ResetPasswordPage"

function GuestOnlyRoute() {
  const session = useAuthSession()
  if (session.isPending) return <SessionLoading />
  return session.data ? <Navigate to="/dashboard" replace /> : <Outlet />
}

function PolicyPlaceholder({ title }: { title: string }) {
  return <main className="mx-auto max-w-xl px-4 py-8"><Link to="/register" className="inline-flex min-h-11 items-center underline">Back to signup</Link><h1 className="text-2xl font-bold">{title}</h1><p className="mt-4 text-muted-foreground">This page is coming soon.</p></main>
}

/** Defines guest-only and authenticated application routes. */
export function Router(): ReactNode {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="terms" element={<PolicyPlaceholder title="Terms of Service" />} />
        <Route path="privacy" element={<PolicyPlaceholder title="Privacy Policy" />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route element={<GuestOnlyRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<SignupPage />} />
          <Route path="verify-email" element={<VerifyEmailPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Protected routes */}
        <Route element={<ProtectedRoute />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route element={<AppShell />}>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="dashboard/review" element={<DailyReviewPage />} />
            <Route path="library" element={<LibraryPage />} />
            <Route path="library/notes/:noteId" element={<NotePage />} />
            <Route path="library/cards/:setId" element={<CardSetPage />} />
            <Route path="library/:folderId" element={<FolderPage />} />
            {/* Legacy URLs from before Notes and Notecards were merged into Library. */}
            <Route path="notes/*" element={<Navigate to="/library" replace />} />
            <Route path="notecards/*" element={<Navigate to="/library" replace />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
