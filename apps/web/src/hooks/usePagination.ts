import { useState, useCallback } from 'react';

interface PaginationState {
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export function usePagination(defaults?: Partial<PaginationState>) {
  const [pagination, setPagination] = useState<PaginationState>({
    page: 1,
    limit: 20,
    sortBy: 'createdAt',
    sortOrder: 'desc',
    ...defaults,
  });

  const setPage = useCallback((page: number) => setPagination((p) => ({ ...p, page })), []);
  const setLimit = useCallback((limit: number) => setPagination((p) => ({ ...p, limit, page: 1 })), []);
  const setSort = useCallback(
    (sortBy: string, sortOrder: 'asc' | 'desc') => setPagination((p) => ({ ...p, sortBy, sortOrder })),
    [],
  );

  return { ...pagination, setPage, setLimit, setSort };
}
