import { supabase } from './supabaseClient';
import type { Doctor } from '../@types/health';

// A tabela `doctors` no banco já usa exatamente os mesmos nomes de coluna
// do tipo `Doctor` (id, name, specialty, room), então não é necessário
// nenhum mapeamento como o que existe em `appointmentsService`.
export const fetchDoctors = async (): Promise<Doctor[]> => {
  const { data, error } = await supabase.from('doctors').select('*').order('name', { ascending: true });

  if (error) throw error;
  return data as Doctor[];
};
