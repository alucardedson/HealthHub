import { useState, useRef } from 'react';
import { updateAppointmentStatus, updateAppointmentCreatedAt, updateAppointmentNotes } from '../../../services/appointmentsService';
import { formatDateToBR } from '../../../utils/timeSlots';
import type { AppointmentStatus, Appointment, Doctor } from '../../../@types/health';
import { Clock, User, CheckCircle2, PlayCircle, XCircle, FileText, Calendar, Filter, UserCheck, Ticket, Users, Hourglass, CheckCheck, Ban, Search, X, Megaphone, Star, MapPin, Users2 } from 'lucide-react';

interface DoctorDashboardProps {
  appointments: Appointment[];
  doctors: Doctor[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  isDark?: boolean;
}

export const DoctorDashboard = ({ appointments, doctors, setAppointments, isDark = true }: DoctorDashboardProps) => {
  const today = new Date().toISOString().split('T')[0];
  const [selectedDoctorId, setSelectedDoctorId] = useState('');

  // A lista de médicos chega de forma assíncrona (Supabase) e pode não
  // estar pronta no primeiro render; enquanto o usuário não escolher um
  // médico manualmente, usamos o primeiro da lista assim que ela chegar.
  const effectiveDoctorId = selectedDoctorId || doctors[0]?.id || '';
  const [selectedDate, setSelectedDate] = useState(today);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [tempNotes, setTempNotes] = useState('');
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);
  const [revealedCpfIds, setRevealedCpfIds] = useState<Set<string>>(new Set());

  const toggleCpfReveal = (appointmentId: string) => {
    setRevealedCpfIds((prev) => {
      const next = new Set(prev);
      if (next.has(appointmentId)) {
        next.delete(appointmentId);
      } else {
        next.add(appointmentId);
      }
      return next;
    });
  };

  const maskCpf = (cpf: string) => {
    const digits = cpf.replace(/\D/g, '');
    if (digits.length !== 11) return cpf;
    return `${digits.slice(0, 3)}.***.***-${digits.slice(9)}`;
  };

  const dateInputRef = useRef<HTMLInputElement | null>(null);

  const doctorAppointments = appointments.filter(
    (app) => app.doctorId === effectiveDoctorId && app.date === selectedDate
  );

  // Lógica de busca inteligente (Nome, CPF e Senha)
  const filteredAppointments = doctorAppointments.filter((app) => {
    if (!searchQuery.trim()) return true;

    const term = searchQuery.toLowerCase().trim();
    const numericTerm = searchQuery.replace(/\D/g, '');

    const nameMatch = app.patient.name.toLowerCase().includes(term);
    const patientCpfDigits = app.patient.cpf.replace(/\D/g, '');
    const cpfMatch = numericTerm.length > 0 && patientCpfDigits.includes(numericTerm);
    const ticketMatch = app.ticketNumber.toLowerCase().includes(term);

    return nameMatch || cpfMatch || ticketMatch;
  });

  const totalAgendados = doctorAppointments.length;
  const totalAguardando = doctorAppointments.filter((app) => app.status === 'AGUARDANDO' || app.status === 'EM_ATENDIMENTO').length;
  const totalConcluidos = doctorAppointments.filter((app) => app.status === 'CONCLUIDO').length;
  const totalCancelados = doctorAppointments.filter((app) => app.status === 'CANCELADO').length;

  const handleStatusChange = (appointmentId: string, newStatus: AppointmentStatus) => {
    setAppointments((prev) =>
      prev.map((app) => (app.id === appointmentId ? { ...app, status: newStatus } : app))
    );
    updateAppointmentStatus(appointmentId, newStatus).catch(() => {
      // O realtime do App.tsx vai ressincronizar com o valor real do banco em seguida.
    });
  };

  const handleReCall = (appointmentId: string) => {
    const newCreatedAt = new Date().toISOString();
    setAppointments((prev) =>
      prev.map((app) => (app.id === appointmentId ? { ...app, createdAt: newCreatedAt } : app))
    );
    updateAppointmentCreatedAt(appointmentId, newCreatedAt).catch(() => {
      // O realtime do App.tsx vai ressincronizar com o valor real do banco em seguida.
    });
  };

  const handleRequestCancel = (appointmentId: string) => {
    setPendingCancelId(appointmentId);
  };

  const handleConfirmCancel = (appointmentId: string) => {
    handleStatusChange(appointmentId, 'CANCELADO');
    setPendingCancelId(null);
  };

