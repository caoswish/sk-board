import "./globals.css";
import { cookies } from "next/headers";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "신입구성원과정 | 문의게시판",
  description: "과정 공지, 자주 묻는 질문과 문의 답변",
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ko"
      className={(await cookies()).get("theme")?.value === "dark" ? "dark" : ""}
    >
      <body>{children}</body>
    </html>
  );
}
