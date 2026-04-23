import { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/cn";
import {
  LayoutDashboard,
  Building2,
  Users,
  Key,
  ClipboardList,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  FileText,
  Mail,
  Shield,
  Bell,
  BarChart3,
  Webhook,
  Settings,
  Palette,
  ShieldCheck,
  Lock,
  FlaskConical,
  Code2,
  BookOpen,
} from "lucide-react";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  section?: string;
}

const adminNavItems: NavItem[] = [
  // ── Platform Management ──
  {
    to: "/admin",
    label: "Overview",
    icon: <LayoutDashboard className="h-5 w-5" />,
    section: "Platform",
  },
  {
    to: "/admin/tenants",
    label: "Tenants",
    icon: <Building2 className="h-5 w-5" />,
    section: "Platform",
  },
  {
    to: "/admin/users",
    label: "All Users",
    icon: <Users className="h-5 w-5" />,
    section: "Platform",
  },
  {
    to: "/admin/api-keys",
    label: "All API Keys",
    icon: <Key className="h-5 w-5" />,
    section: "Platform",
  },
  {
    to: "/admin/billing",
    label: "Platform Billing",
    icon: <CreditCard className="h-5 w-5" />,
    section: "Platform",
  },
  {
    to: "/admin/audit",
    label: "Platform Audit",
    icon: <ClipboardList className="h-5 w-5" />,
    section: "Platform",
  },

  // ── Tenant Operations (own tenant) ──
  {
    to: "/admin/templates",
    label: "Templates",
    icon: <FileText className="h-5 w-5" />,
    section: "Operations",
  },
  {
    to: "/admin/envelopes",
    label: "Envelopes",
    icon: <Mail className="h-5 w-5" />,
    section: "Operations",
  },
  {
    to: "/admin/roles",
    label: "Roles",
    icon: <Shield className="h-5 w-5" />,
    section: "Operations",
  },
  {
    to: "/admin/notifications",
    label: "Notifications",
    icon: <Bell className="h-5 w-5" />,
    section: "Operations",
  },
  {
    to: "/admin/reports",
    label: "Reports",
    icon: <BarChart3 className="h-5 w-5" />,
    section: "Operations",
  },
  {
    to: "/admin/webhooks",
    label: "Webhooks",
    icon: <Webhook className="h-5 w-5" />,
    section: "Operations",
  },
  {
    to: "/admin/sandbox",
    label: "Sandbox",
    icon: <FlaskConical className="h-5 w-5" />,
    section: "Operations",
  },
  {
    to: "/admin/developer/webhooks",
    label: "Webhook Docs",
    icon: <Code2 className="h-5 w-5" />,
    section: "Developer",
  },
  {
    to: "/admin/developer/api",
    label: "API Reference",
    icon: <BookOpen className="h-5 w-5" />,
    section: "Developer",
  },
  {
    to: "/admin/developer/embed-sdk",
    label: "Embed SDK",
    icon: <Code2 className="h-5 w-5" />,
    section: "Developer",
  },

  // ── Settings ──
  {
    to: "/admin/settings",
    label: "Settings",
    icon: <Settings className="h-5 w-5" />,
    section: "Settings",
  },
  {
    to: "/admin/settings/branding",
    label: "Branding",
    icon: <Palette className="h-5 w-5" />,
    section: "Settings",
  },
  {
    to: "/admin/settings/mfa",
    label: "MFA",
    icon: <ShieldCheck className="h-5 w-5" />,
    section: "Settings",
  },
  {
    to: "/admin/settings/security",
    label: "Security Policy",
    icon: <Lock className="h-5 w-5" />,
    section: "Settings",
  },
];

export function SuperAdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const sidebar = (
    <aside
      className={cn(
        "flex h-screen flex-col border-r border-purple-500/10 bg-[#0b0a1c] text-white transition-all duration-200",
        collapsed ? "w-16" : "w-64",
      )}
    >
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-purple-500/10 px-4">
        {!collapsed && (
          <span className="text-lg font-bold text-purple-400">
            System Admin
          </span>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden rounded-md p-1 text-purple-200/50 hover:bg-purple-500/10 lg:block"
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
        {(() => {
          let lastSection = "";
          return adminNavItems.map((item) => {
            const showHeader =
              !collapsed && item.section && item.section !== lastSection;
            if (item.section) lastSection = item.section;
            return (
              <div key={item.to}>
                {showHeader && (
                  <p className="mb-1 mt-4 px-3 text-[10px] font-semibold uppercase tracking-wider text-purple-300/30">
                    {item.section}
                  </p>
                )}
                <NavLink
                  to={item.to}
                  end={item.to === "/admin"}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-purple-500/15 text-purple-300"
                        : "text-purple-200/50 hover:bg-purple-500/10 hover:text-purple-200",
                      collapsed && "justify-center",
                    )
                  }
                >
                  {item.icon}
                  {!collapsed && <span>{item.label}</span>}
                </NavLink>
              </div>
            );
          });
        })()}
      </nav>

      {/* User */}
      <div className="border-t border-purple-500/10 p-3">
        <div
          className={cn(
            "flex items-center gap-3",
            collapsed && "justify-center",
          )}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-500/20 text-sm font-medium text-purple-300">
            {user?.firstName?.[0]}
            {user?.lastName?.[0]}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="truncate text-xs text-purple-300/40">Super Admin</p>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={handleLogout}
              className="rounded-md p-1 text-purple-300/40 hover:text-purple-200"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#070714]">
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
        <header className="flex h-16 items-center justify-between border-b border-purple-500/10 bg-[#070714] px-4 lg:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1 text-purple-200/50 lg:hidden"
          >
            <Menu className="h-6 w-6" />
          </button>
          <div className="hidden items-center gap-2 lg:flex">
            <span className="rounded-lg bg-purple-500/15 px-2 py-1 text-xs font-medium text-purple-300">
              PLATFORM ADMIN
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-purple-300/40">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-purple-200/50 hover:bg-purple-500/10 hover:text-purple-200"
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
