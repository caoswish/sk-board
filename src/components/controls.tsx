"use client";
import { useState, type ReactNode, type FormEvent } from "react";
import {
  Lock,
  Paperclip,
  ChevronDown,
  UserRound,
  Menu,
  X,
  Moon,
  Sun,
} from "lucide-react";
import { type Course, type Post, type Query, boards, label } from "@/lib/model";
async function send(data: object) {
  const file = data instanceof FormData;
  const r = await fetch("/api/board", {
    method: "POST",
    headers: file
      ? { "X-Board": "1" }
      : { "Content-Type": "application/json", "X-Board": "1" },
    body: file ? data : JSON.stringify(data),
  });
  if (!r.ok) throw Error((await r.json()).error);
  return r.json();
}
type Props = {
  children: ReactNode;
  data?: Record<string, unknown>;
  to?: string;
  ask?: string;
  className?: string;
  id?: string;
};
export function Form({ children, data, to, ask, className, id }: Props) {
  const [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (ask && !window.confirm(ask))) return;
    setBusy(true);
    setMsg("");
    const form = new FormData(e.currentTarget);
    const obj: Record<string, unknown> = {
      ...data,
      ...Object.fromEntries(form),
    };
    delete obj.file;
    if (form.has("ids")) obj.ids = form.getAll("ids");
    if (obj.action === "approved" && !obj.ids) {
      setMsg("승인할 회원을 선택해 주세요.");
      setBusy(false);
      return;
    }
    if (obj.action === "settings") {
      const boards: Record<string, object> = {},
        options: Record<string, string[]> = {};
      for (const [key, s] of form) {
        if (key.startsWith("menu-"))
          boards[key.slice(5)] = {
            label: s,
            enabled: form.has("show-" + key.slice(5)),
          };
        if (key.startsWith("opt-"))
          options[key.slice(4)] = String(s)
            .split(/[\n,]/)
            .map((x) => x.trim())
            .filter(Boolean);
      }
      Object.assign(obj, {
        boards,
        options,
        active: form.has("active"),
        signup: form.has("signup"),
        writing: form.has("writing"),
      });
    }
    for (const k of ["private", "published", "pinned"]) obj[k] = form.has(k);
    let saved = "";
    try {
      const file = form.get("file");
      if (file instanceof File && file.size > 3145728)
        throw Error("파일은 3MB 이내로 선택해 주세요.");
      const result = await send(obj);
      if (result.message) {
        setMsg(result.message);
        setBusy(false);
        return;
      }
      if (file instanceof File && file.size) {
        saved = result.id;
        const f = new FormData();
        f.set("file", file);
        f.set("id", saved);
        await send(f);
      }
      if (to) window.location.assign(to.replace(":id", result.id));
      else window.location.reload();
    } catch (err) {
      if (saved) {
        window.alert(
          "글은 저장됐습니다. 첨부파일은 수정 화면에서 다시 등록해 주세요.",
        );
        window.location.assign(
          new URL("/posts/" + saved + "/edit", window.location.origin),
        );
        return;
      }
      setMsg(err instanceof Error ? err.message : "잠시 후 다시 시도하세요.");
      setBusy(false);
    }
  }
  return (
    <form
      method="post"
      id={id}
      onSubmit={submit}
      className={className}
      aria-busy={busy}
    >
      {children}
      {busy && <small>처리 중…</small>}
      {msg && (
        <p role="status" className="feedback">
          {msg}
        </p>
      )}
    </form>
  );
}
export function Act({
  children,
  style = "",
  ...props
}: Omit<Props, "children"> & { children: ReactNode; style?: string }) {
  return (
    <Form {...props}>
      <button className={"btn " + style}>{children}</button>
    </Form>
  );
}
export function Preview({ role }: { role: string }) {
  return (
    <details className="preview">
      <summary>
        로컬 미리보기{" "}
        <b>
          {
            (
              {
                student: "교육생",
                owner: "최고관리자",
                staff: "운영 관리자",
                other: "다른 교육생",
                pending: "승인 대기",
                guest: "비회원",
              } as Query
            )[role]
          }
        </b>
        <ChevronDown size={14} />
      </summary>
      <div className="popover">
        <small>가상 데이터 전용</small>
        {Object.entries({
          student: "교육생",
          other: "다른 교육생",
          owner: "최고관리자",
          staff: "운영 관리자",
          pending: "승인 대기",
          guest: "로그인 화면",
        }).map(([r, title]) => (
          <Act
            key={r}
            data={{ action: "demo", role: r }}
            to={
              r === "guest"
                ? "/login"
                : r === "owner" || r === "staff"
                  ? "/admin"
                  : "/"
            }
          >
            {title}
          </Act>
        ))}
      </div>
    </details>
  );
}
export function Drawer({ children }: { children: ReactNode }) {
  const [open, toggle] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="메뉴"
        aria-expanded={open}
        className="menu-icon"
        onClick={() => toggle(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <div className={"navlinks " + (open ? "visible-menu" : "")}>
        {children}
      </div>
    </>
  );
}
export function Theme() {
  const [dark, set] = useState(false);
  return (
    <button
      className="icon"
      aria-label="화면 모드 전환"
      onClick={() => {
        const next = document.documentElement.classList.toggle("dark");
        document.cookie =
          "theme=" + (next ? "dark" : "light") + ";path=/;SameSite=Lax";
        set(next);
      }}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
export function Editor({
  course: c,
  p,
  initial,
  admin,
}: {
  course: Course;
  p?: Post;
  initial: string;
  admin: boolean;
}) {
  const [b, select] = useState(p?.board || initial);
  const notice = b === "notice";
  const options = (k: string, previous?: string) =>
    Array.from(
      new Set([...(previous ? [previous] : []), ...(c.options[k] || [])]),
    ).map((x) => <option key={x}>{x}</option>);
  return (
    <Form
      className="panel stack"
      data={{ action: p ? "edit" : "create", id: p?.id, board: b }}
      to="/posts/:id"
    >
      {notice ? null : (
        <>
          <div className="grid2">
            <label>
              게시판
              <select
                value={b}
                onChange={(e) => select(e.target.value)}
                disabled={!!p}
              >
                {boards
                  .filter((x) => c.boards[x]?.enabled || admin)
                  .map((x) => (
                    <option value={x} key={x}>
                      {label(c, x)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              문의 유형
              <select
                key={b}
                name="category"
                required
                defaultValue={p?.category || ""}
              >
                <option value="">유형 선택</option>
                {options(b, p?.category)}
              </select>
            </label>
          </div>
          {b === "academy" && (
            <label>
              연수원
              <select name="site" required defaultValue={p?.site || ""}>
                <option value="">연수원 선택</option>
                {options("site", p?.site)}
              </select>
            </label>
          )}
          {b === "mysuni" && (
            <p className="hint">
              mySUNI와 문의게시판은 별도 계정입니다. 비밀번호나 인증번호는
              입력하지 마세요.
            </p>
          )}
        </>
      )}
      <label>
        제목
        <input
          name="title"
          required
          maxLength={150}
          defaultValue={p?.title}
          placeholder={notice ? "공지 제목" : "문의 제목을 입력해 주세요"}
        />
      </label>
      <label>
        내용
        <textarea
          name="body"
          required
          rows={7}
          maxLength={8000}
          defaultValue={p?.body}
          placeholder="개인정보를 제외하고 내용을 작성해 주세요."
        />
      </label>
      <label>
        <span className="row">
          <Paperclip size={16} />
          첨부파일 <small>PDF, PNG, JPG · 최대 3MB 1개</small>
        </span>
        <input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" />
        {p?.filename && <small>{p.filename} · 선택 시 교체</small>}
      </label>
      {notice ? (
        <>
          <div className="grid2">
            <label>
              게시 시작
              <input name="since" type="date" defaultValue={p?.since} />
            </label>
            <label>
              게시 종료
              <input
                name="until_date"
                type="date"
                defaultValue={p?.until_date}
              />
            </label>
          </div>
          <div className="row">
            <label>
              <input type="checkbox" name="pinned" defaultChecked={p?.pinned} />{" "}
              중요 공지 고정
            </label>
            <label>
              <input
                type="checkbox"
                name="published"
                defaultChecked={p?.published}
              />{" "}
              게시
            </label>
          </div>
        </>
      ) : (
        <label className="check">
          <input type="checkbox" name="private" defaultChecked={p?.private} />
          <Lock size={16} /> 비공개 문의{" "}
          <small>작성자와 과정 운영진만 열람</small>
        </label>
      )}
      <div className="row end">
        <a className="btn" href={p ? "/posts/" + p.id : "/"}>
          취소
        </a>
        <button className="btn primary">
          {p ? "수정 완료" : notice ? "공지 등록" : "문의 등록"}
        </button>
      </div>
    </Form>
  );
}
export function Reply({
  post,
  templates,
}: {
  post: Post;
  templates: { id: string; title: string; body: string }[];
}) {
  const [body, set] = useState(post.reply || "");
  return (
    <Form className="stack" data={{ action: "reply", id: post.id }}>
      <label>
        답변 템플릿
        <select value="" onChange={(e) => set(e.target.value)}>
          <option value="">직접 작성 또는 템플릿 선택</option>
          {templates.map((t) => (
            <option key={t.id} value={t.body}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <textarea
        aria-label="답변"
        name="body"
        value={body}
        required
        onChange={(e) => set(e.target.value)}
        rows={5}
      />
      <button className="btn primary">
        {post.reply ? "답변 수정" : "답변 등록"}
      </button>
    </Form>
  );
}
export function ProfileLink({ name }: { name: string }) {
  return (
    <a href="/account" className="profile" aria-label="계정 정보">
      <UserRound size={17} />
      <span>{name}</span>
    </a>
  );
}
