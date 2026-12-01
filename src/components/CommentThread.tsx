import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { User as UserIcon, Edit2, Trash2, Reply, Send, Flag, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useUsersQuery } from '../hooks/useUsersQuery';
import ConfirmModal from './ConfirmModal';
import { Pagination } from './ui/Pagination';
import { Role, hasPermission } from '../lib/permissions';
import { usePermission } from '../hooks/usePermission';
import {
  FollowUpBadge, PurposeBadge, RoleBadge, followUpHighlight, formatCommentTimestamp, roleLabel,
} from './comments/commentMeta';
import type { CommentKind, CommentPurpose } from './comments/commentMeta';
import {
  CommentWysiwygEditor,
  htmlToPlainText,
  isEmptyRichText,
  sanitizeCommentHtml,
} from './comments/CommentWysiwygEditor';

interface Author {
  id: string;
  full_name: string;
  initials: string;
}

export interface CommentType {
  id: string;
  author: string;
  author_name: string;
  author_initials: string;
  author_avatar?: string | null;
  body: string;
  mentions: string[];
  is_edited: boolean;
  edited_at?: string | null;
  is_deleted: boolean;
  created_at: string;
  replies?: CommentType[];
  parent: string | null;
  author_role?: string | null;
  author_role_label?: string | null;
  author_designation?: string | null;
  comment_type?: CommentKind;
  purpose?: CommentPurpose;
  project?: string | null;
  project_name?: string | null;
  task?: string | null;
  task_title?: string | null;
  task_code?: string | null;
  task_assignee_name?: string | null;
  task_assignee_role_label?: string | null;
}

interface Props {
  contentType: string;
  objectId: string;
  currentUserId?: string;
  projectTeamMembers?: Author[]; // For @mentions
  /** Fired after create/edit/delete so parents can refresh related views (e.g. Latest Remarks). */
  onChanged?: () => void;
  /** When set, only the N newest comments are shown (task detail preview). */
  previewLimit?: number;
  /** When set (and no previewLimit), paginate the full newest-first list. */
  pageSize?: number;
  /** Hide the comment composer (e.g. read-only embeds). */
  hideComposer?: boolean;
  /** Hide the "N comments" meta row. */
  hideMeta?: boolean;
}

