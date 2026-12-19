/**
 * Buildora API Client
 * Centralizes ALL HTTP calls to the FastAPI backend.
 * No component should call fetch or axios directly.
 * @module client
 */

const BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

/**
 * Generic request helper with error handling.
 * @param {string} path - Endpoint path
 * @param {RequestInit} [options] - Fetch options
 * @returns {Promise<any>}
 */
async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(error.detail ?? 'Request failed');
  }
  return res.json();
}

/**
 * Upload construction documents and trigger AI orchestration.
 * POST /api/upload
 * @param {File[]} files - Array of files to upload
 * @param {string|null} projectId - Existing project ID (null for new project)
 * @param {string|null} projectTitle - New project title (required if projectId is null)
 * @returns {Promise<{ status: string, project_id: string, job_id: string, files: Array }>}
 */
export const uploadDocuments = async (files, projectId = null, projectTitle = null) => {
  const formData = new FormData();
  files.forEach(f => formData.append('files', f));
  if (projectId) formData.append('project_id', projectId);
  if (projectTitle) formData.append('project_title', projectTitle);

  const res = await fetch(`${BASE}/api/upload`, {
    method: 'POST',
    body: formData
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(error.detail ?? 'Upload failed');
  }

  return res.json();
};

/**
 * Legacy upload function - kept for backward compatibility.
 * @deprecated Use uploadDocuments instead
 */
export const uploadDocument = (formData) =>
  fetch(`${BASE}/upload`, { method: 'POST', body: formData }).then((res) => {
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  });

/**
 * Fetch all projects for the dashboard.
 * GET /projects
 * @returns {Promise<Project[]>}
 */
export const getProjects = () => request('/api/projects');

/**
 * Create a new project.
 * POST /projects
 * @param {{ name: string, contractor: string, location: string }} data
 * @returns {Promise<Project>}
 */
export const createProject = (data) =>
  request('/api/projects', { method: 'POST', body: JSON.stringify(data) });

/**
 * Get a single project by ID.
 * GET /projects/:id
 * @param {string} id - Project ID
 * @returns {Promise<Project>}
 */
export const getProject = (id) => request(`/api/projects/${id}`);

/**
 * Uploaded documents for a project (Sources panel).
 * GET /api/projects/:id/documents
 * @returns {Promise<{ documents: Array<{ id: string, name: string, type: string }> }>}
 */
export const getProjectDocuments = (id) => request(`/api/projects/${id}/documents`);

/**
 * Add a milestone. Monitoring (Agent B) re-runs on the server afterwards.
 * POST /api/milestones
 * @param {{ project_id: string, title: string, due_date: string, actual_end_date?: string, status?: string }} data
 */
export const postMilestone = (data) =>
  request('/api/milestones', { method: 'POST', body: JSON.stringify(data) });

/**
 * Update a milestone (e.g. record the actual finish date).
 * PATCH /api/milestones/:project_id/:milestone_id
 */
export const updateMilestone = (projectId, milestoneId, changes) =>
  request(`/api/milestones/${projectId}/${encodeURIComponent(milestoneId)}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });

/**
 * Get milestones for a project.
 * GET /milestones/:project_id
 * @param {string} projectId
 * @returns {Promise<Milestone[]>}
 */
export const getMilestones = (projectId) => request(`/api/milestones/${projectId}`);

/**
 * Fetch the generated report for a project.
 * GET /reports/:id
 * @param {string} id - Project ID
 * @returns {Promise<Report>}
 */
export const getReport = (id) => request(`/api/reports/${id}`);

/**
 * Trigger report generation for a project.
 * POST /reports/:id/generate
 * @param {string} id - Project ID
 * @returns {Promise<{ status: string }>}
 */
export const generateReport = (id) =>
  request(`/api/reports/${id}/generate`, { method: 'POST' });

/**
 * Get compliance score for a project.
 * GET /compliance/:id
 * @param {string} id - Project ID
 * @returns {Promise<ComplianceResult>}
 */
export const getComplianceScore = (id) => request(`/api/compliance/${id}`);

/**
 * Get notifications/alerts for a project (Agent D).
 * GET /api/notifications/:id
 * @param {string} id - Project ID
 * @returns {Promise<{ project_id: string, count: number, notifications: Notification[] }>}
 */
export const getNotifications = (id) => request(`/api/notifications/${id}`).catch(() => ({
  project_id: id,
  count: 0,
  notifications: [],
}));

/**
 * Trigger Agent D to process alerts for a project.
 * POST /api/notifications/:id
 * @param {string} id - Project ID
 * @returns {Promise<Object>}
 */
export const triggerNotifications = (id) =>
  request(`/api/notifications/${id}`, { method: 'POST' });

/**
 * Returns the full SSE URL for agent streaming.
 * Used by AgentPipelineModal (EventSource).
 * GET /agent-stream/:jobId
 * @param {string} jobId
 * @returns {string} SSE URL
 */
export const getAgentStreamUrl = (jobId) => `${BASE}/api/agent-stream/${jobId}`;

/**
 * Get dynamic alerts for a project.
 * GET /api/projects/:id/alerts
 * @param {string} projectId - Project ID
 * @returns {Promise<{ alerts: Array<{ id: number, type: string, text: string }> }>}
 */
export const getProjectAlerts = (projectId) => request(`/api/projects/${projectId}/alerts`);

/**
 * Delete a project and all associated data.
 * DELETE /api/projects/:id
 * @param {string} id - Project ID
 * @returns {Promise<{ status: string, project_id: string }>}
 */
export const deleteProject = (id) =>
  request(`/api/projects/${id}`, { method: 'DELETE' });
