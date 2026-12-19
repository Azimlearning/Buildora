/**
 * Hosted-demo onboarding (azimskill:onboardingv2): welcome intro, a chaptered tour that opens every page and tab,
 * and the "Hosted demo" pill (checklist, replay, what is real). Mounted once in App.jsx; renders nothing itself.
 * Only the demo build (VITE_DEMO=1) loads it, so local runs never see it.
 */
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEMO_SAMPLES, REPO_URL } from './index.js';

const sample = DEMO_SAMPLES[0];
const PROJECT = sample ? `/project/${sample.projectId}` : '/';

/** Open a collapsed side panel (narrow screens) for a step, and close it again afterwards so it doesn't
 *  cover the page for the next chapters. Panels that were already open are left alone. */
const opened = {};
const expand = (name) => () => {
  const btn = document.querySelector(`[aria-label="Expand ${name} Panel"]`);
  opened[name] = !!btn;
  btn?.click();
  return new Promise((r) => setTimeout(r, 150));
};
const collapse = (name) => () => {
  if (opened[name]) document.querySelector(`[aria-label="Collapse ${name} Panel"]`)?.click();
  opened[name] = false;
};
/** Close the upload window after its step. */
const closeUpload = () => document.querySelector('[aria-label="Close modal"]')?.click();

