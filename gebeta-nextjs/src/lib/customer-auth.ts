import { z } from "zod";
import { getPreferences, updatePreferences } from "@/services/preferences-service";

export const emailSchema = z.string().trim().min(1, "Email address is required.").pipe(z.email("Enter a valid email address."));
export const passwordSchema = z.string().min(8, "Use at least 8 characters for your password.").max(72, "Use no more than 72 characters for your password.");
export const phoneSchema = z.string().trim().min(1, "Phone number is required.").refine((value) => {
  if (!/^\+?[0-9\s()-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15;
}, "Enter a valid phone number with 9 to 15 digits.");

export const customerRegistrationSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100, "Use no more than 100 characters for your name."),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  acceptedTerms: z.literal(true, "Please accept the Terms and Privacy Policy."),
});

export const customerRegistrationFormSchema = customerRegistrationSchema.extend({
  confirmPassword: z.string().min(1, "Confirm your password."),
}).refine((values) => values.password === values.confirmPassword, {
  message: "The two passwords do not match.",
  path: ["confirmPassword"],
});

export const customerLoginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") });
export const verificationCodeSchema = z.string().regex(/^\d{6}$/, "Enter the complete six-digit code.");
export type CustomerRegistration = z.infer<typeof customerRegistrationSchema>;

export function hasSeenOnboarding(): boolean {
  return getPreferences().onboardingComplete;
}

export function markOnboardingComplete(): void {
  updatePreferences({ onboardingComplete: true });
}
