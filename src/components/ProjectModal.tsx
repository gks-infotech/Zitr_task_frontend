import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { X, AlertCircle, Building2, ChevronDown, Check, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import PhoneInput, { isValidPhoneNumber, getCountryCallingCode, parsePhoneNumber } from 'react-phone-number-input';
import '../styles/phone-input.css';
import { useAuth } from '../contexts/AuthContext';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { useUserProjectDefaults } from '../hooks/useUserProjectDefaults';
import { isValidEmail, normalizeEmailInput } from '../lib/email';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (projectId?: string) => void;
  projectId?: string;
}

interface MultiSelectDropdownProps {
  label: string;
  options: { value: string; label: string }[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}

const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({ label, options, selectedValues, onChange, placeholder = "Select..." }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options
    .filter(opt => opt.label.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      const aSelected = selectedValues.includes(a.value);
      const bSelected = selectedValues.includes(b.value);
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;
      return 0;
    });

  const toggleSelection = (value: string) => {
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter(v => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
    inputRef.current?.focus();
  };

  const isActive = selectedValues.length > 0 || isOpen || isFocused;

  const labelStyles = {
    position: 'absolute' as const, left: '16px', top: '12px',
    fontSize: '14px', color: (isOpen || isFocused) ? '#04A983' : '#64748b', pointerEvents: 'none' as const,
    transition: 'all 0.2s', transformOrigin: 'left top',
    ...(isActive ? { transform: 'translateY(-20px) scale(0.85)', color: (isOpen || isFocused) ? '#04A983' : '#64748b', background: 'var(--color-surface)', padding: '0 4px', zIndex: 1 } : {})
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', width: '100%' }}>
      <div
        style={{
          width: '100%', padding: '12px 16px', fontSize: '14px',
          border: `1px solid ${(isOpen || isFocused) ? '#04A983' : '#e2e8f0'}`, borderRadius: '12px',
          background: (isOpen || isFocused) ? '#fff' : '#f8fafc', color: '#0f172a',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'text',
          minHeight: '46px', flexWrap: 'wrap', gap: '4px',
          boxShadow: (isOpen || isFocused) ? '0 0 0 3px rgba(4, 169, 131, 0.1)' : 'none',
          transition: 'all 0.2s'
        }}
        onClick={() => {
          setIsOpen(true);
          inputRef.current?.focus();
        }}
      >
        <label style={labelStyles}>{label}</label>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: '6px', minWidth: 0 }}>
          {selectedValues.length > 0 && (
            <div style={{ backgroundColor: '#e2e8f0', padding: '2px 8px', borderRadius: '6px', fontSize: '12px', color: '#334155', whiteSpace: 'nowrap' }}>
              {selectedValues.length} selected
            </div>
          )}
          <input
            ref={inputRef}
            type="text"
            placeholder={isActive ? (selectedValues.length ? "Search..." : placeholder) : " "}
            value={searchQuery}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsOpen(true);
            }}
            style={{ border: 'none', outline: 'none', flex: 1, minWidth: '50px', fontSize: '14px', backgroundColor: 'transparent' }}
          />
        </div>
        <ChevronDown size={16} color="#64748b" style={{ cursor: 'pointer', flexShrink: 0, position: 'relative', zIndex: 2 }} onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }} />
      </div>

      {isOpen && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0,
          backgroundColor: 'var(--color-surface)', border: '1px solid #e2e8f0', borderRadius: '12px',
          marginTop: '4px', zIndex: 50, boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
          maxHeight: '250px', display: 'flex', flexDirection: 'column', overflow: 'hidden'
        }}>
          <div style={{ overflowY: 'auto', padding: '8px 0', maxHeight: '250px' }}>
            {filteredOptions.length === 0 ? (
              <div style={{ padding: '8px 16px', color: '#64748b', fontSize: '14px', textAlign: 'center' }}>No results found</div>
            ) : (
              filteredOptions.map(opt => (
                <div
                  key={opt.value}
                  onClick={() => toggleSelection(opt.value)}
                  style={{
                    padding: '8px 16px', display: 'flex', alignItems: 'center', cursor: 'pointer',
                    backgroundColor: selectedValues.includes(opt.value) ? '#f1f5f9' : 'transparent',
                    fontSize: '14px', gap: '8px', transition: 'background-color 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    if (!selectedValues.includes(opt.value)) e.currentTarget.style.backgroundColor = '#f8fafc';
                  }}
                  onMouseLeave={(e) => {
                    if (!selectedValues.includes(opt.value)) e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <div style={{
                    width: '16px', height: '16px', borderRadius: '4px', border: '1px solid',
                    borderColor: selectedValues.includes(opt.value) ? '#04A983' : '#cbd5e1',
                    backgroundColor: selectedValues.includes(opt.value) ? '#04A983' : '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    {selectedValues.includes(opt.value) && <Check size={12} color="#fff" />}
                  </div>
                  {opt.label}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const FloatingInput = ({
  name, label, value, errorMsg, onChange, onSpecialChange,
  type = "text", required = false, isSelect = false, options = [],
  asTextarea = false, placeholder = " ", maxLength, disabled = false, readOnly = false
}: any) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasError = !!errorMsg;

  useEffect(() => {
    if (!isSelect) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsFocused(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isSelect]);

  const selectedOption = options.find((opt: any) => String(opt.value) === String(value));
  const shouldFloat = value || isFocused || isOpen || type === 'date' || searchTerm;

  const filteredOptions = options.filter((opt: any) => 
    String(opt.label || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const inputStyles = {
    width: '100%', padding: '12px 16px', fontSize: '14px',
    border: `1px solid ${hasError ? '#ef4444' : ((isFocused || isOpen) && !disabled && !readOnly ? '#04A983' : '#e2e8f0')}`, borderRadius: '12px',
    outline: 'none', transition: 'all 0.2s',
    background: disabled ? '#f1f5f9' : ((isFocused || isOpen) && !readOnly ? '#fff' : '#f8fafc'), color: disabled ? '#94a3b8' : '#0f172a',
    fontFamily: 'inherit', resize: 'none' as const,
    boxShadow: ((isFocused || isOpen) && !disabled && !readOnly) ? (hasError ? '0 0 0 3px rgba(239, 68, 68, 0.1)' : '0 0 0 3px rgba(4, 169, 131, 0.1)') : 'none',
    cursor: (disabled || readOnly) ? 'not-allowed' : (isSelect ? 'pointer' : 'text'),
    minHeight: '46px',
    boxSizing: 'border-box' as const,
  };

  const labelStyles = {
    position: 'absolute' as const, left: '16px', top: '12px',
    fontSize: '14px', color: hasError ? '#ef4444' : ((isFocused || isOpen) ? '#04A983' : '#64748b'), pointerEvents: 'none' as const,
    transition: 'all 0.2s', transformOrigin: 'left top',
    ...(shouldFloat ? { transform: 'translateY(-20px) scale(0.85)', color: hasError ? '#ef4444' : ((isFocused || isOpen) ? '#04A983' : '#64748b'), background: 'var(--color-surface)', padding: '0 4px', zIndex: 1 } : {})
  };

  const handleFocus = () => setIsFocused(true);
  const handleBlur = () => setIsFocused(false);

  return (
    <div ref={isSelect ? dropdownRef : null} style={{ position: 'relative' }} id={`field-${name}`}>
      {isSelect ? (
        <>
          <div
            style={{
              ...inputStyles,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: (disabled || readOnly) ? 'not-allowed' : 'pointer',
            }}
            onClick={() => {
              if (!disabled && !readOnly) {
                if (!isOpen) {
                  setIsOpen(true);
                  setIsFocused(true);
                  inputRef.current?.focus();
                }
              }
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, overflow: 'hidden' }}>
              <input
                ref={inputRef}
                type="text"
                name={name}
                disabled={disabled}
                readOnly={disabled || readOnly}
                value={isOpen ? searchTerm : (selectedOption ? selectedOption.label : '')}
                placeholder={isOpen ? (selectedOption ? selectedOption.label : 'Type to search...') : ''}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (!isOpen) setIsOpen(true);
                }}
                onFocus={() => {
                  if (!disabled && !readOnly) {
                    setIsFocused(true);
                    setIsOpen(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filteredOptions.length > 0) {
                      const firstOpt = filteredOptions[0];
                      const ev = { target: { name, value: firstOpt.value } };
                      if (onSpecialChange) onSpecialChange(ev as any);
                      else onChange(ev as any);
                      setIsOpen(false);
                      setIsFocused(false);
                      setSearchTerm('');
                      inputRef.current?.blur();
                    }
                  } else if (e.key === 'Escape') {
                    setIsOpen(false);
                    setIsFocused(false);
                    setSearchTerm('');
                    inputRef.current?.blur();
                  }
                }}
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  padding: 0,
                  margin: 0,
                  width: '100%',
                  fontSize: '14px',
                  color: (isOpen && searchTerm) ? '#0f172a' : (selectedOption ? '#0f172a' : (isOpen ? '#64748b' : 'transparent')),
                  fontFamily: 'inherit',
                  cursor: (disabled || readOnly) ? 'not-allowed' : 'text',
                  textOverflow: 'ellipsis',
                }}
              />
            </div>
            <ChevronDown
              size={16}
              color="#64748b"
              style={{
                flexShrink: 0,
                marginLeft: 8,
                transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s',
                cursor: (disabled || readOnly) ? 'not-allowed' : 'pointer'
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (!disabled && !readOnly) {
                  if (isOpen) {
                    setIsOpen(false);
                    setIsFocused(false);
                    setSearchTerm('');
                  } else {
                    setIsOpen(true);
                    setIsFocused(true);
                    inputRef.current?.focus();
                  }
                }
              }}
            />
          </div>

          {isOpen && !disabled && !readOnly && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 4px)',
                left: 0,
                right: 0,
                zIndex: 1000,
                backgroundColor: 'var(--color-surface, #ffffff)',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
                maxHeight: '220px',
                overflowY: 'auto',
                padding: '4px 0'
              }}
              className="hide-scrollbar"
            >
              {!required && !searchTerm && (
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    const ev = { target: { name, value: '' } };
                    if (onSpecialChange) onSpecialChange(ev as any);
                    else onChange(ev as any);
                    setIsOpen(false);
                    setIsFocused(false);
                    setSearchTerm('');
                  }}
                  style={{
                    padding: '8px 16px',
                    fontSize: '13px',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    fontStyle: 'italic',
                    backgroundColor: !value ? '#f1f5f9' : 'transparent',
                  }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = !value ? '#f1f5f9' : 'transparent'}
                >
                  — None —
                </div>
              )}
              {filteredOptions.length === 0 ? (
                <div style={{ padding: '12px 16px', color: '#94a3b8', fontSize: '13px', textAlign: 'center' }}>
                  No options found
                </div>
              ) : (
                filteredOptions.map((opt: any) => {
                  const isSelected = String(opt.value) === String(value);
                  return (
                    <div
                      key={opt.value}
                      onClick={(e) => {
                        e.stopPropagation();
                        const ev = { target: { name, value: opt.value } };
                        if (onSpecialChange) onSpecialChange(ev as any);
                        else onChange(ev as any);
                        setIsOpen(false);
                        setIsFocused(false);
                        setSearchTerm('');
                      }}
                      style={{
                        padding: '10px 16px',
                        fontSize: '13px',
                        cursor: 'pointer',
                        backgroundColor: isSelected ? '#f1f5f9' : 'transparent',
                        color: isSelected ? '#04A983' : '#0f172a',
                        fontWeight: isSelected ? 600 : 400,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        transition: 'background-color 0.15s'
                      }}
                      onMouseEnter={e => {
                        if (!isSelected) e.currentTarget.style.backgroundColor = '#f8fafc';
                      }}
                      onMouseLeave={e => {
                        if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                      }}
                    >
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {opt.label}
                      </span>
                      {isSelected && <Check size={14} color="#04A983" />}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      ) : asTextarea ? (
        <textarea
          name={name} value={value} onChange={onChange} rows={3} maxLength={maxLength}
          placeholder={placeholder} style={inputStyles} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled} readOnly={readOnly}
        />
      ) : (
        <input
          type={type} name={name} value={value} onChange={onChange} maxLength={maxLength}
          placeholder={placeholder} style={inputStyles} onFocus={handleFocus} onBlur={handleBlur} required={required} disabled={disabled} readOnly={readOnly}
        />
      )}
      <label style={labelStyles}>{label} {required && <span style={{ color: '#ef4444' }}>*</span>}</label>
      {hasError && <div style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}><AlertCircle size={12} />{errorMsg}</div>}
    </div>
  );
};

const FloatingPhoneInput = ({
  name, label, value, errorMsg, onChange, required = false
}: any) => {
  const hasError = !!errorMsg;
  const [isFocused, setIsFocused] = useState(false);
  const [country, setCountry] = useState<any>('IN');

  const getMaxLength = (c: string) => {
    if (c === 'IN') return 10;
    if (c === 'US' || c === 'CA') return 10;
    if (c === 'AU') return 9;
    if (c === 'NZ') return 10;
    if (c === 'GB') return 10;
    if (c === 'AE') return 9;
    return 15;
  };

  const handlePhoneChange = (val: string) => {
    let finalVal = val;
    if (val && country) {
      try {
        const callingCode = getCountryCallingCode(country);
        const prefix = `+${callingCode}`;
        if (val.startsWith(prefix)) {
          const nationalPart = val.slice(prefix.length).replace(/\D/g, '');
          const maxLen = getMaxLength(country);

          if (nationalPart.length > maxLen) {
            finalVal = prefix + nationalPart.substring(0, maxLen);
          }
        }
      } catch (e) {
        // ignore
      }
    }
    onChange({ target: { name, value: finalVal || '' } });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) {
      return;
    }
    if (/^\d$/.test(e.key)) {
      const val = value || '';
      if (val && country) {
        try {
          const callingCode = getCountryCallingCode(country);
          const prefix = `+${callingCode}`;
          if (val.startsWith(prefix)) {
            const nationalPart = val.slice(prefix.length).replace(/\D/g, '');
            const maxLen = getMaxLength(country);

            if (nationalPart.length >= maxLen) {
              e.preventDefault();
            }
          }
        } catch (err) { }
      }
    }
  };

  const containerStyles = {
    position: 'relative' as const,
    width: '100%', padding: '0 16px', fontSize: '14px',
    border: `1px solid ${hasError ? '#ef4444' : (isFocused ? '#04A983' : '#e2e8f0')}`, borderRadius: '12px',
    transition: 'all 0.2s',
    background: isFocused ? '#fff' : '#f8fafc', color: '#0f172a',
    display: 'flex', alignItems: 'center', height: '46px',
    boxShadow: isFocused ? `0 0 0 3px ${hasError ? 'rgba(239, 68, 68, 0.1)' : 'rgba(4, 169, 131, 0.1)'}` : 'none'
  };

  const labelStyles = {
    position: 'absolute' as const, left: '16px', top: '12px',
    fontSize: '14px', color: hasError ? '#ef4444' : (isFocused ? '#04A983' : '#64748b'), pointerEvents: 'none' as const,
    transition: 'all 0.2s', transformOrigin: 'left top',
    // Always float the label because the country flag occupies the inner space
    transform: 'translateY(-20px) scale(0.85)', background: 'var(--color-surface)', padding: '0 4px', zIndex: 1
  };

  return (
    <div style={{ position: 'relative', marginTop: '8px' }} id={`field-${name}`}>
      <style>{`
        .custom-phone-input { width: 100%; height: 100%; }
        .custom-phone-input .PhoneInputInput {
          border: none;
          background: transparent;
          outline: none;
          font-family: inherit;
          font-size: 14px;
          color: #0f172a;
          height: 100%;
          width: 100%;
        }
        .custom-phone-input .PhoneInputCountry {
          margin-right: 8px;
        }
        .custom-phone-input .PhoneInputCountryIcon {
          width: 24px;
          height: 16px;
          box-shadow: 0 0 0 1px #e2e8f0;
        }
        .custom-phone-input .PhoneInputCountrySelectArrow {
          width: 6px;
          height: 6px;
          border-right: 2px solid #64748b;
          border-bottom: 2px solid #64748b;
        }
      `}</style>
      <div style={containerStyles}>
        <PhoneInput
          international
          defaultCountry="IN"
          value={value}
          onChange={handlePhoneChange}
          onCountryChange={(c: any) => setCountry(c || 'IN')}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={handleKeyDown}
          className="custom-phone-input"
        />
      </div>
      <label style={labelStyles}>{label} {required && <span style={{ color: '#ef4444' }}>*</span>}</label>
      {hasError && <div style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}><AlertCircle size={12} />{errorMsg}</div>}
    </div>
  );
};

export const ProjectModal: React.FC<ProjectModalProps> = ({ isOpen, onClose, onSuccess, projectId }) => {
  const { activeBranchId } = useAuth();
  const { settings, formatCurrency } = useOrgFormatters();
  const { defaultProjectPriority } = useUserProjectDefaults();
  const createPriorityDefault = defaultProjectPriority || 'medium';
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    client_name: '',
    client_contact_person: '',
    client_email: '',
    client_phone: '',
    alternate_client_phone: '',
    client_address: '',
    project_location: '',
    product_type: '',
    work_model: 'task_based',
    workflow_template: '',
    owner: '',
    team_members: [] as string[],
    priority: createPriorityDefault,
    planned_start_date: '',
    planned_end_date: '',
    estimated_revenue: '',
    description: '',
    tags: '',
    status: 'active',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isCodeManual, setIsCodeManual] = useState(false);
  const pendingProductTypeApply = useRef<string | null>(null);
  /** Once the user changes Priority manually, don't overwrite from async prefs. */
  const priorityTouchedRef = useRef(false);

  const { data: productTypesData, isLoading: productTypesLoading, isFetched: productTypesFetched } = useQuery({
    queryKey: ['product_types_modal', activeBranchId],
    queryFn: async () => (await api.get('/product-types/v1/product-types-options/?is_active=true')).data,
    enabled: isOpen,
  });

  const { users } = useUsersQuery({ enabled: isOpen });

  const { data: workflowsData } = useQuery({
    queryKey: ['workflows_modal', activeBranchId],
    queryFn: async () => (await api.get('/product-types/v1/workflow-templates-options/')).data,
    enabled: isOpen,
  });

  const { data: allProjectsData } = useQuery({
    queryKey: ['all_projects_code_check_modal'],
    queryFn: async () => (await api.get('/projects/v1/projects-options/')).data,
    enabled: isOpen,
  });

  const productTypes = productTypesData?.results || (Array.isArray(productTypesData) ? productTypesData : []);
  const workflows = workflowsData?.results || (Array.isArray(workflowsData) ? workflowsData : []);
  const allProjects = allProjectsData?.results || (Array.isArray(allProjectsData) ? allProjectsData : []);
  const nextProjectNumber = allProjects.length + 1;

  // Only warn after the product-types query settles as empty (avoids a flash-and-vanish while loading).
  // Show a single in-form banner — do not also toast (that duplicated the same message).
  const showNoProductTypeWarning =
    isOpen && !projectId && productTypesFetched && !productTypesLoading && productTypes.length === 0;

  useEffect(() => {
    // Clear any legacy toast from earlier builds when opening/closing the modal
    toast.dismiss('no-product-type-warning');
  }, [isOpen]);

  const { data: projectData } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => (await api.get(`/projects/v1/projects-retrieve-update-destroy/${projectId}/`)).data,
    enabled: !!projectId && isOpen,
  });

  const { data: selectedProductTypeDetail } = useQuery({
    queryKey: ['product_type_detail_modal', formData.product_type],
    queryFn: async () =>
      (await api.get(`/product-types/v1/product-types-retrieve-update-destroy/${formData.product_type}/`)).data,
    enabled: isOpen && !!formData.product_type,
  });

  const { data: selectedWorkflowDetail } = useQuery({
    queryKey: ['workflow_validation_modal', formData.workflow_template],
    queryFn: async () =>
      (await api.get(`/product-types/v1/workflow-templates-retrieve-update-destroy/${formData.workflow_template}/`)).data,
    enabled: isOpen && !!formData.workflow_template,
  });

  useEffect(() => {
    const ptId = pendingProductTypeApply.current;
    if (!ptId || !selectedProductTypeDetail || String(selectedProductTypeDetail.id) !== String(ptId)) {
      return;
    }
    const pt = selectedProductTypeDetail;
    const ptWfIds = (pt?.workflows || []).map((w: any) =>
      typeof w === 'object' ? String(w.id || w.value || '') : String(w)
    );
    const matchingWorkflows = ptWfIds.length > 0
      ? workflows.filter((wf: any) => ptWfIds.includes(String(wf.id)))
      : (Array.isArray(pt?.workflows) ? pt.workflows : []);
    const defaultWfId = matchingWorkflows.length === 1
      ? String(matchingWorkflows[0].id || matchingWorkflows[0].value || '')
      : '';

    pendingProductTypeApply.current = null;
    setFormData(prev => {
      if (String(prev.product_type) !== String(ptId)) return prev;
      return {
        ...prev,
        work_model: pt?.work_model || 'task_based',
        workflow_template: defaultWfId,
      };
    });
  }, [selectedProductTypeDetail, workflows]);

  const selectedProductType = selectedProductTypeDetail
    || productTypes.find((pt: any) => String(pt.id) === String(formData.product_type));
  const selectedPtWorkflowIds = (selectedProductType?.workflows || []).map((w: any) =>
    typeof w === 'object' ? String(w.id || w.value || '') : String(w)
  );

  const availableWorkflows = React.useMemo(() => {
    if (!selectedProductType) return [];
    if (selectedPtWorkflowIds.length > 0) {
      const filtered = workflows.filter((wf: any) => selectedPtWorkflowIds.includes(String(wf.id)));
      if (filtered.length > 0) return filtered;
    }
    if (Array.isArray(selectedProductType?.workflows) && selectedProductType.workflows.length > 0) {
      return selectedProductType.workflows.map((w: any) => typeof w === 'object' ? w : { id: w, name: w });
    }
    return workflows;
  }, [selectedProductType, selectedPtWorkflowIds.join(','), workflows]);

  // Workflow validation helpers (full template graph via retrieve, not options list)
  const selectedWorkflow = formData.workflow_template
    ? (selectedWorkflowDetail ||
       workflows.find((wf: any) => String(wf.id) === String(formData.workflow_template)) ||
       availableWorkflows.find((wf: any) => String(wf.id) === String(formData.workflow_template)))
    : null;

  const workflowValidationIssues: string[] = [];
  if (selectedWorkflow) {
    const stages: any[] = selectedWorkflow.stages || [];
    if (stages.length === 0) {
      workflowValidationIssues.push('This workflow has no stages. Please add at least one stage before using it in a project.');
    } else if (!selectedWorkflow.allow_ad_hoc_tasks) {
      const stagesWithoutTasks = stages.filter((s: any) => !s.predefined_tasks || s.predefined_tasks.length === 0);
      if (stagesWithoutTasks.length > 0) {
        const names = stagesWithoutTasks.map((s: any) => s.name).join(', ');
        workflowValidationIssues.push(
          `Ad Hoc tasks are disabled for this workflow. The following stage${stagesWithoutTasks.length > 1 ? 's have' : ' has'} no predefined tasks: ${names}.`
        );
      }
    }
  }

  useEffect(() => {
    if (isOpen) {
      if (projectId && projectData) {
        priorityTouchedRef.current = true; // edit mode — keep stored project priority
        setFormData({
          name: projectData.name || '', code: projectData.code || '', client_name: projectData.client_name || '',
          client_contact_person: projectData.client_contact_person || '', client_email: normalizeEmailInput(projectData.client_email || ''),
          client_phone: projectData.client_phone || '', alternate_client_phone: projectData.alternate_client_phone || '',
          client_address: projectData.client_address || '', project_location: projectData.project_location || '',
          product_type: projectData.product_type || '', work_model: projectData.work_model || 'task_based', workflow_template: projectData.workflow_template || '',
          owner: projectData.owner || '', team_members: projectData.team_members?.map((m: any) => m.id || m) || [],
          priority: projectData.priority || 'medium',
          planned_start_date: projectData.planned_start_date ? String(projectData.planned_start_date).substring(0, 10) : (projectData.created_at ? String(projectData.created_at).substring(0, 10) : ''),
          planned_end_date: projectData.planned_end_date ? String(projectData.planned_end_date).substring(0, 10) : (projectData.created_at ? String(projectData.created_at).substring(0, 10) : ''),
          estimated_revenue: projectData.estimated_revenue || '',
          description: projectData.description || '', tags: projectData.tags ? projectData.tags.join(', ') : '',
          status: projectData.status || 'active',
        });
        setIsCodeManual(true);
      } else if (!projectId) {
        priorityTouchedRef.current = false;
        setFormData({
          name: '', code: '', client_name: '', client_contact_person: '', client_email: '', client_phone: '', alternate_client_phone: '',
          client_address: '', project_location: '', product_type: '', work_model: 'task_based',
          workflow_template: '',
          owner: '', team_members: [], priority: createPriorityDefault, planned_start_date: '', planned_end_date: '',
          estimated_revenue: '', description: '', tags: '', status: 'active',
        });
        setIsCodeManual(false);
      }
      setErrors({});
    }
  }, [isOpen, projectId, projectData]); // eslint-disable-line react-hooks/exhaustive-deps

  // Apply async-loaded user default priority on create without overriding a manual pick
  useEffect(() => {
    if (!isOpen || projectId || priorityTouchedRef.current) return;
    setFormData((prev) => (
      prev.priority === createPriorityDefault
        ? prev
        : { ...prev, priority: createPriorityDefault }
    ));
  }, [createPriorityDefault, isOpen, projectId]);

  const handleClose = () => {
    if (!projectId) {
      priorityTouchedRef.current = false;
      setFormData({
        name: '', code: '', client_name: '', client_contact_person: '', client_email: '', client_phone: '', alternate_client_phone: '',
        client_address: '', project_location: '', product_type: '', work_model: 'task_based', workflow_template: '',
        owner: '', team_members: [], priority: createPriorityDefault, planned_start_date: '', planned_end_date: '',
        estimated_revenue: '', description: '', tags: '', status: 'active',
      });
      setIsCodeManual(false);
      setErrors({});
    }
    onClose();
  };

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    let { name, value } = e.target;
    if (name === 'priority') {
      priorityTouchedRef.current = true;
    }
    if (name === 'client_email') {
      value = normalizeEmailInput(value);
    }

    setFormData(prev => {
      const newState = { ...prev, [name]: value };
      if (name === 'name' && !isCodeManual) {
        if (value.length >= 3) {
          const prefix = value.substring(0, 3).toUpperCase();
          const autoCode = `${prefix}-${nextProjectNumber.toString().padStart(3, '0')}`;
          newState.code = autoCode;
          const isDup = allProjects.some((p: any) =>
            p.code && p.code.trim().toLowerCase() === autoCode.toLowerCase() && p.id !== projectId
          );
          if (isDup) {
            setErrors(errs => ({ ...errs, code: 'This Project Code already exists. Please enter a unique Project Code.' }));
          } else {
            setErrors(errs => ({ ...errs, code: '' }));
          }
        } else {
          newState.code = '';
        }
      }
      if (name === 'code') {
        setIsCodeManual(true);
        if (value.trim()) {
          const isDup = allProjects.some((p: any) =>
            p.code && p.code.trim().toLowerCase() === value.trim().toLowerCase() && p.id !== projectId
          );
          if (isDup) {
            setErrors(errs => ({ ...errs, code: 'This Project Code already exists. Please enter a unique Project Code.' }));
          } else {
            setErrors(errs => ({ ...errs, code: '' }));
          }
        }
      }
      return newState;
    });
    if (name !== 'code' && errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handleProductTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const ptId = e.target.value;
    pendingProductTypeApply.current = ptId || null;
    setFormData(prev => ({
      ...prev,
      product_type: ptId,
      workflow_template: '',
      ...(ptId ? {} : { work_model: 'task_based' }),
    }));
    setErrors(prev => ({ ...prev, product_type: '', workflow_template: '' }));
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Project Name is required';
    if (!formData.code.trim()) {
      newErrors.code = 'Project Code is required';
    } else {
      const isDuplicate = allProjects.some((p: any) =>
        p.code && p.code.trim().toLowerCase() === formData.code.trim().toLowerCase() && p.id !== projectId
      );
      if (isDuplicate) {
        newErrors.code = 'This Project Code already exists. Please enter a unique Project Code.';
      }
    }
    if (!formData.client_name.trim()) newErrors.client_name = 'Client Name is required';
    if (!formData.product_type) newErrors.product_type = 'Product Type is required';
    if (!formData.owner) newErrors.owner = 'Project Owner is required';
    if (!formData.planned_start_date) newErrors.planned_start_date = 'Start Date is required';
    if (!formData.planned_end_date) newErrors.planned_end_date = 'End Date is required';

    if (formData.client_email && !isValidEmail(formData.client_email)) {
      newErrors.client_email = 'Invalid email format';
    }

    const validatePhone = (phone: string) => {
      if (!isValidPhoneNumber(phone)) return 'Invalid phone number format';
      try {
        const parsed = parsePhoneNumber(phone);
        if (parsed?.country === 'IN') {
          if (!/^[6789]/.test(parsed.nationalNumber)) {
            return 'Indian phone numbers must start with 6, 7, 8, or 9';
          }
        }
      } catch (e) {
        // Ignore parse errors if isValidPhoneNumber passed
      }
      return null;
    };

    if (formData.client_phone) {
      const error = validatePhone(formData.client_phone);
      if (error) newErrors.client_phone = error;
    }

    if (formData.alternate_client_phone) {
      const error = validatePhone(formData.alternate_client_phone);
      if (error) newErrors.alternate_client_phone = error;
    }

    if (formData.planned_start_date && formData.planned_end_date) {
      if (new Date(formData.planned_end_date) < new Date(formData.planned_start_date)) {
        newErrors.planned_end_date = 'End Date cannot be before Start Date';
      }
    }

    if (formData.estimated_revenue && Number(formData.estimated_revenue) < 0) {
      newErrors.estimated_revenue = 'Estimated value cannot be negative';
    }

    if (formData.work_model === 'workflow_based' && !formData.workflow_template)
      newErrors.workflow_template = 'Workflow Template is required for Workflow-Based projects';
    if (selectedProductType?.work_model === 'workflow_based' && availableWorkflows.length === 0)
      newErrors.workflow_template = 'Selected Product Type has no Workflow assigned. Please configure it in Settings first.';

    // Workflow structural validation
    if (selectedWorkflow) {
      const stages: any[] = selectedWorkflow.stages || [];
      if (stages.length === 0) {
        newErrors.workflow_template = 'The selected workflow has no stages. Add at least one stage to this workflow in Configuration before creating a project.';
      } else if (!selectedWorkflow.allow_ad_hoc_tasks) {
        const stagesWithoutTasks = stages.filter((s: any) => !s.predefined_tasks || s.predefined_tasks.length === 0);
        if (stagesWithoutTasks.length > 0) {
          const names = stagesWithoutTasks.map((s: any) => s.name).join(', ');
          newErrors.workflow_template = `Ad Hoc is disabled: stage${stagesWithoutTasks.length > 1 ? 's' : ''} "${names}" must have at least one predefined task.`;
        }
      }
    }

    const errorKeys = Object.keys(newErrors);
    if (errorKeys.length > 0) {
      setTimeout(() => {
        const element = document.getElementById(`field-${errorKeys[0]}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    }

    setErrors(newErrors);
    return errorKeys.length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setIsSubmitting(true);
    try {
      const payload: any = { ...formData };
      if (!payload.workflow_template) delete payload.workflow_template;
      if (!payload.estimated_revenue) delete payload.estimated_revenue;

      // Process Tags (comma separated to list)
      if (payload.tags) {
        payload.tags = payload.tags.split(',').map((t: string) => t.trim()).filter((t: string) => t);
      } else {
        payload.tags = [];
      }

      let res;
      if (projectId) {
        res = await api.patch(`/projects/v1/projects-retrieve-update-destroy/${projectId}/`, payload);
        toast.success('Project updated successfully!');
      } else {
        res = await api.post('/projects/v1/projects-list/', payload);
        toast.success('Project created successfully!');
      }
      onSuccess(res.data.id);
      onClose();
    } catch (err: any) {
      const data = err?.response?.data;
      if (typeof data === 'object') {
        const fieldErrors: Record<string, string> = {};
        Object.entries(data).forEach(([k, v]) => {
          let msg = Array.isArray(v) ? v[0] as string : String(v);
          if (k === 'code' || k === 'project_code' || msg.toLowerCase().includes('code already exists') || msg.toLowerCase().includes('unique set')) {
            msg = 'This Project Code already exists. Please enter a unique Project Code.';
            fieldErrors['code'] = msg;
          } else {
            fieldErrors[k] = msg;
          }
        });
        setErrors(fieldErrors);

        if (fieldErrors.code) {
          toast.error(fieldErrors.code);
        } else if (fieldErrors.name) {
          toast.error(fieldErrors.name);
        } else if (fieldErrors.title) {
          toast.error(fieldErrors.title);
        } else if (Object.keys(fieldErrors).length > 0) {
          toast.error(Object.values(fieldErrors)[0] as string);
        } else {
          toast.error(data?.detail || data?.code?.[0] || `Failed to ${projectId ? 'update' : 'create'} project`);
        }

        setTimeout(() => {
          const errorField = document.querySelector('.border-danger');
          if (errorField) {
            errorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            (errorField as HTMLElement).focus();
          }
        }, 100);
      } else {
        toast.error(data?.detail || data?.code?.[0] || `Failed to ${projectId ? 'update' : 'create'} project`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };



  return (
    <>
      <div className="modal-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 9999 }}>
        <div style={{
          background: '#f8fafc', borderRadius: '24px', width: '100%', maxWidth: '850px',
          boxShadow: 'rgba(0, 0, 0, 0.1) 0px 20px 25px -5px, rgba(0, 0, 0, 0.04) 0px 10px 10px -5px',
          overflow: 'hidden', display: 'flex', flexDirection: 'column',
          maxHeight: '90vh', animation: 'slideUp 0.2s ease-out'
        }}>

          {/* Header */}
          <div style={{ padding: '24px 32px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <div style={{
                width: '48px', height: '48px', borderRadius: '12px',
                background: 'linear-gradient(135deg, #04A983 0%, #04634D 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(4, 169, 131, 0.3)'
              }}>
                <Building2 size={24} color="white" />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#1e293b' }}>{projectId ? (formData?.name || 'Project') : 'Create Project'}</h2>
                <p style={{ margin: '4px 0 0', fontSize: '14px', color: '#64748b' }}>{projectId ? 'Update project details and settings' : 'Configure project details and workflow settings'}</p>
              </div>
            </div>
            <button
              type="button" onClick={handleClose} disabled={isSubmitting}
              style={{ background: 'transparent', border: 'none', padding: '8px', cursor: 'pointer', color: '#94a3b8', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#94a3b8'; }}
            >
              <X size={20} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '32px' }} className="hide-scrollbar">
            {showNoProductTypeWarning && (
              <div
                role="alert"
                style={{
                  position: 'sticky', top: 0, zIndex: 5,
                  background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 12,
                  padding: '12px 16px', marginBottom: '24px', color: '#991B1B', fontSize: 14,
                  display: 'flex', alignItems: 'flex-start', gap: 8,
                  boxShadow: '0 2px 8px rgba(239,68,68,0.12)',
                }}
              >
                <AlertCircle size={18} style={{ flexShrink: 0, color: '#EF4444', marginTop: 1 }} />
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 2 }}>Product Type required</div>
                  <div style={{ fontSize: 13, lineHeight: 1.45 }}>
                    No Product Types are available for this branch. Create one under Configuration → Product Types before creating a Project.
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>

              {/* Primary Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px', background: 'var(--color-surface)', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Primary Details</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <FloatingInput name="name" label="Project Name" required maxLength={150} value={formData.name} errorMsg={errors.name} onChange={handleChange} />
                  <FloatingInput name="code" label="Project Code" required value={formData.code} errorMsg={errors.code} onChange={handleChange} />

                  <FloatingInput name="product_type" label="Product Type" isSelect required options={productTypes.map((pt: any) => ({ value: pt.id, label: pt.name }))} value={formData.product_type} errorMsg={errors.product_type} onChange={handleChange} onSpecialChange={handleProductTypeChange} disabled={!!projectId} />

                  {formData.work_model === 'workflow_based' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <FloatingInput name="workflow_template" label="Workflow Template" isSelect required options={availableWorkflows.map((wf: any) => ({ value: wf.id, label: wf.name }))} value={formData.workflow_template} errorMsg={errors.workflow_template} onChange={handleChange} />
                      {workflowValidationIssues.length > 0 && (
                        <div style={{
                          background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)',
                          borderRadius: 10, padding: '10px 14px',
                          display: 'flex', gap: 10, alignItems: 'flex-start',
                        }}>
                          <AlertCircle size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: 1 }} />
                          <div style={{ fontSize: 13, color: '#ef4444' }}>
                            {workflowValidationIssues.map((msg, i) => <div key={i}>{msg}</div>)}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '12px 16px', fontSize: '13px', color: '#64748b', display: 'flex', alignItems: 'center', border: '1px dashed #cbd5e1' }}>
                      Task-Based Project (Free-form tasks)
                    </div>
                  )}

                  <FloatingInput name="owner" label="Project Owner" isSelect required options={users.filter((u: any) => u.is_active !== false).map((u: any) => ({ value: u.id, label: u.full_name || u.email }))} value={formData.owner} errorMsg={errors.owner} onChange={handleChange} />
                  {projectId && (
                    <FloatingInput
                      name="status"
                      label="Status"
                      isSelect
                      options={[
                        { value: 'draft', label: 'Draft' },
                        { value: 'active', label: 'Active' },
                        { value: 'in_progress', label: 'In Progress' },
                        { value: 'on_hold', label: 'On Hold' },
                        { value: 'completed', label: 'Completed' },
                        { value: 'archived', label: 'Archived' },
                        { value: 'cancelled', label: 'Cancelled' },
                      ]}
                      value={formData.status}
                      onChange={handleChange}
                    />
                  )}
                  <FloatingInput name="priority" label="Priority" isSelect required options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'critical', label: 'Critical' }]} value={formData.priority} errorMsg={errors.priority} onChange={handleChange} />
                </div>
              </div>

              {/* Client Information */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px', background: 'var(--color-surface)', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Client Information</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <FloatingInput name="client_name" label="Client Name" required maxLength={100} value={formData.client_name} errorMsg={errors.client_name} onChange={handleChange} />
                  <FloatingInput name="client_contact_person" label="Contact Person" maxLength={100} value={formData.client_contact_person} errorMsg={errors.client_contact_person} onChange={handleChange} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', marginTop: '20px' }}>
                  <FloatingInput name="client_email" label="Client Email" type="email" maxLength={60} value={formData.client_email} errorMsg={errors.client_email} onChange={handleChange} />
                  <FloatingPhoneInput name="client_phone" label="Contact Number" value={formData.client_phone} errorMsg={errors.client_phone} onChange={handleChange} />
                  <FloatingPhoneInput name="alternate_client_phone" label="Alternate Contact No." value={formData.alternate_client_phone} errorMsg={errors.alternate_client_phone} onChange={handleChange} />
                </div>
                <div style={{ marginTop: '20px' }}>
                  <FloatingInput name="client_address" label="Client Address" asTextarea maxLength={200} value={formData.client_address} errorMsg={errors.client_address} onChange={handleChange} />
                </div>
              </div>

              {/* Scheduling & Additional Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px', background: 'var(--color-surface)', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Scheduling & Team</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <FloatingInput name="planned_start_date" label="Planned Start Date" type="date" required value={formData.planned_start_date} errorMsg={errors.planned_start_date} onChange={handleChange} />
                  <FloatingInput name="planned_end_date" label="Planned End Date" type="date" required value={formData.planned_end_date} errorMsg={errors.planned_end_date} onChange={handleChange} />

                  <MultiSelectDropdown
                    label="Team Members (Optional)"
                    options={users.filter((u: any) => u.is_active !== false && u.id !== formData.owner).map((u: any) => ({ value: u.id, label: u.full_name || u.email }))}
                    selectedValues={formData.team_members}
                    onChange={(vals: any) => setFormData(prev => ({ ...prev, team_members: vals }))}
                    placeholder="Search"
                  />

                  <FloatingInput name="project_location" label="Project Location" maxLength={150} value={formData.project_location} errorMsg={errors.project_location} onChange={handleChange} />
                  <div>
                    <FloatingInput
                      name="estimated_revenue"
                      label={`Estimated Revenue / Project Value (${settings.currency || 'USD'})`}
                      type="number"
                      min="0"
                      value={formData.estimated_revenue}
                      errorMsg={errors.estimated_revenue}
                      onChange={handleChange}
                    />
                    {formData.estimated_revenue !== '' && Number.isFinite(Number(formData.estimated_revenue)) && (
                      <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                        Preview: {formatCurrency(formData.estimated_revenue)}
                      </div>
                    )}
                  </div>
                  <FloatingInput name="tags" label="Tags (comma separated)" maxLength={100} value={formData.tags} errorMsg={errors.tags} onChange={handleChange} />
                </div>
              </div>

              {/* Description */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px', background: 'var(--color-surface)', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Scope & Requirements</h3>
                <FloatingInput name="description" label="Description / Scope" asTextarea maxLength={500} value={formData.description} errorMsg={errors.description} onChange={handleChange} />
              </div>

            </form>
          </div>

          {/* Footer */}
          <div style={{ padding: '20px 32px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button
              type="button" onClick={handleClose} disabled={isSubmitting}
              style={{ padding: '10px 20px', borderRadius: '10px', fontSize: '14px', fontWeight: 500, color: '#475569', background: 'var(--color-surface)', border: '1px solid #cbd5e1', cursor: 'pointer', transition: 'all 0.2s' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              onClick={handleSubmit}
              disabled={isSubmitting || (!projectId && (productTypesLoading || !productTypesFetched || showNoProductTypeWarning)) || workflowValidationIssues.length > 0}
              style={{
                padding: '10px 24px', borderRadius: '10px', fontSize: '14px', fontWeight: 600, color: '#fff',
                background: isSubmitting || (!projectId && (productTypesLoading || !productTypesFetched || showNoProductTypeWarning)) || workflowValidationIssues.length > 0 ? '#94a3b8' : '#04A983',
                border: 'none',
                cursor: isSubmitting || (!projectId && (productTypesLoading || !productTypesFetched || showNoProductTypeWarning)) || workflowValidationIssues.length > 0 ? 'not-allowed' : 'pointer',
                boxShadow: isSubmitting || (!projectId && (productTypesLoading || !productTypesFetched || showNoProductTypeWarning)) || workflowValidationIssues.length > 0 ? 'none' : '0 4px 12px rgba(4, 169, 131, 0.2)', transition: 'all 0.2s'
              }}
            >
              {isSubmitting ? (projectId ? 'Updating...' : 'Creating...') : (projectId ? 'Update Project' : 'Create Project')}
            </button>
          </div>

        </div>
      </div>

      {/* Required CSS for modal and scrollbar */}
      <style dangerouslySetInnerHTML={{
        __html: `
        .hide-scrollbar::-webkit-scrollbar { width: 6px; }
        .hide-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .hide-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
      `}} />
    </>
  );
};
