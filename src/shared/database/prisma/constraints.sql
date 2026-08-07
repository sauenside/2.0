-- Правила целостности, невыразимые в схеме Prisma.
--
-- В PSL нет ни CHECK-констрейнтов, ни частичных индексов, поэтому
-- `prisma db push` их НЕ создаёт. На чистой базе этот файл нужно применить
-- вручную, иначе схема поднимется без единой проверки — молча.
--
-- Порядок развёртывания:
--   1. prisma db push        — таблицы, связи, обычные индексы
--   2. этот файл             — правила целостности
--   3. prisma generate       — клиент
--
-- Файл идемпотентный: повторный запуск безопасен.

BEGIN;

-- ---------------------------------------------------------------------------
-- Медиа: выбранный media_type обязан иметь заполненное поле.
-- Мягкая версия — второе поле очищать не требуется, поэтому переключение
-- PICTURE <-> EMOJI не заставляет терять ссылку на картинку.
-- ---------------------------------------------------------------------------

ALTER TABLE "category" DROP CONSTRAINT IF EXISTS "category_media_check";
ALTER TABLE "category" ADD CONSTRAINT "category_media_check" CHECK (
  ("media_type" = 'PICTURE' AND "picture" IS NOT NULL) OR
  ("media_type" = 'EMOJI'   AND "emoji"   IS NOT NULL)
);

ALTER TABLE "product" DROP CONSTRAINT IF EXISTS "product_media_check";
ALTER TABLE "product" ADD CONSTRAINT "product_media_check" CHECK (
  ("media_type" = 'PICTURE' AND "picture" IS NOT NULL) OR
  ("media_type" = 'EMOJI'   AND "emoji"   IS NOT NULL)
);

-- ---------------------------------------------------------------------------
-- Время доступности товара — минуты от полуночи (0..1439).
-- from > to это легальный ночной интервал (22:00–02:00), поэтому
-- сравнения границ между собой здесь намеренно нет.
-- ---------------------------------------------------------------------------

ALTER TABLE "product" DROP CONSTRAINT IF EXISTS "product_available_from_check";
ALTER TABLE "product" ADD CONSTRAINT "product_available_from_check" CHECK (
  "available_from" IS NULL OR "available_from" BETWEEN 0 AND 1439
);

ALTER TABLE "product" DROP CONSTRAINT IF EXISTS "product_available_to_check";
ALTER TABLE "product" ADD CONSTRAINT "product_available_to_check" CHECK (
  "available_to" IS NULL OR "available_to" BETWEEN 0 AND 1439
);

-- ---------------------------------------------------------------------------
-- Модификаторы.
-- ---------------------------------------------------------------------------

-- Границы выбора выполнимы: «выберите минимум 5 из максимум 2» невозможно.
ALTER TABLE "modifier" DROP CONSTRAINT IF EXISTS "modifier_min_max_check";
ALTER TABLE "modifier" ADD CONSTRAINT "modifier_min_max_check" CHECK (
  "minimum" >= 0 AND "maximum" >= "minimum"
);

-- Опция ссылается ровно на одну сущность из трёх, а не на все и не ни на одну.
ALTER TABLE "modifier_option" DROP CONSTRAINT IF EXISTS "modifier_option_target_check";
ALTER TABLE "modifier_option" ADD CONSTRAINT "modifier_option_target_check" CHECK (
  num_nonnulls("composite_id", "product_id", "variant_id") = 1
);

-- ---------------------------------------------------------------------------
-- Значения атрибутов: заполненное поле соответствует value_type.
-- Совпадение value_type с самим атрибутом и принадлежность опции атрибуту
-- гарантируются композитными внешними ключами из схемы Prisma.
-- Наличие перевода для TEXT проверяется в сервисе: SQL не видит другие таблицы.
-- ---------------------------------------------------------------------------

ALTER TABLE "product_attribute_value" DROP CONSTRAINT IF EXISTS "product_attribute_value_shape_check";
ALTER TABLE "product_attribute_value" ADD CONSTRAINT "product_attribute_value_shape_check" CHECK (
  ("value_type" = 'OPTION' AND "option_id" IS NOT NULL AND "number_value" IS NULL) OR
  ("value_type" = 'NUMBER' AND "number_value" IS NOT NULL AND "option_id" IS NULL) OR
  ("value_type" = 'TEXT'   AND "option_id" IS NULL     AND "number_value" IS NULL)
);

ALTER TABLE "product_variant_attribute_value" DROP CONSTRAINT IF EXISTS "product_variant_attribute_value_shape_check";
ALTER TABLE "product_variant_attribute_value" ADD CONSTRAINT "product_variant_attribute_value_shape_check" CHECK (
  ("value_type" = 'OPTION' AND "option_id" IS NOT NULL AND "number_value" IS NULL) OR
  ("value_type" = 'NUMBER' AND "number_value" IS NOT NULL AND "option_id" IS NULL) OR
  ("value_type" = 'TEXT'   AND "option_id" IS NULL     AND "number_value" IS NULL)
);

