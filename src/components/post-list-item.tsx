import Link from "next/link";
import {
  LockKeyhole,
  Paperclip,
  ChevronRight,
  ThumbsUp,
  Search,
  PenLine,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import {
  type Data,
  type Post,
  type Query,
  day,
  label,
  url,
  paths,
  boards,
} from "@/lib/model";
export function Status({ p }: { p: Post }) {
  return (
    <span className={"status " + (p.reply ? "done" : "")}>
      {p.reply ? "답변완료" : "답변대기"}
    </span>
  );
}
export function List({ d, limit = 10 }: { d: Data; limit?: number }) {
  return (
    <div>
      {d.posts?.length ? (
        d.posts.slice(0, limit).map((p) => (
          <a key={p.id} className="postline" href={"/posts/" + p.id}>
            <Status p={p} />
            <div className="grow">
              <div className="row title">
                <span>{p.title}</span>
                {p.private && <LockKeyhole size={15} aria-label="비공개" />}
                {p.path && <Paperclip size={15} />}
              </div>
              <div className="row meta">
                {label(d.course, p.board)}
                <i />
                {p.site || p.category}
                {d.level >= 2 && (
                  <>
                    <i />
                    {p.writer}
                    {p.assigned &&
                      " → " +
                        (d.staff.find((m) => m.uid === p.assigned)?.name ||
                          "미배정")}
                  </>
                )}
                {p.likes > 0 && (
                  <>
                    <ThumbsUp size={13} />
                    {p.likes}
                  </>
                )}
              </div>
            </div>
            <time>{day(p.created_at).slice(5)}</time>
          </a>
        ))
      ) : (
        <p className="empty">표시할 문의가 없습니다.</p>
      )}
    </div>
  );
}
export function More({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <div className="section-title">
      <h2>{children}</h2>
      <a href={href}>
        전체보기 <ChevronRight size={15} />
      </a>
    </div>
  );
}
export function NoticeList({ d, limit }: { d: Data; limit?: number }) {
  return (
    <div>
      {d.notices?.length ? (
        d.notices.slice(0, limit).map((n) => (
          <a key={n.id} href={"/posts/" + n.id} className="notice-line">
            {n.pinned && <b className="important">중요</b>}
            {d.tab === "admin-notice" && (
              <span className="status">
                {n.published ? "게시 설정" : "비공개"}
              </span>
            )}
            <span className="grow">{n.title}</span>
            {!limit && <time>{day(n.created_at)}</time>}
          </a>
        ))
      ) : (
        <p className="empty">등록된 공지가 없습니다.</p>
      )}
    </div>
  );
}
export function Pages({ d }: { d: Data }) {
  const page = Number(d.q.page || 1),
    end = Math.ceil(d.total / 10);
  if (end < 2) return null;
  const start = Math.max(1, Math.min(page - 2, end - 4));
  return (
    <div className="pages row">
      {page > 1 && <a href={url(d.q, { page: String(page - 1) })}>이전</a>}
      {Array.from({ length: Math.min(5, end) }, (_, i) => i + start).map(
        (x) => (
          <a
            key={x}
            className={x === page ? "active" : ""}
            href={url(d.q, { page: String(x) })}
          >
            {x}
          </a>
        ),
      )}
      {page < end && <a href={url(d.q, { page: String(page + 1) })}>다음</a>}
    </div>
  );
}
export function Filters({ d }: { d: Data }) {
  const c = d.course,
    q = d.q,
    admin = d.tab === "admin-posts",
    members = d.tab === "admin-members";
  const opts = (name: string, title: string, items: Query) => (
    <select name={name} defaultValue={q[name] || ""} aria-label={title}>
      <option value="">{title}</option>
      {Object.entries(items).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
  const arr = (key: string) =>
    Object.fromEntries((c.options[key] || []).map((x) => [x, x]));
  return (
    <form className="filters">
      {members ? (
        opts("status", "전체 상태", {
          pending: "승인 대기",
          approved: "승인 완료",
          blocked: "이용 제한",
          rejected: "반려",
        })
      ) : (
        <>
          {(admin || d.tab === "mine") &&
            opts(
              "board",
              "전체 게시판",
              Object.fromEntries(boards.map((b) => [b, label(c, b)])),
            )}
          {boards.includes(d.tab) && opts("category", "전체 유형", arr(d.tab))}
          {(admin || d.tab === "academy") &&
            opts("site", "전체 연수원", arr("site"))}
          {admin && (
            <>
              {opts(
                "assigned",
                "전체 담당자",
                Object.fromEntries(d.staff.map((m) => [m.uid, m.name])),
              )}
              <input
                name="writer"
                aria-label="작성자"
                placeholder="작성자"
                defaultValue={q.writer}
              />
              <label>
                시작일
                <input type="date" name="from" defaultValue={q.from} />
              </label>
              <label>
                종료일
                <input type="date" name="to" defaultValue={q.to} />
              </label>
            </>
          )}
          {q.state && <input type="hidden" name="state" value={q.state} />}
        </>
      )}
      <div className="search">
        <Search size={17} />
        <input
          name="q"
          aria-label="검색"
          placeholder={members ? "이름 또는 관계사" : "제목 또는 내용 검색"}
          defaultValue={q.q}
        />
      </div>
      <button className="btn solid">검색</button>
      <a className="btn" href={paths[d.tab]}>
        초기화
      </a>
    </form>
  );
}
export function Board({ d }: { d: Data }) {
  const c = d.course,
    admin = d.tab === "admin-posts",
    mine = d.tab === "mine";
  return (
    <>
      <div className="section-title">
        <h1>{admin ? "문의 통합 관리" : mine ? "내 문의" : "문의게시판"}</h1>
        {!admin && c.writing && (
          <a
            className="btn primary"
            href={
              d.tab === "mysuni"
                ? "/mysuniqna/new"
                : d.tab === "academy"
                  ? "/siteqna/new"
                  : "/posts/new"
            }
          >
            <PenLine size={17} />
            문의 등록
          </a>
        )}
      </div>
      {!mine && !admin && (
        <div className="tabs">
          {boards
            .filter((b) => c.boards[b]?.enabled || d.level >= 2)
            .map((b) => (
              <a
                className={d.tab === b ? "current" : ""}
                key={b}
                href={paths[b]}
              >
                {label(c, b)}
              </a>
            ))}
        </div>
      )}
      {d.tab === "mysuni" && (
        <p className="hint">
          mySUNI 로그인과 게시판 로그인은 별개입니다. 비밀번호와 인증번호는
          문의에 적지 마세요.
        </p>
      )}
      <div className="panel">
        <Filters d={d} />
        <div className="row pills">
          {["", "wait", "done", ...(admin ? ["late"] : [])].map((k, i) => (
            <a
              className={(d.q.state || "") === k ? "active" : ""}
              key={k}
              href={url(d.q, { state: k })}
            >
              {["전체", "답변대기", "답변완료", "24시간 경과"][i]}
            </a>
          ))}
          <small>총 {d.total}건</small>
        </div>
        <List d={d} />
        <Pages d={d} />
      </div>
    </>
  );
}
export function FAQ({ d }: { d: Data }) {
  const a = (d.faqs || []).filter(
    (f) =>
      (!d.q.category || f.category === d.q.category) &&
      (!d.q.q ||
        (f.title + f.body).toLowerCase().includes(d.q.q.toLowerCase())),
  );
  return (
    <>
      <h1>
        {label(d.course, "faq")} <small>자주 묻는 질문</small>
      </h1>
      <div className="panel">
        <form className="filters">
          <div className="search">
            <Search size={18} />
            <input
              aria-label="FAQ 검색"
              name="q"
              placeholder="궁금한 내용을 검색해 보세요"
              defaultValue={d.q.q}
            />
          </div>
          <button className="btn solid">검색</button>
        </form>
        <div className="pills row">
          {["", ...new Set(d.faqs?.map((f) => f.category))].map((c) => (
            <a
              key={c}
              className={(d.q.category || "") === c ? "active" : ""}
              href={url(d.q, { category: c })}
            >
              {c || "전체"}
            </a>
          ))}
        </div>
        {a.length ? (
          a.map((f) => (
            <details key={f.id} className="question">
              <summary>
                <b>Q</b>
                <span className="grow">{f.title}</span>
                <ChevronDown size={18} />
              </summary>
              <p className="prose">{f.body}</p>
            </details>
          ))
        ) : (
          <p className="empty">일치하는 질문이 없습니다.</p>
        )}
      </div>
      {d.course.writing && boards.some((b) => d.course.boards[b]?.enabled) && (
        <Link prefetch={false} className="btn" href="/posts/new">
          직접 문의하기 <ArrowRight size={16} />
        </Link>
      )}
    </>
  );
}
