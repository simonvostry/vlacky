/** Equipment belongs to a physical piece, never its shared artwork/variant. */
export const wagonEquipmentFields = [
  ['magneticCouplerA', 'Magnetické spřáhlo – konec A'],
  ['magneticCouplerB', 'Magnetické spřáhlo – konec B'],
  ['hasTailLights', 'Červená koncová světla'],
  ['hasSoundDecoder', 'Zvukový dekodér'],
  ['hasSpeaker', 'Vestavěný reproduktor'],
] as const;
export const equipmentFields = [...wagonEquipmentFields, ['isWeathered', 'Patinováno']] as const;
export type VehicleEquipment = Record<typeof equipmentFields[number][0], boolean>;

export type EquipmentSymbol = 'coupler' | 'tail' | 'sound' | 'decoder' | 'weather' | 'lights';
export type EquipmentIndicator = { key: EquipmentSymbol; label: string; active: boolean; badge?: string };
export function equipmentIndicators(value: Partial<VehicleEquipment> & { hasLights?: boolean | null }, wagon = true): EquipmentIndicator[] {
  const a = Boolean(value.magneticCouplerA), b = Boolean(value.magneticCouplerB);
  const result: EquipmentIndicator[] = wagon ? [
    { key: 'coupler', label: `Magnetická spřáhla: ${a && b ? 'oba konce' : a || b ? 'jeden konec' : 'Ne'}`, active: a || b, badge: a && b ? '2' : a || b ? '1' : undefined },
    { key: 'tail', label: `Červená koncová světla: ${value.hasTailLights ? 'Ano' : 'Ne'}`, active: Boolean(value.hasTailLights) },
    { key: 'decoder', label: `Zvukový dekodér: ${value.hasSoundDecoder ? 'Ano' : 'Ne'}`, active: Boolean(value.hasSoundDecoder) },
    { key: 'sound', label: `Vestavěný reproduktor: ${value.hasSpeaker ? 'Ano' : 'Ne'}`, active: Boolean(value.hasSpeaker) },
  ] : [];
  result.push({ key: 'weather', label: `Patinováno: ${value.isWeathered ? 'Ano' : 'Ne'}`, active: Boolean(value.isWeathered) });
  if (wagon) result.push({ key: 'lights', label: `Osvětlení: ${value.hasLights ? 'Ano' : 'Ne'}`, active: Boolean(value.hasLights) });
  return result;
}
