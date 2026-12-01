import React from 'react';
import { Flag } from 'lucide-react';

export type CommentKind = 'general' | 'followup';
export type CommentPurpose = 'general' | 'status_update' | 'blocker' | 'review' | 'client_feedback';

export const COMMENT_PURPOSES: { value: CommentPurpose; label: string; bg: string; color: string }[] = [
  { value: 'general', label: 'General', bg: '#F1F5F9', color: '#475569' },
  { value: 'status_update', label: 'Status Update', bg: '#DBEAFE', color: '#1D4ED8' },
  { value: 'blocker', label: 'Blocker', bg: '#FEE2E2', color: '#B91C1C' },
  { value: 'review', label: 'Review', bg: '#EDE9FE', color: '#6D28D9' },
  { value: 'client_feedback', label: 'Client Feedback', bg: '#CCFBF1', color: '#0F766E' },
];

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  manager: 'Manager',
  coordinator: 'Coordinator',
  employee: 'Employee',
  reviewer: 'Reviewer',
};

const ROLE_COLORS: Record<string, { bg: string; color: string }> = {
  admin: { bg: '#FCE7F3', color: '#BE185D' },
  manager: { bg: '#E0E7FF', color: '#4338CA' },
  coordinator: { bg: '#FEF3C7', color: '#B45309' },
  employee: { bg: '#DCFCE7', color: '#15803D' },
  reviewer: { bg: '#EDE9FE', color: '#6D28D9' },
};

export function roleLabel(role?: string | null, roleName?: string | null): string {
  if (roleName) return roleName;
  return (role && ROLE_LABELS[role]) || 'Member';
}

export function formatCommentTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  });
}

const pill: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
  display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', lineHeight: 1.5,
};

export const RoleBadge: React.FC<{ role?: string | null; label?: string | null }> = ({ role, label }) => {
  const c = (role && ROLE_COLORS[role]) || { bg: '#F1F5F9', color: '#475569' };
  return <span style={{ ...pill, background: c.bg, color: c.color }}>{label || roleLabel(role)}</span>;
};

export const FollowUpBadge: React.FC = () => (
  <span style={{ ...pill, background: '#FEF3C7', color: '#B45309', border: '1px solid #FCD34D' }}>
    <Flag size={10} /> Follow-up
  </span>
);

export const PurposeBadge: React.FC<{ purpose?: string | null }> = ({ purpose }) => {
  if (!purpose || purpose === 'general') return null;
  const p = COMMENT_PURPOSES.find(x => x.value === purpose);
  if (!p) return null;
  return <span style={{ ...pill, background: p.bg, color: p.color }}>{p.label}</span>;
};

/** Container styling that makes follow-ups stand out from general comments. */
export function followUpHighlight(kind?: string | null): React.CSSProperties {
  if (kind !== 'followup') return {};
  return { background: '#FFFBEB', borderLeft: '3px solid #F59E0B' };
}
