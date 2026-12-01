import { ScheduleSession } from '../types';
import { supabase, isSupabaseConfigured } from './supabase';

const getStorageKey = (personalId: string) => `garden_gold_private_schedule_v1_${personalId}`;
const getSyncedFlagKey = (personalId: string) => `garden_gold_private_schedule_synced_${personalId}`;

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

const insertIntoSupabaseSafe = async (sessions: ScheduleSession[]): Promise<boolean> => {
  if (!isSupabaseConfigured || !supabase || sessions.length === 0) return false;
  try {
    const { error } = await supabase.from('personal_schedules').upsert(sessions, { onConflict: 'id' });
    if (!error) return true;

    // Fallback caso a coluna opcional location ainda não exista na tabela
    const withoutLocation = sessions.map(({ location: _loc, ...rest }) => rest);
    const retry = await supabase.from('personal_schedules').upsert(withoutLocation, { onConflict: 'id' });
    return !retry.error;
  } catch {
    return false;
  }
};

export interface ScheduleLoadResult {
  sessions: ScheduleSession[];
  cloudSynced: boolean;
}

/**
 * Camada de persistência EXCLUSIVA e PRIVADA da Agenda do Personal Trainer.
 * Nenhuma tela administrativa importa ou consulta este módulo.
 * Usa Supabase (tabela personal_schedules) com migração automática de dados locais
 * e espelhamento em localStorage para carregamento rápido.
 */
export const scheduleStorage = {
  async list(personalId: string): Promise<ScheduleLoadResult> {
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

          const alreadySyncedBefore = localStorage.getItem(getSyncedFlagKey(personalId)) === 'true';

          // Se existem horários criados localmente antes da tabela existir na nuvem,
          // migra automaticamente para o Supabase em vez de apagá-los!
          if (!alreadySyncedBefore && localData.length > 0) {
            const cloudIds = new Set(normalized.map(s => s.id));
            const unsyncedLocal = localData.filter(s => !cloudIds.has(s.id));
            if (unsyncedLocal.length > 0) {
              await insertIntoSupabaseSafe(unsyncedLocal);
              const merged = [...normalized, ...unsyncedLocal];
              writeLocal(personalId, merged);
              localStorage.setItem(getSyncedFlagKey(personalId), 'true');
              return { sessions: merged, cloudSynced: true };
            }
          }

          writeLocal(personalId, normalized);
          localStorage.setItem(getSyncedFlagKey(personalId), 'true');
          return { sessions: normalized, cloudSynced: true };
        }
      } catch {
        // Fallback silencioso para localStorage se a tabela ainda não existir no Supabase
      }
    }

    return { sessions: localData, cloudSynced: false };
  },

  async createMany(personalId: string, sessions: ScheduleSession[]): Promise<ScheduleLoadResult> {
    const current = readLocal(personalId);
    const updated = [...current, ...sessions];
    writeLocal(personalId, updated);

    const synced = await insertIntoSupabaseSafe(sessions);
    if (synced) {
      localStorage.setItem(getSyncedFlagKey(personalId), 'true');
    }

    return { sessions: updated, cloudSynced: synced };
  },

  async update(personalId: string, session: ScheduleSession): Promise<ScheduleLoadResult> {
    const current = readLocal(personalId);
    const updated = current.map(s => (s.id === session.id ? session : s));
    writeLocal(personalId, updated);

    let synced = false;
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

        if (!error) {
          synced = true;
        } else {
          const { location: _loc, ...payloadWithoutLocation } = payload;
          const retry = await supabase
            .from('personal_schedules')
            .update(payloadWithoutLocation)
            .eq('id', session.id)
            .eq('personal_id', personalId);
          synced = !retry.error;
        }
      } catch {
        // Mantido no localStorage com segurança
      }
    }

    return { sessions: updated, cloudSynced: synced };
  },

  async remove(personalId: string, sessionId: string): Promise<ScheduleLoadResult> {
    const current = readLocal(personalId);
    const updated = current.filter(s => s.id !== sessionId);
    writeLocal(personalId, updated);

    let synced = false;
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase
          .from('personal_schedules')
          .delete()
          .eq('id', sessionId)
          .eq('personal_id', personalId);
        synced = !error;
      } catch {
        // Mantido no localStorage com segurança
      }
    }

    return { sessions: updated, cloudSynced: synced };
  }
};
