// App.jsx

import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import AdminRoute from '../modules/admin/AdminRoute';
import LoginPage from '../modules/auth/pages/LoginPage';
import PrivateLayout from '../shared/components/layout/PrivateLayout';
import useAuth from '../shared/hooks/useAuth';
import { getDefaultRoute } from '../shared/utils/accessRoutes';
import { useMaintenance } from './MaintenanceContext.jsx';
import MaintenancePage from './MaintenancePage.jsx';
import NotFoundPage from './NotFoundPage';
import SessionTimeoutManager from './SessionTimeoutManager';

const ForcedPasswordChangePage = lazy(
  () => import('../modules/auth/pages/ForcedPasswordChangePage')
);
const CreateIncidentPage = lazy(() => import('../modules/incidents/pages/CreateIncidentPage'));
const IncidentDetails = lazy(() => import('../modules/incidents/pages/IncidentDetails'));
const IncidentsMonitorPage = lazy(() => import('../modules/incidents/pages/IncidentsMonitorPage'));
const IncidentsPage = lazy(() => import('../modules/incidents/pages/IncidentsPage'));
const ActivityLogsPage = lazy(() => import('../modules/activity/pages/ActivityLogsPage'));
const Dashboard = lazy(() => import('../modules/dashboard/pages/Dashboard'));
const NoAccessPage = lazy(() => import('../shared/components/pages/NoAccessPage'));
const ProfilePage = lazy(() => import('../modules/auth/pages/ProfilePage'));
const InventoryMovementsPage = lazy(
  () => import('../modules/inventory/devices/pages/InventoryMovementsPage')
);
const InventoryPage = lazy(() => import('../modules/inventory/devices/pages/InventoryPage'));
const TonerMovementsPage = lazy(
  () => import('../modules/inventory/toners/pages/TonerMovementsPage')
);
const TonersPage = lazy(() => import('../modules/inventory/toners/pages/TonersPage'));
const WarehousePage = lazy(() => import('../modules/warehouse/pages/WarehousePage'));
const BrandsManager = lazy(() => import('../modules/admin/components/brands/BrandsManager'));
const ClassificationRulesManager = lazy(
  () => import('../modules/admin/components/classificationRules/ClassificationRulesManager')
);
const DepartmentsManager = lazy(
  () => import('../modules/admin/components/departments/DepartmentManager')
);
const DevicesManager = lazy(() => import('../modules/admin/components/devices/DevicesManager'));
const ModelsManager = lazy(() => import('../modules/admin/components/models/ModelsManager'));
const VehicleCatalogManager = lazy(
  () => import('../modules/admin/components/vehicleCatalog/VehicleCatalogManager')
);
const NotificationRecipientsManager = lazy(
  () => import('../modules/admin/components/notifications/NotificationRecipientsManager')
);
const PermissionsManager = lazy(
  () => import('../modules/admin/components/permissions/PermissionsManager')
);
const RolesManager = lazy(() => import('../modules/admin/components/roles/RolesManager'));
const StatusManager = lazy(() => import('../modules/admin/components/status/StatusManager'));
const TonersManager = lazy(() => import('../modules/admin/components/toners/TonersManager'));
const TransferRequestsManager = lazy(
  () => import('../modules/admin/components/transfers/TransferRequestsManager')
);
const CreationRequestsManager = lazy(
  () => import('../modules/admin/components/creationRequests/CreationRequestsManager')
);
const UbicationsManager = lazy(
  () => import('../modules/admin/components/ubications/UbicationsManager')
);
const UsersManager = lazy(() => import('../modules/admin/components/users/UsersManager'));
const WarehouseItemsManager = lazy(
  () => import('../modules/admin/components/warehouseItems/WarehouseItemsManager')
);
const AdminPage = lazy(() => import('../modules/admin/pages/AdminPage'));

function RouteLoadingSkeleton() {
  return (
    <main
      role="status"
      aria-busy="true"
      aria-label="Cargando página"
      className="mx-auto min-h-[60vh] w-full max-w-[1600px] animate-pulse space-y-5 p-4 sm:p-6 motion-reduce:animate-none"
    >
      <span className="sr-only">Cargando página</span>
      <div aria-hidden="true" className="space-y-5">
        <div className="h-8 w-48 rounded bg-slate-200" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-24 rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="h-10 rounded bg-slate-100" />
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-12 rounded bg-slate-100" />
          ))}
        </div>
      </div>
    </main>
  );
}

