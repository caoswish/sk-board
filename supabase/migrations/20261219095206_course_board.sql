-- 신규 전용 설치. API에는 public만 노출한다.
begin;
create schema camp;
revoke all on schema camp from public;
grant usage on schema camp to anon,authenticated;
create table camp.courses(
 id text primary key check(id ~ '^[0-9]{4}-[0-9]{2}$'), name text not null check(length(trim(name)) between 1 and 100),
 starts date, ends date, opens date, closes date, active boolean not null default false,
 signup boolean not null default false, writing boolean not null default false,
 contact text not null default '', links text not null default '', privacy text not null default '',
 check(starts<=ends),check(opens<=closes),check(not signup or length(trim(privacy))>0));
create table camp.boards(course text references camp.courses,code text check(code in ('inquiry','mysuni','academy','faq','notice')),
 label text not null check(trim(label)<>''), enabled boolean not null default true,primary key(course,code));
-- 명칭 변경 시 과거 명칭을 남기고 새 항목을 추가한다.
create table camp.options(course text references camp.courses,kind text check(kind in ('company','site','inquiry','mysuni','academy','faq')),
 label text check(length(trim(label)) between 1 and 80),enabled boolean not null default true, primary key(course,kind,label));
create table camp.members(course text references camp.courses,uid uuid references auth.users(id),
 name text not null check(length(trim(name)) between 1 and 60), company text not null, role text not null default 'student' check(role in ('student','admin','owner')),
 status text not null default 'pending' check(status in ('pending','approved','rejected','blocked')),
 consent_at timestamptz not null default now(),primary key(course,uid));
create index membership on camp.members(uid,status);
create index directory on camp.members(course,status,role);
create table camp.posts(id uuid primary key default gen_random_uuid(),course text not null,board text not null check(board<>'faq'),
 author uuid not null, category text not null,site text,title text not null check(length(trim(title)) between 1 and 150),
 body text not null check(length(trim(body)) between 1 and 8000), private boolean not null default false,
 assigned uuid, pinned boolean not null default false,published boolean not null default true,
 since date,until_date date,deleted boolean not null default false, unique(course,id),
 foreign key(course,author) references camp.members,foreign key(course,assigned) references camp.members,
 foreign key(course,board) references camp.boards, check(since<=until_date),check(board<>'academy' or site is not null));
create table camp.replies(course text not null,post uuid primary key,author uuid not null, body text not null check(length(trim(body)) between 1 and 8000),
 foreign key(course,post) references camp.posts(course,id),foreign key(course,author) references camp.members);
