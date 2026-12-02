import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { Color } from "../../entities/color.entity";

/** The color as the panels and API clients see it. */
export function toColorResponse({ key, nameFa, hex, family }: Color) {
  return { key, name: nameFa, hex, family };
}

@Injectable()
export class ColorService {
  constructor(@InjectRepository(Color) private readonly colors: Repository<Color>) {}

  /** The colors a seller can pick, in display order. */
  async list() {
    const colors = await this.colors.find({ where: { active: true }, order: { sortOrder: "ASC" } });
    return colors.map(toColorResponse);
  }
}

/** The active color with this key, or a 400. */
export async function activeColor(colors: Repository<Color>, key: string): Promise<Color> {
  const color = await colors.findOneBy({ key, active: true });
  if (!color) throw new BadRequestException(`Unknown color: ${key}`);
  return color;
}
