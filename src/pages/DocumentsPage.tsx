import React from 'react';
import { DocumentList } from '../components/documents/DocumentList';
import { useAuth } from '../contexts/AuthContext';

export const DocumentsPage: React.FC = () => {
  const { activeBranchId } = useAuth();
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="page-header" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title" style={{ color: '#04A983' }}>All Documents</h1>
          <p className="page-subtitle">Centralized repository for all documentation across your projects.</p>
        </div>
      </div>
      
      <div className="card" style={{ padding: 24, flex: 1 }}>
        <DocumentList projectId="" />
      </div>
    </div>
  );
};

export default DocumentsPage;
