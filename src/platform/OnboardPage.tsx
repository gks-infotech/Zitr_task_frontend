import React from 'react';
import { Link } from 'react-router-dom';
import CreateTenantPage from './CreateTenantPage';
import './platform.css';

/**
 * Common public company self-registration — no invite token required.
 * Share http://{host}/onboard from the Platform Admin dashboard.
 */
const OnboardPage: React.FC = () => (
  <div className="pa-onboard-shell">
    <div className="pa-onboard-inner">
      <div style={{ marginBottom: 12, fontSize: 13, color: '#6b7280' }}>
        Already have an account?{' '}
        <Link to="/login" className="pa-inline-link">Company login</Link>
        {' · '}
        <Link to="/platform/login" className="pa-inline-link">Platform Admin</Link>
      </div>
      <CreateTenantPage publicRegister />
    </div>
  </div>
);

export default OnboardPage;
