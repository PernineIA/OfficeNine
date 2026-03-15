import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MessageSquare, Plus, Bot, Trash2 } from 'lucide-react';
import { useOffice } from '@/hooks/useOffices';
import { useAgents, useAssignAgentToOffice, useUnassignAgentFromOffice } from '@/hooks/useAgents';

export function OfficePage() {
  const { officeId } = useParams<{ officeId: string }>();
  const { data: office, isLoading } = useOffice(officeId!);
  const { data: allAgents = [] } = useAgents();
  const assignAgent = useAssignAgentToOffice();
  const unassignAgent = useUnassignAgentFromOffice();
  const [showAdd, setShowAdd] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState('');

  // Agentes disponibles: sin oficina asignada
  const availableAgents = allAgents.filter((a) => !a.office_id);

  const handleAddAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgentId) return;
    await assignAgent.mutateAsync({ agentId: selectedAgentId, officeId: officeId! });
    setSelectedAgentId('');
    setShowAdd(false);
  };

  if (isLoading) return <p className="text-[var(--color-text-muted)]">Loading…</p>;
  if (!office) return <p className="text-[var(--color-danger)]">Office not found</p>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{office.name}</h1>
          {office.description && (
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">{office.description}</p>
          )}
        </div>
        <Link
          to={`/offices/${officeId}/chat`}
          className="flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          <MessageSquare size={16} />
          Open Chat
        </Link>
      </div>

      {/* Agents section */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Agents</h2>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
        >
          <Plus size={14} />
          Add Agent
        </button>
      </div>

      {/* Add agent modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <form
            onSubmit={handleAddAgent}
            className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
          >
            <h2 className="mb-4 text-lg font-semibold">Añadir agente a la oficina</h2>
            {availableAgents.length > 0 ? (
              <>
                <p className="mb-3 text-sm text-[var(--color-text-muted)]">
                  Selecciona un agente existente para asignarlo a esta oficina.
                </p>
                <select
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="mb-4 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-primary)]"
                  autoFocus
                >
                  <option value="">— Seleccionar agente —</option>
                  {availableAgents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} {a.model ? `(${a.model})` : ''}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <p className="mb-4 text-sm text-[var(--color-text-muted)]">
                No hay agentes disponibles. Crea uno primero en la sección{' '}
                <Link to="/agents" className="text-[var(--color-primary)] underline">Agents</Link>.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setShowAdd(false); setSelectedAgentId(''); }}
                className="rounded-lg px-4 py-2 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!selectedAgentId || assignAgent.isPending}
                className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
              >
                {assignAgent.isPending ? 'Asignando…' : 'Añadir'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Agent list */}
      {office.agents.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {office.agents.map((a) => (
            <div
              key={a.id}
              className="group relative flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
            >
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/20 text-[var(--color-primary)]">
                <Bot size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-medium">{a.name}</h3>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {a.model || 'No model set'} ·{' '}
                  <span
                    className={a.status === 'active' ? 'text-[var(--color-success)]' : 'text-[var(--color-text-muted)]'}
                  >
                    {a.status}
                  </span>
                </p>
                {a.description && (
                  <p className="mt-1 text-sm text-[var(--color-text-muted)] line-clamp-2">
                    {a.description}
                  </p>
                )}
              </div>
              <button
                onClick={() => {
                  if (confirm('¿Quitar este agente de la oficina?')) unassignAgent.mutate(a.id);
                }}
                title="Quitar de la oficina"
                className="rounded p-1.5 text-[var(--color-text-muted)] opacity-0 transition-opacity hover:text-[var(--color-danger)] group-hover:opacity-100"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--color-text-muted)]">No agents in this office yet.</p>
      )}
    </div>
  );
}
