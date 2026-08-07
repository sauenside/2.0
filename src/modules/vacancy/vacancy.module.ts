import { Module } from "@nestjs/common";
import { VacancyAdminController } from "./vacancy-admin.controller";
import { VacancyController } from "./vacancy.controller";
import { VacancyRepository } from "./vacancy.repository";
import { VacancyService } from "./vacancy.service";

@Module({
  controllers: [VacancyController, VacancyAdminController],
  providers: [VacancyRepository, VacancyService],
  exports: [VacancyService],
})
export class VacancyModule {}
