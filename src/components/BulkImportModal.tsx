import React, { useState, useRef } from 'react';
import { X, Upload, FileText, AlertCircle, CheckCircle, Download } from 'lucide-react';
import { api } from '../lib/api';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (count: number) => void;
  importType: 'projects' | 'tasks' | 'workflows';
}

/** Keep each request under typical nginx/proxy timeouts on prod/staging. */
const BULK_CHUNK_SIZE = 25;
const BULK_REQUEST_TIMEOUT_MS = 300000; // 5 minutes per chunk

function collectUploadErrors(err: any): string[] {
  const data = err?.response?.data;
  const collected: string[] = [];

  const pushErrors = (value: unknown) => {
    if (!value) return;
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (typeof item === 'string') collected.push(item);
        else if (item && typeof item === 'object') {
          const row = (item as any).row;
          const field = (item as any).field;
          const message = (item as any).message || (item as any).detail || JSON.stringify(item);
          const prefix = [row != null ? `Row ${row}` : null, field].filter(Boolean).join(': ');
          collected.push(prefix ? `${prefix}: ${message}` : String(message));
        } else {
          collected.push(String(item));
        }
      });
    } else if (typeof value === 'string') {
      collected.push(value);
    }
  };

  pushErrors(data?.errors);
  if (data?.detail && typeof data.detail === 'string' && collected.length === 0) {
    collected.push(data.detail);
  } else if (Array.isArray(data?.detail)) {
    pushErrors(data.detail);
  }

  if (collected.length === 0) {
    const status = err?.response?.status;
    if (status === 413) {
      collected.push(
        'Upload rejected: file/payload too large (HTTP 413). Ask ops to raise nginx client_max_body_size (see deploy/nginx-bulk-upload.snippet.conf).'
      );
    } else if (status === 502 || status === 504) {
      collected.push(
        `Server gateway timeout (HTTP ${status}) while importing. The file is fine — the server needs a longer proxy_read_timeout, or try again (uploads are split into smaller batches automatically).`
      );
    } else if (err?.code === 'ECONNABORTED') {
      collected.push(
        'Import timed out waiting for the server. Uploads are split into batches of 25; if this persists, raise gunicorn/nginx timeouts on staging/prod.'
      );
    } else if (!err?.response) {
      collected.push(
        'Could not reach the server during import (often a proxy timeout on large workflow batches). Retry — the app now uploads in smaller batches automatically.'
      );
    } else {
      collected.push(data?.message || data?.error || 'An unexpected error occurred during import.');
    }
  }

  return collected;
}

/** Split a CSV into header + N-row chunks so each HTTP request stays under gateway limits. */
async function splitCsvIntoChunks(file: File, chunkSize: number): Promise<File[]> {
  const lower = file.name.toLowerCase();
  // Excel uploads stay as a single request (pandas on the server).
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    return [file];
  }

  const text = await file.text();
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (lines.length <= 1) return [file];

  const header = lines[0];
  const dataLines = lines.slice(1);
  if (dataLines.length <= chunkSize) return [file];

  const chunks: File[] = [];
  for (let i = 0; i < dataLines.length; i += chunkSize) {
    const part = [header, ...dataLines.slice(i, i + chunkSize)].join('\n') + '\n';
    const idx = Math.floor(i / chunkSize) + 1;
    chunks.push(new File([part], file.name.replace(/(\.\w+)?$/, `_part${idx}$1`), { type: 'text/csv' }));
  }
  return chunks;
}

