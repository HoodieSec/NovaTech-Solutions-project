# NovaTech Integrated Information System (Prototype)

This is a web prototype for the System Development Methods assignment. The front-end is **React (Vite)**, the back-end is an **Express REST API**, and all data is kept in plain **`.txt` files**, with one JSON record per line.

## Run it

```powershell
npm run setup    # first time only: installs root, server and client packages
npm run dev      # starts the API (http://localhost:5000) and the web app (http://localhost:5173)
```

Open **http://localhost:5173**. To restore the original demo data at any time:

```powershell
npm run seed
```

> On Windows machines with Smart App Control or Application Control turned on, Rollup's native binary is blocked. `client/package.json` already overrides Rollup with `@rollup/wasm-node`, so no extra steps are needed.

## Demo accounts (password `Demo@123`)

| Role | Email | Dashboard |
|---|---|---|
| Client | client@acme.com / client@brightpath.com | Client portal |
| Project Manager | pm@novatech.com (pm2@…) | PM dashboard, pipeline, teams, CRs, meetings |
| Software Engineer | engineer@novatech.com (engineer2-4@…) | My tasks board, shared workspace |
| Finance Officer | finance@novatech.com | Payment verification, invoices, supplier ledger |
| Management | management@novatech.com | Executive analytics, reports |
| Administrator | admin@novatech.com | Users, supplier approvals, RBAC matrix, settings, log |
| Supplier | supplier@cloudnest.com (billing@licensehub.com) | Partner portal: deliveries & statements |
| Supplier (pending) | sales@devgear.com | Blocked until an admin approves it |

On the mock card gateway, use test card `4242 4242 4242 4242` with any future expiry and any CVV. Card `4000 0000 0000 0002` is always declined. Only the card brand and last 4 digits are stored.

## How the suggested solutions are implemented

| Problem statement | Solution in the prototype |
|---|---|
| Supplier registrations are manual | Online supplier registration (`/register` → Supplier). The account stays *pending* until an Administrator approves it under **Supplier Approvals**. |
| No automatic monthly supplier payment calculation | Suppliers submit delivery records and Finance confirms them. The **automation engine** groups confirmed deliveries by supplier and month into **payment statements**. Finance releases each payment, and suppliers see their statements in the partner portal. |
| No automatic management reports | The **Executive dashboard** builds KPIs and charts from live data. Management can save snapshot reports (Executive, Financial, Portfolio, Supplier, Team). |
| No reminder to approve proposals; requests get cancelled silently | The automation engine sends reminder notifications every *N* hours, and the client portal shows countdowns. When the response window expires, the project is **cancelled automatically** (state diagram: *Response Timeout Expired*). |
| No central place for team progress | A **shared project workspace** (`/app/projects/:id`) holds the task board, milestones, activity feed, team posts, CRs, meetings and issues. It auto-syncs every 5 s. |
| Customers can't see progress | The **client project page** shows the lifecycle stepper, progress ring, achieved milestones and the **PM's contact card**. |
| Meetings not logged | Meeting requests, schedules, minutes, attendees and action items are stored in `meetings.txt`. |
| Paid changes started before approval | Paid **change requests** need the client's approval. The API refuses tasks linked to a CR that isn't approved. Approval creates an invoice automatically. |
| Outstanding fees not transparent | **Budget tracking** (contract + approved changes, invoiced, paid, outstanding) is visible at all times. On final acceptance a **final report** is generated automatically with the full financial breakdown. |
| No privilege management | **Role-based access control**: every API route checks a permission key. The admin edits the role × permission matrix (`permissions.txt`), and menus adapt to it. |

### Project state machine (from the state diagram)
`Submitted → Proposal Pending (Awaiting Client Response) → Confirmed (deposit verified) → In Development [Task Execution ⇄ Change Request Submitted ⇄ Milestone Review] → Completed (client accepts) → Closed (final payment settled + feedback)`. The timeout branch goes to **Cancelled**.

## Project structure

```
server/
  index.js            Express app + automation scheduler
  seed.js             demo data (dates relative to "now")
  lib/db.js           flat-file .txt storage engine
  lib/core.js         shared business rules (financials, phases, closing)
  lib/automation.js   reminders, expiry, overdue invoices, monthly statements
  lib/analytics.js    live management KPIs
  lib/reports.js      final project report & management reports
  routes/             auth, projects, work (tasks/CR/meetings/teams), finance, admin
  data/*.txt          ← the "database"
client/src/
  pages/client/       client portal
  pages/company/      role dashboards + shared workspace
  components/         UI kit, layout, modals, payment gateway
```
