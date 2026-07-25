import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { generateTimeSlots, formatDateToBR, generateTicketNumber } from '../../../utils/timeSlots';
import type { Appointment, Doctor } from '../../../@types/health';
import { Calendar as CalendarIcon, Clock, User, FileText, CheckCircle2, UserCheck, Mail, Phone, CreditCard, Ticket, Printer, MessageSquare, ShieldCheck, CreditCard as CardIcon, Star, MapPin, Users2, Loader2 } from 'lucide-react';

const getTodayString = () => new Date().toISOString().split('T')[0];

const formatCPF = (value: string) => {
  return value
    .replace(/\D/g, '')
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
};

const formatPhone = (value: string) => {
  return value
    .replace(/\D/g, '')
    .slice(0, 11)
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d{4})$/, '$1-$2');
};

const formatCEP = (value: string) => {
  return value
    .replace(/\D/g, '')
    .slice(0, 8)
    .replace(/(\d{5})(\d)/, '$1-$2');
};

const bookingSchema = z
  .object({
    doctorId: z.string().min(1, 'Selecione um médico'),
    date: z
      .string()
      .min(1, 'Selecione uma data')
      .refine((date) => {
        if (!date) return false;
        return date >= getTodayString();
      }, 'Não é possível agendar consultas em datas passadas'),
    timeSlot: z.string().min(1, 'Selecione um horário'),
    patientName: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
    patientCpf: z.string().regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/, 'CPF inválido (deve ter 11 dígitos)'),
    patientEmail: z
      .string()
      .min(1, 'E-mail é obrigatório')
      .email('Formato de e-mail inválido')
      .refine(
        (email) => !/\.(comm|coom|gmai|hotmai|outloo)$/i.test(email),
        'Domínio de e-mail incorreto'
      )
      .refine(
        (email) => {
          const parts = email.split('@');
          if (parts.length !== 2) return false;
          return /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/.test(parts[1]);
        },
        'Insira um e-mail válido'
      ),
    patientPhone: z.string().min(14, 'Telefone inválido'),
    motherName: z.string().min(3, 'Nome da mãe é obrigatório (mínimo 3 caracteres)'),
    fatherName: z.string().optional(),
    cep: z.string().optional(),
    street: z.string().min(3, 'Logradouro/Rua é obrigatório'),
    number: z.string().min(1, 'Número é obrigatório'),
    neighborhood: z.string().min(2, 'Bairro é obrigatório'),
    city: z.string().min(2, 'Cidade é obrigatória'),
    paymentType: z.enum(['PARTICULAR', 'CONVENIO']),
    insuranceCardNumber: z.string().optional(),
    isPriority: z.boolean(),
    notes: z.string().optional(),
  })
  .refine(
    (data) => {
      const today = getTodayString();
      if (data.date === today && data.timeSlot) {
        const now = new Date();
        const currentMinutes = now.getHours() * 60 + now.getMinutes();
        const [slotHours, slotMinutes] = data.timeSlot.split(':').map(Number);
        return slotHours * 60 + slotMinutes > currentMinutes;
      }
      return true;
    },
    {
      message: 'O horário selecionado já passou.',
      path: ['timeSlot'],
    }
  )
  .refine(
    (data) => {
      if (data.paymentType === 'CONVENIO') {
        const cardNumber = data.insuranceCardNumber || '';
        if (cardNumber.trim().length === 0) return false;
        return /^\d{1,17}$/.test(cardNumber);
      }
      return true;
    },
    {
      message: 'A carteira deve conter apenas números (máx 17 dígitos)',
      path: ['insuranceCardNumber'],
    }
  );

type BookingFormData = z.infer<typeof bookingSchema>;

interface BookingFormProps {
  appointments: Appointment[];
  doctors: Doctor[];
  onAddAppointment: (appointment: Appointment) => void;
  isDark?: boolean;
}

