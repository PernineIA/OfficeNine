import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Agent } from '@/types';

export interface AIModel {
  id: string;
  name: string;
  provider: string;
}

export function useModels() {
  return useQuery<AIModel[]>({
    queryKey: ['models'],
    queryFn: () => api.get('/agents/models').then((r) => r.data.models),
    staleTime: 1000 * 60 * 30, // 30 min cache
  });
}

export function useAgents(officeId?: string) {
  return useQuery<Agent[]>({
    queryKey: ['agents', officeId ?? 'all'],
    queryFn: () => {
      const params = officeId ? { office_id: officeId } : {};
      return api.get('/agents', { params }).then((r) => r.data);
    },
  });
}

export function useAgent(id: string) {
  return useQuery<Agent>({
    queryKey: ['agents', 'detail', id],
    queryFn: () => api.get(`/agents/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useCreateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      name: string;
      description?: string;
      system_prompt?: string;
      model?: string;
      office_id?: string;
    }) => api.post('/agents', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agents'] }),
  });
}

export function useUpdateAgent(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Agent>) =>
      api.patch(`/agents/${id}`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      qc.invalidateQueries({ queryKey: ['agents', 'detail', id] });
    },
  });
}

export function useDeleteAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/agents/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      qc.invalidateQueries({ queryKey: ['offices'] });
    },
  });
}

export function useAssignAgentToOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ agentId, officeId }: { agentId: string; officeId: string }) =>
      api.patch(`/agents/${agentId}`, { office_id: officeId }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      qc.invalidateQueries({ queryKey: ['offices'] });
    },
  });
}

export function useUnassignAgentFromOffice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (agentId: string) =>
      api.patch(`/agents/${agentId}`, { office_id: null }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      qc.invalidateQueries({ queryKey: ['offices'] });
    },
  });
}
