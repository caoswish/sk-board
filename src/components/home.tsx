import Link from "next/link";
import {
  MessagesSquare,
  BookOpen,
  Building2,
  ChevronRight,
  PenLine,
  ArrowUpRight,
  Pin,
} from "lucide-react";
import { type Data, boards, paths, label } from "@/lib/model";
import { List, NoticeList, More } from "./post-list-item";
export function Home({ d }: { d: Data }) {
  const c = d.course;
  return (
    <div className="home">
      <section className="hero">
        <div>
          <div className="eyebrow">{c.name}</div>
          <h1>무엇이 궁금하신가요?</h1>
          <div className="row">
            {c.writing && boards.some((b) => c.boards[b]?.enabled) && (
              <Link prefetch={false} href="/posts/new" className="btn primary">
                <PenLine size={18} />
                문의 등록
              </Link>
            )}
            <a href="/my-posts" className="btn ghost">
              내 문의 <ArrowUpRight size={17} />
            </a>
          </div>
        </div>
      </section>
      <div className="cards">
        {boards.map((b, i) => {
          const Icon = [MessagesSquare, BookOpen, Building2][i];
          return (
            c.boards[b]?.enabled && (
              <a href={paths[b]} className={"card tone" + i} key={b}>
                <div className="tile">
                  <Icon size={25} />
                </div>
                <div className="grow">
                  <strong>{label(c, b)}</strong>
                  <small>
                    {
                      [
                        "과정 진행, 준비물, 이동",
                        "사전학습, 로그인, 학습 이수",
                        "교육장, 숙소, 식사",
                      ][i]
                    }
                  </small>
                </div>
                <ChevronRight size={19} />
              </a>
            )
          );
        })}
      </div>
      <div className="homegrid">
        <div className="panel">
          <More href="/my-posts">내 문의 현황</More>
          <div className="counts">
            {[
              ["전체 문의", d.my.total, ""],
              ["답변대기", d.my.total - d.my.done, "wait"],
              ["답변완료", d.my.done, "done"],
            ].map(([title, n, state]) => (
              <a key={title} href={"/my-posts?state=" + state}>
                <span>{title}</span>
                <b>{n}</b>
              </a>
            ))}
          </div>
          <h2>최근 문의</h2>
          <List d={d} limit={5} />
        </div>
        <div className="rightcol">
          {c.boards.notice?.enabled && (
            <section className="panel">
              <More href="/notices">
                <Pin size={18} />
                {label(c, "notice")}
              </More>
              <NoticeList d={d} limit={4} />
            </section>
          )}
          {c.boards.faq?.enabled && (
            <section className="panel">
              <More href="/faq">자주 묻는 질문</More>
              {d.faqs?.slice(0, 4).map((f) => (
                <a
                  key={f.id}
                  href={"/faq?q=" + encodeURIComponent(f.title)}
                  className="notice-line"
                >
                  <strong className="accent">Q</strong>
                  <span className="grow">{f.title}</span>
                  <ChevronRight size={15} />
                </a>
              ))}
              {!d.faqs?.length && (
                <p className="empty">등록된 질문이 없습니다.</p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
