import { BadRequestException, Injectable } from "@nestjs/common";
import { nanoid } from "nanoid";
import { AttributeValueType, Language } from "@/shared/database/prisma";
import { AttributeService } from "@/modules/attribute/attribute.service";
import { AttributeValueDto } from "./dto/attribute-value.dto";

export type PreparedAttributeValue = {
  id: string;
  attribute_id: string;
  value_type: AttributeValueType;
  option_id: string | null;
  number_value: number | null;
  translations: { id: string; language: Language; text: string }[];
};

/**
 * Приводит присланные значения атрибутов к строкам таблицы и заранее ловит то,
 * что иначе упало бы сырой ошибкой Postgres: несовпадение value_type,
 * опцию от чужого атрибута, пустое значение.
 */
@Injectable()
export class AttributeValueValidator {
  constructor(private readonly attribute_service: AttributeService) {}

  async prepare(
    values: AttributeValueDto[] | undefined,
  ): Promise<PreparedAttributeValue[]> {
    if (!values || values.length === 0) {
      return [];
    }

    const ids = values.map((value) => value.attribute_id);
    this.assert_no_duplicates(ids);

    const attributes = await this.attribute_service.find_by_ids(ids);
    const by_id = new Map(attributes.map((item) => [item.id, item]));

    return values.map((value) => {
      const attribute = by_id.get(value.attribute_id);

      if (!attribute) {
        throw new BadRequestException(
          `атрибут ${value.attribute_id} не найден`,
        );
      }

      switch (attribute.value_type) {
        case AttributeValueType.OPTION:
          return this.prepare_option_value(value, attribute);
        case AttributeValueType.NUMBER:
          return this.prepare_number_value(value, attribute.value_type);
        default:
          return this.prepare_text_value(value, attribute.value_type);
      }
    });
  }

  private prepare_option_value(
    value: AttributeValueDto,
    attribute: { id: string; value_type: AttributeValueType; options: { id: string }[] },
  ): PreparedAttributeValue {
    if (!value.option_id) {
      throw new BadRequestException(
        "для атрибута с value_type=OPTION нужен option_id",
      );
    }

    // База проверит это композитным FK, но своя проверка даёт понятный ответ.
    const belongs = attribute.options.some(
      (option) => option.id === value.option_id,
    );
    if (!belongs) {
      throw new BadRequestException(
        "выбранная опция не принадлежит этому атрибуту",
      );
    }

    return {
      id: nanoid(),
      attribute_id: attribute.id,
      value_type: attribute.value_type,
      option_id: value.option_id,
      number_value: null,
      translations: [],
    };
  }

  private prepare_number_value(
    value: AttributeValueDto,
    value_type: AttributeValueType,
  ): PreparedAttributeValue {
    if (value.number_value === undefined || value.number_value === null) {
      throw new BadRequestException(
        "для атрибута с value_type=NUMBER нужен number_value",
      );
    }

    return {
      id: nanoid(),
      attribute_id: value.attribute_id,
      value_type,
      option_id: null,
      number_value: value.number_value,
      translations: [],
    };
  }

  private prepare_text_value(
    value: AttributeValueDto,
    value_type: AttributeValueType,
  ): PreparedAttributeValue {
    if (!value.translations || value.translations.length === 0) {
      throw new BadRequestException(
        "для атрибута с value_type=TEXT нужен хотя бы один перевод",
      );
    }

    const languages = value.translations.map(
      (translation) => translation.language,
    );
    if (new Set(languages).size !== languages.length) {
      throw new BadRequestException(
        "переводы значения на один язык не должны повторяться",
      );
    }

    return {
      id: nanoid(),
      attribute_id: value.attribute_id,
      value_type,
      option_id: null,
      number_value: null,
      translations: value.translations.map((translation) => ({
        id: nanoid(),
        language: translation.language,
        text: translation.text,
      })),
    };
  }

  private assert_no_duplicates(ids: string[]): void {
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        "один атрибут не может встречаться дважды в значениях",
      );
    }
  }
}
