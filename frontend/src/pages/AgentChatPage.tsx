import { useRef, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Send, Bot, User } from 'lucide-react';
import { useAgent } from '@/hooks/useAgents';
import { useAgentChat, useSendAgentMessage } from '@/hooks/useChat';

export function AgentChatPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const { data: agent } = useAgent(agentId!);
  const { data: messages } = useAgentChat(agentId!);
  const sendMessage = useSendAgentMessage(agentId!);
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sendMessage.isPending]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sendMessage.isPending) return;
    setInput('');
    await sendMessage.mutateAsync({ content: trimmed });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-[var(--color-border)] pb-4">
        <Link
          to="/agents"
          className="rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
        >
          <ArrowLeft size={18} />
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary)]/20 text-[var(--color-primary)]">
            <Bot size={20} />
          </div>
          <div>
            <h1 className="text-lg font-semibold">{agent?.name ?? 'Chat'}</h1>
            <p className="text-xs text-[var(--color-text-muted)]">
              {agent?.model || 'No model'} · {agent?.status ?? ''}
            </p>
          </div>
        </div>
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
            {sendMessage.isPending && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/20 text-[var(--color-primary)]">
                  <Bot size={16} />
                </div>
                <div className="rounded-xl bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text-muted)]">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-[var(--color-text-muted)] [animation-delay:0ms]" />
                    <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-[var(--color-text-muted)] [animation-delay:150ms]" />
                    <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-[var(--color-text-muted)] [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2">
            <Bot size={48} className="text-[var(--color-text-muted)] opacity-30" />
            <p className="text-[var(--color-text-muted)]">
              Inicia una conversación con {agent?.name ?? 'el agente'}
            </p>
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="flex gap-3 border-t border-[var(--color-border)] pt-4">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu mensaje…"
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
