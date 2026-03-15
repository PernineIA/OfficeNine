import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { GatewayStatus, GatewayConfig } from '@/types';

export function useGatewayHealth() {
  return useQuery<GatewayStatus>({
    queryKey: ['gateway', 'health'],
    queryFn: () => api.get('/gateway/health').then((r) => r.data),
    refetchInterval: 10000,
  });
}

export function useGatewaySessions() {
  return useQuery({
    queryKey: ['gateway', 'sessions'],
    queryFn: () => api.get('/gateway/sessions').then((r) => r.data),
  });
}

export function useGatewayAgents() {
  return useQuery({
    queryKey: ['gateway', 'agents'],
    queryFn: () => api.get('/gateway/agents').then((r) => r.data),
  });
}

export function useGatewayConfig() {
  return useQuery<GatewayConfig | null>({
    queryKey: ['gateway', 'config'],
    queryFn: () => api.get('/gateway/config').then((r) => r.data),
  });
}

export function useUpdateGatewayConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { gateway_url?: string; gateway_token?: string }) =>
      api.put('/gateway/config', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['gateway'] });
    },
  });
}
