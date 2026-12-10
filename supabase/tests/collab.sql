-- =====================================================================
-- supabase/tests/collab.sql  0002_collab.sql 점검(닉네임·수정이력·보기 전용 코드·욕실 묶음)
-- 사용법: 0001·0002 적용 후 SQL Editor에 전체를 붙여 실행. 마지막에 ROLLBACK 하므로 데이터가 남지 않는다.
-- 기대와 다르면 "FAIL #번호" 오류로 멈춘다. 오류 없이 끝나면 전부 통과.
-- =====================================================================
begin;

set local role anon;

-- #1 3인자 create_project: 견적서·닉네임·이력이 함께 생긴다
do $$
declare r record;
begin
  perform set_config('request.headers', '{}', true);
  select * into r from public.create_project(
    '{"area_pyeong":32,"start_date":"2027-03-08","apartment_name":"테스트"}',
    '[{"key":"wallpaper","name":"도배","duration_days":2,"default_start":"2027-03-08","default_end":"2027-03-09"},
      {"key":"bathroom","name":"욕실","duration_days":5,"default_start":"2027-03-10","default_end":"2027-03-16"}]',
    '엄마');
  perform set_config('test.code', r.share_code, true);
  perform set_config('request.headers', json_build_object('x-share-code', r.share_code)::text, true);
  if (select count(*) from public.project_members where nickname = '엄마') <> 1 then raise exception 'FAIL #1 닉네임 없음'; end if;
  if (select count(*) from public.change_logs where menu = '견적서' and action = '등록') <> 1 then raise exception 'FAIL #1 생성 이력 없음'; end if;
  if public.share_code_role(r.share_code) <> 'edit' then raise exception 'FAIL #1 권한이 edit 아님'; end if;
end $$;

-- #2 닉네임 중복(대소문자 무시) 거부, 다른 닉네임은 허용
do $$ begin
  begin
    insert into public.project_members (project_id, nickname) values (app.current_project_id(), '엄마');
    raise exception 'FAIL #2 같은 닉네임이 들어감';
  exception when unique_violation then null; end;
  insert into public.project_members (project_id, nickname) values (app.current_project_id(), 'Dad');
  begin
    insert into public.project_members (project_id, nickname) values (app.current_project_id(), 'dad');
    raise exception 'FAIL #2 대소문자만 다른 닉네임이 들어감';
  exception when unique_violation then null; end;
end $$;

-- #3 이력: 등록된 닉네임만 수정자로 기록 가능
do $$ begin
  insert into public.change_logs (project_id, actor, menu, action, target, field, old_value, new_value)
  values (app.current_project_id(), 'Dad', '기본 정보', '수정', null, '평형', '32평', '34평');
  begin
    insert into public.change_logs (project_id, actor, menu, action) values (app.current_project_id(), '모르는사람', '기본 정보', '수정');
    raise exception 'FAIL #3 없는 닉네임으로 이력이 들어감';
  exception when foreign_key_violation then null; end;
end $$;

-- #4 save_quote가 group_name을 저장
do $$
declare v_proc uuid; v_quote uuid;
begin
  select id into v_proc from public.project_processes where key = 'bathroom';
  v_quote := public.save_quote(
    json_build_object('project_id', app.current_project_id(), 'process_id', v_proc, 'company_name', '욕실업체')::jsonb,
    '[{"name":"타일","amount":1000000,"group_name":"욕실1"},{"name":"타일","amount":900000,"group_name":"욕실2"},{"name":"폐기물","amount":100000}]');
  if (select count(*) from public.quote_items where quote_id = v_quote and group_name = '욕실2') <> 1 then raise exception 'FAIL #4 group_name 저장 안 됨'; end if;
  if (select count(*) from public.quote_items where quote_id = v_quote and group_name is null) <> 1 then raise exception 'FAIL #4 묶음 없는 항목'; end if;
  perform set_config('test.quote', v_quote::text, true);
end $$;

-- #5 보기 전용 코드: 한 번 만들면 같은 코드, 권한 view
do $$
declare v1 text; v2 text;
begin
  v1 := public.get_view_code();
  v2 := public.get_view_code();
  if v1 is null or v1 <> v2 then raise exception 'FAIL #5 보기 코드가 매번 달라짐'; end if;
  if public.share_code_role(v1) <> 'view' then raise exception 'FAIL #5 권한이 view 아님'; end if;
  perform set_config('test.view', v1, true);
end $$;

-- #6 보기 코드: 조회는 되고 쓰기는 모두 막힌다(이력·닉네임은 조회도 안 됨)
do $$
declare n int;
begin
  perform set_config('request.headers', json_build_object('x-share-code', current_setting('test.view'))::text, true);
  if (select count(*) from public.projects) <> 1 then raise exception 'FAIL #6 보기 코드로 견적서 조회 안 됨'; end if;
  if (select count(*) from public.quotes) <> 1 then raise exception 'FAIL #6 보기 코드로 견적 조회 안 됨'; end if;
  if (select count(*) from public.quote_items) <> 3 then raise exception 'FAIL #6 보기 코드로 항목 조회 안 됨'; end if;
  if (select count(*) from public.change_logs) <> 0 then raise exception 'FAIL #6 보기 코드로 이력이 보임'; end if;
  if (select count(*) from public.project_members) <> 0 then raise exception 'FAIL #6 보기 코드로 닉네임이 보임'; end if;

  update public.projects set area_pyeong = 40; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #6 보기 코드로 견적서 수정됨'; end if;
  update public.quotes set company_name = 'x'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #6 보기 코드로 견적 수정됨'; end if;
  delete from public.quote_items; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #6 보기 코드로 항목 삭제됨'; end if;
  delete from public.project_processes; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #6 보기 코드로 공정 삭제됨'; end if;

  begin
    perform public.save_quote(
      json_build_object('project_id', app.current_project_id(), 'process_id',
        (select id from public.project_processes where key = 'wallpaper'), 'company_name', '침입')::jsonb,
      '[{"name":"x","amount":1}]');
    raise exception 'FAIL #6 보기 코드로 견적 등록됨';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.project_members (project_id, nickname) values (app.current_project_id(), '침입자');
    raise exception 'FAIL #6 보기 코드로 닉네임 등록됨';
  exception when insufficient_privilege then null; end;
  begin
    perform public.get_view_code();
    raise exception 'FAIL #6 보기 코드로 보기 코드 발급됨';
  exception when insufficient_privilege then null; end;
end $$;

-- #7 edit 코드는 여전히 쓰기 가능(기존 동작 유지)
do $$
declare n int;
begin
  perform set_config('request.headers', json_build_object('x-share-code', current_setting('test.code'))::text, true);
  update public.quotes set company_name = '욕실업체2'; get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL #7 edit 코드로 견적 수정 안 됨'; end if;
  if (select count(*) from public.change_logs) <> 2 then raise exception 'FAIL #7 edit 코드로 이력 조회 안 됨'; end if;
end $$;

-- #8 없는 코드 → null
do $$ begin
  if public.share_code_role('ZZZZ9999') is not null then raise exception 'FAIL #8 없는 코드인데 권한이 나옴'; end if;
end $$;

select '전부 통과' as result;
rollback;
