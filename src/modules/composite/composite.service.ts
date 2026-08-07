import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { nanoid } from "nanoid";
import { ADMIN_STATUSES } from "@/shared/common/constants";
import {
  assert_no_duplicates,
  assert_unique_languages,
} from "@/shared/common/validators";
import { ProductService } from "@/modules/product/product.service";
import { to_composite_view } from "./composite.mapper";
import {
  CompositeRepository,
  CompositeWithTranslations,
} from "./composite.repository";
import { CreateCompositeDto } from "./dto/create-composite.dto";
import { SetProductCompositesDto } from "./dto/set-product-composites.dto";
import { UpdateCompositeDto } from "./dto/update-composite.dto";

@Injectable()
export class CompositeService {
  constructor(
    private readonly composite_repository: CompositeRepository,
    private readonly product_service: ProductService,
  ) {}

  async find_all() {
    const composites = await this.composite_repository.find_many(
      ADMIN_STATUSES,
    );
    return composites.map(to_composite_view);
  }

  async find_one(id: string) {
    return to_composite_view(await this.get_existing(id));
  }

  /** Для modifier-модуля: проверить цель опции, не заглядывая в чужую таблицу. */
  async exists(id: string): Promise<boolean> {
    return this.composite_repository.exists(id);
  }

  async create(dto: CreateCompositeDto) {
    assert_unique_languages(dto.translations);

    const created = await this.composite_repository.create({
      id: nanoid(),
      emoji: dto.emoji,
      status: dto.status,
      sort_number: dto.sort_number,
      translations: {
        create: dto.translations.map((translation) => ({
          id: nanoid(),
          language: translation.language,
          name: translation.name,
          description: translation.description,
        })),
      },
    });

    return to_composite_view(created);
  }

  async update(id: string, dto: UpdateCompositeDto) {
    await this.get_existing(id);

    if (dto.translations) {
      assert_unique_languages(dto.translations);
    }

    const updated = await this.composite_repository.update(
      id,
      {
        emoji: dto.emoji,
        status: dto.status,
        sort_number: dto.sort_number,
      },
      dto.translations,
    );

    return to_composite_view(updated);
  }

  async remove(id: string): Promise<void> {
    await this.get_existing(id);

    const product_links = await this.composite_repository.count_product_links(
      id,
    );
    if (product_links > 0) {
      throw new ConflictException(
        "нельзя удалить состав: он входит в состав товаров",
      );
    }

    // Второй прыжок каскада: без этой проверки модификатор молча потерял бы пункт.
    const option_links =
      await this.composite_repository.count_modifier_option_links(id);
    if (option_links > 0) {
      throw new ConflictException(
        "нельзя удалить состав: он выбран опцией модификатора",
      );
    }

    await this.composite_repository.delete(id);
  }

  // --- связь с товаром ---

  async find_product_composites(product_id: string) {
    await this.assert_product_exists(product_id);

    const links = await this.composite_repository.find_product_composites(
      product_id,
    );
    return links.map((link) => to_composite_view(link.composite));
  }

  async set_product_composites(
    product_id: string,
    dto: SetProductCompositesDto,
  ) {
    await this.assert_product_exists(product_id);

    const ids = dto.composites.map((item) => item.composite_id);
    assert_no_duplicates(ids, "составы в списке не должны повторяться");

    if (ids.length > 0) {
      const found = await this.composite_repository.count_existing_composites(
        ids,
      );
      if (found !== ids.length) {
        throw new BadRequestException("некоторые составы не найдены");
      }
    }

    await this.composite_repository.set_product_composites(
      product_id,
      dto.composites,
    );

    return this.find_product_composites(product_id);
  }

  private async get_existing(id: string): Promise<CompositeWithTranslations> {
    const composite = await this.composite_repository.find_by_id(id);
    if (!composite) {
      throw new NotFoundException("состав не найден");
    }
    return composite;
  }

  private async assert_product_exists(product_id: string): Promise<void> {
    if (!(await this.product_service.exists(product_id))) {
      throw new NotFoundException("товар не найден");
    }
  }
}
