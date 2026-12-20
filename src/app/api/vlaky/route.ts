import { authorizeApiRequest } from '@/lib/auth-guards';
import { listTrains, createTrain } from '@/lib/train-storage';
import { trainFields } from '@/lib/train-input';
import { readBody, trainResponse } from '@/lib/train-api';

export async function GET() {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  return trainResponse(async () => listTrains());
}

export async function POST(request: Request) {
  const denied = await authorizeApiRequest();
  if (denied) return denied;
  return trainResponse(async () => createTrain(await readBody(request, trainFields)), 201);
}
