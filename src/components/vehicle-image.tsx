import { imageUrl } from '@/lib/image-url';
import Image, { type ImageProps } from 'next/image';
import enhancedImages from '@/lib/enhanced-vehicle-images.json';

// Reviewed UI derivatives for images used by the current train sets.
// Clear this mapping to restore originals; DB paths and integration downloads stay original.
const previews: Record<string, string> = enhancedImages;

export default function VehicleImage({
  src,
  style,
  alt,
  fullResolution,
  ...props
}: ImageProps & { fullResolution?: boolean }) {
  const preview = typeof src === 'string' ? previews[src] : undefined;
  const image = (
    <Image
      {...props}
      alt={alt}
      src={typeof src === 'string' ? imageUrl(preview ?? src) : src}
      style={{ ...style, maxWidth: 'none' }}
    />
  );
  if (!preview || fullResolution) return image;
  const small = preview.replace('/img/enhanced/', '/img/gallery/');
  return (
    <picture className="contents">
      <source media="(max-resolution: 2dppx)" srcSet={imageUrl(small)} />
      {image}
    </picture>
  );
}
