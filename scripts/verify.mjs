import assert from "node:assert/strict";
import { database, rpc, ids, seed, asUser, course } from "./database.mjs";
const db = await database();
try {
  const [me, other] = ids,
    owner = ids[30],
    staff = ids[31],
    wait = ids[28],
    outsider = ids[33];
  const read = (u, tab, opts = {}) =>
    rpc(db, u, "read", course, { tab, ...opts });
  const change = (u, action, data = {}) =>
    rpc(db, u, "change", course, { action, ...data });
  const deny = async (fn) => assert.rejects(fn);
  assert.equal((await rpc(db, null, "info")).signup, false);
  await deny(() => db.query("insert into auth.users(id) values ($1)", [me]));
  await seed(db);
  const stats = (await read(owner, "admin")).stats;
  assert.deepEqual(
    [stats.total, stats.done, stats.members, stats.pending],
    [70, 46, 33, 3],
  );
  assert.equal((await read(me, "faq")).faqs.length, 15);
  assert.equal((await read(me, "notice")).notices.length, 5);
  await deny(() => read(null, "home"));
  await deny(() => read(me, "admin"));
  for (const u of [wait, outsider]) {
    assert.equal((await read(u, "home")).level, 0);
    await deny(() => change(u, "create"));
  }
  console.log(
    "PASS 준비 상태 / 비회원 / 승인 대기 / 다른 차수 / 관리자 차단 / 기본 통계",
  );
  const data = {
    board: "inquiry",
    category: "기타",
    title: "시험 문의",
    body: "문의 내용",
    private: true,
  };
  const { id } = await change(me, "create", data);
  const detail = async (u) => (await read(u, "detail", { id })).posts?.[0];
  assert.equal(await detail(other), undefined);
  assert.equal((await detail(me)).title, data.title);
  assert.equal((await detail(staff)).private, true);
  await deny(() => change(other, "edit", { ...data, id }));
  await deny(() => change(other, "delete", { id }));
  await deny(() => change(me, "reply", { id, body: "가상" }));
  await change(me, "edit", { ...data, id, title: "제목 변경" });
  await change(me, "vote", { id });
  assert.equal((await detail(me)).likes, 1);
  await change(me, "vote", { id });
  assert.equal((await detail(me)).likes, 0);
  await change(staff, "assign", { id, assigned: owner });
  await change(owner, "reply", { id, body: "답변" });
  assert.equal((await detail(me)).reply, "답변");
  await change(owner, "reply", { id, body: "정정" });
  assert.equal((await detail(me)).reply, "정정");
  await change(owner, "unreply", { id });
  assert.equal((await detail(me)).reply, null);
  const { path } = await change(me, "file", {
    id,
    ext: "pdf",
    filename: "가상.pdf",
  });
  const upload = (u) =>
    asUser(db, u, (tx) =>
      tx.query("insert into storage.objects values('course-files',$1)", [path]),
    );
  await deny(() => upload(other));
  await upload(me);
  const files = (u) =>
    asUser(
      db,
      u,
      async (tx) =>
        (await tx.query("select * from storage.objects")).rows.length,
    );
  for (const [u, n] of [
    [me, 1],
    [other, 0],
    [owner, 1],
    [wait, 0],
    [outsider, 0],
  ])
    assert.equal(await files(u), n);
  console.log(
    "PASS 비공개 / 본인 수정 / 추천 취소 / 배정 / 답변 등록·수정·삭제 / Storage 정책 모형",
  );
  await deny(() => change(staff, "admin", { ids: [other] }));
  await change(owner, "admin", { ids: [other] });
  assert.equal(await files(other), 1);
  await change(owner, "student", { ids: [other] });
  assert.equal(await files(other), 0);
  await deny(() => read(other, "admin"));
  await change(staff, "approved", { ids: [wait, ids[27]] });
  assert.equal((await read(wait, "home")).level, 1);
  await change(staff, "blocked", { ids: [wait] });
  assert.equal((await read(wait, "home")).level, 0);
  await change(staff, "rejected", { ids: [wait] });
  assert.equal((await read(wait, "home")).me.status, "rejected");
  const candidate = await change(staff, "candidate", { id });
  assert.equal((await read(me, "faq")).faqs.length, 15);
  const faq = {
    ...candidate,
    title: "공통 질문",
    category: "일반",
    body: "공통 답변",
    published: true,
    position: 1,
  };
  await deny(() => change(staff, "faq", faq));
  await change(staff, "faq", { ...faq, review: "yes" });
  assert.equal((await read(me, "faq")).faqs.length, 16);
  await change(staff, "removeFaq", candidate);
  await change(me, "delete", { id });
  assert.equal(await files(me), 0);
  const notice = await change(owner, "create", {
    ...data,
    board: "notice",
    published: false,
  });
  assert.equal((await read(me, "notice")).notices.length, 5);
  await change(owner, "edit", {
    ...data,
    ...notice,
    board: "notice",
    published: true,
    pinned: true,
  });
  assert.equal((await read(me, "notice")).notices.length, 6);
  await change(owner, "delete", notice);
  const cfg = (await read(owner, "admin-settings")).course;
  await change(owner, "settings", { ...cfg, writing: false });
  await deny(() => change(me, "create", data));
  await change(owner, "settings", cfg);
  assert.equal((await read(me, "mine")).total, 18);
  console.log(
    "PASS 권한 부여·회수 / 일괄 승인·반려·제한 / FAQ 검수 / 공지 관리 / 설정 / 삭제 후 파일 차단",
  );
  await db.exec(`insert into auth.users(id,invited_at) select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,now() from generate_series(1,1867)i;
insert into camp.members(course,uid,name,company,status) select '2027-01',id,'가상 회원','가상 관계사','approved' from auth.users where id::text like '1000%';
insert into camp.posts(course,board,author,title,body,category)
select '2027-01','inquiry','${me}','검색용 '||i,'시험 내용','기타' from generate_series(1,3000)i;
insert into camp.replies(course,post,author,body) select '2027-01',id,'${owner}','답변' from camp.posts where title like '검색용 %' limit 1500;analyze camp.posts;`);
  for (const [tab, q] of [
    ["admin-members", {}],
    ["inquiry", { page: 2, q: "검색용" }],
    ["admin", {}],
  ]) {
    const start = performance.now();
    const res = await read(owner, tab, q);
    if (tab === "admin-members") assert.equal(res.total, 1900);
    else if (tab === "inquiry") {
      assert.equal(res.total, 3000);
      assert.equal(res.posts.length, 10);
    } else assert.equal(res.stats.total, 3070);
    console.log(
      "PASS",
      tab,
      res.total,
      Math.round(performance.now() - start),
      "ms",
    );
  }
  console.log(
    (
      await db.query(
        "explain select id from camp.posts where course='2027-01' and board='inquiry' and not deleted order by created_at desc limit 10",
      )
    ).rows,
  );
} catch (e) {
  console.error(
    e.message,
    e.where,
    e.stack?.split("\n").filter((a) => a.includes("verify.mjs")),
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
