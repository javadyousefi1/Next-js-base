export enum ModelAngle {
  Front = "front",
  Left = "left",
  Right = "right",
}

export const MODEL_ANGLES = Object.values(ModelAngle);
export type ModelUploads = Partial<Record<ModelAngle, { buffer: Buffer }[]>>;
