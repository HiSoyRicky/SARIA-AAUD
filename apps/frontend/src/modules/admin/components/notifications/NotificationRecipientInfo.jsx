import { Info } from 'lucide-react';

export default function NotificationRecipientInfo() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" />

      <div>
        <p className="text-sm font-semibold text-blue-800">¿Cómo funcionan las notificaciones?</p>
        <p className="mt-1 text-xs leading-relaxed text-blue-700/80">
          Los destinatarios activos reciben una copia interna cada vez que se registra una nueva
          incidencia. Puedes desactivar temporalmente un correo sin eliminarlo del sistema.
        </p>
      </div>
    </div>
  );
}
