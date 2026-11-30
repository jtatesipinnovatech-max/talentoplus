import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, Moon, ShieldCheck, Sun, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { UserRole } from '../types';

export const LoginPage: React.FC = () => {
  const { loginWithEmail, demoLogin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Ingresa tu correo electrónico y contraseña.');
      return;
    }
    const res = loginWithEmail(email, password);
    if (res.success) {
      navigate('/');
    } else {
      setError(res.error ?? 'No fue posible iniciar sesión.');
    }
  };

  const handleDemo = (role: UserRole) => {
    demoLogin(role);
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 relative">
      <div className="absolute top-5 right-5">
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span>Modo claro</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-slate-600" />
              <span>Modo oscuro</span>
            </>
          )}
        </button>
      </div>

      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        {/* Left: Brand & Demo Roles */}
        <div className="lg:col-span-5 bg-slate-900 dark:bg-slate-950 text-white p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white font-bold text-sm">
                T+
              </div>
              <span className="text-xl font-bold tracking-tight">TalentoPlus</span>
            </div>
            <h1 className="mt-8 text-2xl font-bold leading-snug text-white">
              Evaluación de Talento Humano y Gestión 360°
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Plataforma corporativa para evaluar competencias, detectar brechas y gestionar planes
              de acción orientados al desarrollo de tus equipos.
            </p>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 space-y-3">
            <p className="text-xs font-semibold text-slate-400">
              Acceso rápido por rol (datos precargados)
            </p>

            <button
              type="button"
              onClick={() => handleDemo('GESTION_HUMANA')}
              className="w-full flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-left hover:bg-slate-800 hover:border-teal-500 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">Gestión Humana</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    Valeria Mendoza · gh@talentoplus.co
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleDemo('JEFE_DIRECTO')}
              className="w-full flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-left hover:bg-slate-800 hover:border-teal-500 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Users className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">Jefe Directo</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    Andrés Castro · jefe.tec@talentoplus.co
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleDemo('COLABORADOR')}
              className="w-full flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-left hover:bg-slate-800 hover:border-teal-500 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">Colaborador</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    Camila Herrera · camila.herrera@talentoplus.co
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </div>

        {/* Right: Login Form */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Iniciar sesión</h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Ingresa con tus credenciales corporativas o selecciona un perfil demo a la izquierda.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/60 px-4 py-3 text-xs font-medium text-red-800 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@talentoplus.co"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              <span>Ingresar a TalentoPlus</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
            <div className="font-semibold text-slate-800 dark:text-slate-100">
              Credenciales de prueba disponibles
            </div>
            <p>
              Contraseña universal para todas las cuentas precargadas:{' '}
              <span className="font-mono-nums font-semibold text-slate-900 dark:text-white">
                demo
              </span>
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              También puedes ingresar con otros jefes (
              <span className="font-mono-nums">jefe.ops@talentoplus.co</span>,{' '}
              <span className="font-mono-nums">jefe.com@talentoplus.co</span>) o colaboradores (
              <span className="font-mono-nums">mateo.rojas@talentoplus.co</span>,{' '}
              <span className="font-mono-nums">paola.jimenez@talentoplus.co</span>).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
