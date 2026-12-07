export const ROLE_LABELS = {
  client: 'Client',
  project_manager: 'Project Manager',
  software_engineer: 'Software Engineer',
  finance_officer: 'Finance Officer',
  management: 'Management',
  administrator: 'Administrator',
  supplier: 'Supplier',
};

export const EMPLOYEE_ROLES = ['project_manager', 'software_engineer', 'finance_officer', 'management', 'administrator'];

// Role-Based Access Control: every protected API route checks one of these keys.
export const PERMISSIONS = [
  { key: 'project.request', label: 'Submit project requests', group: 'Projects' },
  { key: 'project.view_own', label: 'View own projects', group: 'Projects' },
  { key: 'project.view_all', label: 'View all projects', group: 'Projects' },
  { key: 'project.manage', label: 'Manage projects (proposal, team, schedule)', group: 'Projects' },
  { key: 'workspace.access', label: 'Access shared project workspace', group: 'Projects' },
  { key: 'proposal.respond', label: 'Approve / reject proposals & accept product', group: 'Projects' },
  { key: 'task.manage', label: 'Create & assign tasks, verify milestones', group: 'Delivery' },
  { key: 'task.update', label: 'Update assigned task progress', group: 'Delivery' },
  { key: 'issue.report', label: 'Report task issues', group: 'Delivery' },
  { key: 'team.manage', label: 'Manage teams', group: 'Delivery' },
  { key: 'cr.create', label: 'Create change requests', group: 'Change Control' },
  { key: 'cr.evaluate', label: 'Evaluate change requests', group: 'Change Control' },
  { key: 'cr.approve', label: 'Approve paid change requests', group: 'Change Control' },
  { key: 'meeting.request', label: 'Request meetings', group: 'Communication' },
  { key: 'meeting.manage', label: 'Schedule meetings & record minutes', group: 'Communication' },
  { key: 'feedback.submit', label: 'Submit feedback', group: 'Communication' },
  { key: 'feedback.view', label: 'View customer feedback', group: 'Communication' },
  { key: 'payment.make', label: 'Make payments', group: 'Finance' },
  { key: 'payment.process', label: 'Verify / process client payments', group: 'Finance' },
  { key: 'invoice.manage', label: 'Issue invoices & reminders', group: 'Finance' },
  { key: 'supplier.finance', label: 'Supplier deliveries & monthly statements', group: 'Finance' },
  { key: 'supplier.portal', label: 'Supplier portal access', group: 'Suppliers' },
  { key: 'report.view', label: 'View analytics & reports', group: 'Reporting' },
  { key: 'report.generate', label: 'Generate / delete reports', group: 'Reporting' },
  { key: 'admin.users', label: 'Manage users', group: 'Administration' },
  { key: 'admin.suppliers', label: 'Approve suppliers', group: 'Administration' },
  { key: 'admin.permissions', label: 'Manage permissions', group: 'Administration' },
  { key: 'admin.settings', label: 'Manage system settings', group: 'Administration' },
  { key: 'admin.logs', label: 'View activity log', group: 'Administration' },
];

export const DEFAULT_PERMISSIONS = {
  client: ['project.request', 'project.view_own', 'proposal.respond', 'cr.create', 'cr.approve', 'meeting.request', 'feedback.submit', 'payment.make'],
  project_manager: ['project.view_all', 'project.manage', 'workspace.access', 'task.manage', 'team.manage', 'cr.create', 'cr.evaluate', 'meeting.manage', 'feedback.view'],
  software_engineer: ['workspace.access', 'task.update', 'issue.report', 'cr.create'],
  finance_officer: ['project.view_all', 'payment.process', 'invoice.manage', 'supplier.finance'],
  management: ['project.view_all', 'workspace.access', 'report.view', 'report.generate', 'feedback.view'],
  administrator: ['admin.users', 'admin.suppliers', 'admin.permissions', 'admin.settings', 'admin.logs', 'report.view'],
  supplier: ['supplier.portal'],
};

export const DEFAULT_SETTINGS = [
  { key: 'companyName', label: 'Company name', group: 'General', type: 'text', value: 'NovaTech Solutions' },
  { key: 'currency', label: 'Currency symbol', group: 'General', type: 'text', value: 'RM' },
  { key: 'maintenanceBanner', label: 'Announcement banner (blank = hidden)', group: 'General', type: 'text', value: '' },
  { key: 'proposalResponseDays', label: 'Proposal response window (days)', group: 'Projects', type: 'number', value: 7 },
  { key: 'reminderIntervalHours', label: 'Proposal reminder interval (hours)', group: 'Projects', type: 'number', value: 24 },
  { key: 'depositPercent', label: 'Default initial deposit (%)', group: 'Finance', type: 'number', value: 30 },
  { key: 'invoiceDueDays', label: 'Invoice payment terms (days)', group: 'Finance', type: 'number', value: 14 },
  { key: 'automationIntervalSeconds', label: 'Automation engine interval (seconds)', group: 'System', type: 'number', value: 60 },
  { key: 'allowCustomerRegistration', label: 'Allow customer self-registration', group: 'System', type: 'boolean', value: true },
  { key: 'allowSupplierRegistration', label: 'Allow supplier online registration', group: 'System', type: 'boolean', value: true },
];
