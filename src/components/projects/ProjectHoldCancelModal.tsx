import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { api } from '../../lib/api';

export type ProjectHoldCancelTarget = 'on_hold' | 'cancelled';

interface Props {
  open: boolean;
  targetStatus: ProjectHoldCancelTarget;
  projectName: string;
  busy?: boolean;
  onConfirm: (payload: {
    status: ProjectHoldCancelTarget;
    on_hold_reason?: string;
    on_hold_reason_text?: string;
    cancellation_reason?: string;
  }) => void | Promise<void>;
  onCancel: () => void;
}

export const ProjectHoldCancelModal: React.FC<Props> = ({
  open,
  targetStatus,
  projectName,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  const isHold = targetStatus === 'on_hold';
  const [reasonId, setReasonId] = useState('');
  const [reasonText, setReasonText] = useState('');
  const [error, setError] = useState('');

  const { data: statusReasonsData } = useQuery({
    queryKey: ['status-reasons', 'on_hold'],
    queryFn: async () => {
      const res = await api.get('/product-types/v1/status-reasons-list/', {
        params: { reason_type: 'on_hold', is_active: true },
      });
      return res.data;
    },
    enabled: open && isHold,
  });

  const holdReasons = useMemo(() => {
    const list = Array.isArray(statusReasonsData)
      ? statusReasonsData
      : statusReasonsData?.results || [];
    return list.filter((r: any) => r.is_active !== false);
  }, [statusReasonsData]);

  const selectedReason = holdReasons.find((r: any) => String(r.id) === String(reasonId));
  const requiresFreeText = Boolean(selectedReason?.requires_free_text);

  useEffect(() => {
    if (open) {
      setReasonId('');
      setReasonText('');
      setError('');
    }
  }, [open, targetStatus]);

  if (!open) return null;

  const title = isHold ? 'Put Project On Hold' : 'Cancel Project';
  const confirmLabel = isHold ? 'Confirm On Hold' : 'Confirm Cancel';
  const cascadeHint = isHold
    ? 'This will put the project, its open stages, and its open tasks on hold.'
    : 'This will cancel the project, its open stages, and its open tasks.';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = reasonText.trim();

    if (isHold) {
      if (!reasonId && !text) {
        setError('Select a reason or enter a reason before putting this project on hold.');
        return;
      }
      if (requiresFreeText && !text) {
        setError('Please provide additional reason text for the selected option.');
        return;
      }
      setError('');
      await onConfirm({
        status: 'on_hold',
        on_hold_reason: reasonId || undefined,
        on_hold_reason_text: text || selectedReason?.label || '',
      });
      return;
    }

    if (!text) {
      setError('A cancellation reason is required.');
      return;
    }
    setError('');
    await onConfirm({
      status: 'cancelled',
      cancellation_reason: text,
    });
  };

  return createPortal(
    <div className="modal-overlay" onClick={busy ? undefined : onCancel} style={{ zIndex: 10000 }}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: isHold ? 'rgba(245,158,11,0.12)' : 'rgba(239,68,68,0.12)',
                color: isHold ? '#f59e0b' : '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={20} />
            </div>
            <div>
              <h2 className="modal-title" style={{ margin: 0 }}>{title}</h2>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                {projectName}
              </div>
            </div>
          </div>
          <button className="icon-btn" type="button" onClick={onCancel} disabled={busy} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
              {cascadeHint} A reason is mandatory.
            </p>

            {isHold && (
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">On Hold Reason</label>
                <select
                  className="form-control"
                  value={reasonId}
                  onChange={(e) => {
                    setReasonId(e.target.value);
                    setError('');
                  }}
                  disabled={busy}
                >
                  <option value="">Select reason…</option>
                  {holdReasons.map((r: any) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label required">
                {isHold ? 'Reason details' : 'Cancellation reason'}
              </label>
              <textarea
                className="form-control"
                rows={4}
                value={reasonText}
                onChange={(e) => {
                  setReasonText(e.target.value);
                  setError('');
                }}
                placeholder={isHold ? 'Describe why this project is on hold…' : 'Describe why this project is cancelled…'}
                disabled={busy}
                required={!isHold || requiresFreeText || !reasonId}
              />
            </div>

            {error && (
              <div style={{ fontSize: 12, color: '#dc2626', fontWeight: 600 }}>{error}</div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
              Go Back
            </button>
            <button
              type="submit"
              className={`btn ${isHold ? 'btn-primary' : 'btn-danger'}`}
              disabled={busy}
              style={{ display: 'flex', alignItems: 'center', gap: 8 }}
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              {busy ? 'Updating…' : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
};

export default ProjectHoldCancelModal;