export const BookingForm = ({ appointments, doctors, onAddAppointment, isDark = true }: BookingFormProps) => {
  const [createdAppointment, setCreatedAppointment] = useState<Appointment | null>(null);
  const [isLoadingCep, setIsLoadingCep] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const today = getTodayString();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<BookingFormData>({
    resolver: zodResolver(bookingSchema),
    mode: 'onChange',
    defaultValues: {
      doctorId: doctors[0]?.id ?? '',
      date: today,
      timeSlot: '',
      patientName: '',
      patientCpf: '',
      patientEmail: '',
      patientPhone: '',
      motherName: '',
      fatherName: '',
      cep: '',
      street: '',
      number: '',
      neighborhood: '',
      city: '',
      paymentType: 'PARTICULAR',
      insuranceCardNumber: '',
      isPriority: false,
      notes: '',
    },
  });

  // A lista de médicos chega de forma assíncrona (Supabase), então o
  // formulário pode montar antes dela existir; assim que os médicos
  // carregarem, preenchemos o campo caso ele ainda esteja vazio.
  useEffect(() => {
    if (doctors.length > 0 && !watch('doctorId')) {
      setValue('doctorId', doctors[0].id);
    }
  }, [doctors]);

  const selectedDoctorId = watch('doctorId');
  const selectedDate = watch('date');
  const selectedTimeSlot = watch('timeSlot');
  const selectedPaymentType = watch('paymentType');

  const slots = generateTimeSlots(selectedDate, selectedDoctorId, appointments);
  const { ref: registerDateRef, ...dateRegisterProps } = register('date');

  // Integração com a API do ViaCEP
  const handleFetchCEP = async (cepValue: string) => {
    const cleanCep = cepValue.replace(/\D/g, '');
    setCepError(null);

    if (cleanCep.length === 8) {
      setIsLoadingCep(true);
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
        const data = await response.json();

        if (data.erro) {
          setCepError('CEP não encontrado.');
        } else {
          setValue('street', data.logradouro || '', { shouldValidate: true });
          setValue('neighborhood', data.bairro || '', { shouldValidate: true });
          setValue('city', `${data.localidade} - ${data.uf}`, { shouldValidate: true });
        }
      } catch {
        setCepError('Erro ao buscar o CEP.');
      } finally {
        setIsLoadingCep(false);
      }
    }
  };

  const onSubmit = (data: BookingFormData) => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    const ticket = generateTicketNumber(data.date, appointments, data.isPriority);

    const newAppointment: Appointment = {
      id: `app-${Date.now()}`,
      doctorId: data.doctorId,
      date: data.date,
      timeSlot: data.timeSlot,
      status: 'AGUARDANDO',
      notes: data.notes,
      createdAt: new Date().toISOString(),
      ticketNumber: ticket,
      patient: {
        id: `pat-${Date.now()}`,
        name: data.patientName,
        cpf: data.patientCpf,
        email: data.patientEmail.toLowerCase().trim(),
        phone: data.patientPhone,
        paymentType: data.paymentType,
        insuranceCardNumber: data.paymentType === 'CONVENIO' ? data.insuranceCardNumber : undefined,
        isPriority: data.isPriority,
        parents: {
          motherName: data.motherName,
          fatherName: data.fatherName || undefined,
        },
        address: {
          cep: data.cep || undefined,
          street: data.street,
          number: data.number,
          neighborhood: data.neighborhood,
          city: data.city,
        },
      },
    };

    onAddAppointment(newAppointment);
    setCreatedAppointment(newAppointment);
    reset({
      doctorId: doctors[0]?.id ?? '',
      date: today,
      timeSlot: '',
      patientName: '',
      patientCpf: '',
      patientEmail: '',
      patientPhone: '',
      motherName: '',
      fatherName: '',
      cep: '',
      street: '',
      number: '',
      neighborhood: '',
      city: '',
      paymentType: 'PARTICULAR',
      insuranceCardNumber: '',
      isPriority: false,
      notes: '',
    });
    setIsSubmitting(false);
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

  const handleSendWhatsApp = () => {
    if (!createdAppointment) return;
    const doc = doctors.find((d) => d.id === createdAppointment.doctorId);
    const cleanPhone = createdAppointment.patient.phone.replace(/\D/g, '');
    const convenioInfo = createdAppointment.patient.paymentType === 'CONVENIO'
      ? `%0A*Tipo:* Convênio (Carteira: ${createdAppointment.patient.insuranceCardNumber})`
      : '%0A*Tipo:* Particular';
    const priorityInfo = createdAppointment.patient.isPriority ? '%0A*Atendimento:* Prioritário / Preferencial' : '';

    const message = `Olá *${createdAppointment.patient.name}*!%0A%0ASua consulta foi agendada com sucesso.%0A%0A*Médico:* ${doc?.name} (${doc?.specialty})%0A*Local:* ${doc?.room}${convenioInfo}${priorityInfo}%0A*Data:* ${formatDateToBR(createdAppointment.date)}%0A*Horário:* ${createdAppointment.timeSlot}%0A*Senha de Atendimento:* *${createdAppointment.ticketNumber}*%0A%0APor favor, chegue com 15 minutos de antecedência.`;
    
    window.open(`https://wa.me/55${cleanPhone}?text=${message}`, '_blank');
  };

  const handlePrintTicket = () => {
    window.print();
  };

  const selectedDoctorDetails = createdAppointment
    ? doctors.find((d) => d.id === createdAppointment.doctorId)
    : null;

  const bgCard = isDark ? 'bg-ink-900 border-ink-800/80 shadow-xl' : 'bg-white border-paper-200 shadow-sm';
  const bgInput = isDark ? 'bg-ink-950 border-ink-800 text-paper-100 placeholder:text-paper-500' : 'bg-paper-50 border-paper-200 text-ink-800 placeholder:text-slate-400';
  const textTitle = isDark ? 'text-white' : 'text-ink-900';
  const textSub = isDark ? 'text-slate-400' : 'text-paper-500';

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #printable-ticket, #printable-ticket * { visibility: visible; }
          #printable-ticket { position: absolute; left: 0; top: 0; width: 100%; color: #000 !important; background: #fff !important; padding: 20px; }
        }
      `}</style>

      <div className={`max-w-3xl mx-auto border rounded-2xl p-6 sm:p-8 transition-colors duration-300 ${bgCard}`}>
        <div className={`flex items-center gap-3 mb-6 pb-4 border-b ${isDark ? 'border-ink-800' : 'border-paper-100'}`}>
          <div className="bg-teal-500/10 p-3 rounded-xl text-teal-500">
            <CalendarIcon className="w-6 h-6" />
          </div>
          <div>
            <h2 className={`font-display text-xl font-bold ${textTitle}`}>Agendar Consulta</h2>
            <p className={`text-sm ${textSub}`}>Preencha os dados abaixo para confirmar o atendimento</p>
          </div>
        </div>

        {createdAppointment && (
          <div className="mb-6 bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 p-5 rounded-2xl space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 flex-shrink-0" />
                <div>
                  <p className={`text-sm font-bold ${textTitle}`}>Consulta agendada com sucesso!</p>
                  <p className={`text-xs ${textSub}`}>
                    Atendimento: <strong className="text-emerald-500">{createdAppointment.patient.paymentType}</strong>
                    {createdAppointment.patient.isPriority && <span className="ml-1.5 text-gold-500 font-bold">(Atendimento Prioritário)</span>}
                  </p>
                </div>
              </div>
              <div className={`ticket-edge border px-6 py-3 rounded-lg flex items-center gap-2 ${isDark ? 'bg-ink-950 border-led-500/30 text-led-500' : 'bg-white border-led-700/30 text-led-700'}`}>
                <Ticket className="w-5 h-5" />
                <span className={`text-xs uppercase font-semibold ${textSub}`}>Senha:</span>
                <span className="led-digits text-2xl font-bold tracking-wider">{createdAppointment.ticketNumber}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-emerald-500/20">
              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-emerald-600/20"
              >
                <MessageSquare className="w-4 h-4" /> Enviar no WhatsApp
              </button>
              <button
                type="button"
                onClick={handlePrintTicket}
                className={`text-xs font-semibold px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 ${isDark ? 'bg-ink-800 hover:bg-slate-700 text-white' : 'bg-paper-100 hover:bg-paper-200 text-ink-800'}`}
              >
                <Printer className="w-4 h-4" /> Imprimir Comprovante
              </button>
            </div>

            <div id="printable-ticket" className="ticket-edge hidden print:block text-black font-mono text-center py-3">
              <h2 className="text-xl font-bold uppercase">HealthHub Clinic</h2>
              <p className="text-xs border-b border-dashed border-black pb-2 mb-3">Comprovante de Agendamento</p>
              <div className="text-left text-xs space-y-1 mb-3">
                <p><strong>PACIENTE:</strong> {createdAppointment.patient.name}</p>
                <p><strong>MÃE:</strong> {createdAppointment.patient.parents?.motherName}</p>
                <p><strong>ENDEREÇO:</strong> {createdAppointment.patient.address?.street}, {createdAppointment.patient.address?.number} - {createdAppointment.patient.address?.neighborhood}, {createdAppointment.patient.address?.city}</p>
                <p><strong>ATENDIMENTO:</strong> {createdAppointment.patient.paymentType} {createdAppointment.patient.isPriority ? '(PREFERENCIAL)' : ''}</p>
                {createdAppointment.patient.insuranceCardNumber && (
                  <p><strong>CARTEIRA CONVÊNIO:</strong> {createdAppointment.patient.insuranceCardNumber}</p>
                )}
                <p><strong>MÉDICO:</strong> {selectedDoctorDetails?.name}</p>
                <p><strong>ESPECIALIDADE:</strong> {selectedDoctorDetails?.specialty}</p>
                <p><strong>LOCAL:</strong> {selectedDoctorDetails?.room}</p>
                <p><strong>DATA:</strong> {formatDateToBR(createdAppointment.date)} às {createdAppointment.timeSlot}</p>
              </div>
              <div className="border-t border-b border-dashed border-black py-2 my-2">
                <p className="text-xs uppercase font-bold">Sua Senha do Dia</p>
                <p className="text-4xl font-black">{createdAppointment.ticketNumber}</p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-2 ${textSub}`}>
                Médico Especialista
              </label>
              <div className="relative">
                <UserCheck className="absolute left-3 top-3 w-5 h-5 text-slate-400" />
                <select
                  {...register('doctorId')}
                  disabled={doctors.length === 0}
                  className={`w-full rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-teal-500 transition-colors disabled:opacity-60 ${bgInput}`}
                >
                  {doctors.length === 0 && <option value="">Carregando médicos...</option>}
                  {doctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name} - {doc.specialty} ({doc.room})
                    </option>
                  ))}
                </select>
              </div>
              {errors.doctorId && <p className="text-xs text-rose-500 mt-1">{errors.doctorId.message}</p>}
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className={`block text-xs font-semibold uppercase tracking-wider ${textSub}`}>
                  Data da Consulta
                </label>
                {selectedDate && (
                  <span className="text-xs text-teal-500 font-semibold">
                    {formatDateToBR(selectedDate)}
                  </span>
                )}
              </div>
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={handleOpenPicker}
                  title="Abrir Calendário"
                  aria-label="Abrir calendário para escolher a data"
                  className="absolute left-2.5 p-1 text-slate-400 hover:text-teal-500 transition-colors z-10"
                >
                  <CalendarIcon className="w-5 h-5" />
                </button>
                <input
                  type="date"
                  min={today}
                  {...dateRegisterProps}
                  ref={(e) => {
                    registerDateRef(e);
                    dateInputRef.current = e;
                  }}
                  className={`w-full rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-teal-500 transition-colors ${bgInput} ${isDark ? 'scheme-dark' : 'scheme-light'}`}
                />
              </div>
              {errors.date && <p className="text-xs text-rose-500 mt-1">{errors.date.message}</p>}
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-2 ${textSub}`}>
              <Clock className="w-4 h-4 text-teal-500" /> Horários Disponíveis
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {slots.map((slot) => {
                const isSelected = selectedTimeSlot === slot.time;
                return (
                  <button
                    type="button"
                    key={slot.time}
                    disabled={!slot.isAvailable}
                    onClick={() => setValue('timeSlot', slot.time, { shouldValidate: true })}
                    className={`py-2 px-3 rounded-xl text-xs font-mono font-semibold transition-all flex items-center justify-center ${
                      !slot.isAvailable
                        ? isDark
                          ? 'bg-ink-950/40 text-slate-600 border border-ink-900/60 line-through cursor-not-allowed'
                          : 'bg-paper-100 text-slate-400 border border-paper-200 line-through cursor-not-allowed'
                        : isSelected
                        ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30 border border-teal-500'
                        : isDark
                        ? 'bg-ink-950 text-slate-300 border border-ink-800 hover:border-slate-700'
                        : 'bg-paper-50 text-slate-700 border border-paper-200 hover:border-slate-300'
                    }`}
                  >
                    {slot.time}
                  </button>
                );
              })}
            </div>
            {errors.timeSlot && <p className="text-xs text-rose-500 mt-1">{errors.timeSlot.message}</p>}
          </div>

          <div className={`pt-4 border-t space-y-4 ${isDark ? 'border-ink-800' : 'border-paper-100'}`}>
            <h3 className={`text-xs font-bold uppercase tracking-wider ${textSub}`}>Dados Pessoais</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={`block text-xs font-medium mb-1 ${textSub}`}>Nome Completo do Paciente</label>
                <div className="relative">
                  <User className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Ex: Edson Batista"
                    {...register('patientName')}
                    className={`w-full rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                </div>
                {errors.patientName && <p className="text-xs text-rose-500 mt-1">{errors.patientName.message}</p>}
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${textSub}`}>CPF (11 dígitos)</label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="000.000.000-00"
                    maxLength={14}
                    {...register('patientCpf', {
                      onChange: (e) => {
                        e.target.value = formatCPF(e.target.value);
                      },
                    })}
                    className={`w-full rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                </div>
                {errors.patientCpf && <p className="text-xs text-rose-500 mt-1">{errors.patientCpf.message}</p>}
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${textSub}`}>E-mail</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    placeholder="paciente@email.com"
                    {...register('patientEmail', {
                      onChange: (e) => {
                        e.target.value = e.target.value.toLowerCase().replace(/\s/g, '');
                      },
                    })}
                    className={`w-full rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                </div>
                {errors.patientEmail && <p className="text-xs text-rose-500 mt-1">{errors.patientEmail.message}</p>}
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${textSub}`}>Telefone / WhatsApp</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="(81) 99999-8888"
                    maxLength={15}
                    {...register('patientPhone', {
                      onChange: (e) => {
                        e.target.value = formatPhone(e.target.value);
                      },
                    })}
                    className={`w-full rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                </div>
                {errors.patientPhone && <p className="text-xs text-rose-500 mt-1">{errors.patientPhone.message}</p>}
              </div>
            </div>

            {/* SEÇÃO DE FILIAÇÃO (NOME DOS PAIS) */}
            <div className={`pt-2 border-t space-y-3 ${isDark ? 'border-ink-800/60' : 'border-paper-100'}`}>
              <h4 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${textSub}`}>
                <Users2 className="w-3.5 h-3.5 text-teal-500" /> Filiação (Nome dos Pais)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textSub}`}>Nome Completo da Mãe</label>
                  <input
                    type="text"
                    placeholder="Nome da mãe"
                    {...register('motherName')}
                    className={`w-full rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                  {errors.motherName && <p className="text-xs text-rose-500 mt-1">{errors.motherName.message}</p>}
                </div>

                <div>
                  <label className={`block text-xs font-medium mb-1 ${textSub}`}>Nome Completo do Pai (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Nome do pai"
                    {...register('fatherName')}
                    className={`w-full rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                </div>
              </div>
            </div>

            {/* SEÇÃO DE ENDEREÇO COM BUSCA AUTOMÁTICA DE CEP */}
            <div className={`pt-2 border-t space-y-3 ${isDark ? 'border-ink-800/60' : 'border-paper-100'}`}>
              <h4 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${textSub}`}>
                <MapPin className="w-3.5 h-3.5 text-teal-500" /> Endereço Residencial
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textSub}`}>
                    CEP {isLoadingCep && <span className="text-teal-500 font-normal animate-pulse">(Buscando...)</span>}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      placeholder="00000-000"
                      maxLength={9}
                      {...register('cep', {
                        onChange: (e) => {
                          e.target.value = formatCEP(e.target.value);
                          handleFetchCEP(e.target.value);
                        },
                      })}
                      className={`w-full rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                    />
                    {isLoadingCep && (
                      <Loader2 className="w-4 h-4 text-teal-500 animate-spin absolute right-3" />
                    )}
                  </div>
                  {cepError && <p className="text-xs text-rose-500 mt-1">{cepError}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className={`block text-xs font-medium mb-1 ${textSub}`}>Logradouro / Rua</label>
                  <input
                    type="text"
                    placeholder="Ex: Av. Agamenon Magalhães"
                    {...register('street')}
                    className={`w-full rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                  {errors.street && <p className="text-xs text-rose-500 mt-1">{errors.street.message}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textSub}`}>Número</label>
                  <input
                    type="text"
                    placeholder="Ex: 123"
                    {...register('number')}
                    className={`w-full rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                  {errors.number && <p className="text-xs text-rose-500 mt-1">{errors.number.message}</p>}
                </div>

                <div>
                  <label className={`block text-xs font-medium mb-1 ${textSub}`}>Bairro</label>
                  <input
                    type="text"
                    placeholder="Ex: Boa Vista"
                    {...register('neighborhood')}
                    className={`w-full rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                  {errors.neighborhood && <p className="text-xs text-rose-500 mt-1">{errors.neighborhood.message}</p>}
                </div>

                <div>
                  <label className={`block text-xs font-medium mb-1 ${textSub}`}>Cidade / UF</label>
                  <input
                    type="text"
                    placeholder="Ex: Recife - PE"
                    {...register('city')}
                    className={`w-full rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  />
                  {errors.city && <p className="text-xs text-rose-500 mt-1">{errors.city.message}</p>}
                </div>
              </div>
            </div>

            {/* SELEÇÃO DE TIPO DE ATENDIMENTO */}
            <div className={`pt-2 border-t grid grid-cols-1 sm:grid-cols-2 gap-4 ${isDark ? 'border-ink-800/60' : 'border-paper-100'}`}>
              <div>
                <label className={`block text-xs font-medium mb-1 ${textSub}`}>Tipo de Atendimento</label>
                <div className="relative">
                  <ShieldCheck className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <select
                    {...register('paymentType')}
                    className={`w-full rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                  >
                    <option value="PARTICULAR">Particular</option>
                    <option value="CONVENIO">Convênio / Plano de Saúde</option>
                  </select>
                </div>
              </div>

              {selectedPaymentType === 'CONVENIO' && (
                <div className="animate-fade-in">
                  <label className={`block text-xs font-medium mb-1 ${textSub}`}>Nº da Carteira (Máx 17 dígitos)</label>
                  <div className="relative">
                    <CardIcon className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      maxLength={17}
                      placeholder="Somente números"
                      {...register('insuranceCardNumber', {
                        onChange: (e) => {
                          e.target.value = e.target.value.replace(/\D/g, '').slice(0, 17);
                        },
                      })}
                      className={`w-full rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-teal-500 ${bgInput}`}
                    />
                  </div>
                  {errors.insuranceCardNumber && (
                    <p className="text-xs text-rose-500 mt-1">{errors.insuranceCardNumber.message}</p>
                  )}
                </div>
              )}
            </div>

            {/* CHECKBOX DE ATENDIMENTO PRIORITÁRIO */}
            <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${isDark ? 'bg-ink-950/60 border-gold-500/20' : 'bg-gold-400/10 border-gold-400/40'}`}>
              <div className="flex items-center gap-2.5">
                <Star className="w-4 h-4 text-gold-500 flex-shrink-0" />
                <div>
                  <label htmlFor="isPriority" className={`text-xs font-bold cursor-pointer block ${textTitle}`}>
                    Atendimento Prioritário / Preferencial
                  </label>
                  <p className="text-[11px] text-slate-400">
                    Idosos (60+), gestantes, lactantes, pessoas com deficiência ou autismo.
                  </p>
                </div>
              </div>
              <input
                id="isPriority"
                type="checkbox"
                {...register('isPriority')}
                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer accent-teal-600"
              />
            </div>

            <div>
              <label className={`block text-xs font-medium mb-1 ${textSub}`}>Observações Médicas (Opcional)</label>
              <div className="relative">
                <FileText className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                <textarea
                  placeholder="Relate sintomas anteriores..."
                  {...register('notes')}
                  className={`w-full rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-teal-500 h-20 ${bgInput}`}
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-teal-600 hover:bg-teal-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all shadow-md shadow-teal-600/20 active:scale-[0.99]"
          >
            {isSubmitting ? 'Confirmando...' : 'Confirmar Agendamento'}
          </button>
        </form>
      </div>
    </>
  );
};