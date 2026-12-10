-- =====================================================================
-- 0003_files_status_holidays.sql  견적 첨부파일 · 공정 진행 상태 · 공휴일 자동 반영
-- 대상: 0001_init.sql, 0002_collab.sql 이 적용된 Supabase. 기존 데이터·기존 앱과 호환(추가만 함)
-- 사용법: SQL Editor에 전체를 붙여 한 번 실행
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) 공휴일 자동 반영 스위치
--    기존 견적서는 저장된 표준 일정이 흔들리지 않도록 false로 두고(기본 정보에서 켜면 재계산),
--    새 견적서는 기본값 true
-- ---------------------------------------------------------------------
alter table public.projects add column if not exists public_holidays boolean not null default false;
alter table public.projects alter column public_holidays set default true;

-- 새 견적서: p_project.public_holidays 값을 반영(없으면 true)
create or replace function public.create_project(p_project jsonb, p_processes jsonb, p_nickname text)
returns table (project_id uuid, share_code text)
language plpgsql security definer set search_path = '' as $$
declare
  v_row  record;
  v_nick text := btrim(coalesce(p_nickname, ''));
begin
  if char_length(v_nick) not between 1 and 12 then
    raise exception 'nickname must be 1-12 chars' using errcode = '22023';
  end if;
  select * into v_row from public.create_project(p_project, p_processes);
  update public.projects
     set public_holidays = coalesce((p_project->>'public_holidays')::boolean, true)
   where id = v_row.project_id;
  insert into public.project_members (project_id, nickname) values (v_row.project_id, v_nick);
  insert into public.change_logs (project_id, actor, menu, action, target)
  values (v_row.project_id, v_nick, '견적서', '등록',
          coalesce(nullif(btrim(p_project->>'apartment_name'), ''), '우리집') || ' · '
            || (p_project->>'area_pyeong') || '평');
  return query select v_row.project_id, v_row.share_code;
end $$;
revoke execute on function public.create_project(jsonb, jsonb, text) from public;
grant execute on function public.create_project(jsonb, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2) 공정 진행 상태: planned(예정) → in_progress(진행 중) → done(완료)
-- ---------------------------------------------------------------------
alter table public.project_processes add column if not exists status text not null default 'planned';
do $$ begin
  alter table public.project_processes add constraint project_processes_status_chk
    check (status in ('planned', 'in_progress', 'done'));
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- 3) 견적 첨부파일(사진·PDF)
--    파일은 브라우저에서 줄인 뒤 base64로 저장한다. 공유코드 RLS를 그대로 쓰기 위해 Storage 대신 표에 둔다.
--    목록 조회는 메타데이터만, 썸네일·원본은 필요할 때 따로 가져온다.
-- ---------------------------------------------------------------------
create table if not exists public.quote_files (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null,
  quote_id    uuid not null,
  name        text not null check (char_length(name) between 1 and 120),
  mime        text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size        integer not null check (size between 1 and 4194304),            -- 원본(줄인 뒤) 4MB 이하
  width       integer,
  height      integer,
  pages       integer,
  memo        text check (memo is null or char_length(memo) <= 200),       -- 파일별 메모
  thumb       text check (thumb is null or char_length(thumb) <= 200000),    -- 작은 JPEG(base64)
  data        text not null check (char_length(data) <= 5600000),            -- base64(4MB → 약 5.6M자)
  created_by  text,
  created_at  timestamptz not null default now(),
  constraint quote_files_quote_fk foreign key (quote_id, project_id)
    references public.quotes(id, project_id) on delete cascade
);
create index if not exists quote_files_quote_idx on public.quote_files (quote_id, created_at);

alter table public.quote_files enable row level security;
drop policy if exists quote_files_select on public.quote_files;
drop policy if exists quote_files_write on public.quote_files;
create policy quote_files_select on public.quote_files for select to anon, authenticated
  using (project_id = (select app.current_project_id()));
create policy quote_files_write on public.quote_files for all to anon, authenticated
  using (project_id = (select app.current_project_id()) and (select app.can_edit()))
  with check (project_id = (select app.current_project_id()) and (select app.can_edit()));
grant select, insert, update, delete on public.quote_files to anon, authenticated;

-- 견적 하나에 최대 10개
create or replace function app.quote_files_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.quote_files where quote_id = new.quote_id) >= 10 then
    raise exception 'too many files for one quote' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists trg_quote_files_limit on public.quote_files;
create trigger trg_quote_files_limit before insert on public.quote_files
  for each row execute function app.quote_files_limit();
