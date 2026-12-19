import { backend } from "@/lib/backend";
import { cookies } from "next/headers";
const fail = (
  error = "처리하지 못했습니다. 입력 내용과 접근 권한을 확인하세요.",
) => Response.json({ error }, { status: 400 });
const ok = (data: object = {}) => Response.json(data);
const cookie = {
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/",
  maxAge: 28800,
  secure: process.env.NODE_ENV === "production",
};
export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      new URL(origin).host !== req.headers.get("host") ||
      req.headers.get("x-board") !== "1"
    )
      return fail();
    const b = await backend(),
      jar = await cookies();
    const sb = b.client;
    if (req.headers.get("content-type")?.startsWith("multipart/")) {
      if (!b.auth || Number(req.headers.get("content-length")) > 3500000)
        return fail();
      const fields = await req.formData(),
        file = fields.get("file");
      if (!(file instanceof File) || !file.size || file.size > 3145728)
        return fail("3MB 이하 파일을 선택해 주세요.");
      const bytes = Buffer.from(await file.arrayBuffer());
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const type =
        bytes.subarray(0, 5).toString() === "%PDF-"
          ? "pdf"
          : bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
            ? "png"
            : bytes.subarray(0, 3).toString("hex") === "ffd8ff"
              ? "jpg"
              : "";
      if (!type || ext.replace("jpeg", "jpg") !== type)
        return fail("PDF, PNG, JPG 파일만 첨부할 수 있습니다.");
      const { path } = await b.run("change", {
        action: "file",
        id: fields.get("id"),
        filename: file.name,
        ext,
      });
      if (sb) {
        const { error } = await sb.storage
          .from("course-files")
          .upload(path, bytes, {
            contentType:
              type === "pdf"
                ? "application/pdf"
                : type === "jpg"
                  ? "image/jpeg"
                  : "image/png",
          });
        if (error)
          return fail("파일 전송에 실패했습니다. 글 수정에서 다시 첨부하세요.");
      } else await b.run("upload", { path, bytes: bytes.toString("base64") });
      return ok();
    }
    const d = await req.json();
    const { action, email, password, confirmPassword, name, company, consent } =
      d;
    if (
      action === "demo" &&
      b.demo &&
      ["student", "owner", "pending", "other", "staff", "guest"].includes(
        d.role,
      )
    ) {
      jar.set("demo", d.role, cookie);
      jar.delete("course");
      return ok();
    }
    if (action === "logout") {
      if (sb) await sb.auth.signOut();
      else jar.set("demo", "guest", cookie);
      jar.delete("course");
      return ok();
    }
    if (action === "switch" && b.auth) {
      const me = await b.run("read", { tab: "account" });
      if (!me.courses?.includes(d.course)) return fail();
      jar.set("course", d.course, cookie);
      return ok();
    }
    if (action === "login" && sb) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      jar.delete("course");
      return error
        ? fail("이메일 인증 여부와 로그인 정보를 확인해 주세요.")
        : ok();
    }
    if (action === "forgot" && sb && process.env.SITE_URL) {
      await sb.auth.resetPasswordForEmail(email, {
        redirectTo:
          process.env.SITE_URL + "/auth/callback?next=/reset-password",
      });
      return ok({ message: "등록된 이메일이라면 재설정 안내가 발송됩니다." });
    }
    if (action === "signup" || action === "password") {
      if (
        typeof password !== "string" ||
        password.length < 10 ||
        password !== confirmPassword
      )
        return fail("10자 이상으로 두 비밀번호를 동일하게 입력하세요.");
      if (action === "password") {
        if (!sb || !b.auth)
          return fail("인증 링크 또는 로그인 상태를 확인하세요.");
        const { error } = await sb.auth.updateUser({ password });
        return error ? fail() : ok({ message: "비밀번호가 변경되었습니다." });
      }
      const info = await b.run("info");
      if (
        !info.active ||
        !info.signup ||
        !name?.trim() ||
        !info.options.company?.includes(company) ||
        consent !== "yes"
      )
        return fail();
      const data = { name, company, course: b.c, consent };
      if (!sb) {
        if (!email.endsWith("@example.invalid") || !name.startsWith("가상"))
          return fail("가상 이름과 example.invalid 주소를 사용하세요.");
        await b.run("signup", data);
        return ok({
          message: "가상 가입을 접수했습니다. 관리자 회원 관리에서 확인하세요.",
        });
      }
      if (!process.env.SITE_URL) return fail();
      const { error } = await sb.auth.signUp({
        email,
        password,
        options: {
          data,
          emailRedirectTo: process.env.SITE_URL + "/auth/callback",
        },
      });
      if (error)
        return fail(
          "가입 정보를 확인해 주세요. 이미 가입했다면 로그인 또는 비밀번호 찾기를 이용하세요.",
        );
      return ok({
        message:
          "신규 신청은 이메일 인증 후 운영진 승인을 기다려 주세요. 기존 계정은 로그인해 주세요.",
      });
    }
    if (!b.auth || action === "file") return fail();
    const me = await b.run("read", { tab: "account" });
    if (
      !me.level ||
      (me.level < 2 &&
        !["create", "edit", "delete", "vote"].includes(action)) ||
      (me.level < 3 && ["admin", "student"].includes(action))
    )
      return fail();
    return ok(await b.run("change", d));
  } catch {
    return fail();
  }
}
export async function GET(req: Request) {
  try {
    const b = await backend(),
      path = new URL(req.url).searchParams.get("path") || "";
    if (
      !b.auth ||
      !/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(png|pdf|jpe?g)$/.test(path)
    )
      throw Error();
    const blob = b.client
      ? (await b.client.storage.from("course-files").download(path)).data
      : new Blob([
          new Uint8Array(
            Buffer.from(await b.run("download", { path }), "base64"),
          ),
        ]);
    if (!blob) throw Error();
    const type = path.endsWith("pdf")
      ? "application/pdf"
      : path.endsWith("png")
        ? "image/png"
        : "image/jpeg";
    return new Response(blob, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": type,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition":
          type === "application/pdf"
            ? 'attachment; filename="document.pdf"'
            : "inline",
      },
    });
  } catch {
    return new Response("파일을 열 수 없습니다.", { status: 404 });
  }
}
