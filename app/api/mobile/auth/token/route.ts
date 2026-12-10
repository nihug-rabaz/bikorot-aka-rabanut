import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { issueMobileToken, MOBILE_TOKEN_TTL_SECONDS, redeemAuthCode } from "@/lib/mobile/auth"
import { LOG_EVENTS } from "@/lib/logging/events"
import { writeAppLog } from "@/lib/logging/logger"
import { serializeMe } from "../../serializers"

export const dynamic = "force-dynamic"

/** Step 2 of the app sign-in: exchange the one-time code (+ PKCE verifier) for a bearer token. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { code?: string; code_verifier?: string } | null
  if (!body?.code || !body.code_verifier) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 })
  }
  const email = await redeemAuthCode(body.code, body.code_verifier)
  if (!email) return NextResponse.json({ error: "invalid_grant" }, { status: 400 })

  const inspector = await prisma.inspector.findFirst({ where: { email } })
  if (!inspector) return NextResponse.json({ error: "access_denied" }, { status: 403 })

  await writeAppLog({
    eventType: LOG_EVENTS.authLoginSuccess,
    status: "SUCCESS",
    source: "mobile.auth",
    action: "Mobile sign in",
    actor: { email, name: inspector.name },
  })

  return NextResponse.json({
    token: await issueMobileToken(email),
    expiresIn: MOBILE_TOKEN_TTL_SECONDS,
    user: await serializeMe(inspector),
  })
}
