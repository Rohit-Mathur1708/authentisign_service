import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/cn';
import {
  LayoutDashboard,
  FileText,
  Mail,
  Users,
  Shield,
  ClipboardList,
  BarChart3,
  Settings,
  Webhook,
  Key,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Palette,
} from 'lucide-react';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  permission?: string;
}

const navItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
  { to: '/templates', label: 'Templates', icon: <FileText className="h-5 w-5" />, permission: 'templates:read' },
  { to: '/envelopes', label: 'Envelopes', icon: <Mail className="h-5 w-5" />, permission: 'envelopes:read' },
  { to: '/users', label: 'Users', icon: <Users className="h-5 w-5" />, permission: 'users:read' },
  { to: '/roles', label: 'Roles', icon: <Shield className="h-5 w-5" />, permission: 'roles:read' },
  { to: '/audit', label: 'Audit Log', icon: <ClipboardList className="h-5 w-5" />, permission: 'audit:read' },
  { to: '/reports', label: 'Reports', icon: <BarChart3 className="h-5 w-5" />, permission: 'reports:read' },
  { to: '/webhooks', label: 'Webhooks', icon: <Webhook className="h-5 w-5" />, permission: 'webhooks:read' },
  { to: '/api-keys', label: 'API Keys', icon: <Key className="h-5 w-5" />, permission: 'api_keys:read' },
  { to: '/settings', label: 'Settings', icon: <Settings className="h-5 w-5" /> },
  { to: '/settings/branding', label: 'Branding', icon: <Palette className="h-5 w-5" /> },
];

export function DashboardLayout() {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const filteredNav = navItems.filter((item) => !item.permission || hasPermission(item.permission));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebar = (
    <aside
      className={cn(
        'flex h-screen flex-col border-r border-gray-200 bg-white transition-all duration-200',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-gray-200 px-4">
        {!collapsed && <span className="text-lg font-bold text-primary-600">SignDoc</span>}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden rounded-md p-1 text-gray-500 hover:bg-gray-100 lg:block"
        >
          {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-2">
        {filteredNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900',
                collapsed && 'justify-center',
              )
            }
          >
            {item.icon}
            {!collapsed && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* User */}
      <div className="border-t border-gray-200 p-3">
        <div className={cn('flex items-center gap-3', collapsed && 'justify-center')}>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-sm font-medium text-primary-700">
            {user?.firstName?.[0]}
            {user?.lastName?.[0]}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="truncate text-xs text-gray-500">{user?.role}</p>
            </div>
          )}
          {!collapsed && (
            <button onClick={handleLogout} className="rounded-md p-1 text-gray-400 hover:text-gray-600">
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar — desktop */}
      <div className="hidden lg:flex">{sidebar}</div>

      {/* Sidebar — mobile */}
      {mobileOpen && <div className="fixed inset-y-0 left-0 z-50 lg:hidden">{sidebar}</div>}

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 lg:px-6">
          <button onClick={() => setMobileOpen(true)} className="rounded-md p-1 text-gray-500 lg:hidden">
            <Menu className="h-6 w-6" />
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