/** On a phone the tab row scrolls sideways: bring the tab into view before asking for a press. */
const showTab = (name) => () => {
  document.querySelector(`[data-tour="tab-${name}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  return new Promise((r) => setTimeout(r, 200));
};

/** Steps after a "press it" step must also work when the visitor pressed Next instead:
 *  do the press for them if its result isn't on screen yet. */
const ensureUploadOpen = () => {
  if (!document.querySelector('[data-tour="demo-samples"]')) {
    document.querySelector('[data-tour="new-project"]')?.click();
  }
  return new Promise((r) => setTimeout(r, 250));
};
const ensureTab = (name) => () => {
  const tab = document.querySelector(`[data-tour="tab-${name}"]`);
  if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click();
  return new Promise((r) => setTimeout(r, 250));
};
const ensureChatOpen = () => {
  document.querySelector('[aria-label="Expand Chat Panel"]')?.click();
  return new Promise((r) => setTimeout(r, 150));
};

async function mascotPictures() {
  // Draw the real mascot components into the intro's 160x120 picture frames
  const [{ renderToStaticMarkup }, { default: AgentMascot }, { LogoMark }] = await Promise.all([
    import('react-dom/server'),
    import('../components/brand/AgentMascot.jsx'),
    import('../components/brand/Logo.jsx'),
  ]);
  const place = (node, x, y) => `<g transform="translate(${x},${y})">${renderToStaticMarkup(node)}</g>`;
  const crew = ['a', 'b', 'c', 'd', 'e'];
  return {
    brand: place(<LogoMark size={64} />, 48, 14) +
      crew.map((a, i) => place(<AgentMascot agent={a} state="idle" size={26} />, 15 + i * 27, 86)).join(''),
    crew: crew.map((a, i) => place(<AgentMascot agent={a} state="running" size={44} />, [8, 58, 108, 33, 83][i], i < 3 ? 6 : 62)).join(''),
    done: crew.map((a, i) => place(<AgentMascot agent={a} state="done" size={30} />, 8 + i * 30, 44)).join(''),
  };
}

function config(navigate, pictures) {
  return {
    app: 'Buildora.',
    brandSub: 'Hosted demo',
    user: 'visitor',
    storageKey: 'buildora',
    version: 1,
    navigate: (route) => navigate(route),
    onRoute: (route) => window.location.pathname === route,
    scrollOffset: 72,
    launcher: {
      label: 'Hosted demo',
      position: { right: '16px', bottom: '16px' },
      info: {
        title: 'Buildora, hosted demo',
        lines: [
          'Pipeline runs, compliance checks, alerts and reports are replayed from recordings of the real backend on two sample projects.',
          'Chat is live on free AI models (a few questions per visitor). Nothing you do is stored.',
          'Built at UM Hackathon 2026 (April 2026) by team DANG WANGI.',
        ],
        links: [{ text: 'Source code on GitHub', href: REPO_URL }],
      },
    },
    slides: [
      {
        title: 'Buildora.',
        body: [
          'An AI assistant for Malaysian construction projects.',
          'Upload contracts, permit applications and schedules: AI agents pull out the details, watch the schedule and costs, check <b>CIDB / DBKL compliance</b>, raise alerts and write your reports.',
        ],
        picture: pictures?.brand,
      },
      {
        title: 'Meet the crew',
        body: ['Five agents work through every upload, one after another. Open a sample project, watch them work, then explore what they found.'],
        grid: [
          { name: 'A, Document Reader', text: 'pulls contractor, dates, value, milestones' },
          { name: 'B, Schedule Monitor', text: 'spots delays and cost overruns' },
          { name: 'C, CIDB Compliance', text: 'checks the DBKL document checklist' },
          { name: 'D, Alerts', text: 'tells the team what needs action' },
          { name: 'E, Reports', text: 'writes the PDF summary and Excel tracker' },
        ],
        picture: pictures?.crew,
      },
      {
        title: "What's real here",
        body: [
          'The agents\' results (extraction, schedule alerts, compliance, reports) are <b>replayed from recordings</b> of the real backend on two sample projects.',
          'The project chat is <b>live</b>, on free AI models. Nothing you do is stored.',
        ],
        event: 'UM Hackathon 2026, April 2026, team DANG WANGI',
        picture: pictures?.done,
      },
    ],
    chapters: [
      {
        id: 'around', title: 'Getting around', summary: 'Find your way', route: '/',
        steps: [{ target: 'nav-projects', title: 'Projects', text: 'Every project lives here; this link always brings you back.' }],
      },
      {
        id: 'projects', title: 'Your projects', summary: 'Projects at a glance', route: '/',
        steps: [
          { target: 'project-card', title: 'A project at a glance', text: "Each card shows the project's health and CIDB compliance. Open one for the details." },
          { target: 'projects-tools', title: 'Find a project', text: 'Search by name, contractor or location.' },
          { target: 'new-project', title: 'Start a project', text: 'Press New project to add documents.', action: 'click' },
          { target: 'demo-samples', before: ensureUploadOpen, title: 'Replay a sample', text: 'In this demo, pick a sample to watch the five agents process its documents live.', after: closeUpload },
        ],
      },
      {
        id: 'overview', title: 'Project overview', summary: 'Health and key facts', route: PROJECT,
        steps: [
          { target: 'tab-overview', before: showTab('overview'), title: 'Overview', text: 'Start here for the whole picture.', action: 'click', optional: true },
          { target: 'kpi-tiles', before: ensureTab('overview'), title: 'At a glance', text: 'Health, compliance, open alerts and schedule. Each tile opens its tab.' },
          { target: 'project-details', before: ensureTab('overview'), title: 'What the agents found', text: 'Agent A read these details straight from the uploaded documents.' },
          { target: 'health-score', before: ensureTab('overview'), title: 'Health score', text: 'Schedule, cost and compliance, weighted 40 / 35 / 25.' },
        ],
      },
      {
        id: 'sources', title: 'Your documents', summary: 'Sources behind it', route: PROJECT,
        steps: [{
          target: 'sources-list', title: 'Sources', before: expand('Sources'), after: collapse('Sources'),
          text: 'The documents behind this project. Open one to see exactly what was extracted from it.',
        }],
      },
      {
        id: 'schedule', title: 'Schedule', summary: 'Milestones and delays', route: PROJECT,
        steps: [
          { target: 'tab-schedule', before: showTab('schedule'), title: 'Schedule tab', text: 'Milestones from the schedule document, planned against actual.', action: 'click' },
          { target: 'schedule-table', before: ensureTab('schedule'), title: 'Late milestones', text: 'Red badges show how many days late; Agent B raises an alert for each.' },
          { target: 'add-milestone', before: ensureTab('schedule'), title: 'Keep it current', text: 'Record finish dates or add milestones, and alerts and health update at once (saving is off in this demo).' },
        ],
      },
      {
        id: 'alerts', title: 'Alerts', summary: 'What needs action', route: PROJECT,
        steps: [
          { target: 'tab-alerts', before: showTab('alerts'), title: 'Alerts tab', text: 'Everything Agent D flagged for this project.', action: 'click' },
          { target: 'alerts-list', before: ensureTab('alerts'), title: 'Alerts', text: 'Filter by severity; each alert says what happened and what to do next.' },
        ],
      },
      {
        id: 'compliance', title: 'Compliance', summary: 'CIDB / DBKL checklist', route: PROJECT,
        steps: [
          { target: 'tab-compliance', before: showTab('compliance'), title: 'Compliance tab', text: "Agent C's check against the DBKL planning-permission checklist.", action: 'click' },
          { target: 'compliance-score', before: ensureTab('compliance'), title: 'Score', text: 'The share of required documents already submitted.' },
          { target: 'compliance-sections', before: ensureTab('compliance'), title: 'Checklist', text: 'Every document, by section. Red ones are still missing.' },
        ],
      },
      {
        id: 'reports', title: 'Reports', summary: 'PDF and Excel', route: PROJECT,
        steps: [
          { target: 'tab-reports', before: showTab('reports'), title: 'Reports tab', text: "Agent E's reports for stakeholders.", action: 'click' },
          { target: 'report-cards', before: ensureTab('reports'), title: 'PDF and Excel', text: 'Download the executive summary and the cost tracker.' },
          { target: 'cidb-docs', before: ensureTab('reports'), title: 'CIDB documents', text: 'Checklists and registers for each construction stage.' },
        ],
      },
      {
        id: 'chat', title: 'Ask the assistant', summary: 'Live AI answers', route: PROJECT,
        steps: [
          {
            target: 'chat-suggestions', title: 'Ask about the project', before: expand('Chat'),
            text: "Press a question: a free AI model answers from this project's own data.", action: 'click', afterClickMs: 400,
          },
          { target: 'chat-input', before: ensureChatOpen, title: 'Your own question', text: 'Ask anything about the project. The Hosted demo pill (bottom right) replays any chapter.', after: collapse('Chat') },
        ],
      },
    ],
  };
}

export default function Onboarding() {
  const navigate = useNavigate();
  useEffect(() => {
    let cancelled = false;
    mascotPictures()
      .catch(() => null)
      .then((pictures) => {
        if (cancelled || window.OB_CONFIG) return;
        window.OB_CONFIG = config(navigate, pictures);
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = '/onboarding/ob-tour.css';
        document.head.appendChild(css);
        const script = document.createElement('script');
        script.src = '/onboarding/ob-tour.js';
        script.defer = true;
        document.body.appendChild(script);
      });
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once: ob-tour.js ignores a second load
  return null;
}
