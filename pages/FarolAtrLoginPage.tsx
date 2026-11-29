import React, { useState } from 'react';
import { Eye, EyeOff, Lock, User as UserIcon, ArrowRight, AlertCircle } from 'lucide-react';
import { can } from '../auth';
import { signInWithSupabaseHybrid, signOutSupabase } from '../services/supabaseAuthService';
import { formatCPF } from '../utils/formatters';
import type { ProfilePermissions, User } from '../types';

interface FarolAtrLoginPageProps {
  onLogin: (user: User) => void;
  users: User[];
  profilePermissions: ProfilePermissions;
}

const FarolAtrLoginPage: React.FC<FarolAtrLoginPageProps> = ({
  onLogin,
  users,
  profilePermissions,
}) => {
  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="min-h-screen w-screen flex items-center justify-center p-4 bg-[#0c1710] relative overflow-hidden">
      {/* Fundo decorativo na paleta Agromercantil */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(900px 500px at 15% 15%, rgba(104, 159, 56, 0.22), transparent 60%), radial-gradient(700px 420px at 85% 85%, rgba(247, 148, 29, 0.14), transparent 60%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-[#132217]/95 border border-[#27422d] shadow-2xl overflow-hidden backdrop-blur-md">
        {/* Topo com a logo oficial Agromercantil */}
        <div
          className="px-6 py-6 flex flex-col items-center justify-center border-b-2 border-[#f7941d]"
          style={{
            background: 'linear-gradient(180deg, #163f18 0%, #245721 100%)',
          }}
        >
          <img
            src="/farol-atr/fotos/logo.png"
            alt="Agromercantil - Soluções Inteligentes para o Agro"
            className="h-20 w-auto object-contain rounded-xl shadow-lg"
          />
          <div className="mt-3 flex items-center gap-2">
            <span className="inline-flex gap-1">
              <i className="w-2 h-2 rounded-full bg-[#8bc34a] block" />
              <i className="w-2 h-2 rounded-full bg-[#fbc02d] block" />
              <i className="w-2 h-2 rounded-full bg-[#f7941d] block" />
            </span>
            <span className="text-xs font-extrabold tracking-[0.22em] text-white uppercase">
              Farol ATR · Torre de Controle
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-5">
          <div className="text-center">
            <h1 className="text-lg font-bold text-[#edf4ee]">Acesso Restrito</h1>
            <p className="text-xs text-[#9cb3a0] mt-1">
              Entre com seu usuário e senha para acessar o painel Farol ATR
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-xs font-medium">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#c5dec2] mb-1.5">
                Usuário / Login
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#8bc34a] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  placeholder="nome.sobrenome, CPF ou e-mail"
                  autoComplete="username"
                  autoFocus
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0c1710] border border-[#27422d] focus:border-[#f7941d] focus:ring-2 focus:ring-[#f7941d]/25 text-sm text-white placeholder-[#6b8570] outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#c5dec2] mb-1.5">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8bc34a] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#0c1710] border border-[#27422d] focus:border-[#f7941d] focus:ring-2 focus:ring-[#f7941d]/25 text-sm text-white placeholder-[#6b8570] outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9cb3a0] hover:text-white transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-[#2e6b27] to-[#689f38] hover:from-[#387d2f] hover:to-[#7cb342] border-b-2 border-[#f7941d] shadow-lg shadow-[#163f18]/50 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? (
              <span>Autenticando...</span>
            ) : (
              <>
                <span>Entrar no Farol ATR</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default FarolAtrLoginPage;
