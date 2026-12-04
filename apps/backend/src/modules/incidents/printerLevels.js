import { prisma } from '../../config/prisma.js';
import AppError from '../../common/utils/AppError.js';
import { readPrinterSupplies } from './printerSnmp.js';
import { isPrivatePrinterIp } from './incidentDescription.js';

export { isPrivatePrinterIp };

const cache = new Map();
function positive(value) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) throw new AppError('Selección de impresora inválida', 400);
  return number;
}
function selection(query, { requireModel = true } = {}) {
  return {
    id_ubication: positive(query.id_ubication),
    id_department: positive(query.id_department),
    ...((requireModel || query.id_printer_model !== undefined) && { id_printer_model: positive(query.id_printer_model) }),
  };
}
function whereFor({ id_ubication, id_department, id_printer_model }) {
  return { ...(id_printer_model !== undefined && { id_model: id_printer_model }), device: { name: 'Impresora' }, inventory: { is: { id_ubication, id_department } } };
}
function itemWhereFor({ id_ubication, id_department, id_printer_model }) {
  return {
    ...(id_printer_model !== undefined && { id_model: id_printer_model }),
    device: { name: 'Impresora' },
    item: { is: { id_ubication, id_department } },
  };
}
function printerReference(value) {
  const text = String(value ?? '');
  const itemMatch = /^item:(\d+)$/.exec(text);
  if (itemMatch) return { source: 'item', id: positive(itemMatch[1]) };
  const legacyMatch = /^legacy:(\d+)$/.exec(text);
  if (legacyMatch) return { source: 'legacy', id: positive(legacyMatch[1]) };
  return { source: 'legacy', id: positive(value) };
}
const LEXMARK_CARTRIDGE_COLORS = {
  'BLACK CARTRIDGE': 'BLACK',
  'CYAN CARTRIDGE': 'CYAN',
  'MAGENTA CARTRIDGE': 'MAGENTA',
  'YELLOW CARTRIDGE': 'YELLOW',
};
export async function listPhysicalPrinters(query, db = prisma) {
  const selected = selection(query, { requireModel: false });
  const [legacyRecords, itemRecords] = await Promise.all([
    db.inventory_devices.findMany({
      where: whereFor(selected),
      select: {
        id: true,
        id_model: true,
        ip: true,
        inventory: { select: { id: true, tag: true, description: true } },
        brand: { select: { name: true } },
        model: { select: { name: true } },
      },
      orderBy: { id: 'asc' },
    }),
    db.inventory_item_devices.findMany({
      where: itemWhereFor(selected),
      select: {
        id: true,
        id_model: true,
        ip: true,
        item: {
          select: {
            tag: true,
            description: true,
            legacy_inventory_map: { select: { bd_inventory_id: true } },
          },
        },
        brand: { select: { name: true } },
        model: { select: { name: true } },
      },
      orderBy: { id: 'asc' },
    }),
  ]);

  const legacyByInventoryId = new Map(
    legacyRecords.map((record) => [record.inventory?.id, record])
  );
  const mergedLegacyIds = new Set();
  const mapPrinter = (record, legacy = null) => {
    const central = record.item ? record : null;
    const ip = central ? central.ip : record.ip;
    return {
      ...(!central || legacy ? { id: legacy?.id ?? record.id } : {}),
      ...(central && { id_item_device: central.id }),
      id_printer_model: central?.id_model ?? legacy?.id_model ?? record.id_model,
      tag: central?.item?.tag ?? legacy?.inventory?.tag ?? record.inventory?.tag,
      description: central?.item?.description || legacy?.inventory?.description || record.inventory?.description || null,
      brand: central?.brand?.name || legacy?.brand?.name || record.brand?.name || null,
      model: central?.model?.name || legacy?.model?.name || record.model?.name || null,
      available: isPrivatePrinterIp(String(ip || '').trim()),
    };
  };

  const centralPrinters = itemRecords.map((record) => {
    const legacyId = record.item?.legacy_inventory_map?.bd_inventory_id;
    const legacy = legacyId == null ? null : legacyByInventoryId.get(legacyId) || null;
    if (legacy) mergedLegacyIds.add(legacy.id);
    return mapPrinter(record, legacy);
  });
  const legacyPrinters = legacyRecords
    .filter((record) => !mergedLegacyIds.has(record.id))
    .map((record) => mapPrinter(record));

  return [...legacyPrinters, ...centralPrinters];
}
export async function getPrinterLevels(id, query, { db = prisma, read = readPrinterSupplies } = {}) {
  const selected = selection(query);
  const reference = printerReference(id);
  const printer = reference.source === 'item'
    ? await db.inventory_item_devices.findFirst({
      where: { ...itemWhereFor(selected), id: reference.id },
      select: { id: true, ip: true, brand: { select: { name: true } }, model: { select: { toners: { select: { toner_model: true, color: true } } } } },
    })
    : await db.inventory_devices.findFirst({
      where: { ...whereFor(selected), id: reference.id },
      select: { id: true, ip: true, brand: { select: { name: true } }, model: { select: { toners: { select: { toner_model: true, color: true } } } } },
    });
  if (!printer) throw new AppError('Impresora no encontrada en la ubicación seleccionada', 404);
  const checked_at = new Date().toISOString();
  const ip = String(printer.ip || '').trim();
  if (!isPrivatePrinterIp(ip)) return { status: 'unavailable', checked_at, supplies: [] };
  const key = `${reference.source}:${printer.id}:${ip}`; const existing = cache.get(key);
  if (existing && existing.until > Date.now()) return existing.promise;
  const promise = (async () => {
    try {
      const supplies = await read(ip);
      const colors = new Map(printer.model.toners.filter((item) => item.toner_model).map((item) => [item.toner_model.trim().toUpperCase(), item.color]));
      const isLexmark = printer.brand?.name?.trim().toUpperCase() === 'LEXMARK';
      return { status: 'ok', checked_at, supplies: supplies.map((s) => {
        const label = s.model.trim().toUpperCase();
        return { ...s, color: colors.get(label) || (isLexmark ? LEXMARK_CARTRIDGE_COLORS[label] : null) || null };
      }) };
    } catch { return { status: 'unavailable', checked_at, supplies: [] }; }
  })();
  if (cache.size >= 100) cache.delete(cache.keys().next().value);
  cache.set(key, { until: Date.now() + 60_000, promise });
  return promise;
}
