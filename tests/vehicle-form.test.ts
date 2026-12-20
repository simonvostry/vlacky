import test from 'node:test';
import assert from 'node:assert/strict';
import { initialVehicle, vehiclePayload } from '../src/components/vehicle-form/state';

test('model and piece saves only send changes from the active edit scope', () => {
  const original = {
    ...initialVehicle(),
    id: 11,
    catalogId: 4,
    catalogImageId: 12,
    isTemplate: true,
    dccAddress: 40,
    epochs: [2, 3],
  };
  const form = { ...original, manufacturer: '  Roco ', epochs: [2, 3], hasSpeaker: true, dccAddress: null };
  assert.deepEqual(vehiclePayload(form, original, 'model', 1), { editMode: 'model', manufacturer: 'Roco' });
  assert.deepEqual(vehiclePayload(form, original, 'piece', 1), {
    editMode: 'piece',
    hasSpeaker: true,
    dccAddress: null,
  });
});
test('new wagons keep the quantity while locomotives always create one piece', () => {
  const form = initialVehicle();
  assert.deepEqual(vehiclePayload(form, undefined, undefined, 4), {
    ...form,
    catalogId: null,
    catalogImageId: null,
    quantity: 4,
  });
  const loco = { ...form, type: 'loco' };
  assert.deepEqual(vehiclePayload(loco, undefined, undefined, 4), {
    ...loco,
    catalogId: null,
    catalogImageId: null,
    quantity: 1,
  });
});
