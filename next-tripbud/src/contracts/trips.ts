import { z } from "zod";

export const CALENDAR_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidCalendarDate(value: string): boolean {
  if (!CALENDAR_DATE_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export const calendarDateSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, {
    message: "Date must be a valid YYYY-MM-DD calendar date.",
  });

export const finiteNonNegativeMoneySchema = z
  .number({ invalid_type_error: "Amount must be a valid number." })
  .finite("Amount must be a finite number.")
  .min(0, "Amount must be zero or greater.");

export const tripTitleSchema = z
  .string()
  .transform((value) => value.trim())
  .refine((value) => value.length >= 1 && value.length <= 120, {
    message: "Trip title must be between 1 and 120 characters.",
  })
  .refine((value) => !/[<>]/.test(value), {
    message: "Trip title contains disallowed characters.",
  });

export const participantDtoSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
});

export const createTripRequestSchema = z
  .object({
    title: tripTitleSchema,
    startDate: calendarDateSchema,
    endDate: calendarDateSchema,
    totalBudget: finiteNonNegativeMoneySchema,
    participants: z
      .union([z.array(z.string()), z.string()])
      .optional()
      .default([]),
  })
  .refine((value) => value.endDate >= value.startDate, {
    message: "Start date must be on or before end date.",
    path: ["endDate"],
  });

export const tripDtoSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  startDate: calendarDateSchema,
  endDate: calendarDateSchema,
  totalBudget: z.number(),
  participants: z.array(participantDtoSchema),
});

export type CalendarDate = z.infer<typeof calendarDateSchema>;
export type ParticipantDto = z.infer<typeof participantDtoSchema>;
export type CreateTripRequest = z.infer<typeof createTripRequestSchema>;
export type TripDto = z.infer<typeof tripDtoSchema>;
