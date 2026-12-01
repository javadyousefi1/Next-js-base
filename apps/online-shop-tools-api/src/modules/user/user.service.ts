import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, SelectQueryBuilder } from "typeorm";

import { pageWindow, paginated } from "../../common/helpers/paginated";
import { PaginateResult } from "../../common/interfaces/paginate-result.interface";
import { User } from "../../entities/user.entity";
import { GetUsersDto } from "./dto/get-users.dto";
import { UpdateUserDto } from "./dto/update-user.dto";

@Injectable()
export class UserService {
  constructor(@InjectRepository(User) private userRepository: Repository<User>) {}

  async findAll(dto: GetUsersDto): Promise<PaginateResult<User>> {
    const qb = this.userRepository.createQueryBuilder("u");
    this.applyFilters(qb, dto);
    const { skip, take } = pageWindow(dto);
    const [data, total] = await qb
      .orderBy("u.createdAt", "DESC")
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return paginated(data, total, dto);
  }

  /** Counts for the panel tabs, honouring search and role but not verification. */
  async stats(dto: Pick<GetUsersDto, "search" | "role">) {
    const qb = this.userRepository.createQueryBuilder("u");
    this.applyFilters(qb, { ...dto, verification: undefined });
    const r = await qb
      .select("COUNT(*)", "total")
      .addSelect('COUNT(*) FILTER (WHERE u."isVerified")', "verified")
      .addSelect(`COUNT(*) FILTER (WHERE NOT u."isVerified")`, "unverified")
      .addSelect(
        `COUNT(*) FILTER (WHERE NOT u."isVerified" AND u."createdAt" >= (now() AT TIME ZONE 'UTC') - interval '7 days')`,
        "unverified_7d",
      )
      .getRawOne<{ total: string; verified: string; unverified: string; unverified_7d: string }>();
    return {
      total: Number(r?.total ?? 0),
      verified: Number(r?.verified ?? 0),
      unverified: Number(r?.unverified ?? 0),
      unverifiedLast7Days: Number(r?.unverified_7d ?? 0),
    };
  }

  private applyFilters(qb: SelectQueryBuilder<User>, dto: Partial<GetUsersDto>) {
    if (dto.verification === "verified") qb.andWhere("u.isVerified = true");
    if (dto.verification === "unverified") qb.andWhere("u.isVerified = false");
    if (dto.role) qb.andWhere("u.role = :role", { role: dto.role });
    const q = dto.search?.trim();
    if (q) {
      qb.andWhere(
        `(u.phone ILIKE :q OR u."firstName" ILIKE :q OR u."lastName" ILIKE :q
          OR (COALESCE(u."firstName", '') || ' ' || COALESCE(u."lastName", '')) ILIKE :q)`,
        { q: `%${q}%` },
      );
    }
  }

  async me(userId: string): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  async updateProfile(userId: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");
    Object.assign(user, dto);
    return this.userRepository.save(user);
  }

  async remove(id: string): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException("User not found");
    await this.userRepository.softDelete(id);
  }
}
