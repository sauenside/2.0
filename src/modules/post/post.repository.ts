import { Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import {
  Language,
  Prisma,
  PrismaService,
  PostType,
  Status,
} from "@/shared/database/prisma";

const POST_INCLUDE = {
  translations: true,
} satisfies Prisma.PostInclude;

export type PostWithTranslations = Prisma.PostGetPayload<{
  include: typeof POST_INCLUDE;
}>;

export type FindPostsParams = {
  statuses: Status[];
  type?: PostType;
  limit: number;
  offset: number;
};

/**
 * Ручной порядок важнее даты, но внутри одного sort_number лента идёт
 * от свежих к старым.
 */
const POST_ORDER: Prisma.PostOrderByWithRelationInput[] = [
  { sort_number: "asc" },
  { published_at: "desc" },
  { created_at: "desc" },
];

@Injectable()
export class PostRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Возвращает страницу и общее число — без total фронт не нарисует пагинацию. */
  async find_page(
    params: FindPostsParams,
  ): Promise<{ items: PostWithTranslations[]; total: number }> {
    const where: Prisma.PostWhereInput = {
      status: { in: params.statuses },
      ...(params.type ? { type: params.type } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.post.findMany({
        where,
        include: POST_INCLUDE,
        orderBy: POST_ORDER,
        take: params.limit,
        skip: params.offset,
      }),
      this.prisma.post.count({ where }),
    ]);

    return { items, total };
  }

  async find_by_id(
    id: string,
    statuses?: Status[],
  ): Promise<PostWithTranslations | null> {
    return this.prisma.post.findFirst({
      where: { id, ...(statuses ? { status: { in: statuses } } : {}) },
      include: POST_INCLUDE,
    });
  }

  async create(data: Prisma.PostCreateInput): Promise<PostWithTranslations> {
    return this.prisma.post.create({ data, include: POST_INCLUDE });
  }

  async update(
    id: string,
    data: Prisma.PostUpdateInput,
    translations?: { language: Language; title: string; content: string }[],
  ): Promise<PostWithTranslations> {
    return this.prisma.$transaction(async (transaction) => {
      if (translations) {
        await transaction.postTranslation.deleteMany({
          where: { post_id: id },
        });
        await transaction.postTranslation.createMany({
          data: translations.map((translation) => ({
            id: nanoid(),
            post_id: id,
            language: translation.language,
            title: translation.title,
            content: translation.content,
          })),
        });
      }

      return transaction.post.update({
        where: { id },
        data,
        include: POST_INCLUDE,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.post.delete({ where: { id } });
  }
}
