/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
import { ActionPlansPage } from './pages/ActionPlansPage';
import { AdminPage } from './pages/AdminPage';
import { CollaboratorProfilePage } from './pages/CollaboratorProfilePage';
import { CyclesPage } from './pages/CyclesPage';
import { DashboardPage } from './pages/DashboardPage';
import { Evaluation360FormPage } from './pages/Evaluation360FormPage';
import { EvaluationsListPage } from './pages/EvaluationsListPage';
import { FindingsPage } from './pages/FindingsPage';
import { LoginPage } from './pages/LoginPage';
import { ReportsPage } from './pages/ReportsPage';
import { TemplatesCompetenciesPage } from './pages/TemplatesCompetenciesPage';
import { UserRole } from './types';

const ProtectedRoute: React.FC<{
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500 dark:text-slate-400">
        Cargando TalentoPlus...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <Layout>{children}</Layout>;
};

const PublicOnlyLogin: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <LoginPage />;
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<PublicOnlyLogin />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/ciclos"
                element={
                  <ProtectedRoute allowedRoles={['GESTION_HUMANA']}>
                    <CyclesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/evaluaciones"
                element={
                  <ProtectedRoute>
                    <EvaluationsListPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/evaluaciones/:id"
                element={
                  <ProtectedRoute>
                    <Evaluation360FormPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/plantillas"
                element={
                  <ProtectedRoute allowedRoles={['GESTION_HUMANA']}>
                    <TemplatesCompetenciesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/colaboradores/:id"
                element={
                  <ProtectedRoute>
                    <CollaboratorProfilePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/hallazgos"
                element={
                  <ProtectedRoute>
                    <FindingsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/planes-accion"
                element={
                  <ProtectedRoute>
                    <ActionPlansPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/reportes"
                element={
                  <ProtectedRoute allowedRoles={['GESTION_HUMANA', 'JEFE_DIRECTO']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/administracion"
                element={
                  <ProtectedRoute allowedRoles={['GESTION_HUMANA']}>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
