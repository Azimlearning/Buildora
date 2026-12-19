import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ChevronRight, AlertTriangle, X } from 'lucide-react';
import ComplianceScore from '../components/ComplianceScore.jsx';
import ReportDownload from '../components/ReportDownload.jsx';
import NotificationsPanel from '../components/NotificationsPanel.jsx';
import SchedulePanel from '../components/SchedulePanel.jsx';
import { getProject, getProjectAlerts, getProjectDocuments, uploadDocuments } from '../api/client.js';
import SourcesPanel from '../components/SourcesPanel.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import UploadModal from '../components/UploadModal.jsx';
import AgentPipelineModal from '../components/AgentPipelineModal.jsx';

const TABS = ['Overview', 'Schedule', 'Alerts', 'Compliance', 'Reports'];

function SkeletonProject() {
  return (
    <div className="flex w-full h-full p-6 animate-fade-in">
      <div className="w-64 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-10 rounded-lg" />)}
      </div>
      <div className="flex-1 space-y-4 px-6">
        <div className="skeleton h-10 w-80 rounded" />
        <div className="skeleton h-64 rounded-lg" />
      </div>
    </div>
  );
}

const clean = (v) => (v && v !== 'Unknown Contractor' && v !== 'Unnamed Project' ? v : null);

function scoreColor(score) {
  return score >= 80 ? '#15803d' : score >= 60 ? '#b45309' : '#b91c1c';
}

function HealthRing({ score, size = 120 }) {
  const color = scoreColor(score);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center flex-shrink-0" style={{ width: size, height: size }}>
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={radius} stroke="#e4e2dc" strokeWidth="9" fill="transparent" />
        <circle
          cx="60" cy="60" r={radius}
          stroke={color} strokeWidth="9" fill="transparent"
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-3xl font-bold font-outfit leading-none" style={{ color }}>{Math.round(score)}</span>
        <span className="text-[10px] text-[#6b6860] font-semibold uppercase tracking-wider mt-1">of 100</span>
      </div>
    </div>
  );
}

function StatTile({ label, value, sub, tone = 'neutral', onClick }) {
  const tones = {
    good: 'text-[#15803d]', warn: 'text-[#b45309]', bad: 'text-[#b91c1c]', neutral: 'text-[#1c1b18]',
  };
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={`card p-4 text-left flex flex-col gap-1 ${onClick ? 'cursor-pointer hover:border-[#f97316] transition-colors' : ''}`}
    >
      <span className="text-xs font-semibold text-[#57544e]">{label}</span>
      <span className={`text-2xl font-bold font-outfit leading-tight ${tones[tone]}`}>{value}</span>
      {sub && <span className="text-xs text-[#6b6860]">{sub}</span>}
    </Tag>
  );
}

function BreakdownBar({ label, weight, value, note }) {
  return (
    <li className="space-y-1.5">
      <div className="flex items-center justify-between gap-4 text-sm">
        <span className="font-medium text-[#3f3d38]">{label} <span className="text-[#6b6860] font-normal">· {weight}</span></span>
        <span className="font-bold text-[#1c1b18]">{note ?? `${Math.round(value)}%`}</span>
      </div>
      <div className="h-2 rounded-full bg-[#efede8] overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${note ? 0 : value}%`, background: scoreColor(value) }} />
      </div>
    </li>
  );
}

