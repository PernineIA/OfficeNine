import { Building2, Bot, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useOffices } from '@/hooks/useOffices';
import { useAgents } from '@/hooks/useAgents';
import { useGatewayHealth } from '@/hooks/useGateway';

export function Dashboard() {
  const { data: offices } = useOffices();
  const { data: agents } = useAgents();
  const { data: gateway } = useGatewayHealth();

  const stats = [
    {
      label: 'Offices',
      value: offices?.length ?? '—',
      icon: Building2,
      to: '/offices',
      color: 'var(--color-primary)',
    },
    {
      label: 'Agents',
      value: agents?.length ?? '—',
      icon: Bot,
      to: '/agents',
      color: 'var(--color-success)',
    },
    {
      label: 'Gateway',
      value: gateway?.connected ? 'Online' : 'Offline',
      icon: Radio,
      to: '/gateway',
      color: gateway?.connected ? 'var(--color-success)' : 'var(--color-danger)',
    },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {stats.map((s) => (
          <Link
            key={s.label}
            to={s.to}
            className="flex items-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-colors hover:bg-[var(--color-surface-hover)]"
          >
            <div
              className="flex h-11 w-11 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${s.color}20`, color: s.color }}
            >
              <s.icon size={22} />
            </div>
            <div>
              <p className="text-sm text-[var(--color-text-muted)]">{s.label}</p>
              <p className="text-xl font-semibold">{s.value}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Recent offices */}
      <h2 className="mb-3 mt-8 text-lg font-semibold">Recent Offices</h2>
      {offices && offices.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {offices.slice(0, 6).map((o) => (
            <Link
              key={o.id}
              to={`/offices/${o.id}`}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-colors hover:bg-[var(--color-surface-hover)]"
            >
              <h3 className="font-medium">{o.name}</h3>
              <p className="mt-1 text-sm text-[var(--color-text-muted)] line-clamp-2">
                {o.description || 'No description'}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--color-text-muted)]">
          No offices yet.{' '}
          <Link to="/offices" className="text-[var(--color-primary)] hover:underline">
            Create one
          </Link>
        </p>
      )}
    </div>
  );
}
