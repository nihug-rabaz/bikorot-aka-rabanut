import { NextResponse, type NextRequest } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { isAllowedRedirect, issueAuthCode } from "@/lib/mobile/auth"

export const dynamic = "force-dynamic"

/** Step 1 of the app sign-in: runs in the system browser, uses the website's Google session. */
export async function GET(request: NextRequest) {
  const redirectUri = request.nextUrl.searchParams.get("redirect_uri") ?? ""
  const codeChallenge = request.nextUrl.searchParams.get("code_challenge") ?? ""
  const state = request.nextUrl.searchParams.get("state") ?? ""

  if (!isAllowedRedirect(redirectUri) || !/^[A-Za-z0-9_-]{43}$/.test(codeChallenge)) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 })
  }

  const session = await getServerSession(authOptions)
  const email = session?.user?.email?.toLowerCase()
  if (!email) {
    const here = `${request.nextUrl.pathname}${request.nextUrl.search}`
    const signIn = new URL("/auth/signin", request.url)
    signIn.searchParams.set("callbackUrl", here)
    return NextResponse.redirect(signIn)
  }

  const back = new URL(redirectUri)
  if (state) back.searchParams.set("state", state)

  const inspector = await prisma.inspector.findFirst({ where: { email }, select: { id: true } })
  if (!inspector) {
    back.searchParams.set("error", "AccessDenied")
    return NextResponse.redirect(back)
  }

  back.searchParams.set("code", await issueAuthCode(email, codeChallenge))
  return NextResponse.redirect(back)
}
