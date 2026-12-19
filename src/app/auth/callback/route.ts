import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const site = process.env.SITE_URL;
  if (!site) return new Response("인증 환경 준비 중", { status: 503 });
  if (code) {
    const sb = await createClient();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(
          searchParams.get("next") === "/reset-password"
            ? "/reset-password"
            : "/",
          site,
        ),
      );
  }
  return NextResponse.redirect(new URL("/login?expired=1", site));
}
