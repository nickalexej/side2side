import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Loopback, plus the host of the configured WHOOP redirect (e.g. when the app runs behind a tunnel). */
function hostAllowed(host: string | null): host is string {
  if (!host) return false;
  const name = URL.parse(`http://${host}`)?.hostname;
  return !!name && (LOOPBACK.has(name) || name === URL.parse(env.whoopRedirectUri())?.hostname);
}

const reject = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * The app has no login, so other websites must not be able to reach it through the browser:
 * the Host check stops DNS rebinding, the Origin and Content-Type checks stop cross-site POSTs.
 */
export function middleware(req: NextRequest) {
  const host = req.headers.get("host");
  if (!hostAllowed(host)) return reject("Unbekannter Host", 403);

  if (req.method !== "GET" && req.method !== "HEAD") {
    // Non-browser clients send no Origin; browsers always do on POST.
    const origin = req.headers.get("origin");
    if (origin !== null && URL.parse(origin)?.host !== host) return reject("Fremder Origin", 403);
    const type = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (type !== "application/json") return reject("Content-Type application/json erwartet", 415);
  }
  return NextResponse.next();
}

export const config = { runtime: "nodejs" };
