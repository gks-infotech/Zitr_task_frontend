import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { MessageSquare, FolderKanban, ChevronRight, ChevronDown, Clock, ListTodo, UserCheck, ArrowDownUp, ExternalLink } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { cleanCommentText } from '../components/CommentThread';
import { usePersistentState } from '../hooks/usePersistentState';
import { ActiveFiltersBar } from '../components/filters/filterHelpers';
import { Pagination } from '../components/ui/Pagination';
import type { CommentType } from '../components/CommentThread';
import {
  FollowUpBadge, PurposeBadge, RoleBadge, followUpHighlight, formatCommentTimestamp,
} from '../components/comments/commentMeta';

type TypeFilter = 'all' | 'general' | 'followup';
type SortOrder = 'desc' | 'asc';

const PAGE_SIZE = 15;

interface CommentRow extends CommentType {
  object_id: string;
  linked_object_type?: string | null;
  linked_object_name?: string | null;
  linked_object_code?: string | null;
}

const CommentsPage: React.FC = () => {
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = usePersistentState<TypeFilter>('comments:type', 'all');
  const [sortOrder, setSortOrder] = usePersistentState<SortOrder>('comments:sort', 'desc');
  const [page, setPage] = useState(1);

  // Server-paginated project summary (page_size=15)
  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ['comments-projects-summary', typeFilter, sortOrder, page],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        page,
        page_size: PAGE_SIZE,
        order: sortOrder,
      };
      if (typeFilter !== 'all') params.comment_type = typeFilter;
      const res = await api.get('/comments/v1/comment-projects-summary/', { params });
      return res.data;
    },
    placeholderData: (prev) => prev,
  });

  const uniqueProjects = React.useMemo(() => {
    const payload = summaryData;
    const list = Array.isArray(payload)
      ? payload
      : (payload?.results || payload?.data || []);
    const map = new Map();
    list.forEach((p: any) => {
      if (p.project_id && !map.has(p.project_id)) {
        map.set(p.project_id, p);
      }
    });
    return Array.from(map.values());
  }, [summaryData]);

  const totalItems = Array.isArray(summaryData)
    ? uniqueProjects.length
    : (Number(summaryData?.count) || uniqueProjects.length);

  const handleTypeFilter = (value: TypeFilter) => {
    setTypeFilter(value);
    setPage(1);
    setExpandedProjectId(null);
  };

  const handleSortToggle = () => {
    setSortOrder(o => (o === 'desc' ? 'asc' : 'desc'));
    setPage(1);
    setExpandedProjectId(null);
  };

  const hoverTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseEnter = (projectId: string) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setExpandedProjectId(projectId);
    }, 400); // 400ms delay to prevent quick flash
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setExpandedProjectId(null);
    }, 200);
  };

  const handleToggle = (projectId: string) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    if (expandedProjectId === projectId) {
      setExpandedProjectId(null);
    } else {
      setExpandedProjectId(projectId);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <MessageSquare size={32} style={{ color: '#6366f1' }} />
          <div>
            <h1 className="page-title">Comments</h1>
            <p className="page-subtitle">Comments and follow-ups by project and task.</p>
          </div>
        </div>
      </div>

      <div style={{ padding: '0 24px', paddingBottom: 40 }}>
        <div className="list-toolbar" style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ display: 'flex', background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 8, overflow: 'hidden' }}>
            {([
              { value: 'all', label: 'All' },
              { value: 'general', label: 'General' },
              { value: 'followup', label: 'Follow-ups' },
            ] as { value: TypeFilter; label: string }[]).map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleTypeFilter(opt.value)}
                style={{
                  padding: '7px 14px', fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
                  background: typeFilter === opt.value ? (opt.value === 'followup' ? '#FEF3C7' : 'rgba(99,102,241,0.1)') : 'transparent',
                  color: typeFilter === opt.value ? (opt.value === 'followup' ? '#B45309' : '#4F46E5') : 'var(--text-secondary)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSortToggle}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', fontSize: 12, fontWeight: 600, borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--card-bg)', color: 'var(--text-secondary)', cursor: 'pointer' }}
          >
            <ArrowDownUp size={14} /> {sortOrder === 'desc' ? 'Newest first' : 'Oldest first'}
          </button>
        </div>
        <ActiveFiltersBar
          active={typeFilter !== 'all'}
          resultCount={summaryLoading ? null : totalItems}
          onClear={() => handleTypeFilter('all')}
        />

        {summaryLoading && uniqueProjects.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
        ) : uniqueProjects.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)', background: 'var(--card-bg)', borderRadius: 12 }}>
            {typeFilter === 'followup'
              ? 'No projects have follow-up comments yet.'
              : typeFilter === 'general'
                ? 'No general comments found across any projects.'
                : 'No comments found across any projects.'}
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {uniqueProjects.map((proj: any) => (
                <ProjectCommentGroup
                  key={proj.project_id}
                  project={proj}
                  typeFilter={typeFilter}
                  sortOrder={sortOrder}
                  expanded={expandedProjectId === proj.project_id}
                  onMouseEnter={() => handleMouseEnter(proj.project_id)}
                  onMouseLeave={handleMouseLeave}
                  onToggle={() => handleToggle(proj.project_id)}
                />
              ))}
            </div>
            {totalItems > 0 && (
              <div style={{ marginTop: 16, borderRadius: 12, border: '1px solid #E2E8F0', overflow: 'hidden', background: '#fff' }}>
                <Pagination
                  currentPage={page}
                  totalItems={totalItems}
                  pageSize={PAGE_SIZE}
                  onPageChange={(p) => {
                    setPage(p);
                    setExpandedProjectId(null);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  itemName="projects"
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// ─── Project Group Component ─────────────────────────────────────────────────

const ProjectCommentGroup: React.FC<{ 
  project: any, 
  typeFilter: TypeFilter,
  sortOrder: SortOrder,
  expanded: boolean, 
  onMouseEnter: () => void, 
  onMouseLeave: () => void,
  onToggle: () => void 
}> = ({ project, typeFilter, sortOrder, expanded, onMouseEnter, onMouseLeave, onToggle }) => {
  const latest = project.latest_comment;

  // Only fetch project comments when expanded
  const { data: comments = [], isLoading } = useQuery<CommentRow[]>({
    queryKey: ['comments', 'project', project.project_id, typeFilter, sortOrder],
    queryFn: async () => {
      const params = new URLSearchParams({ project: project.project_id, order: sortOrder });
      if (typeFilter !== 'all') params.set('comment_type', typeFilter);
      const res = await api.get(`/comments/v1/comments-list/?${params.toString()}`);
      const payload = res.data;
      if (payload && payload.data) {
        return Array.isArray(payload.data) ? payload.data : (payload.data.results || []);
      }
      return Array.isArray(payload) ? payload : (payload.results || []);
    },
    enabled: expanded
  });

  return (
    <div 
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ 
      background: 'var(--card-bg)', 
      borderRadius: 14, 
      border: expanded ? '1px solid rgba(99,102,241,0.3)' : '1px solid var(--border-color)', 
      boxShadow: expanded ? '0 4px 20px -2px rgba(99,102,241,0.08)' : '0 1px 3px rgba(0,0,0,0.02)',
      overflow: 'hidden',
      transition: 'all 0.25s ease-in-out'
    }}>
      
      {/* Header Row */}
      <div 
        onClick={onToggle}
        style={{ 
          padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
          cursor: 'pointer', background: expanded ? 'rgba(99,102,241,0.04)' : 'transparent',
          borderBottom: expanded ? '1px solid var(--border-color)' : 'none',
          transition: 'background 0.2s'
        }}
      >
        <div style={{ color: expanded ? '#6366f1' : 'var(--text-secondary)', transition: 'transform 0.2s ease, color 0.2s ease' }}>
          {expanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, flexWrap: 'wrap' }}>
          <FolderKanban size={18} style={{ color: '#6366f1' }} />
          <span style={{ fontSize: 16, fontWeight: 700, color: expanded ? '#6366f1' : 'var(--text-primary)' }}>{project.project_name}</span>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            {project.comments_count ?? 0} comment{project.comments_count === 1 ? '' : 's'}
            {project.followups_count > 0 && <> · <strong style={{ color: '#B45309' }}>{project.followups_count} follow-up{project.followups_count === 1 ? '' : 's'}</strong></>}
            {project.tasks_count > 0 && <> · {project.tasks_count} task{project.tasks_count === 1 ? '' : 's'}</>}
          </span>
        </div>
        
        {/* Latest comment preview */}
        {!expanded && latest && (() => {
          const { cleanText } = cleanCommentText(latest.body || '');
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 2, justifyContent: 'flex-end', overflow: 'hidden', minWidth: 0 }}>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                Latest from <strong style={{ color: 'var(--text-primary)' }}>{latest.author_name}</strong>
                {latest.task_code && <> on <strong style={{ color: 'var(--text-primary)' }}>{latest.task_code}</strong></>}:
              </span>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 300 }}>
                "{cleanText.replace(/\n/g, ' ')}"
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                <Clock size={12} /> {new Date(latest.created_at).toLocaleDateString()}
              </span>
            </div>
          );
        })()}
      </div>

      {/* Expanded Content */}
      {expanded && (
        <div style={{ padding: '0', background: 'var(--app-bg, #f8fafc)' }}>
          {isLoading ? (
            <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>Loading thread...</div>
          ) : comments.length === 0 ? (
            <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
              {typeFilter === 'followup' ? 'No follow-ups.' : 'No comments.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {comments.map((comment, index) => (
                <CommentContextRow
                  key={comment.id}
                  comment={comment}
                  projectId={project.project_id}
                  isLast={index === comments.length - 1}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ─── Single comment with Project › Task context ─────────────────────────────

function linkedObjectPath(comment: CommentRow): string | null {
  const t = (comment.linked_object_type || '').toLowerCase();
  if (t === 'subtask') return `/subtasks/view/${comment.object_id}#comments-section`;
  if (t === 'followup') return `/follow-ups?followUpId=${comment.object_id}`;
  return null;
}

const CommentContextRow: React.FC<{ comment: CommentRow; projectId: string; isLast: boolean }> = ({ comment, projectId, isLast }) => {
  const navigate = useNavigate();
  const { cleanText, progressPct } = cleanCommentText(comment.body);
  const isFollowUp = (comment.comment_type === 'followup' || (comment.linked_object_type || '').toLowerCase() === 'followup') && !comment.is_deleted;
  const taskPath = comment.task ? `/tasks/view/${comment.task}#comments-section` : null;
  const linkedPath = linkedObjectPath(comment);
  const drillDownPath = linkedPath || taskPath;
  const linkedType = (comment.linked_object_type || '').toLowerCase();

  const crumbLink: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 4, color: 'inherit', textDecoration: 'none', fontWeight: 600,
  };

  return (
    <div
      onClick={() => { if (drillDownPath) navigate(drillDownPath); }}
      style={{
        padding: '16px 24px',
        borderBottom: isLast ? 'none' : '1px solid var(--border-color)',
        display: 'flex', gap: 16,
        cursor: drillDownPath ? 'pointer' : 'default',
        ...followUpHighlight(isFollowUp ? 'followup' : 'general'),
      }}
    >
      {comment.author_avatar && !comment.is_deleted ? (
        <img 
          src={comment.author_avatar} 
          alt={comment.author_name}
          style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
        />
      ) : (
        <div style={{
          width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
          background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
          color: '#fff', fontSize: 12, fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          {comment.author_initials}
        </div>
      )}

      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Breadcrumb: Project › Task › (Subtask / Follow-up) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
          <Link to={`/projects/${projectId}`} onClick={e => e.stopPropagation()} style={crumbLink}>
            <FolderKanban size={13} style={{ color: '#6366f1' }} /> {comment.project_name || 'Project'}
          </Link>
          <ChevronRight size={12} />
          {taskPath ? (
            <Link to={taskPath} onClick={e => e.stopPropagation()} style={{ ...crumbLink, color: '#4F46E5' }}>
              <ListTodo size={13} />
              {comment.task_code && <span>{comment.task_code}</span>}
              {comment.task_code && comment.task_title && <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>·</span>}
              <span>{comment.task_title || 'Task'}</span>
            </Link>
          ) : (
            <span style={{ fontStyle: 'italic' }}>No linked task</span>
          )}
          {linkedPath && (linkedType === 'subtask' || linkedType === 'followup') && (
            <>
              <ChevronRight size={12} />
              <Link to={linkedPath} onClick={e => e.stopPropagation()} style={{ ...crumbLink, textTransform: 'capitalize' }}>
                {linkedType === 'followup' ? 'Follow-up' : 'Action'}: {comment.linked_object_code || comment.linked_object_name}
              </Link>
            </>
          )}
          <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            {isFollowUp && <FollowUpBadge />}
            {!comment.is_deleted && <PurposeBadge purpose={comment.purpose} />}
          </span>
        </div>

        {/* Author + timestamp */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{comment.author_name}</span>
          <RoleBadge role={comment.author_role} label={comment.author_role_label} />
          {comment.author_designation && (
            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{comment.author_designation}</span>
          )}
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }} title={comment.created_at}>
            <Clock size={12} /> {formatCommentTimestamp(comment.created_at)}
          </span>
          {comment.is_edited && !comment.is_deleted && (
            <span 
              title={comment.edited_at ? `Edited on ${new Date(comment.edited_at).toLocaleString()}` : 'Edited'}
              style={{ fontSize: 10, color: 'var(--text-secondary)', background: 'rgba(0,0,0,0.05)', padding: '1px 6px', borderRadius: 4, cursor: 'help' }}
            >
              Edited
            </span>
          )}
          {progressPct !== null && (
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 12,
              background: progressPct >= 100 ? '#D1FAE5' : progressPct >= 50 ? '#DBEAFE' : '#FEF3C7',
              color: progressPct >= 100 ? '#065F46' : progressPct >= 50 ? '#1D4ED8' : '#92400E',
              display: 'inline-flex', alignItems: 'center', gap: 3
            }}>
              📊 {progressPct}% complete
            </span>
          )}
        </div>

        {/* Body */}
        <div style={{ 
          fontSize: 14, lineHeight: 1.5, color: comment.is_deleted ? 'var(--text-secondary)' : 'var(--text-primary)',
          fontStyle: comment.is_deleted ? 'italic' : 'normal',
          whiteSpace: 'pre-wrap'
        }}>
          {comment.is_deleted ? '[This comment has been deleted]' : (
             <div dangerouslySetInnerHTML={{ __html: formatMentions(cleanText) }} />
          )}
        </div>

        {/* Task owner vs. author */}
        {(comment.task_assignee_name || drillDownPath) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-secondary)' }}>
            {comment.task_assignee_name && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <UserCheck size={13} /> Task owner:
                <strong style={{ color: 'var(--text-primary)' }}>{comment.task_assignee_name}</strong>
                {comment.task_assignee_role_label && <span>({comment.task_assignee_role_label})</span>}
              </span>
            )}
            {drillDownPath && (
              <Link
                to={drillDownPath}
                onClick={e => e.stopPropagation()}
                style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: '#6366f1', textDecoration: 'none' }}
              >
                Open {linkedType === 'subtask' ? 'subtask' : linkedType === 'followup' ? 'follow-up' : 'task'} <ExternalLink size={12} />
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

function formatMentions(text: string): string {
  const { cleanText } = cleanCommentText(text || '');
  let formatted = cleanText.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
  formatted = formatted.replace(/(@[\w\s]+)/g, '<span style="color:#6366f1;font-weight:600;">$1</span>');
  return formatted;
}

export default CommentsPage;
