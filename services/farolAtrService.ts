import { supabase } from '../supabase';
import type { User } from '../types';

export interface FarolAtrBasePayload {
  rows: any[];
  stamp: { d: number; t: number };
  src: string;
  updatedAt?: string;
  updatedByName?: string;
}

export interface FarolAtrFetchResult {
  data: FarolAtrBasePayload | null;
  error?: string;
}

export interface FarolAtrSaveResult {
  ok: boolean;
  error?: string;
}

const MISSING_TABLE_MSG =
  'A TABELA farol_atr_bases NÃO EXISTE NO SUPABASE. EXECUTE O SCRIPT supabase/migrations/20261129_farol_atr_bases.sql NO SQL EDITOR E ANEXE O ATUA.XLS DE NOVO NO COMPUTADOR.';

function friendlyError(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return 'erro desconhecido';
  if (error.code === 'PGRST205' || error.code === '42P01' || /farol_atr_bases/i.test(error.message || '')) {
    return MISSING_TABLE_MSG;
  }
  return error.message || 'erro desconhecido';
}

export async function fetchLatestFarolAtrBase(): Promise<FarolAtrBasePayload | null> {
  const res = await fetchLatestFarolAtrBaseWithStatus();
  return res.data;
}

export async function fetchLatestFarolAtrBaseWithStatus(): Promise<FarolAtrFetchResult> {
  try {
    const { data, error } = await supabase
      .from('farol_atr_bases')
      .select('file_name, stamp_d, stamp_t, rows_json, updated_at, updated_by_name')
      .eq('id', 'latest')
      .maybeSingle();

    if (error) {
      console.warn('Erro ao buscar última base do Farol ATR no Supabase:', error.message);
      return { data: null, error: friendlyError(error) };
    }

    if (!data || !Array.isArray(data.rows_json) || data.rows_json.length === 0) {
      return { data: null };
    }

    return {
      data: {
        rows: data.rows_json,
        stamp: { d: Number(data.stamp_d) || 0, t: Number(data.stamp_t) || 0 },
        src: data.file_name || 'ATUA.XLSX',
        updatedAt: data.updated_at,
        updatedByName: data.updated_by_name || undefined,
      },
    };
  } catch (err: any) {
    console.warn('Falha ao buscar última base do Farol ATR no Supabase:', err);
    return { data: null, error: err?.message || 'Falha de conexão com Supabase' };
  }
}

export async function saveLatestFarolAtrBase(
  payload: FarolAtrBasePayload,
  currentUser?: User | null
): Promise<FarolAtrSaveResult> {
  try {
    const { error } = await supabase.from('farol_atr_bases').upsert(
      {
        id: 'latest',
        file_name: payload.src || 'ATUA.XLSX',
        stamp_d: payload.stamp?.d || 0,
        stamp_t: payload.stamp?.t || 0,
        rows_json: payload.rows,
        row_count: payload.rows.length,
        updated_by: currentUser?.id || null,
        updated_by_name: currentUser?.name || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (error) {
      console.warn('Erro ao salvar base do Farol ATR no Supabase:', error.message);
      return { ok: false, error: friendlyError(error) };
    }
    return { ok: true };
  } catch (err: any) {
    console.warn('Falha ao persistir base do Farol ATR no Supabase:', err);
    return { ok: false, error: err?.message || 'Falha ao salvar no Supabase' };
  }
}
