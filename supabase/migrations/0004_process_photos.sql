-- 0004: 공정별 시공 사진(공사 전·중·후 + 장소 + 메모)
-- 여러 번 실행해도 안전하다(if not exists / drop … if exists).
-- 사진은 견적 첨부파일과 같은 방식으로 DB에 base64로 저장한다(공유코드 RLS를 그대로 쓰기 위해).

create table if not exists public.process_photos (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null,
  process_id  uuid not null,
  phase       text not null check (phase in ('before', 'during', 'after')),       -- 공사 전·중·후
  place       text not null check (char_length(btrim(place)) between 1 and 30),    -- 거실·안방 등
  memo        text check (memo is null or char_length(memo) <= 200),
  mime        text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  size        integer not null check (size between 1 and 4194304),
  width       integer,
  height      integer,
  thumb       text check (thumb is null or char_length(thumb) <= 200000),
  data        text not null check (char_length(data) <= 5600000),
  created_by  text,
  created_at  timestamptz not null default now(),                                  -- 올린 날짜
  constraint process_photos_process_fk foreign key (process_id, project_id)
    references public.project_processes(id, project_id) on delete cascade
);
create index if not exists process_photos_process_idx on public.process_photos (process_id, created_at);
create index if not exists process_photos_project_idx on public.process_photos (project_id, created_at);

alter table public.process_photos enable row level security;
drop policy if exists process_photos_select on public.process_photos;
drop policy if exists process_photos_write on public.process_photos;
create policy process_photos_select on public.process_photos for select to anon, authenticated
  using (project_id = (select app.current_project_id()));
create policy process_photos_write on public.process_photos for all to anon, authenticated
  using (project_id = (select app.current_project_id()) and (select app.can_edit()))
  with check (project_id = (select app.current_project_id()) and (select app.can_edit()));
grant select, insert, update, delete on public.process_photos to anon, authenticated;

-- 공정 하나에 최대 60장
create or replace function app.process_photos_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.process_photos where process_id = new.process_id) >= 60 then
    raise exception 'too many photos for one process' using errcode = '22023';
  end if;
  return new;
end $$;
drop trigger if exists trg_process_photos_limit on public.process_photos;
create trigger trg_process_photos_limit before insert on public.process_photos
  for each row execute function app.process_photos_limit();
