import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, BellRing, FileSignature, Trophy, GitPullRequestArrow, CalendarClock, Receipt, MessageSquareHeart, CheckCircle2,
  FileText, PackageCheck, Clock, XCircle, Plus, UserRound, History, Ban,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi, useAction } from '../../lib/hooks.js';
import { useToast } from '../../context/AppContext.jsx';
import { money, fmtDate, fmtDateTime, countdown, timeAgo } from '../../lib/format.js';
import { Card, Badge, Button, Loader, Ring, LifecycleStepper, Alert, Modal, Field, Stars, Empty, Kv, toneVar } from '../../components/ui.jsx';
import { Milestones, FinancialSummary, ContactCard, ChangeRequestList, MeetingList, NewChangeRequestModal, RequestMeetingModal } from '../../components/ProjectParts.jsx';
import PaymentModal from '../../components/PaymentModal.jsx';

export default function ClientProjectDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(`/projects/${id}`, { poll: 10000 });
  const [run, busy] = useAction(toast);
  const [payInv, setPayInv] = useState(null);
  const [crOpen, setCrOpen] = useState(false);
  const [mtOpen, setMtOpen] = useState(false);
  const [reject, setReject] = useState(false);
  const [comment, setComment] = useState('');
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [fb, setFb] = useState({ rating: 0, communication: 0, quality: 0, timeliness: 0, comment: '' });

  if (loading) return <Loader />;
  if (error) return <Card><Empty icon={XCircle} title="Unable to load project" text={error} /></Card>;
  const { project: p, proposal, pm, financials, changeRequests, meetings, invoices, feedback, timeline, finalReportId, team } = data;

  const respond = async (decision) => {
    const r = await run(() => api.post(`/projects/${p.id}/proposal/respond`, { decision, comment }), decision === 'approve' ? 'Proposal approved' : 'Revision requested');
    setReject(false);
    await reload();
    if (decision === 'approve' && r?.invoice) setPayInv({ ...r.invoice, projectTitle: p.title });
  };
  const crDecision = async (c, decision) => {
    const r = await run(() => api.post(`/change-requests/${c.id}/client-decision`, { decision }), decision === 'approve' ? 'Paid change approved - invoice issued' : 'Change request declined');
    reload();
    if (r?.invoice) setPayInv({ ...r.invoice, projectTitle: p.title });
  };
  const accept = async () => {
    const r = await run(() => api.post(`/projects/${p.id}/accept`), 'Final product accepted');
    setAcceptOpen(false);
    reload();
    if (r?.reportId) toast.info('Final report generated', 'Your final report with budget breakdown is now available.');
  };
  const submitFeedback = async () => {
    if (!fb.rating) return toast.warning('Please give an overall rating');
    await run(() => api.post(`/projects/${p.id}/feedback`, fb), 'Thank you for your feedback!');
    reload();
  };

  const pendingInvoices = invoices.filter((i) => ['Unpaid', 'Overdue'].includes(i.status));
  const awaitingCR = changeRequests.filter((c) => c.status === 'Awaiting Client Approval');
  const readyToAccept = p.status === 'In Development' && p.milestonesTotal > 0 && p.milestonesAchieved === p.milestonesTotal;
  const canFeedback = ['Completed', 'Closed'].includes(p.status) && !feedback;

  return (
    <>
      <button className="btn btn-ghost btn-sm" onClick={() => nav('/portal/projects')} style={{ marginBottom: 12 }}><ArrowLeft size={14} /> All projects</button>

      {/* Hero */}
      <Card pad={false}>
        <div className="card-body" style={{ padding: 24 }}>
          <div className="row between wrap" style={{ gap: 20, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 280 }}>
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="mono muted">{p.id}</span>
                <Badge status={p.status} />
                {p.phase && <Badge status={p.phase} />}
              </div>
              <h1 style={{ fontSize: 26, marginTop: 10 }}>{p.title}</h1>
              <p className="text-2" style={{ maxWidth: 720, lineHeight: 1.6 }}>{p.description}</p>
              <div className="row wrap small text-2" style={{ gap: 18 }}>
                <span>{p.category}</span>
                {p.schedule && <span>Schedule {fmtDate(p.schedule.startDate)} → {fmtDate(p.schedule.endDate)}</span>}
                {team && <span>Team {team.name}</span>}
              </div>
            </div>
            <Ring value={p.progress} size={112} />
          </div>
          <div className="divider" style={{ margin: '20px 0 14px' }} />
          <LifecycleStepper status={p.status} />
        </div>
      </Card>

      {/* Alerts for anything needing the client */}
      <div className="stack mt" style={{ gap: 12 }}>
        {p.status === 'Cancelled' && <Alert tone="red" icon={Ban} title="Project cancelled">{p.cancelReason || 'This request was cancelled.'}</Alert>}
        {proposal?.status === 'Pending' && (
          <Alert tone="amber" icon={BellRing} title={`Proposal awaiting your approval · ${countdown(proposal.expiresAt)}`} action={<Button size="sm" onClick={() => document.getElementById('proposal')?.scrollIntoView({ behavior: 'smooth' })}>Review</Button>}>
            Please respond before {fmtDateTime(proposal.expiresAt)}. Unanswered proposals are cancelled automatically. Reminders sent: {proposal.remindersSent?.length || 0}.
          </Alert>
        )}
        {proposal?.status === 'Approved' && p.status === 'Proposal Pending' && (
          <Alert tone="violet" icon={Clock} title="Proposal approved - awaiting initial deposit">
            Your project is confirmed once the deposit payment is verified by NovaTech Finance.
          </Alert>
        )}
        {awaitingCR.map((c) => (
          <Alert key={c.id} tone="amber" icon={GitPullRequestArrow} title={`Paid change request needs your approval: ${c.title}`} action={<div className="row"><Button size="sm" variant="success" loading={busy} onClick={() => crDecision(c, 'approve')}>Approve +{money(c.additionalCost)}</Button><Button size="sm" variant="ghost" onClick={() => crDecision(c, 'decline')}>Decline</Button></div>}>
            Development on this change will not begin until you approve the additional cost.
          </Alert>
        ))}
        {pendingInvoices.map((i) => (
          <Alert key={i.id} tone={i.status === 'Overdue' ? 'red' : 'blue'} icon={Receipt} title={`${i.type} invoice ${i.id} · ${money(i.amount)}`} action={<Button size="sm" onClick={() => setPayInv(i)}>Pay now</Button>}>
            {i.description} · due {fmtDate(i.dueDate)}
          </Alert>
        ))}
        {readyToAccept && (
          <Alert tone="green" icon={PackageCheck} title="All milestones achieved - ready for final acceptance" action={<Button size="sm" variant="success" onClick={() => setAcceptOpen(true)}>Accept final product</Button>}>
            Accepting completes the project, issues the final balance invoice and generates your final report.
          </Alert>
        )}
        {finalReportId && (
          <Alert tone="cyan" icon={FileText} title="Final project report available" action={<Button size="sm" variant="outline" onClick={() => nav(`/portal/reports/${finalReportId}`)}>Open report</Button>}>
            Includes full budget tracking, change requests, invoices and payments.
          </Alert>
        )}
      </div>

      <div className="grid g-main mt">
        <div className="stack">
          <Card title="Milestones" subtitle={`${p.milestonesAchieved} of ${p.milestonesTotal} achieved`} icon={Trophy}>
            <Milestones milestones={p.milestones} />
          </Card>

          {proposal && (
            <div id="proposal">
              <Card title={`Proposal ${proposal.id}`} subtitle={`Prepared by ${proposal.pmName} · sent ${fmtDate(proposal.sentAt)}`} icon={FileSignature} actions={<Badge status={proposal.status} />}>
                <p className="text-2" style={{ marginTop: 0, lineHeight: 1.6 }}>{proposal.scope}</p>
                <div className="grid g-3" style={{ gap: 12, margin: '14px 0' }}>
                  <div className="card" style={{ padding: 14, boxShadow: 'none' }}><div className="muted small">Project cost</div><div style={{ fontFamily: 'Sora', fontWeight: 700, fontSize: 18 }}>{money(proposal.cost)}</div></div>
                  <div className="card" style={{ padding: 14, boxShadow: 'none' }}><div className="muted small">Initial deposit</div><div style={{ fontFamily: 'Sora', fontWeight: 700, fontSize: 18 }}>{proposal.depositPercent}% · {money((proposal.cost * proposal.depositPercent) / 100, { compact: true })}</div></div>
                  <div className="card" style={{ padding: 14, boxShadow: 'none' }}><div className="muted small">Timeline</div><div style={{ fontFamily: 'Sora', fontWeight: 700, fontSize: 18 }}>{proposal.timelineWeeks} weeks</div></div>
                </div>
                <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Deliverables</div>
                <div className="row wrap" style={{ gap: 6 }}>{proposal.deliverables.map((d) => <span key={d} className="chip"><CheckCircle2 size={12} /> {d}</span>)}</div>
                {proposal.status === 'Pending' && (
                  <div className="row wrap" style={{ marginTop: 18 }}>
                    <Button variant="success" icon={CheckCircle2} loading={busy} onClick={() => respond('approve')}>Approve proposal</Button>
                    <Button variant="ghost" onClick={() => setReject(true)}>Request revision</Button>
                    <span className="muted small" style={{ marginLeft: 'auto' }}>Expires {fmtDateTime(proposal.expiresAt)} ({countdown(proposal.expiresAt)})</span>
                  </div>
                )}
                {proposal.clientComment && <div className="small muted" style={{ marginTop: 10 }}>Your comment: {proposal.clientComment}</div>}
              </Card>
            </div>
          )}

          <Card title="Change requests" icon={GitPullRequestArrow} actions={['Confirmed', 'In Development'].includes(p.status) && <Button size="sm" variant="outline" icon={Plus} onClick={() => setCrOpen(true)}>New</Button>}>
            <ChangeRequestList items={changeRequests} onClientDecision={crDecision} busy={busy} />
          </Card>

          <Card title="Meetings" subtitle="All meeting records are stored centrally" icon={CalendarClock} actions={p.status !== 'Cancelled' && <Button size="sm" variant="outline" icon={Plus} onClick={() => setMtOpen(true)}>Request</Button>}>
            <MeetingList items={meetings} />
          </Card>

          {(canFeedback || feedback) && (
            <Card title="Your feedback" icon={MessageSquareHeart}>
              {feedback ? (
                <div>
                  <Stars value={feedback.rating} size={20} />
                  <p className="text-2">{feedback.comment}</p>
                  <div className="muted small">Submitted {fmtDate(feedback.createdAt)}</div>
                </div>
              ) : (
                <div className="stack" style={{ gap: 14 }}>
                  <div className="grid g-2" style={{ gap: 12 }}>
                    {[['rating', 'Overall'], ['communication', 'Communication'], ['quality', 'Quality'], ['timeliness', 'Timeliness']].map(([k, l]) => (
                      <div key={k} className="row between"><span className="text-2">{l}</span><Stars value={fb[k]} size={20} onChange={(v) => setFb({ ...fb, [k]: v })} /></div>
                    ))}
                  </div>
                  <textarea className="textarea" placeholder="Tell us about your experience…" value={fb.comment} onChange={(e) => setFb({ ...fb, comment: e.target.value })} />
                  <div><Button loading={busy} onClick={submitFeedback}>Submit feedback</Button></div>
                  <div className="muted small">The project closes once the final payment is settled and feedback is submitted.</div>
                </div>
              )}
            </Card>
          )}
        </div>

        <div className="stack">
          <ContactCard title="Your project manager" person={pm} icon={UserRound} />
          {!pm && <Card title="Your project manager" icon={UserRound}><Empty title="Not assigned yet" text="A project manager will be assigned when your proposal is prepared." /></Card>}
          {financials.total > 0 && <FinancialSummary fin={financials} />}
          <Card title="Invoices" icon={Receipt}>
            {invoices.length === 0 ? <Empty title="No invoices yet" /> : invoices.map((i) => (
              <div key={i.id} className="list-item">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}><span className="mono small">{i.id}</span><Badge status={i.status} /></div>
                  <div className="small muted" style={{ marginTop: 3 }}>{i.type} · due {fmtDate(i.dueDate)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700 }}>{money(i.amount)}</div>
                  {['Unpaid', 'Overdue'].includes(i.status) && <Button size="sm" style={{ marginTop: 4 }} onClick={() => setPayInv(i)}>Pay</Button>}
                </div>
              </div>
            ))}
          </Card>
          <Card title="Project timeline" icon={History}>
            <div className="timeline">
              {timeline.slice(0, 12).map((t, i) => (
                <div key={i} className="tl-item" style={{ '--tone': toneVar({ success: 'green', warning: 'amber', danger: 'red' }[t.type] || 'cyan') }}>
                  <span className="dot" />
                  <div className="tt">{t.text}</div>
                  <div className="tm">{t.by} · {timeAgo(t.at)}</div>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Request details" icon={FileText}>
            <Kv items={[['Priority', p.priority], ['Budget range', p.budgetRange], ['Desired deadline', fmtDate(p.desiredDeadline)], ['Requested', fmtDate(p.createdAt)], ['Requirements', p.requirements]]} />
          </Card>
        </div>
      </div>

      <PaymentModal invoice={payInv} open={!!payInv} onClose={() => setPayInv(null)} onPaid={() => reload()} />
      <NewChangeRequestModal open={crOpen} onClose={() => setCrOpen(false)} defaultProjectId={p.id} onDone={reload} />
      <RequestMeetingModal open={mtOpen} onClose={() => setMtOpen(false)} defaultProjectId={p.id} onDone={reload} />
      <Modal open={reject} onClose={() => setReject(false)} title="Request proposal revision" footer={<><Button variant="ghost" onClick={() => setReject(false)}>Cancel</Button><Button loading={busy} onClick={() => respond('reject')}>Send to PM</Button></>}>
        <Field label="What would you like changed?"><textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
      </Modal>
      <Modal open={acceptOpen} onClose={() => setAcceptOpen(false)} title="Accept final product?" footer={<><Button variant="ghost" onClick={() => setAcceptOpen(false)}>Cancel</Button><Button variant="success" loading={busy} onClick={accept}>Accept & complete</Button></>}>
        <p className="text-2" style={{ lineHeight: 1.6, marginTop: 0 }}>
          You confirm that all deliverables for <b>{p.title}</b> are finished. The project will be marked <b>Completed</b>, the remaining balance of <b>{money(financials.uninvoiced)}</b> will be invoiced, and a final report with detailed budget tracking will be generated.
        </p>
      </Modal>
    </>
  );
}
