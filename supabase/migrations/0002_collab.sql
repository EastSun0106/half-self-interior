-- =====================================================================
-- 0002_collab.sql  함께 쓰기 확장: 닉네임 · 수정이력 · 보기 전용 링크 · 욕실별 항목 묶음
-- 대상: 0001_init.sql 이 적용된 Supabase. 기존 데이터·기존 앱과 호환(추가만 함)
--  * share_codes.role: 'edit'(기존 코드 전부) | 'view'(보기 전용 링크). 쓰기는 edit 코드만
--  * project_members: 견적서별 닉네임(대소문자 무시 중복 불가)
--  * change_logs: 수정이력(메뉴·대상·항목·구/신 값·수정자·일시)
--  * quote_items.group_name: 욕실1·욕실2… 항목 묶음 이름
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) 공유코드 권한
-- ---------------------------------------------------------------------
alter table public.share_codes
  add column if not exists role text not null default 'edit' check (role in ('edit', 'view'));
-- 견적서마다 활성 보기 전용 코드는 1개
create unique index if not exists share_codes_one_view_idx
  on public.share_codes(project_id) where role = 'view' and revoked_at is null;

-- 요청 헤더 x-share-code → 활성 코드의 권한('edit' | 'view' | null)
create or replace function app.current_access() returns text
language sql stable security definer set search_path = '' as $$
  select sc.role
  from public.share_codes sc
  where sc.code = app.normalize_code(
          nullif(current_setting('request.headers', true), '')::json ->> 'x-share-code')
    and sc.revoked_at is null
  limit 1
$$;

create or replace function app.can_edit() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.current_access() = 'edit', false)
$$;

grant execute on function app.current_access() to anon, authenticated;
grant execute on function app.can_edit() to anon, authenticated;

-- 무작위 8자 코드(0001 create_project와 같은 규칙)
create or replace function app.random_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  v_alphabet  constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_positions constant int[] := array[0,1,2,3,4,5,10,11];
  v_bytes     bytea := uuid_send(gen_random_uuid());
  v_code      text := '';
  i           int;
begin
  for i in 1..8 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_positions[i]) % 31) + 1, 1);
  end loop;
  return v_code;
end $$;

-- ---------------------------------------------------------------------
-- 2) 쓰기는 edit 코드만: 기존 정책 교체(조회는 view 코드도 허용)
-- ---------------------------------------------------------------------
drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects for update to anon, authenticated
  using (id = (select app.current_project_id()) and (select app.can_edit()))
  with check (id = (select app.current_project_id()) and (select app.can_edit()));

drop policy if exists processes_all on public.project_processes;
create policy processes_select on public.project_processes for select to anon, authenticated
  using (project_id = (select app.current_project_id()));
create policy processes_write on public.project_processes for all to anon, authenticated
  using (project_id = (select app.current_project_id()) and (select app.can_edit()))
  with check (project_id = (select app.current_project_id()) and (select app.can_edit()));

drop policy if exists quotes_all on public.quotes;
create policy quotes_select on public.quotes for select to anon, authenticated
  using (project_id = (select app.current_project_id()));
create policy quotes_write on public.quotes for all to anon, authenticated
  using (project_id = (select app.current_project_id()) and (select app.can_edit()))
  with check (project_id = (select app.current_project_id()) and (select app.can_edit()));

drop policy if exists quote_items_all on public.quote_items;
create policy quote_items_select on public.quote_items for select to anon, authenticated
  using (project_id = (select app.current_project_id()));
create policy quote_items_write on public.quote_items for all to anon, authenticated
  using (project_id = (select app.current_project_id()) and (select app.can_edit()))
  with check (project_id = (select app.current_project_id()) and (select app.can_edit()));

-- ---------------------------------------------------------------------
-- 3) 닉네임(견적서별 중복 불가)
-- ---------------------------------------------------------------------
create table if not exists public.project_members (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  nickname    text not null check (char_length(nickname) between 1 and 12 and nickname = btrim(nickname)),
  created_at  timestamptz not null default now(),
  constraint project_members_nickname_uniq unique (project_id, nickname)
);
-- 대소문자만 다른 닉네임도 중복으로 본다
create unique index if not exists project_members_nickname_ci_idx
  on public.project_members(project_id, lower(nickname));

alter table public.project_members enable row level security;
create policy members_select on public.project_members for select to anon, authenticated
  using (project_id = (select app.current_project_id()) and (select app.can_edit()));
create policy members_insert on public.project_members for insert to anon, authenticated
  with check (project_id = (select app.current_project_id()) and (select app.can_edit()));
