import { ApiError, sendConfirmation } from '../../api/client';
import type { AcceptedConfirmation, ConfirmationStatus } from '../../api/types';

/** Slice B: synchronous lock, asynchronous acknowledgement, no raw errors or positions. */
export function createConfirmationActions(pharmacyId: number, onAccepted?: (report: AcceptedConfirmation) => void,
  send = sendConfirmation) {
  let state: { sending: ConfirmationStatus | null; notice: string | null; error: string | null } = {
    sending: null, notice: null, error: null,
  };
  let locked = false, version = 0, disposed = false;
  let controller: AbortController | null = null;
  const listeners = new Set<() => void>();
  const publish = (next: typeof state) => { state = next; listeners.forEach(listener => listener()); };
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    activate() { disposed = false; },
    async send(status: ConfirmationStatus) {
      if (locked || disposed) return false;
      locked = true;
      const current = ++version;
      controller = new AbortController();
      publish({ sending: status, notice: null, error: null });
      try {
        const response = await send(pharmacyId, status, controller.signal);
        if (current !== version || disposed) return false;
        publish({ sending: null, notice: 'Signalement transmis. Il sera pris en compte après traitement.', error: null });
        // A UI callback failure must never turn an accepted report into a failed POST.
        try { onAccepted?.({ pharmacy_id: pharmacyId, event_id: response.event_id, status: response.status }); }
        catch { publish({ sending: null, notice: 'Signalement transmis. Actualisez les résultats.', error: null }); }
        return true;
      } catch (reason) {
        if (current !== version || disposed) return false;
        publish({ sending: null, notice: null, error: reason instanceof ApiError ? reason.message : 'Le signalement n’a pas pu être envoyé.' });
        return false;
      } finally {
        if (current === version) { locked = false; controller = null; }
      }
    },
    dispose() {
      disposed = true; version++; locked = false;
      controller?.abort(); controller = null;
      state = { sending: null, notice: null, error: null };
      listeners.clear();
    },
  };
}