  const handleSaveNotes = (appointmentId: string) => {
    setAppointments((prev) =>
      prev.map((app) => (app.id === appointmentId ? { ...app, notes: tempNotes } : app))
    );
    updateAppointmentNotes(appointmentId, tempNotes).catch(() => {
      // O realtime do App.tsx vai ressincronizar com o valor real do banco em seguida.
    });
    setEditingNotesId(null);
  };

  const handleOpenPicker = () => {
    if (dateInputRef.current) {
      try {
        dateInputRef.current.showPicker();
      } catch {
        dateInputRef.current.focus();
      }
    }
  };

  const getStatusBadge = (status: AppointmentStatus) => {
    switch (status) {
      case 'AGUARDANDO':
        return <span className="bg-gold-500/10 text-gold-500 border border-gold-500/20 px-2.5 py-1 rounded-full text-xs font-semibold">Aguardando</span>;
      case 'EM_ATENDIMENTO':
        return <span className="bg-teal-500/10 text-teal-500 border border-teal-500/20 px-2.5 py-1 rounded-full text-xs font-semibold animate-pulse">Em Atendimento</span>;
      case 'CONCLUIDO':
        return <span className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 px-2.5 py-1 rounded-full text-xs font-semibold">Concluído</span>;
      case 'CANCELADO':
        return <span className="bg-rose-500/10 text-rose-500 border border-rose-500/20 px-2.5 py-1 rounded-full text-xs font-semibold">Cancelado</span>;
    }
  };

  // Barra lateral de cor por status — leitura rápida do prontuário, tipo aba de pasta física.
  const getStatusAccent = (status: AppointmentStatus) => {
    switch (status) {
      case 'AGUARDANDO':
        return 'border-l-gold-500';
      case 'EM_ATENDIMENTO':
        return 'border-l-teal-500';
      case 'CONCLUIDO':
        return 'border-l-emerald-500';
      case 'CANCELADO':
        return 'border-l-rose-500';
    }
  };

  const bgCard = isDark ? 'bg-ink-900 border-ink-800/80 shadow-xl' : 'bg-white border-paper-200 shadow-sm';
  const bgInput = isDark ? 'bg-ink-950 border-ink-800 text-paper-100 placeholder:text-slate-500' : 'bg-paper-50 border-paper-200 text-ink-800 placeholder:text-slate-400';
  const textTitle = isDark ? 'text-white' : 'text-ink-900';
  const textSub = isDark ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* CARDS DE MÉTRICAS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className={`border p-4 rounded-2xl flex items-center gap-3 transition-colors ${bgCard}`}>
          <div className="bg-teal-500/10 p-2.5 rounded-xl text-teal-500">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className={`text-[10px] font-semibold uppercase ${textSub}`}>Agendados</p>
            <p className={`text-xl font-mono font-bold ${textTitle}`}>{totalAgendados}</p>
          </div>
        </div>

        <div className={`border p-4 rounded-2xl flex items-center gap-3 transition-colors ${bgCard}`}>
          <div className="bg-gold-500/10 p-2.5 rounded-xl text-gold-500">
            <Hourglass className="w-5 h-5" />
          </div>
          <div>
            <p className={`text-[10px] font-semibold uppercase ${textSub}`}>Em Fila</p>
            <p className={`text-xl font-mono font-bold ${textTitle}`}>{totalAguardando}</p>
          </div>
        </div>

        <div className={`border p-4 rounded-2xl flex items-center gap-3 transition-colors ${bgCard}`}>
          <div className="bg-emerald-500/10 p-2.5 rounded-xl text-emerald-500">
            <CheckCheck className="w-5 h-5" />
          </div>
          <div>
            <p className={`text-[10px] font-semibold uppercase ${textSub}`}>Atendidos</p>
            <p className={`text-xl font-mono font-bold ${textTitle}`}>{totalConcluidos}</p>
          </div>
        </div>

        <div className={`border p-4 rounded-2xl flex items-center gap-3 transition-colors ${bgCard}`}>
          <div className="bg-rose-500/10 p-2.5 rounded-xl text-rose-500">
            <Ban className="w-5 h-5" />
          </div>
          <div>
            <p className={`text-[10px] font-semibold uppercase ${textSub}`}>Cancelados</p>
            <p className={`text-xl font-mono font-bold ${textTitle}`}>{totalCancelados}</p>
          </div>
        </div>
      </div>