grant select, insert on public.project_members to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4) 수정이력
-- ---------------------------------------------------------------------
create table if not exists public.change_logs (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  actor       text not null,                                                  -- 수정자 닉네임
  menu        text not null check (char_length(menu) between 1 and 30),       -- 수정 메뉴(업체 견적·기본 정보…)
  action      text not null check (action in ('등록', '수정', '삭제')),
  target      text check (char_length(target) <= 100),                        -- 대상(공정 · 업체명 등)
  field       text check (char_length(field) <= 100),                         -- 항목(업체명·금액 등)
  old_value   text check (char_length(old_value) <= 1000),
  new_value   text check (char_length(new_value) <= 1000),
  created_at  timestamptz not null default now(),
  constraint change_logs_actor_fk foreign key (project_id, actor)
    references public.project_members(project_id, nickname) on delete cascade
);
create index if not exists change_logs_project_created_idx on public.change_logs(project_id, created_at desc);

alter table public.change_logs enable row level security;
create policy change_logs_select on public.change_logs for select to anon, authenticated
  using (project_id = (select app.current_project_id()) and (select app.can_edit()));
create policy change_logs_insert on public.change_logs for insert to anon, authenticated
  with check (project_id = (select app.current_project_id()) and (select app.can_edit()));
grant select, insert on public.change_logs to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5) 견적 항목 묶음(욕실1·욕실2…)
-- ---------------------------------------------------------------------
alter table public.quote_items
  add column if not exists group_name text check (char_length(group_name) between 1 and 20);

-- save_quote: group_name 저장 추가(인자 그대로라 기존 앱도 동작, 보내지 않으면 null)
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

  insert into public.quote_items (project_id, quote_id, name, amount, is_checked, sort_order, memo, group_name)
  select v_project, v_id, btrim(e.item->>'name'), (e.item->>'amount')::bigint,
         coalesce((e.item->>'is_checked')::boolean, true),
         coalesce((e.item->>'sort_order')::int, e.ord::int),
         nullif(btrim(e.item->>'memo'), ''),
         nullif(btrim(e.item->>'group_name'), '')
  from jsonb_array_elements(p_items) with ordinality as e(item, ord);

  if coalesce((p_quote->>'select_after_save')::boolean, false) then
    update public.project_processes set selected_quote_id = v_id
    where id = (p_quote->>'process_id')::uuid;
  end if;

  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- 6) RPC
-- ---------------------------------------------------------------------
-- 코드 확인 + 권한: 'edit' | 'view' | null(없거나 폐기된 코드)
create or replace function public.share_code_role(p_code text) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.share_codes
  where code = app.normalize_code(p_code) and revoked_at is null
  limit 1
$$;

-- 견적서 생성 + 만든 사람 닉네임 등록 + "견적서 등록" 이력(한 트랜잭션)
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
  insert into public.project_members (project_id, nickname) values (v_row.project_id, v_nick);
  insert into public.change_logs (project_id, actor, menu, action, target)
  values (v_row.project_id, v_nick, '견적서', '등록',
          coalesce(nullif(btrim(p_project->>'apartment_name'), ''), '우리집') || ' · '
            || (p_project->>'area_pyeong') || '평');
  return query select v_row.project_id, v_row.share_code;
end $$;

-- 보기 전용 코드: 있으면 그대로, 없으면 새로 발급(edit 코드로만 호출 가능)
create or replace function public.get_view_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_project uuid := app.current_project_id();
  v_code    text;
  v_tries   int := 0;
begin
  if v_project is null or not app.can_edit() then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  select code into v_code from public.share_codes
  where project_id = v_project and role = 'view' and revoked_at is null limit 1;
  if v_code is not null then return v_code; end if;
  loop
    v_tries := v_tries + 1;
    v_code := app.random_code();
    begin
      insert into public.share_codes (code, project_id, role) values (v_code, v_project, 'view');
      return v_code;
    exception when unique_violation then
      -- 코드 충돌이면 다시, 동시에 다른 기기가 만들었으면 그 코드를 돌려준다
      select code into v_code from public.share_codes
      where project_id = v_project and role = 'view' and revoked_at is null limit 1;
      if v_code is not null then return v_code; end if;
      if v_tries >= 5 then raise; end if;
    end;
  end loop;
end $$;

revoke execute on function public.share_code_role(text) from public;
revoke execute on function public.create_project(jsonb, jsonb, text) from public;
revoke execute on function public.get_view_code() from public;
grant execute on function public.share_code_role(text) to anon, authenticated;
grant execute on function public.create_project(jsonb, jsonb, text) to anon, authenticated;
grant execute on function public.get_view_code() to anon, authenticated;