// Componente para proteger rutas
const PrivateRoute = ({ children, allowedUserTypes, allowForcedPasswordChange = false }) => {
  const { isAuthenticated, userType, loading, mustChangePassword } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Cargando...</div>; // O un spinner
  }

  if (!isAuthenticated) {
    // Si no está autenticado, redirige al login
    return <Navigate to="/login" replace />;
  }

  if (
    mustChangePassword &&
    !allowForcedPasswordChange &&
    location.pathname !== '/cambiar-contraseña'
  ) {
    return <Navigate to="/cambiar-contraseña" replace />;
  }

  if (allowedUserTypes && !allowedUserTypes.includes(userType)) {
    return <Navigate to="/" replace />; // O a una página 403
  }
  return children;
};

const DefaultLandingRedirect = () => {
  const { hasAnyPermission, permissionsLoading } = useAuth();

  if (permissionsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">Cargando permisos...</div>
    );
  }

  return <Navigate to={getDefaultRoute(hasAnyPermission)} replace />;
};

const PermissionRoute = ({ children, permission }) => {
  const { hasPermission } = useAuth();

  if (!hasPermission(permission)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

const AnyPermissionRoute = ({ children, permissions }) => {
  const { hasAnyPermission } = useAuth();

  if (!hasAnyPermission(permissions)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

const EquiposRoute = ({ children }) => {
  const { hasPermission } = useAuth();

  if (hasPermission('inventory_assets.manage_all')) {
    return <Navigate to="/inventario/bienes" replace />;
  }

  return children;
};

function App() {
  const { loading, isAuthenticated } = useAuth();
  const { maintenance, retry } = useMaintenance();

  // Muestra un loader mientras se verifica la autenticación inicial
  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Cargando sistema...</div>;
  }

  // Muestra la pantalla de mantenimiento
  if (maintenance) {
    return <MaintenancePage onRetry={retry} />;
  }

  return (
    <>
      <SessionTimeoutManager />
      <Suspense fallback={<RouteLoadingSkeleton />}>
        <Routes>
          {/* Login público */}
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/cambiar-contraseña"
            element={
              <PrivateRoute
                allowedUserTypes={['trabajador', 'admin', 'tecnico', 'consultor', 'custom']}
                allowForcedPasswordChange
              >
                <ForcedPasswordChangePage />
              </PrivateRoute>
            }
          />

          {/* Incidencias */}
          <Route
            path="/"
            element={
              isAuthenticated ? <DefaultLandingRedirect /> : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/sin-acceso"
            element={
              <PrivateRoute>
                <NoAccessPage />
              </PrivateRoute>
            }
          />

          {/* Ruta pública para ver detalles de incidencia con token */}
          <Route path="/incidencias/view" element={<IncidentDetails />} />

          {/* Página principal de incidencias protegida */}
          <Route
            path="/incidencias"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <AnyPermissionRoute permissions={['incidents.read', 'incidents.create']}>
                  <PrivateLayout>
                    <IncidentsPage />
                  </PrivateLayout>
                </AnyPermissionRoute>
              </PrivateRoute>
            }
          />

          <Route path="/crear-incidencia" element={<CreateIncidentPage />} />

          {/* Ruta para ver detalles de una incidencia */}
          <Route
            path="/incidencias/:id"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <IncidentDetails />
              </PrivateRoute>
            }
          />

          {/* Monitor de incidencias */}
          <Route
            path="/incidencias/monitor"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <PermissionRoute permission="incidents.read">
                  <IncidentsMonitorPage />
                </PermissionRoute>
              </PrivateRoute>
            }
          />

          {/* Página de inventario protegida */}
          <Route
            path="/inventario/equipos"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <AnyPermissionRoute permissions={['inventory.read', 'warehouse_stock.read']}>
                  <EquiposRoute>
                    <PrivateLayout>
                      <InventoryPage />
                    </PrivateLayout>
                  </EquiposRoute>
                </AnyPermissionRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/inventario/bienes"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <AnyPermissionRoute permissions={['inventory.read']}>
                  <PrivateLayout>
                    <InventoryPage scope="bienes" />
                  </PrivateLayout>
                </AnyPermissionRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/inventario/equipos/history"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <PermissionRoute permission="inventory.read">
                  <PrivateLayout>
                    <InventoryMovementsPage />
                  </PrivateLayout>
                </PermissionRoute>
              </PrivateRoute>
            }
          />

          {/* Ruta para ver el inventario de los toners */}
          <Route
            path="/inventario/toners"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <PermissionRoute permission="toners.read">
                  <PrivateLayout>
                    <TonersPage />
                  </PrivateLayout>
                </PermissionRoute>
              </PrivateRoute>
            }
          />

          {/* Ruta para ver el historial del inventario de los toners */}
          <Route
            path="/inventario/toners/history"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <PermissionRoute permission="toner_movements.read">
                  <PrivateLayout>
                    <TonerMovementsPage />
                  </PrivateLayout>
                </PermissionRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/almacen"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <PermissionRoute permission="warehouse_stock.read">
                  <PrivateLayout>
                    <WarehousePage />
                  </PrivateLayout>
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/almacen/historial"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <PermissionRoute permission="warehouse_movements.read">
                  <PrivateLayout>
                    <WarehousePage historyOnly />
                  </PrivateLayout>
                </PermissionRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/perfil"
            element={
              <PrivateRoute>
                <PrivateLayout>
                  <ProfilePage />
                </PrivateLayout>
              </PrivateRoute>
            }
          />

          <Route
            path="/dashboard"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <AnyPermissionRoute
                  permissions={[
                    'incidents.read',
                    'inventory.read',
                    'toners.read',
                    'warehouse_stock.read',
                  ]}
                >
                  <PrivateLayout>
                    <Dashboard />
                  </PrivateLayout>
                </AnyPermissionRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/actividad"
            element={
              <PrivateRoute
                allowedUserTypes={['admin', 'tecnico', 'consultor', 'trabajador', 'custom']}
              >
                <PermissionRoute permission="admin.panel.read">
                  <PermissionRoute permission="users.read">
                    <PrivateLayout>
                      <ActivityLogsPage />
                    </PrivateLayout>
                  </PermissionRoute>
                </PermissionRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <AdminRoute>
                <PrivateLayout>
                  <AdminPage />
                </PrivateLayout>
              </AdminRoute>
            }
          >
            <Route path="devices" element={<DevicesManager />} />
            <Route path="classification-rules" element={<ClassificationRulesManager />} />
            <Route path="users" element={<UsersManager />} />
            <Route path="ubications" element={<UbicationsManager />} />
            <Route path="models" element={<ModelsManager />} />
            <Route path="vehicle-catalog" element={<VehicleCatalogManager />} />
            <Route path="brands" element={<BrandsManager />} />
            <Route path="departments" element={<DepartmentsManager />} />
            <Route path="statuses" element={<StatusManager />} />
            <Route path="toners" element={<TonersManager />} />
            <Route path="warehouse-items" element={<WarehouseItemsManager />} />
            <Route path="permissions" element={<PermissionsManager />} />
            <Route path="roles" element={<RolesManager />} />
            <Route path="notifications" element={<NotificationRecipientsManager />} />
            <Route path="transfers" element={<TransferRequestsManager />} />
            <Route path="creation-requests" element={<CreationRequestsManager />} />
            <Route
              index
              element={
                <div className="flex items-center justify-center h-[40vh]">
                  <span className="text-3xl font-bold text-gray-700">Selecciona una opción</span>
                </div>
              }
            />
          </Route>

          {/* Ruta 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        closeButton
        icon
        toastClassName="!mb-3 !min-h-[4.25rem] !w-[min(26rem,calc(100vw-2rem))] !overflow-hidden !rounded-2xl !border !border-slate-200 !bg-white !px-5 !py-4 !text-base !font-medium !text-slate-800 !shadow-[0_12px_36px_-12px_rgba(15,23,42,0.35)]"
        bodyClassName="!m-0 !px-1 !py-0"
        progressClassName="!h-1 !bg-blue-500"
      />
    </>
  );
}

export default App;
