export interface Agent {
  id: string;
  name: string;
  description: string;
  system_prompt: string;
  model: string;
  status: string;
  avatar_url: string;
  office_id: string | null;
  gateway_session_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface Office {
  id: string;
  name: string;
  description: string;
  icon: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface OfficeWithAgents extends Office {
  agents: Agent[];
}

export interface ChatMessage {
  id: string;
  office_id: string;
  agent_id: string | null;
  role: 'user' | 'assistant' | 'system';
  content: string;
  session_key: string;
  created_at: string;
}

export interface GatewayStatus {
  connected: boolean;
  error?: string;
  gateway?: unknown;
}

export interface GatewayConfig {
  id: string;
  gateway_url: string;
  gateway_token_set: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
