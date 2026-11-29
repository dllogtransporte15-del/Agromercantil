-- Execute no SQL Editor do Supabase (arquivo: supabase/migrations/20261129_farol_atr_bases.sql)
CREATE TABLE IF NOT EXISTS public.farol_atr_bases (
    id TEXT PRIMARY KEY DEFAULT 'latest',
    file_name TEXT NOT NULL,
    stamp_d INTEGER NOT NULL,
    stamp_t INTEGER NOT NULL,
    rows_json JSONB NOT NULL,
    row_count INTEGER NOT NULL DEFAULT 0,
    updated_by TEXT,
    updated_by_name TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.farol_atr_bases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Permitir leitura de farol_atr_bases" ON public.farol_atr_bases FOR SELECT USING (true);
CREATE POLICY "Permitir inserção em farol_atr_bases" ON public.farol_atr_bases FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir atualização em farol_atr_bases" ON public.farol_atr_bases FOR UPDATE USING (true) WITH CHECK (true);
