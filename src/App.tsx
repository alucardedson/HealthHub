import { useState, useEffect } from 'react';
import { Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { BookingForm } from './features/booking/components/BookingForm';
import { DoctorDashboard } from './features/dashboard/components/DoctorDashboard';
import { QueueDisplay } from './features/queue/components/QueueDisplay';
import { LoginForm } from './features/auth/components/LoginForm';
import { fetchAppointments, insertAppointment, subscribeToAppointments } from './services/appointmentsService';
import { fetchDoctors } from './services/doctorsService';
import { getSession, onAuthStateChange, signOut } from './services/authService';
import type { Appointment, Doctor } from './@types/health';
import { Calendar, Stethoscope, Tv, Sun, Moon, AlertTriangle, LogOut, Loader2 } from 'lucide-react';

export const App = () => {
  const location = useLocation();

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const savedTheme = localStorage.getItem('@health-hub:theme');
    return (savedTheme as 'dark' | 'light') || 'dark';
  });

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  const loadAppointments = async () => {
    try {
      const data = await fetchAppointments();
      setAppointments(data);
      setLoadError(null);
    } catch {
      setLoadError('Não foi possível conectar ao banco de dados. Confira as chaves do Supabase no arquivo .env.');
    }
  };

  const loadDoctors = async () => {
    try {
      const data = await fetchDoctors();
      setDoctors(data);
    } catch {
      setLoadError('Não foi possível carregar a lista de médicos. Confira as chaves do Supabase no arquivo .env.');
    }
  };

  // Verifica se já existe uma sessão válida (ex: usuário recarregou a
  // página) e passa a escutar login/logout/renovação de token.
  useEffect(() => {
    const checkSession = async () => {
      const currentSession = await getSession();
      setSession(currentSession);
      setIsCheckingSession(false);
    };
    checkSession();

    const unsubscribe = onAuthStateChange(setSession);
    return unsubscribe;
  }, []);

  // Só busca médicos/agendamentos depois que o usuário está autenticado —
  // as políticas de RLS do banco exigem um usuário logado.
  useEffect(() => {
    if (!session) return;
    loadDoctors();
    loadAppointments();
    const unsubscribe = subscribeToAppointments(loadAppointments);
    return unsubscribe;
  }, [session]);

  useEffect(() => {
    localStorage.setItem('@health-hub:theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleAddAppointment = async (newAppointment: Appointment) => {
    // Atualização otimista: mostra na hora, e o realtime confirma/sincroniza logo em seguida.
    setAppointments((prev) => [...prev, newAppointment]);
    try {
      await insertAppointment(newAppointment);
    } catch {
      setLoadError('Não foi possível salvar o agendamento no banco de dados. Tente novamente.');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
    } catch {
      setLoadError('Não foi possível sair. Tente novamente.');
    }
  };

  const isDark = theme === 'dark';

  // Enquanto verifica se já existe uma sessão salva (ex: usuário recarregou
  // a página), evita piscar a tela de login antes da hora.
  if (isCheckingSession) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-ink-950' : 'bg-paper-50'}`}>
        <Loader2 className={`w-6 h-6 animate-spin ${isDark ? 'text-teal-400' : 'text-teal-600'}`} />
      </div>
    );
  }

  // Sem sessão válida, todo o sistema (agendamento, painel médico e painel
  // de TV) fica bloqueado atrás da tela de login.
  if (!session) {
    return <LoginForm isDark={isDark} onToggleTheme={toggleTheme} />;
  }

  return (
    <div className={`min-h-screen transition-colors duration-300 flex flex-col font-sans ${isDark ? 'bg-ink-950 text-slate-100' : 'bg-paper-50 text-slate-800'}`}>
      {/* HEADER DE NAVEGAÇÃO */}
      <header className={`border-b sticky top-0 z-50 backdrop-blur-xl transition-colors duration-300 ${isDark ? 'border-ink-800/80 bg-ink-900/80' : 'border-paper-200/80 bg-white/80 shadow-sm'}`}>
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-teal-700 to-teal-500 w-11 h-9 rounded-lg flex items-center justify-center text-white font-mono font-bold text-sm shadow-md shadow-teal-600/20">
              HH
            </div>
            <div>
              <h1 className={`font-display text-lg font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>HealthHub</h1>
              <p className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Gestão Integrada de Consultas</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <nav className={`flex items-center gap-1 p-1.5 rounded-2xl border transition-colors ${isDark ? 'bg-ink-900/90 border-ink-800' : 'bg-paper-100 border-paper-200'}`}>
              <NavLink
                to="/agendamento"
                className={({ isActive }) => `flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                    : isDark
                    ? 'text-slate-400 hover:text-slate-200 hover:bg-ink-800/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-paper-200/70'
                }`}
              >
                <Calendar className="w-4 h-4" /> Agendamento
              </NavLink>

              <NavLink
                to="/painel"
                className={({ isActive }) => `flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                    : isDark
                    ? 'text-slate-400 hover:text-slate-200 hover:bg-ink-800/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-paper-200/70'
                }`}
              >
                <Stethoscope className="w-4 h-4" /> Painel Médico
              </NavLink>

              <NavLink
                to="/fila"
                className={({ isActive }) => `flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                    : isDark
                    ? 'text-slate-400 hover:text-slate-200 hover:bg-ink-800/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-paper-200/70'
                }`}
              >
                <Tv className="w-4 h-4" /> Painel TV (Fila)
              </NavLink>
            </nav>

            <button
              onClick={toggleTheme}
              title={isDark ? 'Modo Claro' : 'Modo Escuro'}
              aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className={`p-2.5 rounded-2xl border transition-all ${
                isDark
                  ? 'bg-ink-900 border-ink-800 text-gold-400 hover:bg-ink-800'
                  : 'bg-white border-paper-200 text-slate-700 hover:bg-paper-100 shadow-sm'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className={`hidden md:flex items-center gap-2 pl-3 border-l ${isDark ? 'border-ink-800' : 'border-paper-200'}`}>
              <span className={`text-xs font-medium truncate max-w-[140px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{session.user.email}</span>
              <button
                onClick={handleLogout}
                title="Sair"
                aria-label="Sair do sistema"
                className={`p-2.5 rounded-2xl border transition-all ${
                  isDark
                    ? 'bg-ink-900 border-ink-800 text-slate-300 hover:bg-ink-800 hover:text-rose-400'
                    : 'bg-white border-paper-200 text-slate-700 hover:bg-paper-100 hover:text-rose-500 shadow-sm'
                }`}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 my-2">
        {loadError && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-500">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            {loadError}
          </div>
        )}
        <Routes>
          <Route path="/" element={<Navigate to="/agendamento" replace />} />
          <Route
            path="/agendamento"
            element={<BookingForm appointments={appointments} doctors={doctors} onAddAppointment={handleAddAppointment} isDark={isDark} />}
          />
          <Route
            path="/painel"
            element={<DoctorDashboard appointments={appointments} doctors={doctors} setAppointments={setAppointments} isDark={isDark} />}
          />
          {/* A rota /fila só existe para deixar a URL "ativa" e destacar o item no menu;
              o painel em si fica sempre montado logo abaixo para não perder as chamadas por voz. */}
          <Route path="/fila" element={null} />
          <Route path="*" element={<Navigate to="/agendamento" replace />} />
        </Routes>

        {/* Mantido sempre montado (mesmo fora da rota /fila) para que o anúncio por voz
            e o som de chamada continuem funcionando mesmo se a equipe estiver em outra aba. */}
        <div className={location.pathname === '/fila' ? 'block' : 'hidden'}>
          <QueueDisplay appointments={appointments} doctors={doctors} isDark={isDark} />
        </div>
      </main>
    </div>
  );
};

export default App;