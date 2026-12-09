-- =====================================================================
-- 0001_init.sql  반셀프 인테리어 견적서 — 초기 스키마
-- 대상: Supabase (Postgres 15 이상). 로컬 검증: Postgres 16
-- 원칙
--  * 모든 데이터 테이블에 project_id를 두고 RLS를 "project_id = 현재 공유코드의 프로젝트"로 통일
--  * 공유코드는 share_codes 테이블로 분리 → 로그인 도입 후 코드 교체(재발급)·폐기 가능
--  * 클라이언트는 요청 헤더 x-share-code 로 공유코드를 전달
-- =====================================================================

create schema if not exists app;

-- ---------------------------------------------------------------------
-- 공통: updated_at 자동 갱신
-- ---------------------------------------------------------------------
create or replace function app.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 1) 견적서(프로젝트)
-- ---------------------------------------------------------------------
create table public.projects (
  id                   uuid primary key default gen_random_uuid(),
  apartment_name       text check (char_length(apartment_name) <= 50),
  area_pyeong          smallint not null check (area_pyeong between 5 and 150),   -- 평형(필수)
  unit_type            text check (char_length(unit_type) <= 20),                 -- 타입(예: 84A)
  start_date           date not null,                                              -- 착공일(필수)
  move_in_date         date,                                                       -- [제안] 입주(이사) 예정일
  budget               bigint check (budget between 0 and 10000000000),            -- [제안] 총 예산(원)
  bathroom_count       smallint not null default 2 check (bathroom_count between 0 and 5), -- [제안]
  non_working_weekdays smallint[] not null default '{0,6}',                       -- 0=일 … 6=토
  holidays             date[] not null default '{}',                               -- 작업 불가일(공휴일 등)
  finish_order         text not null default 'A' check (finish_order in ('A','B')),-- 마감 순서 프리셋
  memo                 text check (char_length(memo) <= 1000),
  owner_id             uuid,            -- 로그인 확장용(2단계에서 auth.users FK 추가)
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint projects_move_in_check check (move_in_date is null or move_in_date >= start_date),
  constraint projects_weekdays_check check (non_working_weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]
                                            and cardinality(non_working_weekdays) <= 6)
);
create trigger trg_projects_touch before update on public.projects
  for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- 2) 공유코드 (견적서와 N:1 — 지금은 1개만 활성, 나중에 교체/추가 가능)
-- ---------------------------------------------------------------------
create table public.share_codes (
  code        text primary key check (code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$'),
  project_id  uuid not null references public.projects(id) on delete cascade,
  created_at  timestamptz not null default now(),
  revoked_at  timestamptz,            -- 폐기 시각(null = 활성)
  created_by  uuid                    -- 로그인 확장용
);
create index share_codes_project_idx on public.share_codes(project_id);

-- ---------------------------------------------------------------------
-- 3) 공정 (견적서에 포함된 공정 목록 + 표준 일정 스냅샷)
-- ---------------------------------------------------------------------
create table public.project_processes (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.projects(id) on delete cascade,
  key               text not null check (key ~ '^[a-z_]+$' or key ~ '^custom-[a-z0-9]{6,12}$'),
  name              text not null check (char_length(name) between 1 and 20),
  is_custom         boolean not null default false,
  sort_order        int not null default 0,
  duration_days     smallint not null check (duration_days between 1 and 60),  -- 작업일 기준
  pred_keys         text[] not null default '{}',                              -- 선행 공정 key
  lag_days          smallint not null default 0 check (lag_days between 0 and 30), -- 완료 후 대기(양생, 달력일)
  default_start     date not null,     -- 표준 일정(자동 계산값)
  default_end       date not null,
  selected_quote_id uuid,              -- 메인에 표시할 선택 견적
  memo              text check (char_length(memo) <= 500),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint project_processes_key_uniq  unique (project_id, key),
  constraint project_processes_name_uniq unique (project_id, name),
  constraint project_processes_id_project_uniq unique (id, project_id),
  constraint project_processes_dates_check check (default_end >= default_start)
);
create trigger trg_processes_touch before update on public.project_processes
  for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4) 업체 견적