function OverviewTab({ project, alerts, onOpenTab }) {
  const f = project;

  const details = [
    { label: 'Contractor',        value: clean(f.contractor) },
    { label: 'Client',            value: clean(f.client) },
    { label: 'CIDB registration', value: f.cidb_registration },
    { label: 'CIDB grade',        value: f.cidb_grade },
    { label: 'Location',          value: f.location },
    { label: 'Contract value',    value: f.contract_value ? `RM ${Number(f.contract_value).toLocaleString('en-MY')}` : null },
    { label: 'Start date',        value: f.start_date },
    { label: 'Completion date',   value: f.end_date },
    { label: 'Project type',      value: f.project_type && f.project_type !== 'general' ? f.project_type : null },
    { label: 'Scope',             value: f.scope, wide: true },
  ];

  const health = project.health_score ?? 0;
  const breakdown = project.health_breakdown ?? {};
  const compliance = project.compliance_score?.score;
  const milestones = project.milestones ?? [];
  const late = (project.monitoring_results?.delay_alerts ?? []).length;
  const noSpendData = (project.monitoring_results?.metadata?.actual_cost_categories ?? 0) === 0;
  const urgent = alerts.filter((a) => a.type === 'urgent').length;

  return (
    <div className="space-y-6 animate-slide-up pb-8">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-tour="kpi-tiles">
        <StatTile label="Project health" value={`${Math.round(health)}`} sub="out of 100"
          tone={health >= 80 ? 'good' : health >= 60 ? 'warn' : 'bad'} />
        <StatTile label="CIDB compliance" value={compliance != null ? `${Math.round(compliance)}%` : '—'}
          sub={project.compliance_score?.status ? `Status: ${project.compliance_score.status}` : 'Not checked yet'}
          tone={compliance == null ? 'neutral' : compliance >= 70 ? 'good' : compliance >= 60 ? 'warn' : 'bad'}
          onClick={() => onOpenTab('Compliance')} />
        <StatTile label="Open alerts" value={alerts.length} sub={urgent ? `${urgent} urgent` : 'Nothing urgent'}
          tone={urgent ? 'bad' : alerts.length ? 'warn' : 'good'} onClick={() => onOpenTab('Alerts')} />
        <StatTile label="Schedule" value={milestones.length ? (late ? `${late} late` : 'On track') : '—'}
          sub={milestones.length ? `${milestones.length} milestones` : 'No milestones yet'}
          tone={!milestones.length ? 'neutral' : late ? 'bad' : 'good'} onClick={() => onOpenTab('Schedule')} />
      </div>

      {/* Details */}
      <section className="card p-6" aria-labelledby="details-heading" data-tour="project-details">
        <h3 id="details-heading" className="font-semibold text-lg text-[#1c1b18] font-outfit mb-4">Project details</h3>
        <dl className="grid grid-cols-2 gap-x-4 sm:gap-x-8 gap-y-4 text-sm">
          {details.map(({ label, value, wide }) => (
            <div key={label} className={`flex flex-col ${wide ? 'sm:col-span-2' : ''}`}>
              <dt className="text-xs font-semibold text-[#57544e]">{label}</dt>
              <dd className={`mt-1 ${value ? 'text-[#1c1b18] font-medium' : 'text-[#6b6860]'}`}>
                {value || 'Not found in documents'}
              </dd>
            </div>
          ))}
        </dl>
        {f.status === 'pending' && (
          <p className="mt-6 p-4 rounded-lg bg-[#fff7ed] border border-[#fed7aa] text-sm text-[#9a3412]">
            Upload documents and the agents will fill in these details automatically.
          </p>
        )}
      </section>

      {/* Health */}
      <section className="card p-6" aria-labelledby="health-heading" data-tour="health-score">
        <h3 id="health-heading" className="font-semibold text-lg text-[#1c1b18] font-outfit mb-5">Health score</h3>
        <div className="flex flex-col md:flex-row items-center gap-10">
          <HealthRing score={health} />
          <ul className="flex-1 w-full space-y-4 list-none pl-0">
            <BreakdownBar label="Schedule" weight="40%" value={breakdown.schedule ?? 0} />
            <BreakdownBar label="Cost" weight="35%" value={breakdown.cost ?? 0}
              note={noSpendData ? 'No spend recorded yet' : undefined} />
            <BreakdownBar label="CIDB compliance" weight="25%" value={breakdown.compliance ?? 0} />
          </ul>
        </div>
      </section>
    </div>
  );
}

