import { Act, Form } from "./controls";
import { type Data, roles } from "@/lib/model";
export function Auth({ d }: { d: Data }) {
  const { tab, demo, course: c } = d,
    signup = tab === "signup",
    reset = tab === "reset",
    forgot = tab === "forgot",
    login = tab === "login";
  if (tab === "account" || (!signup && !forgot && !login && !reset)) {
    const status = d.me?.status;
    return (
      <div className="panel auth stack">
        <h1>{d.level ? "내 계정" : roles[status] || "이용 안내"}</h1>
        {d.me && (
          <p>
            {d.me.name} · {d.me.company}
            <br />
            {roles[d.me.role]} · {roles[status]}
          </p>
        )}
        <p>{d.email}</p>
        {!d.level && (
          <p>
            {status === "pending"
              ? "이메일 인증 후 운영진의 참여 대상 확인이 필요합니다."
              : status === "approved"
                ? "게시판 운영 기간이 아닙니다."
                : "이 과정의 이용 권한을 운영진에게 확인해 주세요."}
          </p>
        )}
        {d.level > 0 && (
          <>
            <a className="btn" href="/my-posts">
              내 문의
            </a>
            <a className="btn" href="/reset-password">
              비밀번호 변경
            </a>
          </>
        )}
        <Act data={{ action: "logout" }} to="/login">
          로그아웃
        </Act>
      </div>
    );
  }
  const title = signup
    ? "회원가입"
    : forgot
      ? "비밀번호 찾기"
      : reset
        ? "비밀번호 변경"
        : "로그인";
  const closed = signup && (!c.active || !c.signup || !c.privacy);
  return (
    <div className="panel auth stack">
      <div className="eyebrow">{c.name}</div>
      <h1>{title}</h1>
      {d.q.expired && <p>인증 링크가 만료되었거나 사용되었습니다.</p>}
      {!c.active && (
        <p className="hint">
          운영 준비 중입니다. 일반 가입과 문의 접수는 열리지 않았습니다.
        </p>
      )}
      {demo && (
        <p className="hint">
          {signup
            ? "시험용으로 이름은 가상으로 시작하고 이메일은 @example.invalid로 끝나야 합니다. 실제 개인정보를 입력하지 마세요."
            : "가상 데이터 미리보기입니다. 실제 인증과 메일 발송은 연결하지 않습니다."}
        </p>
      )}
      {demo && login && (
        <div className="row">
          <Act
            data={{ action: "demo", role: "student" }}
            to="/"
            style="primary"
          >
            교육생으로 보기
          </Act>
          <Act data={{ action: "demo", role: "owner" }} to="/admin">
            관리자로 보기
          </Act>
        </div>
      )}
      {closed ? (
        <p>현재 가입 신청을 받지 않습니다.</p>
      ) : (
        <Form
          className="stack"
          data={{ action: reset ? "password" : tab }}
          to={login ? "/" : undefined}
        >
          {signup && (
            <>
              <label>
                이름
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={60}
                />
              </label>
              <label>
                소속 관계사
                <select name="company" required defaultValue="">
                  <option value="">관계사 선택</option>
                  {c.options.company?.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {!reset && (
            <label>
              이메일
              <input
                name="email"
                required
                type="email"
                autoComplete="email"
                placeholder={demo ? "test@example.invalid" : "이메일 주소"}
                disabled={demo && !signup}
              />
            </label>
          )}
          {!forgot && (
            <label>
              {reset ? "새 비밀번호" : "비밀번호"}
              <input
                type="password"
                required
                name="password"
                autoComplete={login ? "current-password" : "new-password"}
                minLength={login ? 1 : 10}
                placeholder={login ? "비밀번호 입력" : "10자 이상"}
                disabled={demo && !signup}
              />
            </label>
          )}
          {(signup || reset) && (
            <label>
              비밀번호 확인
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                required
                disabled={demo && !signup}
              />
            </label>
          )}
          {signup && (
            <>
              <p className="hint prose">{c.privacy}</p>
              <label>
                <input type="checkbox" required name="consent" value="yes" />{" "}
                개인정보 안내를 확인하고 동의합니다.
              </label>
              <small>
                메일 인증과 운영진의 참여 대상 확인 후 이용할 수 있습니다.
              </small>
            </>
          )}
          <button className="btn primary" disabled={demo && !signup}>
            {forgot ? "재설정 링크 요청" : signup ? "가입 신청" : title}
          </button>
        </Form>
      )}
      <div className="row">
        {login ? (
          <>
            <a href="/forgot-password">비밀번호 찾기</a>
            <a href="/signup">회원가입</a>
          </>
        ) : (
          <a href="/login">로그인으로 돌아가기</a>
        )}
      </div>
    </div>
  );
}
