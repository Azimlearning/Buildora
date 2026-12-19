/**
 * AgentMascot — the Buildora crew.
 *
 * Every agent is the same little hard-hat blob; only the hat colour and the
 * tool it carries change with its job:
 *   A  Document Reader     magnifying glass
 *   B  Schedule Monitor    stopwatch
 *   C  CIDB Compliance     shield with tick
 *   D  Alerts & Reminders  bell
 *   E  Report Generator    report with bar chart
 *
 * state: 'idle' | 'running' | 'done' | 'error'
 */

import { AGENT_CREW } from './crew.js';

const INK = '#1c1b18';
const BODY = '#fbe3c4';
const BODY_SHADE = '#f2cfa3';

function Tool({ agent, color }) {
  const stroke = { stroke: INK, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (agent) {
    case 'a': // magnifying glass
      return (
        <g>
          <line x1="53" y1="53" x2="59" y2="59" {...stroke} strokeWidth="3.2" />
          <circle cx="48.5" cy="48.5" r="6.5" fill="#e0f2fe" {...stroke} />
          <path d="M45.5 46.5a3.5 3.5 0 0 1 3-2" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="48.5" cy="48.5" r="6.5" fill="none" stroke={color} strokeWidth="1.2" />
        </g>
      );
    case 'b': // stopwatch
      return (
        <g>
          <rect x="46.5" y="38.5" width="5" height="3" rx="1" fill={color} {...stroke} strokeWidth="1.6" />
          <circle cx="49" cy="50" r="8" fill="#fff" {...stroke} />
          <circle cx="49" cy="50" r="8" fill="none" stroke={color} strokeWidth="1.4" opacity="0.6" />
          <line x1="49" y1="50" x2="49" y2="45.5" {...stroke} strokeWidth="1.8" />
          <line x1="49" y1="50" x2="52" y2="51.5" {...stroke} strokeWidth="1.8" />
        </g>
      );
    case 'c': // shield with tick
      return (
        <g>
          <path d="M49 40.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" fill={color} {...stroke} />
          <path d="M45.5 50l2.5 2.5 5-5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'd': // bell
      return (
        <g>
          <path d="M42.5 54.5h13c-1.6-1.6-2.3-3.3-2.3-6v-2.3a4.2 4.2 0 0 0-8.4 0v2.3c0 2.7-.7 4.4-2.3 6z" fill={color} {...stroke} />
          <path d="M47.3 57a1.9 1.9 0 0 0 3.4 0" fill="none" {...stroke} />
          <line x1="49" y1="40" x2="49" y2="42" {...stroke} />
          <path d="M57.5 43.5c1 .9 1.6 2.1 1.8 3.5M40.5 43.5c-1 .9-1.6 2.1-1.8 3.5" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case 'e': // report with bars
    default:
      return (
        <g>
          <rect x="41.5" y="40" width="15" height="19" rx="2" fill="#fff" {...stroke} />
          <rect x="44.5" y="50" width="2.4" height="5.5" rx="0.6" fill={color} />
          <rect x="48.2" y="46.5" width="2.4" height="9" rx="0.6" fill={color} />
          <rect x="51.9" y="48.5" width="2.4" height="7" rx="0.6" fill={color} />
          <line x1="44.5" y1="43.5" x2="53.5" y2="43.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
        </g>
      );
  }
}

function Face({ state }) {
  if (state === 'done') {
    return (
      <g fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round">
        <path d="M21.5 39.5q2.7-3 5.4 0" />
        <path d="M33.1 39.5q2.7-3 5.4 0" />
        <path d="M26 45q4 3.6 8 0" />
      </g>
    );
  }
  if (state === 'error') {
    return (
      <g fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round">
        {/* worried, not angry: brows rise toward the middle */}
        <path d="M21.5 37.5l4.5-2M38.5 37.5l-4.5-2" />
        <circle cx="24.5" cy="41" r="1.9" fill={INK} stroke="none" />
        <circle cx="35.5" cy="41" r="1.9" fill={INK} stroke="none" />
        <path d="M26.5 47.5q3.5-2.4 7 0" />
        <path d="M43 33.5c-1.6 2.2-2.2 3.4-2.2 4.4a2.2 2.2 0 0 0 4.4 0c0-1-.6-2.2-2.2-4.4z" fill="#7dd3fc" stroke={INK} strokeWidth="1.2" />
      </g>
    );
  }
  const running = state === 'running';
  return (
    <g>
      <ellipse cx="24.5" cy="40" rx="3" ry="3.5" fill={INK} />
      <ellipse cx="35.5" cy="40" rx="3" ry="3.5" fill={INK} />
      <circle cx="25.5" cy="38.8" r="1.1" fill="#fff" />
      <circle cx="36.5" cy="38.8" r="1.1" fill="#fff" />
      {running
        ? <ellipse cx="30" cy="46.5" rx="2" ry="2.3" fill={INK} />
        : <path d="M27 45.5q3 2.6 6 0" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />}
    </g>
  );
}

export default function AgentMascot({ agent = 'a', state = 'idle', size = 64, className = '' }) {
  const crew = AGENT_CREW[agent] ?? AGENT_CREW.a;
  const dim = state === 'idle';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={`${crew.name}, ${crew.role}${state === 'running' ? ', working' : state === 'done' ? ', done' : state === 'error' ? ', error' : ''}`}
      className={`mascot mascot--${state} ${className}`}
      style={{ overflow: 'visible', opacity: dim ? 0.55 : 1, filter: dim ? 'grayscale(0.6)' : 'none' }}
    >
      <ellipse cx="30" cy="60" rx="15" ry="2.5" fill={INK} opacity="0.12" />
      <g className="mascot__body">
        {/* body */}
        <path d="M30 21c11.5 0 18 8.5 18 19.5S41 59 30 59 12 52 12 40.5 18.5 21 30 21z" fill={BODY} stroke={INK} strokeWidth="2" />
        <path d="M16 46c2.5 6.5 7.5 10 14 10" fill="none" stroke={BODY_SHADE} strokeWidth="3" strokeLinecap="round" />
        {/* cheeks */}
        <ellipse cx="20" cy="45" rx="2.6" ry="1.7" fill="#fb7185" opacity="0.35" />
        <ellipse cx="40" cy="45" rx="2.6" ry="1.7" fill="#fb7185" opacity="0.35" />
        <Face state={state} />
        {/* hard hat */}
        <path d="M14.5 29c0-9 6.9-15.5 15.5-15.5S45.5 20 45.5 29z" fill={crew.color} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M27 14.2v9.5M33 14.2v9.5" stroke="#fff" strokeWidth="1.6" opacity="0.45" strokeLinecap="round" />
        <rect x="10.5" y="27.5" width="39" height="4.5" rx="2.25" fill={crew.color} stroke={INK} strokeWidth="2" />
      </g>
      <g className="mascot__tool">
        <Tool agent={agent} color={crew.color} />
      </g>
    </svg>
  );
}