export default function Project() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Overview');

  // On narrower screens start with the side panels collapsed so the main column has room
  const [leftCollapsed, setLeftCollapsed] = useState(() => window.innerWidth < 1280);
  const [rightCollapsed, setRightCollapsed] = useState(() => window.innerWidth < 1100);

  // Sources — merged from sessionStorage AND backend
  const [sources, setSources] = useState([]);
  const [selectedSources, setSelectedSources] = useState([]);

  // Job ID for SSE
  const [jobId] = useState(() => sessionStorage.getItem(`job_${id}`) || null);

  // Upload modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  // Agent pipeline modal — shown after upload
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [pipelineJobId, setPipelineJobId] = useState(null);
  const [uploadError, setUploadError] = useState(null);

  // Reload project, alerts and the document list from the server
  const refresh = async () => {
    try {
      const [projectData, alertsData, docsData] = await Promise.all([
        getProject(id),
        getProjectAlerts(id).catch(() => ({ alerts: [] })),
        getProjectDocuments(id).catch(() => null),
      ]);
      setProject(projectData);
      setAlerts(alertsData.alerts || []);
      if (docsData?.documents?.length) {
        const docs = docsData.documents.map(d => ({ id: d.id || d.name, name: d.name, type: d.type || 'document', fields: d.fields || {} }));
        sessionStorage.removeItem(`sources_${id}`); // the server list is now authoritative
        setSources(docs);
        setSelectedSources(docs.map(d => d.id));
      }
    } catch {
      // Non-fatal: keep showing the data we already have
    }
  };

  // Load project + alerts + documents
  useEffect(() => {
    setLoading(true);

    Promise.all([
      getProject(id),
      getProjectAlerts(id).catch(() => ({ alerts: [] })),
      getProjectDocuments(id).catch(() => ({ documents: [] })),
    ]).then(([projectData, alertsData, docsData]) => {
      setProject(projectData);
      setAlerts(alertsData.alerts || []);

      // Merge backend documents with sessionStorage sources
      const backendDocs = (docsData.documents || []).map(d => ({
        id: d.id || d.name,
        name: d.name,
        type: d.type || 'document',
        fields: d.fields || {},
      }));

      try {
        const stored = sessionStorage.getItem(`sources_${id}`);
        const sessionDocs = stored ? JSON.parse(stored) : [];
        // Deduplicate by name
        const allNames = new Set(backendDocs.map(d => d.name));
        const extras = sessionDocs.filter(s => !allNames.has(s.name));
        const merged = [...backendDocs, ...extras];
        setSources(merged);
        setSelectedSources(merged.map(s => s.id));
      } catch {
        setSources(backendDocs);
        setSelectedSources(backendDocs.map(d => d.id));
      }

      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, [id]);

  // Show pipeline modal automatically if there's a pending job (new project)
  useEffect(() => {
    if (jobId && !loading) {
      setPipelineJobId(jobId);
      setPipelineOpen(true);
    }
  }, [jobId, loading]);

  // Poll while pipeline running
  useEffect(() => {
    if (!jobId) return;
    const poll = setInterval(async () => {
      try {
        const [projectData, alertsData] = await Promise.all([
          getProject(id),
          getProjectAlerts(id).catch(() => ({ alerts: [] })),
        ]);
        setProject(projectData);
        setAlerts(alertsData.alerts || []);
        if (projectData.status === 'processed' || projectData.status === 'error') {
          clearInterval(poll);
        }
      } catch (e) {
        console.warn('[Buildora] Poll failed:', e.message);
      }
    }, 10_000);
    return () => clearInterval(poll);
  }, [id, jobId]);

  const handleUploadContinue = async (newFiles) => {
    const newSources = newFiles.map((f, i) => ({
      id: `new-${Date.now()}-${i}`,
      name: f.name,
      type: (f.type || '').startsWith('image') ? 'image' : 'document',
    }));
    setSources(prev => {
      const merged = [...prev, ...newSources];
      sessionStorage.setItem(`sources_${id}`, JSON.stringify(merged));
      return merged;
    });
    setSelectedSources(prev => [...prev, ...newSources.map(s => s.id)]);
    setUploadModalOpen(false);
    setUploadError(null);

    try {
      const result = await uploadDocuments(newFiles, id);
      if (!result?.job_id) throw new Error('The server did not start the analysis.');
      sessionStorage.setItem(`job_${id}`, result.job_id);
      setPipelineJobId(result.job_id);
      setPipelineOpen(true);
    } catch (e) {
      // Don't play a pretend pipeline run: say what happened
      setUploadError(`Upload failed: ${e.message}`);
      const failed = new Set(newSources.map(s => s.id));
      setSources(prev => prev.filter(s => !failed.has(s.id)));
      setSelectedSources(prev => prev.filter(s => !failed.has(s)));
    }
  };

  const handlePipelineComplete = async () => {
    setPipelineOpen(false);
    // Clear job from session storage so it doesn't run on reload
    sessionStorage.removeItem(`job_${id}`);
    
    await refresh();
  };

  if (loading) return <SkeletonProject />;
  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 p-8 text-center">
        <p className="font-semibold text-[#1c1b18]">Project not found</p>
        <p className="text-sm text-[#6b6860]">It may have been deleted, or the backend isn't running.</p>
        <button
          onClick={() => navigate('/')}
          className="mt-2 px-4 py-2 rounded-lg bg-[#f97316] text-white text-sm font-medium hover:bg-[#ea6c0a] transition-colors"
        >
          Back to projects
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-full h-full overflow-hidden bg-[#f7f6f3]">

      {/* LEFT PANEL */}
      <SourcesPanel
        collapsed={leftCollapsed}
        onToggleCollapse={() => setLeftCollapsed(!leftCollapsed)}
        sources={sources}
        setSources={setSources}
        selectedSources={selectedSources}
        setSelectedSources={setSelectedSources}
        onOpenUpload={() => setUploadModalOpen(true)}
      />

      {/* CENTER PANEL */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <div className="flex-1 overflow-y-auto custom-scrollbar">

          {/* Project header */}
          <div className="px-5 md:px-10 pt-5 pb-6 border-b border-[#e4e2dc] bg-white md:sticky md:top-0 z-10">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-[#6b6860] mb-2">
              <Link to="/" className="hover:text-[#1c1b18] transition-colors">Projects</Link>
              <ChevronRight className="w-3 h-3" aria-hidden="true" />
              <span className="text-[#1c1b18] font-medium truncate" aria-current="page">{project.name}</span>
            </nav>
            <h1 className="text-2xl font-bold text-[#1c1b18] leading-tight font-outfit">{project.name}</h1>
            <p className="text-[#6b6860] mt-0.5">{clean(project.contractor) || 'Contractor not identified yet'}</p>

            {/* Tabs */}
            <div role="tablist" aria-label="Project sections" className="flex gap-6 mt-6 border-b border-[#e4e2dc] -mb-6 overflow-x-auto">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  role="tab"
                  data-tour={`tab-${tab.toLowerCase()}`}
                  aria-selected={activeTab === tab}
                  onClick={() => setActiveTab(tab)}
                  className={`pb-3 text-sm font-semibold transition-colors relative cursor-pointer whitespace-nowrap ${
                    activeTab === tab ? 'text-[#c2410c]' : 'text-[#6b6860] hover:text-[#1c1b18]'
                  }`}
                >
                  {tab}
                  {tab === 'Alerts' && alerts.length > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-[#fee2e2] text-[#b91c1c] text-[10px] font-bold align-middle">
                      {alerts.length}
                    </span>
                  )}
                  {activeTab === tab && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#f97316] rounded-t-full" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {uploadError && (
            <div role="alert" className="mx-5 md:mx-10 mt-6 flex items-center gap-3 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1">{uploadError}</span>
              <button onClick={() => setUploadError(null)} aria-label="Dismiss" className="p-1 hover:text-red-950 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Tab Content */}
          <div className="p-5 md:p-10 max-w-4xl mx-auto w-full">
            {activeTab === 'Overview' && <OverviewTab project={project} alerts={alerts} onOpenTab={setActiveTab} />}
            {activeTab === 'Schedule' && <SchedulePanel projectId={id} onChanged={refresh} />}
            {activeTab === 'Alerts' && (
              <div className="space-y-6 pb-8 animate-slide-up">
                <NotificationsPanel projectId={id} />
              </div>
            )}
            {activeTab === 'Compliance' && <ComplianceScore projectId={id} />}
            {activeTab === 'Reports' && <ReportDownload projectId={id} project={project} />}
          </div>
        </div>
      </div>

      {/* RIGHT PANEL — Chat */}
      <ChatPanel
        collapsed={rightCollapsed}
        onToggleCollapse={() => setRightCollapsed(!rightCollapsed)}
        selectedSources={selectedSources}
        onRemoveSelectedSource={(srcId) => setSelectedSources(prev => prev.filter(s => s !== srcId))}
        sources={sources}
        projectId={id}
      />

      {/* Upload Modal */}
      <UploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onContinue={handleUploadContinue}
        projectName={project.name}
      />

      {/* Agent Pipeline Modal */}
      <AgentPipelineModal
        isOpen={pipelineOpen}
        jobId={pipelineJobId}
        onComplete={handlePipelineComplete}
      />
    </div>
  );
}
