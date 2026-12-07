import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster, ToastBar, resolveValue } from 'react-hot-toast';
import { capitalizeMessage } from './lib/toast';
import { AuthProvider } from './contexts/AuthContext';
import { TenantProvider } from './contexts/TenantContext';
import { OrganizationSettingsProvider } from './contexts/OrganizationSettingsContext';
import AppLayout from './components/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import RootEntry from './platform/RootEntry';
import PlatformLoginPage from './platform/PlatformLoginPage';
import PlatformShell from './platform/PlatformShell';
import PlatformDashboardPage from './platform/PlatformDashboardPage';
import PlatformTenantsPage from './platform/PlatformTenantsPage';
import CreateTenantPage from './platform/CreateTenantPage';
import TenantDetailPage from './platform/TenantDetailPage';
import { PlatformAuditPage, PlatformProfilePage } from './platform/PlatformSimplePages';
import OnboardPage from './platform/OnboardPage';

// Helper to auto-reload when a Vite dynamic import chunk fails (e.g. after a deploy)
const lazyWithRetry = (componentImport: () => Promise<any>) =>
  React.lazy(async () => {
    try {
      return await componentImport();
    } catch (error: any) {
      if (error?.name === 'TypeError' || error?.message?.includes('Failed to fetch dynamically imported module')) {
        window.location.reload();
        return new Promise(() => {});
      }
      throw error;
    }
  });

// Lazy-loaded pages (Phase 2–4 modules)
const ProjectsPage = lazyWithRetry(() => import('./pages/ProjectsPage'));
const ProjectDetailsPage = lazyWithRetry(() => import('./pages/projects/ProjectDetailsPage'));
const TasksPage = lazyWithRetry(() => import('./pages/TasksPage'));
const OrganizationPage = lazyWithRetry(() => import('./pages/OrganizationPage'));
const SettingsPage = lazyWithRetry(() => import('./pages/SettingsPage'));
const ReportsPage = lazyWithRetry(() => import('./pages/ReportsPage'));
const TeamWorkloadPage = lazyWithRetry(() => import('./pages/TeamWorkloadPage'));
const ProfilePage = lazyWithRetry(() => import('./pages/ProfilePage'));
const PersonalTasksPage = lazyWithRetry(() => import('./pages/PersonalTasksPage'));
const TempUsersPage = lazyWithRetry(() => import('./pages/TempUsersPage'));

const UserPermissionsPage = lazyWithRetry(() => import('./pages/UserPermissionsPage'));
const SubtasksPage = lazyWithRetry(() => import('./pages/SubtasksPage'));
const DocumentsPage = lazyWithRetry(() => import('./pages/DocumentsPage'));
const TaskViewPage = lazyWithRetry(() => import('./pages/TaskViewPage'));
const CreateTaskPage = lazyWithRetry(() => import('./pages/CreateTaskPage'));
const SubtaskViewPage = lazyWithRetry(() => import('./pages/SubtaskViewPage'));
const AttachmentsPage = lazyWithRetry(() => import('./pages/AttachmentsPage'));
const FollowUpsPage = lazyWithRetry(() => import('./pages/FollowUpsPage'));
const ReviewsPage = lazyWithRetry(() => import('./pages/ReviewsPage'));
const CommentsPage = lazyWithRetry(() => import('./pages/CommentsPage'));
const TimeLogsPage = lazyWithRetry(() => import('./pages/TimeLogsPage'));
const ActivityLogPage = lazyWithRetry(() => import('./pages/ActivityLogPage'));
const ProductTypesPage = lazyWithRetry(() => import('./pages/configuration/ProductTypesPage'));
const WorkflowsPage = lazyWithRetry(() => import('./pages/configuration/WorkflowsPage'));
const WorkflowDetailsPage = lazyWithRetry(() => import('./pages/configuration/WorkflowDetailsPage'));
const StagesPage = lazyWithRetry(() => import('./pages/configuration/StagesPage'));
const StageDetailsPage = lazyWithRetry(() => import('./pages/configuration/StageDetailsPage'));
const ChecklistsPage = lazyWithRetry(() => import('./pages/configuration/ChecklistsPage'));
const ChecklistDetailsPage = lazyWithRetry(() => import('./pages/configuration/ChecklistDetailsPage'));
const StatusReasonsPage = lazyWithRetry(() => import('./pages/configuration/StatusReasonsPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      // Avoid a burst of refetches every time the user alt-tabs back to the app.
      refetchOnWindowFocus: false,
    },
  },
});

