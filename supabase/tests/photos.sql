-- =====================================================================
-- supabase/tests/photos.sql  0004 점검(시공 사진 권한·개수 제한·값 검사)
-- 사용법: 0001~0004 적용 후 SQL Editor에 전체를 붙여 실행. 마지막에 ROLLBACK 하므로 데이터가 남지 않는다.
-- 기대와 다르면 "FAIL #번호" 오류로 멈춘다. 오류 없이 끝나면 전부 통과.
-- =====================================================================
begin;

set local role anon;

-- #1 견적서 2개 준비
do $$
declare r record; r2 record;
begin
  perform set_config('request.headers', '{}', true);
  select * into r from public.create_project(
    '{"area_pyeong":32,"start_date":"2027-03-08"}',
    '[{"key":"wallpaper","name":"도배","duration_days":2,"default_start":"2027-03-08","default_end":"2027-03-09"}]', '엄마');
  select * into r2 from public.create_project(
    '{"area_pyeong":24,"start_date":"2027-03-08"}',
    '[{"key":"wallpaper","name":"도배","duration_days":2,"default_start":"2027-03-08","default_end":"2027-03-09"}]', '아빠');
  perform set_config('test.code', r.share_code, true);
  perform set_config('test.code2', r2.share_code, true);
  perform set_config('request.headers', json_build_object('x-share-code', r.share_code)::text, true);
  perform set_config('test.proc', (select id from public.project_processes)::text, true);
end $$;

-- #2 사진 저장: 올린 날짜 자동, 60장 제한, 시점·장소·메모·형식 검사
do $$
declare i int;
begin
  for i in 1..60 loop
    insert into public.process_photos (project_id, process_id, phase, place, mime, size, data, created_by)
    values (app.current_project_id(), current_setting('test.proc')::uuid,
            case when i % 2 = 0 then 'after' else 'before' end, '거실', 'image/jpeg', 3, 'AAAA', '엄마');
  end loop;
  if (select count(*) from public.process_photos where created_at is null) <> 0 then raise exception 'FAIL #2 올린 날짜 없음'; end if;
  begin
    insert into public.process_photos (project_id, process_id, phase, place, mime, size, data)
    values (app.current_project_id(), current_setting('test.proc')::uuid, 'before', '거실', 'image/jpeg', 3, 'AAAA');
    raise exception 'FAIL #2 61번째 사진이 들어감';
  exception when invalid_parameter_value then null; end;
  delete from public.process_photos where id in (select id from public.process_photos limit 5);
  begin
    insert into public.process_photos (project_id, process_id, phase, place, mime, size, data)
    values (app.current_project_id(), current_setting('test.proc')::uuid, 'later', '거실', 'image/jpeg', 3, 'AAAA');
    raise exception 'FAIL #2 없는 시점이 들어감';
  exception when check_violation then null; end;
  begin
    insert into public.process_photos (project_id, process_id, phase, place, mime, size, data)
    values (app.current_project_id(), current_setting('test.proc')::uuid, 'before', '  ', 'image/jpeg', 3, 'AAAA');
    raise exception 'FAIL #2 빈 장소가 들어감';
  exception when check_violation then null; end;
  begin
    insert into public.process_photos (project_id, process_id, phase, place, mime, size, data)
    values (app.current_project_id(), current_setting('test.proc')::uuid, 'before', '거실', 'application/pdf', 3, 'AAAA');
    raise exception 'FAIL #2 PDF가 들어감';
  exception when check_violation then null; end;
  update public.process_photos set memo = '북쪽 벽 곰팡이', place = '안방', phase = 'during'
    where id = (select id from public.process_photos limit 1);
  if (select count(*) from public.process_photos where memo = '북쪽 벽 곰팡이' and place = '안방') <> 1 then raise exception 'FAIL #2 수정 안 됨'; end if;
  begin
    update public.process_photos set memo = repeat('가', 201) where memo = '북쪽 벽 곰팡이';
    raise exception 'FAIL #2 201자 메모가 들어감';
  exception when check_violation then null; end;
end $$;

-- #3 다른 견적서 코드: 사진이 안 보이고, 남의 공정에 붙일 수 없음
do $$ begin
  perform set_config('request.headers', json_build_object('x-share-code', current_setting('test.code2'))::text, true);
  if (select count(*) from public.process_photos) <> 0 then raise exception 'FAIL #3 다른 견적서 사진이 보임'; end if;
  begin
    insert into public.process_photos (project_id, process_id, phase, place, mime, size, data)
    values (app.current_project_id(), current_setting('test.proc')::uuid, 'before', '거실', 'image/jpeg', 3, 'AAAA');
    raise exception 'FAIL #3 남의 공정에 사진이 붙음';
  exception when foreign_key_violation then null; end;
  perform set_config('request.headers', json_build_object('x-share-code', current_setting('test.code'))::text, true);
end $$;

-- #4 보기 전용 코드: 사진은 보이지만 추가·수정·삭제 불가
do $$
declare v text; n int;
begin
  v := public.get_view_code();
  perform set_config('request.headers', json_build_object('x-share-code', v)::text, true);
  if (select count(*) from public.process_photos) <> 55 then raise exception 'FAIL #4 보기 코드로 사진이 안 보임'; end if;
  begin
    insert into public.process_photos (project_id, process_id, phase, place, mime, size, data)
    values (app.current_project_id(), current_setting('test.proc')::uuid, 'before', '거실', 'image/jpeg', 3, 'AAAA');
    raise exception 'FAIL #4 보기 코드로 사진 추가됨';
  exception when insufficient_privilege then null; end;
  update public.process_photos set memo = '몰래 수정';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #4 보기 코드로 메모 수정됨'; end if;
  delete from public.process_photos;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL #4 보기 코드로 사진 삭제됨'; end if;
  perform set_config('request.headers', json_build_object('x-share-code', current_setting('test.code'))::text, true);
end $$;

-- #5 공정을 지우면 사진도 함께 지워짐
do $$ begin
  delete from public.project_processes where id = current_setting('test.proc')::uuid;
  if (select count(*) from public.process_photos) <> 0 then raise exception 'FAIL #5 사진이 남음'; end if;
end $$;

select '전부 통과' as result;
rollback;
