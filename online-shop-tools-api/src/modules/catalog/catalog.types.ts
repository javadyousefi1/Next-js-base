export enum CatalogAudience {
  Women = "women",
  Men = "men",
  Girls = "girls",
  Boys = "boys",
}

export enum CatalogView {
  Front = "front",
  Back = "back",
  Worn = "worn",
}

export const CATALOG_VIEWS = Object.values(CatalogView);
export type CatalogUploads = Partial<Record<CatalogView, { buffer: Buffer }[]>>;
