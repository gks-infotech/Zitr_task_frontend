import React from 'react';
import { DocumentList } from '../components/documents/DocumentList';
import { useAuth } from '../contexts/AuthContext';

export const AttachmentsPage: React.FC = () => {
  const { activeBranchId } = useAuth();
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="page-header" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title">Attachments</h1>
          <p className="page-subtitle">Centralized repository for all attachments across tasks, stages, and reviews.</p>
        </div>
      </div>
      
      <div className="card" style={{ padding: 24, flex: 1 }}>
        <DocumentList projectId="" />
      </div>
    </div>
  );
};

export default AttachmentsPage;
