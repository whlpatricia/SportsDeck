import { Prisma } from "../../prisma/generated/client";
import { prisma } from "../../prisma/db";

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

type ModelNames = (typeof Prisma.ModelName)[keyof typeof Prisma.ModelName];
type PrismaOperations<ModelName extends ModelNames> = Prisma.TypeMap['model'][ModelName]['operations'];
type PrismaFindManyArgs<ModelName extends ModelNames> = PrismaOperations<ModelName>['findMany']['args'];
type PrismaCountArgs<ModelName extends ModelNames> = PrismaOperations<ModelName>['count']['args'];
type DelegateKey<ModelName extends ModelNames> = Uncapitalize<ModelName>;
type DelegateFor<ModelName extends ModelNames> = {
    count(args?: PrismaCountArgs<ModelName>): Promise<number>;
    findMany(args?: PrismaFindManyArgs<ModelName>): Promise<unknown[]>;
};
type PaginationOptions<ModelName extends ModelNames> = {
    modelName: ModelName; // Name of the model to paginate
    where?: PrismaFindManyArgs<ModelName>['where']; // Filtering conditions for the query
    orderBy?: PrismaFindManyArgs<ModelName>['orderBy']; // Sorting criteria for the query
    include?: PrismaFindManyArgs<ModelName>['include']; // Related models to include in the query
    page?: number; // Page number for pagination
    pageSize?: number; // Number of items per page for pagination
};


function toDelegateKey<ModelName extends ModelNames>(name: ModelName): DelegateKey<ModelName> {
  return (name.charAt(0).toLowerCase() + name.slice(1)) as DelegateKey<ModelName>;
}

export default async function paginatedFindMany<ModelName extends ModelNames>({
    page=1,
    pageSize=DEFAULT_PAGE_SIZE,
    modelName,
    where,
    orderBy,
    include,
}: PaginationOptions<ModelName>) {
    const key = toDelegateKey(modelName);
    const db = prisma[key as keyof typeof prisma] as unknown as DelegateFor<ModelName>;
    const totalCount = await db.count({ where } as PrismaCountArgs<ModelName>);

    if (pageSize > MAX_PAGE_SIZE) pageSize = MAX_PAGE_SIZE;
    
    const skip = (page - 1) * pageSize;
    const findManyArgs = {
        where, orderBy, include,
        skip, take: pageSize
    } as PrismaFindManyArgs<ModelName>;

    const items = await db.findMany(findManyArgs);

    return {
      data: items,
      pagination: {
        totalCount,
        page,
        pageSize,
        totalPages: Math.ceil(totalCount / pageSize),
      }
    };
}
