-- Real roles and functions, synthetic data; rollback leaves no test records.
begin;
set local statement_timeout='15s';
do $$ begin
  if story_private.count_story_body_chars(E'甲乙[^1]。\n\n***\n\n丙！\n\n【脚注】\n\n[^1]: 不计入')<>5 then raise exception 'FAIL: footnote count'; end if;
  if story_private.count_story_body_chars(E'甲。\n\n　***　\n\n乙。')<>4 then raise exception 'FAIL: padded scene rule'; end if;
  if story_private.count_story_body_chars(E'甲。\n\n*　*　*\n\n乙。')<>4 then raise exception 'FAIL: spaced scene rule'; end if;
  if story_private.count_story_body_chars(E'甲[^1]。\n\n[^1]: 第一段\n\n    第二段\n\n乙。')<>4 then raise exception 'FAIL: multiline footnote'; end if;
  if story_private.count_story_body_chars(null)<>0 then raise exception 'FAIL: empty body'; end if;
end $$;
insert into auth.users(id,email,aud,role) values
('d1000000-0000-4000-8000-000000000001','count-admin@example.invalid','authenticated','authenticated'),
('d1000000-0000-4000-8000-000000000002','count-reader@example.invalid','authenticated','authenticated'),
('d1000000-0000-4000-8000-000000000003','count-denied@example.invalid','authenticated','authenticated'),
('d1000000-0000-4000-8000-000000000004','count-inactive@example.invalid','authenticated','authenticated');
insert into public.profiles(id,display_name,role,is_active) values
('d1000000-0000-4000-8000-000000000001','Synthetic admin','admin',true),
('d1000000-0000-4000-8000-000000000002','Synthetic reader','reader',true),
('d1000000-0000-4000-8000-000000000003','Synthetic denied','reader',true),
('d1000000-0000-4000-8000-000000000004','Synthetic inactive','reader',false);
insert into public.works(id,title,is_published) values
('d2000000-0000-4000-8000-000000000001','Synthetic counted work',true),
('d2000000-0000-4000-8000-000000000002','Synthetic unauthorized work',true);
insert into public.volumes(id,work_id,title,entry_type,is_published) values
('d3000000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000001','Synthetic volume','volume',true),
('d3000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000001','Synthetic opening','prologue',true),
('d3000000-0000-4000-8000-000000000003','d2000000-0000-4000-8000-000000000002','Other volume','volume',true),
('d3000000-0000-4000-8000-000000000004','d2000000-0000-4000-8000-000000000001','Hidden volume','volume',false);
insert into public.chapters(id,volume_id,title,status) values
('d4000000-0000-4000-8000-000000000001','d3000000-0000-4000-8000-000000000001','Synthetic chapter','published'),
('d4000000-0000-4000-8000-000000000002','d3000000-0000-4000-8000-000000000002','Synthetic prologue','published'),
('d4000000-0000-4000-8000-000000000003','d3000000-0000-4000-8000-000000000003','Other chapter','published'),
('d4000000-0000-4000-8000-000000000004','d3000000-0000-4000-8000-000000000004','Hidden volume chapter','published'),
('d4000000-0000-4000-8000-000000000005','d3000000-0000-4000-8000-000000000001','Hidden chapter','draft');
insert into public.sections(id,chapter_id,title,subtitle,content,word_count,is_published) values
('d5000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000001','Title excluded','Subtitle excluded',E'甲乙[^1]。\n\n***\n\n丙！\n\n[^1]: 不计入',5,true),
('d5000000-0000-4000-8000-000000000002','d4000000-0000-4000-8000-000000000002','Opening title',null,'前言。',3,true),
('d5000000-0000-4000-8000-000000000003','d4000000-0000-4000-8000-000000000001','Draft',null,'Not counted',999,false),
('d5000000-0000-4000-8000-000000000004','d4000000-0000-4000-8000-000000000003','Unauthorized',null,'Not accessible',999,true),
('d5000000-0000-4000-8000-000000000005','d4000000-0000-4000-8000-000000000004','Hidden parent',null,'Not public',999,true),
('d5000000-0000-4000-8000-000000000006','d4000000-0000-4000-8000-000000000005','Hidden chapter',null,'Not public',999,true);
insert into public.work_access(user_id,work_id,is_active) values
('d1000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000001',true),
('d1000000-0000-4000-8000-000000000004','d2000000-0000-4000-8000-000000000001',true);
set local role anon;
do $$ begin
  begin perform public.get_story_published_word_counts(); raise exception 'FAIL: anonymous RPC';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ begin
  if (select total_words from public.get_story_published_word_counts() where work_id='d2000000-0000-4000-8000-000000000001')<>8 then raise exception 'FAIL: published total'; end if;
  if exists(select 1 from public.get_story_published_word_counts() where work_id='d2000000-0000-4000-8000-000000000002') then raise exception 'FAIL: other work leaked'; end if;
  update public.sections set word_count=100000 where id='d5000000-0000-4000-8000-000000000001';
  if (select total_words from public.get_story_published_word_counts() where work_id='d2000000-0000-4000-8000-000000000001')<>8 then raise exception 'FAIL: reader changed counts'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$ begin if exists(select 1 from public.get_story_published_word_counts()) then raise exception 'FAIL: denied reader'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
do $$ begin if exists(select 1 from public.get_story_published_word_counts()) then raise exception 'FAIL: inactive reader'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"d1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
insert into public.section_drafts(section_id,title,content) values('d5000000-0000-4000-8000-000000000001','Revision title',E'新正文[^1]。\n\n[^1]: 不计入的合成脚注');
select public.publish_story_section('d5000000-0000-4000-8000-000000000001','main',10);
do $$ begin
  if (select word_count from public.sections where id='d5000000-0000-4000-8000-000000000001')<>4 then raise exception 'FAIL: publication recount'; end if;
  if (select total_words from public.get_story_published_word_counts() where work_id='d2000000-0000-4000-8000-000000000001')<>7 then raise exception 'FAIL: revised total'; end if;
  if not exists(select 1 from public.revisions where section_id='d5000000-0000-4000-8000-000000000001' and content like '%甲乙%') then raise exception 'FAIL: revision snapshot lost'; end if;
end $$;
update public.sections set is_published=false where id='d5000000-0000-4000-8000-000000000001';
do $$ begin if (select total_words from public.get_story_published_word_counts() where work_id='d2000000-0000-4000-8000-000000000001')<>3 then raise exception 'FAIL: withdrawal total'; end if; end $$;
select 'PASS: narrative counting, publication, revision, withdrawal, opening inclusion, anonymous/reader/denied/inactive scope; transaction rolled back' as result;
rollback;
