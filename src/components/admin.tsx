import Link from "next/link";
import {
  type Data,
  type Query,
  type Faq,
  label,
  roles,
  day,
} from "@/lib/model";
import {
  List,
  Pages,
  Filters,
  More,
  Board,
  NoticeList,
} from "./post-list-item";
import { Act, Form } from "./controls";
import { formatDateTime } from "@/lib/format-date";
const actions: Query = {
  ...roles,
  create: "등록",
  edit: "수정",
  delete: "삭제",
  reply: "답변",
  unreply: "답변 삭제",
  assign: "담당자 지정",
  settings: "과정 설정",
  candidate: "FAQ 후보",
  faq: "FAQ 저장",
  removeFaq: "FAQ 삭제",
  template: "템플릿 추가",
  removeTemplate: "템플릿 삭제",
  file: "첨부",
  vote: "추천",
};
const optionTitles: Query = {
  company: "관계사",
  site: "연수원",
  inquiry: "일반 문의 유형",
  mysuni: "mySUNI 유형",
  academy: "연수원 문의 유형",
  faq: "FAQ 분류",
};
function Dashboard({ d }: { d: Data }) {
  const s = d.stats;
  return (
    <>
      <div className="section-title">
        <h1>운영 대시보드</h1>
        <small>{d.course.name}</small>
      </div>
      <div className="metrics">
        {[
          ["승인 대기", s.pending, "members?status=pending"],
          ["답변대기", s.total - s.done, "posts?state=wait"],
          ["24시간 이상 미답변", s.late, "posts?state=late"],
          [
            "오늘 접수",
            s.today,
            "posts?from=" + day(new Date().toISOString()).replaceAll(".", "-"),
          ],
          ["전체 가입자", s.members, "members"],
          ["전체 문의", s.total, "posts"],
          ["답변완료", s.done, "posts?state=done"],
        ].map(([k, n, p]) => (
          <a key={k} href={"/admin/" + p} className="panel">
            <small>{k}</small>
            <strong>{n}</strong>
          </a>
        ))}
      </div>
      <div className="homegrid">
        <section className="panel">
          <More href="/admin/posts">최근 등록된 문의</More>
          <List d={d} limit={6} />
        </section>
        <div className="rightcol">
          {["boards", "sites"].map((key, i) => (
            <div className="panel" key={key}>
              <h2>{i ? "연수원별" : "게시판별"} 문의</h2>
              {Object.entries((i ? s.sites : s.boards) || {}).map(([k, n]) => (
                <a
                  className="notice-line"
                  key={k}
                  href={
                    "/admin/posts?" +
                    (i ? "site" : "board") +
                    "=" +
                    encodeURIComponent(k)
                  }
                >
                  <span className="grow">{label(d.course, k)}</span>
                  <b>{n}건</b>
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>
      <section className="panel">
        <h2>관리자 활동 이력</h2>
        {d.logs?.map((l, i) => (
          <div key={i} className="notice-line">
            <time>{formatDateTime(l.created_at)}</time>
            {l.name} · {actions[l.action]}
            <small>{l.target?.slice(0, 8)}</small>
          </div>
        )) || <p className="empty">기록된 작업이 없습니다.</p>}
      </section>
    </>
  );
}
function Members({ d }: { d: Data }) {
  return (
    <>
      <h1>회원 관리</h1>
      <section className="panel">
        <Filters d={d} />
        <div className="section-title">
          <b>총 {d.total}명</b>
          <Form
            id="bulk"
            data={{ action: "approved" }}
            ask="선택한 교육생의 참여 자격을 확인했습니까?"
          >
            <button className="btn primary">선택 승인</button>
          </Form>
        </div>
        {d.members?.map((m) => {
          const can =
            m.uid !== d.me.uid &&
            m.role !== "owner" &&
            (d.level === 3 || m.role === "student");
          const ops =
            m.status === "approved"
              ? [
                  "blocked",
                  ...(d.level === 3
                    ? [m.role === "student" ? "admin" : "student"]
                    : []),
                ]
              : ["approved", ...(m.status === "pending" ? ["rejected"] : [])];
          return (
            <div className="member" key={m.uid}>
              {can && m.status === "pending" && (
                <input
                  aria-label={m.name + " 선택"}
                  type="checkbox"
                  form="bulk"
                  name="ids"
                  value={m.uid}
                />
              )}
              <div className="grow">
                <strong>{m.name}</strong> · {m.company}
                <div>
                  <small>
                    {roles[m.role]} · {day(m.created_at)} 신청 ·{" "}
                    {m.uid.slice(-6)}
                  </small>
                </div>
              </div>
              <span className="status">{roles[m.status]}</span>
              <div className="row">
                {can &&
                  ops.map((a) => (
                    <Act
                      style="tiny"
                      key={a}
                      ask={m.name + " 회원의 상태 또는 권한을 변경할까요?"}
                      data={{ action: a, ids: [m.uid] }}
                    >
                      {a === "approved"
                        ? m.status === "blocked"
                          ? "제한 해제"
                          : "승인"
                        : a === "student"
                          ? "관리자 회수"
                          : a === "admin"
                            ? "관리자 부여"
                            : roles[a]}
                    </Act>
                  ))}
              </div>
            </div>
          );
        }) || <p className="empty">검색 결과가 없습니다.</p>}
        <Pages d={d} />
      </section>
    </>
  );
}
function Settings({ d }: { d: Data }) {
  const c = d.course;
  return (
    <>
      <h1>과정 설정</h1>
      <Form
        className="stack"
        data={{ action: "settings" }}
        ask="운영 정보의 정확성과 공개 범위를 확인했습니까?"
      >
        <section className="panel stack">
          <h2>기본 정보 · {c.id}</h2>
          <label>
            과정명
            <input name="name" required defaultValue={c.name} />
          </label>
          <div className="grid2">
            {(["starts", "ends", "opens", "closes"] as const).map((k, i) => (
              <label key={k}>
                {
                  [
                    "교육 시작일",
                    "교육 종료일",
                    "사전 운영 시작일",
                    "게시판 운영 종료일",
                  ][i]
                }
                <input type="date" name={k} defaultValue={c[k] || ""} />
              </label>
            ))}
          </div>
          <div className="row">
            {(["active", "signup", "writing"] as const).map((k, i) => (
              <label key={k}>
                <input type="checkbox" name={k} defaultChecked={c[k]} />
                {[" 게시판 운영", " 신규 가입 허용", " 문의 작성 허용"][i]}
              </label>
            ))}
          </div>
          <label>
            관리자 문의 안내
            <input name="contact" defaultValue={c.contact} />
          </label>
          <label>
            외부 링크 · 한 줄에 HTTPS 주소 하나
            <textarea name="links" defaultValue={c.links} />
          </label>
          <label>
            승인된 개인정보 안내문 · 사내 검토가 끝나기 전에는 가입을 열지
            마세요
            <textarea rows={4} name="privacy" defaultValue={c.privacy} />
          </label>
        </section>
        <section className="panel stack">
          <h2>게시판 이름과 노출</h2>
          {Object.entries(c.boards).map(([k, b]) => (
            <div className="row" key={k}>
              <label>
                <input
                  name={"show-" + k}
                  type="checkbox"
                  defaultChecked={b.enabled}
                />{" "}
                노출
              </label>
              <input
                className="grow"
                aria-label={b.label}
                name={"menu-" + k}
                defaultValue={b.label}
                required
              />
            </div>
          ))}
        </section>
        <section className="panel stack">
          <h2>관계사·연수원·유형</h2>
          <small>
            한 줄에 하나씩 입력하세요. 목록에서 뺀 값은 기존 기록에 유지됩니다.
          </small>
          <div className="grid2">
            {Object.entries(optionTitles).map(([k, title]) => (
              <label key={k}>
                {title}
                <textarea
                  name={"opt-" + k}
                  rows={5}
                  defaultValue={c.options[k]?.join("\n")}
                />
              </label>
            ))}
          </div>
        </section>
        <button className="btn primary">설정 저장</button>
      </Form>
    </>
  );
}
function FaqEditor({ f }: { f?: Faq }) {
  return (
    <details className="panel">
      <summary>
        {f
          ? (f.published ? "[게시] " : "[검수 대기] ") + f.title
          : "＋ FAQ 등록"}
      </summary>
      {f?.source && (
        <a className="btn" href={"/posts/" + f.source}>
          원문 별도 확인
        </a>
      )}
      <Form className="stack" data={{ action: "faq", id: f?.id }}>
        <label>
          질문
          <input name="title" defaultValue={f?.title} required />
        </label>
        <label>
          일반화한 답변
          <textarea name="body" rows={5} required defaultValue={f?.body} />
        </label>
        <div className="grid2">
          <label>
            분류
            <input
              name="category"
              required
              list="faq-options"
              defaultValue={f?.category}
            />
          </label>
          <label>
            노출 순서
            <input
              name="position"
              type="number"
              required
              defaultValue={f?.position || 1}
            />
          </label>
        </div>
        <label>
          <input type="checkbox" name="review" value="yes" /> 개인정보와 개인
          사정을 제거하고 검수했습니다.
        </label>
        <label>
          <input
            type="checkbox"
            name="published"
            defaultChecked={f?.published}
          />{" "}
          게시 승인
        </label>
        <button className="btn primary">FAQ 저장</button>
      </Form>
      {f && (
        <Act data={{ action: "removeFaq", id: f.id }} ask="FAQ를 삭제할까요?">
          삭제
        </Act>
      )}
    </details>
  );
}
export function Admin({ d }: { d: Data }) {
  switch (d.tab) {
    case "admin":
      return <Dashboard d={d} />;
    case "admin-settings":
      return <Settings d={d} />;
    case "admin-members":
      return <Members d={d} />;
    case "admin-notice":
      return (
        <>
          <div className="section-title">
            <h1>공지 관리</h1>
            <Link
              prefetch={false}
              className="btn primary"
              href="/posts/new?board=notice"
            >
              공지 등록
            </Link>
          </div>
          <div className="panel">
            <NoticeList d={d} />
          </div>
        </>
      );
    case "admin-faq":
      return (
        <>
          <h1>FAQ 관리</h1>
          <datalist id="faq-options">
            {d.course.options.faq?.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
          <FaqEditor />
          {d.faqs
            ?.sort((a, b) => Number(a.published) - Number(b.published))
            .map((f) => (
              <FaqEditor key={f.id} f={f} />
            ))}
        </>
      );
    default:
      return (
        <>
          <Board d={d} />
          <details className="panel">
            <summary>답변 템플릿 관리</summary>
            {d.templates?.map((t) => (
              <div className="member" key={t.id}>
                <p className="grow">
                  {t.title} · {t.body}
                </p>
                <Act
                  data={{ action: "removeTemplate", id: t.id }}
                  ask="템플릿을 삭제할까요?"
                >
                  삭제
                </Act>
              </div>
            ))}
            <Form className="stack" data={{ action: "template" }}>
              <input name="title" placeholder="템플릿 이름" required />
              <textarea name="body" placeholder="자주 쓰는 답변" required />
              <button className="btn">템플릿 추가</button>
            </Form>
          </details>
        </>
      );
  }
}
