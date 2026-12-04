import { ChevronDown } from 'lucide-react';

export function CompactSection({ title, icon: Icon, children, collapsed, onToggle, action }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50/70">
      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white text-slate-600 shadow-sm">
            <Icon size={15} />
          </span>
          <span className="truncate text-sm font-semibold text-slate-900">{title}</span>
          <ChevronDown
            size={15}
            className={`shrink-0 text-slate-400 transition ${collapsed ? '-rotate-90' : ''}`}
          />
        </button>
        {action}
      </div>
      {!collapsed && <div className="border-t border-slate-200 px-3 py-3">{children}</div>}
    </section>
  );
}

export function InputField({ label, name, value, onChange, error, locked, onToggle }) {
  return (
    <div>
      <div className="mb-1 flex min-h-5 items-center justify-between gap-2">
        <label htmlFor={name} className="block text-xs font-semibold text-slate-700">
          {label}
        </label>
        {locked !== undefined && onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className="shrink-0 text-[11px] font-medium text-blue-600 hover:text-blue-800"
          >
            {locked ? 'Editar' : 'Bloquear'}
          </button>
        )}
      </div>

      <input
        id={name}
        name={name}
        type="text"
        value={value}
        onChange={onChange}
        disabled={!!locked}
        className={`h-9 w-full rounded-lg border px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
          error ? 'border-red-500' : 'border-slate-300'
        } ${locked ? 'cursor-not-allowed bg-slate-100 text-slate-500' : 'bg-white text-slate-900'}`}
      />
      {error && (
        <div className="flex items-start gap-2 mt-1 text-xs text-red-600">
          <span className="mt-[2px] inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-100 text-[11px] font-bold">
            !
          </span>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

export function TextAreaField({ label, name, value, onChange, disabled = false, maxLength }) {
  const currentLength = value?.length ?? 0;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={name} className="text-xs font-semibold text-slate-700">
          {label}
        </label>

        {maxLength && (
          <span className="text-[11px] text-slate-500">
            {currentLength} / {maxLength}
          </span>
        )}
      </div>

      <textarea
        id={name}
        name={name}
        value={value}
        onChange={onChange}
        disabled={disabled}
        maxLength={maxLength}
        rows={3}
        className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
          disabled ? 'cursor-not-allowed bg-slate-100 text-slate-500' : 'bg-white text-slate-900'
        }`}
      />
    </div>
  );
}

export function SelectField({
  label,
  name,
  value,
  onChange,
  options = [],
  disabled = false,
  error,
  locked,
  onToggle,
  belowAction,
}) {
  const finalDisabled = disabled || !!locked;

  return (
    <div>
      <div className="mb-1 flex min-h-5 items-center justify-between gap-2">
        <label htmlFor={name} className="block text-xs font-semibold text-slate-700">
          {label}
        </label>
        {locked !== undefined && onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className="shrink-0 text-[11px] font-medium text-blue-600 hover:text-blue-800"
          >
            {locked ? 'Editar' : 'Bloquear'}
          </button>
        )}
      </div>

      <select
        id={name}
        name={name}
        value={value || ''}
        onChange={onChange}
        disabled={finalDisabled}
        className={`h-9 w-full rounded-lg border px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
          error ? 'border-red-500' : 'border-slate-300'
        } ${
          finalDisabled
            ? 'cursor-not-allowed bg-slate-100 text-slate-500'
            : 'bg-white text-slate-900'
        }`}
      >
        <option value="">Selecciona {label.toLowerCase()}</option>
        {options.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.name}
          </option>
        ))}
      </select>
      {belowAction}

      {error && (
        <div className="flex items-start gap-2 mt-1 text-xs text-red-600">
          <span className="mt-[2px] inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-100 text-[11px] font-bold">
            !
          </span>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

export function RequestCatalogAction({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-1 block text-[11px] font-medium text-blue-700 hover:underline"
    >
      {label}
    </button>
  );
}

export function DateField({ label, name, value, onChange, disabled }) {
  return (
    <div>
      <div className="mb-1 flex min-h-5 items-center">
        <label htmlFor={name} className="block text-xs font-semibold text-slate-700">
          {label}
        </label>
      </div>
      <input
        id={name}
        type="date"
        name={name}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className={`h-9 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
          disabled ? 'cursor-not-allowed bg-slate-100 text-slate-500' : 'bg-white text-slate-900'
        }`}
      />
    </div>
  );
}
