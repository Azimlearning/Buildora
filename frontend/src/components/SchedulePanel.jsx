/**
 * SchedulePanel.jsx — project milestones: planned vs actual, delays, and editing.
 * Milestones come from Agent A (schedule documents) or are added here.
 * Every change re-runs Agent B on the server, so alerts and health update.
 *
 * API: GET /api/milestones/:id, POST /api/milestones, PATCH /api/milestones/:id/:milestoneId
 */
import { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Loader2, Plus, AlertTriangle, X } from 'lucide-react';
import { getMilestones, postMilestone, updateMilestone } from '../api/client.js';

const DAY = 24 * 60 * 60 * 1000;

function parse(d) {
  const t = d ? Date.parse(d) : NaN;
  return Number.isNaN(t) ? null : t;
}

function fmt(d) {
  const t = parse(d);
  return t ? new Date(t).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

/** Days late: finished late, or not finished and past due. */
function delayDays(m, today = Date.now()) {
  const planned = parse(m.planned_end_date);
  if (!planned) return 0;
  const actual = parse(m.actual_end_date);
  if (actual) return Math.max(0, Math.round((actual - planned) / DAY));
  if (m.status === 'completed') return 0;
  return Math.max(0, Math.round((today - planned) / DAY));
}

function StatusBadge({ m }) {
  const late = delayDays(m);
  const done = m.status === 'completed' || (m.actual_end_date && late === 0);
  const cfg = done && late === 0
    ? { label: 'Completed', cls: 'bg-green-50 text-green-700 border-green-200' }
    : late > 0
      ? { label: `${late}d late`, cls: 'bg-red-50 text-red-700 border-red-200' }
      : { label: m.status === 'not_started' ? 'Not started' : 'On track', cls: 'bg-[#f3f1ec] text-[#57544e] border-[#e4e2dc]' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function RecordFinish({ projectId, milestone, onSaved }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateMilestone(projectId, milestone.milestone_id, { actual_end_date: date, status: 'completed' });
      setOpen(false);
      onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs font-semibold text-[#c2410c] hover:text-[#9a3412] cursor-pointer whitespace-nowrap"
      >
        Record finish
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      <label className="sr-only" htmlFor={`finish-${milestone.milestone_id}`}>Actual finish date</label>
      <input
        id={`finish-${milestone.milestone_id}`}
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="text-xs border border-[#d6d3cc] rounded-md px-1.5 py-1"
      />
      <button
        onClick={save}
        disabled={saving || !date}
        className="text-xs font-semibold px-2 py-1 rounded-md bg-[#1c1b18] text-white disabled:opacity-50 cursor-pointer"
      >
        {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
      </button>
      <button onClick={() => setOpen(false)} aria-label="Cancel" className="p-1 text-[#6b6860] hover:text-[#1c1b18] cursor-pointer">
        <X className="w-3.5 h-3.5" />
      </button>
      {error && <span className="text-[11px] text-red-600">{error}</span>}
    </div>
  );
}

function AddMilestone({ projectId, onSaved }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !due) {
      setError('Enter a name and a due date.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await postMilestone({ project_id: projectId, title: title.trim(), due_date: due, status: 'in_progress' });
      setTitle('');
      setDue('');
      setOpen(false);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button
        data-tour="add-milestone"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-lg border border-[#e4e2dc] bg-white hover:border-[#f97316] hover:text-[#c2410c] transition-colors cursor-pointer"
      >
        <Plus className="w-4 h-4" /> Add milestone
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="card p-4 flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1 flex-1 min-w-[200px]">
        <label htmlFor="ms-title" className="text-xs font-semibold text-[#57544e]">Milestone</label>
        <input
          id="ms-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Roof slab completion"
          className="text-sm border border-[#d6d3cc] rounded-lg px-3 py-2 focus:border-[#f97316] outline-none"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="ms-due" className="text-xs font-semibold text-[#57544e]">Due date</label>
        <input
          id="ms-due"
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
          className="text-sm border border-[#d6d3cc] rounded-lg px-3 py-2 focus:border-[#f97316] outline-none"
        />
      </div>
      <button
        type="submit"
        disabled={saving}
        className="text-sm font-semibold px-4 py-2 rounded-lg bg-[#f97316] text-white hover:bg-[#ea6c0a] disabled:opacity-60 cursor-pointer"
      >
        {saving ? 'Saving…' : 'Add'}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-sm px-3 py-2 text-[#6b6860] hover:text-[#1c1b18] cursor-pointer">
        Cancel
      </button>
      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </form>
  );
}

export default function SchedulePanel({ projectId, onChanged }) {
  const [milestones, setMilestones] = useState(null);
  const [error, setError] = useState(null);

  const load = () =>
    getMilestones(projectId)
      .then((d) => { setMilestones(d.milestones || []); setError(null); })
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  const saved = () => { load(); onChanged?.(); };

  if (error) {
    return (
      <div className="card p-6 flex items-center gap-3 text-sm text-red-700">
        <AlertTriangle className="w-4 h-4" /> Couldn't load milestones: {error}
      </div>
    );
  }
  if (!milestones) {
    return <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12 rounded-lg" />)}</div>;
  }

  const sorted = [...milestones].sort((a, b) => (parse(a.planned_end_date) ?? 0) - (parse(b.planned_end_date) ?? 0));
  const late = sorted.filter((m) => delayDays(m) > 0).length;
  const done = sorted.filter((m) => m.status === 'completed').length;

  return (
    <div className="space-y-4 animate-slide-up pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-semibold text-lg text-[#1c1b18] font-outfit">Schedule</h3>
          <p className="text-sm text-[#6b6860]">
            {sorted.length
              ? `${sorted.length} milestones · ${done} completed · ${late} late`
              : 'No milestones yet. Upload a schedule document or add them here.'}
          </p>
        </div>
        <AddMilestone projectId={projectId} onSaved={saved} />
      </div>

      {sorted.length > 0 && (
        <div className="card overflow-x-auto" data-tour="schedule-table">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-[#57544e] border-b border-[#e4e2dc]">
                <th scope="col" className="px-4 py-3">Milestone</th>
                <th scope="col" className="px-4 py-3">Planned</th>
                <th scope="col" className="px-4 py-3">Actual</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((m) => (
                <tr key={m.milestone_id} className="border-b last:border-0 border-[#f0eee9] hover:bg-[#faf9f7]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-[#8a8784] flex-shrink-0" />
                      <span className="font-medium text-[#1c1b18]">{m.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#57544e] whitespace-nowrap">{fmt(m.planned_end_date)}</td>
                  <td className="px-4 py-3 text-[#57544e] whitespace-nowrap">{fmt(m.actual_end_date)}</td>
                  <td className="px-4 py-3"><StatusBadge m={m} /></td>
                  <td className="px-4 py-3 text-right">
                    {m.status === 'completed'
                      ? <CheckCircle2 className="w-4 h-4 text-green-600 inline" aria-label="Completed" />
                      : <RecordFinish projectId={projectId} milestone={m} onSaved={saved} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
