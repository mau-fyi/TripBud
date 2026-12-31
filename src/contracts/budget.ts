import { z } from "zod";

export const budgetSummaryDtoSchema = z.object({
  tripId: z.string().min(1),
  title: z.string().min(1),
  tripBudget: z.number(),
  contribution: z.number(),
});

export type BudgetSummaryDto = z.infer<typeof budgetSummaryDtoSchema>;
