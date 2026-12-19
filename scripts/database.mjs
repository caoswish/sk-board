import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
export const course = "2027-01";
export const ids = Array.from(
  { length: 35 },
  (_, i) => "00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
);
export async function database() {
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key, raw_user_meta_data jsonb, raw_app_meta_data jsonb, invited_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text primary key);alter table storage.objects enable row level security;
grant usage on schema storage,auth to authenticated,anon;grant select,insert on storage.objects to authenticated;`);
  for (const file of readdirSync("supabase/migrations")
    .filter((x) => x.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  return db;
}
export async function asUser(db, uid, fn) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role " + (uid ? "authenticated" : "anon"));
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
      uid || "",
    ]);
    return fn(tx);
  });
}
export function rpc(db, uid, fn, c = course, d = {}) {
  if (!["info", "read", "change"].includes(fn)) throw Error("operation");
  return asUser(
    db,
    uid,
    async (tx) =>
      (
        await tx.query(
          "select public.course_" +
            fn +
            (fn === "info" ? "($1)" : "($1,$2::jsonb)") +
            " as value",
          fn === "info" ? [c] : [c, JSON.stringify(d)],
        )
      ).rows[0].value,
  );
}
export async function seed(db) {
  await db.exec(`update camp.courses set active=true,writing=true,signup=true,privacy='미리보기용 예시입니다. 실제 개인정보는 입력하지 마세요.';
insert into camp.courses(id,name,active) values('2027-07','가상 과정 · 2027년 7월',true);
insert into camp.boards(course,code,label) select '2027-07',code,label from camp.boards;
insert into camp.options(course,kind,label) values ('2027-01','company','가상 관계사 A'),('2027-01','company','가상 관계사 B'),('2027-01','site','가상 연수원 A'),('2027-01','site','가상 연수원 B');
insert into auth.users(id,invited_at) select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid, now() from generate_series(1,34) i;
insert into camp.members(course,uid,name,company,role,status)
select '2027-01',('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
case when i>30 then '운영자 '||(i-30) else '교육생 '||lpad(i::text,2,'0') end,case when i%2=0 then '가상 관계사 B' else '가상 관계사 A' end,
case when i=31 then 'owner' when i>30 then 'admin' else 'student' end,case when i in (28,29,30) then 'pending' else 'approved' end from generate_series(1,33) i;
insert into camp.members(course,uid,name,company,role,status) values ('2027-07','${ids[33]}','다른 차수','가상 관계사','student','approved'),('2027-07','${ids[30]}','운영자 1','가상 관계사','owner','approved');
insert into camp.templates(course,title,body) values ('2027-01','접수 안내','안녕하세요. 문의하신 내용을 확인하고 있습니다. 확인되는 대로 안내드리겠습니다.');
`);
  const sets = [
    [
      "inquiry",
      30,
      ["과정 내용", "이동/숙소", "기타"],
      [
        "입소 당일 준비물은 어디에서 확인하나요?",
        "셔틀버스 탑승 장소를 변경할 수 있나요?",
        "교육 참여 확인서 발급 방법이 궁금합니다",
        "사전 과제 제출 기한을 확인하고 싶어요",
        "숙소 배정 결과는 어디서 보나요?",
        "개인 노트북을 가져가도 될까요?",
      ],
    ],
    [
      "mysuni",
      20,
      ["사전학습", "로그인 및 접속", "학습 이수"],
      [
        "사전학습 진도율이 반영되지 않아요",
        "가계정으로 로그인할 수 없어요",
        "수강 완료 후 이수 확인은 어떻게 하나요?",
        "학습 영상 재생이 중간에 멈춰요",
        "모바일에서도 사전학습이 가능한가요?",
      ],
    ],
    [
      "academy",
      20,
      ["시설", "식사", "교육장"],
      [
        "연수원 안에 세탁실이 있나요?",
        "알레르기가 있는 경우 식사를 어떻게 신청하나요?",
        "교육장 위치와 이동 경로가 궁금합니다",
        "숙소에 수건이 제공되나요?",
        "공용 프린터를 사용할 수 있나요?",
      ],
    ],
  ];
  let rows = [],
    n = 0;
  for (let i = 0; i < 30; i++)
    for (const [board, count, cats, titles] of sets) {
      if (i >= count) continue;
      const j = ++n;
      rows.push({
        board,
        author: ids[j % 4 === 1 ? 0 : 1 + (j % 26)],
        category: cats[i % 3],
        site: board === "academy" ? "가상 연수원 " + (i % 2 ? "B" : "A") : null,
        title:
          titles[i % titles.length] +
          (i >= titles.length ? " · " + (i + 1) : ""),
        body:
          "안녕하세요. " +
          titles[i % titles.length] +
          "\n관련 안내나 확인 방법을 알려주시면 감사하겠습니다.",
        private: j % 7 === 0 || j === 5,
        n: j,
      });
    }
  await db.query(
    `insert into camp.posts(course,board,author,category,site,title,body,private,created_at)
select '2027-01',board,author,category,site,title,body,private,now()-(case when n<=6 then n*19 else n*85 end)*interval '1 minute'
from jsonb_to_recordset($1) as a(board text,author uuid,category text,site text,title text,body text,private boolean,n int)`,
    [JSON.stringify(rows)],
  );
  await db.exec(`insert into camp.replies(course,post,author,body)
select course,id,'${ids[31]}','안녕하세요. 해당 항목은 과정 안내문에서 확인하실 수 있습니다. 추가 확인이 필요하면 운영진에게 문의해 주세요.' from (select *,row_number() over(order by created_at desc) n from camp.posts) t where n%3<>1;
insert into camp.posts(course,board,author,category,title,body,pinned,created_at)
select '2027-01','notice','${ids[30]}','공지',title,'과정에 참여하시는 신입구성원 여러분을 환영합니다.'||chr(10)||'이 안내는 미리보기용 예시입니다. 실제 일정과 준비물은 확정 후 공지합니다.',i=1,now()-i*interval '1 day'
from unnest(array['신입구성원과정 입소 안내 및 준비물','mySUNI 사전학습 수강 안내','연수원별 셔틀버스 이용 안내','문의게시판 이용 방법과 유의사항','교육 기간 중 생활 안내']) with ordinality as t(title,i);
insert into camp.faqs(course,category,title,body,position,published)
select '2027-01',(array['과정 안내','mySUNI','연수원'])[((i-1)%3)+1],title,'미리보기용 답변입니다. 공지사항의 과정별 안내를 먼저 확인해 주세요. 개인별 확인이 필요하면 비공개 문의를 이용해 주세요.',i,true
from unnest(array['입소 시 어떤 준비물이 필요한가요?','mySUNI 가계정은 어떻게 확인하나요?','연수원별 이동 방법이 궁금해요.','교육 일정을 어디에서 확인하나요?','진도율이 반영되지 않으면 어떻게 하나요?','숙소는 어떻게 배정되나요?','복장 기준이 있나요?','가계정 비밀번호를 잊었어요.','식단은 어디에서 볼 수 있나요?','참여 확인서가 필요해요.','커뮤니티에는 어떻게 참여하나요?','교육장 내 무선 인터넷을 사용할 수 있나요?','개인 문의를 비공개로 작성할 수 있나요?','사전학습은 모바일로 가능한가요?','연수원에 짐을 미리 보내도 되나요?']) with ordinality as t(title,i);`);
}
