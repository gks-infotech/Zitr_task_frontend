import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Download, Upload, Plus, FileText, Loader2, X, 
  Trash2, AlertCircle, File, Eye, MoreVertical,
  FileImage, FileSpreadsheet, FileArchive
} from 'lucide-react';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import PermissionGate from '../../lib/permissions/PermissionGate';
import { usePermission } from '../../hooks/usePermission';
import { useUserTableColumns } from '../../hooks/useUserTableColumns';
import { useResizableTableColumns, ResizableTh } from '../../hooks/useResizableTableColumns';
import { DEFAULT_TABLE_COLUMNS } from '../../lib/tableColumns';

interface DocumentVersion {
  id: string;
  file: string;
  file_name?: string | null;
  file_size?: number | null;
  file_available?: boolean;
  version_number: number;
  upload_note: string;
  uploaded_by: string;
  uploaded_by_name: string;
  uploaded_at: string;
}

interface Document {
  id: string;
  project: string;
  project_name?: string | null;
  name: string;
  linked_object_type: string | null;
  current_version: number;
  download_count: number;
  created_by_name: string;
  created_at: string;
  latest_version: DocumentVersion | null;
  versions: DocumentVersion[];
}

interface DocumentListProps {
  projectId: string;
  objectType?: string; // e.g., 'task', 'stageinstance', 'subtask', 'review', 'comment'
  objectId?: string;
  onRefreshActivity?: () => void;
}

const BRAND = '#04A983';

type FileKind = 'pdf' | 'image' | 'text' | 'word' | 'sheet' | 'slides' | 'archive' | 'other';

const fileExtension = (name?: string | null) =>
  ((name || '').split('?')[0].split('.').pop() || '').toLowerCase();

const fileKind = (name?: string | null): FileKind => {
  const ext = fileExtension(name);
  if (ext === 'pdf') return 'pdf';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return 'image';
  if (['txt', 'csv', 'json', 'md', 'log', 'xml'].includes(ext)) return 'text';
  if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) return 'word';
  if (['xls', 'xlsx', 'ods'].includes(ext)) return 'sheet';
  if (['ppt', 'pptx', 'odp'].includes(ext)) return 'slides';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'archive';
  return 'other';
};

const KIND_STYLE: Record<FileKind, { color: string; bg: string; Icon: React.ElementType }> = {
  pdf: { color: '#dc2626', bg: '#fef2f2', Icon: FileText },
  image: { color: '#7c3aed', bg: '#f5f3ff', Icon: FileImage },
  text: { color: '#475569', bg: '#f1f5f9', Icon: FileText },
  word: { color: '#2563eb', bg: '#eff6ff', Icon: FileText },
  sheet: { color: '#16a34a', bg: '#f0fdf4', Icon: FileSpreadsheet },
  slides: { color: '#ea580c', bg: '#fff7ed', Icon: FileText },
  archive: { color: '#d97706', bg: '#fffbeb', Icon: FileArchive },
  other: { color: BRAND, bg: '#ecfdf5', Icon: File },
};

type PreviewMode = 'pdf' | 'image' | 'text' | 'docx' | 'sheet';

const previewMode = (name?: string | null): PreviewMode | null => {
  const ext = fileExtension(name);
  if (ext === 'docx') return 'docx';
  if (['xlsx', 'xlsm', 'csv'].includes(ext)) return 'sheet';
  const kind = fileKind(name);
  return kind === 'pdf' || kind === 'image' || kind === 'text' ? kind : null;
};

const PREVIEW_DOC_STYLES = `
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; font-size: 14px; line-height: 1.6; margin: 0; padding: 32px 40px; background: #fff; }
  img { max-width: 100%; height: auto; }
  table { border-collapse: collapse; margin: 12px 0; font-size: 13px; }
  th, td { border: 1px solid #e2e8f0; padding: 6px 10px; text-align: left; vertical-align: top; }
  th { background: #f8fafc; font-weight: 600; position: sticky; top: 0; }
  h1, h2, h3, h4 { line-height: 1.3; }
  .sheet-title { font-size: 13px; font-weight: 700; color: #047857; margin: 20px 0 6px; }
  .sheet-note { font-size: 12px; color: #94a3b8; margin: 4px 0 0; }
`;

