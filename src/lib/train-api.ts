import { z } from 'zod';
import { CollectionError } from './wagon-storage';
import { trainId } from './train-input';

export type Context = { params: Promise<{ id: string }> };
export async function readId(context: Context) {
  const result = trainId.safeParse((await context.params).id);
  if (!result.success) throw new CollectionError('Neplatné číslo soupravy.');
  return result.data;
}
export async function readBody<T>(request: Request, schema: z.ZodType<T>) {
  const body = await request.json().catch(() => null);
  if (body?.dccAddressOverride != null || body?.lightingDecoderAddress != null)
    throw new CollectionError('DCC konfigurace patří vozidlu.');
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new CollectionError('Neplatné údaje soupravy.');
  return parsed.data;
}
export async function trainResponse(work: () => Promise<unknown>, status = 200) {
  try {
    const result = await work();
    if (!result) throw new CollectionError('Souprava nenalezena.', 404);
    return Response.json(result, { status });
  } catch (error) {
    if (error instanceof CollectionError)
      return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