function sortNewestFirst(list: CommentType[]): CommentType[] {
  return [...list].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export const CommentThread: React.FC<Props> = ({
  contentType,
  objectId,
  currentUserId: propUserId,
  projectTeamMembers = [],
  onChanged,
  previewLimit,
  pageSize,
  hideComposer = false,
  hideMeta = false,
}) => {
  const { user, permissions } = useAuth();
  const currentUserId = propUserId || user?.id;
  const canCreateComments = hasPermission(
    (user?.role as Role) || Role.EMPLOYEE,
    'canCreateComments',
    permissions,
  );
  const composerHidden = hideComposer || !canCreateComments;

  const queryClient = useQueryClient();
  const queryKey = ['comments', contentType, objectId];

  // Fallback: reuse the shared users cache for @mentions when no project team was passed in
  const { users: fallbackUsers } = useUsersQuery({ enabled: projectTeamMembers.length === 0 });
  const activeMembers = projectTeamMembers.length > 0
    ? projectTeamMembers
    : fallbackUsers.map((u: any) => ({
        id: u.id,
        full_name: u.full_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email,
        initials: u.initials || (u.full_name ? u.full_name.substring(0, 2).toUpperCase() : 'U'),
      }));

  const { data: comments = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get(`/comments/v1/comments-list/?content_type=${contentType}&object_id=${objectId}`);
      const payload = res.data;
      if (payload && payload.data) {
        return Array.isArray(payload.data) ? payload.data : (payload.data.results || []);
      }
      return Array.isArray(payload) ? payload : (payload.results || []);
    }
  });

  const [activeReplyTo, setActiveReplyTo] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const orderedComments = React.useMemo(
    () => sortNewestFirst(comments as CommentType[]),
    [comments],
  );
  const followUpCount = orderedComments.filter(c => c.comment_type === 'followup').length;

  const effectivePageSize = previewLimit ? undefined : pageSize;
  const totalForPaging = orderedComments.length;
  const totalPages = effectivePageSize ? Math.max(1, Math.ceil(totalForPaging / effectivePageSize)) : 1;

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const visibleComments = React.useMemo(() => {
    if (previewLimit != null) return orderedComments.slice(0, previewLimit);
    if (effectivePageSize) {
      const start = (page - 1) * effectivePageSize;
      return orderedComments.slice(start, start + effectivePageSize);
    }
    return orderedComments;
  }, [orderedComments, previewLimit, effectivePageSize, page]);

  const notifyChanged = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: ['comments-projects-summary'] });
    // Task view page badge uses a separate ['task-comments', id] query
    if (contentType === 'task') {
      queryClient.invalidateQueries({ queryKey: ['task-comments', objectId] });
    }
    if (contentType === 'followup' || contentType === 'follow_up') {
      queryClient.invalidateQueries({ queryKey: ['follow-ups'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard_my_followups'] });
    }
    onChanged?.();
  };

  if (isLoading) {
    return <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>Loading comments...</div>;
  }

  const isHistoryView = effectivePageSize != null && composerHidden;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: isHistoryView ? 0 : 16,
      ...(isHistoryView ? { flex: 1, minHeight: 0, height: '100%' } : {}),
    }}>
      <style>{`
        .comment-body-html ul { margin: 4px 0; padding-left: 1.25rem; list-style: disc; white-space: normal; }
        .comment-body-html ol { margin: 4px 0; padding-left: 1.25rem; list-style: decimal; white-space: normal; }
        .comment-body-html li { margin: 2px 0; }
        .comment-body-html b, .comment-body-html strong { font-weight: 700; }
        .comment-body-html i, .comment-body-html em { font-style: italic; }
      `}</style>
      {!hideMeta && orderedComments.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--text-secondary)', ...(isHistoryView ? { padding: '0 0 12px' } : {}) }}>
          <span>
            {previewLimit != null && orderedComments.length > previewLimit
              ? `Showing ${visibleComments.length} of ${orderedComments.length} comments`
              : `${orderedComments.length} comment${orderedComments.length === 1 ? '' : 's'}`}
            {followUpCount > 0 && <> · <strong style={{ color: '#B45309' }}>{followUpCount} follow-up{followUpCount === 1 ? '' : 's'}</strong></>}
          </span>
        </div>
      )}

      {/* Comments List — newest first */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        ...(isHistoryView
          ? { flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 8 }
          : previewLimit != null
            ? { maxHeight: 280, overflowY: 'auto', paddingRight: 8 }
            : effectivePageSize
              ? { maxHeight: 'min(60vh, 520px)', overflowY: 'auto', paddingRight: 8 }
              : { maxHeight: 220, overflowY: 'auto', paddingRight: 8 }),
      }}>
        {visibleComments.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center', padding: '12px 0' }}>
            No comments yet.
          </div>
        ) : (
          visibleComments.map((comment: CommentType) => (
            <CommentNode
              key={comment.id}
              comment={comment}
              contentType={contentType}
              objectId={objectId}
              currentUserId={currentUserId}
              teamMembers={activeMembers}
              activeReplyTo={activeReplyTo}
              setActiveReplyTo={setActiveReplyTo}
              onSuccess={notifyChanged}
              readOnly={composerHidden}
            />
          ))
        )}
      </div>

      {/* Pagination always after the list (bottom of history view) */}
      {effectivePageSize != null && totalForPaging > effectivePageSize && (
        <div style={isHistoryView ? { flexShrink: 0, marginTop: 8 } : undefined}>
          <Pagination
            currentPage={page}
            totalItems={totalForPaging}
            pageSize={effectivePageSize}
            onPageChange={setPage}
            itemName="comments"
          />
        </div>
      )}

      {!composerHidden && (
        <CommentInput
          contentType={contentType}
          objectId={objectId}
          teamMembers={activeMembers}
          showComposerMeta
          onSuccess={notifyChanged}
        />
      )}
    </div>
  );
};

