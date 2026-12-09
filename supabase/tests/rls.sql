-- =====================================================================
-- supabase/tests/rls.sql  공유코드 접근 제어 점검(명세 7장 로컬 검증 시나리오 12개)
-- 사용법: 0001_init.sql 적용 후 Supabase 대시보드 SQL Editor에 전체를 붙여 실행한다.
--  * 모든 작업은 한 트랜잭션 안에서 하고 마지막에 ROLLBACK 하므로 데이터가 남지 않는다.
--  * 시나리오가 하나라도 기대와 다르면 "FAIL #번호" 오류로 멈춘다. 오류 없이 끝나면 전부 통과다.
--  * anon 역할 + 요청 헤더(request.headers)를 흉내 내 PostgREST 요청과 같은 조건으로 확인한다.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 준비(관리자 권한): 견적서 A·B, 공유코드(A 활성·A 폐기·B 활성), 공정, 견적
-- ---------------------------------------------------------------------
insert into public.projects (id, area_pyeong, start_date) values
  ('a0000000-0000-4000-8000-000000000001', 32, '2027-03-08'),
  ('b0000000-0000-4000-8000-000000000001', 24, '2027-03-08');

insert into public.share_codes (code, project_id, revoked_at) values
  ('NP23UUWZ', 'a0000000-0000-4000-8000-000000000001', null),
  ('RVKD2345', 'a0000000-0000-4000-8000-000000000001', now()),
  ('BBBB2345', 'b0000000-0000-4000-8000-000000000001', null);

