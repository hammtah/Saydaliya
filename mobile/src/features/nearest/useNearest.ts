import { useContext, useSyncExternalStore } from 'react';

import { DEMO_POSITION, SearchContext } from './SearchProvider';

export function useNearest() {
  const session = useContext(SearchContext);
  if (!session) throw new Error('useNearest doit être utilisé dans SearchProvider.');
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  return { state, search: session.search, position: DEMO_POSITION };
}
