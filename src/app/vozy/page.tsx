import { WagonCollection } from '@/components/wagon-collection';
export const dynamic = 'force-dynamic';
export const unstable_dynamicStaleTime = 3600;
export default function Page() {
  return <WagonCollection kind="passenger" />;
}
