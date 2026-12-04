import UbiDepSelector from '../../../../../shared/common/UbiDepSelector';

export default function PrintWizardDestinationStep({
  localDevice,
  departments,
  administrativeAreas,
  isInformaticsDestination,
  setLocalDevice,
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 p-4 bg-white border rounded-2xl">
        <div className="flex items-center justify-center w-10 h-10 text-indigo-700 bg-indigo-100 rounded-xl">
          📍
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold text-gray-900">Destino</p>
          <p className="mt-1 text-xs text-gray-600">
            Selecciona la ubicación y el departamento a donde se trasladará el equipo.
          </p>

          <div className="mt-3">
            <UbiDepSelector
              id_ubication={localDevice.ubication_destino_id}
              id_department={localDevice.department_destino_id}
              departments={departments || []}
              onChange={({
                id_ubication,
                id_department,
                ubication_name,
                department_name,
              }) => {
                setLocalDevice((prev) => ({
                  ...prev,
                  ubication_destino_id: id_ubication,
                  department_destino_id: id_department,
                  ubication_destino_name: ubication_name,
                  department_destino_name: department_name,
                }));
              }}
            />
          </div>

          <div className="mt-4">
            <label
              htmlFor="administrativeAreaDestino"
              className="block mb-1 text-sm font-medium text-gray-700"
            >
              Área administradora destino
            </label>
            <select
              id="administrativeAreaDestino"
              value={localDevice.administrative_area_destino_id || ''}
              onChange={(event) => {
                const area = administrativeAreas.find(
                  (item) => String(item.id) === event.target.value
                );
                setLocalDevice((prev) => ({
                  ...prev,
                  administrative_area_destino_id: area?.id || null,
                  administrative_area_destino_name: area?.name || '',
                }));
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Sin cambio</option>
              {administrativeAreas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </div>

          {!isInformaticsDestination ? (
            <div className="mt-4">
              <label
                htmlFor="userRecibe"
                className="block mb-1 text-sm font-medium text-gray-700"
              >
                Usuario asignado
              </label>
              <input
                id="userRecibe"
                type="text"
                value={localDevice.userRecibe || ''}
                onChange={(event) => {
                  const value = event.target.value;
                  setLocalDevice((prev) => ({
                    ...prev,
                    userRecibe: value,
                  }));
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:border-indigo-500 focus:outline-none"
                placeholder="Nombre completo de la persona que recibirá el equipo"
              />
              <p className="mt-1 text-xs text-gray-500">
                Este dato se guarda en el traslado y queda visible en el historial.
              </p>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              Este destino queda como disponible y no requiere asignar un usuario.
            </div>
          )}

          {(!localDevice.ubication_destino_id || !localDevice.department_destino_id) && (
            <p className="mt-2 text-xs text-red-600">
              Selecciona ubicación y departamento para continuar.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
