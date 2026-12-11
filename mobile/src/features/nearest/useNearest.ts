import { useContext, useSyncExternalStore } from 'react';

import { SearchContext } from './SearchProvider';

export function useNearest() {
  const session = useContext(SearchContext);
  if (!session) throw new Error('useNearest doit être utilisé dans SearchProvider.');
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  return { state, search: session.search, searchDemo: session.searchDemo,
    setFilter: session.setFilter,
    selectPharmacy: session.selectPharmacy, acceptedConfirmation: session.acceptedConfirmation,
    retry: session.retry, retryRoute: session.retryRoute, openSettings: session.openSettings };
}