const BulkImportModal: React.FC<BulkImportModalProps> = ({ isOpen, onClose, onSuccess, importType }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0]);
      setErrors([]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setErrors([]);
    }
  };

  const handleDownloadTemplate = () => {
    let csvContent = "";
    let filename = "";

    if (importType === 'projects') {
      filename = 'projects_import_template.csv';
      const headers = [
        "Project Name",
        "Project Code",
        "Client Name",
        "Product Type",
        "Work Model",
        "Workflow Template",
        "Project Owner",
        "Status",
        "Priority",
        "Start Date",
        "End Date"
      ];
      const sampleRow = [
        "E-Commerce Platform",
        "ECO-001",
        "Acme Corp",
        "Web Application",
        "task_based",
        "",
        "owner@company.com",
        "in_progress",
        "high",
        "2026-11-01",
        "2026-12-31"
      ];
      csvContent = headers.join(",") + "\n" + sampleRow.map(v => `"${v}"`).join(",");
    } else if (importType === 'workflows') {
      filename = 'workflows_bulk_upload_template.csv';
      const headers = [
        "Workflow Name",
        "Stage Name",
        "Stage Order",
        "Task Name",
        "Estimated Hours",
        "Priority",
        "Is Mandatory"
      ];
      const sampleRows = [
        ["Villa Design Standard", "Initial Consultation", "1", "Client Briefing Meeting", "2", "high", "yes"],
        ["Villa Design Standard", "Initial Consultation", "1", "Site Visit & Measurements", "4", "high", "yes"],
        ["Villa Design Standard", "Concept Design", "2", "Floor Plan Drafting", "8", "high", "yes"],
        ["Villa Design Standard", "Concept Design", "2", "Exterior 3D Rendering", "10", "medium", "no"],
        ["Website Development", "Discovery & Planning", "1", "Requirements Gathering", "4", "high", "yes"],
        ["Website Development", "Development", "2", "Frontend Development", "40", "critical", "yes"],
      ];
      csvContent = headers.join(",") + "\n" + sampleRows.map(row => row.map(v => `"${v}"`).join(",")).join("\n");
    } else {
      filename = 'tasks_import_template.csv';
      const headers = [
        "Title",
        "Project Code",
        "Assignee Email",
        "Task Type",
        "Planned Start Date",
        "Due Date",
        "Stage Name",
        "Priority",
        "Estimated Hours"
      ];
      const sampleRow = [
        "Design Homepage Mockup",
        "PRJ-001",
        "developer@company.com",
        "ad_hoc",
        "2026-08-15",
        "2026-08-30",
        "Design",
        "high",
        "12"
      ];
      csvContent = headers.join(",") + "\n" + sampleRow.map(v => `"${v}"`).join(",");
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    setErrors([]);
    setUploadProgress(null);

    const endpoint = importType === 'projects'
      ? '/projects/v1/project-bulk-upload/'
      : importType === 'tasks'
      ? '/tasks/v1/task-bulk-upload/'
      : '/product-types/v1/workflow-templates-bulk-upload/';

    try {
      // Projects/tasks CSVs are chunked so each request finishes before proxy timeouts.
      const useChunks = importType === 'projects' || importType === 'tasks';
      const chunks = useChunks ? await splitCsvIntoChunks(file, BULK_CHUNK_SIZE) : [file];
      let totalCount = 0;

      for (let i = 0; i < chunks.length; i++) {
        if (chunks.length > 1) {
          setUploadProgress(`Uploading batch ${i + 1} of ${chunks.length}…`);
        }
        const formData = new FormData();
        formData.append('file', chunks[i]);
        const response = await api.post(endpoint, formData, { timeout: BULK_REQUEST_TIMEOUT_MS });
        const match = String(response.data?.detail || response.data?.message || '').match(/(\d+)/);
        totalCount += match ? parseInt(match[1], 10) : 0;
      }

      onSuccess(totalCount);
    } catch (err: any) {
      setErrors(collectUploadErrors(err));
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const title = importType === 'projects' ? 'Import Projects' : importType === 'tasks' ? 'Import Tasks' : 'Bulk Upload Workflows';
  const templateColumns = importType === 'projects'
    ? "Project Name, Project Code, Client Name, Product Type, Work Model, Workflow Template, Project Owner, Status, Priority, Start Date (optional), End Date (optional)"
    : importType === 'tasks'
    ? "Title, Project Code, Assignee Email, Task Type, Planned Start Date, Due Date, Stage Name, Priority, Estimated Hours"
    : "Workflow Name, Stage Name, Stage Order, Task Name, Estimated Hours, Priority, Is Mandatory";

  return (
    <div className="modal-overlay">
      <div className="modal modal-md">
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button className="modal-close" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="modal-body">
          
          <div className="alert alert-info" style={{ marginBottom: '20px', padding: '16px', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
              <div>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
                  <FileText size={16} /> CSV/Excel Format Requirements
                </h4>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Your file must contain the following columns exactly:<br/>
                  <strong style={{ color: 'var(--text-primary)' }}>{templateColumns}</strong>
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleDownloadTemplate}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  fontSize: '12.5px',
                  padding: '6px 12px',
                  height: '34px',
                  borderColor: '#10B981',
                  color: '#10B981',
                  background: 'var(--color-surface)',
                  cursor: 'pointer',
                  borderRadius: '6px',
                  fontWeight: 600
                }}
                title="Download CSV Template"
              >
                <Download size={14} /> Download Sample CSV
              </button>
            </div>
          </div>

          <div 
            style={{
              border: '2px dashed var(--border-color)',
              borderRadius: '8px',
              padding: '40px',
              textAlign: 'center',
              cursor: 'pointer',
              background: file ? 'rgba(16, 185, 129, 0.05)' : 'transparent',
              transition: 'all 0.2s'
            }}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              style={{ display: 'none' }} 
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              onChange={handleFileSelect}
            />
            {file ? (
              <div>
                <CheckCircle size={40} style={{ color: '#10B981', marginBottom: '16px' }} />
                <h4 style={{ margin: '0 0 8px 0' }}>{file.name}</h4>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                  {(file.size / 1024).toFixed(2)} KB
                </p>
              </div>
            ) : (
              <div>
                <Upload size={40} style={{ color: 'var(--text-tertiary)', marginBottom: '16px' }} />
                <h4 style={{ margin: '0 0 8px 0' }}>Click or drag file to this area to upload</h4>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Support for a single or bulk upload. Only .csv or .xlsx files are supported.
                </p>
              </div>
            )}
          </div>

          {errors.length > 0 && (
            <div style={{ marginTop: '20px', padding: '16px', background: '#FEF2F2', borderRadius: '8px', border: '1px solid #FECACA' }}>
              <h4 style={{ margin: '0 0 12px 0', color: '#DC2626', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
                <AlertCircle size={16} /> Import Failed
              </h4>
              <ul style={{ margin: 0, paddingLeft: '20px', color: '#991B1B', fontSize: '13px', maxHeight: '220px', overflowY: 'auto' }}>
                {errors.map((err, i) => (
                  <li key={i} style={{ marginBottom: '6px', whiteSpace: 'pre-wrap' }}>{err}</li>
                ))}
              </ul>
            </div>
          )}

        </div>
        <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', padding: '16px 24px', borderTop: '1px solid var(--border-color)' }}>
          <button className="btn btn-secondary" onClick={onClose} disabled={isUploading}>
            Cancel
          </button>
          <button 
            className="btn btn-primary" 
            onClick={handleUpload} 
            disabled={!file || isUploading}
            style={{ minWidth: '120px' }}
          >
            {isUploading ? (uploadProgress || 'Uploading...') : 'Import Data'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BulkImportModal;
