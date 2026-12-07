// Demo data generator. Runs automatically on first start (when server/data is empty).
// `npm run seed` wipes the data folder and regenerates everything.
// All dates are relative to "now" so the automation (reminders, expiry, statements) always has something to show.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import * as db from './lib/db.js';
import { DEFAULT_PERMISSIONS, DEFAULT_SETTINGS } from './lib/constants.js';
import { generateSupplierStatements } from './lib/automation.js';
import { generateFinalReport, generateManagementReport } from './lib/reports.js';

const D = 864e5;
const ago = (d, h = 0) => new Date(Date.now() - d * D - h * 36e5).toISOString();
const ahead = (d, h = 0) => new Date(Date.now() + d * D + h * 36e5).toISOString();
const day = (n) => new Date(Date.now() + n * D).toISOString().slice(0, 10);
const monthDay = (offset, dd) => {
  const x = new Date();
  const t = new Date(Date.UTC(x.getFullYear(), x.getMonth() + offset, dd, 12));
  return t.toISOString().slice(0, 10);
};

function upd(byId, at, progress, status, note) {
  return { id: `U${new Date(at).getTime()}${Math.floor(Math.random() * 99)}`, by: byId, byName: NAMES[byId], at, note, progress, status };
}

const NAMES = {
  'EMP-1004': 'Hafiz Ismail',
  'EMP-1005': 'Chloe Tan',
  'EMP-1006': 'Arjun Kumar',
  'EMP-1007': 'Nurul Huda',
};

