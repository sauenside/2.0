/**
 * Дни недели для расписания филиала. В базе расписание лежит как Json,
 * поэтому enum существует только в TS — им валидируется форма на входе.
 * То же самое и по той же причине, что SocialNetworkType.
 */
export const Weekday = {
  MONDAY: "MONDAY",
  TUESDAY: "TUESDAY",
  WEDNESDAY: "WEDNESDAY",
  THURSDAY: "THURSDAY",
  FRIDAY: "FRIDAY",
  SATURDAY: "SATURDAY",
  SUNDAY: "SUNDAY",
} as const;

export type Weekday = (typeof Weekday)[keyof typeof Weekday];
