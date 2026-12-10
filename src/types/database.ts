// Supabase 데이터베이스 타입(0001_init.sql + 0002_collab.sql + 0003 기준 수동 작성).
// 사용자 로그인이 가능해지면 `supabase gen types typescript`로 생성한 파일로 교체한다(12장).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type ProjectRow = {
  id: string;
  apartment_name: string | null;
  area_pyeong: number;
  unit_type: string | null;
  start_date: string; // YYYY-MM-DD
  move_in_date: string | null;
  budget: number | null;
  bathroom_count: number;
  non_working_weekdays: number[]; // 0=일 … 6=토
  holidays: string[];
  /** 공휴일 자동 반영(0003). 기존 견적서는 false로 시작 */
  public_holidays: boolean;
  finish_order: 'A' | 'B';
  memo: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectProcessRow = {
  id: string;
  project_id: string;
  key: string;
  name: string;
  is_custom: boolean;
  sort_order: number;
  duration_days: number;
  pred_keys: string[];
  lag_days: number;
  default_start: string;
  default_end: string;
  selected_quote_id: string | null;
  memo: string | null;
  /** 진행 상태(0003) */
  status: ProcessProgress;
  created_at: string;
  updated_at: string;
};

export type ProcessProgress = 'planned' | 'in_progress' | 'done';

export type QuoteRow = {
  id: string;
  project_id: string;
  process_id: string;
  company_name: string;
  worker_name: string | null;
  phone: string | null;
  start_date: string | null;
  end_date: string | null;
  vat_excluded: boolean;
  quote_date: string | null;
  memo: string | null;
  created_at: string;
  updated_at: string;
};

export type QuoteItemRow = {
  id: string;
  project_id: string;
  quote_id: string;
  name: string;
  amount: number;
  is_checked: boolean;
  sort_order: number;
  memo: string | null;
  /** 항목 묶음(욕실1·욕실2…). 없으면 null */
  group_name: string | null;
  created_at: string;
};

/** 공유코드 권한: edit(수정 가능) | view(보기 전용 링크) */
export type AccessRole = 'edit' | 'view';

export type ProjectMemberRow = {
  id: string;
  project_id: string;
  nickname: string;
  created_at: string;
};

/** 견적 첨부파일(0003). data·thumb는 base64 */
export type QuoteFileRow = {
  id: string;
  project_id: string;
  quote_id: string;
  name: string;
  mime: QuoteFileMime;
  size: number;
  width: number | null;
  height: number | null;
  pages: number | null;
  /** 파일별 메모(200자) */
  memo: string | null;
  thumb: string | null;
  data: string;
  created_by: string | null;
  created_at: string;
};

export type QuoteFileMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

/** 시공 사진 시점 */
export type PhotoPhase = 'before' | 'during' | 'after';

/** 공정별 시공 사진(0004). data·thumb는 base64, created_at = 올린 날짜 */
export type ProcessPhotoRow = {
  id: string;
  project_id: string;
  process_id: string;
  phase: PhotoPhase;
  place: string;
  memo: string | null;
  mime: Exclude<QuoteFileMime, 'application/pdf'>;
  size: number;
  width: number | null;
  height: number | null;
  thumb: string | null;
  data: string;
  created_by: string | null;
  created_at: string;
};

export type ChangeAction = '등록' | '수정' | '삭제';

export type ChangeLogRow = {
  id: string;
  project_id: string;
  actor: string;
  menu: string;
  action: ChangeAction;
  target: string | null;
  field: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
};

type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type Database = {
  public: {
    Tables: {
      projects: Table<ProjectRow, never, Partial<Omit<ProjectRow, 'id' | 'created_at' | 'updated_at'>>>;
      project_processes: Table<
        ProjectProcessRow,
        Optional<
          ProjectProcessRow,
          | 'id'
          | 'is_custom'
          | 'sort_order'
          | 'pred_keys'
          | 'lag_days'
          | 'selected_quote_id'
          | 'memo'
          | 'status'
          | 'created_at'
          | 'updated_at'
        >
      >;
      quotes: Table<
        QuoteRow,
        Optional<
          QuoteRow,
          | 'id'
          | 'worker_name'
          | 'phone'
          | 'start_date'
          | 'end_date'
          | 'vat_excluded'
          | 'quote_date'
          | 'memo'
          | 'created_at'
          | 'updated_at'
        >
      >;
      quote_items: Table<
        QuoteItemRow,
        Optional<QuoteItemRow, 'id' | 'is_checked' | 'sort_order' | 'memo' | 'group_name' | 'created_at'>
      >;
      quote_files: Table<
        QuoteFileRow,
        Optional<
          QuoteFileRow,
          'id' | 'width' | 'height' | 'pages' | 'memo' | 'thumb' | 'created_by' | 'created_at'
        >
      >;
      process_photos: Table<
        ProcessPhotoRow,
        Optional<ProcessPhotoRow, 'id' | 'memo' | 'width' | 'height' | 'thumb' | 'created_by' | 'created_at'>
      >;
      project_members: Table<ProjectMemberRow, Optional<ProjectMemberRow, 'id' | 'created_at'>>;
      change_logs: Table<
        ChangeLogRow,
        Optional<ChangeLogRow, 'id' | 'target' | 'field' | 'old_value' | 'new_value' | 'created_at'>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      create_project: {
        Args: { p_project: Json; p_processes: Json; p_nickname?: string };
        Returns: { project_id: string; share_code: string }[];
      };
      verify_share_code: { Args: { p_code: string }; Returns: boolean };
      share_code_role: { Args: { p_code: string }; Returns: AccessRole | null };
      get_view_code: { Args: Record<string, never>; Returns: string };
      save_quote: { Args: { p_quote: Json; p_items: Json }; Returns: string };
      apply_schedule: { Args: { p_rows: Json }; Returns: number };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
