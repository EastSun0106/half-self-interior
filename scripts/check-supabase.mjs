// Supabase 연결 확인(M1 완료 기준): .env.local 값으로 접속해 마이그레이션 적용 여부를 점검한다.
// 실행: npm run check:supabase
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

function loadEnv(path) {
  try {
    return Object.fromEntries(
      readFileSync(path, 'utf8')
        .split(/\r?\n/)
        .map((line) => line.replace(/\s+#.*$/, '').trim())
        .filter((line) => line && !line.startsWith('#') && line.includes('='))
        .map((line) => {
          const i = line.indexOf('=');
          return [
            line.slice(0, i).trim(),
            line
              .slice(i + 1)
              .trim()
              .replace(/^["']|["']$/g, ''),
          ];
        }),
    );
  } catch {
    return {};
  }
}

const env = loadEnv('.env.local');
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};

if (!url || url.includes('xxxx')) fail('.env.local에 VITE_SUPABASE_URL이 없어요');
if (!key) fail('.env.local에 VITE_SUPABASE_ANON_KEY가 없어요');
if (key.startsWith('sb_secret_')) fail('secret 키가 들어 있어요. anon(publishable) 키로 바꿔 주세요');
try {
  const payload = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString());
  if (payload.role === 'service_role') fail('service_role 키가 들어 있어요. anon 키로 바꿔 주세요');
} catch {
  // 새 형식(sb_publishable_…) 키는 JWT가 아니므로 건너뛴다
}
console.log(`✓ 환경 변수 확인 (${new URL(url).host})`);

const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// 1) RPC: 없는 코드 → false (함수가 없으면 오류)
const verify = await client.rpc('verify_share_code', { p_code: 'AAAA-AAAA' });
if (verify.error)
  fail(`verify_share_code 호출 실패: ${verify.error.message} — 0001_init.sql을 적용했는지 확인해 주세요`);
if (verify.data !== false) fail('verify_share_code가 예상과 다른 값을 돌려줬어요');
console.log('✓ verify_share_code RPC 동작');

// 2) 테이블: 코드 없이 조회 → 0건(RLS), 오류 없음
for (const table of ['projects', 'project_processes', 'quotes', 'quote_items']) {
  const res = await client.from(table).select('id').limit(1);
  if (res.error) fail(`${table} 조회 실패: ${res.error.message}`);
  if (res.data.length !== 0) fail(`${table}가 공유코드 없이 조회돼요 — RLS 설정을 확인해 주세요`);
}
console.log('✓ 테이블 4개 존재 + 공유코드 없이는 0건(RLS)');

// 3) share_codes는 직접 접근 불가
const codes = await client.from('share_codes').select('code').limit(1);
if (!codes.error) fail('share_codes가 직접 조회돼요 — 권한 설정을 확인해 주세요');
console.log('✓ share_codes 직접 조회 차단');

console.log('\nSupabase 연결과 마이그레이션 적용을 확인했어요.');
