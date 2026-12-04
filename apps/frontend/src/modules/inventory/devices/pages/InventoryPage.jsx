// InventoryPage.jsx

import {
  AlertTriangle,
  Search,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { useNotifications } from '../../../../app/providers/NotificationContext';
import DeletePrint from '../../../../shared/components/Print/DeviceDeletePrint';
import TransferPrint from '../../../../shared/components/Print/DeviceTransferPrint';
import useAuth from '../../../../shared/hooks/useAuth';
import { exportInventoryToExcel } from '../../../../shared/utils/exportExcel';
import { formatDateToDDMMYYYY } from '../../../../shared/utils/formatDate';
import InventoryFormModal from '../components/forms/InventoryForm';
import InventoryDetailModal from '../components/modals/InventoryDetailModal';
import InventoryDuplicatesModal from '../components/modals/InventoryDuplicatesModal';
import PrintWizardModal from '../components/modals/PrintWizardModal';
import InventoryTable from '../components/tables/InventoryTable';
import { Inventory } from '../services/inventory.api';
import InventoryPageHeader from './InventoryPageHeader';
import PendingTransferRequestsModal from './PendingTransferRequestsModal';
import useInventoryListing from './useInventoryListing';

function InventoryPage({ scope = 'equipos' }) {
  const navigate = useNavigate();
  const { authData, userType, loggedUserName, loggedUserId, hasPermission } = useAuth();

  const canCreateInventory = hasPermission('inventory.create');
  const canRequestInventory = hasPermission('inventory.read') && hasPermission('creation_requests.create');
  const {
    search,
    setSearch,
    debouncedSearch,
    inventoryPage,
    setInventoryPage,
    inventoryLimit,
    setInventoryLimit,
    inventoryMeta,
    inventoryFilters,
    setInventoryFilters,
    departments,
    administrativeAreas,
    filterOptions,
    devices,
    setDevices,
    inventoryLoading,
    loadDevices,
  } = useInventoryListing();
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [showInventoryForm, setShowInventoryForm] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const printRef = useRef();
  const { addNotification } = useNotifications();
  const [printType, setPrintType] = useState('transfer');

  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [deviceToPrint, setDeviceToPrint] = useState(null);

  const [pendingPrint, setPendingPrint] = useState(false);

  const [selectedItem, setSelectedItem] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showDuplicatesModal, setShowDuplicatesModal] = useState(false);
  const [pendingTransfers, setPendingTransfers] = useState([]);
  const [pendingTransfersLoading, setPendingTransfersLoading] = useState(false);
  const [showPendingTransfers, setShowPendingTransfers] = useState(false);
  const [inventoryMetrics, setInventoryMetrics] = useState({
    total: 0,
    active: 0,
    warning: 0,
    locations: 0,
  });

  const canTrackPendingTransfers = hasPermission('inventory_transfers.read_own');
  const canCreateTransfers = hasPermission('inventory_transfers.create');

  const loadPendingTransfers = useCallback(async () => {
    if (!canTrackPendingTransfers) {
      setPendingTransfers([]);
      return;
    }

    try {
      setPendingTransfersLoading(true);
      const response = await Inventory.fetchMyTransferRequests({
        status: 'PENDING',
      });
      setPendingTransfers(Array.isArray(response?.data) ? response.data : []);
    } catch (error) {
      console.error('Error cargando traslados pendientes:', error);
      addNotification('No se pudieron cargar los traslados pendientes', 'error');
    } finally {
      setPendingTransfersLoading(false);
    }
  }, [addNotification, canTrackPendingTransfers]);

  const openPrintModal = (device) => {
    if (!device) return;

    setDeviceToPrint({
      ...device,
      role: device.role || 'recibe',
      userName: loggedUserName,
      technicianName: loggedUserName,
      userTransfiere: device.userTransfiere || '',
      userRecibe: device.userRecibe || '',
      ubication_destino_id: device.ubication_destino_id || null,
      department_destino_id: device.department_destino_id || null,
      ubication_destino_name: device.ubication_destino_name || '',
      department_destino_name: device.department_destino_name || '',
      administrative_area_destino_id: device.id_administrative_area || null,
      administrative_area_destino_name: device.administrative_area_name || '',
    });

    setPrintModalOpen(true);
  };

  useEffect(() => {
    void loadPendingTransfers();
  }, [loadPendingTransfers]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: printType === 'transfer' ? 'Traslado de dispositivo' : 'Descarte de dispositivo',
    onAfterPrint: () => {
      setSelectedDevice(null);
      setPrintType('transfer');
    },
  });

  useEffect(() => {
    if (!pendingPrint) return;
    if (!selectedDevice) return;

    handlePrint();
    setPendingPrint(false);
  }, [pendingPrint, selectedDevice, handlePrint]);

  const editDevice = (device) => {
    setEditingDevice(device);
  };

  const editDeviceConfirm = async (updatedData) => {
    try {
      await Inventory.updateDevice(editingDevice.id, updatedData);

      // Mantiene la búsqueda y los filtros activos tras guardar los cambios.
      await loadDevices(debouncedSearch);

      setEditingDevice(null);

      addNotification('Dispositivo actualizado con éxito ✅', 'success');
    } catch (error) {
      console.error('Error al actualizar dispositivo:', error);
      addNotification(
        error.response?.data?.message || 'Error al actualizar dispositivo ❌',
        'error'
      );
    }
  };

  const handleAddDevice = async (formData) => {
    const confirmation = canCreateInventory
      ? '¿Estás seguro de que deseas agregar este dispositivo?'
      : '¿Enviar esta propuesta de activo al administrador para revisión?';
    if (window.confirm(confirmation)) {
      setShowInventoryForm(false);
      try {
        if (!canCreateInventory) {
          await Inventory.requestCreation('INVENTORY', formData);
          toast.success('Solicitud enviada al administrador para revisión');
          return;
        }
        const result = await Inventory.addDevice(formData);
        const createdInventory = result?.inventory || result;
        setDevices((currentDevices) => [...currentDevices, createdInventory]);
        toast.success('Dispositivo agregado con éxito');
      } catch (error) {
        console.error('Error al agregar dispositivo:', error);
        toast.error(error.response?.data?.message || 'Error al enviar la solicitud');
      }
    }
  };

  const handleExportDevices = async () => {
    const response = await Inventory.fetchDevices(search, {
      ubication: inventoryFilters.ubication_name,
      department: inventoryFilters.department_name,
      administrative_area: inventoryFilters.administrative_area_name,
      user: inventoryFilters.user,
      device: inventoryFilters.device_name,
      brand: inventoryFilters.brand_name,
      model: inventoryFilters.model_name,
      status: inventoryFilters.status_name,
    });
    const dataToExport = Array.isArray(response) ? response : response?.data || [];
    await exportInventoryToExcel(dataToExport);
  };

  const handleSummaryChange = useCallback((summary) => {
    setInventoryMetrics((prev) => {
      if (
        prev.total === summary.total &&
        prev.active === summary.active &&
        prev.warning === summary.warning &&
        prev.locations === summary.locations
      ) {
        return prev;
      }

      return summary;
    });
  }, []);

  const filteredDevices = devices;

  return (
    <div className="w-full space-y-5">
      <InventoryPageHeader
        scope={scope}
        userType={userType}
        canTrackPendingTransfers={canTrackPendingTransfers}
        pendingTransfersLoading={pendingTransfersLoading}
        pendingTransfersCount={pendingTransfers.length}
        canCreateInventory={canCreateInventory}
        canRequestInventory={canRequestInventory}
        inventoryMetrics={inventoryMetrics}
        onShowPendingTransfers={() => setShowPendingTransfers(true)}
        onExport={handleExportDevices}
        onShowHistory={() => navigate('/inventario/equipos/history')}
        onAddInventory={() => setShowInventoryForm(true)}
      />

      <PrintWizardModal
        open={printModalOpen}
        allowTransfer={canCreateTransfers}
        device={deviceToPrint}
        departments={departments}
        administrativeAreas={administrativeAreas}
        authData={authData}
        onClose={() => setPrintModalOpen(false)}
        onPrint={async ({ docType, payload }) => {
          try {
            if (docType === 'delete') {
              await Inventory.updateDevice(payload.id, { observation: payload.observation });
              await loadDevices(debouncedSearch);
            }

            setPrintType(docType);

            if (docType === 'transfer') {
              await Inventory.createTransferRequest({
                item_id: payload.id,
                snapshot: payload,
                requester_id: loggedUserId,
              });
              await loadPendingTransfers();
              addNotification('Solicitud de traslado enviada a aprobación ✅', 'success');
            }

            setSelectedDevice(payload);
            setPrintModalOpen(false);
            setPendingPrint(true);
          } catch (error) {
            addNotification(
              error.response?.data?.message ||
                (docType === 'delete'
                  ? 'No se pudo guardar la observación del descarte ❌'
                  : 'No se pudo registrar la solicitud de traslado ❌'),
              'error'
            );
            throw error;
          }
        }}
      />

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Listado de activos</h2>
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row lg:max-w-3xl lg:justify-end">
            {(inventoryMeta.stats?.duplicateTags?.length > 0 ||
              inventoryMeta.stats?.duplicateSeries?.length > 0) && (
              <button
                type="button"
                onClick={() => setShowDuplicatesModal(true)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 text-sm font-semibold text-red-800 hover:bg-red-100"
              >
                <AlertTriangle size={16} />
                Revisar duplicados
                <span className="rounded-full bg-red-700 px-2 py-0.5 text-xs text-white">
                  {(inventoryMeta.stats.duplicateTags?.length || 0) +
                    (inventoryMeta.stats.duplicateSeries?.length || 0)}
                </span>
              </button>
            )}
            <div className="relative w-full lg:max-w-xl">
              <Search
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Buscar por marbete, serie, nombre, IP u observación"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

          </div>
        </div>

        <InventoryTable
          inventory={filteredDevices}
          loading={inventoryLoading}
          scope={scope}
          onPrint={(device) => openPrintModal(device)}
          onEdit={editDevice}
          authData={authData}
          search={search}
          onSummaryChange={handleSummaryChange}
          serverPagination
          currentPage={inventoryPage}
          totalPages={inventoryMeta.totalPages}
          serverTotal={inventoryMeta.total}
          serverSummary={inventoryMeta.stats}
          pageSize={inventoryLimit}
          onPageChange={setInventoryPage}
          onPageSizeChange={(size) => {
            setInventoryLimit(size);
            setInventoryPage(1);
          }}
          serverFilters={inventoryFilters}
          onFiltersChange={(nextFilters) => {
            setInventoryFilters(nextFilters);
            setInventoryPage(1);
          }}
          filterOptions={filterOptions}
          onView={(item) => {
            setSelectedItem(item);
            setShowDetailModal(true);
          }}
        />
      </section>

      <InventoryDetailModal
        isOpen={showDetailModal}
        item={selectedItem}
        onClose={() => {
          setShowDetailModal(false);
          setSelectedItem(null);
        }}
      />

      <InventoryDuplicatesModal
        open={showDuplicatesModal}
        onClose={() => setShowDuplicatesModal(false)}
        onSearchGroup={(value) => {
          setSearch(value);
          setInventoryPage(1);
          setShowDuplicatesModal(false);
        }}
        duplicateTags={inventoryMeta.stats?.duplicateTags || []}
        duplicateSeries={inventoryMeta.stats?.duplicateSeries || []}
      />

      <PendingTransferRequestsModal
        open={showPendingTransfers}
        requests={pendingTransfers}
        loading={pendingTransfersLoading}
        onRefresh={loadPendingTransfers}
        onClose={() => setShowPendingTransfers(false)}
      />

      {/* Modal para editar equipo */}
      {editingDevice && (
        <InventoryFormModal
          initialData={editingDevice}
          onCancel={() => setEditingDevice(null)}
          onSubmit={(data) => editDeviceConfirm(data)}
        />
      )}

      {/* Modal para agregar nuevo equipo */}
      {showInventoryForm && (
        <InventoryFormModal
          initialData={{}}
          onCancel={() => setShowInventoryForm(false)}
          onSubmit={(data) => handleAddDevice(data)}
        />
      )}

      {selectedDevice && (
        <div style={{ display: 'none' }}>
          {printType === 'transfer' ? (
            <TransferPrint
              ref={printRef}
              device={{
                ...selectedDevice,
                ubication_destino_name: selectedDevice.ubication_destino_name || '',
                department_destino_name: selectedDevice.department_destino_name || '',
              }}
              setDevice={setSelectedDevice}
              departments={departments || []}
              fecha={formatDateToDDMMYYYY(new Date(), '-')}
            />
          ) : (
            <DeletePrint
              ref={printRef}
              device={selectedDevice}
              fecha={formatDateToDDMMYYYY(new Date(), '-')}
              userName={loggedUserName}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default InventoryPage;
