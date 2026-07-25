import { useEffect, useRef } from 'react';
import { formatDateToBR } from '../../../utils/timeSlots';
import type { Appointment, Doctor } from '../../../@types/health';
import { Volume2, User, Clock, Stethoscope, AlertCircle, Ticket, DoorOpen, Star } from 'lucide-react';

interface QueueDisplayProps {
  appointments: Appointment[];
  doctors: Doctor[];
  isDark?: boolean;
}

export const QueueDisplay = ({ appointments, doctors, isDark = true }: QueueDisplayProps) => {
  const currentCalling = appointments
    .filter((app) => app.status === 'EM_ATENDIMENTO')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const recentHistory = appointments
    .filter((app) => app.status === 'CONCLUIDO')
    .slice(-4)
    .reverse();

  const lastCalled = currentCalling.length > 0 ? currentCalling[currentCalling.length - 1] : null;
  const lastCallTimestampRef = useRef<string | null>(null);

  const doctor = lastCalled
    ? doctors.find((doc) => doc.id === lastCalled.doctorId)
    : null;

  const playChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3);

      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      osc.stop(audioCtx.currentTime + 0.8);
    } catch {
      // Ignora áudio sem interação
    }
  };

  const announcePatient = (patientName: string, ticketNumber: string, roomName: string, isPriority?: boolean) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const priorityText = isPriority ? 'Prioritária' : '';
      const message = new SpeechSynthesisUtterance(
        `Atenção. Senha ${priorityText} ${ticketNumber.replace('-', ' ').split('').join(' ')}, paciente ${patientName}, comparecer ao ${roomName}.`
      );
      message.lang = 'pt-BR';
      message.rate = 0.95;
      message.pitch = 1;
      window.speechSynthesis.speak(message);
    }
  };

  useEffect(() => {
    if (lastCalled) {
      const currentCallKey = `${lastCalled.id}-${lastCalled.createdAt}`;

      if (lastCallTimestampRef.current !== currentCallKey) {
        lastCallTimestampRef.current = currentCallKey;
        const room = doctor?.room || 'Consultório Médico';
        
        playChime();
        setTimeout(() => {
          announcePatient(
            lastCalled.patient.name,
            lastCalled.ticketNumber,
            room,
            lastCalled.patient.isPriority
          );
        }, 600);
      }
    }
  }, [lastCalled, doctor]);

  const bgCard = isDark ? 'bg-ink-900 border-ink-800/80 shadow-xl' : 'bg-white border-paper-200 shadow-sm';
  const textTitle = isDark ? 'text-white' : 'text-slate-900';
  const textSub = isDark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* PAINEL TV PRINCIPAL */}
      <div className={`border rounded-3xl p-8 sm:p-12 text-center relative overflow-hidden transition-colors ${bgCard}`}>
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-teal-600 via-teal-400 to-gold-500" />

        <div className="inline-flex items-center gap-2 bg-teal-500/10 border border-teal-500/20 px-4 py-1.5 rounded-full text-teal-500 text-xs font-semibold uppercase tracking-wider mb-6 animate-pulse">
          <Volume2 className="w-4 h-4" /> Chamada Atual
        </div>

        {lastCalled ? (
          <div className="space-y-6 animate-fade-in" key={`${lastCalled.id}-${lastCalled.createdAt}`}>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <div className={`ticket-edge inline-flex items-center gap-3 border px-6 py-2.5 rounded-2xl ${isDark ? 'bg-ink-950 border-led-500/30 text-led-500' : 'bg-white border-led-700/30 text-led-700'}`}>
                <Ticket className="w-8 h-8" />
                <span className={`text-sm font-bold uppercase tracking-wider ${textSub}`}>Senha</span>
                <span className="led-digits animate-led-flicker text-4xl sm:text-5xl font-bold tracking-widest">{lastCalled.ticketNumber}</span>
              </div>

              {lastCalled.patient.isPriority && (
                <div className="inline-flex items-center gap-1.5 bg-gold-500/10 border border-gold-500/30 text-gold-500 font-bold px-4 py-2.5 rounded-2xl text-sm animate-pulse">
                  <Star className="w-5 h-5 fill-gold-500 text-gold-500" />
                  <span>ATENDIMENTO PRIORITÁRIO</span>
                </div>
              )}
            </div>

            <h1 className={`font-display text-4xl sm:text-6xl font-extrabold tracking-tight ${textTitle}`}>
              {lastCalled.patient.name}
            </h1>

            <div className="flex flex-wrap items-center justify-center gap-3 text-sm sm:text-base pt-2">
              <span className="flex items-center gap-2 bg-emerald-500/10 text-emerald-500 px-5 py-2.5 rounded-xl border border-emerald-500/20 font-bold text-lg">
                <DoorOpen className="w-5 h-5 text-emerald-500" />
                {doctor?.room || 'Consultório Médico'}
              </span>

              <span className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border ${isDark ? 'bg-ink-950 border-ink-800 text-slate-300' : 'bg-paper-50 border-paper-200 text-slate-700'}`}>
                <Stethoscope className="w-4 h-4 text-teal-500" />
                {doctor?.name} ({doctor?.specialty})
              </span>

              <span className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border font-mono ${isDark ? 'bg-ink-950 border-ink-800 text-slate-300' : 'bg-paper-50 border-paper-200 text-slate-700'}`}>
                <Clock className="w-4 h-4 text-slate-400" />
                {lastCalled.timeSlot} • {formatDateToBR(lastCalled.date)}
              </span>
            </div>
          </div>
        ) : (
          <div className="py-8 text-slate-400 space-y-2">
            <AlertCircle className="w-12 h-12 mx-auto opacity-30" />
            <p className="text-lg font-medium">Aguardando a chamada do próximo paciente...</p>
          </div>
        )}
      </div>

      {/* HISTÓRICO DE ÚLTIMAS CHAMADAS */}
      <div className={`border rounded-2xl p-6 transition-colors ${bgCard}`}>
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
          <User className="w-4 h-4 text-teal-500" /> Últimos Atendimentos Chamados
        </h3>

        {recentHistory.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Nenhum histórico recente de chamadas.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentHistory.map((app) => {
              const appDoctor = doctors.find((d) => d.id === app.doctorId);
              return (
                <div
                  key={app.id}
                  className={`border rounded-xl p-4 flex flex-col justify-between space-y-2 ${isDark ? 'bg-ink-950 border-ink-800' : 'bg-paper-50 border-paper-200'}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-display text-sm font-bold truncate ${textTitle}`}>{app.patient.name}</span>
                    <span className={`led-digits text-xs font-bold px-1.5 py-0.5 rounded border ${isDark ? 'text-led-500 bg-led-500/10 border-led-500/20' : 'text-led-700 bg-led-700/10 border-led-700/20'}`}>
                      #{app.ticketNumber}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 pt-1 font-mono">
                    <span className="text-emerald-500 font-semibold">{appDoctor?.room}</span>
                    <span>{app.timeSlot} - {formatDateToBR(app.date)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};