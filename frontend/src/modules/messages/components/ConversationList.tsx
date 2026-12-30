import { Plus, MagnifyingGlass, ChatCircleText } from '@phosphor-icons/react';
import { useState } from 'react';
import type { Conversation } from '../api/messages.api';
import useOnlineUsers from '../hooks/useOnlineUsers';
import ConversationItem from './ConversationItem';
import NoHaCargado from '@/modules/consultas/components/NoHaCargado';

interface Props {
  conversations: Conversation[];
  activeId: number | null;
  onSelect: (id: number) => void;
  onNewChat: () => void;
  loading: boolean;
  /** Por qué no se han podido cargar; null si la última carga fue bien. */
  fallo?: string | null;
  onReintentar?: () => void;
}

export default function ConversationList({ conversations, activeId, onSelect, onNewChat, loading, fallo = null, onReintentar }: Props) {
  const [search, setSearch] = useState('');
  const onlineUsers = useOnlineUsers();

  const filtered = search
    ? conversations.filter(c => c.other_user?.nombre?.toLowerCase().includes(search.toLowerCase()))
    : conversations;

  return (
    <div className="flex flex-col h-full">
      <div className="flex h-[52px] items-center justify-between border-b border-border/60 px-4">
        <h2 className="text-base font-semibold">Chats</h2>
        <button
          onClick={onNewChat}
          title="Nueva conversación"
          aria-label="Nueva conversación"
          className="flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Plus size={16} weight="bold" />
        </button>
      </div>

      <div className="border-b border-border/60 px-4 py-2.5">
        <div className="relative">
          <MagnifyingGlass size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar o iniciar un chat"
            className="h-8 w-full rounded-[7px] border border-border bg-card pl-8 pr-2.5 text-sm placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading && conversations.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
            <p className="mt-3 text-sm">Cargando chats...</p>
          </div>
        )}
        {!loading && fallo && conversations.length === 0 && (
          <NoHaCargado titulo="No se han podido cargar los chats" motivo={fallo} onReintentar={() => onReintentar?.()} />
        )}
        {!loading && !(fallo && conversations.length === 0) && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <ChatCircleText size={32} weight="thin" aria-hidden="true" />
            <p className="mt-2 text-sm">{search ? 'Sin resultados' : 'Sin conversaciones'}</p>
            {!search && (
              <button onClick={onNewChat} className="mt-2 text-sm font-medium text-primary hover:underline">
                Iniciar una conversación
              </button>
            )}
          </div>
        )}
        {filtered.map(c => (
          <ConversationItem
            key={c.id}
            conversation={c}
            active={c.id === activeId}
            isOnline={c.other_user ? onlineUsers.has(c.other_user.id) : false}
            onClick={() => onSelect(c.id)}
          />
        ))}
      </div>
    </div>
  );
}
