import { ScheduleSession } from '../types';
import { supabase, isSupabaseConfigured } from './supabase';

const getStorageKey = (personalId: string) => `garden_gold_private_schedule_v1_${personalId}`;

const readLocal = (personalId: string): ScheduleSession[] => {
  try {
    const raw = localStorage.getItem(getStorageKey(personalId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeLocal = (personalId: string, sessions: ScheduleSession[]) => {
  try {
    localStorage.setItem(getStorageKey(personalId), JSON.stringify(sessions));
  } catch (err) {
    console.error('Erro ao salvar agenda localmente:', err);
  }
};

/**
 * Camada de persistência EXCLUSIVA e PRIVADA da Agenda do Personal Trainer.
 * Nenhuma tela administrativa importa ou consulta este módulo.
 * Usa Supabase (quando a tabela personal_schedules existir) com espelhamento instantâneo em localStorage.
 */
export const scheduleStorage = {
  async list(personalId: string): Promise<ScheduleSession[]> {
    const localData = readLocal(personalId);

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('personal_schedules')
          .select('*')
          .eq('personal_id', personalId)
          .order('start_time', { ascending: true });

        if (!error && Array.isArray(data)) {
          const normalized = data.map((row: any) => ({
            ...row,
            completed_dates: Array.isArray(row.completed_dates) ? row.completed_dates : [],
            missed_dates: Array.isArray(row.missed_dates) ? row.missed_dates : []
          })) as ScheduleSession[];
          writeLocal(personalId, normalized);
          return normalized;
        }
      } catch {
        // Fallback silencioso para localStorage se a tabela ainda não existir no Supabase
      }
    }

    return localData;
  },

  async createMany(personalId: string, sessions: ScheduleSession[]): Promise<ScheduleSession[]> {
    const current = readLocal(personalId);
    const updated = [...current, ...sessions];
    writeLocal(personalId, updated);

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('personal_schedules').insert(sessions);
        if (error) {
          // Fallback caso a coluna opcional location ainda não tenha sido adicionada na tabela
          const withoutLocation = sessions.map(({ location: _loc, ...rest }) => rest);
          await supabase.from('personal_schedules').insert(withoutLocation);
        }
      } catch {
        // Mantido no localStorage com segurança
      }
    }

    return updated;
  },

  async update(personalId: string, session: ScheduleSession): Promise<ScheduleSession[]> {
    const current = readLocal(personalId);
    const updated = current.map(s => (s.id === session.id ? session : s));
    writeLocal(personalId, updated);

    if (isSupabaseConfigured && supabase) {
      const payload = {
        student_id: session.student_id || null,
        student_name: session.student_name,
        student_phone: session.student_phone || null,
        day_of_week: session.day_of_week,
        start_time: session.start_time,
        duration_minutes: session.duration_minutes,
        is_recurring: session.is_recurring,
        specific_date: session.specific_date || null,
        location: session.location || null,
        notes: session.notes || null,
        color: session.color,
        completed_dates: session.completed_dates || [],
        missed_dates: session.missed_dates || []
      };
      try {
        const { error } = await supabase
          .from('personal_schedules')
          .update(payload)
          .eq('id', session.id)
          .eq('personal_id', personalId);
        if (error) {
          const { location: _loc, ...payloadWithoutLocation } = payload;
          await supabase
            .from('personal_schedules')
            .update(payloadWithoutLocation)
            .eq('id', session.id)
            .eq('personal_id', personalId);
        }
      } catch {
        // Mantido no localStorage com segurança
      }
    }

    return updated;
  },

  async remove(personalId: string, sessionId: string): Promise<ScheduleSession[]> {
    const current = readLocal(personalId);
    const updated = current.filter(s => s.id !== sessionId);
    writeLocal(personalId, updated);

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase
          .from('personal_schedules')
          .delete()
          .eq('id', sessionId)
          .eq('personal_id', personalId);
      } catch {
        // Mantido no localStorage com segurança
      }
    }

    return updated;
  }
};
