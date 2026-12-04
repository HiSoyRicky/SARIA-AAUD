function ChoiceCard({ title, desc, icon, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group relative rounded-2xl border p-5 text-left transition-all duration-200',
        active
          ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-400/30'
          : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50/50 hover:shadow-sm',
      ].join(' ')}
    >
      {active && (
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow">
          ✓ Seleccionado
        </span>
      )}

      <div className="flex items-start gap-4">
        <div
          className={[
            'flex h-11 w-11 items-center justify-center rounded-xl transition',
            active
              ? 'bg-blue-600 text-white'
              : 'bg-blue-100 text-blue-700 group-hover:bg-blue-600 group-hover:text-white',
          ].join(' ')}
        >
          {icon}
        </div>

        <div className="flex-1">
          <div className="text-base font-extrabold text-gray-900">{title}</div>
          <div className="mt-1 text-sm text-gray-700">{desc}</div>
        </div>
      </div>
    </button>
  );
}

export default function PrintWizardRoleStep({ localDevice, onSelectRole }) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-gray-700">Selecciona el rol del técnico</p>
      <div className="grid gap-3 md:grid-cols-2">
        <ChoiceCard
          title="Transfiere"
          desc="El técnico está entregando el equipo."
          icon="📤"
          active={localDevice.role === 'transfiere'}
          onClick={() => onSelectRole('transfiere')}
        />
        <ChoiceCard
          title="Recibe"
          desc="El técnico está recibiendo el equipo."
          icon="📥"
          active={localDevice.role === 'recibe'}
          onClick={() => onSelectRole('recibe')}
        />
      </div>
      {!localDevice.role && (
        <p className="text-xs text-red-600">Debes seleccionar un rol para continuar.</p>
      )}
    </div>
  );
}
