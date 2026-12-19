import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getProjects, uploadDocuments, deleteProject } from '../api/client.js';
import { Plus, MapPin, Trash2, Search, AlertTriangle, RefreshCw, Loader2, WifiOff, FolderPlus } from 'lucide-react';
import UploadModal from '../components/UploadModal.jsx';

function scoreColor(score) {
  return score >= 80 ? '#15803d' : score >= 60 ? '#b45309' : '#b91c1c';
}

function HealthRing({ score }) {
  const color = scoreColor(score);
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;
  return (
    <div className="relative w-12 h-12 flex items-center justify-center flex-shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r={radius} stroke="#efede8" strokeWidth="4" fill="transparent" />
        <circle cx="22" cy="22" r={radius} stroke={color} strokeWidth="4" fill="transparent"
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
          className="transition-all duration-1000 ease-out" />
      </svg>
      <span className="absolute text-[13px] font-bold" style={{ color }}>{Math.round(score)}</span>
    </div>
  );
}

function timeAgo(iso) {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return null;
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(t).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
}

function ProjectCard({ p, onOpen, onDelete, tourTarget }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const compliance = p.compliance_score?.score;
  const contractor = p.contractor && p.contractor !== 'Unknown Contractor' ? p.contractor : null;
  const updated = timeAgo(p.updated_at || p.created_at);
  const processing = p.status === 'processing';

  const remove = async (e) => {
    e.stopPropagation();
    setDeleting(true);
    await onDelete(p.id);
    setDeleting(false);
  };

  return (
    <div
      role="link"
      tabIndex={0}
      data-tour={tourTarget}
      onClick={() => onOpen(p.id)}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(p.id); }}
      aria-label={`Open project ${p.name}`}
      className="group relative flex flex-col gap-4 rounded-xl bg-white border border-[#e4e2dc] p-5 cursor-pointer hover:border-[#f97316] hover:shadow-[0_4px_16px_rgba(28,27,24,0.08)] transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-outfit text-[17px] font-semibold text-[#1c1b18] leading-snug truncate">{p.name}</h2>
          <p className="text-sm text-[#57544e] truncate mt-0.5">{contractor ?? 'Contractor not identified yet'}</p>
        </div>
        {!confirming ? (
          <button
            aria-label={`Delete project ${p.name}`}
            title="Delete project"
            onClick={(e) => { e.stopPropagation(); setConfirming(true); }}
            className="p-1.5 rounded-md text-[#8a8784] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-red-600 hover:bg-red-50 transition-all cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        ) : (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <span className="text-xs text-red-700 font-medium">Delete?</span>
            <button onClick={remove} disabled={deleting}
              className="text-xs font-semibold px-2 py-1 rounded-md bg-red-600 text-white hover:bg-red-700 cursor-pointer">
              {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Yes'}
            </button>
            <button onClick={() => setConfirming(false)}
              className="text-xs font-semibold px-2 py-1 rounded-md text-[#57544e] hover:bg-[#f3f1ec] cursor-pointer">No</button>
          </div>
        )}
      </div>

      {p.location && (
        <p className="flex items-center gap-1.5 text-xs text-[#6b6860] -mt-2 truncate">
          <MapPin className="w-3.5 h-3.5 flex-shrink-0" /> <span className="truncate">{p.location}</span>
        </p>
      )}

      <div className="mt-auto flex items-center gap-4 pt-4 border-t border-[#f0eee9]">
        <HealthRing score={p.health_score ?? 0} />
        <div className="flex flex-col">
          <span className="text-xs text-[#6b6860]">Health</span>
          <span className="text-sm font-semibold text-[#1c1b18]">{Math.round(p.health_score ?? 0)}/100</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-[#6b6860]">CIDB compliance</span>
          <span className="text-sm font-semibold" style={{ color: compliance != null ? scoreColor(compliance) : '#8a8784' }}>
            {compliance != null ? `${Math.round(compliance)}%` : '—'}
          </span>
        </div>
        <span className="ml-auto text-xs text-[#6b6860] text-right">
          {processing ? 'Analysing…' : updated ? `Updated ${updated}` : ''}
        </span>
      </div>
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');

  function loadProjects() {
    setLoading(true);
    setLoadError(null);
    getProjects()
      .then((data) => setProjects(Array.isArray(data) ? data : []))
      .catch((err) => setLoadError(err.message || 'Network error'))
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadProjects(); }, []);

  const handleDeleteProject = async (projectId) => {
    setActionError(null);
    try {
      await deleteProject(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err) {
      setActionError(`Couldn't delete the project: ${err.message || 'unknown error'}`);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const recency = (p) => Date.parse(p.updated_at || p.created_at || '') || 0;
  const filteredProjects = projects
    .filter((p) => !q || [p.name, p.contractor, p.location].some((v) => (v || '').toLowerCase().includes(q)))
    .sort((a, b) => {
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'health') return (b.health_score || 0) - (a.health_score || 0);
      return recency(b) - recency(a);
    });

  // Hosted demo: open a sample project and replay its recorded pipeline run
  const handleSample = (sample) => {
    sessionStorage.setItem(`job_${sample.projectId}`, sample.jobId);
    setIsModalOpen(false);
    navigate(`/project/${sample.projectId}`);
  };

  const handleCreateProject = async (files, projectTitle) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      const { project_id, job_id } = await uploadDocuments(files, null, projectTitle || 'New Project');
      if (job_id) sessionStorage.setItem(`job_${project_id}`, job_id); // Project page connects to the live stream
      sessionStorage.setItem(`sources_${project_id}`, JSON.stringify(
        files.map((f) => ({ id: f.name, name: f.name, type: f.type?.startsWith('image') ? 'image' : 'document' }))
      ));
      setIsModalOpen(false);
      setUploading(false);
      navigate(`/project/${project_id}`);
    } catch (err) {
      setUploadError(err.message || 'Upload failed. Please try again.');
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#f7f6f3] overflow-y-auto">
      <div className="px-6 md:px-12 py-10 w-full max-w-[1280px] mx-auto">
        {/* Page header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-[28px] font-bold text-[#1c1b18] tracking-tight font-outfit">Projects</h1>
            <p className="text-[#6b6860] mt-1">
              {loading ? 'Loading…' : `${projects.length} project${projects.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative" data-tour="projects-tools">
              <Search className="w-4 h-4 text-[#8a8784] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="project-search" className="sr-only">Search projects</label>
              <input
                id="project-search"
                type="search"
                placeholder="Search projects"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input text-sm w-64 bg-white"
                style={{ paddingLeft: 36 }} /* .input sets padding and outranks Tailwind utilities */
              />
            </div>
            <label htmlFor="project-sort" className="text-sm text-[#57544e] font-medium">Sort</label>
            <select
              id="project-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="text-sm bg-white border border-[#e4e2dc] rounded-lg px-3 py-2 cursor-pointer outline-none focus:border-[#f97316]"
            >
              <option value="recent">Recently updated</option>
              <option value="name">Name</option>
              <option value="health">Health score</option>
            </select>
            <button
              data-tour="new-project"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#f97316] text-white text-sm font-semibold hover:bg-[#ea6c0a] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New project
            </button>
          </div>
        </div>

        {actionError && (
          <div role="alert" className="mb-6 flex items-center gap-3 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            <AlertTriangle className="w-4 h-4" /> {actionError}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
            {[1, 2, 3].map((i) => <div key={i} className="skeleton h-[188px] rounded-xl" />)}
          </div>
        ) : loadError ? (
          <div className="card p-10 flex flex-col items-center text-center gap-3 max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center"><WifiOff className="w-6 h-6 text-red-600" /></div>
            <h2 className="font-outfit text-lg font-semibold text-[#1c1b18]">Can't reach the Buildora server</h2>
            <p className="text-sm text-[#6b6860]">
              Check that the backend is running on port 8000, then try again. ({loadError})
            </p>
            <button onClick={loadProjects}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1c1b18] text-white text-sm font-semibold hover:bg-black cursor-pointer">
              <RefreshCw className="w-4 h-4" /> Try again
            </button>
          </div>
        ) : projects.length === 0 ? (
          <div className="card p-10 flex flex-col items-center text-center gap-3 max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-full bg-[#fff7ed] flex items-center justify-center"><FolderPlus className="w-6 h-6 text-[#c2410c]" /></div>
            <h2 className="font-outfit text-lg font-semibold text-[#1c1b18]">No projects yet</h2>
            <p className="text-sm text-[#6b6860]">
              Upload a contract, permit application or schedule. The agents extract the details,
              check CIDB compliance, watch the schedule and prepare your reports.
            </p>
            <button onClick={() => setIsModalOpen(true)}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#f97316] text-white text-sm font-semibold hover:bg-[#ea6c0a] cursor-pointer">
              <Plus className="w-4 h-4" /> Create your first project
            </button>
          </div>
        ) : filteredProjects.length === 0 ? (
          <p className="text-sm text-[#6b6860] py-10 text-center">No projects match “{searchQuery}”.</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
            {filteredProjects.map((p, i) => (
              <ProjectCard key={p.id} p={p} tourTarget={i === 0 ? 'project-card' : undefined} onOpen={(pid) => navigate(`/project/${pid}`)} onDelete={handleDeleteProject} />
            ))}
          </div>
        )}
      </div>

      <UploadModal
        isOpen={isModalOpen}
        onClose={() => { if (!uploading) { setIsModalOpen(false); setUploadError(null); } }}
        onContinue={handleCreateProject}
        onSample={handleSample}
        projectName={null}
        uploading={uploading}
        error={uploadError}
      />
    </div>
  );
}
