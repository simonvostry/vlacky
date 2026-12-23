import { selectPieces, adjacentPosition } from './train-composition';
import { db, schema, withWriteTransaction } from '@/db';
import { assembleDecoderRecords } from './decoder-records';
import { and, eq, inArray } from 'drizzle-orm';
import type { z } from 'zod';
import type { trainFields, TrainCommand } from './train-input';
import { CollectionError } from './wagon-storage';

const { trains } = schema;
type Fields = z.infer<typeof trainFields>;
export async function listTrains() {
  return await db.select().from(trains).orderBy(trains.category, trains.number).all();
}
export async function getTrain(id: number) {
  return await db.select().from(trains).where(eq(trains.id, id)).get();
}
export async function createTrain(fields: Fields) {
  return await db.insert(trains).values(fields).returning().get();
}
export async function updateTrain(id: number, fields: Fields) {
  return await db.update(trains).set(fields).where(eq(trains.id, id)).returning().get();
}
export async function deleteTrain(id: number) {
  const row = await db.delete(trains).where(eq(trains.id, id)).returning({ id: trains.id }).get();
  return row && { ok: true };
}
export async function changeComposition(trainId: number, body: TrainCommand) {
  return await withWriteTransaction(async (tx) => {
    if (!(await tx.execute({ sql: 'SELECT id FROM trains WHERE id = ?', args: [trainId] })).rows.length)
      throw new CollectionError('Souprava nenalezena.', 404);
    if (!('trainVehicleId' in body)) {
      const input = body;
      const available = (
        await tx.execute({
          sql: `SELECT id FROM vehicles WHERE ${input.variantId ? 'wagon_variant_id' : 'id'} = ? AND id NOT IN (SELECT vehicle_id FROM train_vehicles WHERE train_id = ?) ORDER BY id`,
          args: [input.variantId ?? input.vehicleId!, trainId],
        })
      ).rows.map((r) => Number(r.id));
      const ids = selectPieces(available, input.quantity, input.vehicleIds);
      if (!ids)
        throw new CollectionError(
          'Není dost volných kusů. Stejný kus může být v této soupravě jen jednou.',
          409,
        );
      let position = Number(
        (
          await tx.execute({
            sql: 'SELECT coalesce(max(position),0) AS position FROM train_vehicles WHERE train_id = ?',
            args: [trainId],
          })
        ).rows[0].position,
      );
      const additions = ids.map((id) => ({
        trainId,
        vehicleId: id,
        position: ++position,
        notes: input.notes ?? null,
      }));
      const rows = await tx.batch(
        additions.map((row) => ({
          sql: 'INSERT INTO train_vehicles (train_id,vehicle_id,position,notes) VALUES (?,?,?,?) RETURNING id',
          args: [row.trainId, row.vehicleId, row.position, row.notes],
        })),
      );
      const added = additions.map((row, index) => ({ id: Number(rows[index].rows[0].id), ...row }));
      return input.variantId ? { added } : added[0];
    }
    const row = (
      await tx.execute({
        sql: 'SELECT id,position FROM train_vehicles WHERE id = ? AND train_id = ?',
        args: [body.trainVehicleId, trainId],
      })
    ).rows[0];
    if (!row) throw new CollectionError('Vozidlo v soupravě nenalezeno.', 404);
    if (!('action' in body)) {
      await tx.execute({ sql: 'DELETE FROM train_vehicles WHERE id = ?', args: [body.trainVehicleId] });
      await tx.execute({
        sql: 'UPDATE train_vehicles SET position = position - 1 WHERE train_id = ? AND position > ?',
        args: [trainId, row.position],
      });
    } else if (body.action === 'move') {
      const position = adjacentPosition(Number(row.position), body.direction);
      const other = (
        await tx.execute({
          sql: 'SELECT id FROM train_vehicles WHERE train_id = ? AND position = ?',
          args: [trainId, position],
        })
      ).rows[0];
      if (!other) throw new CollectionError('Vozidlo již je na kraji soupravy.');
      await tx.execute({
        sql: 'UPDATE train_vehicles SET position = CASE id WHEN ? THEN ? ELSE ? END WHERE id IN (?,?)',
        args: [row.id, position, row.position, row.id, other.id],
      });
    } else {
      await tx.execute({
        sql: 'UPDATE train_vehicles SET notes = ? WHERE id = ?',
        args: [body.notes ?? null, row.id],
      });
    }
    return { ok: true };
  });
}

