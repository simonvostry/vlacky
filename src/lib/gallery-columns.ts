import { schema } from '@/db';
export const galleryColumns = {
  id: schema.vehicles.id,
  designation: schema.vehicles.designation,
  operator: schema.vehicles.operator,
  type: schema.vehicles.type,
  imagePath: schema.vehicles.imagePath,
  imageWidth: schema.vehicles.imageWidth,
  imageHeight: schema.vehicles.imageHeight,
  epochs: schema.vehicles.epochs,
};
