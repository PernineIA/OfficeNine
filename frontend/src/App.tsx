import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MainLayout } from '@/layouts/MainLayout';
import { Dashboard } from '@/pages/Dashboard';
import { OfficesPage } from '@/pages/OfficesPage';
import { OfficePage } from '@/pages/OfficePage';
import { AgentsPage } from '@/pages/AgentsPage';
import { AgentChatPage } from '@/pages/AgentChatPage';
import { ChatPage } from '@/pages/ChatPage';
import { GatewayPage } from '@/pages/GatewayPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/*" element={<MainLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="offices" element={<OfficesPage />} />
            <Route path="offices/:officeId" element={<OfficePage />} />
            <Route path="offices/:officeId/chat" element={<ChatPage />} />
            <Route path="agents" element={<AgentsPage />} />
            <Route path="agents/:agentId/chat" element={<AgentChatPage />} />
            <Route path="gateway" element={<GatewayPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
