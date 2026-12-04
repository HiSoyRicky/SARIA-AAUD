import { BadgeCheck, Boxes, ClipboardList, Info } from 'lucide-react';
import { CompactSection, DateField, InputField, TextAreaField } from './InventoryFormControls';

export function InventoryClassificationSection({
  selectedRule,
  selectedTypeCode,
  hasSelectedItem,
  errors,
  collapsed,
  onToggle,
}) {
  return (
    <CompactSection
      title="Clasificación patrimonial"
      icon={BadgeCheck}
      collapsed={collapsed}
      onToggle={onToggle}
      action={
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
          <BadgeCheck size={12} />
          Automática
        </span>
      }
    >
      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
        {selectedRule ? (
          <>
            <p className="truncate text-sm font-semibold text-slate-900">
              {selectedRule.label ||
                selectedRule.classification?.description ||
                'Clasificación actual'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedRule.asset_type?.name || selectedTypeCode || 'Tipo no disponible'}{' '}
              ·{' '}
              {selectedRule.extension?.name || selectedRule.extension?.code || 'Sin extensión'}{' '}
              · {selectedRule.administrative_area?.name || 'Sin área asignada'}
            </p>
          </>
        ) : (
          <p className="flex items-center gap-1 text-xs text-slate-500">
            <Info size={13} />
            {hasSelectedItem && selectedTypeCode === 'TECHNOLOGY'
              ? 'Este equipo no tiene regla individual; se registrará dentro de Tecnología.'
              : 'Seleccione primero el tipo de bien y después la clasificación.'}
          </p>
        )}
        {errors.classification && (
          <p className="mt-2 text-xs text-red-600">{errors.classification}</p>
        )}
      </div>
    </CompactSection>
  );
}

export function InventoryTechnicalSection({
  formData,
  errors,
  isTechnology,
  selectedItemOption,
  onChange,
  canFullEdit,
  collapsed,
  onToggle,
}) {
  return (
    <CompactSection
      title="Información técnica"
      icon={Boxes}
      collapsed={collapsed}
      onToggle={onToggle}
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {(isTechnology || Boolean(selectedItemOption?.deviceId)) && (
          <InputField
            label="IP"
            name="ip"
            value={formData.ip}
            onChange={onChange}
            error={errors.ip}
            locked={!canFullEdit}
          />
        )}
        <DateField
          label="Fecha de traslado"
          name="transferDateInput"
          value={formData.transferDateInput}
          onChange={onChange}
          disabled={!canFullEdit}
        />
      </div>
    </CompactSection>
  );
}

export function InventoryAdditionalSection({
  formData,
  onChange,
  canFullEdit,
  collapsed,
  onToggle,
}) {
  return (
    <CompactSection
      title="Información adicional"
      icon={ClipboardList}
      collapsed={collapsed}
      onToggle={onToggle}
    >
      <TextAreaField
        label="Observaciones / ubicación anterior"
        name="observation"
        value={formData.observation}
        onChange={onChange}
        disabled={!canFullEdit}
        maxLength={255}
      />
    </CompactSection>
  );
}
