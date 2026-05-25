export const FRONTEND_SESSION_COOKIE = 'videoeval_session';

export function setSessionHintCookie() {
  if (typeof document === 'undefined') {
    return;
  }

  document.cookie = `${FRONTEND_SESSION_COOKIE}=1; path=/; max-age=604800; samesite=lax`;
}

export function clearSessionHintCookie() {
  if (typeof document === 'undefined') {
    return;
  }

  document.cookie = `${FRONTEND_SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
