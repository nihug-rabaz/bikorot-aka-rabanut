import { createHash, timingSafeEqual } from "node:crypto"
import { encode, decode } from "next-auth/jwt"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

/**
 * Auth for the native app (apps/mobile).
 *
 * Flow (OAuth-style with PKCE, reusing the website's Google sign-in):
 *  1. The app opens /api/mobile/auth/start?redirect_uri=…&code_challenge=… in the system browser.
 *  2. The user signs in with Google on the website as usual (NextAuth cookie session).
 *  3. /start redirects back to the app with a short-lived one-time `code` bound to the challenge.
 *  4. The app POSTs code + code_verifier to /api/mobile/auth/token and gets a long-lived bearer token.
 */

const SECRET = () => {
  const s = process.env.NEXTAUTH_SECRET
  if (!s) throw new Error("NEXTAUTH_SECRET is not configured")
  return s
}

const CODE_TTL_SECONDS = 120
export const MOBILE_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 60 // 60 days

/** Where /start may send the user back to: the app's own scheme, or Expo Go during development. */
export function isAllowedRedirect(uri: string) {
  try {
    const url = new URL(uri)
    if (url.protocol === "bikorotaka:") return true
    if (url.protocol === "exp:" || url.protocol === "exps:") return true
    return false
  } catch {
    return false
  }
}

export function sha256base64url(input: string) {
  return createHash("sha256").update(input).digest("base64url")
}

export async function issueAuthCode(email: string, codeChallenge: string) {
  return encode({
    token: { typ: "mobile-code", email, cc: codeChallenge },
    secret: SECRET(),
    maxAge: CODE_TTL_SECONDS,
  })
}

export async function redeemAuthCode(code: string, codeVerifier: string) {
  const payload = await decode({ token: code, secret: SECRET() }).catch(() => null)
  if (!payload || payload.typ !== "mobile-code" || typeof payload.email !== "string") return null
  const expected = Buffer.from(String(payload.cc ?? ""))
  const actual = Buffer.from(sha256base64url(codeVerifier))
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null
  return payload.email
}

export async function issueMobileToken(email: string) {
  return encode({
    token: { typ: "mobile", email },
    secret: SECRET(),
    maxAge: MOBILE_TOKEN_TTL_SECONDS,
  })
}

export type MobileUser = {
  inspector: { id: string; name: string; email: string | null; personalNumber: string; role: string }
  isAdmin: boolean
  actor: { email?: string; name?: string }
}

/** Resolves the bearer token to an inspector that still exists. Returns null when unauthorized. */
export async function getMobileUser(request: Request): Promise<MobileUser | null> {
  const header = request.headers.get("authorization") ?? ""
  const match = header.match(/^Bearer\s+(.+)$/i)
  if (!match) return null
  const payload = await decode({ token: match[1], secret: SECRET() }).catch(() => null)
  if (!payload || payload.typ !== "mobile" || typeof payload.email !== "string") return null
  const inspector = await prisma.inspector.findFirst({ where: { email: payload.email.toLowerCase() } })
  if (!inspector) return null
  return {
    inspector,
    isAdmin: inspector.role === "ADMIN",
    actor: { email: inspector.email ?? undefined, name: inspector.name },
  }
}

export function unauthorized() {
  return NextResponse.json({ error: "unauthorized" }, { status: 401 })
}

export function forbidden() {
  return NextResponse.json({ error: "forbidden" }, { status: 403 })
}

export function notFound() {
  return NextResponse.json({ error: "not_found" }, { status: 404 })
}

/** Wraps a handler so every mobile route requires a valid bearer token. */
export function withMobileUser<Ctx>(
  handler: (request: Request, user: MobileUser, ctx: Ctx) => Promise<Response>,
) {
  return async (request: Request, ctx: Ctx) => {
    try {
      const user = await getMobileUser(request)
      if (!user) return unauthorized()
      return await handler(request, user, ctx)
    } catch (error) {
      console.error("[mobile api]", error)
      return NextResponse.json({ error: "server_error" }, { status: 500 })
    }
  }
}

/** Audits a user may see/edit: admins see everything, inspectors only audits they created or take part in. */
export async function canAccessAudit(user: MobileUser, auditId: string) {
  if (user.isAdmin) {
    return (await prisma.audit.count({ where: { id: auditId } })) > 0
  }
  const count = await prisma.audit.count({
    where: {
      id: auditId,
      OR: [{ creatorId: user.inspector.id }, { inspectors: { some: { id: user.inspector.id } } }],
    },
  })
  return count > 0
}

/** Keep the website's cached pages in step with changes made from the app. */
export function revalidateAuditPages(auditId?: string) {
  // Imported lazily so this module stays usable outside request scope.
  return import("next/cache").then(({ revalidatePath }) => {
    revalidatePath("/")
    revalidatePath("/audits")
    revalidatePath("/my-audits")
    if (auditId) revalidatePath(`/audit/${auditId}`)
  })
}
