import type { Appointment } from '../@types/health';

export const generateTimeSlots = (
  date: string,
  doctorId: string,
  appointments: Appointment[]
) => {
  const times = [
    '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
    '11:00', '11:30', '13:00', '13:30', '14:00', '14:30',
    '15:00', '15:30', '16:00', '16:30'
  ];

  return times.map((time) => {
    const isBooked = appointments.some(
      (app) =>
        app.doctorId === doctorId &&
        app.date === date &&
        app.timeSlot === time &&
        app.status !== 'CANCELADO'
    );

    return {
      time,
      isAvailable: !isBooked,
    };
  });
};

export const formatDateToBR = (dateString: string) => {
  if (!dateString) return '';
  const [year, month, day] = dateString.split('-');
  return `${day}/${month}/${year}`;
};

export const generateTicketNumber = (date: string, appointments: Appointment[], isPriority: boolean = false) => {
  // Usa o maior número já emitido no dia (não a contagem de itens), para não
  // gerar senhas duplicadas caso uma consulta seja removida/filtrada da lista.
  const sameDayAppointments = appointments.filter((app) => app.date === date);

  const highestSequence = sameDayAppointments.reduce((max, app) => {
    const digits = app.ticketNumber?.replace(/\D/g, '') || '0';
    const value = parseInt(digits, 10);
    return Number.isNaN(value) ? max : Math.max(max, value);
  }, 0);

  const sequence = String(highestSequence + 1).padStart(3, '0');

  return isPriority ? `P-${sequence}` : sequence;
};