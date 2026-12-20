import { authorizeApiRequest } from '@/lib/auth-guards';
import { getTrain, updateTrain, deleteTrain } from '@/lib/train-storage';
import { trainChanges } from '@/lib/train-input';
import { readBody, trainResponse, readId, type Context } from '@/lib/train-api';

export async function GET(_request: Request, context: Context) {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  return trainResponse(async () => getTrain(await readId(context)));
}

export async function PUT(request: Request, context: Context) {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  return trainResponse(async () => updateTrain(await readId(context), await readBody(request, trainChanges)));
}

export async function DELETE(_request: Request, context: Context) {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  return trainResponse(async () => deleteTrain(await readId(context)));
}