export function seed() {
  fs.mkdirSync(db.DATA_DIR, { recursive: true });
  fs.readdirSync(db.DATA_DIR).filter((f) => f.endsWith('.txt')).forEach((f) => fs.unlinkSync(path.join(db.DATA_DIR, f)));

  const pw = bcrypt.hashSync('Demo@123', 8);
  const emp = (id, role, name, email, department, phone, age) => ({ id, role, name, email, password: pw, department, phone, age, status: 'active', createdAt: ago(400) });

  db.save('users', [
    emp('EMP-1001', 'administrator', 'Aisyah Rahman', 'admin@novatech.com', 'IT Administration', '+60 12-301 1001', 34),
    emp('EMP-1002', 'project_manager', 'Daniel Lim', 'pm@novatech.com', 'Project Management Office', '+60 12-301 1002', 38),
    emp('EMP-1003', 'project_manager', 'Priya Nair', 'pm2@novatech.com', 'Project Management Office', '+60 12-301 1003', 35),
    emp('EMP-1004', 'software_engineer', 'Hafiz Ismail', 'engineer@novatech.com', 'Engineering', '+60 12-301 1004', 29),
    emp('EMP-1005', 'software_engineer', 'Chloe Tan', 'engineer2@novatech.com', 'Engineering', '+60 12-301 1005', 27),
    emp('EMP-1006', 'software_engineer', 'Arjun Kumar', 'engineer3@novatech.com', 'Engineering', '+60 12-301 1006', 31),
    emp('EMP-1007', 'software_engineer', 'Nurul Huda', 'engineer4@novatech.com', 'Engineering', '+60 12-301 1007', 26),
    emp('EMP-1008', 'finance_officer', 'Mei Ling Wong', 'finance@novatech.com', 'Finance', '+60 12-301 1008', 33),
    emp('EMP-1009', 'management', 'Robert Chen', 'management@novatech.com', 'Executive Office', '+60 12-301 1009', 49),
    { id: 'CLI-1010', role: 'client', name: 'Sarah Johnson', email: 'client@acme.com', password: pw, phone: '+60 13-555 2010', corporation: 'Acme Retail Sdn Bhd', address: 'Level 12, Menara Acme, Kuala Lumpur', status: 'active', createdAt: ago(200) },
    { id: 'CLI-1011', role: 'client', name: 'Kevin Ong', email: 'client@brightpath.com', password: pw, phone: '+60 13-555 2011', corporation: 'BrightPath Logistics', address: '8 Jalan Pelabuhan, Port Klang', status: 'active', createdAt: ago(160) },
    { id: 'SUP-1012', role: 'supplier', name: 'Jason Lee', email: 'supplier@cloudnest.com', password: pw, phone: '+60 3-7788 1012', corporation: 'CloudNest Hosting', address: 'Cyberjaya, Selangor', itemsSupplied: ['Cloud hosting', 'SSL certificates', 'Storage'], status: 'active', createdAt: ago(300), approvedBy: 'Aisyah Rahman', approvedAt: ago(299) },
    { id: 'SUP-1013', role: 'supplier', name: 'Farah Aziz', email: 'sales@devgear.com', password: pw, phone: '+60 3-7788 1013', corporation: 'DevGear Supplies', address: 'Petaling Jaya, Selangor', itemsSupplied: ['Laptops', 'Test devices', 'Peripherals'], status: 'pending', createdAt: ago(1, 3) },
    { id: 'SUP-1014', role: 'supplier', name: 'Marcus Yeo', email: 'billing@licensehub.com', password: pw, phone: '+60 3-7788 1014', corporation: 'LicenseHub', address: 'Bangsar South, Kuala Lumpur', itemsSupplied: ['Software licences', 'SaaS subscriptions'], status: 'active', createdAt: ago(280), approvedBy: 'Aisyah Rahman', approvedAt: ago(279) },
  ]);

  db.save('permissions', Object.entries(DEFAULT_PERMISSIONS).map(([role, permissions]) => ({ id: role, role, permissions })));
  db.save('settings', DEFAULT_SETTINGS.map((s) => ({ id: s.key, ...s })));

  db.save('teams', [
    { id: 'TEAM-1001', name: 'Alpha Squad', category: 'Web Development', leadId: 'EMP-1004', memberIds: ['EMP-1004', 'EMP-1005'], createdAt: ago(300) },
    { id: 'TEAM-1002', name: 'Orion Mobile', category: 'Mobile & Kiosk', leadId: 'EMP-1006', memberIds: ['EMP-1006', 'EMP-1007'], createdAt: ago(300) },
    { id: 'TEAM-1003', name: 'Nebula Data', category: 'Data & Integration', leadId: 'EMP-1007', memberIds: ['EMP-1005', 'EMP-1007'], createdAt: ago(250) },
  ]);

  const tl = (at, text, by, type = 'info') => ({ at, text, by, type });

  // ------------------------------------------------------------------ projects
  db.save('projects', [
    {
      id: 'PRJ-1001', title: 'E-Commerce Platform Revamp', category: 'Web Application', priority: 'High',
      description: 'Rebuild the Acme online store with a modern storefront, faster catalogue search, a new checkout and payment gateway integration.',
      requirements: 'Responsive storefront, product search, cart, secure checkout, order emails, admin CMS.',
      budgetRange: 'RM 80,000 - 100,000', desiredDeadline: day(35), clientId: 'CLI-1010', pmId: 'EMP-1002', teamId: 'TEAM-1001',
      status: 'In Development', budget: 85000, schedule: { startDate: day(-48), endDate: day(32) }, createdAt: ago(62), startedAt: ago(48), confirmedAt: ago(50),
      milestones: [
        { id: 'MS-1', name: 'Discovery & UX Design', dueDate: day(-34), status: 'Achieved', achievedAt: ago(33) },
        { id: 'MS-2', name: 'Catalogue & Cart Module', dueDate: day(-6), status: 'Achieved', achievedAt: ago(5) },
        { id: 'MS-3', name: 'Payment & Checkout Integration', dueDate: day(12), status: 'In Progress' },
        { id: 'MS-4', name: 'UAT & Go-Live', dueDate: day(32), status: 'Pending' },
      ],
      timeline: [
        tl(ago(62), 'Project request submitted by client', 'Sarah Johnson'),
        tl(ago(58), 'Proposal PROP-1001 (RM 85,000.00) sent to client', 'Daniel Lim'),
        tl(ago(55), 'Client approved proposal PROP-1001. Deposit invoice INV-1001 issued', 'Sarah Johnson', 'success'),
        tl(ago(50), 'Initial deposit settled - project confirmed', 'System', 'success'),
        tl(ago(48), 'Alpha Squad assigned. Schedule set with 4 milestones. Development started', 'Daniel Lim', 'success'),
        tl(ago(33), 'Milestone "Discovery & UX Design" verified and achieved', 'Daniel Lim', 'success'),
        tl(ago(9), 'Change request CR-1002 "Optimise product image loading" submitted', 'Hafiz Ismail', 'warning'),
        tl(ago(8), 'Change request CR-1002 evaluated: Approved', 'Daniel Lim'),
        tl(ago(5), 'Milestone "Catalogue & Cart Module" verified and achieved', 'Daniel Lim', 'success'),
        tl(ago(4), 'Invoice INV-1002 (RM 20,000.00) issued by Finance', 'Mei Ling Wong'),
        tl(ago(3), 'Change request CR-1001 "Add customer wishlist feature" submitted', 'Sarah Johnson', 'warning'),
        tl(ago(1), 'Change request CR-1001 evaluated: Awaiting Client Approval (+RM 4,500.00)', 'Daniel Lim'),
      ],
    },
    {
      id: 'PRJ-1002', title: 'Fleet Tracking Mobile App', category: 'Mobile Application', priority: 'High',
      description: 'Android & iOS app for drivers with live GPS tracking, delivery proof capture and a dispatcher web console.',
      requirements: 'Real-time GPS, offline mode, photo/signature proof of delivery, dispatcher map dashboard.',
      budgetRange: 'RM 100,000 - 130,000', desiredDeadline: day(150), clientId: 'CLI-1011', pmId: 'EMP-1003', teamId: null,
      status: 'Proposal Pending', milestones: [], schedule: null, createdAt: ago(9),
      timeline: [tl(ago(9), 'Project request submitted by client', 'Kevin Ong'), tl(ago(5, 3), 'Proposal PROP-1002 (RM 120,000.00) sent to client - response required within 7 days', 'Priya Nair')],
    },
    {
      id: 'PRJ-1003', title: 'Inventory Analytics Dashboard', category: 'Data & Analytics', priority: 'Medium',
      description: 'A BI dashboard consolidating stock levels across 14 outlets with reorder forecasting.',
      requirements: 'Connect to existing POS database, daily sync, forecasting, export to Excel.',
      budgetRange: 'RM 30,000 - 50,000', desiredDeadline: day(90), clientId: 'CLI-1010', pmId: null, teamId: null,
      status: 'Submitted', milestones: [], schedule: null, createdAt: ago(2),
      timeline: [tl(ago(2), 'Project request submitted by client', 'Sarah Johnson')],
    },
    {
      id: 'PRJ-1004', title: 'Customer Loyalty Portal', category: 'Web Application', priority: 'Medium',
      description: 'Points-based loyalty portal with tier management, rewards catalogue and referral programme.',
      requirements: 'Member portal, points engine, rewards redemption, admin reports.',
      budgetRange: 'RM 40,000 - 50,000', desiredDeadline: day(-5), clientId: 'CLI-1011', pmId: 'EMP-1002', teamId: 'TEAM-1003',
      status: 'Completed', budget: 42000, schedule: { startDate: day(-100), endDate: day(-5) }, createdAt: ago(120), confirmedAt: ago(105), startedAt: ago(100), completedAt: ago(3),
      milestones: [
        { id: 'MS-1', name: 'Points Engine', dueDate: day(-70), status: 'Achieved', achievedAt: ago(71) },
        { id: 'MS-2', name: 'Member Portal & Rewards', dueDate: day(-30), status: 'Achieved', achievedAt: ago(28) },
        { id: 'MS-3', name: 'Referral Module & Launch', dueDate: day(-5), status: 'Achieved', achievedAt: ago(4) },
      ],
      timeline: [
        tl(ago(120), 'Project request submitted by client', 'Kevin Ong'),
        tl(ago(112), 'Proposal PROP-1003 (RM 42,000.00) sent to client', 'Daniel Lim'),
        tl(ago(108), 'Client approved proposal PROP-1003', 'Kevin Ong', 'success'),
        tl(ago(105), 'Initial deposit settled - project confirmed', 'System', 'success'),
        tl(ago(100), 'Nebula Data assigned. Development started', 'Daniel Lim', 'success'),
        tl(ago(45), 'Client approved paid change request CR-1003 - invoice INV-1004 issued', 'Kevin Ong', 'success'),
        tl(ago(4), 'Milestone "Referral Module & Launch" verified and achieved', 'Daniel Lim', 'success'),
        tl(ago(3), 'Client accepted the final product. Project completed; final invoice INV-1005 issued', 'Kevin Ong', 'success'),
      ],
    },
    {
      id: 'PRJ-1005', title: 'HR Self-Service Kiosk', category: 'Kiosk / Embedded', priority: 'Low',
      description: 'Touch-screen kiosk for outlet staff to view payslips, apply for leave and update personal details.',
      requirements: 'Badge login, leave module, payslip viewer, integration with HR system.',
      budgetRange: 'RM 30,000 - 40,000', desiredDeadline: day(-25), clientId: 'CLI-1010', pmId: 'EMP-1003', teamId: 'TEAM-1002',
      status: 'Closed', budget: 36000, schedule: { startDate: day(-140), endDate: day(-28) }, createdAt: ago(170), confirmedAt: ago(150), startedAt: ago(140), completedAt: ago(26), closedAt: ago(20),
      milestones: [
        { id: 'MS-1', name: 'Kiosk Hardware Integration', dueDate: day(-90), status: 'Achieved', achievedAt: ago(92) },
        { id: 'MS-2', name: 'HR Modules & Rollout', dueDate: day(-28), status: 'Achieved', achievedAt: ago(27) },
      ],
      timeline: [
        tl(ago(170), 'Project request submitted by client', 'Sarah Johnson'),
        tl(ago(150), 'Initial deposit settled - project confirmed', 'System', 'success'),
        tl(ago(26), 'Client accepted the final product. Project completed', 'Sarah Johnson', 'success'),
        tl(ago(20), 'Final payment settled and feedback submitted - project closed', 'System', 'success'),
      ],
    },
    {
      id: 'PRJ-1006', title: 'Legacy CRM Migration', category: 'Integration', priority: 'Medium',
      description: 'Migrate 12 years of customer records from an on-premise CRM to a cloud CRM.',
      requirements: 'Data cleansing, mapping, migration scripts, validation report.',
      budgetRange: 'RM 50,000 - 60,000', desiredDeadline: day(40), clientId: 'CLI-1011', pmId: 'EMP-1003', teamId: null,
      status: 'Cancelled', cancelReason: 'Proposal response timeout expired', cancelledAt: ago(30), milestones: [], schedule: null, createdAt: ago(41),
      timeline: [
        tl(ago(41), 'Project request submitted by client', 'Kevin Ong'),
        tl(ago(37), 'Proposal PROP-1005 (RM 58,000.00) sent to client', 'Priya Nair'),
        tl(ago(30), 'Proposal PROP-1005 expired without a response - project cancelled automatically', 'Automation Engine', 'danger'),
      ],
    },
    {
      id: 'PRJ-1007', title: 'Warehouse IoT Integration', category: 'IoT / Integration', priority: 'High',
      description: 'Connect warehouse temperature & door sensors to a central monitoring dashboard with SMS alerts.',
      requirements: 'MQTT ingestion, alert rules, dashboard, SMS gateway.',
      budgetRange: 'RM 60,000 - 70,000', desiredDeadline: day(120), clientId: 'CLI-1010', pmId: 'EMP-1002', teamId: null,
      status: 'Proposal Pending', budget: 64000, milestones: [], schedule: null, createdAt: ago(14),
      timeline: [
        tl(ago(14), 'Project request submitted by client', 'Sarah Johnson'),
        tl(ago(6), 'Proposal PROP-1006 (RM 64,000.00) sent to client', 'Daniel Lim'),
        tl(ago(1), 'Client approved proposal PROP-1006. Deposit invoice INV-1008 issued', 'Sarah Johnson', 'success'),
        tl(ago(0, 5), 'Payment PAY-1006 of RM 19,200.00 received for INV-1008 - pending verification', 'Sarah Johnson'),
      ],
    },
  ]);

  db.save('proposals', [
    { id: 'PROP-1001', projectId: 'PRJ-1001', pmId: 'EMP-1002', pmName: 'Daniel Lim', scope: 'Full redesign and rebuild of the Acme e-commerce storefront including catalogue, cart, checkout, payment gateway and admin CMS.', deliverables: ['Responsive storefront', 'Catalogue & search', 'Cart & checkout', 'Payment gateway integration', 'Admin CMS', 'UAT & deployment'], cost: 85000, depositPercent: 30, timelineWeeks: 12, sentAt: ago(58), expiresAt: ago(51), status: 'Approved', respondedAt: ago(55), remindersSent: [ago(57)], createdAt: ago(58) },
    { id: 'PROP-1002', projectId: 'PRJ-1002', pmId: 'EMP-1003', pmName: 'Priya Nair', scope: 'Cross-platform driver app (Flutter) with GPS tracking, proof of delivery, and a dispatcher web console.', deliverables: ['Driver mobile app (Android/iOS)', 'Dispatcher web console', 'Real-time tracking API', 'Offline sync', 'Training & handover'], cost: 120000, depositPercent: 30, timelineWeeks: 16, sentAt: ago(5, 3), expiresAt: ahead(1, 21), status: 'Pending', remindersSent: [ago(4, 3), ago(3, 2), ago(2, 1), ago(0, 20)], createdAt: ago(5, 3) },
    { id: 'PROP-1003', projectId: 'PRJ-1004', pmId: 'EMP-1002', pmName: 'Daniel Lim', scope: 'Customer loyalty portal with points engine and rewards.', deliverables: ['Points engine', 'Member portal', 'Rewards catalogue', 'Admin reports'], cost: 42000, depositPercent: 30, timelineWeeks: 14, sentAt: ago(112), expiresAt: ago(105), status: 'Approved', respondedAt: ago(108), remindersSent: [], createdAt: ago(112) },
    { id: 'PROP-1004', projectId: 'PRJ-1005', pmId: 'EMP-1003', pmName: 'Priya Nair', scope: 'HR self-service kiosk software and hardware integration.', deliverables: ['Kiosk app', 'Leave module', 'Payslip viewer', 'HR integration'], cost: 36000, depositPercent: 30, timelineWeeks: 16, sentAt: ago(160), expiresAt: ago(153), status: 'Approved', respondedAt: ago(155), remindersSent: [], createdAt: ago(160) },
    { id: 'PROP-1005', projectId: 'PRJ-1006', pmId: 'EMP-1003', pmName: 'Priya Nair', scope: 'CRM data migration to the cloud.', deliverables: ['Data mapping', 'Migration scripts', 'Validation report'], cost: 58000, depositPercent: 30, timelineWeeks: 10, sentAt: ago(37), expiresAt: ago(30), status: 'Expired', remindersSent: [ago(36), ago(35), ago(34), ago(33), ago(32), ago(31)], createdAt: ago(37) },
    { id: 'PROP-1006', projectId: 'PRJ-1007', pmId: 'EMP-1002', pmName: 'Daniel Lim', scope: 'IoT sensor ingestion platform with monitoring dashboard and SMS alerting.', deliverables: ['MQTT ingestion service', 'Alert rules engine', 'Monitoring dashboard', 'SMS gateway integration'], cost: 64000, depositPercent: 30, timelineWeeks: 12, sentAt: ago(6), expiresAt: ahead(1), status: 'Approved', respondedAt: ago(1), remindersSent: [ago(5), ago(4), ago(3), ago(2)], createdAt: ago(6) },
  ]);

  db.save('tasks', [
    { id: 'TSK-1001', projectId: 'PRJ-1001', milestoneId: 'MS-1', title: 'Stakeholder workshops & requirements', description: 'Run workshops and produce SRS.', assigneeId: 'EMP-1004', priority: 'High', deadline: day(-38), status: 'Done', progress: 100, completedAt: ago(40), createdAt: ago(48), updates: [upd('EMP-1004', ago(40), 100, 'Done', 'SRS signed off by client')] },
    { id: 'TSK-1002', projectId: 'PRJ-1001', milestoneId: 'MS-1', title: 'UI/UX wireframes & design system', description: 'Figma wireframes and component library.', assigneeId: 'EMP-1005', priority: 'High', deadline: day(-34), status: 'Done', progress: 100, completedAt: ago(34), createdAt: ago(48), updates: [upd('EMP-1005', ago(34), 100, 'Done', 'Design system published')] },
    { id: 'TSK-1003', projectId: 'PRJ-1001', milestoneId: 'MS-2', title: 'Product catalogue & search', description: 'Catalogue pages, filters and search API.', assigneeId: 'EMP-1004', priority: 'High', deadline: day(-8), status: 'Done', progress: 100, completedAt: ago(10), createdAt: ago(33), updates: [upd('EMP-1004', ago(20), 50, 'In Progress', 'Search API done'), upd('EMP-1004', ago(10), 100, 'Done', 'Filters & pagination complete')] },
    { id: 'TSK-1004', projectId: 'PRJ-1001', milestoneId: 'MS-2', title: 'Shopping cart & session persistence', description: 'Cart service with persistent sessions.', assigneeId: 'EMP-1005', priority: 'Medium', deadline: day(-6), status: 'Done', progress: 100, completedAt: ago(7), createdAt: ago(33), updates: [upd('EMP-1005', ago(7), 100, 'Done', 'Cart merged to main')] },
    { id: 'TSK-1005', projectId: 'PRJ-1001', milestoneId: 'MS-3', title: 'Payment gateway API integration', description: 'Integrate card & FPX payments via gateway sandbox.', assigneeId: 'EMP-1004', priority: 'High', deadline: day(8), status: 'In Progress', progress: 60, createdAt: ago(5), updates: [upd('EMP-1004', ago(3), 30, 'In Progress', 'Sandbox credentials configured'), upd('EMP-1004', ago(1), 60, 'In Progress', 'Card flow working; FPX pending')] },
    { id: 'TSK-1006', projectId: 'PRJ-1001', milestoneId: 'MS-3', title: 'Checkout UI flow', description: 'Multi-step checkout with address & shipping.', assigneeId: 'EMP-1005', priority: 'High', deadline: day(6), status: 'In Review', progress: 95, createdAt: ago(5), updates: [upd('EMP-1005', ago(2), 70, 'In Progress', 'Shipping step done'), upd('EMP-1005', ago(0, 6), 95, 'In Review', 'Deployed to staging for review')] },
    { id: 'TSK-1007', projectId: 'PRJ-1001', milestoneId: 'MS-3', title: 'Order confirmation emails', description: 'Transactional email templates.', assigneeId: 'EMP-1005', priority: 'Medium', deadline: day(11), status: 'To Do', progress: 0, createdAt: ago(5), updates: [] },
    { id: 'TSK-1008', projectId: 'PRJ-1001', milestoneId: 'MS-4', title: 'UAT test scripts & execution', description: 'Prepare UAT scripts with client.', assigneeId: 'EMP-1004', priority: 'Medium', deadline: day(28), status: 'To Do', progress: 0, createdAt: ago(5), updates: [] },
    { id: 'TSK-1009', projectId: 'PRJ-1001', milestoneId: 'MS-3', crId: 'CR-1002', title: 'Product image CDN optimisation', description: 'Implements approved CR-1002.', assigneeId: 'EMP-1004', priority: 'Low', deadline: day(9), status: 'In Progress', progress: 40, createdAt: ago(8), updates: [upd('EMP-1004', ago(2), 40, 'In Progress', 'WebP conversion pipeline ready')] },
    { id: 'TSK-1010', projectId: 'PRJ-1004', milestoneId: 'MS-1', title: 'Points calculation engine', assigneeId: 'EMP-1007', priority: 'High', deadline: day(-70), status: 'Done', progress: 100, completedAt: ago(72), createdAt: ago(100), updates: [] },
    { id: 'TSK-1011', projectId: 'PRJ-1004', milestoneId: 'MS-2', title: 'Member portal UI', assigneeId: 'EMP-1005', priority: 'High', deadline: day(-30), status: 'Done', progress: 100, completedAt: ago(29), createdAt: ago(70), updates: [] },
    { id: 'TSK-1012', projectId: 'PRJ-1004', milestoneId: 'MS-3', title: 'Referral module (CR-1003)', crId: 'CR-1003', assigneeId: 'EMP-1007', priority: 'Medium', deadline: day(-6), status: 'Done', progress: 100, completedAt: ago(5), createdAt: ago(44), updates: [] },
    { id: 'TSK-1013', projectId: 'PRJ-1005', milestoneId: 'MS-1', title: 'Kiosk hardware drivers', assigneeId: 'EMP-1006', priority: 'High', deadline: day(-90), status: 'Done', progress: 100, completedAt: ago(93), createdAt: ago(140), updates: [] },
    { id: 'TSK-1014', projectId: 'PRJ-1005', milestoneId: 'MS-2', title: 'Leave & payslip modules', assigneeId: 'EMP-1007', priority: 'High', deadline: day(-28), status: 'Done', progress: 100, completedAt: ago(30), createdAt: ago(90), updates: [] },
  ]);

  db.save('issues', [
    { id: 'ISS-1001', taskId: 'TSK-1005', taskTitle: 'Payment gateway API integration', projectId: 'PRJ-1001', reporterId: 'EMP-1004', reporterName: 'Hafiz Ismail', title: 'Sandbox payment API intermittently returns HTTP 502', severity: 'High', description: 'Roughly 1 in 5 sandbox calls fail; vendor ticket raised.', status: 'Open', createdAt: ago(1) },
  ]);

  db.save('change_requests', [
    { id: 'CR-1001', projectId: 'PRJ-1001', requesterId: 'CLI-1010', requesterName: 'Sarah Johnson', requesterRole: 'client', title: 'Add customer wishlist feature', category: 'Feature', urgency: 'Medium', description: 'Customers should be able to save products to a wishlist and get notified on price drops.', status: 'Awaiting Client Approval', isPaid: true, additionalCost: 4500, extraDays: 6, evaluation: { by: 'Daniel Lim', at: ago(1), note: 'Requires new tables, APIs and UI. Estimated 6 additional working days.' }, createdAt: ago(3) },
    { id: 'CR-1002', projectId: 'PRJ-1001', requesterId: 'EMP-1004', requesterName: 'Hafiz Ismail', requesterRole: 'software_engineer', title: 'Optimise product image loading', category: 'Performance', urgency: 'Low', description: 'Serve WebP images through a CDN to cut page weight by ~40%.', status: 'Approved', isPaid: false, additionalCost: 0, extraDays: 0, evaluation: { by: 'Daniel Lim', at: ago(8), note: 'Within scope - no charge.' }, approvedAt: ago(8), createdAt: ago(9) },
    { id: 'CR-1003', projectId: 'PRJ-1004', requesterId: 'CLI-1011', requesterName: 'Kevin Ong', requesterRole: 'client', title: 'Add referral points module', category: 'Feature', urgency: 'Medium', description: 'Members earn points for referring friends.', status: 'Implemented', isPaid: true, additionalCost: 3000, extraDays: 5, evaluation: { by: 'Daniel Lim', at: ago(46), note: 'New module - quoted.' }, approvedAt: ago(45), clientDecisionAt: ago(45), implementedAt: ago(5), createdAt: ago(48) },
  ]);

  db.save('meetings', [
    { id: 'MTG-1001', projectId: 'PRJ-1001', clientId: 'CLI-1010', clientName: 'Sarah Johnson', requestedBy: 'Daniel Lim', requestedRole: 'project_manager', title: 'Sprint 3 review', agenda: 'Demo catalogue & cart; agree MS-3 priorities.', mode: 'Online', date: day(-10), startTime: '10:00', endTime: '11:00', venue: 'Microsoft Teams', status: 'Completed', minutes: 'Client approved the catalogue & cart demo. Agreed to prioritise card payments before FPX. Client raised interest in a wishlist feature.', attendees: 'Sarah Johnson, Daniel Lim, Hafiz Ismail, Chloe Tan', actionItems: ['Hafiz: start payment gateway integration', 'Daniel: evaluate wishlist as change request', 'Chloe: share checkout prototype'], recordedBy: 'Daniel Lim', recordedAt: ago(10), createdAt: ago(14) },
    { id: 'MTG-1002', projectId: 'PRJ-1001', clientId: 'CLI-1010', clientName: 'Sarah Johnson', requestedBy: 'Daniel Lim', requestedRole: 'project_manager', title: 'Checkout UX walkthrough', agenda: 'Walk through the staging checkout flow.', mode: 'On-site', date: day(3), startTime: '14:00', endTime: '15:00', venue: 'NovaTech HQ, Meeting Room 2', status: 'Scheduled', minutes: '', actionItems: [], createdAt: ago(2) },
    { id: 'MTG-1003', projectId: 'PRJ-1001', clientId: 'CLI-1010', clientName: 'Sarah Johnson', requestedBy: 'Sarah Johnson', requestedRole: 'client', title: 'Discuss wishlist change request', agenda: 'Clarify the wishlist quote before approving.', mode: 'Online', preferredDate: day(5), preferredTime: '10:00', date: '', startTime: '', endTime: '', venue: '', status: 'Requested', minutes: '', actionItems: [], createdAt: ago(0, 8) },
    { id: 'MTG-1004', projectId: 'PRJ-1004', clientId: 'CLI-1011', clientName: 'Kevin Ong', requestedBy: 'Daniel Lim', requestedRole: 'project_manager', title: 'Go-live handover', agenda: 'Handover documentation and admin training.', mode: 'On-site', date: day(-4), startTime: '09:30', endTime: '11:30', venue: 'BrightPath HQ, Port Klang', status: 'Completed', minutes: 'Admin training delivered. Client to review final product and confirm acceptance.', attendees: 'Kevin Ong, Daniel Lim, Nurul Huda', actionItems: ['Kevin: confirm acceptance in portal'], recordedBy: 'Daniel Lim', recordedAt: ago(4), createdAt: ago(9) },
  ]);

  db.save('invoices', [
    { id: 'INV-1001', projectId: 'PRJ-1001', projectTitle: 'E-Commerce Platform Revamp', clientId: 'CLI-1010', type: 'Deposit', description: 'Initial deposit (30%) - PROP-1001', amount: 25500, issuedAt: ago(55), dueDate: day(-48), status: 'Paid', paidAt: ago(50), paymentId: 'PAY-1001', reminders: [] },
    { id: 'INV-1002', projectId: 'PRJ-1001', projectTitle: 'E-Commerce Platform Revamp', clientId: 'CLI-1010', type: 'Milestone', description: 'Progress billing - MS-2 Catalogue & Cart Module', amount: 20000, issuedAt: ago(4), dueDate: day(10), status: 'Unpaid', reminders: [] },
    { id: 'INV-1003', projectId: 'PRJ-1004', projectTitle: 'Customer Loyalty Portal', clientId: 'CLI-1011', type: 'Deposit', description: 'Initial deposit (30%) - PROP-1003', amount: 12600, issuedAt: ago(108), dueDate: day(-101), status: 'Paid', paidAt: ago(105), paymentId: 'PAY-1002', reminders: [] },
    { id: 'INV-1004', projectId: 'PRJ-1004', projectTitle: 'Customer Loyalty Portal', clientId: 'CLI-1011', type: 'Change Request', description: 'CR-1003 - Add referral points module', crId: 'CR-1003', amount: 3000, issuedAt: ago(45), dueDate: day(-31), status: 'Paid', paidAt: ago(40), paymentId: 'PAY-1003', reminders: [] },
    { id: 'INV-1005', projectId: 'PRJ-1004', projectTitle: 'Customer Loyalty Portal', clientId: 'CLI-1011', type: 'Final', description: 'Final balance on project completion', amount: 29400, issuedAt: ago(3), dueDate: day(11), status: 'Unpaid', reminders: [] },
    { id: 'INV-1006', projectId: 'PRJ-1005', projectTitle: 'HR Self-Service Kiosk', clientId: 'CLI-1010', type: 'Deposit', description: 'Initial deposit (30%) - PROP-1004', amount: 10800, issuedAt: ago(155), dueDate: day(-148), status: 'Paid', paidAt: ago(150), paymentId: 'PAY-1004', reminders: [] },
    { id: 'INV-1007', projectId: 'PRJ-1005', projectTitle: 'HR Self-Service Kiosk', clientId: 'CLI-1010', type: 'Final', description: 'Final balance on project completion', amount: 25200, issuedAt: ago(26), dueDate: day(-12), status: 'Paid', paidAt: ago(21), paymentId: 'PAY-1005', reminders: [] },
    { id: 'INV-1008', projectId: 'PRJ-1007', projectTitle: 'Warehouse IoT Integration', clientId: 'CLI-1010', type: 'Deposit', description: 'Initial deposit (30%) - PROP-1006', amount: 19200, issuedAt: ago(1), dueDate: day(6), status: 'Processing', paymentId: 'PAY-1006', reminders: [] },
  ]);

  const pay = (id, inv, prj, title, cli, cname, amount, paidDays, verified, last4 = '4242', brand = 'Visa') => ({
    id, invoiceId: inv, projectId: prj, projectTitle: title, clientId: cli, clientName: cname, amount, method: 'Card', cardBrand: brand, cardLast4: last4, cardholder: cname.toUpperCase(),
    reference: `TXN-${id.slice(-4)}SEED`, status: verified ? 'Verified' : 'Pending Verification', paidAt: ago(paidDays, verified ? 4 : 5),
    ...(verified ? { verifiedBy: 'Mei Ling Wong', verifiedAt: ago(paidDays) } : {}),
  });
  db.save('client_payments', [
    pay('PAY-1001', 'INV-1001', 'PRJ-1001', 'E-Commerce Platform Revamp', 'CLI-1010', 'Sarah Johnson', 25500, 50, true),
    pay('PAY-1002', 'INV-1003', 'PRJ-1004', 'Customer Loyalty Portal', 'CLI-1011', 'Kevin Ong', 12600, 105, true, '4444', 'Mastercard'),
    pay('PAY-1003', 'INV-1004', 'PRJ-1004', 'Customer Loyalty Portal', 'CLI-1011', 'Kevin Ong', 3000, 40, true, '4444', 'Mastercard'),
    pay('PAY-1004', 'INV-1006', 'PRJ-1005', 'HR Self-Service Kiosk', 'CLI-1010', 'Sarah Johnson', 10800, 150, true),
    pay('PAY-1005', 'INV-1007', 'PRJ-1005', 'HR Self-Service Kiosk', 'CLI-1010', 'Sarah Johnson', 25200, 21, true),
    pay('PAY-1006', 'INV-1008', 'PRJ-1007', 'Warehouse IoT Integration', 'CLI-1010', 'Sarah Johnson', 19200, 0, false),
  ]);

  db.save('feedback', [
    { id: 'FB-1001', projectId: 'PRJ-1005', projectTitle: 'HR Self-Service Kiosk', clientId: 'CLI-1010', clientName: 'Sarah Johnson', rating: 5, communication: 5, quality: 5, timeliness: 4, comment: 'Excellent delivery - staff adoption was immediate. Weekly updates from Priya were very helpful.', createdAt: ago(20) },
  ]);

  db.save('project_notes', [
    { id: 'NOTE-1001', projectId: 'PRJ-1001', userId: 'EMP-1002', userName: 'Daniel Lim', role: 'project_manager', text: 'Team - card payments are the priority for MS-3. FPX can follow next sprint.', at: ago(2, 2) },
    { id: 'NOTE-1002', projectId: 'PRJ-1001', userId: 'EMP-1005', userName: 'Chloe Tan', role: 'software_engineer', text: 'Checkout flow is on staging - please review before Thursday\'s client walkthrough.', at: ago(0, 6) },
  ]);

  // ------------------------------------------------------------------ suppliers
  const deliveries = [];
  let n = 1001;
  const dl = (supplierId, supplierName, item, quantity, unitPrice, deliveredAt, status = 'Confirmed') =>
    deliveries.push({ id: `DLV-${n++}`, supplierId, supplierName, item, description: '', reference: `DO-${n}`, quantity, unitPrice, amount: quantity * unitPrice, deliveredAt, status, statementId: null, createdAt: deliveredAt + 'T09:00:00.000Z', ...(status === 'Confirmed' ? { reviewedBy: 'Mei Ling Wong' } : {}) });
  [-3, -2, -1].forEach((o) => {
    dl('SUP-1012', 'CloudNest Hosting', 'Cloud hosting - production cluster', 1, 2800, monthDay(o, 3));
    dl('SUP-1012', 'CloudNest Hosting', 'Managed database instance', 2, 450, monthDay(o, 3));
    if (o !== -2) dl('SUP-1012', 'CloudNest Hosting', 'SSL certificates', 3, 180, monthDay(o, 10));
    dl('SUP-1014', 'LicenseHub', 'JetBrains IDE licences', 6, 95, monthDay(o, 5));
    dl('SUP-1014', 'LicenseHub', 'Figma professional seats', 4, 70, monthDay(o, 5));
  });
  dl('SUP-1014', 'LicenseHub', 'Microsoft 365 Business seats', 12, 55, monthDay(-1, 12));
  dl('SUP-1012', 'CloudNest Hosting', 'Cloud hosting - production cluster', 1, 2800, monthDay(0, 1));
  dl('SUP-1012', 'CloudNest Hosting', 'Additional storage volumes', 4, 120, day(0), 'Pending');
  dl('SUP-1014', 'LicenseHub', 'Postman team plan', 5, 60, day(0), 'Pending');
  db.save('supplier_deliveries', deliveries);
  db.save('supplier_statements', []);
  db.save('supplier_payments', []);
  db.save('notifications', []);
  db.save('activity_log', []);
  db.save('reports', []);

  generateSupplierStatements();
  // Older statements were already paid
  const oldPeriods = [monthDay(-3, 1).slice(0, 7), monthDay(-2, 1).slice(0, 7)];
  const statements = db.all('supplier_statements').map((s) =>
    oldPeriods.includes(s.period) ? { ...s, status: 'Paid', paidAt: monthDay(oldPeriods.indexOf(s.period) - 2, 14) + 'T10:00:00.000Z', paidBy: 'Mei Ling Wong', reference: `BT-${s.id.slice(-4)}` } : s,
  );
  db.save('supplier_statements', statements);
  db.save('supplier_payments', statements.filter((s) => s.status === 'Paid').map((s, i) => ({ id: `SPAY-${1001 + i}`, statementId: s.id, supplierId: s.supplierId, period: s.period, amount: s.total, reference: s.reference, paidAt: s.paidAt, paidBy: s.paidBy })));

  // ------------------------------------------------------------------ reports
  generateFinalReport('PRJ-1005', { id: 'SYSTEM', name: 'Automation Engine' });
  generateFinalReport('PRJ-1004', { id: 'SYSTEM', name: 'Automation Engine' });
  generateManagementReport({ type: 'Executive Summary', title: 'Executive Summary - Monthly Board Pack' }, { id: 'EMP-1009', name: 'Robert Chen' });

  // ------------------------------------------------------------------ notifications & logs
  const nt = (userId, title, message, link, type, createdAt, read = false) => ({ userId, title, message, link, type, read, createdAt });
  const existing = db.all('notifications');
  const extra = [
    nt('CLI-1010', 'Paid change request needs your approval', 'Add customer wishlist feature: additional RM 4,500.00. Development will not begin until you approve.', '/portal/projects/PRJ-1001', 'warning', ago(1)),
    nt('CLI-1010', 'Milestone achieved', '"Catalogue & Cart Module" on E-Commerce Platform Revamp has been completed and verified.', '/portal/projects/PRJ-1001', 'success', ago(5)),
    nt('CLI-1010', 'New invoice INV-1002', 'Milestone invoice of RM 20,000.00 for E-Commerce Platform Revamp.', '/portal/billing', 'info', ago(4)),
    nt('CLI-1011', 'Reminder: proposal awaiting your approval', '"Fleet Tracking Mobile App" proposal expires soon. Please approve to avoid automatic cancellation.', '/portal/projects/PRJ-1002', 'warning', ago(0, 20)),
    nt('CLI-1011', 'New invoice INV-1005', 'Final invoice of RM 29,400.00 for Customer Loyalty Portal.', '/portal/billing', 'info', ago(3)),
    nt('EMP-1002', 'Meeting requested', 'Sarah Johnson: Discuss wishlist change request', '/app/meetings', 'info', ago(0, 8)),
    nt('EMP-1002', 'Issue reported (High)', 'Sandbox payment API intermittently returns HTTP 502', '/app/projects/PRJ-1001', 'danger', ago(1)),
    nt('EMP-1002', 'Task ready for review', 'Chloe Tan: Checkout UI flow', '/app/projects/PRJ-1001', 'info', ago(0, 6)),
    nt('EMP-1003', 'New project request', 'Sarah Johnson submitted "Inventory Analytics Dashboard"', '/app/projects/PRJ-1003', 'info', ago(2)),
    nt('EMP-1004', 'New task assigned', 'UAT test scripts & execution (E-Commerce Platform Revamp)', '/app', 'info', ago(5)),
    nt('EMP-1005', 'New task assigned', 'Order confirmation emails (E-Commerce Platform Revamp)', '/app', 'info', ago(5)),
    nt('EMP-1008', 'Payment awaiting verification', 'Sarah Johnson paid RM 19,200.00 for INV-1008.', '/app/payments', 'warning', ago(0, 5)),
    nt('EMP-1008', 'Supplier delivery submitted', 'CloudNest Hosting: Additional storage volumes', '/app/supplier-ledger', 'info', ago(0, 3)),
    nt('EMP-1001', 'New supplier registration', 'DevGear Supplies is awaiting approval.', '/app/supplier-approvals', 'warning', ago(1, 3)),
    nt('EMP-1009', 'Monthly board pack ready', 'Executive summary report generated.', '/app/reports', 'info', ago(0, 1)),
    nt('SUP-1012', 'Payment released', 'Previous statement has been paid.', '/app/statements', 'success', ago(18), true),
  ];
  db.save('notifications', [...existing, ...extra].map((x, i) => ({ ...x, id: `NTF-${1001 + i}` })).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));

  const lg = (at, userId, userName, role, action, detail) => ({ at, userId, userName, role, action, detail });
  db.save('activity_log', [
    lg(ago(2), 'CLI-1010', 'Sarah Johnson', 'client', 'Submitted project request', 'PRJ-1003 Inventory Analytics Dashboard'),
    lg(ago(1, 3), 'SUP-1013', 'Farah Aziz', 'supplier', 'Submitted supplier registration', 'SUP-1013'),
    lg(ago(1), 'CLI-1010', 'Sarah Johnson', 'client', 'Approved proposal', 'PROP-1006'),
    lg(ago(1), 'EMP-1002', 'Daniel Lim', 'project_manager', 'Evaluated change request', 'CR-1001 -> Awaiting Client Approval'),
    lg(ago(1), 'EMP-1004', 'Hafiz Ismail', 'software_engineer', 'Reported issue', 'ISS-1001 on TSK-1005'),
    lg(ago(0, 5), 'CLI-1010', 'Sarah Johnson', 'client', 'Made payment', 'PAY-1006 for INV-1008'),
    lg(ago(0, 1), 'EMP-1009', 'Robert Chen', 'management', 'Generated report', 'Executive Summary'),
  ].map((x, i) => ({ id: `LOG-${1001 + i}`, ...x })));

  console.log(`[seed] demo data written to ${db.DATA_DIR}`);
}

export function ensureSeed() {
  if (!db.exists('users')) seed();
}

// `node seed.js` -> force a full reset
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) seed();
