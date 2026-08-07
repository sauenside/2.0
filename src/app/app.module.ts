import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { CacheModule } from "@nestjs/cache-manager";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { createKeyv } from "@keyv/redis";
import { Keyv } from "keyv";
import { PrismaModule } from "@/shared/database/prisma";
import { AllExceptionsFilter } from "@/shared/common/filters";
import {
  AttributeModule,
  AuthModule,
  BranchModule,
  CategoryModule,
  CompositeModule,
  ModifierModule,
  NoteModule,
  PictureModule,
  PostModule,
  ProductModule,
  PromotionModule,
  ReviewModule,
  SettingsModule,
  SouvenirModule,
  UserModule,
  VacancyModule,
} from "@/modules";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config_service: ConfigService) => ({
        throttlers: [
          {
            ttl: config_service.getOrThrow<number>("THROTTLE_TTL") * 1000,
            limit: config_service.getOrThrow<number>("THROTTLE_LIMIT"),
          },
        ],
      }),
    }),
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config_service: ConfigService) => {
        const redis_url = config_service.get<string>("REDIS_URL");
        return {
          ttl: config_service.getOrThrow<number>("CACHE_TTL") * 1000,
          stores: [redis_url ? createKeyv(redis_url) : new Keyv()],
        };
      },
    }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    UserModule,
    AuthModule,
    CategoryModule,
    AttributeModule,
    ProductModule,
    CompositeModule,
    ModifierModule,
    NoteModule,
    PromotionModule,
    PostModule,
    SouvenirModule,
    VacancyModule,
    BranchModule,
    SettingsModule,
    ReviewModule,
    PictureModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}