import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Bot, ChevronDown, MessageCircle } from 'lucide-react';
import { useAgents, useCreateAgent, useDeleteAgent, useModels } from '@/hooks/useAgents';
import { useOffices } from '@/hooks/useOffices';
import { useGatewayAgents } from '@/hooks/useGateway';

export function AgentsPage() {
  const navigate = useNavigate();
  const { data: agents, isLoading } = useAgents();
  const createAgent = useCreateAgent();
  const deleteAgent = useDeleteAgent();
  const { data: models } = useModels();
  const { data: offices } = useOffices();
  const { data: gwAgents } = useGatewayAgents();

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [model, setModel] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [officeId, setOfficeId] = useState('');
  const [gatewaySessionKey, setGatewaySessionKey] = useState('');

  // Group models by provider
  const modelsByProvider = useMemo(() => {
    if (!models) return {};
    return models.reduce<Record<string, typeof models>>((acc, m) => {
      (acc[m.provider] ??= []).push(m);
      return acc;
    }, {});
  }, [models]);

  // Gateway agents – the RPC may return strings or objects with {id, name, …}
  const gwAgentsList: { id: string; name?: string }[] = (gwAgents?.agents ?? []).map(
    (a: unknown) => (typeof a === 'string' ? { id: a } : (a as { id: string; name?: string }))
  );

  const resetForm = () => {
    setName('');
    setDescription('');
    setModel('');
    setSystemPrompt('');
    setOfficeId('');
    setGatewaySessionKey('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !model) return;
    await createAgent.mutateAsync({
      name: name.trim(),
      description: description.trim(),
      model,
      system_prompt: systemPrompt.trim(),
      office_id: officeId || undefined,
    });
    resetForm();
    setShowCreate(false);
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Agents</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          <Plus size={16} />
          New Agent
        </button>
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
          >
            <h2 className="mb-5 text-lg font-semibold">Create Agent</h2>

            {/* Name */}
            <label className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
              Name <span className="text-[var(--color-danger)]">*</span>
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Agent name"
              className="mb-4 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-primary)]"
              autoFocus
            />

            {/* Model selector */}
            <label className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
              Model <span className="text-[var(--color-danger)]">*</span>
            </label>
            <div className="relative mb-4">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full appearance-none rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 pr-10 text-sm outline-none focus:border-[var(--color-primary)]"
              >
                <option value="">Select a model…</option>
                {Object.entries(modelsByProvider).map(([provider, providerModels]) => (
                  <optgroup key={provider} label={provider}>
                    {providerModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.id})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
              />
            </div>

            {/* Office selector */}
            {offices && offices.length > 0 && (
              <>
                <label className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                  Office
                </label>
                <div className="relative mb-4">
                  <select
                    value={officeId}
                    onChange={(e) => setOfficeId(e.target.value)}
                    className="w-full appearance-none rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 pr-10 text-sm outline-none focus:border-[var(--color-primary)]"
                  >
                    <option value="">No office (global)</option>
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
                  />
                </div>
              </>
            )}

            {/* Gateway Agent */}
            {gwAgentsList.length > 0 && (
              <>
                <label className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
                  Gateway Agent
                </label>
                <div className="relative mb-4">
                  <select
                    value={gatewaySessionKey}
                    onChange={(e) => setGatewaySessionKey(e.target.value)}
                    className="w-full appearance-none rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 pr-10 text-sm outline-none focus:border-[var(--color-primary)]"
                  >
                    <option value="">None</option>
                    {gwAgentsList.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name ?? a.id}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
                  />
                </div>
              </>
            )}

            {/* System Prompt */}
            <label className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
              System Prompt
            </label>
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Instructions for the agent…"
              rows={3}
              className="mb-3 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-primary)]"
            />

            {/* Description */}
            <label className="mb-1 block text-xs font-medium text-[var(--color-text-muted)]">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What this agent does…"
              rows={2}
              className="mb-5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-primary)]"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowCreate(false);
                }}
                className="rounded-lg px-4 py-2 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!name.trim() || !model || createAgent.isPending}
                className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
              >
                {createAgent.isPending ? 'Creating…' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <p className="text-[var(--color-text-muted)]">Loading…</p>
      ) : agents && agents.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {agents.map((a) => (
            <div
              key={a.id}
              className="group relative rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/20 text-[var(--color-primary)]">
                  <Bot size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold">{a.name}</h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {a.model || 'No model'} ·{' '}
                    <span
                      className={a.status === 'active' ? 'text-[var(--color-success)]' : ''}
                    >
                      {a.status}
                    </span>
                  </p>
                </div>
              </div>
              {a.description && (
                <p className="mt-3 text-sm text-[var(--color-text-muted)] line-clamp-3">
                  {a.description}
                </p>
              )}
              <div className="absolute right-3 top-3 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  onClick={() => navigate(`/agents/${a.id}/chat`)}
                  className="rounded p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"
                  title="Chat"
                >
                  <MessageCircle size={14} />
                </button>
                <button
                  onClick={() => {
                    if (confirm('Delete this agent?')) deleteAgent.mutate(a.id);
                  }}
                  className="rounded p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[var(--color-text-muted)]">No agents yet. Create one to get started.</p>
      )}
    </div>
  );
}