const PageLoader = () => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    height: '50vh', color: 'var(--color-text-tertiary)', fontSize: 14
  }}>
    Loading...
  </div>
);

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <TenantProvider>
          <OrganizationSettingsProvider>
            <Toaster
              position="top-center"
              containerStyle={{
                top: 80,
                zIndex: 99999,
              }}
              toastOptions={{
                style: {
                  borderRadius: 12,
                  fontFamily: 'Inter, sans-serif',
                  fontSize: 13,
                },
                success: { style: { background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0' } },
                error: { style: { background: '#FEF2F2', color: '#991B1B', border: '1px solid #FCA5A5' } },
              }}
            >
              {(t) => (
                <ToastBar toast={t}>
                  {({ icon, message }) => {
                    const resolved = resolveValue(t.message, t);
                    return (
                      <>
                        {icon}
                        {typeof resolved === 'string' ? capitalizeMessage(resolved) : message}
                      </>
                    );
                  }}
                </ToastBar>
              )}
            </Toaster>
            <React.Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Initial entry → Platform Admin */}
                <Route index element={<RootEntry />} />
                <Route path="/platform/login" element={<PlatformLoginPage />} />
                <Route path="/platform" element={<PlatformShell />}>
                  <Route index element={<Navigate to="/platform/dashboard" replace />} />
                  <Route path="dashboard" element={<PlatformDashboardPage />} />
                  <Route path="tenants" element={<PlatformTenantsPage />} />
                  <Route path="tenants/create" element={<CreateTenantPage />} />
                  <Route path="tenants/:schemaName" element={<TenantDetailPage />} />
                  <Route path="audit" element={<PlatformAuditPage />} />
                  <Route path="profile" element={<PlatformProfilePage />} />
                </Route>
                <Route path="/onboard" element={<OnboardPage />} />

                {/* Company (Zitr Task) login — after organization exists */}
                <Route path="/login" element={<LoginPage />} />

                {/* Protected — Zitr Task App Shell */}
                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/projects/:id" element={<ProjectDetailsPage />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route path="/tasks/new" element={<CreateTaskPage />} />
                  <Route path="/tasks/view/:id" element={<TaskViewPage />} />
                  <Route path="/subtasks" element={<SubtasksPage />} />
                  <Route path="/subtasks/view/:id" element={<SubtaskViewPage />} />
                  <Route path="/documents" element={<DocumentsPage />} />
                  <Route path="/attachments" element={<AttachmentsPage />} />
                  <Route path="/my-tasks" element={<PersonalTasksPage />} />
                  <Route path="/team-workload" element={<TeamWorkloadPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/users" element={<TempUsersPage />} />
                  <Route path="/users/:userId/permissions" element={<UserPermissionsPage />} />

                  <Route path="/temp-users" element={<Navigate to="/users" replace />} />
                  <Route path="/follow-ups" element={<FollowUpsPage />} />
                  <Route path="/reviews" element={<ReviewsPage />} />
                  <Route path="/comments" element={<CommentsPage />} />
                  <Route path="/time-logs" element={<TimeLogsPage />} />
                  <Route path="/activity-log" element={<ActivityLogPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings/*" element={<SettingsPage />} />
                  <Route path="/organization" element={<OrganizationPage />} />
                  <Route path="/configuration/product-types" element={<ProductTypesPage />} />
                  <Route path="/configuration/workflows" element={<WorkflowsPage />} />
                  <Route path="/configuration/workflows/:id" element={<WorkflowDetailsPage />} />
                  <Route path="/configuration/stages" element={<StagesPage />} />
                  <Route path="/configuration/stages/:id" element={<StageDetailsPage />} />
                  <Route path="/configuration/checklists" element={<ChecklistsPage />} />
                  <Route path="/configuration/checklists/:id" element={<ChecklistDetailsPage />} />
                  <Route path="/configuration/status-reasons" element={<StatusReasonsPage />} />
                  {/* Catch-all */}
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Route>
              </Routes>
            </React.Suspense>
          </OrganizationSettingsProvider>
          </TenantProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