/** Full comment history modal — newest first, 10 per page. */
export const CommentsHistoryModal: React.FC<{
  open: boolean;
  onClose: () => void;
  contentType: string;
  objectId: string;
  currentUserId?: string;
  onChanged?: () => void;
  title?: string;
}> = ({ open, onClose, contentType, objectId, currentUserId, onChanged, title = 'All Comments' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{ zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="comments-history-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(720px, 100%)',
          maxHeight: '90vh',
          background: 'var(--color-surface, #fff)',
          borderRadius: 12,
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px', borderBottom: '1px solid var(--border-color, #E2E8F0)',
        }}>
          <h2 id="comments-history-title" style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0F172A' }}>
            {title}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close" style={{ color: '#64748B' }}>
            <X size={18} />
          </button>
        </div>
        <div style={{ padding: '16px 20px 0', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <CommentThread
            contentType={contentType}
            objectId={objectId}
            currentUserId={currentUserId}
            onChanged={onChanged}
            pageSize={10}
            hideComposer
          />
        </div>
      </div>
    </div>
  );
};

// ─── Recursive Comment Node ──────────────────────────────────────────────────

interface NodeProps {
  comment: CommentType;
  contentType: string;
  objectId: string;
  currentUserId?: string;
  teamMembers: Author[];
  activeReplyTo: string | null;
  setActiveReplyTo: (id: string | null) => void;
  onSuccess: () => void;
  depth?: number;
  /** Hide reply / edit / delete (View All history modal). */
  readOnly?: boolean;
}

const CommentNode: React.FC<NodeProps> = ({
  comment, contentType, objectId, currentUserId, teamMembers,
  activeReplyTo, setActiveReplyTo, onSuccess, depth = 0, readOnly = false,
}) => {
  const isAuthor = currentUserId === comment.author;
  const { canEditComment, canDeleteComment } = usePermission();
  const [isEditing, setIsEditing] = useState(false);
  const [editBody, setEditBody] = useState(comment.body);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const queryClient = useQueryClient();

  const editMutation = useMutation({
    mutationFn: async (body: string) => api.patch(`/comments/v1/comments-retrieve-update-destroy/${comment.id}/`, { body }),
    onSuccess: () => {
      toast.success('Comment updated');
      setIsEditing(false);
      onSuccess();
    },
    onError: () => toast.error('Failed to update comment')
  });

  const deleteMutation = useMutation({
    mutationFn: async () => api.delete(`/comments/v1/comments-retrieve-update-destroy/${comment.id}/`),
    onSuccess: () => {
      toast.success('Comment deleted');
      setIsDeleteModalOpen(false);
      onSuccess();
    },
    onError: () => {
      toast.error('Failed to delete comment');
      setIsDeleteModalOpen(false);
    }
  });

  const handleDelete = () => {
    setIsDeleteModalOpen(true);
  };

  const { progressPct } = cleanCommentText(comment.body);
  const isFollowUp = comment.comment_type === 'followup' && !comment.is_deleted;

  return (
    <div style={{ paddingLeft: depth > 0 ? 24 : 0, borderLeft: depth > 0 ? '2px solid var(--border-color)' : 'none', position: 'relative' }}>
      <div style={{ display: 'flex', gap: 12, ...(isFollowUp ? { ...followUpHighlight('followup'), padding: '10px 12px', borderRadius: 8 } : {}) }}>
        {comment.author_avatar && !comment.is_deleted ? (
          <img 
            src={comment.author_avatar} 
            alt={comment.author_name}
            style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
          />
        ) : (
          <div style={{
            width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
            background: comment.is_deleted ? 'var(--border-color)' : 'linear-gradient(135deg,#6366f1,#8b5cf6)',
            color: '#fff', fontSize: 11, fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            {comment.is_deleted ? <Trash2 size={14} /> : comment.author_initials}
          </div>
        )}
        
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{comment.author_name}</span>
            {!comment.is_deleted && (
              <RoleBadge role={comment.author_role} label={comment.author_role_label} />
            )}
            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }} title={comment.created_at}>
              {formatCommentTimestamp(comment.created_at)}
            </span>
            {isFollowUp && <FollowUpBadge />}
            {!comment.is_deleted && <PurposeBadge purpose={comment.purpose} />}
            {comment.is_edited && !comment.is_deleted && (
              <span 
                title={comment.edited_at ? `Edited on ${new Date(comment.edited_at).toLocaleString()}` : 'Edited'}
                style={{ fontSize: 10, color: 'var(--text-secondary)', background: 'rgba(0,0,0,0.05)', padding: '1px 6px', borderRadius: 4, cursor: 'help' }}
              >
                Edited {comment.edited_at ? `(${new Date(comment.edited_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}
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

          {!isEditing ? (
            <div
              className="comment-body-html"
              style={{
                fontSize: 13, lineHeight: 1.5,
                color: comment.is_deleted ? 'var(--text-secondary)' : 'var(--text-primary)',
                fontStyle: comment.is_deleted ? 'italic' : 'normal',
                whiteSpace: 'pre-wrap',
              }}
            >
              {comment.is_deleted ? '[This comment has been deleted]' : (
                <div dangerouslySetInnerHTML={{ __html: formatMentions(comment.body) }} />
              )}
            </div>
          ) : (
            <div style={{ marginTop: 8 }}>
              <CommentInput
                contentType={contentType} objectId={objectId} teamMembers={teamMembers}
                initialValue={editBody}
                isEdit={true}
                onSuccess={(val) => { editMutation.mutate(val); }}
                onCancel={() => setIsEditing(false)}
              />
            </div>
          )}

          {/* Actions — hidden in View All read-only history */}
          {!readOnly && !comment.is_deleted && !isEditing && (
            <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
              <button onClick={() => setActiveReplyTo(activeReplyTo === comment.id ? null : comment.id)} className="icon-btn" style={{ fontSize: 11, gap: 4, color: 'var(--text-secondary)' }}>
                <Reply size={12} /> Reply
              </button>
              {isAuthor && canEditComment && (
                <button onClick={() => setIsEditing(true)} className="icon-btn" style={{ fontSize: 11, gap: 4, color: 'var(--text-secondary)' }}>
                  <Edit2 size={12} /> Edit
                </button>
              )}
              {isAuthor && canDeleteComment && (
                <button onClick={handleDelete} className="icon-btn" style={{ fontSize: 11, gap: 4, color: '#ef4444' }}>
                  <Trash2 size={12} /> Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Reply Input */}
      {!readOnly && activeReplyTo === comment.id && (
        <div style={{ marginTop: 12, paddingLeft: 44 }}>
          <CommentInput
            contentType={contentType} objectId={objectId} parentId={comment.id} teamMembers={teamMembers}
            onSuccess={() => { setActiveReplyTo(null); onSuccess(); }}
            onCancel={() => setActiveReplyTo(null)}
          />
        </div>
      )}

      {/* Child Replies */}
      {comment.replies && comment.replies.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16, paddingLeft: 10 }}>
          {comment.replies.map(reply => (
            <CommentNode
              key={reply.id}
              comment={reply}
              contentType={contentType}
              objectId={objectId}
              currentUserId={currentUserId}
              teamMembers={teamMembers}
              activeReplyTo={activeReplyTo}
              setActiveReplyTo={setActiveReplyTo}
              onSuccess={onSuccess}
              depth={depth + 1}
              readOnly={readOnly}
            />
          ))}
        </div>
      )}

      <ConfirmModal
        open={isDeleteModalOpen}
        title="Delete Comment"
        message="Are you sure you want to delete this comment? This action cannot be undone."
        confirmLabel="Delete"
        confirmVariant="danger"
        busy={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
};


// ─── Comment Input with Mentions ──────────────────────────────────────────────

interface InputProps {
  contentType: string;
  objectId: string;
  parentId?: string | null;
  teamMembers: Author[];
  initialValue?: string;
  isEdit?: boolean;
  /** Top-level composer: show the posting user and follow-up control. */
  showComposerMeta?: boolean;
  onSuccess: (body: string) => void;
  onCancel?: () => void;
}

const CommentInput: React.FC<InputProps> = ({
  contentType, objectId, parentId = null, teamMembers, initialValue = '', isEdit = false, showComposerMeta = false, onSuccess, onCancel
}) => {
  const { user } = useAuth();
  const [body, setBody] = useState(() => (
    /<[a-z][\s\S]*>/i.test(initialValue) ? sanitizeCommentHtml(initialValue) : initialValue
  ));
  const [mentionQuery, setMentionQuery] = useState<{ query: string; index: number } | null>(null);
  const [kind, setKind] = useState<CommentKind>('general');
  const editorRef = useRef<HTMLDivElement | null>(null);

  const toggleFollowUp = () => {
    setKind(prev => (prev === 'followup' ? 'general' : 'followup'));
  };

  const createMutation = useMutation({
    mutationFn: async (html: string) => {
      return api.post(`/comments/v1/comments-list/`, {
        content_type: contentType,
        object_id: objectId,
        parent: parentId,
        body: html,
        mention_ids: extractMentionIds(htmlToPlainText(html), teamMembers),
        ...(showComposerMeta ? { comment_type: kind, purpose: 'general' } : {}),
      });
    },
    onSuccess: () => {
      setBody('');
      if (editorRef.current) editorRef.current.innerHTML = '';
      setKind('general');
      onSuccess('');
    },
    onError: () => toast.error('Failed to post comment')
  });

  const handleSubmit = () => {
    if (isEmptyRichText(body)) return;
    const html = sanitizeCommentHtml(body);
    if (isEdit) {
      onSuccess(html);
    } else {
      createMutation.mutate(html);
    }
  };

  const handlePlainTextChange = (plain: string, caret: number) => {
    const lastAt = plain.lastIndexOf('@', Math.max(0, caret - 1));
    if (lastAt !== -1 && (lastAt === 0 || /\s/.test(plain[lastAt - 1] || ''))) {
      const query = plain.slice(lastAt + 1, caret);
      if (!query.includes(' ') && !query.includes('\n')) {
        setMentionQuery({ query, index: lastAt });
        return;
      }
    }
    setMentionQuery(null);
  };

  const insertMention = (member: Author) => {
    if (!mentionQuery || !editorRef.current) return;
    editorRef.current.focus();
    // Replace the partial @query with @Full Name
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      if (node.nodeType === Node.TEXT_NODE && node.textContent) {
        const text = node.textContent;
        const atPos = text.lastIndexOf('@', range.startOffset - 1);
        if (atPos >= 0) {
          const before = text.slice(0, atPos);
          const after = text.slice(range.startOffset);
          node.textContent = `${before}@${member.full_name} ${after}`;
          const offset = (before + `@${member.full_name} `).length;
          const next = document.createRange();
          next.setStart(node, Math.min(offset, node.textContent.length));
          next.collapse(true);
          sel.removeAllRanges();
          sel.addRange(next);
        }
      }
    }
    setMentionQuery(null);
    const html = sanitizeCommentHtml(editorRef.current.innerHTML);
    setBody(html);
  };

  const filteredMembers = mentionQuery
    ? teamMembers.filter(m => m.full_name.toLowerCase().includes(mentionQuery.query.toLowerCase())).slice(0, 5)
    : [];

  const canSend = !isEmptyRichText(body) && !createMutation.isPending;
  const isFollowUp = kind === 'followup';
  const composer = (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
      <CommentWysiwygEditor
        value={body}
        onChange={setBody}
        placeholder={parentId ? 'Write a reply...' : 'Write a comment...'}
        onSubmit={handleSubmit}
        onPlainTextChange={handlePlainTextChange}
        editorRef={editorRef}
      />

      {onCancel && (
        <button onClick={onCancel} className="btn btn-secondary" style={{ height: 42, borderRadius: 6 }}>Cancel</button>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!canSend}
        style={{
          height: 42, width: 42, borderRadius: 6,
          background: '#10B981', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: 'none', cursor: canSend ? 'pointer' : 'not-allowed',
          opacity: canSend ? 1 : 0.6,
          flexShrink: 0,
        }}
      >
        <Send size={18} />
      </button>

      {mentionQuery && filteredMembers.length > 0 && (
        <div style={{
          position: 'absolute', bottom: '100%', left: 0, marginBottom: 8,
          background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 8,
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', width: 240, zIndex: 10,
        }}>
          {filteredMembers.map(m => (
            <div
              key={m.id}
              onClick={() => insertMention(m)}
              style={{ padding: '8px 12px', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border-color)' }}
            >
              <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#6366f1', color: '#fff', fontSize: 9, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {m.initials}
              </div>
              {m.full_name}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (!showComposerMeta || isEdit || parentId) return composer;

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 8, borderRadius: 8,
      ...(isFollowUp ? { ...followUpHighlight('followup'), padding: 10 } : {}),
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          Posting as
          <strong style={{ color: 'var(--text-primary)' }}>{user?.full_name || 'You'}</strong>
          <RoleBadge role={user?.role} label={roleLabel(user?.role, user?.role_name)} />
        </span>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={toggleFollowUp}
            aria-pressed={isFollowUp}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700,
              padding: '4px 10px', borderRadius: 14, cursor: 'pointer',
              border: `1px solid ${isFollowUp ? '#F59E0B' : 'var(--border-color)'}`,
              background: isFollowUp ? '#FEF3C7' : 'transparent',
              color: isFollowUp ? '#B45309' : 'var(--text-secondary)',
            }}
            title="Mark this entry as an actionable follow-up on the task"
          >
            <Flag size={12} /> Follow-up
          </button>
        </div>
      </div>
      {composer}
    </div>
  );
};


// ─── Helpers ─────────────────────────────────────────────────────────────────

function extractMentionIds(text: string, teamMembers: Author[]): string[] {
  const ids: string[] = [];
  teamMembers.forEach(m => {
    if (text.includes(`@${m.full_name}`)) {
      ids.push(m.id);
    }
  });
  return ids;
}

export function cleanCommentText(text: string): { cleanText: string; progressPct: number | null } {
  if (!text) return { cleanText: '', progressPct: null };
  const match = text.match(/__progress:(\d+(\.\d+)?)__/);
  const progressPct = match ? parseFloat(match[1]) : null;
  const cleanText = text.replace(/__progress:\d+(\.\d+)?__/g, '').trim();
  return { cleanText, progressPct };
}

function formatMentions(text: string): string {
  const { cleanText } = cleanCommentText(text || '');
  // New comments store sanitized HTML from the WYSIWYG editor
  if (/<(?:strong|em|b|i|ul|ol|li|br|p|div|span)\b/i.test(cleanText)) {
    return sanitizeCommentHtml(cleanText);
  }
  // Legacy plain / markdown comments
  let formatted = cleanText.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
  formatted = formatted.replace(/(@[\w\s]+)/g, '<span style="color:#6366f1;font-weight:600;">$1</span>');
  return formatted;
}
