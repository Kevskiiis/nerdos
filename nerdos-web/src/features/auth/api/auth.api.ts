import { API_ENDPOINTS } from "@/config/api-endpoints"
import { apiClient, parseApiError } from "@/lib/api-client"
import {
  authUserResponseSchema,
  registerResponseSchema,
  type AuthUser,
  type LoginFormValues,
  type SignupFormValues,
} from "@/features/auth/lib/auth.schemas"

/** Registers a user and returns the API's verification prompt. */
export async function registerUser(values: SignupFormValues): Promise<{ message: string }> {
  try {
    const { firstName, lastName, ...credentials } = values
    const body = await apiClient.post(API_ENDPOINTS.auth.register, { json: { ...credentials, name: `${firstName} ${lastName}` } }).json<unknown>()
    return registerResponseSchema.parse(body)
  } catch (error) {
    throw await parseApiError(error)
  }
}

/** Signs in a user and returns the authenticated profile. */
export async function loginUser(values: LoginFormValues): Promise<AuthUser> {
  try {
    const body = await apiClient.post(API_ENDPOINTS.auth.login, { json: values }).json<unknown>()
    return authUserResponseSchema.parse(body).user
  } catch (error) {
    throw await parseApiError(error)
  }
}

/** Loads the authenticated user's profile from the session cookie. */
export async function getCurrentUser(): Promise<AuthUser> {
  try {
    const body = await apiClient.get(API_ENDPOINTS.auth.me).json<unknown>()
    return authUserResponseSchema.parse(body).user
  } catch (error) {
    throw await parseApiError(error)
  }
}

/** Verifies an email code and returns the authenticated user. */
export async function verifyEmail(payload: { email: string; code: string }): Promise<AuthUser> {
  try {
    const body = await apiClient.post(API_ENDPOINTS.auth.verifyEmail, { json: payload }).json<unknown>()
    return authUserResponseSchema.parse(body).user
  } catch (error) {
    throw await parseApiError(error)
  }
}

/** Requests a new verification code and returns the generic API response. */
export async function resendVerification(payload: { email: string }): Promise<{ message: string }> {
  try {
    const body = await apiClient.post(API_ENDPOINTS.auth.resendVerification, { json: payload }).json<unknown>()
    return registerResponseSchema.parse(body)
  } catch (error) {
    throw await parseApiError(error)
  }
}

/** Requests a password reset link without revealing whether the account exists. */
export async function requestPasswordReset(payload: { email: string }): Promise<{ message: string }> {
  try {
    return registerResponseSchema.parse(await apiClient.post(API_ENDPOINTS.auth.forgotPassword, { json: payload }).json<unknown>())
  } catch (error) {
    throw await parseApiError(error)
  }
}

/** Submits a reset token and new password to the API. */
export async function resetPassword(payload: { token: string; newPassword: string }): Promise<{ message: string }> {
  try {
    return registerResponseSchema.parse(await apiClient.post(API_ENDPOINTS.auth.resetPassword, { json: payload }).json<unknown>())
  } catch (error) {
    throw await parseApiError(error)
  }
}
