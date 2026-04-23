import axios from "axios";

const api = axios.create({
  baseURL: "/api/v1",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const tenantId = localStorage.getItem("tenantId");
  if (tenantId) {
    config.headers["x-tenant-id"] = tenantId;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

// ===== Auth =====
export const authApi = {
  login: (data: { email: string; password: string }) =>
    api.post("/auth/login", data).then((r) => r.data),
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => api.post("/auth/register", data).then((r) => r.data),
  acceptInvite: (data: {
    email: string;
    tenantId: string;
    token: string;
    password: string;
  }) => api.post("/auth/accept-invite", data).then((r) => r.data),
  sendCode: (email: string) =>
    api.post("/auth/send-code", { email }).then((r) => r.data),
  verifyCode: (email: string, code: string) =>
    api.post("/auth/verify-code", { email, code }).then((r) => r.data),
  refresh: (refreshToken: string) =>
    api.post("/auth/refresh", { refreshToken }).then((r) => r.data),
  forgotPassword: (email: string) =>
    api.post("/auth/forgot-password", { email }).then((r) => r.data),
  resetPassword: (token: string, newPassword: string) =>
    api
      .post("/auth/reset-password", { token, newPassword })
      .then((r) => r.data),
  verifyMfa: (mfaChallengeToken: string, code: string) =>
    api
      .post("/auth/verify-mfa", { mfaChallengeToken, code })
      .then((r) => r.data),
};

// ===== Tenants =====
export const tenantsApi = {
  getCurrent: () => api.get("/tenants/current").then((r) => r.data),
  update: (data: Record<string, unknown>) =>
    api.patch("/tenants/current", data).then((r) => r.data),
  updateBranding: (data: Record<string, unknown>) =>
    api.patch("/tenants/current/branding", data).then((r) => r.data),
  getSecurityPolicy: () =>
    api.get("/tenants/current/security-policy").then((r) => r.data),
  updateSecurityPolicy: (data: Record<string, unknown>) =>
    api.patch("/tenants/current/security-policy", data).then((r) => r.data),
};

// ===== MFA =====
export const mfaApi = {
  getStatus: () => api.get("/mfa/status").then((r) => r.data),
  enroll: (method: string) =>
    api.post("/mfa/enroll", { method }).then((r) => r.data),
  verify: (enrollmentId: string, code: string) =>
    api.post("/mfa/verify", { enrollmentId, code }).then((r) => r.data),
  disable: () => api.delete("/mfa").then((r) => r.data),
};

// ===== Super Admin =====
export const superAdminApi = {
  // Stats
  getSystemStats: () => api.get("/super-admin/stats").then((r) => r.data),

  // Tenants
  listTenants: (params?: Record<string, unknown>) =>
    api.get("/super-admin/tenants", { params }).then((r) => r.data),
  getTenantDetail: (id: string) =>
    api.get(`/super-admin/tenants/${id}`).then((r) => r.data),
  updateTenant: (id: string, data: Record<string, unknown>) =>
    api.patch(`/super-admin/tenants/${id}`, data).then((r) => r.data),
  suspendTenant: (id: string, reason?: string) =>
    api
      .post(`/super-admin/tenants/${id}/suspend`, { reason })
      .then((r) => r.data),
  activateTenant: (id: string) =>
    api.post(`/super-admin/tenants/${id}/activate`).then((r) => r.data),
  deleteTenant: (id: string) =>
    api.delete(`/super-admin/tenants/${id}`).then((r) => r.data),

  // Cross-tenant webhooks
  listTenantWebhooks: (tenantId: string) =>
    api.get(`/super-admin/tenants/${tenantId}/webhooks`).then((r) => r.data),

  // Cross-tenant API keys
  listTenantApiKeys: (tenantId: string) =>
    api.get(`/super-admin/tenants/${tenantId}/api-keys`).then((r) => r.data),
  createTenantApiKey: (
    tenantId: string,
    data: { name: string; expiresAt?: string },
  ) =>
    api
      .post(`/super-admin/tenants/${tenantId}/api-keys`, data)
      .then((r) => r.data),
  revokeTenantApiKey: (tenantId: string, keyId: string) =>
    api
      .delete(`/super-admin/tenants/${tenantId}/api-keys/${keyId}`)
      .then((r) => r.data),
  rotateTenantApiKey: (tenantId: string, keyId: string) =>
    api
      .post(`/super-admin/tenants/${tenantId}/api-keys/${keyId}/rotate`)
      .then((r) => r.data),
  regenerateTenantApiKey: (tenantId: string, keyId: string) =>
    api
      .post(`/super-admin/tenants/${tenantId}/api-keys/${keyId}/regenerate`)
      .then((r) => r.data),

  // All API keys (cross-tenant)
  listAllApiKeys: (params?: Record<string, unknown>) =>
    api.get("/super-admin/api-keys", { params }).then((r) => r.data),

  // Users
  listUsers: (params?: Record<string, unknown>) =>
    api.get("/super-admin/users", { params }).then((r) => r.data),
  getUserDetail: (id: string) =>
    api.get(`/super-admin/users/${id}`).then((r) => r.data),
  promoteUser: (id: string) =>
    api.post(`/super-admin/users/${id}/promote`).then((r) => r.data),
  demoteUser: (id: string) =>
    api.post(`/super-admin/users/${id}/demote`).then((r) => r.data),
  deactivateUser: (id: string) =>
    api.post(`/super-admin/users/${id}/deactivate`).then((r) => r.data),
  activateUser: (id: string) =>
    api.post(`/super-admin/users/${id}/activate`).then((r) => r.data),

  // Platform audit
  getAuditLogs: (params?: Record<string, unknown>) =>
    api.get("/super-admin/audit", { params }).then((r) => r.data),

  // Billing (platform-wide)
  getBillingOverview: () =>
    api.get("/super-admin/billing/overview").then((r) => r.data),
  getTenantBilling: (tenantId: string) =>
    api.get(`/super-admin/tenants/${tenantId}/billing`).then((r) => r.data),
  updateTenantBilling: (
    tenantId: string,
    data: {
      plan: string;
      envelopeQuota?: number;
      apiKeyQuota?: number;
      userQuota?: number;
    },
  ) =>
    api
      .patch(`/super-admin/tenants/${tenantId}/billing`, data)
      .then((r) => r.data),
};

// ===== Users =====
export interface UserListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}
export const usersApi = {
  list: (params?: UserListParams) =>
    api.get("/users", { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) =>
    api.post("/users", data).then((r) => r.data),
  invite: (data: Record<string, unknown>) =>
    api.post("/users/invite", data).then((r) => r.data),
  remove: (id: string) => api.delete(`/users/${id}`).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/users/${id}`, data).then((r) => r.data),
  changeRole: (id: string, roleId: string) =>
    api.patch(`/users/${id}/role`, { roleId }).then((r) => r.data),
  getAllowedDomains: () =>
    api.get("/users/domain-restrictions").then((r) => r.data),
  setAllowedDomains: (domains: string[]) =>
    api.patch("/users/domain-restrictions", { domains }).then((r) => r.data),
};

// ===== Roles =====
export const rolesApi = {
  list: (params?: Record<string, unknown>) =>
    api.get("/roles", { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) =>
    api.post("/roles", data).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/roles/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/roles/${id}`).then((r) => r.data),
  assignPermissions: (id: string, permissionIds: string[]) =>
    api.post(`/roles/${id}/permissions`, { permissionIds }).then((r) => r.data),
};

// ===== Templates =====
export interface TemplateListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}
export const templatesApi = {
  list: (params?: TemplateListParams) =>
    api.get("/templates", { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) =>
    api.post("/templates", data).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/templates/${id}`, data).then((r) => r.data),
  getById: (id: string) => api.get(`/templates/${id}`).then((r) => r.data),
  publish: (id: string, data?: Record<string, unknown>) =>
    api.post(`/templates/${id}/publish`, data ?? {}).then((r) => r.data),
  archive: (id: string) =>
    api.post(`/templates/${id}/archive`).then((r) => r.data),
  clone: (id: string) => api.post(`/templates/${id}/clone`).then((r) => r.data),
  getVersions: (id: string) =>
    api.get(`/templates/${id}/versions`).then((r) => r.data),
  getVersion: (id: string, versionId: string) =>
    api.get(`/templates/${id}/versions/${versionId}`).then((r) => r.data),
  getFields: (id: string, versionId: string) =>
    api
      .get(`/templates/${id}/versions/${versionId}/fields`)
      .then((r) => r.data),
  updateFields: (
    id: string,
    versionId: string,
    fields: Record<string, unknown>[],
  ) =>
    api
      .post(`/templates/${id}/versions/${versionId}/fields`, fields)
      .then((r) => r.data),
  updateVersionConfig: (
    id: string,
    versionId: string,
    data: Record<string, unknown>,
  ) =>
    api
      .patch(`/templates/${id}/versions/${versionId}/config`, data)
      .then((r) => r.data),
};

// ===== Document Assets =====
export const documentAssetsApi = {
  upload: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api
      .post("/document-assets/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  importDocument: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api
      .post("/document-assets/import", form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then(
        (r) =>
          r.data as {
            asset: { id: string; mimeType: string; originalFileName: string };
            detectedMode: "PDF_OVERLAY" | "BUILDER";
            builderHtml: string | null;
            sourceFormat: string;
          },
      );
  },
  list: (params?: Record<string, unknown>) =>
    api.get("/document-assets", { params }).then((r) => r.data),
  getById: (id: string) =>
    api.get(`/document-assets/${id}`).then((r) => r.data),
};

// ===== Envelopes =====
export interface EnvelopeListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}
export const envelopesApi = {
  list: (params?: EnvelopeListParams) =>
    api.get("/envelopes", { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) =>
    api.post("/envelopes", data).then((r) => r.data),
  getById: (id: string) => api.get(`/envelopes/${id}`).then((r) => r.data),
  send: (id: string) => api.post(`/envelopes/${id}/send`).then((r) => r.data),
  void: (id: string, data: { reason: string }) =>
    api.post(`/envelopes/${id}/void`, data).then((r) => r.data),
  remind: (id: string) =>
    api.post(`/envelopes/${id}/remind`).then((r) => r.data),
  getTimeline: (id: string) =>
    api.get(`/envelopes/${id}/timeline`).then((r) => r.data),
  downloadFinal: (id: string) =>
    api
      .get(`/envelopes/${id}/download`, { responseType: "blob" })
      .then((r) => ({
        blob: r.data as Blob,
        contentType: r.headers["content-type"] || "",
        isBuilderHtml:
          (r.headers["x-document-type"] || "").includes("builder-html") ||
          (r.headers["content-type"] || "").includes("text/html"),
      })),
  downloadForRecipient: (id: string, recipientId: string) =>
    api
      .get(`/envelopes/${id}/download/${recipientId}`, {
        responseType: "blob",
      })
      .then((r) => ({
        blob: r.data as Blob,
        contentType: r.headers["content-type"] || "",
        isBuilderHtml:
          (r.headers["x-document-type"] || "").includes("builder-html") ||
          (r.headers["content-type"] || "").includes("text/html"),
      })),
};

// ===== Signing (public) =====
export const signingApi = {
  validateToken: (token: string) =>
    api.get(`/signing/session/${token}`).then((r) => r.data),
  resolveRedirect: (token: string) =>
    api.get(`/signing/redirect/${token}`).then((r) => r.data),
  getSession: (token: string) =>
    api.get(`/signing/session/${token}`).then((r) => r.data),
  startSession: (token: string) =>
    api.post(`/signing/session/${token}/start`).then((r) => r.data),
  submitFields: (
    token: string,
    sessionId: string,
    data: Record<string, unknown>,
  ) =>
    api
      .post(`/signing/session/${token}/${sessionId}/fields`, data)
      .then((r) => r.data),
  complete: (token: string, sessionId: string) =>
    api
      .post(`/signing/session/${token}/${sessionId}/complete`, {})
      .then((r) => r.data),
  getSignatureConfig: (token: string) =>
    api.get(`/signing/session/${token}/signature-config`).then((r) => r.data),
};

// ===== Audit =====
export const auditApi = {
  list: (params?: Record<string, unknown>) =>
    api.get("/audit", { params }).then((r) => r.data),
};

// ===== Webhooks =====
export const webhooksApi = {
  list: (params?: Record<string, unknown>) =>
    api.get("/webhooks", { params }).then((r) => r.data),
  getById: (id: string) => api.get(`/webhooks/${id}`).then((r) => r.data),
  create: (data: Record<string, unknown>) =>
    api.post("/webhooks", data).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/webhooks/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/webhooks/${id}`).then((r) => r.data),
  test: (id: string) => api.post(`/webhooks/${id}/test`).then((r) => r.data),
  retryDelivery: (id: string, deliveryId: string) =>
    api
      .post(`/webhooks/${id}/deliveries/${deliveryId}/retry`)
      .then((r) => r.data),
};

// ===== API Keys =====
export const apiKeysApi = {
  list: (params?: Record<string, unknown>) =>
    api.get("/api-keys", { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) =>
    api.post("/api-keys", data).then((r) => r.data),
  revoke: (id: string) =>
    api.post(`/api-keys/${id}/revoke`).then((r) => r.data),
};

// ===== Reports =====
export const reportsApi = {
  envelopeStats: () => api.get("/reports/envelope-stats").then((r) => r.data),
  signingActivity: (days?: number) =>
    api
      .get("/reports/signing-activity", { params: { days } })
      .then((r) => r.data),
  templateUsage: () => api.get("/reports/template-usage").then((r) => r.data),
};

// ===== Notifications =====
export const notificationsApi = {
  logs: (params?: Record<string, unknown>) =>
    api.get("/notifications/logs", { params }).then((r) => r.data),
};

// ===== Embed Sessions =====
export const embedApi = {
  createSession: (data: {
    envelopeId: string;
    recipientId: string;
    returnUrl?: string;
  }) => api.post("/embed/sessions", data).then((r) => r.data),
  getSession: (token: string) =>
    api.get(`/embed/sessions/${token}`).then((r) => r.data),
  reportEvent: (
    token: string,
    event: string,
    metadata?: Record<string, unknown>,
  ) =>
    api
      .post(`/embed/sessions/${token}/events`, { event, metadata })
      .then((r) => r.data),
};

// ===== Billing =====
export const billingApi = {
  getPlan: () => api.get("/billing/plan").then((r) => r.data),
  getAvailablePlans: () =>
    api.get("/billing/plans/available").then((r) => r.data),
  updatePlan: (data: { plan: string }) =>
    api.patch("/billing/plan", data).then((r) => r.data),
  processPayment: (data: {
    amount: number;
    currency?: string;
    description?: string;
  }) => api.post("/billing/payment", data).then((r) => r.data),
  processPaymentAndGenerateKey: (data: {
    amount: number;
    currency?: string;
    description?: string;
  }) => api.post("/billing/payment/generate-key", data).then((r) => r.data),
  getInvoices: (params?: Record<string, unknown>) =>
    api.get("/billing/invoices", { params }).then((r) => r.data),
  getStripeStatus: () => api.get("/billing/stripe/status").then((r) => r.data),
  createCheckoutSession: (data: {
    plan: string;
    successUrl?: string;
    cancelUrl?: string;
  }) => api.post("/billing/checkout", data).then((r) => r.data),
  createPortalSession: (data?: { returnUrl?: string }) =>
    api.post("/billing/portal", data || {}).then((r) => r.data),
};

// ===== Sandbox =====
export const sandboxApi = {
  getInfo: (sandboxKey: string) =>
    api
      .get("/sandbox/info", { headers: { "x-api-key": sandboxKey } })
      .then((r) => r.data),
  listEnvelopes: (sandboxKey: string) =>
    api
      .get("/sandbox/envelopes", { headers: { "x-api-key": sandboxKey } })
      .then((r) => r.data),
  createEnvelope: (
    sandboxKey: string,
    data: { subject: string; message?: string },
  ) =>
    api
      .post("/sandbox/envelopes", data, {
        headers: { "x-api-key": sandboxKey },
      })
      .then((r) => r.data),
  sendEnvelope: (sandboxKey: string, id: string) =>
    api
      .post(
        `/sandbox/envelopes/${id}/send`,
        {},
        { headers: { "x-api-key": sandboxKey } },
      )
      .then((r) => r.data),
  testWebhook: (sandboxKey: string, data: { url: string; event: string }) =>
    api
      .post("/sandbox/webhooks/test", data, {
        headers: { "x-api-key": sandboxKey },
      })
      .then((r) => r.data),
};

export default api;
