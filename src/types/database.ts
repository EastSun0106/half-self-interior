// Supabase 데이터베이스 타입(0001_init.sql 기준 수동 작성).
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
  created_at: string;
  updated_at: string;
};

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
        Optional<QuoteItemRow, 'id' | 'is_checked' | 'sort_order' | 'memo' | 'created_at'>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      create_project: {
        Args: { p_project: Json; p_processes: Json };
        Returns: { project_id: string; share_code: string }[];
      };
      verify_share_code: { Args: { p_code: string }; Returns: boolean };
      save_quote: { Args: { p_quote: Json; p_items: Json }; Returns: string };
      apply_schedule: { Args: { p_rows: Json }; Returns: number };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