export async function trainDecoders(trainId: number | null, mode: 'panel' | 'manager' = 'panel') {
  const { vehicleDecoders: d, decoderFunctions: f, trainVehicles: t } = schema;
  // A null ID loads panel data for every composition in two queries.
  const members = db
    .select({ id: t.vehicleId })
    .from(t)
    .where(trainId === null ? undefined : eq(t.trainId, trainId));
  const functionVehicles =
    mode === 'panel'
      ? members
      : db
          .select({ id: schema.vehicles.id })
          .from(schema.vehicles)
          .where(and(inArray(schema.vehicles.id, members), eq(schema.vehicles.hasSpeaker, true)));
  const [decoders, functions] = await Promise.all([
    db
      .select({ id: d.id, name: d.name, address: d.address, vehicleId: d.vehicleId })
      .from(d)
      .where(inArray(d.vehicleId, members))
      .orderBy(d.sortOrder)
      .all(),
    db.select().from(f).where(inArray(f.vehicleId, functionVehicles)).orderBy(f.functionNumber).all(),
  ]);
  return assembleDecoderRecords(decoders, functions);
}
export async function trainOverview() {
  const allTrainVehicles = await db
    .select({
      trainId: schema.trainVehicles.trainId,
      position: schema.trainVehicles.position,
      notes: schema.trainVehicles.notes,
      vehicle: {
        id: schema.vehicles.id,
        designation: schema.vehicles.designation,
        operator: schema.vehicles.operator,
        type: schema.vehicles.type,
        wagonKind: schema.vehicles.wagonKind,
        classType: schema.vehicles.classType,
        imagePath: schema.vehicles.imagePath,
        imageWidth: schema.vehicles.imageWidth,
        imageHeight: schema.vehicles.imageHeight,
        lengthOverBuffersMm: schema.vehicles.lengthOverBuffersMm,
        manufacturer: schema.vehicles.manufacturer,
        magneticCouplerA: schema.vehicles.magneticCouplerA,
        magneticCouplerB: schema.vehicles.magneticCouplerB,
        hasTailLights: schema.vehicles.hasTailLights,
        hasLights: schema.vehicles.hasLights,
        hasSoundDecoder: schema.vehicles.hasSoundDecoder,
        hasSpeaker: schema.vehicles.hasSpeaker,
        isWeathered: schema.vehicles.isWeathered,

        catalogNumber: schema.vehicles.catalogNumber,
        dccAddress: schema.vehicles.dccAddress,
      },
    })
    .from(schema.trainVehicles)
    .innerJoin(schema.vehicles, eq(schema.trainVehicles.vehicleId, schema.vehicles.id))
    .orderBy(schema.trainVehicles.position)
    .all();

  const vehiclesByTrain = new Map<number, typeof allTrainVehicles>();
  for (const tv of allTrainVehicles) {
    const existing = vehiclesByTrain.get(tv.trainId) || [];
    existing.push(tv);
    vehiclesByTrain.set(tv.trainId, existing);
  }

  return vehiclesByTrain;
}
export async function trainMembers(trainId: number) {
  return await db
    .select({
      tvId: schema.trainVehicles.id,
      position: schema.trainVehicles.position,
      notes: schema.trainVehicles.notes,
      vehicle: {
        id: schema.vehicles.id,
        dccAddress: schema.vehicles.dccAddress,
        designation: schema.vehicles.designation,
        operator: schema.vehicles.operator,
        type: schema.vehicles.type,
        wagonKind: schema.vehicles.wagonKind,
        classType: schema.vehicles.classType,
        imagePath: schema.vehicles.imagePath,
        imageWidth: schema.vehicles.imageWidth,
        imageHeight: schema.vehicles.imageHeight,
      },
    })
    .from(schema.trainVehicles)
    .innerJoin(schema.vehicles, eq(schema.trainVehicles.vehicleId, schema.vehicles.id))
    .where(eq(schema.trainVehicles.trainId, trainId))
    .orderBy(schema.trainVehicles.position)
    .all();
}
export async function trainPicker() {
  // Physical IDs remain the train membership identity; the picker groups variants.
  return await db
    .select({
      id: schema.vehicles.id,
      designation: schema.vehicles.designation,
      operator: schema.vehicles.operator,
      type: schema.vehicles.type,
      wagonKind: schema.vehicles.wagonKind,
      wagonVariantId: schema.vehicles.wagonVariantId,
      hasLights: schema.vehicles.hasLights,
      runningNumber: schema.vehicles.runningNumber,
      dccAddress: schema.vehicles.dccAddress,
      imagePath: schema.vehicles.imagePath,
      imageWidth: schema.vehicles.imageWidth,
      imageHeight: schema.vehicles.imageHeight,
      manufacturer: schema.vehicles.manufacturer,
      catalogNumber: schema.vehicles.catalogNumber,
      magneticCouplerA: schema.vehicles.magneticCouplerA,
      magneticCouplerB: schema.vehicles.magneticCouplerB,
      hasTailLights: schema.vehicles.hasTailLights,
      hasSoundDecoder: schema.vehicles.hasSoundDecoder,
      hasSpeaker: schema.vehicles.hasSpeaker,
      isWeathered: schema.vehicles.isWeathered,
    })
    .from(schema.vehicles)
    .orderBy(schema.vehicles.type, schema.vehicles.designation)
    .all();
}
