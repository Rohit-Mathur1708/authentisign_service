import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ToastProvider } from '@/components/ui/Toast';

import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import SignerPage from '@/pages/signing/SignerPage';
import DashboardHome from '@/pages/dashboard/DashboardHome';
import TemplateListPage from '@/pages/templates/TemplateListPage';
import TemplateCreatePage from '@/pages/templates/TemplateCreatePage';
import TemplateEditPage from '@/pages/templates/TemplateEditPage';
import TemplateDetailPage from '@/pages/templates/TemplateDetailPage';
import EnvelopeListPage from '@/pages/envelopes/EnvelopeListPage';
import EnvelopeCreatePage from '@/pages/envelopes/EnvelopeCreatePage';
import EnvelopeDetailPage from '@/pages/envelopes/EnvelopeDetailPage';
import UserListPage from '@/pages/users/UserListPage';
import RoleListPage from '@/pages/roles/RoleListPage';
import AuditPage from '@/pages/audit/AuditPage';
import ReportsPage from '@/pages/reports/ReportsPage';
import SettingsPage from '@/pages/settings/SettingsPage';
import BrandingPage from '@/pages/settings/BrandingPage';
import WebhookListPage from '@/pages/webhooks/WebhookListPage';
import ApiKeyListPage from '@/pages/api-keys/ApiKeyListPage';

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/sign/:token" element={<SignerPage />} />

        {/* Protected dashboard */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardHome />} />
          <Route path="templates" element={<TemplateListPage />} />
          <Route path="templates/new" element={<TemplateCreatePage />} />
          <Route path="templates/:id/edit" element={<TemplateEditPage />} />
          <Route path="templates/:id" element={<TemplateDetailPage />} />
          <Route path="envelopes" element={<EnvelopeListPage />} />
          <Route path="envelopes/new" element={<EnvelopeCreatePage />} />
          <Route path="envelopes/:id" element={<EnvelopeDetailPage />} />
          <Route path="users" element={<UserListPage />} />
          <Route path="roles" element={<RoleListPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/branding" element={<BrandingPage />} />
          <Route path="webhooks" element={<WebhookListPage />} />
          <Route path="api-keys" element={<ApiKeyListPage />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
