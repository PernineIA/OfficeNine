import { useRef, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Send, Bot, User } from 'lucide-react';
import { useOffice } from '@/hooks/useOffices';
import { useChat, useSendMessage } from '@/hooks/useChat';

export function ChatPage() {
  const { officeId } = useParams<{ officeId: string }>();
  const { data: office } = useOffice(officeId!);
  const { data: messages } = useChat(officeId!);
  const sendMessage = useSendMessage(officeId!);
  const [input, setInput] = useState('');
  const [selectedAgent, setSelectedAgent] = useState<string>('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // Map agent IDs to names for display
  const agentMap = new Map(
    (office?.agents ?? []).map((a) => [a.id, a.name])
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sendMessage.isPending) return;
    setInput('');
    await sendMessage.mutateAsync({
      content: trimmed,
      agent_id: selectedAgent || undefined,
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-[var(--color-border)] pb-4">
        <Link
          to={`/offices/${officeId}`}
          className="rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-lg font-semibold">{office?.name ?? 'Chat'}</h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            {office?.agents.length ?? 0} agents
          </p>
        </div>
        {/* Agent selector */}
        {office?.agents && office.agents.length > 0 && (
          <select
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="ml-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm outline-none"
          >
            <option value="">All agents</option>
            {office.agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-auto py-4">
        {messages && messages.length > 0 ? (
          <div className="space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}
              >
                {m.role !== 'user' && (
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/20 text-[var(--color-primary)]">
                    <Bot size={16} />
                  </div>
                )}
                <div
                  className={`max-w-[70%] rounded-xl px-4 py-2.5 text-sm ${
                    m.role === 'user'
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'bg-[var(--color-surface)] text-[var(--color-text)]'
                  }`}
                >
                  {m.role !== 'user' && m.agent_id && agentMap.get(m.agent_id) && (
                    <p className="mb-1 text-xs font-semibold text-[var(--color-primary)]">
                      {agentMap.get(m.agent_id)}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  <p className="mt-1 text-xs opacity-60">
                    {new Date(m.created_at).toLocaleTimeString()}
                  </p>
                </div>
                {m.role === 'user' && (
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-hover)]">
                    <User size={16} />
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center">
            <p className="text-[var(--color-text-muted)]">
              No messages yet. Start the conversation!
            </p>
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="flex gap-3 border-t border-[var(--color-border)] pt-4">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message…"
          className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
          disabled={sendMessage.isPending}
        />
        <button
          type="submit"
          disabled={!input.trim() || sendMessage.isPending}
          className="rounded-lg bg-[var(--color-primary)] px-4 py-3 text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
