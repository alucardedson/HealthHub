import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { signInWithPassword } from '../../../services/authService';
import { Mail, Lock, LogIn, AlertTriangle, Loader2, Sun, Moon } from 'lucide-react';

const loginSchema = z.object({
  email: z.string().min(1, 'E-mail é obrigatório').email('Formato de e-mail inválido'),
  password: z.string().min(1, 'Senha é obrigatória'),
});

type LoginFormData = z.infer<typeof loginSchema>;

interface LoginFormProps {
  isDark?: boolean;
  onToggleTheme?: () => void;
}

export const LoginForm = ({ isDark = true, onToggleTheme }: LoginFormProps) => {
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    mode: 'onChange',
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginFormData) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setAuthError(null);
    try {
      // Só dispara o login; quem atualiza a tela é o listener
      // onAuthStateChange lá no App.tsx, assim que a sessão chegar.
      await signInWithPassword(data.email, data.password);
    } catch {
      setAuthError('E-mail ou senha inválidos.');
      setIsSubmitting(false);
    }
  };

  const bgCard = isDark ? 'bg-ink-900 border-ink-800/80 shadow-xl' : 'bg-white border-paper-200 shadow-sm';
  const bgInput = isDark
    ? 'bg-ink-950 border-ink-800 text-paper-100 placeholder:text-paper-500'
    : 'bg-paper-50 border-paper-200 text-ink-800 placeholder:text-slate-400';
  const textTitle = isDark ? 'text-white' : 'text-ink-900';
  const textSub = isDark ? 'text-slate-400' : 'text-paper-500';

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-300 relative ${isDark ? 'bg-ink-950' : 'bg-paper-50'}`}>
      {onToggleTheme && (
        <button
          onClick={onToggleTheme}
          title={isDark ? 'Modo Claro' : 'Modo Escuro'}
          aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
          className={`absolute top-4 right-4 p-2.5 rounded-2xl border transition-all ${
            isDark
              ? 'bg-ink-900 border-ink-800 text-gold-400 hover:bg-ink-800'
              : 'bg-white border-paper-200 text-slate-700 hover:bg-paper-100 shadow-sm'
          }`}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      )}

      <div className={`w-full max-w-sm border rounded-2xl p-6 sm:p-8 transition-colors duration-300 ${bgCard}`}>
        <div className="flex flex-col items-center text-center mb-6">
          <div className="bg-gradient-to-tr from-teal-700 to-teal-500 w-12 h-10 rounded-lg flex items-center justify-center text-white font-mono font-bold text-sm shadow-md shadow-teal-600/20 mb-3">
            HH
          </div>
          <h1 className={`font-display text-xl font-extrabold tracking-tight ${textTitle}`}>HealthHub</h1>
          <p className={`text-xs font-medium ${textSub}`}>Acesso restrito à equipe da clínica</p>
        </div>

        {authError && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-500">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            {authError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className={`block text-xs font-medium mb-1 ${textSub}`}>E-mail</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input
                type="email"
                autoComplete="email"
                placeholder="seu@email.com"
                {...register('email')}
                className={`w-full rounded-xl pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
              />
            </div>
            {errors.email && <p className="text-xs text-rose-500 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className={`block text-xs font-medium mb-1 ${textSub}`}>Senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('password')}
                className={`w-full rounded-xl pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
              />
            </div>
            {errors.password && <p className="text-xs text-rose-500 mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-teal-600 hover:bg-teal-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl transition-all shadow-md shadow-teal-600/20 active:scale-[0.99] flex items-center justify-center gap-2"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            {isSubmitting ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <p className={`text-[11px] text-center mt-5 ${textSub}`}>
          Não tem uma conta? Peça ao administrador do sistema para cadastrar seu e-mail no Supabase.
        </p>
      </div>
    </div>
  );
};
