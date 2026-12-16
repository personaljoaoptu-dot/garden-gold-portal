import { ScheduleSession } from '../types';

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

const pushManyToApi = async (sessions: ScheduleSession[]): Promise<boolean> => {
  if (sessions.length === 0) return true;
  try {
    const res = await fetch('/api/schedules', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessions })
    });
    return res.ok;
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
 * Comunica com /api/schedules (autenticada via sessão HttpOnly do próprio personal)
 * com espelhamento em localStorage para carregamento rápido.
 */
export const scheduleStorage = {
  async list(personalId: string): Promise<ScheduleLoadResult> {
    const localData = readLocal(personalId);

    try {
      const res = await fetch('/api/schedules', {
        method: 'GET',
        credentials: 'include'
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success && Array.isArray(data.sessions)) {
        const normalized = data.sessions as ScheduleSession[];
        const alreadySyncedBefore = localStorage.getItem(getSyncedFlagKey(personalId)) === 'true';

        if (!alreadySyncedBefore && localData.length > 0) {
          const cloudIds = new Set(normalized.map(s => s.id));
          const unsyncedLocal = localData.filter(s => !cloudIds.has(s.id));
          if (unsyncedLocal.length > 0) {
            await pushManyToApi(unsyncedLocal);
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
      // Fallback para cache local quando offline
    }

    return { sessions: localData, cloudSynced: false };
  },

  async createMany(personalId: string, sessions: ScheduleSession[]): Promise<ScheduleLoadResult> {
    const current = readLocal(personalId);
    const updated = [...current, ...sessions];
    writeLocal(personalId, updated);

    const synced = await pushManyToApi(sessions);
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
    try {
      const res = await fetch('/api/schedules', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(session)
      });
      synced = res.ok;
    } catch {
      // Mantido no localStorage com segurança
    }

    return { sessions: updated, cloudSynced: synced };
  },

  async remove(personalId: string, sessionId: string): Promise<ScheduleLoadResult> {
    const current = readLocal(personalId);
    const updated = current.filter(s => s.id !== sessionId);
    writeLocal(personalId, updated);

    let synced = false;
    try {
      const res = await fetch(`/api/schedules?id=${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      synced = res.ok;
    } catch {
      // Mantido no localStorage com segurança
    }

    return { sessions: updated, cloudSynced: synced };
  }
};
