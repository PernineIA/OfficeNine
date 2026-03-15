import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Office, OfficeWithAgents } from '@/types';

export function useOffices() {
  return useQuery<Office[]>({
    queryKey: ['offices'],
    queryFn: () => api.get('/offices').then((r) => r.data),
  });
}

export function useOffice(id: string) {
  return useQuery<OfficeWithAgents>({
    queryKey: ['offices', id],
    queryFn: () => api.get(`/offices/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useCreateOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; description?: string; icon?: string }) =>
      api.post('/offices', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['offices'] }),
  });
}

export function useUpdateOffice(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Office>) =>
      api.patch(`/offices/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offices'] });
      qc.invalidateQueries({ queryKey: ['offices', id] });
    },
  });
}

export function useDeleteOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/offices/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['offices'] }),
  });
}
