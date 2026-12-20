import { authorizeApiRequest } from '@/lib/auth-guards';
import { changeComposition } from '@/lib/train-storage';
import { addition, modification, removal } from '@/lib/train-input';
import { readBody, trainResponse, readId, type Context } from '@/lib/train-api';

export async function POST(request: Request, context: Context) {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  return trainResponse(
    async () => changeComposition(await readId(context), await readBody(request, addition)),
    201,
  );
}

export async function PUT(request: Request, context: Context) {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  return trainResponse(async () =>
    changeComposition(await readId(context), await readBody(request, modification)),
  );
}

export async function DELETE(request: Request, context: Context) {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  return trainResponse(async () =>
    changeComposition(await readId(context), await readBody(request, removal)),
  );
}
