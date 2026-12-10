/**
 * Deep links that are not screens.
 *
 * After Google sign-in the website sends the browser to bikorotaka://auth?code=…
 * The sign-in flow (auth-context → openAuthSessionAsync) reads that URL itself, but
 * Android also hands it to the router, which has no "auth" screen ("Unmatched Route").
 * Ignore it (stay where we are): once the token exchange finishes, the auth guard opens the app.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    const route = path.replace(/^[a-z][a-z0-9+.-]*:\/*/i, '').replace(/^--\//, '')
    // On a cold start there is no current screen to stay on, so go home.
    if (route === 'auth' || route.startsWith('auth?') || route.startsWith('auth/')) return initial ? '/' : null
  } catch {
    return initial ? '/' : null
  }
  return path
}
