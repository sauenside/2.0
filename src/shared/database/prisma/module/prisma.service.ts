import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../client/client";

/**
 * Значения по умолчанию у Prisma рассчитаны на базу рядом: подключение
 * ждётся 2 секунды, транзакция живёт 5. База у нас удалённая, и на этих
 * значениях регистрация уже дважды падала с P2028 «Unable to start
 * a transaction in the given time». Поднимаем с запасом.
 */
const DEFAULT_TRANSACTION_MAX_WAIT = 15_000;
const DEFAULT_TRANSACTION_TIMEOUT = 30_000;

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL!,
      }),
      // Действует на все $transaction разом — иначе пришлось бы
      // передавать опции в каждый из двух десятков вызовов.
      transactionOptions: {
        maxWait: Number(
          process.env.DB_TRANSACTION_MAX_WAIT ?? DEFAULT_TRANSACTION_MAX_WAIT,
        ),
        timeout: Number(
          process.env.DB_TRANSACTION_TIMEOUT ?? DEFAULT_TRANSACTION_TIMEOUT,
        ),
      },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
