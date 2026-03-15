import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { useOffices, useCreateOffice, useDeleteOffice } from '@/hooks/useOffices';

export function OfficesPage() {
  const { data: offices, isLoading } = useOffices();
  const createOffice = useCreateOffice();
  const deleteOffice = useDeleteOffice();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createOffice.mutateAsync({ name: name.trim(), description: description.trim() });
    setName('');
    setDescription('');
    setShowCreate(false);
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Offices</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          <Plus size={16} />
          New Office
        </button>
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
          >
            <h2 className="mb-4 text-lg font-semibold">Create Office</h2>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Office name"
              className="mb-3 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-primary)]"
              autoFocus
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)"
              rows={3}
              className="mb-4 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-primary)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg px-4 py-2 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!name.trim() || createOffice.isPending}
                className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
              >
                {createOffice.isPending ? 'Creating…' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <p className="text-[var(--color-text-muted)]">Loading…</p>
      ) : offices && offices.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {offices.map((o) => (
            <div
              key={o.id}
              className="group relative rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-colors hover:bg-[var(--color-surface-hover)]"
            >
              <Link to={`/offices/${o.id}`} className="block">
                <h3 className="font-semibold">{o.name}</h3>
                <p className="mt-1 text-sm text-[var(--color-text-muted)] line-clamp-2">
                  {o.description || 'No description'}
                </p>
                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                  Created {new Date(o.created_at).toLocaleDateString()}
                </p>
              </Link>
              <button
                onClick={() => {
                  if (confirm('Delete this office?')) deleteOffice.mutate(o.id);
                }}
                className="absolute right-3 top-3 rounded p-1.5 text-[var(--color-text-muted)] opacity-0 transition-opacity hover:text-[var(--color-danger)] group-hover:opacity-100"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[var(--color-text-muted)]">No offices yet. Create one to get started.</p>
      )}
    </div>
  );
}
