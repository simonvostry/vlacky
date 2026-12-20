import { allowsVehicleEditField, type WagonEditMode } from '@/lib/vehicle-edit-fields';
export type Vehicle = {
  id?: number;
  description?: string | null;
  referenceNotes?: string | null;
  wagonVariantId?: number | null;
  magneticCouplerA?: boolean;
  magneticCouplerB?: boolean;
  hasTailLights?: boolean;
  hasSoundDecoder?: boolean;
  hasSpeaker?: boolean;
  isWeathered?: boolean;
  hasLights?: boolean | null;
  runningNumber?: string;
  isTemplate?: boolean;
  designation: string;
  operator: string;
  type: string;
  wagonKind?: string;
  classType: string;
  imagePath: string;
  imageWidth: number | null;
  imageHeight: number | null;
  manufacturer: string;
  catalogNumber: string;
  lengthOverBuffersMm?: number | null;
  epochs?: number[];
  epochNotes?: string | null;
  dccAddress: number | null;
  notes: string;
  catalogId?: number | null;
  catalogImageId?: number | null;
};

const defaults: Vehicle = {
  magneticCouplerA: false,
  magneticCouplerB: false,
  hasTailLights: false,
  hasSoundDecoder: false,
  hasSpeaker: false,
  isWeathered: false,
  hasLights: false,
  designation: '',
  isTemplate: false,
  operator: '',
  type: 'wagon',
  wagonKind: 'passenger',
  classType: '',
  imagePath: '',
  imageWidth: 264,
  imageHeight: 41,
  manufacturer: '',
  catalogNumber: '',
  lengthOverBuffersMm: null,
  epochs: [],
  epochNotes: null,
  description: null,
  referenceNotes: null,
  dccAddress: null,
  notes: '',
};

export type CatalogReferenceOption = { id: number; label: string; images: { id: number; label: string }[] };

export function initialVehicle(vehicle?: Vehicle): Vehicle {
  return { ...defaults, ...vehicle, hasLights: vehicle?.hasLights ?? false };
}
export function vehiclePayload(
  form: Vehicle,
  original: Vehicle | undefined,
  mode: WagonEditMode | undefined,
  quantity: number,
) {
  const normalize = (value: Vehicle) => ({
    ...value,
    manufacturer: value.manufacturer.trim(),
    dccAddress: value.dccAddress || null,
    imageWidth: value.imageWidth || null,
    imageHeight: value.imageHeight || null,
    catalogId: value.catalogId || null,
    catalogImageId: value.catalogImageId || null,
  });
  const current = normalize(form);

  if (!original?.id) return { ...current, quantity: form.type === 'wagon' ? quantity : 1 };
  const initial = normalize(initialVehicle(original));
  // Saving equipment from an older open form must not undo newer shared
  // details. Send only fields the user actually changed on edit.
  const changes = Object.fromEntries(
    Object.entries(current).filter(
      ([key, value]) =>
        (!mode || allowsVehicleEditField(mode, key)) &&
        JSON.stringify(value) !== JSON.stringify(initial[key as keyof typeof initial]),
    ),
  );
  return mode ? { ...changes, editMode: mode } : changes;
}
export type Fields = {
  form: Vehicle;
  set: <K extends keyof Vehicle>(key: K, value: Vehicle[K]) => void;
  setForm: React.Dispatch<React.SetStateAction<Vehicle>>;
};
