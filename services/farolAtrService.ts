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

export type FarolAtrBaseKey =
  | 'latest'
  | 'cad_oc'
  | 'cad_mdfe'
  | 'lotes'
  | 'tc_finished'
  | 'tc_adj'
  | 'tc_notes'
  | 'cycle'
  | 'arch_atua'
  | 'arch_oc'
  | 'arch_mdfe';

const TABLE = 'farol_atr_bases';
const LATEST_ID = 'latest';
// Cada pedaço fica pequeno o suficiente para gravar bem abaixo do statement_timeout do Supabase.
const CHUNK_CHARS = 350_000;

const chunkPrefixFor = (key: FarolAtrBaseKey) =>
  key === 'latest' ? 'chunk_' : `chunk_${key}_`;

// Usa prefixo 'chunk_' para registros de cadência para respeitar a RLS existente (id = 'latest' OR id LIKE 'chunk\_%').
const rowIdFor = (key: FarolAtrBaseKey) =>
  key === 'latest' ? LATEST_ID : `chunk_${key}_latest`;

const MISSING_TABLE_MSG =
  'A TABELA farol_atr_bases NÃO EXISTE NO SUPABASE. EXECUTE O SCRIPT supabase/migrations/20261129_farol_atr_bases.sql NO SQL EDITOR E ANEXE O ATUA.XLS DE NOVO NO COMPUTADOR.';
const MISSING_COLUMNS_MSG =
  'A TABELA farol_atr_bases ESTÁ DESATUALIZADA. EXECUTE O SCRIPT supabase/migrations/20261129b_farol_atr_bases_chunks.sql NO SQL EDITOR DO SUPABASE E ANEXE O ATUA.XLS DE NOVO.';

function friendlyError(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return 'erro desconhecido';
  const msg = error.message || '';
  if (error.code === 'PGRST205' || error.code === '42P01') return MISSING_TABLE_MSG;
  if (error.code === 'PGRST204' || error.code === '42703' || /data_version|data_chunk|chunk_index|chunk_count|encoding/i.test(msg)) {
    return MISSING_COLUMNS_MSG;
  }
  if (/statement timeout/i.test(msg)) {
    return 'O SUPABASE DEMOROU DEMAIS PARA GRAVAR (TIMEOUT). TENTE NOVAMENTE; SE PERSISTIR, VERIFIQUE SE O SCRIPT 20261129b_farol_atr_bases_chunks.sql FOI EXECUTADO.';
  }
  return msg || 'erro desconhecido';
}

/* ---------------- compressão gzip (nativa do navegador) ---------------- */

