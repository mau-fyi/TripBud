import { z } from "zod";
import {
  calendarDateSchema,
  finiteNonNegativeMoneySchema,
  participantDtoSchema,
} from "./trips";

export const eventTitleSchema = z
  .string()
  .transform((value) => value.trim())
  .refine((value) => value.length >= 1 && value.length <= 120, {
    message: "Event title must be between 1 and 120 characters.",
  })
  .refine((value) => !/[<>]/.test(value), {
    message: "Event title contains disallowed characters.",
  });

export const eventLocationSchema = z
  .string()
  .transform((value) => value.trim())
  .refine((value) => value.length >= 1 && value.length <= 200, {
    message: "Event location must be between 1 and 200 characters.",
  })
  .refine((value) => !/[<>]/.test(value), {
    message: "Event location contains disallowed characters.",
  });

export const createEventRequestSchema = z.object({
  title: eventTitleSchema,
  date: calendarDateSchema,
  location: eventLocationSchema,
  estimatedCost: finiteNonNegativeMoneySchema,
});

export const eventDtoSchema = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  title: z.string().min(1),
  location: z.string().min(1),
  date: calendarDateSchema,
  estimatedCost: z.number(),
  participants: z.array(participantDtoSchema),
});

export const addEventParticipantsRequestSchema = z.object({
  usernames: z
    .union([z.array(z.string()), z.string()])
    .transform((input) => {
      if (Array.isArray(input)) {
        return input.map((item) => item.trim()).filter((item) => item.length > 0);
      }
      return input
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
    })
    .refine((list) => list.length > 0, {
      message: "At least one username must be provided.",
    }),
});

export const addEventParticipantsResponseSchema = z.object({
  associatedUsernames: z.array(z.string()),
  associatedUserIds: z.array(z.string()),
  failedToAdd: z.array(z.string()),
});

export type CreateEventRequest = z.infer<typeof createEventRequestSchema>;
export type EventDto = z.infer<typeof eventDtoSchema>;
export type AddEventParticipantsRequest = z.infer<
  typeof addEventParticipantsRequestSchema
>;
export type AddEventParticipantsResponse = z.infer<
  typeof addEventParticipantsResponseSchema
>;
