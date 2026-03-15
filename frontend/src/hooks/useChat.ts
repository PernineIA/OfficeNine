import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { ChatMessage } from '@/types';

export function useChat(officeId: string) {
  return useQuery<ChatMessage[]>({
    queryKey: ['chat', officeId],
    queryFn: () => api.get(`/offices/${officeId}/chat?limit=100`).then((r) => r.data),
    enabled: !!officeId,
    refetchInterval: 3000,
  });
}

export function useSendMessage(officeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { content: string; agent_id?: string }) =>
      api.post(`/offices/${officeId}/chat`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['chat', officeId] }),
  });
}

export function useGatewayHistory(officeId: string, agentId?: string) {
  return useQuery({
    queryKey: ['gateway-history', officeId, agentId],
    queryFn: () => {
      const params = agentId ? { agent_id: agentId } : {};
      return api.get(`/offices/${officeId}/chat/history`, { params }).then((r) => r.data);
    },
    enabled: !!officeId,
  });
}

// ── Agent direct chat ─────────────────────────────────

export function useAgentChat(agentId: string) {
  return useQuery<ChatMessage[]>({
    queryKey: ['agent-chat', agentId],
    queryFn: () => api.get(`/agents/${agentId}/chat?limit=100`).then((r) => r.data),
    enabled: !!agentId,
    refetchInterval: 3000,
  });
}

export function useSendAgentMessage(agentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { content: string }) =>
      api.post(`/agents/${agentId}/chat`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agent-chat', agentId] }),
  });
}
