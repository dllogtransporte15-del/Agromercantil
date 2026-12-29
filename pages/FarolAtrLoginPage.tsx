import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  User as UserIcon,
  ArrowRight,
  AlertCircle,
  ChevronRight,
  ShieldCheck,
  Radio,
  BarChart3,
  Truck,
  X,
  Loader2,
} from 'lucide-react';
import { can } from '../auth';
import { signInWithSupabaseHybrid, signOutSupabase } from '../services/supabaseAuthService';
import { formatCPF } from '../utils/formatters';
import type { ProfilePermissions, User } from '../types';

interface FarolAtrLoginPageProps {
  onLogin: (user: User) => void;
  users: User[];
  profilePermissions: ProfilePermissions;
}

const PLATFORM_PILLARS = [
  {
    icon: Radio,
    title: 'Torre de Controle & Saldos',
    description:
      'Acompanhamento em tempo real das cargas ativas, saldo total da Planilha Embarque e Controle de Embarque sincronizado.',
  },
  {
    icon: Truck,
    title: 'Cadência OC & MDF-e',
    description:
      'Conciliação automática entre Ordens de Carregamento e manifestos com monitoramento de previsão de descarga e entregas.',
  },
  {
    icon: BarChart3,
    title: 'Indicadores & Margem % MCF',
    description:
      'Visão executiva de performance por embarcador, cliente tomador, placas, metas, DRE e fechamento de ciclo protegido.',
  },
];

