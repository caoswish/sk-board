import Link from "next/link";
import { MessageSquareText, ArrowUpRight } from "lucide-react";
import { type Data, paths, label, boards } from "@/lib/model";
import { Drawer, Preview, ProfileLink, Theme, Act } from "./controls";
export function Header({ d }: { d: Data }) {
  const admin = d.tab.startsWith("admin") && d.level >= 2,
    course = d.course;
  return (
    <>
      <header>
        <div className="wrap bar">
          <Link prefetch={false} className="brand" href="/">
            <span className="symbol">
              <MessageSquareText size={21} strokeWidth={2.4} />
            </span>
            신입구성원과정
          </Link>
          <Drawer>
            {d.level > 0 && (
              <>
                {(admin
                  ? [
                      "admin",
                      "admin-members",
                      "admin-posts",
                      "admin-notice",
                      "admin-faq",
                      "admin-settings",
                    ]
                  : ["home", "notice", "inquiry", "faq", "mine"]
                ).map((key, i) => {
                  const text = admin
                    ? [
                        "대시보드",
                        "회원 관리",
                        "문의 관리",
                        "공지 관리",
                        "FAQ 관리",
                        "과정 설정",
                      ][i]
                    : [
                        "홈",
                        label(course, "notice"),
                        "문의게시판",
                        label(course, "faq"),
                        "내 문의",
                      ][i];
                  if (
                    !admin &&
                    ["notice", "faq"].includes(key) &&
                    !course.boards[key]?.enabled
                  )
                    return null;
                  const first = boards.find((b) => course.boards[b]?.enabled);
                  if (key === "inquiry" && !first) return null;
                  return (
                    <a
                      key={key}
                      className={
                        d.tab === key ||
                        (!admin &&
                          key === "inquiry" &&
                          [...boards, "new", "detail", "edit"].includes(d.tab))
                          ? "selected"
                          : ""
                      }
                      href={paths[key === "inquiry" && first ? first : key]}
                    >
                      {text}
                    </a>
                  );
                })}
                {d.level >= 2 && (
                  <a href={admin ? "/" : "/admin"}>
                    {admin ? "교육생 화면" : "관리자"}
                    <ArrowUpRight size={15} />
                  </a>
                )}
              </>
            )}
          </Drawer>
          <div className="row tools">
            <Theme />
            {d.me ? (
              <ProfileLink name={d.me.name} />
            ) : (
              <a className="btn" href="/login">
                로그인
              </a>
            )}
          </div>
        </div>
      </header>
      {(d.demo || d.courses?.length > 1) && (
        <div className="wrap row mode">
          {d.demo && <Preview role={d.role} />}
          {d.courses?.length > 1 &&
            d.courses.map((x) => (
              <Act
                key={x}
                data={{ action: "switch", course: x }}
                to="/"
                style={course.id === x ? "tiny active" : "tiny"}
              >
                {x}
              </Act>
            ))}
        </div>
      )}
    </>
  );
}
export function Footer({ d }: { d: Data }) {
  return (
    <footer className="wrap row">
      <span>{d.course.name}</span>
      <span>{d.course.contact}</span>
      {d.course.links
        ?.split("\n")
        .filter((s) => /^https:\/\/[^\s]+$/.test(s))
        .map((s, i) => (
          <a key={i} href={s} target="_blank" rel="noreferrer">
            관련 링크 {i + 1} ↗
          </a>
        ))}
      {d.me && (
        <Act data={{ action: "logout" }} to="/login" style="tiny">
          로그아웃
        </Act>
      )}
    </footer>
  );
}
