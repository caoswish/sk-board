import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const origin = "http://localhost:3000";
const pg = await browser.newPage({ viewport: { width: 390, height: 844 } });
pg.setDefaultTimeout(35000);
pg.on("response", (r) => {
  if (r.url().includes("api/board"))
    console.log(r.status(), r.request().method());
});
pg.on("dialog", (d) => d.accept());
pg.on("pageerror", (e) => console.log("페이지 오류", e.message.slice(0, 130)));
const goto = async (p) => {
  await pg.goto(origin + p);
  await pg.waitForTimeout(1500);
};
const button = (name) => pg.getByRole("button", { name, exact: true });
const input = (name) => pg.locator('[name="' + name + '"]');
async function submit(name) {
  console.log("click", name);
  await Promise.all([
    pg.waitForNavigation({ waitUntil: "load", timeout: 40000 }),
    button(name).first().click(),
  ]);
  await pg.waitForTimeout(1100);
}
async function role(name) {
  await pg.locator(".preview summary").click();
  await submit(name);
}
try {
  await goto("/login");
  await submit("교육생으로 보기");
  await pg.getByText("무엇이 궁금하신가요?").waitFor();
  await goto("/posts/new");
  await input("category").selectOption({ label: "기타" });
  await input("title").fill("자동확인용 문의");
  await input("body").fill("가상 자료");
  await input("private").check();
  await input("file").setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 synthetic"),
  });
  await submit("문의 등록");
  const url = new URL(pg.url()).pathname;
  assert.match(url, /posts\/[a-f0-9-]{36}$/);
  const file = await pg.getByText("test.pdf").getAttribute("href");
  assert.equal((await pg.request.get(origin + file)).status(), 200);
  await submit("추천 0");
  await button("추천 1").waitFor();
  await goto(url + "/edit");
  await input("title").fill("변경한 가상 문의");
  await submit("수정 완료");
  await goto("/inquiry");
  await input("q").fill("변경한 가상");
  await button("검색").click();
  await pg
    .locator(".postline")
    .filter({ hasText: "변경한 가상 문의" })
    .waitFor();
  console.log("PASS 모바일 문의 등록·첨부·추천·수정·검색");
  await role("다른 교육생");
  await goto(url);
  assert.equal(await pg.getByText("가상 자료").count(), 0);
  assert.equal((await pg.request.get(origin + file)).status(), 404);
  await role("최고관리자");
  await pg.getByText("운영 대시보드").waitFor();
  await goto(url);
  await input("assigned").selectOption({ index: 1 });
  await submit("담당자 지정");
  await input("body").fill("시험 답변");
  await submit("답변 등록");
  await role("교육생");
  await goto(url);
  await pg.getByText("시험 답변").waitFor();
  await submit("삭제");
  assert.equal((await pg.request.get(origin + file)).status(), 404);
  console.log("PASS 다른 교육생 차단·담당자 지정·관리자 답변·교육생 조회·삭제");
  await goto("/faq");
  await pg.locator(".question summary").first().click();
  assert.ok(await pg.locator(".question[open]").count());
  await goto("/account");
  await submit("로그아웃");
  await pg.locator("h1").filter({ hasText: "로그인" }).waitFor();
  await goto("/signup");
  await input("name").fill("가상 신청자");
  await input("company").selectOption({ index: 1 });
  await input("email").fill("test@example.invalid");
  const pass = crypto.randomUUID();
  await input("password").fill(pass);
  await input("confirmPassword").fill(pass);
  await input("consent").check();
  await button("가입 신청").click();
  await pg.getByText(/가상 가입을 접수/).waitFor();
  await role("최고관리자");
  await goto("/admin/members");
  await pg.getByText("가상 신청자").first().waitFor();
  await pg.getByLabel("가상 신청자 선택").first().check();
  await submit("선택 승인");
  await goto("/admin/members?q=" + encodeURIComponent("가상 신청자"));
  assert.match(await pg.locator(".member").first().innerText(), /승인 완료/);
  console.log("PASS FAQ 펼치기·모의 로그아웃·가상 신청·승인");
} catch (e) {
  console.error(
    e.message,
    pg.url(),
    await pg
      .locator(".feedback")
      .allTextContents()
      .catch(() => []),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
