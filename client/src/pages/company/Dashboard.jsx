import { useAuth } from '../../context/AppContext.jsx';
import { PMDashboard } from './PMPages.jsx';
import { SEDashboard } from './SEPages.jsx';
import { FinanceDashboard } from './FinancePages.jsx';
import { SupplierDashboard } from './SupplierPages.jsx';
import { ManagementDashboard } from './ManagementPages.jsx';
import { AdminDashboard } from './AdminPages.jsx';

// Each company role gets a specialised dashboard.
export default function Dashboard() {
  const { user } = useAuth();
  switch (user.role) {
    case 'project_manager': return <PMDashboard />;
    case 'software_engineer': return <SEDashboard />;
    case 'finance_officer': return <FinanceDashboard />;
    case 'supplier': return <SupplierDashboard />;
    case 'management': return <ManagementDashboard />;
    case 'administrator': return <AdminDashboard />;
    default: return null;
  }
}
