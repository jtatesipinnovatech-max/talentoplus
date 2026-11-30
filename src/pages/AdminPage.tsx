import React, { useMemo, useState } from 'react';
import { BellRing, Edit2, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import { notificationService } from '../services/notificationService';
import { organizationService } from '../services/organizationService';
import { resetAllDemoData } from '../services/storageService';
import { Area, Position, User, UserRole } from '../types';

type AdminTab = 'usuarios' | 'areas' | 'cargos';

export const AdminPage: React.FC = () => {
  const { refreshTick, triggerRefresh } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('usuarios');

  const users = useMemo(() => organizationService.getUsers(), [refreshTick]);
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const positions = useMemo(() => organizationService.getPositions(), [refreshTick]);

  // Modal Usuario
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPassword, setUPassword] = useState('demo');
  const [uRole, setURole] = useState<UserRole>('COLABORADOR');
  const [uAreaId, setUAreaId] = useState(areas[0]?.id ?? '');
  const [uPositionId, setUPositionId] = useState(positions[0]?.id ?? '');
  const [uManagerId, setUManagerId] = useState('');
  const [uHireDate, setUHireDate] = useState('2025-01-15');
  const [uActive, setUActive] = useState(true);

  // Modal Área
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<Area | null>(null);
  const [aName, setAName] = useState('');
  const [aDesc, setADesc] = useState('');
  const [aLeaderId, setALeaderId] = useState('');

  // Modal Cargo
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [editingPos, setEditingPos] = useState<Position | null>(null);
  const [pName, setPName] = useState('');
  const [pAreaId, setPAreaId] = useState(areas[0]?.id ?? '');
  const [pLevel, setPLevel] = useState<Position['level']>('Profesional');

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'user' | 'area' | 'pos';
    id: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const openNewUser = () => {
    setEditingUser(null);
    setUName('');
    setUEmail('');
    setUPassword('demo');
    setURole('COLABORADOR');
    setUAreaId(areas[0]?.id ?? '');
    setUPositionId(positions[0]?.id ?? '');
    setUManagerId(users.find((u) => u.role === 'JEFE_DIRECTO')?.id ?? '');
    setUHireDate('2026-01-15');
    setUActive(true);
    setUserModalOpen(true);
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setUName(u.name);
    setUEmail(u.email);
    setUPassword(u.password);
    setURole(u.role);
    setUAreaId(u.areaId);
    setUPositionId(u.positionId);
    setUManagerId(u.managerId ?? '');
    setUHireDate(u.hireDate);
    setUActive(u.active);
    setUserModalOpen(true);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uName.trim() || !uEmail.trim()) {
      showToast('Nombre y correo son obligatorios.', 'error');
      return;
    }
    organizationService.saveUser({
      id: editingUser?.id,
      name: uName.trim(),
      email: uEmail.trim().toLowerCase(),
      password: uPassword || 'demo',
      role: uRole,
      areaId: uAreaId,
      positionId: uPositionId,
      managerId: uManagerId || undefined,
      hireDate: uHireDate,
      active: uActive,
    });
    showToast(editingUser ? 'Usuario actualizado.' : 'Usuario creado correctamente.');
    setUserModalOpen(false);
    triggerRefresh();
  };

  const openNewArea = () => {
    setEditingArea(null);
    setAName('');
    setADesc('');
    setALeaderId('');
    setAreaModalOpen(true);
  };

  const openEditArea = (a: Area) => {
    setEditingArea(a);
    setAName(a.name);
    setADesc(a.description);
    setALeaderId(a.leaderId ?? '');
    setAreaModalOpen(true);
  };

  const handleSaveArea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aName.trim()) return;
    organizationService.saveArea({
      id: editingArea?.id,
      name: aName.trim(),
      description: aDesc.trim(),
      leaderId: aLeaderId || undefined,
    });
    showToast(editingArea ? 'Área actualizada.' : 'Área creada.');
    setAreaModalOpen(false);
    triggerRefresh();
  };

  const openNewPos = () => {
    setEditingPos(null);
    setPName('');
    setPAreaId(areas[0]?.id ?? '');
    setPLevel('Profesional');
    setPosModalOpen(true);
  };

  const openEditPos = (p: Position) => {
    setEditingPos(p);
    setPName(p.name);
    setPAreaId(p.areaId);
    setPLevel(p.level);
    setPosModalOpen(true);
  };

  const handleSavePos = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    organizationService.savePosition({
      id: editingPos?.id,
      name: pName.trim(),
      areaId: pAreaId,
      level: pLevel,
    });
    showToast(editingPos ? 'Cargo actualizado.' : 'Cargo creado.');
    setPosModalOpen(false);
    triggerRefresh();
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'user') organizationService.deleteUser(deleteTarget.id);
    if (deleteTarget.type === 'area') organizationService.deleteArea(deleteTarget.id);
    if (deleteTarget.type === 'pos') organizationService.deletePosition(deleteTarget.id);
    showToast('Registro eliminado correctamente.');
    setDeleteTarget(null);
    triggerRefresh();
  };

  const handleSendReminder = (targetUser: User) => {
    notificationService.sendReminder(
      targetUser.id,
      'Recordatorio de Gestión Humana',
      'Tienes actividades pendientes de evaluación 360° o seguimiento de plan de acción.',
      '/evaluaciones'
    );
    showToast(`Recordatorio enviado a ${targetUser.name}.`);
    triggerRefresh();
  };

  const handleResetDemo = () => {
    resetAllDemoData();
    setConfirmReset(false);
    showToast('Datos de demostración restaurados.');
    triggerRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Administración Organizacional
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Gestión de usuarios, roles, estructura de áreas, cargos y recordatorios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar datos demo</span>
          </button>

          <button
            type="button"
            onClick={
              tab === 'usuarios' ? openNewUser : tab === 'areas' ? openNewArea : openNewPos
            }
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>
              {tab === 'usuarios'
                ? 'Nuevo usuario'
                : tab === 'areas'
                  ? 'Nueva área'
                  : 'Nuevo cargo'}
            </span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('usuarios')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            tab === 'usuarios'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Usuarios ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('areas')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            tab === 'areas'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Áreas ({areas.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('cargos')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            tab === 'cargos'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Cargos ({positions.length})
        </button>
      </div>

      {tab === 'usuarios' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">Nombre</th>
                  <th className="py-3 px-4">Correo</th>
                  <th className="py-3 px-4">Rol</th>
                  <th className="py-3 px-4">Área / Cargo</th>
                  <th className="py-3 px-4">Jefe directo</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => {
                  const area = areas.find((a) => a.id === u.areaId);
                  const pos = positions.find((p) => p.id === u.positionId);
                  const mgr = users.find((m) => m.id === u.managerId);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {u.name}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono-nums text-slate-600 dark:text-slate-400">
                        {u.email}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {u.role === 'GESTION_HUMANA'
                          ? 'Gestión Humana'
                          : u.role === 'JEFE_DIRECTO'
                            ? 'Jefe Directo'
                            : 'Colaborador'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        <div>{area?.name}</div>
                        <div className="text-slate-400 dark:text-slate-500">{pos?.name}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {mgr?.name ?? '—'}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge
                          label={u.active ? 'Activo' : 'Inactivo'}
                          tone={u.active ? 'success' : 'neutral'}
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSendReminder(u)}
                            className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50"
                            title="Enviar recordatorio"
                          >
                            <BellRing className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditUser(u)}
                            className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Editar usuario"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ type: 'user', id: u.id })}
                            className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                            title="Eliminar usuario"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'areas' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {areas.map((a) => {
            const leader = users.find((u) => u.id === a.leaderId);
            const count = users.filter((u) => u.areaId === a.id && u.active).length;
            return (
              <div
                key={a.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {a.name}
                  </h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditArea(a)}
                      className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'area', id: a.id })}
                      className="p-1 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{a.description}</p>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                  <span>Líder: {leader?.name ?? 'Sin asignar'}</span>
                  <span className="font-mono-nums font-semibold text-slate-700 dark:text-slate-300">
                    {count} personas
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'cargos' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Cargo</th>
                <th className="py-3 px-4">Área</th>
                <th className="py-3 px-4">Nivel</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {positions.map((p) => {
                const area = areas.find((a) => a.id === p.areaId);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {p.name}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                      {area?.name ?? '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                      {p.level}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditPos(p)}
                          className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'pos', id: p.id })}
                          className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Usuario */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingUser ? 'Editar usuario' : 'Nuevo usuario'}
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={uName}
                    onChange={(e) => setUName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Correo corporativo *
                  </label>
                  <input
                    type="email"
                    required
                    value={uEmail}
                    onChange={(e) => setUEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Rol
                  </label>
                  <select
                    value={uRole}
                    onChange={(e) => setURole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="COLABORADOR">Colaborador</option>
                    <option value="JEFE_DIRECTO">Jefe Directo</option>
                    <option value="GESTION_HUMANA">Gestión Humana</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Área
                  </label>
                  <select
                    value={uAreaId}
                    onChange={(e) => setUAreaId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Cargo
                  </label>
                  <select
                    value={uPositionId}
                    onChange={(e) => setUPositionId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jefe directo
                  </label>
                  <select
                    value={uManagerId}
                    onChange={(e) => setUManagerId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Sin jefe asignado</option>
                    {users
                      .filter((x) => x.role !== 'COLABORADOR')
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fecha ingreso
                  </label>
                  <input
                    type="date"
                    value={uHireDate}
                    onChange={(e) => setUHireDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Contraseña acceso
                  </label>
                  <input
                    type="text"
                    value={uPassword}
                    onChange={(e) => setUPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={uActive}
                  onChange={(e) => setUActive(e.target.checked)}
                  className="accent-teal-700"
                />
                <span>Usuario activo</span>
              </label>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  Guardar usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Área */}
      {areaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingArea ? 'Editar área' : 'Nueva área'}
              </h3>
              <button
                type="button"
                onClick={() => setAreaModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveArea} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre *
                </label>
                <input
                  type="text"
                  required
                  value={aName}
                  onChange={(e) => setAName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  value={aDesc}
                  onChange={(e) => setADesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Líder
                </label>
                <select
                  value={aLeaderId}
                  onChange={(e) => setALeaderId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="">Sin líder asignado</option>
                  {users
                    .filter((u) => u.role !== 'COLABORADOR')
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setAreaModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm text-white hover:bg-teal-800"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cargo */}
      {posModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingPos ? 'Editar cargo' : 'Nuevo cargo'}
              </h3>
              <button
                type="button"
                onClick={() => setPosModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePos} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre del cargo *
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Área
                </label>
                <select
                  value={pAreaId}
                  onChange={(e) => setPAreaId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nivel
                </label>
                <select
                  value={pLevel}
                  onChange={(e) => setPLevel(e.target.value as Position['level'])}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="Operativo">Operativo</option>
                  <option value="Profesional">Profesional</option>
                  <option value="Liderazgo">Liderazgo</option>
                  <option value="Directivo">Directivo</option>
                </select>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPosModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm text-white hover:bg-teal-800"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Confirmar eliminación"
        description="Esta acción eliminará el registro seleccionado de la organización. ¿Deseas continuar?"
        confirmLabel="Sí, eliminar"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Restaurar datos de ejemplo"
        description="Se restablecerán todos los usuarios, ciclos, evaluaciones, hallazgos y planes de acción a su estado inicial precargado."
        confirmLabel="Sí, restaurar"
        variant="danger"
        onConfirm={handleResetDemo}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
