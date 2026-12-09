-- =====================================================================
-- 0002_auth_extension.sql  (2단계: 로그인 도입 시 적용. MVP에서는 만들지 말 것)
-- 목적: 로그인 사용자가 자기 견적서 목록을 보고, 견적서별 공유코드를 교체·지정
-- =====================================================================

alter table public.projects
  add constraint projects_owner_fk foreign key (owner_id) references auth.users(id) on delete set null;

create table public.project_members (
  project_id  uuid not null references public.projects(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null default 'editor' check (role in ('owner','editor','viewer')),
  created_at  timestamptz not null default now(),
  primary key (project_id, user_id)
);
alter table public.project_members enable row level security;
create policy members_select_self on public.project_members for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.project_members to authenticated;

-- 공유코드 또는 멤버십 중 하나로 접근 허용
create or replace function app.can_access(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_project_id = app.current_project_id()
      or exists (select 1 from public.project_members m
                 where m.project_id = p_project_id and m.user_id = auth.uid())
$$;
grant execute on function app.can_access(uuid) to anon, authenticated;

drop policy projects_select on public.projects;
drop policy projects_update on public.projects;
drop policy processes_all   on public.project_processes;
drop policy quotes_all      on public.quotes;
drop policy quote_items_all on public.quote_items;
create policy projects_select on public.projects for select to anon, authenticated using (app.can_access(id));
create policy projects_update on public.projects for update to anon, authenticated
  using (app.can_access(id)) with check (app.can_access(id));
create policy processes_all on public.project_processes for all to anon, authenticated
  using (app.can_access(project_id)) with check (app.can_access(project_id));
create policy quotes_all on public.quotes for all to anon, authenticated
  using (app.can_access(project_id)) with check (app.can_access(project_id));
create policy quote_items_all on public.quote_items for all to anon, authenticated
  using (app.can_access(project_id)) with check (app.can_access(project_id));

-- 공유코드로 들어온 견적서를 내 계정에 연결(첫 연결자는 owner)
create or replace function public.claim_project(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_project uuid;
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '42501'; end if;
  select project_id into v_project from public.share_codes
   where code = app.normalize_code(p_code) and revoked_at is null;
  if v_project is null then raise exception 'invalid code' using errcode = '22023'; end if;
  insert into public.project_members(project_id, user_id, role)
  values (v_project, auth.uid(),
          case when exists (select 1 from public.project_members where project_id = v_project and role = 'owner')
               then 'editor' else 'owner' end)
  on conflict do nothing;
  update public.projects set owner_id = coalesce(owner_id, auth.uid()) where id = v_project;
  return v_project;
end $$;

-- 공유코드 변경: owner만. p_new_code가 null이면 무작위 재발급. 기존 활성 코드는 폐기.
create or replace function public.change_share_code(p_project_id uuid, p_new_code text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := app.normalize_code(p_new_code);
  v_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_positions constant int[] := array[0,1,2,3,4,5,10,11];
  v_bytes bytea; i int;
begin
  if not exists (select 1 from public.project_members
                 where project_id = p_project_id and user_id = auth.uid() and role = 'owner') then
    raise exception 'only owner can change share code' using errcode = '42501';
  end if;
  if v_code = '' then
    v_bytes := uuid_send(gen_random_uuid()); v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_positions[i]) % 31) + 1, 1);
    end loop;
  end if;
  update public.share_codes set revoked_at = now()
   where project_id = p_project_id and revoked_at is null;
  insert into public.share_codes(code, project_id, created_by) values (v_code, p_project_id, auth.uid());
  return v_code;  -- 형식 위반·중복이면 check/unique 오류 발생
end $$;

revoke execute on function public.claim_project(text) from public;
revoke execute on function public.change_share_code(uuid, text) from public;
grant execute on function public.claim_project(text) to authenticated;
grant execute on function public.change_share_code(uuid, text) to authenticated;