create table camp.votes(post uuid references camp.posts,uid uuid references auth.users,primary key(post,uid));
create table camp.files(path text primary key,post uuid unique not null references camp.posts, filename text not null check(length(filename) between 1 and 140),
 uploader uuid not null references auth.users, constraint safe_path check(path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|png|jpg|jpeg)$'));
create table camp.faqs(id uuid primary key default gen_random_uuid(),course text not null references camp.courses,category text not null,
 title text not null check(length(trim(title)) between 1 and 150), body text not null check(length(trim(body)) between 1 and 8000),
 position int not null default 0,published boolean not null default false, source uuid,foreign key(course,source) references camp.posts(course,id));
create table camp.templates(id uuid primary key default gen_random_uuid(),course text not null references camp.courses,
 title text not null check(trim(title)<>''),body text not null check(trim(body)<>''));
create table camp.logs(id bigint generated always as identity primary key,course text not null,actor uuid not null,action text not null,target text, foreign key(course,actor) references camp.members);
create function camp.stamp() returns trigger language plpgsql set search_path='' as $$begin new.updated_at=now();return new;end$$;
do $$declare t text; begin
foreach t in array array['courses','boards','options','members','posts','replies','votes','files','faqs','templates','logs'] loop
execute format('alter table camp.%I add created_at timestamptz not null default now(), add updated_at timestamptz not null default now()',t);
execute format('create trigger stamp before update on camp.%I for each row execute function camp.stamp()',t);
execute format('alter table camp.%I enable row level security',t);
execute format('grant select on camp.%I to authenticated',t);
end loop;end$$;
create index feed_order on camp.posts(course,board,created_at desc) where not deleted;
create index recent on camp.posts(course,created_at desc) where not deleted;
create index mine on camp.posts(course,author,created_at desc);
create index handlers on camp.posts(course,assigned);
create index locations on camp.posts(course,site);
create index faq_order on camp.faqs(course,position);
create index history on camp.logs(course,created_at desc);
create index responders on camp.replies(course,author);
create index answers on camp.replies(course,post);
create index voting on camp.votes(uid);
create index origins on camp.faqs(course,source);
create index uploads on camp.files(uploader);
create index phrases on camp.templates(course);
create index actors on camp.logs(course,actor);
create function camp.today() returns date language sql stable set search_path='' as $$select (now() at time zone 'Asia/Seoul')::date$$;
create function camp.level(c text) returns int language sql stable security definer set search_path='' as $$
 select coalesce((select case when m.role='owner' then 3 when m.role='admin' then 2
 when x.active and coalesce(x.opens<=camp.today(),true) and coalesce(x.closes>=camp.today(),true) then 1 else 0 end
 from camp.members m join camp.courses x on x.id=m.course where m.course=c and m.uid=(select auth.uid()) and m.status='approved'),0)$$;
create function camp.visible(c text,b text) returns boolean language sql stable security definer set search_path='' as $$
select camp.level(c)>=2 or (camp.level(c)=1 and exists(select from camp.boards where course=c and code=b and enabled))$$;
create function camp.allowed(c text) returns boolean language sql stable set search_path='' as $$select camp.level(c)>1$$;
-- 요청마다 한 번만 권한 목록을 계산하여 행마다 반복되는 권한 조회를 줄인다.
create function camp.staff_courses() returns text[] language sql stable security definer set search_path='' as $$
select coalesce(array_agg(course),'{}') from camp.members where uid=(select auth.uid()) and role in ('owner','admin') and status='approved'$$;
create function camp.menus() returns text[] language sql stable security definer set search_path='' as $$
select coalesce(array_agg(b.course||':'||code),'{}') from camp.boards b join camp.members m using(course) join camp.courses c on b.course=c.id
where m.uid=(select auth.uid()) and m.status='approved' and c.active and b.enabled and coalesce(opens<=camp.today(),true) and coalesce(closes>=camp.today(),true)$$;
grant select on camp.courses,camp.options,camp.boards to anon;
create policy course on camp.courses for select to anon,authenticated using(true);
create policy menu on camp.boards for select to anon,authenticated using(enabled or camp.allowed(course));
create policy options on camp.options for select to anon,authenticated using((enabled and kind='company') or camp.allowed(course) or (enabled and camp.level(course)>0));
create policy profile on camp.members for select to authenticated using(uid=(select auth.uid()) or course=any((select camp.staff_courses())::text[]));
create policy posts on camp.posts for select to authenticated using(not deleted and (course=any((select camp.staff_courses())::text[]) or ((course||':'||board)=any((select camp.menus())::text[]) and (not private or author=(select auth.uid())) and published and coalesce(since<=camp.today(),true) and coalesce(until_date>=camp.today(),true))));
create policy replies on camp.replies for select to authenticated using(exists(select from camp.posts where id=post));
create policy votes on camp.votes for select to authenticated using(exists(select from camp.posts where id=post));
create policy files on camp.files for select to authenticated using(exists(select from camp.posts where id=post));
create policy answers on camp.faqs for select to authenticated using(camp.visible(course,'faq') and (published or camp.allowed(course)));
create policy templates on camp.templates for select to authenticated using(camp.allowed(course));
create policy history on camp.logs for select to authenticated using(camp.allowed(course));
-- 공개 API에 테이블을 두지 않는다. 로그인 전에는 가입에 필요한 설정만 반환한다.
create view camp.feed with (security_invoker=true) as
 select p.*,r.body as reply,r.updated_at as answered_at,p.author=auth.uid() as mine,
 (select count(*) from camp.votes v where v.post=p.id) as likes,
 exists(select from camp.votes v where v.post=p.id and v.uid=auth.uid()) as liked,
 f.path,f.filename,m.name as writer from camp.posts p left join camp.replies r on r.post=p.id
 left join camp.files f on f.post=p.id left join camp.members m on m.uid=p.author and m.course=p.course;
grant select on camp.feed to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('course-files','course-files',false,3145728,array['image/png','image/jpeg','application/pdf']);
create policy course_download on storage.objects for select to authenticated using(bucket_id='course-files' and exists(select from camp.files f where f.path=name));
create policy course_upload on storage.objects for insert to authenticated with check(bucket_id='course-files'
 and exists(select from camp.files f where f.path=name and f.uploader=(select auth.uid()) and f.created_at>now()-interval '10 minutes'));
create function public.course_info(c text) returns jsonb language sql stable security invoker set search_path='' as $$
 select to_jsonb(x)||jsonb_build_object('boards',(select jsonb_object_agg(code,jsonb_build_object('label',label,'enabled',enabled)) from camp.boards where course=c),
 'options',coalesce((select jsonb_object_agg(kind,labels) from (select kind,jsonb_agg(label order by created_at,label) labels from camp.options where course=c and enabled group by kind) t),'{}'::jsonb))
 from camp.courses x where id=c$$;

create function public.course_read(c text,q jsonb) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare u uuid:=auth.uid(); lvl int:=camp.level(c); result jsonb; tab text:=q->>'tab';
 skip int:=(greatest(1,least(100000,coalesce((q->>'page')::int,1)))-1)*10; search text:=coalesce(trim(q->>'q'),'');
begin
 if u is null then raise exception 'auth';end if;
 result:=jsonb_build_object('level',lvl,'me',(select to_jsonb(m) from camp.members m where course=c and uid=u),
 'course',public.course_info(c),'courses',(select jsonb_agg(course order by course) from camp.members where uid=u));
 if lvl=0 then return result;end if;
 if tab like 'admin%' and lvl<2 then raise exception 'denied';end if;
 if tab in ('faq','home','admin-faq') then
 result:=result||jsonb_build_object('faqs',(select jsonb_agg(f order by position,created_at desc) from camp.faqs f where course=c and (published or tab='admin-faq')));end if;
 if tab in ('home','notice','admin-notice') then
 result:=result||jsonb_build_object('notices',(select jsonb_agg(to_jsonb(p)-'author'-'assigned' order by pinned desc,created_at desc) from camp.feed p where course=c and board='notice' and (tab='admin-notice' or (published and coalesce(since<=camp.today(),true) and coalesce(until_date>=camp.today(),true)))));end if;
 if tab in ('home','mine') then
 result:=result||jsonb_build_object('my',(select jsonb_build_object('total',count(*),'done',count(r.post)) from camp.posts p left join camp.replies r on r.post=p.id where p.course=c and p.author=u and p.board<>'notice'));end if;
 if tab in ('home','inquiry','mysuni','academy','mine','admin-posts','admin','detail','edit') then
 with filtered as materialized (
 select p.id,p.created_at from camp.posts p
 left join camp.replies r on r.post=p.id
 left join camp.members m on m.uid=p.author and m.course=c
 where p.course=c and case when tab in ('detail','edit') then p.id=(q->>'id')::uuid
 when tab in ('home','admin-posts','admin') then p.board<>'notice'
 when tab='mine' then p.author=u and p.board<>'notice' else p.board=tab end
 and (coalesce(q->>'board','')='' or p.board=q->>'board')
 and (coalesce(q->>'site','')='' or p.site=q->>'site')
 and (coalesce(q->>'category','')='' or p.category=q->>'category')
 and (coalesce(q->>'assigned','')='' or (lvl>=2 and p.assigned::text=q->>'assigned'))
 and (coalesce(q->>'writer','')='' or (lvl>=2 and strpos(m.name,q->>'writer')>0))
 and (coalesce(q->>'from','')='' or p.created_at>=((q->>'from')::date::timestamp at time zone 'Asia/Seoul'))
 and (coalesce(q->>'to','')='' or p.created_at<(((q->>'to')::date+1)::timestamp at time zone 'Asia/Seoul'))
 and (search='' or strpos(lower(p.title||' '||p.body),lower(search))>0)
 and case q->>'state' when 'done' then r.post is not null when 'wait' then r.post is null when 'late' then r.post is null and p.created_at<now()-interval '24 hours' else true end
 ), portion as (select id from filtered order by created_at desc,id limit 10 offset coalesce(skip,0))
 select result||jsonb_build_object('total',(select count(*) from filtered),'posts',
 (select jsonb_agg(case when lvl>=2 then to_jsonb(f) else to_jsonb(f)-'author'-'assigned'-'writer' end order by created_at desc,f.id)
 from portion join camp.feed f using(id))) into result;
 end if;
 if lvl>=2 then
 result:=result||jsonb_build_object('staff',(select jsonb_agg(jsonb_build_object('uid',uid,'name',name)) from camp.members where course=c and role<>'student' and status='approved'),
 'templates',(select jsonb_agg(t order by created_at) from camp.templates t where course=c));
 if tab='admin-members' then
 with found as materialized (select * from camp.members where course=c and (search='' or strpos(lower(name||' '||company),lower(search))>0) and (coalesce(q->>'status','')='' or status=q->>'status'))
 select result||jsonb_build_object('total',(select count(*) from found),'members',(select jsonb_agg(a) from (select * from found order by (status='pending') desc,created_at desc,uid limit 10 offset coalesce(skip,0)) a)) into result;
 end if;
 if tab='admin' then
 with items as materialized (select p.*,r.post is not null done from camp.posts p left join camp.replies r on p.id=r.post where p.course=c and board<>'notice')
 select result||jsonb_build_object('stats',jsonb_build_object(
 'members',(select count(*) from camp.members where course=c),'pending',(select count(*) from camp.members where course=c and status='pending'),
 'today',count(*) filter(where (created_at at time zone 'Asia/Seoul')::date=camp.today()),'total',count(*),'done',count(*) filter(where done),
 'late',count(*) filter(where not done and created_at<now()-interval '24 hours'),
 'boards',(select jsonb_object_agg(board,n) from (select board,count(*) n from items group by board) b),
 'sites',(select jsonb_object_agg(site,n) from (select site,count(*) n from items where site is not null group by site) s)),
 'logs',(select jsonb_agg(l) from (select a.action,a.created_at,m.name,a.target from camp.logs a join camp.members m on a.actor=m.uid and m.course=c where a.course=c order by a.id desc limit 15) l)) into result from items;
 end if;end if;
 return result;
end$$;

-- 이메일은 Auth에만 보관한다. 신규 계정은 승인 대기부터 시작한다.
create function camp.enroll() returns trigger language plpgsql security definer set search_path='' as $$
declare d jsonb:=new.raw_user_meta_data; c text:=d->>'course';
begin
 if new.invited_at is not null or new.raw_app_meta_data->>'bootstrap'='true' then return new;end if;
 if not exists(select from camp.courses x where id=c and active and signup and coalesce(opens<=camp.today(),true) and coalesce(closes>=camp.today(),true))
 or not exists(select from camp.options where course=c and kind='company' and label=d->>'company' and enabled)
 or (d->>'consent') is distinct from 'yes' then raise exception 'registration closed';end if;
 insert into camp.members(course,uid,name,company) values(c,new.id,d->>'name',d->>'company');
 return new;
end$$;
create trigger enroll after insert on auth.users for each row execute function camp.enroll();
-- 쓰기 작업은 이 함수에만 허용한다. 호출자·차수·상태·리소스 소유권을 매번 다시 확인한다.
create function camp.change(c text,d jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();lvl int:=camp.level(c); staff boolean:=lvl>=2; act text:=d->>'action';
 k uuid:=case when act<>'settings' then nullif(d->>'id','')::uuid end; b text:=d->>'board'; cat text:=d->>'category'; s text:=nullif(d->>'site','');
 t text:=trim(d->>'title'); v text:=trim(d->>'body'); p camp.posts; x camp.courses; item jsonb; who uuid; val text;
begin
 if u is null or lvl=0 then raise exception 'denied';end if;
 select * into x from camp.courses where id=c;
 if act in ('edit','delete','vote','reply','unreply','assign','file','candidate') then
 select * into p from camp.posts where course=c and id=k and not deleted for update;
 if not found or not camp.visible(c,p.board) or (not staff and ((p.private and p.author<>u) or not p.published or p.since>camp.today() or p.until_date<camp.today())) then raise exception 'denied';end if;
 end if;
 if act in ('create','edit') then
 if act='edit' and (p.board is distinct from b or (p.author<>u and not(staff and b='notice'))) then raise exception 'denied';end if;
 if not camp.visible(c,b) or (not staff and not x.writing) or (b='notice' and not staff) then raise exception 'denied';end if;
 if b='notice' then cat:='공지';else
 if not exists(select from camp.options where course=c and kind=b and label=cat and enabled) and not (act='edit' and cat is not distinct from p.category) then raise exception 'category';end if;
 end if;
 if b<>'academy' then s:=null;elsif not exists(select from camp.options where course=c and kind='site' and label=s and enabled) and not(act='edit' and s is not distinct from p.site) then raise exception 'site';end if;
 if act='create' then
 insert into camp.posts(course,author,board,category,site,title,body,private)
 values(c,u,b,cat,s,t,v,b<>'notice' and coalesce((d->>'private')::bool,false)) returning id into k;
 else update camp.posts set title=t,body=v,category=cat,site=s,private=b<>'notice' and coalesce((d->>'private')::bool,false) where id=k;end if;
 if b='notice' then update camp.posts set pinned=coalesce((d->>'pinned')::bool,false),published=coalesce((d->>'published')::bool,false),
 since=nullif(d->>'since','')::date,until_date=nullif(d->>'until_date','')::date where id=k;end if;
 elsif act='delete' and (p.author=u or (staff and p.board='notice')) then update camp.posts set deleted=true where id=k;
 elsif act='file' and (p.author=u or (staff and p.board='notice')) and (staff or x.writing) then
 insert into camp.files(path,post,filename,uploader) values(k::text||'/'||gen_random_uuid()::text||'.'||(d->>'ext'),k,d->>'filename',u)
 on conflict(post) do update set path=excluded.path,filename=excluded.filename,uploader=u,created_at=now() returning path into val;
 elsif act='vote' and p.board<>'notice' then
 delete from camp.votes where post=k and uid=u; if not found then insert into camp.votes(post,uid) values(k,u);end if;
 elsif not staff then raise exception 'denied';
 elsif act='assign' then who:=nullif(d->>'assigned','')::uuid;
 if who is not null and not exists(select from camp.members where course=c and uid=who and role<>'student' and status='approved') then raise exception 'staff';end if;
 update camp.posts set assigned=who where id=k;
 elsif act='reply' and p.board<>'notice' then
 insert into camp.replies(course,post,author,body) values(c,k,u,v) on conflict(post) do update set body=v,author=u;
 elsif act='unreply' then delete from camp.replies where post=k;
 elsif act='candidate' and p.board<>'notice' then
 insert into camp.faqs(course,category,title,body,source) values(c,p.category,'검수 대기 · 질문을 새로 작성하세요','개인정보를 제거하고 공통 답변을 새로 작성하세요.',k) returning id into k;
 elsif act='faq' then
 if coalesce((d->>'published')::bool,false) and (coalesce(d->>'review','')<>'yes' or t like '검수 대기%' or v like '개인정보를 제거하고%') then raise exception 'review';end if;
 if k is null then insert into camp.faqs(course,title,category,body) values(c,t,cat,v) returning id into k;end if;
 update camp.faqs set title=t,category=cat,body=v,position=(d->>'position')::int,published=(d->>'published')::bool where id=k and course=c;
 elsif act='removeFaq' then delete from camp.faqs where course=c and id=k;
 elsif act='template' then insert into camp.templates(course,title,body) values(c,t,v) returning id into k;
 elsif act='removeTemplate' then delete from camp.templates where course=c and id=k;
 elsif act in ('approved','rejected','blocked','admin','student') then
 for who in select value::uuid from jsonb_array_elements_text(d->'ids') loop
 if who=u or (act in ('admin','student') and lvl<>3) then raise exception 'denied';end if;
 update camp.members set status=case when act in ('admin','student') then status else act end,
 role=case when act in ('admin','student') then act else role end
 where course=c and uid=who and role<>'owner' and (lvl=3 or role='student') and (act not in ('admin','student') or status='approved');
 if not found then raise exception 'denied';end if;
 if act in ('blocked','rejected','student') then update camp.posts set assigned=null where course=c and assigned=who;end if;
 insert into camp.logs(course,actor,action,target) values(c,u,act,who::text);
 end loop;return '{}'::jsonb;
 elsif act='settings' then
 update camp.courses set name=d->>'name',starts=nullif(d->>'starts','')::date,ends=nullif(d->>'ends','')::date,
 opens=nullif(d->>'opens','')::date,closes=nullif(d->>'closes','')::date,active=(d->>'active')::bool,
 signup=(d->>'signup')::bool,writing=(d->>'writing')::bool,contact=d->>'contact',links=d->>'links',privacy=d->>'privacy' where id=c;
 for val,item in select * from jsonb_each(d->'boards') loop
 update camp.boards set label=item->>'label',enabled=(item->>'enabled')::bool where course=c and code=val;
 end loop;
 for val,item in select * from jsonb_each(d->'options') loop
 update camp.options set enabled=false where course=c and kind=val;
 insert into camp.options(course,kind,label) select distinct c,val,trim(a) from jsonb_array_elements_text(item) a where trim(a)<>''
 on conflict(course,kind,label) do update set enabled=true;
 end loop;
 else raise exception 'invalid';end if;
 if staff then insert into camp.logs(course,actor,action,target) values(c,u,act,k::text);end if;
 return jsonb_build_object('id',k,'path',val);
end$$;
create function public.course_change(c text,d jsonb) returns jsonb language sql security invoker set search_path='' as $$select camp.change(c,d)$$;
revoke execute on all functions in schema camp from public,anon,authenticated;
grant execute on function camp.today(),camp.level(text),camp.allowed(text),camp.visible(text,text) to anon,authenticated;
grant execute on function camp.staff_courses(),camp.menus(),camp.change(text,jsonb) to authenticated;
revoke execute on function public.course_info(text),public.course_read(text,jsonb),public.course_change(text,jsonb) from public,anon,authenticated;
grant execute on function public.course_info(text) to anon,authenticated;
grant execute on function public.course_read(text,jsonb),public.course_change(text,jsonb) to authenticated;
insert into camp.courses(id,name) values('2027-01','2027년 1월 SK그룹 신입구성원과정');
insert into camp.boards(course,code,label) values ('2027-01','inquiry','일반 문의'),('2027-01','mysuni','mySUNI 이용문의'),('2027-01','academy','연수원 문의'),('2027-01','notice','공지사항'),('2027-01','faq','FAQ');
insert into camp.options(course,kind,label) select '2027-01',k,unnest(labels) from (values
 ('inquiry',array['과정 내용','이동/숙소','회장과의 대화','기타']),
 ('mysuni',array['가계정','로그인 및 접속','사전학습','학습 이수','커뮤니티 이용','기타 시스템 오류']),
 ('academy',array['시설','교육장','숙소','식사','기타']),
 ('faq',array['과정 안내','mySUNI','연수원'])) as a(k,labels);
commit;
