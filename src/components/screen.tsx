import Link from "next/link";
import { backend } from "@/lib/backend";
import { Header, Footer } from "./nav";
import { Home } from "./home";
import { Admin } from "./admin";
import { Detail } from "./detail";
import { Board, FAQ, NoticeList } from "./post-list-item";
import { Editor } from "./controls";
import { Auth } from "./auth";
import { boards, type Data, type Query, label } from "@/lib/model";
function Body({ d }: { d: Data }) {
  const { tab, course: c } = d;
  if (
    !d.level ||
    ["login", "signup", "reset", "forgot", "account"].includes(tab)
  )
    return <Auth d={d} />;
  if (tab.startsWith("admin"))
    return d.level >= 2 ? (
      <Admin d={d} />
    ) : (
      <p className="panel">
        운영진 전용 화면입니다.
        {d.demo && " 상단의 로컬 미리보기에서 최고관리자를 선택하세요."}
      </p>
    );
  if (tab === "home") return <Home d={d} />;
  if (tab === "detail") return <Detail d={d} />;
  if (tab === "faq") return <FAQ d={d} />;
  if (tab === "notice")
    return (
      <>
        <h1>{label(c, "notice")}</h1>
        <section className="panel">
          <NoticeList d={d} />
        </section>
      </>
    );
  if (tab.startsWith("new") || tab === "edit") {
    const p = tab === "edit" ? d.posts?.[0] : undefined;
    const b =
      p?.board ||
      (d.q.board === "notice" && d.level >= 2
        ? "notice"
        : tab.split("-")[1] ||
          boards.find((x) => c.boards[x]?.enabled) ||
          "inquiry");
    if (
      (tab === "edit" &&
        (!p || (!p.mine && !(d.level >= 2 && p.board === "notice")))) ||
      (d.level < 2 && !c.writing)
    )
      return <p className="panel">작성 또는 수정 권한이 없습니다.</p>;
    return (
      <div className="narrow stack">
        <h1>
          {b === "notice" ? "공지" : "문의"} {p ? "수정" : "등록"}
        </h1>
        <Editor initial={b} p={p} course={c} admin={d.level >= 2} />
      </div>
    );
  }
  return <Board d={d} />;
}
export function screen(tab: string) {
  return async function Screen({
    searchParams,
    params,
  }: {
    searchParams: Promise<Query>;
    params: Promise<{ id?: string }>;
  }) {
    const raw = await searchParams,
      q: Query = {};
    for (const [k, v] of Object.entries(raw))
      if (
        typeof v === "string" &&
        [
          "q",
          "page",
          "state",
          "board",
          "site",
          "category",
          "assigned",
          "writer",
          "from",
          "to",
          "status",
          "expired",
        ].includes(k)
      )
        q[k] = v;
    const id = (await params).id;
    let d: Data;
    try {
      const b = await backend();
      const query = ["detail", "edit"].includes(tab)
        ? { tab, id }
        : [
              "mine",
              "inquiry",
              "mysuni",
              "academy",
              "admin-members",
              "admin-posts",
            ].includes(tab)
          ? { ...q, tab }
          : { tab };
      const info = b.auth
        ? await b.run(
            "read",
            tab.startsWith("admin")
              ? {
                  ...query,
                  tab:
                    (await b.run("read", { tab: "account" })).level >= 2
                      ? tab
                      : "account",
                }
              : query,
          )
        : { course: await b.run("info"), level: 0 };
      if (!info.course) throw Error();
      d = {
        ...info,
        tab:
          !b.auth && !["signup", "login", "forgot", "reset"].includes(tab)
            ? "login"
            : tab,
        q,
        demo: b.demo,
        email: b.email,
        role: b.role,
      };
    } catch {
      return (
        <main className="wrap">
          <div className="panel auth stack">
            <h1>화면을 열 수 없습니다</h1>
            <p>접근 권한이나 연결 상태를 확인해 주세요.</p>
            <Link prefetch={false} href="/" className="btn">
              홈으로
            </Link>
            <a href="/login" className="btn">
              로그인
            </a>
          </div>
        </main>
      );
    }
    return (
      <>
        <Header d={d} />
        <main className="wrap stack">
          <Body d={d} />
        </main>
        <Footer d={d} />
      </>
    );
  };
}
