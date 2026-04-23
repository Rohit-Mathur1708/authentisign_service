import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const tenantId = localStorage.getItem('tenantId');
  if (tenantId) {
    config.headers['x-tenant-id'] = tenantId;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

// ===== Auth =====
export const authApi = {
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data).then((r) => r.data),
  register: (data: { email: string; password: string; firstName: string; lastName: string }) =>
    api.post('/auth/register', data).then((r) => r.data),
  refresh: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }).then((r) => r.data),
};

// ===== Tenants =====
export const tenantsApi = {
  getCurrent: () => api.get('/tenants/current').then((r) => r.data),
  update: (data: Record<string, unknown>) => api.patch('/tenants/current', data).then((r) => r.data),
  updateBranding: (data: Record<string, unknown>) =>
    api.patch('/tenants/current/branding', data).then((r) => r.data),
};

// ===== Users =====
export interface UserListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}
export const usersApi = {
  list: (params?: UserListParams) => api.get('/users', { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post('/users', data).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/users/${id}`, data).then((r) => r.data),
};

// ===== Roles =====
export const rolesApi = {
  list: (params?: Record<string, unknown>) => api.get('/roles', { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post('/roles', data).then((r) => r.data),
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
  sortOrder?: 'asc' | 'desc';
}
export const templatesApi = {
  list: (params?: TemplateListParams) => api.get('/templates', { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post('/templates', data).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/templates/${id}`, data).then((r) => r.data),
  getById: (id: string) => api.get(`/templates/${id}`).then((r) => r.data),
  publish: (id: string, data?: Record<string, unknown>) =>
    api.post(`/templates/${id}/publish`, data ?? {}).then((r) => r.data),
  archive: (id: string) => api.post(`/templates/${id}/archive`).then((r) => r.data),
  clone: (id: string) => api.post(`/templates/${id}/clone`).then((r) => r.data),
  getVersions: (id: string) => api.get(`/templates/${id}/versions`).then((r) => r.data),
  getVersion: (id: string, versionId: string) =>
    api.get(`/templates/${id}/versions/${versionId}`).then((r) => r.data),
  getFields: (id: string, versionId: string) =>
    api.get(`/templates/${id}/versions/${versionId}/fields`).then((r) => r.data),
  updateFields: (id: string, versionId: string, fields: Record<string, unknown>[]) =>
    api.post(`/templates/${id}/versions/${versionId}/fields`, fields).then((r) => r.data),
};

// ===== Document Assets =====
export const documentAssetsApi = {
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/document-assets', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data);
  },
  list: (params?: Record<string, unknown>) =>
    api.get('/document-assets', { params }).then((r) => r.data),
  getById: (id: string) => api.get(`/document-assets/${id}`).then((r) => r.data),
};

// ===== Envelopes =====
export interface EnvelopeListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}
export const envelopesApi = {
  list: (params?: EnvelopeListParams) => api.get('/envelopes', { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post('/envelopes', data).then((r) => r.data),
  getById: (id: string) => api.get(`/envelopes/${id}`).then((r) => r.data),
  send: (id: string) => api.post(`/envelopes/${id}/send`).then((r) => r.data),
  void: (id: string, data: { reason: string }) =>
    api.post(`/envelopes/${id}/void`, data).then((r) => r.data),
  remind: (id: string) => api.post(`/envelopes/${id}/remind`).then((r) => r.data),
  getTimeline: (id: string) => api.get(`/envelopes/${id}/timeline`).then((r) => r.data),
  downloadFinal: (id: string) =>
    api.get(`/envelopes/${id}/download`, { responseType: 'blob' }).then((r) => r.data),
};

// ===== Signing (public) =====
export const signingApi = {
  validateToken: (token: string) => api.get(`/signing/session/${token}`).then((r) => r.data),
  getSession: (token: string) => api.get(`/signing/session/${token}`).then((r) => r.data),
  startSession: (token: string) =>
    api.post(`/signing/session/${token}/start`).then((r) => r.data),
  submitFields: (token: string, sessionId: string, data: Record<string, unknown>) =>
    api.post(`/signing/session/${token}/${sessionId}/fields`, data).then((r) => r.data),
  complete: (token: string, sessionId: string) =>
    api.post(`/signing/session/${token}/${sessionId}/complete`, {}).then((r) => r.data),
};

// ===== Audit =====
export const auditApi = {
  list: (params?: Record<string, unknown>) => api.get('/audit', { params }).then((r) => r.data),
};

// ===== Webhooks =====
export const webhooksApi = {
  list: (params?: Record<string, unknown>) => api.get('/webhooks', { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post('/webhooks', data).then((r) => r.data),
  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/webhooks/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/webhooks/${id}`).then((r) => r.data),
};

// ===== API Keys =====
export const apiKeysApi = {
  list: (params?: Record<string, unknown>) => api.get('/api-keys', { params }).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post('/api-keys', data).then((r) => r.data),
  revoke: (id: string) => api.post(`/api-keys/${id}/revoke`).then((r) => r.data),
};

// ===== Reports =====
export const reportsApi = {
  envelopeStats: () => api.get('/reports/envelope-stats').then((r) => r.data),
  signingActivity: (days?: number) =>
    api.get('/reports/signing-activity', { params: { days } }).then((r) => r.data),
  templateUsage: () => api.get('/reports/template-usage').then((r) => r.data),
};

export default api;
