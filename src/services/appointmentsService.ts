import { supabase } from './supabaseClient';
import type { Appointment, Patient } from '../@types/health';

// Formato da linha como ela existe na tabela `appointments` do Supabase.
// O paciente inteiro (com endereço/filiação) fica guardado em uma coluna
// jsonb — evita ter que normalizar em várias tabelas para um app deste porte,
// mantendo data/status/médico como colunas de verdade para poder filtrar.
interface AppointmentRow {
  id: string;
  doctor_id: string;
  date: string;
  time_slot: string;
  status: Appointment['status'];
  notes: string | null;
  created_at: string;
  patient: Patient;
  ticket_number: string;
}

const rowToAppointment = (row: AppointmentRow): Appointment => ({
  id: row.id,
  doctorId: row.doctor_id,
  date: row.date,
  timeSlot: row.time_slot,
  status: row.status,
  notes: row.notes ?? undefined,
  createdAt: row.created_at,
  patient: row.patient,
  ticketNumber: row.ticket_number,
});

export const fetchAppointments = async (): Promise<Appointment[]> => {
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data as AppointmentRow[]).map(rowToAppointment);
};

export const insertAppointment = async (appointment: Appointment): Promise<void> => {
  const { error } = await supabase.from('appointments').insert({
    id: appointment.id,
    doctor_id: appointment.doctorId,
    date: appointment.date,
    time_slot: appointment.timeSlot,
    status: appointment.status,
    notes: appointment.notes ?? null,
    created_at: appointment.createdAt,
    patient: appointment.patient,
    ticket_number: appointment.ticketNumber,
  });

  if (error) throw error;
};

export const updateAppointmentStatus = async (
  appointmentId: string,
  status: Appointment['status']
): Promise<void> => {
  const { error } = await supabase.from('appointments').update({ status }).eq('id', appointmentId);
  if (error) throw error;
};

export const updateAppointmentCreatedAt = async (appointmentId: string, createdAt: string): Promise<void> => {
  const { error } = await supabase
    .from('appointments')
    .update({ created_at: createdAt })
    .eq('id', appointmentId);
  if (error) throw error;
};

export const updateAppointmentNotes = async (appointmentId: string, notes: string): Promise<void> => {
  const { error } = await supabase.from('appointments').update({ notes }).eq('id', appointmentId);
  if (error) throw error;
};

// Mantém o app em tempo real: qualquer criação/alteração feita em qualquer
// aba, computador ou dispositivo aparece aqui automaticamente (é isso que
// permite, por exemplo, o Painel de TV atualizar sozinho quando o médico
// muda o status de um paciente em outro aparelho).
export const subscribeToAppointments = (onChange: () => void) => {
  const channel = supabase
    .channel('appointments-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, onChange)
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};
