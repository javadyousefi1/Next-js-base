import { PaginationDto } from "../dto/pagination.dto";
import { PaginateResult } from "../interfaces/paginate-result.interface";

/** The standard paginated response body. */
export function paginated<T>(
  data: T[],
  total: number,
  { page, limit }: PaginationDto,
): PaginateResult<T> {
  return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
}

/** TypeORM `skip`/`take` for a page. */
export function pageWindow({ page, limit }: PaginationDto) {
  return { skip: (page - 1) * limit, take: limit };
}
