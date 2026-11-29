-- Count displayed narrative characters (including punctuation), excluding
-- whitespace, scene rules, footnote references and definitions. Source is never edited.
create function story_private.count_story_body_chars(source text)
returns integer language plpgsql immutable security invoker set search_path='' as $$
declare
  lines text[] := regexp_split_to_array(coalesce(source,''), E'\r?\n');
  body text[] := '{}';
  labels text[] := '{}';
  matched text[];
  i integer := 1;
  j integer;
  label text;
  narrative text;
  trimmed text;
  ws text := U&'[\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]';
begin
  while i <= cardinality(lines) loop
    trimmed:=regexp_replace(lines[i],'^'||ws||'+|'||ws||'+$','','g');
    if trimmed='【脚注】' then
      j:=i+1;
      while j<=cardinality(lines) and lines[j] ~ ('^'||ws||'*$') loop j:=j+1; end loop;
      if j<=cardinality(lines) and lines[j] ~ '^\[\^[A-Za-z0-9_-]+\]:' then
        i:=i+1; continue;
      end if;
    end if;
    matched:=regexp_match(lines[i], '^\[\^([A-Za-z0-9_-]+)\]:[ \t]*(.*)$');
    if matched is not null and not (matched[1]=any(labels)) then
      labels:=array_append(labels,matched[1]);
      i:=i+1;
      while i<=cardinality(lines) loop
        if lines[i] ~ E'^( {4}|\t)' then i:=i+1;
        elsif lines[i] ~ ('^'||ws||'*$') and i<cardinality(lines) and lines[i+1] ~ E'^( {4}|\t)' then i:=i+1;
        else exit;
        end if;
      end loop;
      continue;
    end if;
    if not (trimmed ~ ('^(-{3,}|—{3,}|─{3,}|\*'||ws||'*\*'||ws||'*\*)$')) then
      body:=array_append(body,lines[i]);
    end if;
    i:=i+1;
  end loop;
  narrative:=array_to_string(body,E'\n');
  foreach label in array labels loop narrative:=replace(narrative,'[^'||label||']',''); end loop;
  -- This set matches ECMAScript whitespace, including full-width spaces and BOM.
  return char_length(regexp_replace(narrative,ws,'','g'));
end;
$$;
revoke all on function story_private.count_story_body_chars(text) from public,anon;
grant execute on function story_private.count_story_body_chars(text) to authenticated;

create or replace function public.publish_story_section(target_section uuid,new_type text,new_order integer)
returns void language plpgsql security invoker set search_path='' as $$
declare d public.section_drafts%rowtype;
begin
  if not story_private.is_admin() then raise exception 'Access denied'; end if;
  select * into strict d from public.section_drafts where section_id=target_section;
  insert into public.revisions(section_id,title,subtitle,content)
    select id,title,subtitle,content from public.sections where id=target_section and is_published;
  update public.sections set title=d.title,subtitle=d.subtitle,content=d.content,
    section_type=new_type,sort_order=new_order,
    word_count=story_private.count_story_body_chars(d.content),
    is_published=true,updated_at=now() where id=target_section;
end;
$$;

-- Reuse the existing metadata column. No body, draft, publication state or date changes.
do $$ declare before_hash text; after_hash text;
begin
  select md5(coalesce(string_agg(row(id,title,subtitle,content,is_published,updated_at)::text,'' order by id),'')) into before_hash from public.sections;
  update public.sections set word_count=story_private.count_story_body_chars(content);
  select md5(coalesce(string_agg(row(id,title,subtitle,content,is_published,updated_at)::text,'' order by id),'')) into after_hash from public.sections;
  if before_hash<>after_hash then raise exception 'Protected section data changed'; end if;
end;
$$;

create function public.get_story_published_word_counts()
returns table(work_id uuid,total_words bigint)
language sql stable security invoker set search_path='' as $$
  select v.work_id,sum(s.word_count)::bigint
  from public.sections s
  join public.chapters c on c.id=s.chapter_id
  join public.volumes v on v.id=c.volume_id
  join public.works w on w.id=v.work_id
  where s.is_published and c.status='published' and v.is_published and w.is_published
  group by v.work_id;
$$;
revoke all on function public.get_story_published_word_counts() from public,anon;
grant execute on function public.get_story_published_word_counts() to authenticated;
notify pgrst,'reload schema';