const buildPreviewDocument = (body: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>${PREVIEW_DOC_STYLES}</style></head><body>${body}</body></html>`;

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const compactFileName = (name: string, max = 32) => {
  if (name.length <= max) return name;
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 && name.length - dot <= 6 ? name.slice(dot) : '';
  const stem = ext ? name.slice(0, dot) : name;
  const keep = max - ext.length - 1;
  return `${stem.slice(0, Math.ceil(keep * 0.65))}…${stem.slice(-Math.floor(keep * 0.35))}${ext}`;
};

const formatFileSize = (bytes?: number | null) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const versionFileName = (doc: Document, version: DocumentVersion) => {
  const stored = version.file_name || decodeURIComponent((version.file || '').split('/').pop()?.split('?')[0] || '');
  const ext = fileExtension(stored);
  if (!ext) return stored || doc.name;
  // Prefer the user-facing document name, keeping the real file's extension.
  return fileExtension(doc.name) === ext ? doc.name : `${doc.name.replace(/\.[^./]+$/, '')}.${ext}`;
};

const fetchDocumentBlob = async (doc: Document, version: DocumentVersion, inline: boolean): Promise<Blob> => {
  const params: Record<string, string> = { version: String(version.version_number) };
  if (inline) params.disposition = 'inline';
  const res = await api.get(`/documents/${doc.id}/file/`, { params, responseType: 'blob' });
  const type = (res.headers['content-type'] as string) || 'application/octet-stream';
  return res.data instanceof Blob && res.data.type ? res.data : new Blob([res.data], { type });
};

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const blobErrorMessage = async (err: any, fallback: string): Promise<string> => {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      return parsed?.detail || parsed?.message || fallback;
    } catch {
      return fallback;
    }
  }
  return data?.detail || data?.message || fallback;
};

export const DocumentList: React.FC<DocumentListProps> = ({ projectId, objectType, objectId, onRefreshActivity }) => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [revisionDoc, setRevisionDoc] = useState<Document | null>(null);
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null);
  const [deleteConfirmDoc, setDeleteConfirmDoc] = useState<Document | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; right: number } | null>(null);
  const [activeDropdownDoc, setActiveDropdownDoc] = useState<Document | null>(null);
  const { user } = useAuth();
  const { canEditDocument, canDeleteDocument } = usePermission();
  const defaultColumns = useMemo(() => DEFAULT_TABLE_COLUMNS.documents, []);
  const { visibleColumns } = useUserTableColumns('documents', defaultColumns);
  const columnIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);
  const { startResize, colStyle, totalMinWidth } = useResizableTableColumns({
    tableId: 'documents',
    userId: user?.id,
    columnIds,
  });
  const columns = visibleColumns;

  const handleDelete = async () => {
    if (!deleteConfirmDoc) return;
    try {
      setIsDeleting(true);
      await api.delete(`/documents/${deleteConfirmDoc.id}/`);
      toast.success('Document deleted successfully');
      setDocuments(prev => prev.filter(d => d.id !== deleteConfirmDoc.id));
      setDeleteConfirmDoc(null);
      if (onRefreshActivity) onRefreshActivity();
    } catch (err: any) {
      console.error('Error deleting document:', err);
      const msg = err?.response?.data?.detail || err?.response?.data?.message || 'Failed to delete document';
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      let url = projectId ? `/documents/?project=${projectId}` : '/documents/';
      if (objectType && objectId) {
        url += (url.includes('?') ? '&' : '?') + `object_type=${objectType}&object_id=${objectId}`;
      }
      const res = await api.get(url);
      const docs = Array.isArray(res.data)
        ? res.data
        : res.data?.results || res.data?.data || [];
      setDocuments(Array.isArray(docs) ? docs : []);
    } catch (err) {
      console.error('Error fetching documents:', err);
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId !== undefined) {
      fetchDocuments();
    }
  }, [projectId, objectType, objectId]);

  const handleDownload = async (doc: Document, version?: DocumentVersion | null) => {
    const target = version || doc.latest_version;
    if (!target) {
      toast.error('No file available to download.');
      return;
    }
    try {
      const blob = await fetchDocumentBlob(doc, target, false);
      saveBlob(blob, versionFileName(doc, target));
      api.post(`/documents/${doc.id}/download/`).then(() => {
        setDocuments(prev => prev.map(d => d.id === doc.id ? { ...d, download_count: d.download_count + 1 } : d));
      }).catch(() => {});
    } catch (err: any) {
      console.error('Download failed:', err);
      toast.error(await blobErrorMessage(err, 'Download failed. Please try again.'));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: BRAND, display: 'flex', alignItems: 'center', gap: 8 }}>
            {objectType ? 'Documents' : 'Project Documents'}
            {documents.length > 0 && (
              <span style={{ 
                fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 12, 
                background: '#ecfdf5', color: '#04A983', border: '1px solid #a7f3d0' 
              }}>
                {documents.length}
              </span>
            )}
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
            {objectType 
              ? `Manage and track deliverables attached to this ${objectType}.` 
              : 'Centralized repository of files, briefs, and versioned assets.'}
          </p>
        </div>

        {projectId && (
          <PermissionGate permission="canCreateDocument">
            <button
              onClick={() => { setRevisionDoc(null); setIsUploadModalOpen(true); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '9px 16px', background: '#04A983', color: '#fff',
                border: 'none', borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: 600,
                boxShadow: '0 4px 12px rgba(4, 169, 131, 0.2)', transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#038f6f')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '#04A983')}
            >
              <Upload size={15} /> Upload File
            </button>
          </PermissionGate>
        )}
      </div>

      {/* Main Content */}
      {loading ? (
        <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>
          <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 8px', color: '#04A983' }} />
          <p style={{ margin: 0, fontSize: 13 }}>Loading documents...</p>
        </div>
      ) : (!Array.isArray(documents) || documents.length === 0) ? (
        <div style={{ 
          padding: '48px 24px', textAlign: 'center', background: '#f8fafc', 
          borderRadius: 14, border: '2px dashed #e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'center' 
        }}>
          <div style={{ 
            width: 52, height: 52, borderRadius: '50%', background: '#ecfdf5', 
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 
          }}>
            <FileText size={24} color="#04A983" />
          </div>
          <p style={{ margin: 0, fontWeight: 600, fontSize: 15, color: '#1e293b' }}>No documents uploaded yet</p>
          <p style={{ margin: '4px 0 16px', fontSize: 13, color: '#64748b', maxWidth: 360 }}>
            Upload files, specs, deliverables, or guidelines to collaborate with your team.
          </p>
          {projectId && (
            <PermissionGate permission="canCreateDocument">
              <button
                onClick={() => { setRevisionDoc(null); setIsUploadModalOpen(true); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '8px 16px', background: '#fff', color: '#04A983',
                  border: '1px solid #04A983', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600
                }}
              >
                <Plus size={15} /> Add First Document
              </button>
            </PermissionGate>
          )}
        </div>
      ) : (
        <div style={{ overflowX: 'auto', marginTop: -12 }}>
          <table
            className="tile-table"
            style={{
              marginBottom: 0,
              tableLayout: 'fixed',
              width: 'max-content',
              minWidth: `max(100%, ${totalMinWidth}px)`,
            }}
          >
            <thead>
              <tr>
                {columns.map((col) => (
                  <ResizableTh
                    key={col.id}
                    colKey={col.id}
                    width={colStyle(col.id).width as number}
                    onResizeStart={startResize}
                    style={col.id === 'actions' ? { textAlign: 'right' } : undefined}
                  >
                    {col.label}
                  </ResizableTh>
                ))}
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => {
                const latest = doc.latest_version;
                const kind = fileKind(latest?.file_name || latest?.file || doc.name);
                const { color, bg, Icon } = KIND_STYLE[kind];
                const ext = fileExtension(latest?.file_name || latest?.file || doc.name);
                const size = formatFileSize(latest?.file_size);
                const missing = latest?.file_available === false;
                const actionBtn: React.CSSProperties = {
                  padding: '6px 8px', background: '#fff', border: '1px solid var(--color-border, #e2e8f0)', borderRadius: 6,
                  cursor: 'pointer', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600,
                };
                const disabledBtn: React.CSSProperties = missing ? { opacity: 0.45, cursor: 'not-allowed' } : {};

                return (
                  <tr key={doc.id} onClick={() => setPreviewDoc(doc)} style={{ cursor: 'pointer' }} title="Click to preview">
                    {columns.map((col) => {
                      switch (col.id) {
                        case 'name':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), fontWeight: 600, overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                                <div style={{
                                  width: 32, height: 32, borderRadius: 8, background: bg, color, flexShrink: 0,
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                  <Icon size={16} />
                                </div>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div title={doc.name} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {compactFileName(doc.name)}
                                  </div>
                                  <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--color-text-secondary, #64748b)', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                                    <span>{[ext.toUpperCase(), size].filter(Boolean).join(' · ') || 'File'}</span>
                                    {missing && (
                                      <span title="The file is missing on the server" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#dc2626' }}>
                                        <AlertCircle size={11} /> Missing
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                          );
                        case 'project':
                          return (
                            <td key={col.id} title={doc.project_name || ''} style={{ ...colStyle(col.id), color: 'var(--color-text-secondary, #475569)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {doc.project_name || '-'}
                            </td>
                          );
                        case 'version':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden' }}>
                              <span title={`Version ${doc.current_version}`} style={{
                                padding: '3px 8px', borderRadius: 6, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
                                background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0'
                              }}>
                                Latest
                              </span>
                            </td>
                          );
                        case 'attached_to':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), textTransform: 'capitalize', color: 'var(--color-text-secondary, #475569)', overflow: 'hidden' }}>
                              {doc.linked_object_type || 'Project'}
                            </td>
                          );
                        case 'latest_note':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--color-text-secondary, #64748b)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={latest?.upload_note}>
                              {latest?.upload_note || '-'}
                            </td>
                          );
                        case 'uploaded_by':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--color-text-secondary, #334155)', overflow: 'hidden' }}>
                              {latest?.uploaded_by_name || doc.created_by_name || 'Team Member'}
                            </td>
                          );
                        case 'created_at':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--color-text-secondary, #64748b)', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                              {new Date(latest?.uploaded_at || doc.created_at).toLocaleDateString(undefined, {
                                month: 'short', day: 'numeric', year: 'numeric'
                              })}
                            </td>
                          );
                        case 'downloads':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), color: 'var(--color-text-secondary, #64748b)', overflow: 'hidden' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Download size={13} style={{ opacity: 0.6 }} /> {doc.download_count}
                              </span>
                            </td>
                          );
                        case 'actions':
                          return (
                            <td key={col.id} style={{ ...colStyle(col.id), textAlign: 'right', overflow: 'visible' }} onClick={(e) => e.stopPropagation()}>
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, alignItems: 'center' }}>
                                <button type="button" style={{ ...actionBtn, color: BRAND, borderColor: '#a7f3d0' }} onClick={() => setPreviewDoc(doc)} title="Preview">
                                  <Eye size={14} />
                                </button>
                                <button
                                  type="button"
                                  style={{ ...actionBtn, ...disabledBtn }}
                                  disabled={missing}
                                  onClick={() => handleDownload(doc)}
                                  title={missing ? 'File is missing on the server' : 'Download latest'}
                                >
                                  <Download size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    if (activeDropdown === doc.id) {
                                      setActiveDropdown(null);
                                      setDropdownPos(null);
                                      setActiveDropdownDoc(null);
                                    } else {
                                      const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
                                      setDropdownPos({ top: rect.bottom + window.scrollY + 4, right: window.innerWidth - rect.right });
                                      setActiveDropdown(doc.id);
                                      setActiveDropdownDoc(doc);
                                    }
                                  }}
                                  style={{ ...actionBtn, background: activeDropdown === doc.id ? '#f1f5f9' : '#fff' }}
                                  title="More actions"
                                >
                                  <MoreVertical size={14} />
                                </button>
                              </div>
                            </td>
                          );
                        default: {
                          const raw = (doc as any)[col.id] ?? (doc as any).custom_fields?.[col.id];
                          const display = raw == null || raw === ''
                            ? '—'
                            : (typeof raw === 'object'
                              ? (raw.full_name || raw.name || raw.title || JSON.stringify(raw))
                              : String(raw));
                          return <td key={col.id} style={{ ...colStyle(col.id), overflow: 'hidden', textOverflow: 'ellipsis' }}>{display}</td>;
                        }
                      }
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {previewDoc && (
        <DocumentPreviewModal
          doc={previewDoc}
          onClose={() => setPreviewDoc(null)}
          onDownload={(version) => handleDownload(previewDoc, version)}
        />
      )}

      {/* Upload & Revise Modal */}
      {isUploadModalOpen && (
        <UploadDocumentModal 
          projectId={projectId}
          objectType={objectType}
          objectId={objectId}
          revisionDoc={revisionDoc}
          onClose={() => { setIsUploadModalOpen(false); setRevisionDoc(null); }}
          onSuccess={() => {
            setIsUploadModalOpen(false);
            setRevisionDoc(null);
            fetchDocuments();
            if (onRefreshActivity) onRefreshActivity();
          }}
        />
      )}

      {/* Portal Dropdown Menu */}
      {activeDropdown && activeDropdownDoc && dropdownPos && createPortal(
        <>
          {/* Backdrop to close on outside click */}
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 9998 }}
            onClick={() => { setActiveDropdown(null); setDropdownPos(null); setActiveDropdownDoc(null); }}
          />
          <div style={{
            position: 'absolute',
            top: dropdownPos.top,
            right: dropdownPos.right,
            zIndex: 9999,
            background: '#fff',
            border: '1px solid #e2e8f0',
            borderRadius: 10,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
            padding: '4px',
            minWidth: 176,
          }}>
            <button
              onClick={() => { setActiveDropdown(null); setDropdownPos(null); handleDownload(activeDropdownDoc); setActiveDropdownDoc(null); }}
              style={{ width: '100%', padding: '9px 14px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 9, color: '#334155', borderRadius: '6px' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <Download size={14} color="#10b981" /> Download Latest
            </button>
            {canEditDocument && (
            <button
              onClick={() => { setActiveDropdown(null); setDropdownPos(null); setRevisionDoc(activeDropdownDoc); setIsUploadModalOpen(true); setActiveDropdownDoc(null); }}
              style={{ width: '100%', padding: '9px 14px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 9, color: '#334155', borderRadius: '6px' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <Upload size={14} color="#3b82f6" /> Upload Revision
            </button>
            )}
            {canDeleteDocument && (
              <>
                <div style={{ height: 1, background: '#f1f5f9', margin: '4px 0' }} />
                <button
                  onClick={() => { setActiveDropdown(null); setDropdownPos(null); setDeleteConfirmDoc(activeDropdownDoc); setActiveDropdownDoc(null); }}
                  style={{ width: '100%', padding: '9px 14px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 9, color: '#ef4444', borderRadius: '6px' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#fef2f2')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </>
            )}
          </div>
        </>,
        document.body
      )}

      {/* Delete Confirmation Modal */}

      {deleteConfirmDoc && createPortal(
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', zIndex: 10000, padding: 16
          }}
          onClick={(e) => { if (e.target === e.currentTarget && !isDeleting) setDeleteConfirmDoc(null); }}
        >
          <div style={{
            background: '#fff', borderRadius: 16, width: '100%', maxWidth: 440,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #e2e8f0',
            overflow: 'hidden'
          }}>
            <div style={{ padding: '20px 24px 0', display: 'flex', alignItems: 'flex-start', gap: 16 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12, background: '#fef2f2',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
              }}>
                <Trash2 size={20} color="#ef4444" />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 700, color: '#0f172a' }}>Delete Document</h3>
                <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>This action cannot be undone.</p>
              </div>
              <button
                onClick={() => setDeleteConfirmDoc(null)}
                disabled={isDeleting}
                style={{ border: 'none', background: '#f1f5f9', color: '#64748b', padding: 6, borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '16px 24px 24px' }}>
              <div style={{
                padding: '12px 16px', background: '#fef2f2', border: '1px solid #fecaca',
                borderRadius: 10, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10
              }}>
                <AlertCircle size={16} color="#ef4444" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: 13, color: '#b91c1c' }}>
                  You are about to permanently delete <strong>"{deleteConfirmDoc.name}"</strong> and all its versions.
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                <button
                  onClick={() => setDeleteConfirmDoc(null)}
                  disabled={isDeleting}
                  style={{ padding: '10px 20px', background: '#fff', color: '#475569', border: '1px solid #cbd5e1', borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  style={{
                    padding: '10px 24px', background: isDeleting ? '#94a3b8' : '#ef4444', color: '#fff',
                    border: 'none', borderRadius: 10, cursor: isDeleting ? 'not-allowed' : 'pointer',
                    fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8,
                    boxShadow: isDeleting ? 'none' : '0 4px 12px rgba(239, 68, 68, 0.3)'
                  }}
                >
                  {isDeleting && <Loader2 size={14} className="animate-spin" />}
                  {isDeleting ? 'Deleting...' : 'Delete Document'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

// ─── Document Preview Modal ───────────────────────────────────────────────────

interface PreviewState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  url?: string;
  text?: string;
  html?: string;
  error?: string;
}

const loadDocxHtml = async (blob: Blob): Promise<string> => {
  const { default: mammoth } = await import('mammoth');
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });
  return buildPreviewDocument(value || '<p style="color:#64748b">This document has no readable content.</p>');
};

const loadSheetHtml = async (doc: Document, version: DocumentVersion): Promise<string> => {
  const res = await api.get(`/documents/${doc.id}/preview/`, { params: { version: String(version.version_number) } });
  const sheets: { name: string; html: string; truncated: boolean }[] = res.data?.sheets || [];
  const body = sheets.length === 0
    ? '<p style="color:#64748b">This spreadsheet is empty.</p>'
    : sheets.map(s => `
        ${sheets.length > 1 ? `<div class="sheet-title">${escapeHtml(s.name)}</div>` : ''}
        ${s.html}
        ${s.truncated ? '<p class="sheet-note">Showing the first 500 rows. Download the file to see everything.</p>' : ''}
      `).join('');
  return buildPreviewDocument(body);
};

const DocumentPreviewModal: React.FC<{
  doc: Document;
  onClose: () => void;
  onDownload: (version: DocumentVersion) => void;
}> = ({ doc, onClose, onDownload }) => {
  const selected = doc.latest_version;
  const [preview, setPreview] = useState<PreviewState>({ status: 'idle' });
  const fileLabel = selected?.file_name || selected?.file || doc.name;
  const kind = fileKind(fileLabel);
  const mode = previewMode(fileLabel);
  const missing = selected?.file_available === false;
  const { color, bg, Icon } = KIND_STYLE[kind];
  const ext = fileExtension(fileLabel);

  useEffect(() => {
    if (!selected || !mode || missing) {
      setPreview({ status: 'idle' });
      return;
    }
    let cancelled = false;
    let objectUrl: string | undefined;
    setPreview({ status: 'loading' });

    const load = async (): Promise<PreviewState> => {
      if (mode === 'sheet') return { status: 'ready', html: await loadSheetHtml(doc, selected) };
      const blob = await fetchDocumentBlob(doc, selected, true);
      if (mode === 'docx') return { status: 'ready', html: await loadDocxHtml(blob) };
      if (mode === 'text') return { status: 'ready', text: await blob.text() };
      const typed = mode === 'pdf' && blob.type !== 'application/pdf' ? new Blob([blob], { type: 'application/pdf' }) : blob;
      objectUrl = URL.createObjectURL(typed);
      return { status: 'ready', url: objectUrl };
    };

    load()
      .then(state => { if (!cancelled) setPreview(state); })
      .catch(async (err) => {
        if (!cancelled) setPreview({ status: 'error', error: await blobErrorMessage(err, 'Could not load this file for preview.') });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc, selected, mode, missing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const downloadBtn = (label: string) => (
    <button
      type="button"
      disabled={!selected || missing}
      title={missing ? 'File is missing on the server' : undefined}
      onClick={() => selected && !missing && onDownload(selected)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', background: BRAND, color: '#fff',
        border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600,
        cursor: missing ? 'not-allowed' : 'pointer', opacity: missing ? 0.5 : 1,
      }}
    >
      <Download size={14} /> {label}
    </button>
  );

  const renderBody = () => {
    if (!selected) {
      return <p style={{ color: '#64748b', fontSize: 13 }}>No file is attached to this document.</p>;
    }
    if (missing) {
      return (
        <div style={{ textAlign: 'center', maxWidth: 380 }}>
          <AlertCircle size={34} color="#ef4444" style={{ margin: '0 auto 12px' }} />
          <p style={{ margin: 0, fontWeight: 700, color: '#0f172a', fontSize: 15 }}>File not found on the server</p>
          <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 13 }}>
            The latest version's record exists, but its file is no longer in storage. Upload a revision to restore it.
          </p>
        </div>
      );
    }
    if (!mode) {
      return (
        <div style={{ textAlign: 'center', maxWidth: 360 }}>
          <div style={{ width: 72, height: 72, borderRadius: 16, background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
            <Icon size={34} />
          </div>
          <p style={{ margin: 0, fontWeight: 700, color: '#0f172a', fontSize: 15 }}>
            Preview isn't available for {ext ? `.${ext.toUpperCase()}` : 'this'} files
          </p>
          <p style={{ margin: '6px 0 16px', color: '#64748b', fontSize: 13 }}>
            Download the file to open it in its native application.
          </p>
          {downloadBtn(`Download v${selected.version_number}`)}
        </div>
      );
    }
    if (preview.status === 'loading' || preview.status === 'idle') {
      return (
        <div style={{ textAlign: 'center', color: '#64748b', fontSize: 13 }}>
          <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 8px', color: BRAND }} />
          Loading preview…
        </div>
      );
    }
    if (preview.status === 'error') {
      return (
        <div style={{ textAlign: 'center', maxWidth: 360 }}>
          <AlertCircle size={32} color="#ef4444" style={{ margin: '0 auto 10px' }} />
          <p style={{ margin: '0 0 16px', color: '#334155', fontSize: 13 }}>{preview.error}</p>
        </div>
      );
    }
    if (preview.html) {
      return (
        <iframe
          title={doc.name}
          srcDoc={preview.html}
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }}
        />
      );
    }
    if (mode === 'pdf') {
      return <iframe title={doc.name} src={preview.url} style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }} />;
    }
    if (mode === 'image') {
      return <img src={preview.url} alt={doc.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8 }} />;
    }
    return (
      <pre style={{ margin: 0, width: '100%', height: '100%', overflow: 'auto', padding: 16, background: '#fff', fontSize: 12, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {preview.text}
      </pre>
    );
  };

  return createPortal(
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: 16,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${doc.name}`}
        style={{
          background: '#fff', borderRadius: 16, width: 'min(1100px, 100%)', height: 'min(88vh, 900px)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', borderBottom: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Icon size={18} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={doc.name}>
              {compactFileName(doc.name, 60)}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span>{doc.project_name || 'Project'}</span>
              {selected && <span>· Latest version</span>}
              {selected?.file_size ? <span>· {formatFileSize(selected.file_size)}</span> : null}
            </div>
          </div>
          {selected && downloadBtn('Download')}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            style={{ width: 34, height: 34, borderRadius: 8, border: 'none', background: '#f1f5f9', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ flex: 1, minHeight: 0, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'auto', padding: preview.status === 'ready' && (mode === 'pdf' || preview.html) ? 0 : 24 }}>
          {renderBody()}
        </div>

        {selected && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', padding: '10px 18px', borderTop: '1px solid #f1f5f9', fontSize: 12, color: '#64748b' }}>
            <span><strong style={{ color: '#047857' }}>Latest version</strong> (v{selected.version_number})</span>
            <span>Uploaded by {selected.uploaded_by_name || doc.created_by_name || 'Team Member'}</span>
            <span>{new Date(selected.uploaded_at).toLocaleString()}</span>
            {selected.upload_note && <span title={selected.upload_note} style={{ maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Note: {selected.upload_note}</span>}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

// ─── Modern Upload Document Modal ─────────────────────────────────────────────

interface UploadDocumentModalProps {
  projectId: string;
  objectType?: string;
  objectId?: string;
  revisionDoc: Document | null;
  onClose: () => void;
  onSuccess: () => void;
}

const UploadDocumentModal: React.FC<UploadDocumentModalProps> = ({ 
  projectId, objectType, objectId, revisionDoc, onClose, onSuccess 
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [uploadNote, setUploadNote] = useState('');
  const [docName, setDocName] = useState(revisionDoc?.name || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select or drop a file to upload.');
      return;
    }
    if (!uploadNote.trim()) {
      setError('Please provide an upload note explaining this file.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_note', uploadNote.trim());
      
      if (revisionDoc) {
        // Revision upload
        if (docName.trim()) formData.append('name', docName.trim());
        await api.post(`/documents/${revisionDoc.id}/upload-revision/`, formData);
        toast.success(`New version (v${revisionDoc.current_version + 1}) uploaded successfully!`);
      } else {
        // New document upload
        formData.append('project', projectId);
        formData.append('name', file.name);
        formData.append('object_type', objectType || 'project');
        formData.append('object_id', objectId || projectId);
        
        await api.post('/documents/', formData);
        toast.success('Document uploaded successfully!');
      }
      
      onSuccess();
    } catch (err: any) {
      console.error(err);
      const msg = err.response?.data?.detail || err.response?.data?.message || 'Failed to upload document. Please check permissions and file format.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div 
      style={{ 
        position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', 
        backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', 
        justifyContent: 'center', zIndex: 9999, padding: 16 
      }}
      onClick={(e) => { if (e.target === e.currentTarget && !loading) onClose(); }}
    >
      <div 
        style={{ 
          background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 520, 
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #e2e8f0',
          overflow: 'hidden', display: 'flex', flexDirection: 'column'
        }}
      >
        {/* Modal Header */}
        <div style={{ 
          padding: '20px 24px', borderBottom: '1px solid #f1f5f9', 
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fff' 
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ 
              width: 40, height: 40, borderRadius: 10, background: '#ecfdf5', 
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#04A983' 
            }}>
              <Upload size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#0f172a' }}>
                {revisionDoc ? `Upload New Version: ${revisionDoc.name}` : 'Upload Document'}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>
                {revisionDoc 
                  ? `Incrementing to version ${revisionDoc.current_version + 1}` 
                  : `Attach file to ${objectType || 'project'}`}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={loading}
            style={{
              width: 32, height: 32, borderRadius: 8, border: 'none', background: '#f1f5f9',
              color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = '#e2e8f0')}
            onMouseLeave={(e) => (e.currentTarget.style.background = '#f1f5f9')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {error && (
            <div style={{ 
              padding: '12px 16px', background: '#fef2f2', border: '1px solid #fecaca', 
              color: '#ef4444', borderRadius: 10, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 
            }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {/* File Dropzone */}
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontSize: 13, fontWeight: 600, color: '#334155' }}>
              Select File <span style={{ color: '#ef4444' }}>*</span>
            </label>

            <input 
              ref={fileInputRef}
              type="file" 
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setFile(e.target.files[0]);
                  setError('');
                }
              }}
            />

            {!file ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                style={{
                  border: `2px dashed ${isDragging ? '#04A983' : '#cbd5e1'}`,
                  borderRadius: 12, padding: '28px 16px', textAlign: 'center',
                  background: isDragging ? '#ecfdf5' : '#f8fafc', cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <div style={{ 
                  width: 44, height: 44, borderRadius: '50%', background: '#fff', 
                  border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', 
                  justifyContent: 'center', margin: '0 auto 10px', color: '#04A983' 
                }}>
                  <Upload size={20} />
                </div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#1e293b' }}>
                  Click to browse <span style={{ fontWeight: 400, color: '#64748b' }}>or drag and drop</span>
                </p>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#94a3b8' }}>
                  PDF, DOCX, XLSX, PNG, JPG, ZIP (up to 50MB)
                </p>
              </div>
            ) : (
              <div style={{
                padding: '12px 16px', background: '#f8fafc', border: '1px solid #cbd5e1',
                borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div style={{ 
                    width: 36, height: 36, borderRadius: 8, background: '#ecfdf5', 
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#04A983', flexShrink: 0 
                  }}>
                    <File size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {file.name}
                    </p>
                    <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                      {formatBytes(file.size)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                  style={{
                    border: 'none', background: 'transparent', color: '#ef4444',
                    padding: 6, borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center'
                  }}
                  title="Remove file"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </div>

          {/* Document Name (revision only) */}
          {revisionDoc && (
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontSize: 13, fontWeight: 600, color: '#334155' }}>
                Document Name
              </label>
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="Document name..."
                style={{
                  width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1',
                  borderRadius: 10, fontSize: 13, fontFamily: 'inherit',
                  outline: 'none', background: '#f8fafc', boxSizing: 'border-box'
                }}
                onFocus={(e) => { e.currentTarget.style.borderColor = '#04A983'; e.currentTarget.style.background = '#fff'; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.background = '#f8fafc'; }}
              />
            </div>
          )}

          {/* Upload Note / Comment */}
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontSize: 13, fontWeight: 600, color: '#334155' }}>
              Upload Note / Comment <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <textarea 
              value={uploadNote}
              onChange={(e) => setUploadNote(e.target.value)}
              placeholder="Provide context or specify what changes were made in this version..."
              rows={3}
              style={{ 
                width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', 
                borderRadius: 10, fontSize: 13, resize: 'vertical', fontFamily: 'inherit',
                outline: 'none', background: '#f8fafc'
              }}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#04A983'; e.currentTarget.style.background = '#fff'; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.background = '#f8fafc'; }}
            />
          </div>

          {/* Footer Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 6, paddingTop: 16, borderTop: '1px solid #f1f5f9' }}>
            <button 
              type="button" 
              onClick={onClose}
              disabled={loading}
              style={{ 
                padding: '10px 20px', background: '#fff', color: '#475569', 
                border: '1px solid #cbd5e1', borderRadius: 10, cursor: 'pointer', 
                fontSize: 13, fontWeight: 600, transition: 'all 0.2s' 
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={loading || !file}
              style={{ 
                padding: '10px 24px', 
                background: loading || !file ? '#94a3b8' : '#04A983', 
                color: '#fff', border: 'none', borderRadius: 10, cursor: loading || !file ? 'not-allowed' : 'pointer', 
                fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8,
                boxShadow: loading || !file ? 'none' : '0 4px 12px rgba(4, 169, 131, 0.25)',
                transition: 'all 0.2s'
              }}
            >
              {loading && <Loader2 size={15} className="animate-spin" />}
              {loading ? 'Uploading...' : (revisionDoc ? 'Upload Revision' : 'Upload Document')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
