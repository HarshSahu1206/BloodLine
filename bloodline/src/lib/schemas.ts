import { z } from 'zod';
import { INDIAN_CITIES_SET } from './indian-cities';

const cityValidation = z.string()
  .min(1, { message: "City is required" });

// Phone validation now expects combined country code + local number in E.164 format
import { parsePhoneNumberFromString } from 'libphonenumber-js';

const phoneValidation = z.string()
  .min(1, { message: "Phone number is required" });

export const donorSchema = z.object({
  fullName: z.string()
    .min(2, { message: "Full name must be at least 2 characters." })
    .max(50, { message: "Full name must be at most 50 characters." })
    .refine((val) => /^[a-zA-Z\s]*$/.test(val), {
      message: "Full name can only contain alphabets and spaces."
    }),
  age: z.coerce.number().int()
    .min(18, { message: "You must be at least 18 years old." })
    .max(65, { message: "Age must be under 65." }),
  height: z.coerce.number().int()
    .min(50, { message: "Height must be at least 50 cm." })
    .max(272, { message: "Height must be at most 272 cm." }),
  weight: z.coerce.number().int()
    .min(45, { message: "Weight must be at least 45 kg." })
    .max(300, { message: "Weight must be at most 300 kg." }),
  gender: z.enum(["Male", "Female", "Other"]),
  bloodGroup: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]),
  countryCode: z.string().optional(),
  phone: z.string().min(1, { message: "Phone number is required" }),
  city: cityValidation,
  // Active donor flag — makes lastDonationDate required via superRefine
  isActiveDonor: z.boolean().optional().default(false),
  lastDonationDate: z.string().optional().or(z.literal("")),
  isEligible: z.boolean().refine((val) => val === true, {
    message: "You must confirm your eligibility.",
  }),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
}).superRefine((data, ctx) => {
  // Enforce lastDonationDate when user is an active donor
  if (data.isActiveDonor && (!data.lastDonationDate || data.lastDonationDate === "")) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Last donation date is required for active donors.",
      path: ["lastDonationDate"],
    });
  }

  // Phone Validation
  const isCombined = data.phone.startsWith('+');
  const fullPhone = isCombined ? data.phone : `${data.countryCode || ''}${data.phone}`;
  
  const phoneObj = parsePhoneNumberFromString(fullPhone);

  if (!phoneObj || !phoneObj.isValid()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Invalid phone number",
      path: ["phone"]
    });
  }
});

export const campaignSchema = z.object({
  name: z.string().min(5, { message: "Campaign name must be at least 5 characters." }),
  description: z.string().min(10, { message: "Description must be at least 10 characters." }),
  organizer: z.string().min(2, { message: "Organizer name is required." }),
  date: z.string().refine((val) => new Date(val) > new Date(), {
    message: "Date must be in the future.",
  }),
  time: z.string().min(1, { message: "Time is required" }),
  location: z.string().min(5, { message: "Location address is required." }),
  city: z.string().min(2, { message: "City is required." }),
});

export const emergencyRequestSchema = z.object({
  patientName: z.string()
    .min(3, { message: "Patient name must be at least 3 characters." })
    .max(80, { message: "Patient name is too long." })
    .refine((val) => /^[a-zA-Z\s.'\-]+$/.test(val), {
      message: "Patient name can only contain letters, spaces, and basic punctuation."
    }),
  hospitalName: z.string()
    .min(3, { message: "Hospital / clinic name must be at least 3 characters." })
    .max(120, { message: "Hospital name is too long." }),
  bloodGroup: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]),
  unitsNeeded: z.coerce.number()
    .min(1, { message: "At least 1 unit is required." })
    .max(10, { message: "Maximum 10 units per request." }),

  countryCode: z.string().optional(),
  contactNumber: z.string().min(1, { message: "Phone number is required" }),
  city: cityValidation,
  priority: z.enum(["Normal", "Emergency"]),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  status: z.enum(["Pending", "Broadcasting", "Active", "Accepted", "Fulfilled", "Cancelled", "Expired"]).default("Pending"),
  verifiedAt: z.string().optional(),
  requesterId: z.string().uuid().optional()
}).superRefine((data, ctx) => {
  const isCombined = data.contactNumber.startsWith('+');
  const fullPhone = isCombined ? data.contactNumber : `${data.countryCode || ''}${data.contactNumber}`;
  
  const phone = parsePhoneNumberFromString(fullPhone);

  if (!phone || !phone.isValid()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Invalid phone number",
      path: ["contactNumber"]
    });
  }
});

export type DonorFormData = z.infer<typeof donorSchema>;
export type CampaignFormData = z.infer<typeof campaignSchema>;
export type EmergencyRequestFormData = z.infer<typeof emergencyRequestSchema>;
