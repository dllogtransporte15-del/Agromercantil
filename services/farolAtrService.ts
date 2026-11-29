import { supabase } from '../supabase';
import type { User } from '../types';

export interface FarolAtrBasePayload {
  rows: any[];
  stamp: { d: number; t: number };
  src: string;
  updatedAt?: string;
  updatedByName?: string;
}

export async function fetchLatestFarolAtrBase(): Promise<FarolAtrBasePayload | null> {
  try {
    const { data, error } = await supabase
      .from('farol_atr_bases')
      .select('file_name, stamp_d, stamp_t, rows_json, updated_at, updated_by_name')
      .eq('id', 'latest')
      .maybeSingle();

    if (error || !data || !Array.isArray(data.rows_json) || data.rows_json.length === 0) {
      return null;
    }

    return {
      rows: data.rows_json,
      stamp: { d: Number(data.stamp_d) || 0, t: Number(data.stamp_t) || 0 },
      src: data.file_name || 'ATUA.XLSX',
      updatedAt: data.updated_at,
      updatedByName: data.updated_by_name || undefined,
    };
  } catch (err) {
    console.warn('Falha ao buscar última base do Farol ATR no Supabase:', err);
    return null;
  }
}

export async function saveLatestFarolAtrBase(
  payload: FarolAtrBasePayload,
  currentUser?: User | null
): Promise<boolean> {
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
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Falha ao persistir base do Farol ATR no Supabase:', err);
    return false;
  }
}
