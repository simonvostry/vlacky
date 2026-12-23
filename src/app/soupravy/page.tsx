import { listTrains, trainOverview, trainDecoders } from '@/lib/train-storage';
import { requireUser } from '@/lib/auth-guards';
import { TrainGallery } from '@/components/train-gallery';
export const dynamic = 'force-dynamic';
export const unstable_dynamicStaleTime = 3600;
export default async function TrainsPage() {
  await requireUser();
  const [allTrains, vehiclesByTrain, decoders] = await Promise.all([
    listTrains(),
    trainOverview(),
    trainDecoders(null),
  ]);
  return <TrainGallery allTrains={allTrains} vehiclesByTrain={vehiclesByTrain} decoders={decoders} />;
}
