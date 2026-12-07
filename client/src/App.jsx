import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AppContext.jsx';
import Layout from './components/Layout.jsx';
import { Loader } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import { ClientOverview, ClientProjects, ClientReports } from './pages/client/ClientPages.jsx';
import ClientProjectDetail from './pages/client/ClientProjectDetail.jsx';
import NewRequest from './pages/client/NewRequest.jsx';
import { ClientBilling, ClientMeetings } from './pages/client/ClientBilling.jsx';
import ReportView from './pages/shared/ReportView.jsx';
import Dashboard from './pages/company/Dashboard.jsx';
import ProjectsPage from './pages/company/Projects.jsx';
import Workspace from './pages/company/Workspace.jsx';
import { ChangeRequestsPage, MeetingsPage, TeamsPage, FeedbackPage } from './pages/company/PMPages.jsx';
import { PaymentsPage, InvoicesPage, SupplierLedgerPage } from './pages/company/FinancePages.jsx';
import { DeliveriesPage, StatementsPage } from './pages/company/SupplierPages.jsx';
import { ReportsPage } from './pages/company/ManagementPages.jsx';
import { UsersPage, SupplierApprovalsPage, PermissionsPage, SettingsPage, ActivityPage } from './pages/company/AdminPages.jsx';

function Guard({ area, children }) {
  const { user, ready } = useAuth();
  if (!ready) return <Loader text="Restoring session…" />;
  if (!user) return <Navigate to="/login" replace />;
  const isClient = user.role === 'client';
  if (area === 'portal' && !isClient) return <Navigate to="/app" replace />;
  if (area === 'app' && isClient) return <Navigate to="/portal" replace />;
  return children;
}

function Home() {
  const { user, ready } = useAuth();
  if (!ready) return <Loader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'client' ? '/portal' : '/app'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/portal" element={<Guard area="portal"><Layout /></Guard>}>
        <Route index element={<ClientOverview />} />
        <Route path="projects" element={<ClientProjects />} />
        <Route path="projects/:id" element={<ClientProjectDetail />} />
        <Route path="new-request" element={<NewRequest />} />
        <Route path="billing" element={<ClientBilling />} />
        <Route path="meetings" element={<ClientMeetings />} />
        <Route path="reports" element={<ClientReports />} />
        <Route path="reports/:id" element={<ReportView />} />
      </Route>

      <Route path="/app" element={<Guard area="app"><Layout /></Guard>}>
        <Route index element={<Dashboard />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:id" element={<Workspace />} />
        <Route path="change-requests" element={<ChangeRequestsPage />} />
        <Route path="meetings" element={<MeetingsPage />} />
        <Route path="teams" element={<TeamsPage />} />
        <Route path="feedback" element={<FeedbackPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="supplier-ledger" element={<SupplierLedgerPage />} />
        <Route path="deliveries" element={<DeliveriesPage />} />
        <Route path="statements" element={<StatementsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="reports/:id" element={<ReportView />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="supplier-approvals" element={<SupplierApprovalsPage />} />
        <Route path="permissions" element={<PermissionsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="activity" element={<ActivityPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
