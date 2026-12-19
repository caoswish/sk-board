import { LockKeyhole, Paperclip, ThumbsUp } from "lucide-react";
import { type Data, label, paths } from "@/lib/model";
import { formatDateTime } from "@/lib/format-date";
import { Act, Form, Reply } from "./controls";
import { Status } from "./post-list-item";
export function Detail({ d }: { d: Data }) {
  const p = d.posts?.[0],
    admin = d.level >= 2;
  if (!p) return <p className="panel">게시물이 없거나 열람 권한이 없습니다.</p>;
  const notice = p.board === "notice",
    id = p.id;
  const back = admin && !notice ? "/admin/posts" : paths[p.board];
  const file = "/api/board?path=" + encodeURIComponent(p.path);
  return (
    <div className="narrow stack">
      <a href={back}>← {label(d.course, p.board)} 목록</a>
      <article className="panel stack">
        <div className="row">
          {!notice && <Status p={p} />}
          <small>
            {p.site} {p.category}
          </small>
          {p.private && (
            <span className="row">
              <LockKeyhole size={15} />
              비공개
            </span>
          )}
        </div>
        <h1>{p.title}</h1>
        <small>
          {admin ? p.writer : ""} {formatDateTime(p.created_at)}
        </small>
        <p className="prose">{p.body}</p>
        {p.path && (
          <>
            <a href={file} className="btn" target="_blank" rel="noreferrer">
              <Paperclip size={16} />
              {p.filename}
            </a>
            {notice && !p.path.endsWith(".pdf") && (
              <a
                className="attachment"
                href={file}
                style={{ backgroundImage: "url(" + file + ")" }}
                aria-label="첨부 이미지 원본 보기"
              />
            )}
          </>
        )}
        <div className="row">
          {!notice && (
            <Act data={{ action: "vote", id }} style={p.liked ? "active" : ""}>
              <ThumbsUp size={16} />
              추천 {p.likes}
            </Act>
          )}
          {(p.mine || (admin && notice)) && (
            <>
              <a className="btn" href={"/posts/" + id + "/edit"}>
                수정
              </a>
              <Act
                data={{ action: "delete", id }}
                ask="게시물을 삭제하시겠습니까?"
                to={back}
              >
                삭제
              </Act>
            </>
          )}
        </div>
      </article>
      {!notice && (
        <section className="panel stack">
          <div className="section-title">
            <h2>운영진 답변</h2>
            {p.reply && <small>{formatDateTime(p.answered_at)}</small>}
          </div>
          {p.reply ? (
            <p className="prose">{p.reply}</p>
          ) : (
            <p>아직 등록된 답변이 없습니다.</p>
          )}
          {admin && (
            <>
              <Form className="row" data={{ action: "assign", id }}>
                <select
                  aria-label="담당자"
                  name="assigned"
                  defaultValue={p.assigned || ""}
                >
                  <option value="">미배정</option>
                  {d.staff.map((m) => (
                    <option value={m.uid} key={m.uid}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <button className="btn">담당자 지정</button>
              </Form>
              <Reply post={p} templates={d.templates} />
              <div className="row">
                {p.reply && (
                  <Act
                    ask="답변 삭제 후 답변대기로 변경됩니다. 계속할까요?"
                    data={{ action: "unreply", id }}
                  >
                    답변 삭제
                  </Act>
                )}
                <Act data={{ action: "candidate", id }} to="/admin/faq">
                  FAQ 후보로 추가
                </Act>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
