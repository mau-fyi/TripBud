import { z } from "zod";

export const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;
export const USERNAME_MIN_LENGTH = 1;
export const USERNAME_MAX_LENGTH = 64;
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const usernameSchema = z
  .string()
  .transform((value) => value.trim())
  .superRefine((value, ctx) => {
    if (
      value.length < USERNAME_MIN_LENGTH ||
      value.length > USERNAME_MAX_LENGTH
    ) {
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

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address.");

export const passwordSchema = z
  .string()
  .min(
    PASSWORD_MIN_LENGTH,
    `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
  )
  .max(
    PASSWORD_MAX_LENGTH,
    `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`,
  );

export const signupCredentialsSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const loginCredentialsSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Username or email is required."),
  password: z.string().min(1, "Password is required."),
});

export const userDtoSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
});

export const authResponseSchema = z.object({
  user: userDtoSchema,
});

export type SignupCredentials = z.infer<typeof signupCredentialsSchema>;
export type LoginCredentials = z.infer<typeof loginCredentialsSchema>;
export type UserDto = z.infer<typeof userDtoSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
