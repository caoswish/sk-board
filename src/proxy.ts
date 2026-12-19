import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
export async function proxy(request: NextRequest) {
  if (
    (process.env.NODE_ENV === "development" && process.env.LOCAL_BOARD) ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL
  )
    return NextResponse.next();
  return updateSession(request);
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
