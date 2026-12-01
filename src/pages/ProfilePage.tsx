import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { User, Mail, Shield } from 'lucide-react';
import { SidebarColorSettings } from '../components/SidebarColorSettings';

const ProfilePage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: 24 }}>
        <h1 className="page-title">My Profile</h1>
        <p className="page-subtitle">View your personal information and account details.</p>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Personal Information</h3>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 32 }}>
            <div style={{ 
              width: 80, height: 80, borderRadius: '50%', 
              background: 'linear-gradient(135deg, var(--color-primary), var(--color-accent))',
              color: 'white', fontSize: 32, fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              overflow: 'hidden',
            }}>
              {user?.avatar_url ? (
                <img src={user.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                user?.initials || 'U'
              )}
            </div>
            <div>
              <h2 style={{ margin: '0 0 8px 0', fontSize: 24 }}>{user?.full_name}</h2>
              <div style={{ 
                display: 'inline-block',
                background: 'var(--color-primary-100)',
                color: 'var(--color-primary)',
                fontSize: 12,
                fontWeight: 600,
                padding: '4px 12px',
                borderRadius: 'var(--radius-full)',
                textTransform: 'capitalize',
              }}>
                {user?.role_name || user?.role_slug || user?.role}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                <User size={14} /> Full Name
              </label>
              <div style={{ fontSize: 15, fontWeight: 500 }}>{user?.full_name}</div>
            </div>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                <Mail size={14} /> Email Address
              </label>
              <div style={{ fontSize: 15, fontWeight: 500 }}>{user?.email}</div>
            </div>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                <Shield size={14} /> Role
              </label>
              <div style={{ fontSize: 15, fontWeight: 500, textTransform: 'capitalize' }}>{user?.role_name || user?.role_slug || user?.role}</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <SidebarColorSettings />
      </div>
    </div>
  );
};

export default ProfilePage;
