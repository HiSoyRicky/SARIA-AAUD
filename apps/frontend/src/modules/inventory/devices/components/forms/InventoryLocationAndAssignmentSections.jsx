import { BriefcaseBusiness, MapPinned } from 'lucide-react';
import UbiDepSelector from '../../../../../shared/common/UbiDepSelector';
import { CompactSection, InputField, SelectField } from './InventoryFormControls';
import { ALLOWED_STATUS } from './inventoryFormModel';

export function InventoryLocationSection({
  formData,
  errors,
  isDiscardedStatus,
  canEditLocation,
  canEditDepartment,
  onChange,
  collapsed,
  onToggle,
}) {
  return (
    <CompactSection
      title="Ubicación"
      icon={MapPinned}
      collapsed={collapsed}
      onToggle={onToggle}
    >
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <UbiDepSelector
            id_ubication={formData.id_ubication}
            id_department={formData.id_department}
            onChange={onChange}
            disabled={isDiscardedStatus}
            disabledUbication={!canEditLocation}
            disabledDepartment={!canEditDepartment}
            errors={{
              ubication: errors.id_ubication,
              department: errors.id_department,
            }}
            mode="inventory"
            compact
          />
        </div>
      </div>
      {isDiscardedStatus && (
        <p className="mt-2 text-xs text-slate-500">
          Para estado descartado, ubicación y departamento se limpian automáticamente.
        </p>
      )}
    </CompactSection>
  );
}

export function InventoryAssignmentSection({
  formData,
  errors,
  statuses,
  onChange,
  canEditAssignee,
  canFullEdit,
  collapsed,
  onToggle,
}) {
  return (
    <CompactSection
      title="Estado y asignación"
      icon={BriefcaseBusiness}
      collapsed={collapsed}
      onToggle={onToggle}
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <InputField
          label="Usuario"
          name="user"
          value={formData.user}
          onChange={onChange}
          locked={!canEditAssignee}
        />
        <SelectField
          label="Estado *"
          name="id_status"
          value={formData.id_status}
          onChange={onChange}
          options={statuses
            .filter((status) => ALLOWED_STATUS.has(status.name))
            .map((status) => ({ id: status.id, name: status.name }))}
          error={errors.id_status}
          locked={!canFullEdit}
        />
      </div>
    </CompactSection>
  );
}