      {/* FILTROS E BUSCA */}
      <div className={`border rounded-2xl p-5 space-y-4 transition-colors ${bgCard}`}>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="bg-teal-500/10 p-2.5 rounded-xl text-teal-500">
              <Filter className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`font-display text-base font-bold ${textTitle}`}>Filtros da Agenda</h2>
              <p className={`text-xs ${textSub}`}>
                Data selecionada: <span className="text-teal-500 font-semibold">{formatDateToBR(selectedDate)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-auto">
              <UserCheck className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <select
                value={effectiveDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                disabled={doctors.length === 0}
                className={`w-full rounded-xl pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-teal-500 disabled:opacity-60 ${bgInput}`}
              >
                {doctors.length === 0 && <option value="">Carregando médicos...</option>}
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} - {doc.specialty} ({doc.room})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex items-center w-full sm:w-auto">
              <button
                type="button"
                onClick={handleOpenPicker}
                title="Abrir Calendário"
                aria-label="Abrir calendário para escolher a data"
                className="absolute left-2.5 p-1 text-slate-400 hover:text-teal-500 transition-colors z-10"
              >
                <Calendar className="w-4 h-4" />
              </button>
              <input
                ref={dateInputRef}
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className={`w-full rounded-xl pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-teal-500 ${bgInput} ${isDark ? 'scheme-dark' : 'scheme-light'}`}
              />
            </div>
          </div>
        </div>

        <div className={`relative pt-2 border-t ${isDark ? 'border-ink-800' : 'border-paper-100'}`}>
          <Search className="absolute left-3 top-5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por Nome, CPF ou Senha (ex: Edson, P-001, 123...)"
            className={`w-full rounded-xl pl-9 pr-9 py-2 text-xs focus:outline-none focus:border-teal-500 ${bgInput}`}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-5 text-slate-400 hover:text-paper-200"
              title="Limpar busca"
              aria-label="Limpar busca"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* LISTA DE PACIENTES */}
      <div className="space-y-4">
        {filteredAppointments.length === 0 ? (
          <div className={`border rounded-2xl p-8 text-center text-slate-500 ${bgCard}`}>
            <Search className="w-10 h-10 mx-auto mb-2 opacity-40" />
            {searchQuery ? (
              <p className="text-sm">
                Nenhum paciente encontrado para a busca <span className="text-teal-500 font-semibold">"{searchQuery}"</span>.
              </p>
            ) : (
              <p className="text-sm">Nenhum agendamento encontrado para {formatDateToBR(selectedDate)}.</p>
            )}
          </div>
        ) : (
          filteredAppointments.map((app) => (
            <div key={app.id} className={`border border-l-4 rounded-2xl p-5 transition-all space-y-4 ${bgCard} ${getStatusAccent(app.status)}`}>
              <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-ink-800' : 'border-paper-100'}`}>
                <div className="flex items-center gap-2 text-sm font-semibold text-teal-500">
                  <Clock className="w-4 h-4" />
                  <span className="font-mono">{app.timeSlot} - {formatDateToBR(app.date)}</span>
                </div>
                {getStatusBadge(app.status)}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className={`flex flex-wrap items-center gap-2 text-base font-display font-bold ${textTitle}`}>
                    <User className="w-4 h-4 text-slate-400" />
                    <span>{app.patient.name}</span>
                    <span className="bg-teal-500/10 text-teal-500 border border-teal-500/20 px-2 py-0.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1">
                      <Ticket className="w-3 h-3" /> Senha: {app.ticketNumber}
                    </span>
                    {app.patient.isPriority && (
                      <span className="bg-gold-500/10 text-gold-500 border border-gold-500/20 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1">
                        <Star className="w-3 h-3" /> PRIORITÁRIO
                      </span>
                    )}
                  </div>

                  <p className={`text-xs flex flex-wrap items-center gap-1 ${textSub}`}>
                    <span>
                      CPF: {revealedCpfIds.has(app.id) ? app.patient.cpf : maskCpf(app.patient.cpf)}
                    </span>
                    <button
                      onClick={() => toggleCpfReveal(app.id)}
                      aria-label={revealedCpfIds.has(app.id) ? 'Ocultar CPF' : 'Mostrar CPF completo'}
                      title={revealedCpfIds.has(app.id) ? 'Ocultar CPF' : 'Mostrar CPF completo'}
                      className="text-teal-500 hover:underline text-[11px]"
                    >
                      {revealedCpfIds.has(app.id) ? '(ocultar)' : '(mostrar)'}
                    </button>
                    <span>• Tel: {app.patient.phone} •{' '}</span>
                    <span className="text-teal-500 font-medium">
                      {app.patient.paymentType === 'CONVENIO'
                        ? `Convênio (Cartão: ${app.patient.insuranceCardNumber})`
                        : 'Particular'}
                    </span>
                  </p>

                  {/* Exibição detalhada de Filiação e Endereço */}
                  {(app.patient.parents?.motherName || app.patient.address?.street) && (
                    <div className={`text-[11px] mt-2 space-y-1 border-l-2 border-teal-500/40 pl-2.5 py-0.5 ${isDark ? 'bg-ink-950/40' : 'bg-paper-50'}`}>
                      {app.patient.parents?.motherName && (
                        <p className="flex items-center gap-1.5 text-slate-400">
                          <Users2 className="w-3 h-3 text-teal-500 flex-shrink-0" />
                          <span>
                            Mãe: <strong className={isDark ? 'text-paper-200' : 'text-slate-700'}>{app.patient.parents.motherName}</strong>
                            {app.patient.parents.fatherName && ` | Pai: ${app.patient.parents.fatherName}`}
                          </span>
                        </p>
                      )}

                      {app.patient.address?.street && (
                        <p className="flex items-center gap-1.5 text-slate-400">
                          <MapPin className="w-3 h-3 text-teal-500 flex-shrink-0" />
                          <span>
                            Endereço:{' '}
                            <strong className={isDark ? 'text-paper-200' : 'text-slate-700'}>
                              {app.patient.address.street}, {app.patient.address.number}
                              {app.patient.address.neighborhood ? ` - ${app.patient.address.neighborhood}` : ''}
                              {app.patient.address.city ? `, ${app.patient.address.city}` : ''}
                              {app.patient.address.cep ? ` (${app.patient.address.cep})` : ''}
                            </strong>
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 sm:pt-0 flex-shrink-0">
                  {app.status === 'AGUARDANDO' && (
                    <button
                      onClick={() => handleStatusChange(app.id, 'EM_ATENDIMENTO')}
                      className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-teal-600/20"
                    >
                      <PlayCircle className="w-4 h-4" /> Chamar
                    </button>
                  )}

                  {app.status === 'EM_ATENDIMENTO' && (
                    <>
                      <button
                        onClick={() => handleReCall(app.id)}
                        className="bg-gold-500 hover:bg-gold-400 text-white text-xs font-semibold px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-gold-500/20"
                        title="Rechamar paciente na TV"
                      >
                        <Megaphone className="w-4 h-4" /> Rechamar
                      </button>

                      <button
                        onClick={() => handleStatusChange(app.id, 'CONCLUIDO')}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-emerald-600/20"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Finalizar
                      </button>
                    </>
                  )}

                  {app.status !== 'CONCLUIDO' && app.status !== 'CANCELADO' && (
                    pendingCancelId === app.id ? (
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs font-medium ${textSub}`}>Confirmar?</span>
                        <button
                          onClick={() => handleConfirmCancel(app.id)}
                          className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold px-3 py-2 rounded-xl transition-all flex items-center gap-1.5"
                        >
                          <XCircle className="w-4 h-4" /> Sim, cancelar
                        </button>
                        <button
                          onClick={() => setPendingCancelId(null)}
                          className={`text-xs font-semibold px-3 py-2 rounded-xl transition-all ${isDark ? 'bg-ink-800 hover:bg-slate-700 text-slate-300' : 'bg-paper-100 hover:bg-paper-200 text-slate-600'}`}
                        >
                          Voltar
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleRequestCancel(app.id)}
                        aria-label={`Cancelar consulta de ${app.patient.name}`}
                        className={`text-xs font-semibold px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 ${isDark ? 'bg-ink-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400' : 'bg-paper-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600'}`}
                      >
                        <XCircle className="w-4 h-4" /> Cancelar
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className={`pt-3 border-t p-3 rounded-xl ${isDark ? 'border-ink-800/80 bg-ink-950/50' : 'border-paper-100 bg-paper-50'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-semibold flex items-center gap-1.5 ${textSub}`}>
                    <FileText className="w-3.5 h-3.5 text-teal-500" /> Prontuário / Resumo
                  </span>
                  {editingNotesId !== app.id && (
                    <button
                      onClick={() => {
                        setEditingNotesId(app.id);
                        setTempNotes(app.notes || '');
                      }}
                      className="text-xs text-teal-500 hover:underline"
                    >
                      Editar Anotação
                    </button>
                  )}
                </div>

                {editingNotesId === app.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={tempNotes}
                      onChange={(e) => setTempNotes(e.target.value)}
                      className={`w-full rounded-lg p-2.5 text-xs focus:outline-none focus:border-teal-500 h-20 ${bgInput}`}
                    />
                    <button
                      onClick={() => handleSaveNotes(app.id)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-all"
                    >
                      Salvar Prontuário
                    </button>
                  </div>
                ) : (
                  <p className={`text-xs italic ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{app.notes || 'Nenhuma observação inserida.'}</p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};