-- ---------------------------------------------------------------------------
-- Прочее.
-- ---------------------------------------------------------------------------

-- Товар не рекомендует сам себя.
ALTER TABLE "product_recommendation" DROP CONSTRAINT IF EXISTS "product_recommendation_no_self_check";
ALTER TABLE "product_recommendation" ADD CONSTRAINT "product_recommendation_no_self_check" CHECK (
  "product_id" <> "recommended_product_id"
);

-- Настройки — ровно одна строка. Без этого вторая строка появилась бы молча,
-- и findFirst() начал бы возвращать то одну конфигурацию, то другую.
ALTER TABLE "settings" DROP CONSTRAINT IF EXISTS "settings_singleton_check";
ALTER TABLE "settings" ADD CONSTRAINT "settings_singleton_check" CHECK (
  "id" = 'singleton'
);

-- ---------------------------------------------------------------------------
-- Акции.
-- ---------------------------------------------------------------------------

-- Период осмысленный: акция не может закончиться раньше, чем началась.
-- Пустой ends_at — бессрочная акция, это легально.
ALTER TABLE "promotion" DROP CONSTRAINT IF EXISTS "promotion_period_check";
ALTER TABLE "promotion" ADD CONSTRAINT "promotion_period_check" CHECK (
  "ends_at" IS NULL OR "ends_at" > "starts_at"
);

-- Значение неотрицательное, а процент не больше 100 — иначе цена уходит в минус.
ALTER TABLE "promotion" DROP CONSTRAINT IF EXISTS "promotion_value_check";
ALTER TABLE "promotion" ADD CONSTRAINT "promotion_value_check" CHECK (
  "value" >= 0 AND ("type" <> 'PERCENTAGE' OR "value" <= 100)
);

-- Одна акция на товар и одна на вариант.
-- Составной первичный ключ этих таблиц разрешал бы несколько.
-- Взаимоисключение «товар vs его варианты» межтабличное и живёт в сервисе.
CREATE UNIQUE INDEX IF NOT EXISTS "product_promotion_single"
  ON "product_promotion" ("product_id");

CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_promotion_single"
  ON "product_variant_promotion" ("variant_id");

-- ---------------------------------------------------------------------------
-- Филиалы.
-- ---------------------------------------------------------------------------

-- Сервисный сбор задаётся целиком или не задаётся вовсе: тип без значения
-- (и наоборот) — это состояние, которое нечем показать и нечем посчитать.
-- Плюс обычные границы: не отрицательный, а процент не больше 100.
ALTER TABLE "branch" DROP CONSTRAINT IF EXISTS "branch_service_charge_check";
ALTER TABLE "branch" ADD CONSTRAINT "branch_service_charge_check" CHECK (
  num_nonnulls("service_charge_type", "service_charge_value") <> 1
  AND ("service_charge_value" IS NULL OR "service_charge_value" >= 0)
  AND (
    "service_charge_type" IS DISTINCT FROM 'PERCENTAGE'
    OR "service_charge_value" <= 100
  )
);

-- ---------------------------------------------------------------------------
-- Вакансии.
-- ---------------------------------------------------------------------------

-- Вилка осмысленная. Односторонние варианты («от 200 000», «до 300 000»)
-- и «зарплата не указана» остаются легальными — сравнение включается,
-- только когда заполнены обе границы.
ALTER TABLE "vacancy" DROP CONSTRAINT IF EXISTS "vacancy_salary_check";
ALTER TABLE "vacancy" ADD CONSTRAINT "vacancy_salary_check" CHECK (
  ("salary_from" IS NULL OR "salary_from" >= 0) AND
  ("salary_to" IS NULL OR "salary_to" >= 0) AND
  ("salary_from" IS NULL OR "salary_to" IS NULL OR "salary_from" <= "salary_to")
);

-- Не более одного варианта по умолчанию на товар.
-- Обычный UNIQUE не подходит — он запретил бы несколько вариантов вообще.
-- «Хотя бы один дефолтный» средствами БД невыразимо, это остаётся на сервисе.
CREATE UNIQUE INDEX IF NOT EXISTS "product_variant_one_default"
  ON "product_variant" ("product_id") WHERE "is_default";

-- ---------------------------------------------------------------------------
-- Отзывы.
-- ---------------------------------------------------------------------------

-- Оценка необязательна (отзыв бывает без звёзд), но если задана — строго 1..5.
-- Лимит отзывов на номер межтабличный к настройкам и живёт в сервисе.
ALTER TABLE "review" DROP CONSTRAINT IF EXISTS "review_rating_check";
ALTER TABLE "review" ADD CONSTRAINT "review_rating_check" CHECK (
  "rating" IS NULL OR "rating" BETWEEN 1 AND 5
);

COMMIT;
