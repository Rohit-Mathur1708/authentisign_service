import { Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { ToastProvider } from "@/components/ui/Toast";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useAuth } from "@/hooks/useAuth";

import LoginPage from "@/pages/auth/LoginPage";
import RegisterPage from "@/pages/auth/RegisterPage";
import AcceptInvitePage from "@/pages/auth/AcceptInvitePage";
import ForgotPasswordPage from "@/pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/auth/ResetPasswordPage";
import SignerPage from "@/pages/signing/SignerPage";
import EmbedSignerPage from "@/pages/embed/EmbedSignerPage";
import SignUpPage from "@/pages/auth/SignUpPage";
import DemoLandingPage from "@/pages/demo/DemoLandingPage";
import DemoEmbedPage from "@/pages/demo/DemoEmbedPage";
import DemoCompletedPage from "@/pages/demo/DemoCompletedPage";
import DashboardHome from "@/pages/dashboard/DashboardHome";
import TemplateListPage from "@/pages/templates/TemplateListPage";
import TemplateCreatePage from "@/pages/templates/TemplateCreatePage";
import TemplateEditPage from "@/pages/templates/TemplateEditPage";
import TemplateDetailPage from "@/pages/templates/TemplateDetailPage";
import EnvelopeListPage from "@/pages/envelopes/EnvelopeListPage";
import EnvelopeCreatePage from "@/pages/envelopes/EnvelopeCreatePage";
import EnvelopeDetailPage from "@/pages/envelopes/EnvelopeDetailPage";
import UserListPage from "@/pages/users/UserListPage";
import RoleListPage from "@/pages/roles/RoleListPage";
import AuditPage from "@/pages/audit/AuditPage";
import NotificationLogsPage from "@/pages/notifications/NotificationLogsPage";
import ReportsPage from "@/pages/reports/ReportsPage";
import SettingsPage from "@/pages/settings/SettingsPage";
import BrandingPage from "@/pages/settings/BrandingPage";
import MfaSettingsPage from "@/pages/settings/MfaSettingsPage";
import SecurityPolicyPage from "@/pages/settings/SecurityPolicyPage";
import WebhookListPage from "@/pages/webhooks/WebhookListPage";
import ApiKeyListPage from "@/pages/api-keys/ApiKeyListPage";
import BillingPage from "@/pages/billing/BillingPage";
import SandboxPage from "@/pages/sandbox/SandboxPage";
import { SuperAdminLayout } from "@/layouts/SuperAdminLayout";
import AdminOverviewPage from "@/pages/admin/AdminOverviewPage";
import AdminTenantsPage from "@/pages/admin/AdminTenantsPage";
import AdminUsersPage from "@/pages/admin/AdminUsersPage";
import AdminApiKeysPage from "@/pages/admin/AdminApiKeysPage";
import AdminBillingPage from "@/pages/admin/AdminBillingPage";
import AdminAuditPage from "@/pages/admin/AdminAuditPage";
import AdminTenantDetailPage from "@/pages/admin/AdminTenantDetailPage";
import WebhookDocsPage from "@/pages/developer/WebhookDocsPage";
import ApiDocsPage from "@/pages/developer/ApiDocsPage";
import EmbedSdkDocsPage from "@/pages/developer/EmbedSdkDocsPage";

function SuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user?.isSuperAdmin) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/accept-invite" element={<AcceptInvitePage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/sign/:token" element={<SignerPage />} />
          <Route path="/sign/session/:token" element={<SignerPage />} />
          <Route path="/embed/sign/:token" element={<EmbedSignerPage />} />

          {/* Demo tenant app (public) */}
          <Route path="/demo" element={<DemoLandingPage />} />
          <Route path="/demo/sign/:sessionId" element={<DemoEmbedPage />} />
          <Route path="/demo/embed-example" element={<DemoEmbedPage />} />
          <Route path="/demo/completed" element={<DemoCompletedPage />} />

          {/* Protected dashboard (regular admins) */}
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
            <Route path="notifications" element={<NotificationLogsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="settings/branding" element={<BrandingPage />} />
            <Route path="settings/mfa" element={<MfaSettingsPage />} />
            <Route path="settings/security" element={<SecurityPolicyPage />} />
            <Route path="webhooks" element={<WebhookListPage />} />
            <Route path="api-keys" element={<ApiKeyListPage />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="sandbox" element={<SandboxPage />} />
            <Route path="developer/webhooks" element={<WebhookDocsPage />} />
            <Route path="developer/api" element={<ApiDocsPage />} />
            <Route path="developer/embed-sdk" element={<EmbedSdkDocsPage />} />
          </Route>

          {/* Super-admin section — dedicated layout with ALL features */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <SuperAdminRoute>
                  <SuperAdminLayout />
                </SuperAdminRoute>
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="tenants" element={<AdminTenantsPage />} />
            <Route path="tenants/:id" element={<AdminTenantDetailPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="api-keys" element={<AdminApiKeysPage />} />
            <Route path="billing" element={<AdminBillingPage />} />
            <Route path="audit" element={<AdminAuditPage />} />

            {/* Tenant-scoped pages reused inside admin layout */}
            <Route path="templates" element={<TemplateListPage />} />
            <Route path="templates/new" element={<TemplateCreatePage />} />
            <Route path="templates/:id/edit" element={<TemplateEditPage />} />
            <Route path="templates/:id" element={<TemplateDetailPage />} />
            <Route path="envelopes" element={<EnvelopeListPage />} />
            <Route path="envelopes/new" element={<EnvelopeCreatePage />} />
            <Route path="envelopes/:id" element={<EnvelopeDetailPage />} />
            <Route path="roles" element={<RoleListPage />} />
            <Route path="notifications" element={<NotificationLogsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="webhooks" element={<WebhookListPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="settings/branding" element={<BrandingPage />} />
            <Route path="settings/mfa" element={<MfaSettingsPage />} />
            <Route path="settings/security" element={<SecurityPolicyPage />} />
            <Route path="sandbox" element={<SandboxPage />} />
            <Route path="developer/webhooks" element={<WebhookDocsPage />} />
            <Route path="developer/api" element={<ApiDocsPage />} />
            <Route path="developer/embed-sdk" element={<EmbedSdkDocsPage />} />
          </Route>
        </Routes>
      </ToastProvider>
    </ThemeProvider>
  );
}
