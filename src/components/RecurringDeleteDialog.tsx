import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X, Loader2 } from 'lucide-react';

export type RecurringDeleteScope =
  | 'this'
  | 'this_and_following'
  | 'all'
  | 'custom_date_range';

export type RecurringDeletePayload = {
  scope: RecurringDeleteScope;
  startDate?: string;
  endDate?: string;
};

interface RecurringDeleteDialogProps {
  isOpen: boolean;
  /** When false, shows a simple confirm (non-recurring). */
  isRecurring: boolean;
  title?: string;
  subtitle?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: (payload: RecurringDeletePayload) => void | Promise<void>;
  onCancel: () => void;
}

const RECURRING_OPTIONS: {
  value: RecurringDeleteScope;
  label: string;
  hint: string;
}[] = [
  {
    value: 'this',
    label: 'This event only',
    hint: 'Delete only the selected follow-up occurrence.',
  },
  {
    value: 'this_and_following',
    label: 'This and following events',
    hint: 'Delete this occurrence and all later ones. Stops future recurrence from here.',
  },
  {
    value: 'all',
    label: 'All events',
    hint: 'Delete every occurrence in this recurring series.',
  },
  {
    value: 'custom_date_range',
    label: 'Custom date range',
    hint: 'Delete only occurrences whose due date falls within the range you select.',
  },
];

/** Robust recurring detection used by Follow-ups delete flow. */
export function isRecurringFollowUp(fu: any): boolean {
  if (!fu) return false;
  const flag = fu.is_recurring;
  if (flag === true || flag === 1 || flag === 'true' || flag === 'True') return true;
  if (fu.parent_series_id) return true;
  if (fu.recurrence_rule && typeof fu.recurrence_rule === 'object') return true;
  const occ = Number(fu.occurrence_number);
  const total = Number(fu.occurrence_total);
  if (Number.isFinite(occ) && occ >= 1 && Number.isFinite(total) && total > 1) return true;
  return false;
}

export const RecurringDeleteDialog: React.FC<RecurringDeleteDialogProps> = ({
  isOpen,
  isRecurring,
  title = 'Delete Follow-up',
  subtitle,
  confirmText = 'Delete',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
}) => {
  const [scope, setScope] = useState<RecurringDeleteScope>('this');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dateError, setDateError] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setScope('this');
      setStartDate('');
      setEndDate('');
      setDateError('');
      setIsConfirming(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const defaultSubtitle = isRecurring
    ? 'This follow-up is part of a recurring series. Choose what to delete:'
    : 'Are you sure you want to delete this follow-up? This action cannot be undone.';

  const handleConfirm = async () => {
    if (isConfirming) return;

    if (isRecurring && scope === 'custom_date_range') {
      if (!startDate || !endDate) {
        setDateError('Please select both start and end dates.');
        return;
      }
      if (endDate < startDate) {
        setDateError('End date cannot be earlier than start date.');
        return;
      }
    }

    setDateError('');
    setIsConfirming(true);
    try {
      await onConfirm({
        scope: isRecurring ? scope : 'this',
        startDate: scope === 'custom_date_range' ? startDate : undefined,
        endDate: scope === 'custom_date_range' ? endDate : undefined,
      });
    } finally {
      setIsConfirming(false);
    }
  };

  return createPortal(
    <div className="modal-overlay" onClick={isConfirming ? undefined : onCancel} style={{ zIndex: 9999 }}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()} style={{ maxWidth: isRecurring ? 440 : 420 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: 'var(--color-primary-50)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={20} />
            </div>
            <h2 className="modal-title">{title}</h2>
          </div>
          <button className="icon-btn" onClick={onCancel} disabled={isConfirming} type="button">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 14, margin: '0 0 16px', lineHeight: 1.5 }}>
            {subtitle || defaultSubtitle}
          </p>

          {isRecurring && (
            <div role="radiogroup" aria-label="Delete scope" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {RECURRING_OPTIONS.map((opt) => {
                const selected = scope === opt.value;
                return (
                  <label
                    key={opt.value}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: selected ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                      background: selected ? 'var(--color-primary-50)' : 'var(--color-surface)',
                      cursor: isConfirming ? 'default' : 'pointer',
                      transition: 'border-color 160ms ease-out, background-color 160ms ease-out',
                    }}
                  >
                    <input
                      type="radio"
                      name="recurring-delete-scope"
                      value={opt.value}
                      checked={selected}
                      disabled={isConfirming}
                      onChange={() => {
                        setScope(opt.value);
                        setDateError('');
                      }}
                      style={{
                        marginTop: 3,
                        accentColor: 'var(--color-primary)',
                        width: 16,
                        height: 16,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
                      <span style={{ fontSize: 14, fontWeight: 600, color: '#0F172A' }}>{opt.label}</span>
                      <span style={{ fontSize: 12, color: '#64748B', lineHeight: 1.4 }}>{opt.hint}</span>

                      {opt.value === 'custom_date_range' && selected && (
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: 10,
                            marginTop: 10,
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, color: '#64748B' }}>
                            Start date
                            <input
                              type="date"
                              value={startDate}
                              disabled={isConfirming}
                              onChange={(e) => {
                                setStartDate(e.target.value);
                                setDateError('');
                              }}
                              style={{
                                height: 34,
                                borderRadius: 8,
                                border: '1px solid var(--color-border)',
                                padding: '0 8px',
                                fontSize: 13,
                                color: '#0F172A',
                              }}
                            />
                          </label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, color: '#64748B' }}>
                            End date
                            <input
                              type="date"
                              value={endDate}
                              disabled={isConfirming}
                              onChange={(e) => {
                                setEndDate(e.target.value);
                                setDateError('');
                              }}
                              style={{
                                height: 34,
                                borderRadius: 8,
                                border: '1px solid var(--color-border)',
                                padding: '0 8px',
                                fontSize: 13,
                                color: '#0F172A',
                              }}
                            />
                          </label>
                        </div>
                      )}
                    </span>
                  </label>
                );
              })}
              {dateError && (
                <div style={{ fontSize: 12, color: '#dc2626', fontWeight: 500 }}>{dateError}</div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onCancel} disabled={isConfirming} type="button">
            {cancelText}
          </button>
          <button
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={isConfirming}
            type="button"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            {isConfirming && <Loader2 size={16} className="spin" />}
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default RecurringDeleteDialog;
