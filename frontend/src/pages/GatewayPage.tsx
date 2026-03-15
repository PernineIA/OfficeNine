import { useState, useEffect } from 'react';
import { Radio, CheckCircle, XCircle, RefreshCw, Settings, Save, Eye, EyeOff } from 'lucide-react';
import {
  useGatewayHealth,
  useGatewaySessions,
  useGatewayAgents,
  useGatewayConfig,
  useUpdateGatewayConfig,
} from '@/hooks/useGateway';

export function GatewayPage() {
  const { data: health, isLoading: healthLoading, refetch: refetchHealth } = useGatewayHealth();
  const { data: sessions } = useGatewaySessions();
  const { data: gwAgents } = useGatewayAgents();
  const { data: config } = useGatewayConfig();
  const updateConfig = useUpdateGatewayConfig();

  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  // Sync form when config loads
  useEffect(() => {
    if (config) {
      setUrl(config.gateway_url);
      setToken(''); // never prefill the token
    }
  }, [config]);

  const handleSave = () => {
    const payload: { gateway_url?: string; gateway_token?: string } = {};
    payload.gateway_url = url;
    if (token) {
      payload.gateway_token = token;
    }
    updateConfig.mutate(payload);
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gateway</h1>
        <button
          onClick={() => refetchHealth()}
          className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Configuration card */}
      <div className="mb-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex items-center gap-3 mb-4">
          <Settings size={20} />
          <h2 className="text-lg font-semibold">Configuration</h2>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-[var(--color-text-muted)]">
              Gateway URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="wss://your-gateway.example.com/ws"
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[var(--color-text-muted)]">
              Gateway Token
              {config?.gateway_token_set && (
                <span className="ml-2 text-xs text-[var(--color-success)]">(set)</span>
              )}
            </label>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder={config?.gateway_token_set ? '••••••• (leave empty to keep current)' : 'Enter token'}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 pr-10 text-sm text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={updateConfig.isPending}
              className="flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              <Save size={14} />
              {updateConfig.isPending ? 'Saving…' : 'Save'}
            </button>
            {updateConfig.isSuccess && (
              <span className="text-sm text-[var(--color-success)]">Saved!</span>
            )}
            {updateConfig.isError && (
              <span className="text-sm text-[var(--color-danger)]">
                Error: {(updateConfig.error as Error).message}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Status card */}
      <div className="mb-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex items-center gap-3">
          <Radio size={20} />
          <h2 className="text-lg font-semibold">Connection Status</h2>
        </div>
        {healthLoading ? (
          <p className="mt-3 text-sm text-[var(--color-text-muted)]">Checking…</p>
        ) : health?.connected ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-[var(--color-success)]">
            <CheckCircle size={16} />
            Connected to OpenClaw Gateway
          </div>
        ) : (
          <div className="mt-3">
            <div className="flex items-center gap-2 text-sm text-[var(--color-danger)]">
              <XCircle size={16} />
              Disconnected
            </div>
            {health?.error && (
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">{health.error}</p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Sessions */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h3 className="mb-3 font-semibold">Sessions</h3>
          {sessions?.sessions && sessions.sessions.length > 0 ? (
            <div className="space-y-2">
              {sessions.sessions.map((s: Record<string, unknown>, i: number) => (
                <div
                  key={i}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm"
                >
                  <p className="font-medium">{String(s.key ?? s.id ?? `Session ${i + 1}`)}</p>
                  {s.label ? (
                    <p className="text-xs text-[var(--color-text-muted)]">{String(s.label)}</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--color-text-muted)]">No active sessions</p>
          )}
        </div>

        {/* Gateway agents */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h3 className="mb-3 font-semibold">Gateway Agents</h3>
          {gwAgents?.agents && gwAgents.agents.length > 0 ? (
            <div className="space-y-2">
              {gwAgents.agents.map((a: Record<string, unknown>, i: number) => (
                <div
                  key={i}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm"
                >
                  <p className="font-medium">{String(a.name ?? a.id ?? `Agent ${i + 1}`)}</p>
                  {a.model ? (
                    <p className="text-xs text-[var(--color-text-muted)]">{String(a.model)}</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--color-text-muted)]">No agents on gateway</p>
          )}
        </div>
      </div>
    </div>
  );
}
