import type { AuthError } from "@supabase/supabase-js";

/** Maps Supabase Auth errors to messages that are safe to show to users. */
export function authErrorKey(error: AuthError) {
  switch (error.code) {
    case "invalid_credentials":
      return "auth.invalidCredentials";
    case "email_not_confirmed":
      return "auth.emailNotConfirmed";
    case "user_already_exists":
    case "email_exists":
      return "auth.emailExists";
    case "email_address_invalid":
      return "auth.emailInvalid";
    case "weak_password":
      return "auth.weakPassword";
    case "signup_disabled":
      return "auth.signupDisabled";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "auth.tooManyRequests";
    default:
      return "auth.unknown";
  }
}
