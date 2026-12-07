import React from 'react';
import { Navigate } from 'react-router-dom';
import { hasPlatformSession } from './platformApi';

/**
 * Initial app entry: Platform Admin first.
 * Company users with an existing session go to the Zitr Task shell.
 */
const RootEntry: React.FC = () => {
  const companyToken = typeof localStorage !== 'undefined' && localStorage.getItem('access_token');
  if (companyToken) {
    return <Navigate to="/dashboard" replace />;
  }
  if (hasPlatformSession()) {
    return <Navigate to="/platform/dashboard" replace />;
  }
  return <Navigate to="/platform/login" replace />;
};

export default RootEntry;
