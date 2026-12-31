import React, { useCallback, useEffect, useRef } from 'react';
import { LogOut } from 'lucide-react';
import { upsertUser } from '../lib/db';
import { supabase } from '../supabase';
import { clearFarolAtrBase, fetchLatestFarolAtrBaseWithStatus, saveLatestFarolAtrBase } from '../services/farolAtrService';
import { UserProfile, type User } from '../types';
import { SYSTEM_RELEASES } from '../utils/systemUpdates';

// Cache-busting: o parâmetro de versão força o navegador/Service Worker a buscar sempre
// o HTML mais recente do Farol ATR (evita versões antigas presas no celular).
const FAROL_IFRAME_SRC = `/farol-atr/index.html?v=${encodeURIComponent(SYSTEM_RELEASES[0]?.version || 'dev')}`;

interface FarolAtrPageProps {
  currentUser?: User | null;
  onLogout?: () => void;
  showLogoutButton?: boolean;
}

const FarolAtrPage: React.FC<FarolAtrPageProps> = ({
  currentUser,
  onLogout,
  showLogoutButton = false,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const pushUserContextToIframe = useCallback(() => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow || !currentUser) return;

    targetWindow.postMessage(
      {
        type: 'FAROL_ATR_USER_CONTEXT',
        payload: {
          id: currentUser.id,
          name: currentUser.name,
          email: currentUser.email,
          profile: currentUser.profile,
          isEmbarcadorOnly: currentUser.profile === UserProfile.FarolAtrEmbarcador,
          canManageUsers: currentUser.profile !== UserProfile.FarolAtrEmbarcador,
        },
      },
      window.location.origin
    );
  }, [currentUser]);

  const pushLatestBaseToIframe = useCallback(async () => {
    pushUserContextToIframe();

    const [{ data: remoteBase, error }, { data: cadOc }, { data: cadMdfe }, { data: lotesBase }, { data: lotesFinished }, { data: tcAdjBase }, { data: tcNotesBase }, { data: cycleBase }] = await Promise.all([
      fetchLatestFarolAtrBaseWithStatus('latest'),
      fetchLatestFarolAtrBaseWithStatus('cad_oc'),
      fetchLatestFarolAtrBaseWithStatus('cad_mdfe'),
      fetchLatestFarolAtrBaseWithStatus('lotes'),
      fetchLatestFarolAtrBaseWithStatus('tc_finished'),
      fetchLatestFarolAtrBaseWithStatus('tc_adj'),
      fetchLatestFarolAtrBaseWithStatus('tc_notes'),
      fetchLatestFarolAtrBaseWithStatus('cycle'),
    ]);
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;

    targetWindow.postMessage(
      { type: 'FAROL_ATR_LOAD_CYCLE', payload: cycleBase?.rows?.[0] || null },
      window.location.origin
    );
    const activeCycle = cycleBase?.rows?.[0];
    if (activeCycle && activeCycle.active && activeCycle.cutoffDay) {
      const [{ data: archAtua }, { data: archOc }, { data: archMdfe }] = await Promise.all([
        fetchLatestFarolAtrBaseWithStatus('arch_atua'),
        fetchLatestFarolAtrBaseWithStatus('arch_oc'),
        fetchLatestFarolAtrBaseWithStatus('arch_mdfe'),
      ]);
      const winAfter = iframeRef.current?.contentWindow;
      if (winAfter) {
        winAfter.postMessage(
          {
            type: 'FAROL_ATR_LOAD_CYCLE_ARCHIVE',
            payload: {
              cutoffDay: activeCycle.cutoffDay,
              atua: archAtua?.rows || null,
              oc: archOc?.rows || null,
              mdfe: archMdfe?.rows || null,
              updatedAt: archAtua?.updatedAt || archOc?.updatedAt || archMdfe?.updatedAt || activeCycle.closedAt || '',
            },
          },
          window.location.origin
        );
      }
    } else {
      // Mesmo com o ciclo reaberto, envia o backup histórico do ATUA apenas como referência somente-leitura
      // para a conciliação de Cadência/Torre identificar CT-es complementares e de subcontratação antigos.
      const { data: archAtua } = await fetchLatestFarolAtrBaseWithStatus('arch_atua');
      const winAfter = iframeRef.current?.contentWindow;
      if (winAfter && archAtua?.rows?.length) {
        winAfter.postMessage(
          { type: 'FAROL_ATR_LOAD_ATUA_REF', payload: { atua: archAtua.rows } },
          window.location.origin
        );
      }
    }
    targetWindow.postMessage(
      { type: 'FAROL_ATR_LOAD_TC_ADJ', payload: tcAdjBase?.rows?.[0] || null },
      window.location.origin
    );
    targetWindow.postMessage(
      { type: 'FAROL_ATR_LOAD_TC_NOTES', payload: tcNotesBase?.rows?.[0] || null },
      window.location.origin
    );
    targetWindow.postMessage(
      { type: 'FAROL_ATR_LOAD_CAD_BASE', payload: { oc: cadOc || null, mdfe: cadMdfe || null } },
      window.location.origin
    );
    targetWindow.postMessage(
      { type: 'FAROL_ATR_LOAD_LOTES_FINISHED', payload: lotesFinished || null },
      window.location.origin
    );
    targetWindow.postMessage(
      { type: 'FAROL_ATR_LOAD_LOTES_BASE', payload: lotesBase || null },
      window.location.origin
    );

    if (remoteBase) {
      targetWindow.postMessage(
        { type: 'FAROL_ATR_LOAD_REMOTE_BASE', payload: remoteBase },
        window.location.origin
      );
    } else {
      targetWindow.postMessage(
        {
          type: 'FAROL_ATR_SYNC_STATUS',
          phase: 'load',
          ok: !error,
          empty: !error,
          error,
        },
        window.location.origin
      );
    }
  }, [pushUserContextToIframe]);

  useEffect(() => {
    pushUserContextToIframe();
  }, [pushUserContextToIframe]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin || !event.data) return;

      if (event.data.type === 'FAROL_ATR_REQUEST_REMOTE_BASE') {
        await pushLatestBaseToIframe();
      } else if (event.data.type === 'FAROL_ATR_BASE_UPLOADED' && event.data.payload?.rows?.length) {
        if (currentUser?.profile === UserProfile.FarolAtrEmbarcador) return;
        const res = await saveLatestFarolAtrBase(event.data.payload, currentUser);
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'FAROL_ATR_SYNC_STATUS',
            phase: 'save',
            ok: res.ok,
            error: res.error,
          },
          window.location.origin
        );
      } else if (event.data.type === 'FAROL_ATR_CAD_UPLOADED' && event.data.payload?.rows?.length) {
        if (currentUser?.profile === UserProfile.FarolAtrEmbarcador) return;
        const p = event.data.payload;
        const key = p.kind === 'MDFE' ? 'cad_mdfe' : 'cad_oc';
        const res = await saveLatestFarolAtrBase(
          { rows: p.rows, stamp: p.stamp || { d: 0, t: 0 }, src: p.name || key.toUpperCase() },
          currentUser,
          key
        );
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'FAROL_ATR_CAD_SYNC_STATUS',
            kind: p.kind,
            ok: res.ok,
            error: res.error,
          },
          window.location.origin
        );
      } else if (event.data.type === 'FAROL_ATR_CAD_CLEARED') {
        if (currentUser?.profile === UserProfile.FarolAtrEmbarcador) return;
        const key = event.data.payload?.kind === 'MDFE' ? 'cad_mdfe' : 'cad_oc';
        await clearFarolAtrBase(key);
      } else if (event.data.type === 'FAROL_ATR_LOTES_UPLOADED' && event.data.payload?.rows?.length) {
        if (currentUser?.profile === UserProfile.FarolAtrEmbarcador) return;
        const p = event.data.payload;
        const res = await saveLatestFarolAtrBase(
          { rows: p.rows, stamp: p.stamp || { d: 0, t: 0 }, src: p.src || 'LOTES.XLSX' },
          currentUser,
          'lotes'
        );
        if (Array.isArray(p.finished)) {
          if (p.finished.length > 0) {
            await saveLatestFarolAtrBase(
              { rows: p.finished, stamp: p.stamp || { d: 0, t: 0 }, src: p.src || 'FINALIZADAS' },
              currentUser,
              'tc_finished'
            );
          } else if (p.syncFinished) {
            await clearFarolAtrBase('tc_finished');
          }
        }
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'FAROL_ATR_LOTES_SYNC_STATUS',
            ok: res.ok,
            error: res.error,
          },
          window.location.origin
        );
      } else if (event.data.type === 'FAROL_ATR_LOTES_FINISHED_UPLOADED' && Array.isArray(event.data.payload?.rows)) {
        if (currentUser?.profile === UserProfile.FarolAtrEmbarcador) return;
        const p = event.data.payload;
        if (p.rows.length > 0) {
          await saveLatestFarolAtrBase(
            { rows: p.rows, stamp: p.stamp || { d: 0, t: 0 }, src: p.src || 'FINALIZADAS' },
            currentUser,
            'tc_finished'
          );
        } else {
          await clearFarolAtrBase('tc_finished');
        }
      } else if (event.data.type === 'FAROL_ATR_TC_ADJ_SAVED' && event.data.payload && typeof event.data.payload === 'object') {
        const p = event.data.payload;
        const map = p.map && typeof p.map === 'object' ? p.map : {};
        const res = await saveLatestFarolAtrBase(
          { rows: [map], stamp: p.stamp || { d: 0, t: 0 }, src: 'TC_ADJ' },
          currentUser,
          'tc_adj'
        );
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'FAROL_ATR_TC_ADJ_SYNC_STATUS',
            ok: res.ok,
            error: res.error,
          },
          window.location.origin
        );
      } else if (event.data.type === 'FAROL_ATR_TC_NOTES_SAVED' && event.data.payload && typeof event.data.payload === 'object') {
        const p = event.data.payload;
        const map = p.map && typeof p.map === 'object' ? p.map : {};
        await saveLatestFarolAtrBase(
          { rows: [map], stamp: p.stamp || { d: 0, t: 0 }, src: 'TC_NOTES' },
          currentUser,
          'tc_notes'
        );
      } else if (event.data.type === 'FAROL_ATR_CYCLE_SAVED' && event.data.payload) {
        if (currentUser?.profile === UserProfile.FarolAtrEmbarcador) return;
        const p = event.data.payload;
        const res = await saveLatestFarolAtrBase(
          { rows: [p], stamp: p.stamp || { d: 0, t: 0 }, src: 'CYCLE_CONFIG' },
          currentUser,
          'cycle'
        );
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'FAROL_ATR_CYCLE_SYNC_STATUS',
            ok: res.ok,
            active: Boolean(p.active),
            error: res.error,
          },
          window.location.origin
        );
      } else if (event.data.type === 'FAROL_ATR_CYCLE_ARCHIVE_SAVED' && event.data.payload) {
        if (currentUser?.profile === UserProfile.FarolAtrEmbarcador) return;
        const p = event.data.payload;
        const st = p.stamp || { d: 0, t: 0 };
        const tasks: Promise<any>[] = [];
        if (Array.isArray(p.atua) && p.atua.length > 0) {
          tasks.push(saveLatestFarolAtrBase({ rows: p.atua, stamp: st, src: `CYCLE_ARCH_ATUA_${p.cutoffDay || ''}` }, currentUser, 'arch_atua'));
        }
        if (Array.isArray(p.oc) && p.oc.length > 0) {
          tasks.push(saveLatestFarolAtrBase({ rows: p.oc, stamp: st, src: `CYCLE_ARCH_OC_${p.cutoffDay || ''}` }, currentUser, 'arch_oc'));
        }
        if (Array.isArray(p.mdfe) && p.mdfe.length > 0) {
          tasks.push(saveLatestFarolAtrBase({ rows: p.mdfe, stamp: st, src: `CYCLE_ARCH_MDFE_${p.cutoffDay || ''}` }, currentUser, 'arch_mdfe'));
        }
        if (tasks.length) {
          const results = await Promise.all(tasks);
          const failed = results.find((r) => !r.ok);
          if (failed) {
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'FAROL_ATR_CYCLE_SYNC_STATUS', ok: false, active: true, error: failed.error },
              window.location.origin
            );
          }
        }
      } else if (event.data.type === 'FAROL_ATR_LIST_USERS') {
        if (!currentUser || currentUser.profile === UserProfile.FarolAtrEmbarcador) return;
        const { data } = await supabase
          .from('app_users')
          .select('id, name, email, profile, active')
          .in('profile', [UserProfile.FarolAtr, UserProfile.FarolAtrEmbarcador])
          .order('name', { ascending: true });
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'FAROL_ATR_USERS_LIST', payload: data || [] },
          window.location.origin
        );
      } else if (event.data.type === 'FAROL_ATR_CREATE_USER') {
        const targetWindow = iframeRef.current?.contentWindow;
        if (!currentUser || currentUser.profile === UserProfile.FarolAtrEmbarcador) {
          targetWindow?.postMessage(
            { type: 'FAROL_ATR_USER_CREATED', ok: false, error: 'Sem permissão para cadastrar usuários.' },
            window.location.origin
          );
          return;
        }

        const raw = event.data.payload || {};
        const cleanName = String(raw.name || '').trim();
        const cleanLogin = String(raw.email || '').trim().replace(/\s+/g, '');
        const cleanPassword = String(raw.password || '').trim();
        const targetProfile =
          raw.profile === UserProfile.FarolAtrEmbarcador
            ? UserProfile.FarolAtrEmbarcador
            : UserProfile.FarolAtr;

        if (!cleanName || !cleanLogin || !cleanPassword) {
          targetWindow?.postMessage(
            { type: 'FAROL_ATR_USER_CREATED', ok: false, error: 'Preencha nome, login e senha.' },
            window.location.origin
          );
          return;
        }

        try {
          const { data: existing } = await supabase
            .from('app_users')
            .select('id')
            .ilike('email', cleanLogin)
            .maybeSingle();

          if (existing?.id) {
            targetWindow?.postMessage(
              { type: 'FAROL_ATR_USER_CREATED', ok: false, error: `Já existe um usuário com o login "${cleanLogin}".` },
              window.location.origin
            );
            return;
          }

          const newUser: User = {
            id: `USR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: cleanName,
            email: cleanLogin,
            password: cleanPassword,
            profile: targetProfile,
            active: true,
          };

          await upsertUser(newUser);

          targetWindow?.postMessage(
            {
              type: 'FAROL_ATR_USER_CREATED',
              ok: true,
              user: { name: cleanName, email: cleanLogin, password: cleanPassword, profile: targetProfile },
            },
            window.location.origin
          );
        } catch (err: any) {
          targetWindow?.postMessage(
            {
              type: 'FAROL_ATR_USER_CREATED',
              ok: false,
              error: err?.message || 'Não foi possível salvar o usuário.',
            },
            window.location.origin
          );
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [currentUser, pushLatestBaseToIframe]);

  return (
    <div className="relative flex flex-col flex-1 w-full h-full bg-[#0c120f]">
      <iframe
        ref={iframeRef}
        src={FAROL_IFRAME_SRC}
        title="Farol ATR"
        onLoad={pushLatestBaseToIframe}
        className="w-full h-full flex-1 border-0 bg-[#0c120f]"
        allow="fullscreen; clipboard-read; clipboard-write"
      />
      {showLogoutButton && onLogout && (
        <button
          type="button"
          onClick={onLogout}
          title="Sair do Farol ATR"
          className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-50 inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-bold bg-[#163f18]/90 hover:bg-[#163f18] text-white border border-[#f7941d]/60 shadow-lg opacity-80 hover:opacity-100 transition-all cursor-pointer backdrop-blur-sm"
        >
          <LogOut className="w-3.5 h-3.5 text-[#f7941d]" />
          <span>Sair</span>
        </button>
      )}
    </div>
  );
};

export default FarolAtrPage;
