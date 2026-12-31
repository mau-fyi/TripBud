import { z } from "zod";

export const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;
export const USERNAME_MIN_LENGTH = 1;
export const USERNAME_MAX_LENGTH = 64;

export const usernameSchema = z
  .string()
  .transform((value) => value.trim())
  .superRefine((value, ctx) => {
    if (value.length < USERNAME_MIN_LENGTH || value.length > USERNAME_MAX_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Usernames must be between 1 and 64 characters.",
      });
      return;
    }

    if (!USERNAME_REGEX.test(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Improper characters. Please use letters, numbers, and underscores only.",
      });
    }
  });

export const signupRequestSchema = z.object({
  username: usernameSchema,
});

export const loginRequestSchema = z.object({
  username: usernameSchema,
});

export const userDtoSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
});

export const authResponseSchema = z.object({
  user: userDtoSchema,
});

export type SignupRequest = z.infer<typeof signupRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type UserDto = z.infer<typeof userDtoSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
