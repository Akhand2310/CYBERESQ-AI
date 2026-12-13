import React, { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  ChevronRight,
  FileCheck2,
  FolderSearch,
  HelpCircle,
  LayoutDashboard,
  Menu,
  PlusCircle,
  Radar,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { useApp } from "../context/AppContext";

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { language, setLanguage, t, health, recentActivity } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { to: "/", label: t("navDashboard"), icon: LayoutDashboard, end: true },
    { to: "/investigations/new", label: t("navNewInvestigation"), icon: PlusCircle },
    { to: "/investigations", label: t("navInvestigations"), icon: FolderSearch, end: true },
    { to: "/threat-intel", label: t("navThreatIntel"), icon: Radar },
    { to: "/action-center", label: t("navActionCenter"), icon: ShieldCheck },
    { to: "/reports", label: t("navReports"), icon: FileCheck2 },
    { to: "/settings", label: t("navSettings"), icon: Settings },
    { to: "/help", label: t("navHelp"), icon: HelpCircle },
  ];

  const getPageMeta = (): { title: string; breadcrumb: string[] } => {
    const p = location.pathname;
    if (p === "/") return { title: t("navDashboard"), breadcrumb: ["Command Centre", t("navDashboard")] };
    if (p === "/investigations/new")
      return { title: t("navNewInvestigation"), breadcrumb: ["Investigations", t("navNewInvestigation")] };
    if (p === "/investigations")
      return { title: t("navInvestigations"), breadcrumb: ["Command Centre", t("navInvestigations")] };
    if (p.startsWith("/investigations/"))
      return { title: "Investigation Dossier", breadcrumb: ["Investigations", "Case Analysis"] };
    if (p === "/threat-intel")
      return { title: t("navThreatIntel"), breadcrumb: ["Command Centre", t("navThreatIntel")] };
    if (p === "/action-center")
      return { title: t("navActionCenter"), breadcrumb: ["Command Centre", t("navActionCenter")] };
    if (p.startsWith("/reports"))
      return { title: t("navReports"), breadcrumb: ["Command Centre", t("navReports")] };
    if (p === "/settings")
      return { title: t("navSettings"), breadcrumb: ["Command Centre", t("navSettings")] };
    if (p === "/help")
      return { title: t("navHelp"), breadcrumb: ["Command Centre", t("navHelp")] };
    return { title: "CYBERESQ-AI", breadcrumb: ["Command Centre"] };
  };

  const pageMeta = getPageMeta();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/investigations?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate("/investigations");
    }
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-obsidian-900 border-r border-zinc-800 w-64">
      <div className="px-5 py-5 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-cyberred-600/15 border border-cyberred-600/50 flex items-center justify-center">
            <Shield className="w-5 h-5 text-cyberred-500" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wider text-white">
              CYBERESQ<span className="text-cyberred-500">-AI</span>
            </div>
            <div className="text-[10px] tracking-widest text-zinc-400 uppercase">
              {t("brandTagline")}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-zinc-400 hover:text-white p-1"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-cyberred-600/15 text-white border border-cyberred-600/40"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-obsidian-800 border border-transparent"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-cyberred-500" : "text-zinc-400"}`} />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Honest Backend / AI Configuration Verification Status */}
      <div className="p-3.5 border-t border-zinc-800 bg-obsidian-950/60 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-zinc-500">Backend DB</span>
          {health === null ? (
            <span className="text-zinc-400 font-mono">Checking...</span>
          ) : health.database_connected ? (
            <span className="text-emerald-400 font-mono">Connected</span>
          ) : (
            <span className="text-cyberred-400 font-mono">Disconnected</span>
          )}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-zinc-500">Gemini Engine</span>
          {health === null ? (
            <span className="text-zinc-400 font-mono">Unknown</span>
          ) : health.ai_configured ? (
            <span className="text-emerald-400 font-mono truncate max-w-[125px]" title={health.ai_model}>
              Key Set ({health.ai_model})
            </span>
          ) : (
            <span className="text-amber-400 font-mono">Key Not Set</span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-obsidian-950 text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 no-print">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/70" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 h-full">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation */}
        <header className="sticky top-0 z-30 h-16 border-b border-zinc-800 bg-obsidian-900/95 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md border border-zinc-800 text-zinc-300 hover:bg-obsidian-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 truncate">
                {pageMeta.breadcrumb.map((crumb, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && <ChevronRight className="w-3 h-3 text-zinc-600" />}
                    <span>{crumb}</span>
                  </React.Fragment>
                ))}
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-white truncate">{pageMeta.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="w-56 lg:w-72 pl-9 pr-3 py-1.5 text-xs rounded-md bg-obsidian-950 border border-zinc-800 text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-cyberred-600"
              />
            </form>

            {/* Language Toggle */}
            <div className="hidden sm:flex items-center rounded-md border border-zinc-800 bg-obsidian-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLanguage("English")}
                className={`px-2 py-1 rounded ${
                  language === "English" ? "bg-obsidian-800 text-white font-semibold" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage("Hindi")}
                className={`px-2 py-1 rounded ${
                  language === "Hindi" ? "bg-obsidian-800 text-white font-semibold" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                हिन्दी
              </button>
            </div>

            {/* Real Activity Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-md border border-zinc-800 bg-obsidian-950 text-zinc-300 hover:text-white hover:border-zinc-700"
                aria-label="Recent Activity"
              >
                <Bell className="w-4 h-4" />
                {recentActivity.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-cyberred-500" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-lg border border-zinc-800 bg-obsidian-900 shadow-2xl z-40">
                  <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-cyberred-500" />
                      Recent Investigation Activity
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-zinc-500 hover:text-zinc-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800/70">
                    {recentActivity.length === 0 ? (
                      <div className="p-4 text-xs text-zinc-500 text-center">
                        No recorded investigation events yet.
                      </div>
                    ) : (
                      recentActivity.slice(0, 6).map((act) => (
                        <div key={act.id} className="px-4 py-2.5 text-xs">
                          <p className="text-zinc-200 leading-snug">{act.message}</p>
                          <p className="text-[11px] text-zinc-500 mt-1 font-mono">
                            {new Date(act.created_at).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Analyst Profile */}
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-zinc-800">
              <div className="w-8 h-8 rounded-md bg-obsidian-800 border border-zinc-700 flex items-center justify-center">
                <UserCheck className="w-4 h-4 text-zinc-300" />
              </div>
              <div className="hidden xl:block text-left">
                <div className="text-xs font-medium text-zinc-200">Local Analyst</div>
                <div className="text-[10px] text-zinc-500">Private Workspace</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