insert into public.project_processes (id, project_id, key, name, duration_days, default_start, default_end) values
  ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'wallpaper',  '도배', 2, '2027-03-08', '2027-03-09'),
  ('a2000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'demolition', '철거', 2, '2027-03-08', '2027-03-09'),
  ('b1000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'wallpaper',  '도배', 2, '2027-03-08', '2027-03-09');

insert into public.quotes (id, project_id, process_id, company_name) values
  ('a1100000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', '도배업체'),
  ('a2100000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', '철거업체');

insert into public.quote_items (project_id, quote_id, name, amount) values
  ('a0000000-0000-4000-8000-000000000001', 'a1100000-0000-4000-8000-000000000001', '실크벽지', 2400000),
  ('a0000000-0000-4000-8000-000000000001', 'a1100000-0000-4000-8000-000000000001', '인건비',   600000);

update public.project_processes set selected_quote_id = 'a1100000-0000-4000-8000-000000000001'
 where id = 'a1000000-0000-4000-8000-000000000001';

-- 여기부터는 앱과 같은 anon 역할로 실행한다
set local role anon;

-- #1 코드 A 헤더로 projects 조회 → 1건
do $$ begin
  perform set_config('request.headers', '{"x-share-code":"NP23UUWZ"}', true);
  if (select count(*) from public.projects) <> 1 then raise exception 'FAIL #1 코드 A 조회가 1건이 아님'; end if;
end $$;

-- #2 헤더 없음 / 틀린 코드 / 폐기된 코드 → 0건
do $$ begin
  perform set_config('request.headers', '{}', true);
  if (select count(*) from public.projects) <> 0 then raise exception 'FAIL #2 헤더 없음인데 조회됨'; end if;
  perform set_config('request.headers', '{"x-share-code":"ZZZZ9999"}', true);
  if (select count(*) from public.projects) <> 0 then raise exception 'FAIL #2 틀린 코드인데 조회됨'; end if;
  perform set_config('request.headers', '{"x-share-code":"RVKD2345"}', true);
  if (select count(*) from public.projects) <> 0 then raise exception 'FAIL #2 폐기된 코드인데 조회됨'; end if;
end $$;

-- #3 소문자·하이픈 포함 코드 → 정상 조회
do $$ begin
  perform set_config('request.headers', '{"x-share-code":"np23-uuwz"}', true);
  if (select count(*) from public.projects) <> 1 then raise exception 'FAIL #3 정규화된 코드로 조회 안 됨'; end if;
end $$;

-- #4 share_codes 직접 조회 → 권한 거부
do $$ begin
  perform set_config('request.headers', '{"x-share-code":"NP23UUWZ"}', true);
  begin
    perform count(*) from public.share_codes;
    raise exception 'FAIL #4 share_codes 조회가 허용됨';
  exception when insufficient_privilege then null;
  end;
end $$;

-- #5 코드 A로 B 견적서에 견적 삽입 → RLS 위반
do $$ begin
  perform set_config('request.headers', '{"x-share-code":"NP23UUWZ"}', true);
  begin
    insert into public.quotes (project_id, process_id, company_name)
    values ('b0000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', '위조');
    raise exception 'FAIL #5 다른 견적서에 삽입됨';
  exception when insufficient_privilege then null;  -- new row violates row-level security policy
  end;
end $$;

-- #6 코드 A로 project_id는 A, process_id는 B 공정 → FK 위반
do $$ begin
  perform set_config('request.headers', '{"x-share-code":"NP23UUWZ"}', true);
  begin
    insert into public.quotes (project_id, process_id, company_name)
    values ('a0000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', '위조');
    raise exception 'FAIL #6 다른 견적서 공정에 견적이 붙음';
  exception when foreign_key_violation then null;
  end;
end $$;

-- #7 다른 공정의 견적을 선택 견적으로 지정 → FK 위반
do $$ begin
  perform set_config('request.headers', '{"x-share-code":"NP23UUWZ"}', true);
  begin
    update public.project_processes set selected_quote_id = 'a2100000-0000-4000-8000-000000000001'
     where id = 'a1000000-0000-4000-8000-000000000001';
    raise exception 'FAIL #7 다른 공정 견적이 선택됨';
  exception when foreign_key_violation then null;
  end;
end $$;

-- #8 선택된 견적 삭제 → selected_quote_id만 NULL, 항목 연쇄 삭제
do $$ begin
  perform set_config('request.headers', '{"x-share-code":"NP23UUWZ"}', true);
  delete from public.quotes where id = 'a1100000-0000-4000-8000-000000000001';
  if (select selected_quote_id from public.project_processes where id = 'a1000000-0000-4000-8000-000000000001') is not null then
    raise exception 'FAIL #8 선택 견적이 NULL로 바뀌지 않음';
  end if;
  if not exists (select 1 from public.project_processes where id = 'a1000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL #8 공정까지 삭제됨';
  end if;
  if (select count(*) from public.quote_items where quote_id = 'a1100000-0000-4000-8000-000000000001') <> 0 then
    raise exception 'FAIL #8 항목이 연쇄 삭제되지 않음';
  end if;
end $$;

-- #9 코드 A로 projects 삭제 → 권한 거부
do $$ begin
  perform set_config('request.headers', '{"x-share-code":"NP23UUWZ"}', true);
  begin
    delete from public.projects where id = 'a0000000-0000-4000-8000-000000000001';
    raise exception 'FAIL #9 projects 삭제가 허용됨';
  exception when insufficient_privilege then null;
  end;
end $$;

-- #10 save_quote 항목 중 하나가 검증 실패 → 견적까지 전체 롤백
do $$
declare v_before int;
begin
  perform set_config('request.headers', '{"x-share-code":"NP23UUWZ"}', true);
  select count(*) into v_before from public.quotes;
  begin
    perform public.save_quote(
      '{"project_id":"a0000000-0000-4000-8000-000000000001","process_id":"a2000000-0000-4000-8000-000000000001","company_name":"롤백업체"}'::jsonb,
      '[{"name":"정상","amount":1000},{"name":"음수","amount":-1}]'::jsonb);
    raise exception 'FAIL #10 잘못된 항목이 저장됨';
  exception when check_violation then null;
  end;
  if (select count(*) from public.quotes) <> v_before then raise exception 'FAIL #10 견적이 롤백되지 않음'; end if;

  -- 참고: 정상 항목이면 저장되고 select_after_save로 선택까지 반영된다
  perform public.save_quote(
    '{"project_id":"a0000000-0000-4000-8000-000000000001","process_id":"a2000000-0000-4000-8000-000000000001","company_name":"정상업체","vat_excluded":true,"select_after_save":true}'::jsonb,
    '[{"name":"전체 철거","amount":1800000}]'::jsonb);
  if (select count(*) from public.quotes) <> v_before + 1 then raise exception 'FAIL #10 정상 저장 실패'; end if;
end $$;

-- #11 다른 코드로 save_quote·apply_schedule 수정 시도 → "quote not found" / 0건 반영
do $$
declare v_count int;
begin
  perform set_config('request.headers', '{"x-share-code":"BBBB2345"}', true);
  begin
    perform public.save_quote(
      '{"id":"a2100000-0000-4000-8000-000000000001","project_id":"a0000000-0000-4000-8000-000000000001","process_id":"a2000000-0000-4000-8000-000000000001","company_name":"탈취"}'::jsonb,
      '[{"name":"x","amount":1}]'::jsonb);
    raise exception 'FAIL #11 다른 코드로 견적 수정됨';
  exception when no_data_found then null;  -- P0002 quote not found
  end;
  select public.apply_schedule(
    '[{"id":"a1000000-0000-4000-8000-000000000001","sort_order":9,"duration_days":9,"pred_keys":[],"lag_days":0,"default_start":"2027-01-01","default_end":"2027-01-09"}]'::jsonb)
    into v_count;
  if v_count <> 0 then raise exception 'FAIL #11 다른 코드로 일정이 바뀜'; end if;
end $$;

-- #12 헤더가 빈 문자열인 상태 → 오류 없이 0건
do $$ begin
  perform set_config('request.headers', '', true);
  if (select count(*) from public.projects) <> 0 then raise exception 'FAIL #12 빈 헤더인데 조회됨'; end if;
end $$;

-- 추가: verify_share_code / create_project RPC
do $$
declare r record;
begin
  perform set_config('request.headers', '{}', true);
  if not public.verify_share_code('np23-uuwz') then raise exception 'FAIL RPC 활성 코드 검증 실패'; end if;
  if public.verify_share_code('RVKD2345') then raise exception 'FAIL RPC 폐기 코드가 유효로 나옴'; end if;
  select * into r from public.create_project(
    '{"area_pyeong":32,"start_date":"2027-03-08"}'::jsonb,
    '[{"key":"wallpaper","name":"도배","duration_days":2,"default_start":"2027-03-08","default_end":"2027-03-09"}]'::jsonb);
  if r.share_code !~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$' then raise exception 'FAIL RPC 발급 코드 형식 오류'; end if;
  perform set_config('request.headers', json_build_object('x-share-code', r.share_code)::text, true);
  if (select count(*) from public.project_processes) <> 1 then raise exception 'FAIL RPC 새 견적서 공정 조회 실패'; end if;
end $$;

reset role;
select 'RLS 점검: 시나리오 12개 + RPC 점검 모두 통과' as result;

rollback;