const hasCompression = () =>
  typeof (globalThis as any).CompressionStream !== 'undefined' &&
  typeof (globalThis as any).DecompressionStream !== 'undefined';

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + step)));
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gzipToBase64(text: string): Promise<string> {
  const CS = (globalThis as any).CompressionStream;
  const stream = new Blob([text]).stream().pipeThrough(new CS('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return bytesToBase64(new Uint8Array(buf));
}

async function base64Gunzip(b64: string): Promise<string> {
  const DS = (globalThis as any).DecompressionStream;
  const stream = new Blob([base64ToBytes(b64)]).stream().pipeThrough(new DS('gzip'));
  return new Response(stream).text();
}

/* ---------------- leitura ---------------- */

export async function fetchLatestFarolAtrBase(): Promise<FarolAtrBasePayload | null> {
  const res = await fetchLatestFarolAtrBaseWithStatus();
  return res.data;
}

export async function fetchLatestFarolAtrBaseWithStatus(
  key: FarolAtrBaseKey = LATEST_ID
): Promise<FarolAtrFetchResult> {
  try {
    const { data: meta, error } = await supabase
      .from(TABLE)
      .select('file_name, stamp_d, stamp_t, updated_at, updated_by_name, data_version, chunk_count, encoding')
      .eq('id', rowIdFor(key))
      .maybeSingle();

    if (error) {
      console.warn(`Erro ao buscar base (${key}) do Farol ATR no Supabase:`, error.message);
      return { data: null, error: friendlyError(error) };
    }
    if (!meta || !meta.data_version || !meta.chunk_count) return { data: null };

    const prefix = chunkPrefixFor(key);
    // Busca os pedaços um a um (consultas curtas, sem risco de timeout)
    const parts: string[] = new Array(meta.chunk_count);
    await Promise.all(
      Array.from({ length: meta.chunk_count }, async (_, i) => {
        const { data: chunk, error: chunkErr } = await supabase
          .from(TABLE)
          .select('data_chunk')
          .eq('id', `${prefix}${meta.data_version}_${i}`)
          .maybeSingle();
        if (chunkErr) throw chunkErr;
        if (!chunk?.data_chunk) throw new Error(`Pedaço ${i + 1}/${meta.chunk_count} da base não encontrado`);
        parts[i] = chunk.data_chunk;
      })
    );

    const joined = parts.join('');
    const json = meta.encoding === 'gzip-b64' ? await base64Gunzip(joined) : joined;
    const rows = JSON.parse(json);
    if (!Array.isArray(rows) || rows.length === 0) return { data: null };

    return {
      data: {
        rows,
        stamp: { d: Number(meta.stamp_d) || 0, t: Number(meta.stamp_t) || 0 },
        src: meta.file_name || 'ATUA.XLSX',
        updatedAt: meta.updated_at,
        updatedByName: meta.updated_by_name || undefined,
      },
    };
  } catch (err: any) {
    console.warn('Falha ao buscar última base do Farol ATR no Supabase:', err);
    return { data: null, error: friendlyError(err) || 'Falha de conexão com Supabase' };
  }
}

/* ---------------- gravação ---------------- */

export async function saveLatestFarolAtrBase(
  payload: FarolAtrBasePayload,
  currentUser?: User | null,
  key: FarolAtrBaseKey = LATEST_ID
): Promise<FarolAtrSaveResult> {
  try {
    const json = JSON.stringify(payload.rows);
    const encoding = hasCompression() ? 'gzip-b64' : 'json';
    const body = encoding === 'gzip-b64' ? await gzipToBase64(json) : json;

    const version = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const prefix = chunkPrefixFor(key);
    const chunks: string[] = [];
    for (let i = 0; i < body.length; i += CHUNK_CHARS) chunks.push(body.slice(i, i + CHUNK_CHARS));

    const common = {
      file_name: payload.src || 'ATUA.XLSX',
      stamp_d: payload.stamp?.d || 0,
      stamp_t: payload.stamp?.t || 0,
      updated_by: currentUser?.id || null,
      updated_by_name: currentUser?.name || null,
      updated_at: new Date().toISOString(),
      data_version: version,
      encoding,
    };

    // 1) Grava os pedaços (um insert pequeno por vez)
    for (let i = 0; i < chunks.length; i++) {
      const { error } = await supabase.from(TABLE).insert({
        ...common,
        id: `${prefix}${version}_${i}`,
        chunk_index: i,
        chunk_count: chunks.length,
        row_count: 0,
        rows_json: null,
        data_chunk: chunks[i],
      });
      if (error) {
        console.warn(`Erro ao salvar pedaço ${i + 1}/${chunks.length} (${key}) do Farol ATR:`, error.message);
        await supabase.from(TABLE).delete().eq('data_version', version).like('id', `${prefix}%`);
        return { ok: false, error: friendlyError(error) };
      }
    }

    const rowId = rowIdFor(key);
    // 2) Aponta o registro principal para a nova versão (troca atômica)
    const { error: metaErr } = await supabase.from(TABLE).upsert(
      {
        ...common,
        id: rowId,
        chunk_index: null,
        chunk_count: chunks.length,
        row_count: payload.rows.length,
        rows_json: null,
        data_chunk: null,
      },
      { onConflict: 'id' }
    );
    if (metaErr) {
      console.warn(`Erro ao salvar base (${key}) do Farol ATR no Supabase:`, metaErr.message);
      await supabase.from(TABLE).delete().eq('data_version', version).like('id', `${prefix}%`).neq('id', rowId);
      return { ok: false, error: friendlyError(metaErr) };
    }

    // 3) Remove pedaços de versões anteriores apenas desta chave
    let cleanQ = supabase.from(TABLE).delete().like('id', `${prefix}%`).neq('id', rowId).neq('data_version', version);
    if (key === 'latest') cleanQ = cleanQ.not('id', 'like', 'chunk_cad_%').not('id', 'like', 'chunk_lotes_%').not('id', 'like', 'chunk_tc_finished_%').not('id', 'like', 'chunk_tc_adj_%').not('id', 'like', 'chunk_tc_notes_%').not('id', 'like', 'chunk_cycle_%').not('id', 'like', 'chunk_arch_%');
    const { error: cleanErr } = await cleanQ;
    if (cleanErr) console.warn(`Não foi possível limpar versões antigas (${key}) do Farol ATR:`, cleanErr.message);

    return { ok: true };
  } catch (err: any) {
    console.warn(`Falha ao persistir base (${key}) do Farol ATR no Supabase:`, err);
    return { ok: false, error: friendlyError(err) || 'Falha ao salvar no Supabase' };
  }
}

export async function clearFarolAtrBase(key: 'cad_oc' | 'cad_mdfe' | 'tc_finished' | 'tc_adj' | 'tc_notes' | 'cycle' | 'arch_atua' | 'arch_oc' | 'arch_mdfe'): Promise<void> {
  try {
    await supabase.from(TABLE).delete().like('id', `${chunkPrefixFor(key)}%`);
  } catch (err) {
    console.warn(`Falha ao limpar base (${key}) do Farol ATR:`, err);
  }
}
