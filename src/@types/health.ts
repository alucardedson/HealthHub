export type AppointmentStatus = 'AGUARDANDO' | 'EM_ATENDIMENTO' | 'CONCLUIDO' | 'CANCELADO';

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  room: string;
}

export interface PatientAddress {
  cep?: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
}

export interface PatientParents {
  motherName: string;
  fatherName?: string;
}

export interface Patient {
  id: string;
  name: string;
  cpf: string;
  email: string;
  phone: string;
  paymentType: 'PARTICULAR' | 'CONVENIO';
  insuranceCardNumber?: string;
  isPriority?: boolean;
  parents?: PatientParents;
  address?: PatientAddress;
}

export interface Appointment {
  id: string;
  doctorId: string;
  date: string;
  timeSlot: string;
  status: AppointmentStatus;
  notes?: string;
  createdAt: string;
  patient: Patient;
  ticketNumber: string;
}