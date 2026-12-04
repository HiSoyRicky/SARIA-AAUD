function DocTypeCard({ title, desc, icon, active, variant = 'blue', onClick }) {
  const activeClasses =
    variant === 'blue'
      ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-400/30'
      : 'border-red-500 bg-red-50 shadow-md ring-2 ring-red-400/30';

  const hoverClasses =
    variant === 'blue'
      ? 'hover:border-blue-300 hover:bg-blue-50/50'
      : 'hover:border-red-300 hover:bg-red-50/50';

  let iconClasses;

  if (variant === 'blue') {
    iconClasses = active
      ? 'bg-blue-600 text-white'
      : 'bg-blue-100 text-blue-700 group-hover:bg-blue-600 group-hover:text-white';
  } else {
    iconClasses = active
      ? 'bg-red-600 text-white'
      : 'bg-red-100 text-red-700 group-hover:bg-red-600 group-hover:text-white';
  }

  let statusClasses;

  if (!active) {
    statusClasses = 'bg-gray-100 text-gray-700';
  } else if (variant === 'blue') {
    statusClasses = 'bg-blue-100 text-blue-800';
  } else {
    statusClasses = 'bg-red-100 text-red-800';
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group relative overflow-hidden rounded-2xl border p-5 text-left transition-all duration-200',
        active ? activeClasses : `border-gray-200 bg-white ${hoverClasses} hover:shadow-sm`,
      ].join(' ')}
    >
      {active && (
        <span
          className={[
            'absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white shadow',
            variant === 'blue' ? 'bg-blue-600' : 'bg-red-600',
          ].join(' ')}
        >
          ✓ Seleccionado
        </span>
      )}

      <div className="flex items-start gap-4">
        <div
          className={[
            'flex h-11 w-11 items-center justify-center rounded-xl transition',
            iconClasses,
          ].join(' ')}
        >
          {icon}
        </div>

        <div className="flex-1">
          <div className="text-base font-extrabold text-gray-900">{title}</div>
          <div className="mt-1 text-sm text-gray-700">{desc}</div>

          <div
            className={[
              'mt-4 inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold',
              statusClasses,
            ].join(' ')}
          >
            {active ? 'Seleccionado' : 'Selecciona para continuar'}
          </div>
        </div>
      </div>
    </button>
  );
}

export default function PrintWizardTypeStep({ allowTransfer, docType, onSelect }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {allowTransfer && (
        <DocTypeCard
          title="Traslado"
          desc="Genera documento de traslado y define destino y rol del técnico."
          icon="🔄"
          active={docType === 'transfer'}
          variant="blue"
          onClick={() => onSelect('transfer')}
        />
      )}
      <DocTypeCard
        title="Descarte"
        desc="Genera documento de descarte del equipo seleccionado."
        icon="🗑️"
        active={docType === 'delete'}
        variant="red"
        onClick={() => onSelect('delete')}
      />
    </div>
  );
}
