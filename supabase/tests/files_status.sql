-- =====================================================================
-- supabase/tests/files_status.sql  0003 점검(첨부파일 권한·개수 제한, 진행 상태, 공휴일 스위치)
-- 사용법: 0001~0003 적용 후 SQL Editor에 전체를 붙여 실행. 마지막에 ROLLBACK 하므로 데이터가 남지 않는다.
-- 기대와 다르면 "FAIL #번호" 오류로 멈춘다. 오류 없이 끝나면 전부 통과.
-- =====================================================================
begin;

set local role anon;

-- #1 새 견적서: 공휴일 스위치 기본 true, false로 만들 수도 있음
do $$
declare r record; r2 record;
begin
  perform set_config('request.headers', '{}', true);
  select * into r from public.create_project(
    '{"area_pyeong":32,"start_date":"2027-03-08"}',
    '[{"key":"wallpaper","name":"도배","duration_days":2,"default_start":"2027-03-08","default_end":"2027-03-09"}]', '엄마');
  select * into r2 from public.create_project(
    '{"area_pyeong":24,"start_date":"2027-03-08","public_holidays":false}',
    '[{"key":"wallpaper","name":"도배","duration_days":2,"default_start":"2027-03-08","default_end":"2027-03-09"}]', '아빠');
  perform set_config('test.code2', r2.share_code, true);
  perform set_config('request.headers', json_build_object('x-share-code', r.share_code)::text, true);
  if not (select public_holidays from public.projects) then raise exception 'FAIL #1 기본값이 true가 아님'; end if;
  perform set_config('request.headers', json_build_object('x-share-code', r2.share_code)::text, true);
  if (select public_holidays from public.projects) then raise exception 'FAIL #1 false 지정이 반영 안 됨'; end if;
  perform set_config('request.headers', json_build_object('x-share-code', r.share_code)::text, true);
  perform set_config('test.code', r.share_code, true);
end $$;

-- #2 진행 상태: 기본 planned, 허용 값만 저장
do $$ begin
  if (select status from public.project_processes) <> 'planned' then raise exception 'FAIL #2 기본 상태'; end if;
  update public.project_processes set status = 'in_progress';
  if (select status from public.project_processes) <> 'in_progress' then raise exception 'FAIL #2 상태 변경 안 됨'; end if;
  begin
    update public.project_processes set status = 'paused';
    raise exception 'FAIL #2 없는 상태가 들어감';
  exception when check_violation then null; end;
end $$;

-- #3 첨부파일: 같은 견적서 견적에만, 10개까지
do $$
declare v_proc uuid; v_quote uuid; i int;
begin
  select id into v_proc from public.project_processes;
  v_quote := public.save_quote(
    json_build_object('project_id', app.current_project_id(), 'process_id', v_proc, 'company_name', '도배업체')::jsonb,
    '[{"name":"실크벽지","amount":1000000}]');
  perform set_config('test.quote', v_quote::text, true);
  for i in 1..10 loop
    insert into public.quote_files (project_id, quote_id, name, mime, size, data, created_by)
    values (app.current_project_id(), v_quote, '견적서' || i || '.jpg', 'image/jpeg', 3, 'AAAA', '엄마');
  end loop;
  begin
    insert into public.quote_files (project_id, quote_id, name, mime, size, data)
    values (app.current_project_id(), v_quote, '11.jpg', 'image/jpeg', 3, 'AAAA');
    raise exception 'FAIL #3 11번째 파일이 들어감';
  exception when invalid_parameter_value then null; end;
  -- 메모: 저장·수정, 200자 제한
  update public.quote_files set memo = '거실 벽 실측 기준' where name = '견적서1.jpg';
  if (select memo from public.quote_files where name = '견적서1.jpg') <> '거실 벽 실측 기준' then raise exception 'FAIL #3 메모 저장 안 됨'; end if;
  begin
    update public.quote_files set memo = repeat('가', 201) where name = '견적서1.jpg';
    raise exception 'FAIL #3 201자 메모가 들어감';
  exception when check_violation then null; end;
  delete from public.quote_files where name = '견적서10.jpg';
  if (select count(*) from public.quote_files) <> 9 then raise exception 'FAIL #3 삭제 안 됨'; end if;
  begin
    insert into public.quote_files (project_id, quote_id, name, mime, size, data)
    values (app.current_project_id(), v_quote, 'x.exe', 'application/x-msdownload', 3, 'AAAA');
    raise exception 'FAIL #3 허용 안 된 형식이 들어감';
  exception when check_violation then null; end;
end $$;

-- #4 다른 견적서 코드로는 파일이 안 보이고, 남의 견적에 붙일 수도 없음
do $$ begin
  perform set_config('request.headers', json_build_object('x-share-code', current_setting('test.code2'))::text, true);
  if (select count(*) from public.quote_files) <> 0 then raise exception 'FAIL #4 다른 견적서 파일이 보임'; end if;
  begin
    insert into public.quote_files (project_id, quote_id, name, mime, size, data)
    values (app.current_project_id(), current_setting('test.quote')::uuid, 'y.jpg', 'image/jpeg', 3, 'AAAA');
    raise exception 'FAIL #4 남의 견적에 파일이 붙음';
  exception when foreign_key_violation then null; end;
  perform set_config('request.headers', json_build_object('x-share-code', current_setting('test.code'))::text, true);
end $$;

-- #5 보기 전용 코드: 파일은 보이지만 추가·삭제·상태 변경 불가
do $$
declare v text; n int;
begin
  v := public.get_view_code();
  perform set_config('request.headers', json_build_object('x-share-code', v)::text, true);
  if (select count(*) from public.quote_files) <> 9 then raise exception 'FAIL #5 보기 코드로 파일이 안 보임'; end if;
  begin
    insert into public.quote_files (project_id, quote_id, name, mime, size, data)
    values (app.current_project_id(), current_setting('test.quote')::uuid, 'z.jpg', 'image/jpeg', 3, 'AAAA');
    raise exception 'FAIL #5 보기 코드로 파일 추가됨';
  exception when insufficient_privilege then null; end;
  delete from public.quote_files;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #5 보기 코드로 파일 삭제됨'; end if;
  update public.quote_files set memo = '몰래 수정';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #5 보기 코드로 메모 수정됨'; end if;
  update public.project_processes set status = 'done';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #5 보기 코드로 상태 변경됨'; end if;
  perform set_config('request.headers', json_build_object('x-share-code', current_setting('test.code'))::text, true);
end $$;

-- #6 견적을 지우면 첨부파일도 함께 지워짐
do $$ begin
  delete from public.quotes where id = current_setting('test.quote')::uuid;
  if (select count(*) from public.quote_files) <> 0 then raise exception 'FAIL #6 첨부파일이 남음'; end if;
end $$;

select '전부 통과' as result;
rollback;