-- ---------------------------------------------------------------------
create table public.quotes (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null,
  process_id    uuid not null,
  company_name  text not null check (char_length(company_name) between 1 and 40),
  worker_name   text check (char_length(worker_name) <= 20),
  phone         text check (phone is null or phone ~ '^(0[0-9]{1,2}-?[0-9]{3,4}-?[0-9]{4}|1[0-9]{3}-?[0-9]{4})$'),
  start_date    date,
  end_date      date,
  vat_excluded  boolean not null default false,   -- 부가세 별도 여부: true면 체크 합계에 10% 가산(5.8)
  quote_date    date,                             -- [제안] 견적일
  memo          text check (char_length(memo) <= 1000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint quotes_process_fk foreign key (process_id, project_id)
    references public.project_processes(id, project_id) on delete cascade,
  constraint quotes_id_process_uniq unique (id, process_id),
  constraint quotes_id_project_uniq unique (id, project_id),
  constraint quotes_dates_check check (start_date is null or end_date is null or end_date >= start_date)
);
create index quotes_process_idx on public.quotes(process_id);
create trigger trg_quotes_touch before update on public.quotes
  for each row execute function app.touch_updated_at();

-- 선택 견적은 반드시 "같은 공정"의 견적이어야 함. 견적 삭제 시 선택만 해제.
alter table public.project_processes
  add constraint project_processes_selected_quote_fk
  foreign key (selected_quote_id, id) references public.quotes(id, process_id)
  on delete set null (selected_quote_id);

-- ---------------------------------------------------------------------
-- 5) 견적 세부 항목
-- ---------------------------------------------------------------------
create table public.quote_items (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null,
  quote_id    uuid not null,
  name        text not null check (char_length(name) between 1 and 60),
  amount      bigint not null check (amount between 0 and 10000000000),  -- 원(KRW), 정수
  is_checked  boolean not null default true,
  sort_order  int not null default 0,
  memo        text check (char_length(memo) <= 200),
  created_at  timestamptz not null default now(),
  constraint quote_items_quote_fk foreign key (quote_id, project_id)
    references public.quotes(id, project_id) on delete cascade
);
create index quote_items_quote_idx on public.quote_items(quote_id);

-- =====================================================================
-- 접근 제어
-- =====================================================================
create or replace function app.normalize_code(p text) returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(p, ''), '[^0-9A-Za-z]', '', 'g'))
$$;

-- 요청 헤더 x-share-code → 활성 공유코드의 project_id (없으면 null)
create or replace function app.current_project_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select sc.project_id
  from public.share_codes sc
  where sc.code = app.normalize_code(
          nullif(current_setting('request.headers', true), '')::json ->> 'x-share-code')
    and sc.revoked_at is null
  limit 1
$$;

grant usage on schema app to anon, authenticated;
grant execute on function app.current_project_id() to anon, authenticated;
grant execute on function app.normalize_code(text) to anon, authenticated;

alter table public.projects          enable row level security;
alter table public.share_codes       enable row level security;
alter table public.project_processes enable row level security;
alter table public.quotes            enable row level security;
alter table public.quote_items       enable row level security;

-- projects: 조회·수정만 허용(생성은 RPC, 삭제는 MVP 범위 밖)
create policy projects_select on public.projects for select to anon, authenticated
  using (id = (select app.current_project_id()));
create policy projects_update on public.projects for update to anon, authenticated
  using (id = (select app.current_project_id())) with check (id = (select app.current_project_id()));

-- share_codes: 정책 없음 = 직접 접근 불가(RPC로만)
-- 하위 테이블: 같은 프로젝트면 CRUD 허용
create policy processes_all on public.project_processes for all to anon, authenticated
  using (project_id = (select app.current_project_id())) with check (project_id = (select app.current_project_id()));
create policy quotes_all on public.quotes for all to anon, authenticated
  using (project_id = (select app.current_project_id())) with check (project_id = (select app.current_project_id()));
create policy quote_items_all on public.quote_items for all to anon, authenticated
  using (project_id = (select app.current_project_id())) with check (project_id = (select app.current_project_id()));

revoke all on public.share_codes from anon, authenticated;
grant select, update on public.projects to anon, authenticated;
grant select, insert, update, delete on public.project_processes, public.quotes, public.quote_items
  to anon, authenticated;

-- =====================================================================
-- RPC
-- =====================================================================
-- 견적서 생성 + 공유코드 발급(한 트랜잭션). 공정 표준 일정은 클라이언트가 계산해서 전달.
create or replace function public.create_project(p_project jsonb, p_processes jsonb)
returns table (project_id uuid, share_code text)
language plpgsql security definer set search_path = '' as $$
declare
  v_project_id uuid;
  v_code       text;
  v_alphabet   constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';  -- 31자(0,1,I,L,O 제외)
  v_positions  constant int[] := array[0,1,2,3,4,5,10,11];            -- UUIDv4의 무작위 바이트 위치
  v_bytes      bytea;
  v_tries      int := 0;
  i            int;
