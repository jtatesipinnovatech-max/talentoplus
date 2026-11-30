import React, { useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CalendarRange,
  CheckCheck,
  ClipboardCheck,
  FileText,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { organizationService } from '../services/organizationService';
import { UserRole } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'GESTION_HUMANA':
      return 'Gestión Humana';
    case 'JEFE_DIRECTO':
      return 'Jefe Directo';
    case 'COLABORADOR':
      return 'Colaborador';
  }
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, notifications, unreadCount, logout, markNotificationRead, markAllNotificationsRead } =
    useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const company = useMemo(() => organizationService.getCompany(), []);

  if (!user) return null;

  const navItems: NavItem[] = [
    {
      to: '/',
      label: user.role === 'COLABORADOR' ? 'Mi Resumen' : 'Panel Global',
      icon: LayoutDashboard,
      roles: ['GESTION_HUMANA', 'JEFE_DIRECTO', 'COLABORADOR'],
    },
    {
      to: '/ciclos',
      label: 'Ciclos de Evaluación',
      icon: CalendarRange,
      roles: ['GESTION_HUMANA'],
    },
    {
      to: '/evaluaciones',
      label: user.role === 'COLABORADOR' ? 'Mis Evaluaciones' : 'Evaluaciones 360°',
      icon: ClipboardCheck,
      roles: ['GESTION_HUMANA', 'JEFE_DIRECTO', 'COLABORADOR'],
    },
    {
      to: `/colaboradores/${user.id}`,
      label: 'Mi Perfil 360°',
      icon: UserCircle2,
      roles: ['COLABORADOR'],
    },
    {
      to: '/plantillas',
      label: 'Competencias y Plantillas',
      icon: Layers,
      roles: ['GESTION_HUMANA'],
    },
    {
      to: '/hallazgos',
      label: 'Hallazgos',
      icon: Search,
      roles: ['GESTION_HUMANA', 'JEFE_DIRECTO', 'COLABORADOR'],
    },
    {
      to: '/planes-accion',
      label: 'Planes de Acción',
      icon: ListChecks,
      roles: ['GESTION_HUMANA', 'JEFE_DIRECTO', 'COLABORADOR'],
    },
    {
      to: '/reportes',
      label: 'Reportes',
      icon: BarChart3,
      roles: ['GESTION_HUMANA', 'JEFE_DIRECTO'],
    },
    {
      to: '/administracion',
      label: 'Administración',
      icon: Settings,
      roles: ['GESTION_HUMANA'],
    },
  ];

  const allowedNav = navItems.filter((item) => item.roles.includes(user.role));

  const currentTitle = (() => {
    if (location.pathname.startsWith('/evaluaciones/')) return 'Formulario Evaluación 360°';
    if (location.pathname.startsWith('/colaboradores/')) return 'Perfil del Colaborador';
    const matched = allowedNav.find((n) => n.to === location.pathname);
    return matched?.label ?? 'TalentoPlus';
  })();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 dark:border-slate-800">
        <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white font-bold text-sm tracking-tight">
            T+
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            TalentoPlus
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {allowedNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 dark:border-slate-800 p-4">
        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{company.name}</div>
        <div className="mt-0.5 text-xs text-slate-400 dark:text-slate-500 truncate">
          {company.city}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 dark:bg-black/70"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 w-72 max-w-full h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Abrir navegación"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500">
                TalentoPlus
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Theme Toggle (Light / Dark) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-amber-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-amber-200 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors"
                aria-label="Centro de notificaciones"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-md bg-red-600 px-1 text-[10px] font-semibold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-50 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Notificaciones y recordatorios
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Marcar leídas
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                          No tienes notificaciones pendientes.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                              navigate(n.linkTo);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-start gap-3 ${
                              n.read ? 'opacity-65' : 'bg-teal-50/30 dark:bg-teal-950/30'
                            }`}
                          >
                            <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {n.title}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                {n.message}
                              </p>
                              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-mono-nums">
                                {n.createdAt}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* User Info & Logout */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 dark:bg-teal-700 text-xs font-semibold text-white shrink-0">
                {user.avatarInitials}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[150px]">
                  {user.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {getRoleLabel(user.role)}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar sesión"
                className="ml-1 flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Salir</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
