import { z } from 'zod';

const id = z.number().int().positive();
export const trainId = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(id);
const text = z
  .string()
  .nullable()
  .transform((value) => value || null)
  .optional();
export const trainFields = z.strictObject({
  kind: z.enum(['passenger', 'freight']).optional(),
  number: text,
  name: text,
  category: text,
  route: text,
  era: text,
  notes: text,
});
export const trainChanges = trainFields.refine((data) => Object.keys(data).length > 0);

export const addition = z
  .strictObject({
    vehicleId: id.optional(),
    variantId: id.optional(),
    quantity: z.number().int().min(1).max(1000).default(1),
    vehicleIds: z.array(id).max(1000).optional(),
    notes: z.string().nullable().optional(),
  })
  .refine((input) => Boolean(input.vehicleId) !== Boolean(input.variantId));
export const removal = z.strictObject({ trainVehicleId: id });
export const modification = z.discriminatedUnion('action', [
  removal.extend({ action: z.literal('move'), direction: z.enum(['up', 'down']) }),
  removal.extend({ action: z.literal('update'), notes: z.string().nullable() }),
]);
export type TrainCommand = z.infer<typeof addition> | z.infer<typeof modification> | z.infer<typeof removal>;