begin
  if p_processes is null or jsonb_typeof(p_processes) <> 'array' or jsonb_array_length(p_processes) = 0 then
    raise exception 'at least one process is required' using errcode = '22023';
  end if;

  insert into public.projects (apartment_name, area_pyeong, unit_type, start_date, move_in_date, budget,
                               bathroom_count, non_working_weekdays, holidays, finish_order, memo)
  values (
    nullif(btrim(p_project->>'apartment_name'), ''),
    (p_project->>'area_pyeong')::smallint,
    nullif(btrim(p_project->>'unit_type'), ''),
    (p_project->>'start_date')::date,
    nullif(p_project->>'move_in_date', '')::date,
    nullif(p_project->>'budget', '')::bigint,
    coalesce((p_project->>'bathroom_count')::smallint, 2),
    coalesce((select array_agg(x::smallint) from jsonb_array_elements_text(p_project->'non_working_weekdays') x), '{0,6}'),
    coalesce((select array_agg(x::date)     from jsonb_array_elements_text(p_project->'holidays') x), '{}'),
    coalesce(p_project->>'finish_order', 'A'),
    nullif(btrim(p_project->>'memo'), '')
  )
  returning id into v_project_id;

  insert into public.project_processes (project_id, key, name, is_custom, sort_order, duration_days,
                                        pred_keys, lag_days, default_start, default_end)
  select v_project_id, x.key, btrim(x.name), coalesce(x.is_custom, false), coalesce(x.sort_order, 0),
         x.duration_days, coalesce(x.pred_keys, '{}'), coalesce(x.lag_days, 0), x.default_start, x.default_end
  from jsonb_to_recordset(p_processes) as x(key text, name text, is_custom boolean, sort_order int,
       duration_days smallint, pred_keys text[], lag_days smallint, default_start date, default_end date);

  loop
    v_tries := v_tries + 1;
    v_bytes := uuid_send(gen_random_uuid());
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_positions[i]) % 31) + 1, 1);
    end loop;
    begin
      insert into public.share_codes (code, project_id) values (v_code, v_project_id);
      exit;
    exception when unique_violation then
      if v_tries >= 5 then raise; end if;
    end;
  end loop;

  return query select v_project_id, v_code;
end $$;

-- 코드 유효성 확인(입력 화면용). 하이픈·소문자 허용.
create or replace function public.verify_share_code(p_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.share_codes
    where code = app.normalize_code(p_code) and revoked_at is null
  )
$$;

revoke execute on function public.create_project(jsonb, jsonb) from public;
revoke execute on function public.verify_share_code(text) from public;
grant execute on function public.create_project(jsonb, jsonb) to anon, authenticated;
grant execute on function public.verify_share_code(text) to anon, authenticated;
-- 견적 저장(신규/수정 + 항목 전체 교체)을 한 트랜잭션으로. RLS가 적용되도록 SECURITY INVOKER.
create or replace function public.save_quote(p_quote jsonb, p_items jsonb)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := nullif(p_quote->>'id', '')::uuid;
  v_project uuid := (p_quote->>'project_id')::uuid;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'at least one item is required' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.quotes (project_id, process_id, company_name, worker_name, phone,
                               start_date, end_date, vat_excluded, quote_date, memo)
    values (v_project, (p_quote->>'process_id')::uuid, btrim(p_quote->>'company_name'),
            nullif(btrim(p_quote->>'worker_name'), ''), nullif(btrim(p_quote->>'phone'), ''),
            nullif(p_quote->>'start_date', '')::date, nullif(p_quote->>'end_date', '')::date,
            coalesce((p_quote->>'vat_excluded')::boolean, false),
            nullif(p_quote->>'quote_date', '')::date, nullif(btrim(p_quote->>'memo'), ''))
    returning id into v_id;
  else
    update public.quotes set
      company_name = btrim(p_quote->>'company_name'),
      worker_name  = nullif(btrim(p_quote->>'worker_name'), ''),
      phone        = nullif(btrim(p_quote->>'phone'), ''),
      start_date   = nullif(p_quote->>'start_date', '')::date,
      end_date     = nullif(p_quote->>'end_date', '')::date,
      vat_excluded = coalesce((p_quote->>'vat_excluded')::boolean, false),
      quote_date   = nullif(p_quote->>'quote_date', '')::date,
      memo         = nullif(btrim(p_quote->>'memo'), '')
    where id = v_id;
    if not found then raise exception 'quote not found' using errcode = 'P0002'; end if;
    delete from public.quote_items where quote_id = v_id;
  end if;

  insert into public.quote_items (project_id, quote_id, name, amount, is_checked, sort_order, memo)
  select v_project, v_id, btrim(e.item->>'name'), (e.item->>'amount')::bigint,
         coalesce((e.item->>'is_checked')::boolean, true),
         coalesce((e.item->>'sort_order')::int, e.ord::int),
         nullif(btrim(e.item->>'memo'), '')
  from jsonb_array_elements(p_items) with ordinality as e(item, ord);

  if coalesce((p_quote->>'select_after_save')::boolean, false) then
    update public.project_processes set selected_quote_id = v_id
    where id = (p_quote->>'process_id')::uuid;
  end if;

  return v_id;
end $$;

-- 표준 일정 일괄 반영(재계산 결과 저장). RLS 적용.
create or replace function public.apply_schedule(p_rows jsonb)
returns int
language plpgsql security invoker set search_path = '' as $$
declare v_count int;
begin
  update public.project_processes p set
    sort_order    = x.sort_order,
    duration_days = x.duration_days,
    pred_keys     = x.pred_keys,
    lag_days      = x.lag_days,
    default_start = x.default_start,
    default_end   = x.default_end
  from jsonb_to_recordset(p_rows) as x(id uuid, sort_order int, duration_days smallint,
       pred_keys text[], lag_days smallint, default_start date, default_end date)
  where p.id = x.id;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke execute on function public.save_quote(jsonb, jsonb) from public;
revoke execute on function public.apply_schedule(jsonb) from public;
grant execute on function public.save_quote(jsonb, jsonb) to anon, authenticated;
grant execute on function public.apply_schedule(jsonb) to anon, authenticated;