const FarolAtrLoginPage: React.FC<FarolAtrLoginPageProps> = ({
  onLogin,
  users,
  profilePermissions,
}) => {
  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmedLogin = loginInput.trim();
    const cleanPassword = password.trim();
    if (!trimmedLogin || !cleanPassword) {
      setError('Informe seu usuário e senha para acessar o Farol ATR.');
      return;
    }

    setError('');
    setIsLoading(true);

    try {
      const hybridResult = await signInWithSupabaseHybrid(trimmedLogin, cleanPassword);
      let loggedUser: User | null = hybridResult.user;

      if (!loggedUser && hybridResult.error && hybridResult.error.toLowerCase().includes('inativo')) {
        setError(hybridResult.error);
        setIsLoading(false);
        return;
      }

      // Fallback para lista em memória caso necessário
      if (!loggedUser) {
        const cleanDigits = trimmedLogin.replace(/\D/g, '');
        const formattedCpf = cleanDigits.length === 11 ? formatCPF(cleanDigits) : '';
        const localMatch = users.find((u) => {
          const uEmail = (u.email || '').trim().toLowerCase();
          const matchesLogin =
            uEmail === trimmedLogin.toLowerCase() ||
            (formattedCpf && (u.email === formattedCpf || u.email === cleanDigits));
          return matchesLogin && u.password === cleanPassword;
        });
        if (localMatch) {
          if (!localMatch.active) {
            setError('Este usuário está inativo.');
            setIsLoading(false);
            return;
          }
          loggedUser = localMatch;
        }
      }

      if (!loggedUser) {
        setError(hybridResult.error || 'Usuário ou senha inválidos.');
        setIsLoading(false);
        return;
      }

      if (!can('read', loggedUser, 'farol-atr', profilePermissions)) {
        await signOutSupabase();
        setError('Este usuário não possui permissão para acessar o Farol ATR.');
        setIsLoading(false);
        return;
      }

      onLogin(loggedUser);
    } catch (err) {
      console.error('Erro no login do Farol ATR:', err);
      setError('Não foi possível autenticar. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen flex flex-col lg:flex-row bg-[#060f09] text-white relative overflow-x-hidden selection:bg-[#93a638]/40 selection:text-white">
      <style>{`
        @keyframes agroLoginLogoFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        @keyframes agroHeroDrift {
          0% { transform: scale(1.03); }
          100% { transform: scale(1.0); }
        }
        @keyframes agroFadeUp {
          0% { opacity: 0; transform: translateY(14px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .agro-login-logo {
          background: transparent !important;
          filter: drop-shadow(0 12px 24px rgba(0, 0, 0, 0.62)) drop-shadow(0 0 20px rgba(180, 224, 88, 0.14));
          animation: agroLoginLogoFloat 5s ease-in-out infinite;
          transition: filter 0.25s ease;
        }
        .agro-login-logo:hover {
          filter: drop-shadow(0 15px 28px rgba(0, 0, 0, 0.68)) drop-shadow(0 0 26px rgba(247, 148, 29, 0.28));
        }
        .agro-hero-img {
          animation: agroHeroDrift 1.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .agro-fade-up {
          animation: agroFadeUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .agro-vertical-label {
          writing-mode: vertical-rl;
          transform: rotate(180deg);
        }
        .agro-login-input:-webkit-autofill,
        .agro-login-input:-webkit-autofill:hover,
        .agro-login-input:-webkit-autofill:focus,
        .agro-login-input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 1000px #0d1a11 inset !important;
          -webkit-text-fill-color: #f4f8f4 !important;
          caret-color: #f4f8f4 !important;
          border-color: #2c4a34 !important;
          transition: background-color 5000s ease-in-out 0s;
        }
        @media (prefers-reduced-motion: reduce) {
          .agro-login-logo,
          .agro-hero-img,
          .agro-fade-up {
            animation: none !important;
          }
        }
      `}</style>

      {/* Faixa vertical editorial à esquerda (assinatura visual do modelo de referência) */}
      <aside
        aria-label="Identificação Agromercantil Farol ATR"
        className="hidden lg:flex w-[56px] xl:w-[62px] shrink-0 flex-col items-center justify-between py-7 bg-[#07110a] border-r border-white/[0.08] relative z-20 select-none"
      >
        <div className="flex flex-col items-center gap-2.5" title="Farol ATR · Operação Online">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#9bb03b] opacity-65" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#9bb03b]" />
          </span>
          <span className="w-[1px] h-8 bg-gradient-to-b from-[#9bb03b]/60 to-transparent" />
        </div>

        <button
          type="button"
          onClick={() => setShowAbout((prev) => !prev)}
          title="Ver detalhes da plataforma Farol ATR"
          className="group flex flex-col items-center gap-4 text-white/85 hover:text-white transition-colors cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="w-0 h-0 border-y-[5px] border-y-transparent border-r-[7px] border-r-white/90 group-hover:border-r-[#b4cc4c] transition-colors"
          />
          <span className="agro-vertical-label text-[11px] font-extrabold tracking-[0.3em] uppercase text-white/90 group-hover:text-white">
            Agromercantil · Farol ATR
          </span>
        </button>

        <div className="flex flex-col items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#b4e058]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#ffd618]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#fa9e24]" />
        </div>
      </aside>

      {/* Palco fotográfico principal (Hero inspirado diretamente na imagem modelo) */}
      <section className="relative flex-1 min-h-[340px] sm:min-h-[400px] lg:min-h-screen flex flex-col justify-between overflow-hidden">
        {/* Foto hero do rodotrem Volvo FH 540 dourado em rodovia agrícola */}
        <img
          src="/farol-atr/fotos/login-hero.jpg"
          alt="Caminhão rodotrem da Agromercantil Transportes em rodovia agrícola"
          className="agro-hero-img absolute inset-0 w-full h-full object-cover object-[64%_center] lg:object-[62%_center] select-none pointer-events-none"
        />

        {/* Camadas de contraste editorial escuro-oliva/floresta preservando o brilho do caminhão */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(0deg, rgba(7, 17, 10, 0.94) 0%, rgba(10, 23, 13, 0.72) 34%, rgba(11, 24, 14, 0.16) 66%, rgba(6, 15, 9, 0.42) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(6, 16, 9, 0.68) 0%, rgba(6, 16, 9, 0.24) 44%, rgba(6, 16, 9, 0.0) 74%, rgba(6, 15, 9, 0.62) 100%)',
          }}
        />

        {/* Topo do Hero: indicador discreto de operação */}
        <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 xl:px-14 pt-6 sm:pt-8">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#07140b]/70 border border-white/15 backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-[#9bb03b]" />
            <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#e6f0e6]">
              Farol ATR · Torre de Controle
            </span>
          </div>

          <div className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#07140b]/60 border border-white/10 backdrop-blur-md text-[11px] font-semibold tracking-wider text-white/80">
            <ShieldCheck className="w-3.5 h-3.5 text-[#a4ba42]" />
            <span>Gestão Logística em Tempo Real</span>
          </div>
        </div>

        {/* Bloco editorial inferior esquerdo (tipografia, texto e botão oliva fiéis à imagem 1) */}
        <div className="relative z-10 px-6 sm:px-10 xl:px-14 pb-8 sm:pb-12 xl:pb-14 pt-16 sm:pt-24 max-w-[680px] agro-fade-up">
          <div className="inline-flex items-center gap-2.5 mb-3">
            <span className="h-[2px] w-7 bg-[#9bb03b]" />
            <span className="text-[11px] font-extrabold tracking-[0.24em] uppercase text-[#c7d96c]">
              Logística Inteligente para o Agro
            </span>
          </div>

          <h1 className="text-[28px] sm:text-4xl xl:text-[44px] font-black tracking-[-0.015em] leading-[1.06] text-white uppercase drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]">
            Agromercantil Transportes
          </h1>

          <p className="mt-3.5 text-[13.5px] sm:text-[15.5px] xl:text-[16px] leading-[1.62] text-[#edf3ee]/92 font-normal max-w-[575px] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
            A Agromercantil Transportes oferece soluções para o transporte de produtos agrícolas,
            grãos e outras cargas. Unimos gestão logística, tecnologia e acompanhamento operacional
            para aumentar a eficiência, a segurança e a previsibilidade das operações.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setShowAbout((prev) => !prev)}
              className="group inline-flex items-center gap-2.5 px-6 py-3 rounded-[6px] bg-[#8e9f37] hover:bg-[#9db03f] active:scale-[0.99] text-white text-xs sm:text-[13px] font-extrabold tracking-[0.12em] uppercase shadow-[0_12px_28px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
            >
              <span>{showAbout ? 'Fechar Detalhes' : 'Saiba Mais'}</span>
              <ChevronRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            <div className="hidden sm:flex items-center gap-3 text-[11.5px] font-semibold text-white/75">
              <span>• Torre de Controle</span>
              <span>• Cadência OC/MDF-e</span>
              <span>• Indicadores ATR</span>
            </div>
          </div>
        </div>

        {/* Painel informativo interativo aberto pelo botão "SAIBA MAIS >" */}
        {showAbout && (
          <div className="absolute inset-0 z-30 bg-[#061109]/88 backdrop-blur-md flex items-center justify-center p-6 sm:p-10">
            <div className="w-full max-w-xl rounded-2xl bg-[#0b1910]/95 border border-[#8e9f37]/35 shadow-2xl p-6 sm:p-8 agro-fade-up">
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <span className="text-[10.5px] font-extrabold tracking-[0.22em] uppercase text-[#b9cc56]">
                    Plataforma Integrada
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white mt-1">
                    Farol ATR · Agromercantil
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAbout(false)}
                  aria-label="Fechar informações"
                  className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-5 space-y-3.5">
                {PLATFORM_PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3.5 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#8e9f37]/20 border border-[#8e9f37]/35 flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4 text-[#c2d45e]" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">{item.title}</h3>
                        <p className="text-xs leading-relaxed text-[#b9cabd] mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAbout(false)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-[#8e9f37] hover:bg-[#9db03f] text-white text-xs font-extrabold tracking-[0.12em] uppercase transition-colors cursor-pointer"
                >
                  <span>Voltar ao Acesso</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Painel lateral direito de autenticação corporativa */}
      <main className="relative w-full lg:w-[430px] xl:w-[468px] shrink-0 bg-[#08130c] lg:border-l lg:border-white/[0.09] flex flex-col justify-between overflow-hidden">
        {/* Linha de destaque superior alinhada à paleta oliva + âmbar da frota */}
        <div
          aria-hidden="true"
          className="h-[3px] w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #8e9f37 0%, #f59e0b 52%, #8e9f37 100%)',
          }}
        />

        {/* Iluminação ambiente sutil de alto contraste (não ofusca a logo transparente) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(420px 260px at 50% 8%, rgba(30, 74, 41, 0.28), transparent 70%), radial-gradient(360px 260px at 100% 100%, rgba(245, 158, 11, 0.08), transparent 68%)',
          }}
        />

        <div className="relative z-10 flex-1 flex flex-col justify-center px-6 sm:px-10 xl:px-11 py-9 sm:py-12">
          {/* Logo oficial Agromercantil transparente e flutuante */}
          <div className="flex flex-col items-center text-center mb-8">
            <img
              src="/farol-atr/fotos/logo.png?v=2"
              alt="Agromercantil - Soluções Inteligentes para o Agro"
              className="agro-login-logo h-14 sm:h-[64px] w-auto object-contain select-none"
            />
            <div className="mt-4 inline-flex items-center gap-2">
              <span className="inline-flex gap-1">
                <i className="w-1.5 h-1.5 rounded-full bg-[#b4e058] block" />
                <i className="w-1.5 h-1.5 rounded-full bg-[#ffd618] block" />
                <i className="w-1.5 h-1.5 rounded-full bg-[#fa9e24] block" />
              </span>
              <span className="text-[11px] font-extrabold tracking-[0.24em] text-[#ddeae0] uppercase">
                Farol ATR · Torre de Controle
              </span>
            </div>
          </div>

          <div className="border-t border-white/[0.08] pt-7">
            <div className="mb-6">
              <h2 className="text-xl font-extrabold tracking-tight text-white">
                Acesso Restrito
              </h2>
              <p className="text-xs sm:text-[13px] text-[#9ab09f] mt-1">
                Entre com seu usuário e senha para acessar o painel Farol ATR.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-950/65 border border-red-500/35 text-red-200 text-xs font-medium"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="farol-login-user"
                  className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#c7dac9] mb-2"
                >
                  Usuário / Login
                </label>
                <div className="relative group">
                  <UserIcon className="w-4 h-4 text-[#8ea038] group-focus-within:text-[#c7dc5a] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors" />
                  <input
                    id="farol-login-user"
                    type="text"
                    value={loginInput}
                    onChange={(e) => setLoginInput(e.target.value)}
                    placeholder="nome.sobrenome, CPF ou e-mail"
                    autoComplete="username"
                    autoFocus
                    className="agro-login-input w-full pl-10 pr-4 py-3 rounded-lg bg-[#0d1a11] border border-[#223929] hover:border-[#305039] focus:border-[#95a83b] focus:ring-2 focus:ring-[#95a83b]/25 text-sm text-[#f4f8f4] placeholder-[#5e7764] outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="farol-login-pass"
                  className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#c7dac9] mb-2"
                >
                  Senha
                </label>
                <div className="relative group">
                  <Lock className="w-4 h-4 text-[#8ea038] group-focus-within:text-[#c7dc5a] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors" />
                  <input
                    id="farol-login-pass"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    autoComplete="current-password"
                    className="agro-login-input w-full pl-10 pr-11 py-3 rounded-lg bg-[#0d1a11] border border-[#223929] hover:border-[#305039] focus:border-[#95a83b] focus:ring-2 focus:ring-[#95a83b]/25 text-sm text-[#f4f8f4] placeholder-[#5e7764] outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#8da592] hover:text-white transition-colors cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="group mt-2 w-full py-3.5 px-5 rounded-lg font-extrabold text-xs sm:text-[13px] tracking-[0.12em] uppercase text-white bg-gradient-to-r from-[#76882b] via-[#8e9f37] to-[#687e24] hover:from-[#849831] hover:via-[#9eb23f] hover:to-[#768f2a] border-b-2 border-[#f59e0b]/90 shadow-[0_12px_26px_rgba(12,30,15,0.65)] flex items-center justify-center gap-2.5 transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Autenticando...</span>
                  </>
                ) : (
                  <>
                    <span>Entrar no Farol ATR</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Rodapé institucional do painel de acesso */}
        <footer className="relative z-10 px-6 sm:px-10 xl:px-11 py-5 border-t border-white/[0.07] bg-[#060e08]/75 flex items-center justify-between gap-3 text-[11px] text-[#7c9482]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8e9f37]" />
            <span>Ambiente Seguro</span>
          </span>
          <span className="truncate font-semibold tracking-wide text-[#95ac9a]">
            Agromercantil Transportes
          </span>
        </footer>
      </main>
    </div>
  );
};

export default FarolAtrLoginPage;
