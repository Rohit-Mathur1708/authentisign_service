import { useState } from "react";
import {
  Outlet,
  NavLink,
  useNavigate,
  Navigate,
  useLocation,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { tenantsApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  LayoutDashboard,
  FileText,
  Mail,
  Users,
  Shield,
  ClipboardList,
  BarChart3,
  Bell,
  Settings,
  Webhook,
  Key,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Palette,
  Lock,
  ShieldCheck,
  Building2,
  CreditCard,
  FlaskConical,
  BookOpen,
  Code2,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  permission?: string;
  superAdminOnly?: boolean;
}

const navItems: NavItem[] = [
  {
    to: "/",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-5 w-5" />,
  },
  {
    to: "/templates",
    label: "Templates",
    icon: <FileText className="h-5 w-5" />,
    permission: "templates.read",
  },
  {
    to: "/envelopes",
    label: "Envelopes",
    icon: <Mail className="h-5 w-5" />,
    permission: "envelopes.read",
  },
  {
    to: "/users",
    label: "Users",
    icon: <Users className="h-5 w-5" />,
    permission: "users.read",
  },
  {
    to: "/roles",
    label: "Roles",
    icon: <Shield className="h-5 w-5" />,
    permission: "roles.read",
  },
  {
    to: "/audit",
    label: "Audit Log",
    icon: <ClipboardList className="h-5 w-5" />,
    permission: "audit.read",
  },
  {
    to: "/notifications",
    label: "Notifications",
    icon: <Bell className="h-5 w-5" />,
  },
  {
    to: "/reports",
    label: "Reports",
    icon: <BarChart3 className="h-5 w-5" />,
    permission: "reports.read",
  },
  {
    to: "/webhooks",
    label: "Webhooks",
    icon: <Webhook className="h-5 w-5" />,
    permission: "webhooks.read",
  },
  {
    to: "/api-keys",
    label: "API Keys",
    icon: <Key className="h-5 w-5" />,
    permission: "apikeys.read",
  },
  {
    to: "/billing",
    label: "Billing",
    icon: <CreditCard className="h-5 w-5" />,
  },
  {
    to: "/sandbox",
    label: "Sandbox",
    icon: <FlaskConical className="h-5 w-5" />,
  },
  {
    to: "/developer/webhooks",
    label: "Webhook Docs",
    icon: <Code2 className="h-5 w-5" />,
  },
  {
    to: "/developer/api",
    label: "API Reference",
    icon: <BookOpen className="h-5 w-5" />,
  },
  {
    to: "/developer/embed-sdk",
    label: "Embed SDK",
    icon: <Code2 className="h-5 w-5" />,
  },
  {
    to: "/settings",
    label: "Settings",
    icon: <Settings className="h-5 w-5" />,
  },
  {
    to: "/settings/branding",
    label: "Branding",
    icon: <Palette className="h-5 w-5" />,
  },
  {
    to: "/settings/mfa",
    label: "MFA",
    icon: <ShieldCheck className="h-5 w-5" />,
  },
  {
    to: "/settings/security",
    label: "Security Policy",
    icon: <Lock className="h-5 w-5" />,
    permission: "tenant.update",
  },
  {
    to: "/admin",
    label: "System Admin",
    icon: <Building2 className="h-5 w-5" />,
    superAdminOnly: true,
  },
];

export function DashboardLayout() {
  const { user, logout, hasPermission } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Onboarding: require branding setup (companyName) before using the dashboard
  const tenantQuery = useQuery({
    queryKey: ["tenant", "current"],
    queryFn: tenantsApi.getCurrent,
    enabled: !user?.isSuperAdmin, // skip for super admins (they redirect below)
  });

  // Super admins always use the /admin layout
  if (user?.isSuperAdmin) {
    const adminPath =
      "/admin" + (location.pathname === "/" ? "" : location.pathname);
    return <Navigate to={adminPath} replace />;
  }

  const branding = tenantQuery.data?.branding;
  const needsOnboarding =
    tenantQuery.data &&
    (!branding?.brandName ||
      !branding?.companyName ||
      !branding?.portalTitle) &&
    location.pathname !== "/settings/branding";

  if (needsOnboarding) {
    return <Navigate to="/settings/branding?onboarding=1" replace />;
  }

  const filteredNav = navItems.filter(
    (item) =>
      (!item.permission || hasPermission(item.permission)) &&
      (!item.superAdminOnly || user?.isSuperAdmin),
  );

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const sidebar = (
    <aside
      className={cn(
        "flex h-screen flex-col border-r transition-all duration-200",
        "border-gray-200 bg-white dark:border-purple-500/10 dark:bg-[#0b0a1c]",
        collapsed ? "w-16" : "w-64",
      )}
    >
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-gray-200 dark:border-purple-500/10 px-4">
        {!collapsed && (
          <span className="text-lg font-bold text-purple-600 dark:text-purple-400">
            Authentisign
          </span>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden rounded-md p-1 text-gray-400 hover:bg-gray-100 dark:text-purple-300/50 dark:hover:bg-purple-500/10 lg:block"
        >
          {collapsed ? (
            <ChevronRight className="h-5 w-5" />
          ) : (
            <ChevronLeft className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-2">
        {filteredNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                "mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300"
                  : "text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-purple-200/50 dark:hover:bg-purple-500/10 dark:hover:text-purple-200/80",
                collapsed && "justify-center",
              )
            }
          >
            {item.icon}
            {!collapsed && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* User */}
      <div className="border-t border-gray-200 dark:border-purple-500/10 p-3">
        <div
          className={cn(
            "flex items-center gap-3",
            collapsed && "justify-center",
          )}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 text-sm font-medium text-purple-600 dark:bg-purple-500/20 dark:text-purple-300">
            {user?.firstName?.[0]}
            {user?.lastName?.[0]}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-800 dark:text-purple-100">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="truncate text-xs text-gray-400 dark:text-purple-300/40">
                {user?.role}
              </p>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={handleLogout}
              className="rounded-md p-1 text-gray-400 hover:text-gray-600 dark:text-purple-300/40 dark:hover:text-purple-200"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-[#070714]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar — desktop */}
      <div className="hidden lg:flex">{sidebar}</div>

      {/* Sidebar — mobile */}
      {mobileOpen && (
        <div className="fixed inset-y-0 left-0 z-50 lg:hidden">{sidebar}</div>
      )}

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-16 items-center justify-between border-b border-gray-200 dark:border-purple-500/10 bg-white dark:bg-[#070714] px-4 lg:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1 text-gray-400 dark:text-purple-300/50 lg:hidden"
          >
            <Menu className="h-6 w-6" />
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-4">
            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-purple-300/50 dark:hover:bg-purple-500/10 transition-colors"
              title={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {theme === "dark" ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </button>
            <span className="text-sm text-gray-500 dark:text-purple-300/40">
              {user?.email}
            </span>
            <button
              onClick={handleLogout}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-purple-300/50 dark:hover:bg-purple-500/10 dark:hover:text-purple-200"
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
