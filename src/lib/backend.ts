import "server-only";
import { headers, cookies } from "next/headers";
import { createClient } from "./supabase/server";
export const defaultCourse = process.env.COURSE_ID || "2027-01";
export async function backend() {
  const jar = await cookies();
  const c = jar.get("course")?.value || defaultCourse;
  const host = (await headers()).get("host") || "";
  if (
    process.env.NODE_ENV === "development" &&
    process.env.LOCAL_BOARD &&
    !process.env.VERCEL &&
    /^(127\.0\.0\.1|localhost):\d+$/.test(host)
  ) {
    const role = jar.get("demo")?.value || "student";
    return {
      demo: true,
      c,
      role,
      auth: role !== "guest",
      email: "",
      client: null,
      async run(fn: string, d: unknown = {}) {
        const res = await fetch("http://127.0.0.1:" + process.env.LOCAL_PORT, {
          method: "POST",
          headers: { Authorization: process.env.LOCAL_BOARD! },
          body: JSON.stringify({ fn, d, c, role }),
          cache: "no-store",
        });
        if (!res.ok) throw Error("권한을 확인하세요.");
        return res.json();
      },
    };
  }
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
    throw Error("설정 필요");
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  return {
    demo: false,
    c,
    role: "",
    client,
    auth: !!user,
    email: user?.email || "",
    async run(fn: string, d: unknown = {}) {
      const { data, error } = await client.rpc(
        "course_" + fn,
        fn === "info" ? { c } : fn === "read" ? { c, q: d } : { c, d },
      );
      if (error) throw Error("처리할 수 없습니다.");
      return data;
    },
  };
}
