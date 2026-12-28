import { z } from "zod";

export const adminLoginSchema = z.object({
  email: z
    .email({ error: "Enter a valid email address." })
    .max(254, { error: "Email address is too long." }),
  password: z
    .string({ error: "Password is required." })
    .min(1, { error: "Password is required." })
    .max(200, { error: "Password is too long." }),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const leadScoreSchema = z.enum(["hot", "warm", "cold"]);

export type LeadScore = z.infer<typeof leadScoreSchema>;

export interface AdminUser {
  id: string;
  email: string;
}

/* -------------------------------------------------------------------------
 * Campaign field schema contracts
 * ---------------------------------------------------------------------- */

export const CONSENT_LABEL =
  "I agree that my details may be stored and used to contact me about admission.";

export const fieldDefinitionSchema = z
  .object({
    key: z
      .string({ error: "Field key is required." })
      .regex(/^[a-zA-Z][a-zA-Z0-9_]{0,99}$/, {
        error: "Field keys must start with a letter and contain only letters, digits, or underscores.",
      }),
    label: z
      .string({ error: "Field label is required." })
      .min(1, { error: "Field label is required." })
      .max(200, { error: "Field label must be 200 characters or fewer." }),
    type: z.enum(["text", "email", "date", "select", "boolean"], {
      error: "Field type must be one of text, email, date, select, or boolean.",
    }),
    required: z.boolean().default(false),
    options: z
      .array(
        z
          .string({ error: "Select options must be strings." })
          .min(1, { error: "Select options cannot be empty." })
          .max(200, { error: "Select options must be 200 characters or fewer." }),
      )
      .default([]),
    order: z
      .number({ error: "Field order is required." })
      .int({ error: "Field order must be a whole number." })
      .min(1, { error: "Field order must be 1 or greater." }),
  })
  .refine((field) => (field.type === "select" ? field.options.length > 0 : true), {
    error: "Select fields require at least one option.",
    path: ["options"],
  })
  .refine((field) => (field.type !== "select" ? field.options.length === 0 : true), {
    error: "Only select fields may define options.",
    path: ["options"],
  });

export type FieldDefinition = z.infer<typeof fieldDefinitionSchema>;

export const fieldSchemaSchema = z
  .array(fieldDefinitionSchema, { error: "field_schema must be an array of field definitions." })
  .min(1, { error: "A campaign requires at least one field." })
  .refine((fields) => new Set(fields.map((field) => field.key)).size === fields.length, {
    error: "Field keys must be unique.",
  });

export type CampaignFieldSchema = FieldDefinition[];

/**
 * Default schema applied to every newly created campaign.
 * The admin can adjust it per campaign afterwards; schema changes never
 * retro-apply to already stored leads.
 */
export const DEFAULT_CAMPAIGN_FIELD_SCHEMA: CampaignFieldSchema = [
  { key: "firstName", label: "First name", type: "text", required: true, options: [], order: 1 },
  { key: "lastName", label: "Last name", type: "text", required: true, options: [], order: 2 },
  { key: "dateOfBirth", label: "Date of birth", type: "date", required: false, options: [], order: 3 },
  { key: "email", label: "Email address", type: "email", required: true, options: [], order: 4 },
  { key: "country", label: "Country", type: "text", required: false, options: [], order: 5 },
  { key: "courseOfStudy", label: "Course of study", type: "text", required: false, options: [], order: 6 },
  {
    key: "program",
    label: "Program",
    type: "select",
    required: false,
    options: ["Bachelor's", "Master's"],
    order: 7,
  },
  {
    key: "levelOfEducation",
    label: "Level of education",
    type: "select",
    required: false,
    options: ["Secondary school certificate", "Diploma", "Bachelor's", "Master's"],
    order: 8,
  },
  { key: "academicReferee", label: "Academic referee", type: "text", required: false, options: [], order: 9 },
  { key: "consent", label: CONSENT_LABEL, type: "boolean", required: true, options: [], order: 10 },
];

export const campaignCreateSchema = z.object({
  name: z
    .string({ error: "Campaign name is required." })
    .trim()
    .min(1, { error: "Campaign name is required." })
    .max(200, { error: "Campaign name must be 200 characters or fewer." }),
});

export type CampaignCreateInput = z.infer<typeof campaignCreateSchema>;

export const campaignUpdateSchema = z
  .object({
    name: z
      .string({ error: "Campaign name must be text." })
      .trim()
      .min(1, { error: "Campaign name cannot be empty." })
      .max(200, { error: "Campaign name must be 200 characters or fewer." })
      .optional(),
    field_schema: fieldSchemaSchema.optional(),
  })
  .refine((input) => input.name !== undefined || input.field_schema !== undefined, {
    error: "Provide a name or a field_schema to update.",
  });

export type CampaignUpdateInput = z.infer<typeof campaignUpdateSchema>;

export const qrCodeCreateSchema = z.strictObject({
  label: z
    .string({ error: "Label is required." })
    .trim()
    .min(1, { error: "Label is required." })
    .max(80, { error: "Label must be 80 characters or fewer." }),
  makePrimary: z.boolean({ error: "makePrimary must be true or false." }).optional(),
});

export type QrCodeCreateInput = z.infer<typeof qrCodeCreateSchema>;

export const qrCodePatchSchema = z
  .strictObject({
    active: z.boolean({ error: "active must be true or false." }).optional(),
    isPrimary: z.boolean({ error: "isPrimary must be true or false." }).optional(),
  })
  .refine((input) => input.active !== undefined || input.isPrimary !== undefined, {
    error: "Provide active or isPrimary to update.",
  });

export type QrCodePatchInput = z.infer<typeof qrCodePatchSchema>;

/* -------------------------------------------------------------------------
 * Lead submission contract (built dynamically from a campaign's schema)
 * ---------------------------------------------------------------------- */

export interface LeadSubmission {
  client_uuid: string;
  data: Record<string, unknown>;
  qr_token?: string;
}

export interface LeadSubmissionValidator {
  parse(input: unknown): LeadSubmission;
}

export const QR_TOKEN_PATTERN = /^[A-Za-z0-9_-]{12,32}$/;

export const CAMPAIGN_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const qrTokenSchema = z
  .string({ error: "QR token must be text." })
  .regex(QR_TOKEN_PATTERN, { error: "QR token is invalid." });

function buildFieldValidator(field: FieldDefinition) {
  switch (field.type) {
    case "text": {
      const validator = z
        .string({ error: `${field.label} is required.` })
        .max(500, { error: `${field.label} must be 500 characters or fewer.` });
      return field.required
        ? validator.min(1, { error: `${field.label} is required.` })
        : validator;
    }
    case "email":
      return z
        .email({ error: `Enter a valid ${field.label}.` })
        .max(254, { error: `${field.label} must be 254 characters or fewer.` });
    case "date": {
      const validator = z.iso.date({
        error: `${field.label} must be a valid date (YYYY-MM-DD).`,
      });
      if (field.key === "dateOfBirth") {
        return validator.refine(
          (value) => value <= new Date().toISOString().slice(0, 10),
          { error: "Date of birth cannot be in the future." },
        );
      }
      return validator;
    }
    case "select":
      return z.enum(field.options as [string, ...string[]], {
        error: `${field.label} must be one of the available options.`,
      });
    case "boolean": {
      const validator = z.boolean({ error: `${field.label} is required.` });
      if (field.key === "consent") {
        return validator.refine((value) => value === true, {
          error: CONSENT_LABEL,
        });
      }
      return validator;
    }
  }
}

/**
 * Builds a validator for lead submissions against a campaign's field schema.
 * Unknown data keys are rejected; select options, formats, and the consent /
 * future-birth-date rules are enforced per field.
 */
export function buildLeadSubmissionValidator(fields: CampaignFieldSchema): LeadSubmissionValidator {
  const shape: Record<string, z.ZodType> = {};
  for (const field of fields) {
    const validator = buildFieldValidator(field);
    shape[field.key] = field.required ? validator : validator.optional();
  }
  const schema = z.strictObject({
    client_uuid: z.uuid({ error: "client_uuid must be a valid UUID." }),
    data: z.strictObject(shape, {
      error: "Lead data contains unknown fields.",
    }),
    qr_token: qrTokenSchema.optional(),
  });
  return schema;
}

/* -------------------------------------------------------------------------
 * Admin lead query contract
 * ---------------------------------------------------------------------- */

const emptyToUndefined = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema);

const queryDate = (endOfDay: boolean) =>
  emptyToUndefined(
    z
      .union([z.iso.date(), z.iso.datetime()], {
        error: "Dates must be YYYY-MM-DD or an ISO datetime.",
      })
      .transform((value) =>
        value.length === 10
          ? endOfDay
            ? `${value}T23:59:59.999Z`
            : `${value}T00:00:00.000Z`
          : value,
      )
      .optional(),
  );

export const leadQuerySchema = z.object({
  page: emptyToUndefined(
    z.coerce
      .number({ error: "page must be a number." })
      .int({ error: "page must be a whole number." })
      .min(1, { error: "page must be 1 or greater." })
      .default(1),
  ),
  pageSize: emptyToUndefined(
    z.coerce
      .number({ error: "pageSize must be a number." })
      .int({ error: "pageSize must be a whole number." })
      .min(1, { error: "pageSize must be 1 or greater." })
      .max(100, { error: "pageSize must be 100 or fewer." })
      .default(25),
  ),
  campaign: emptyToUndefined(
    z.uuid({ error: "campaign must be a valid UUID." }).optional(),
  ),
  qrCodeId: emptyToUndefined(
    z.uuid({ error: "qrCodeId must be a valid UUID." }).optional(),
  ),
  status: emptyToUndefined(
    z
      .string({ error: "status must be text." })
      .max(50, { error: "status must be 50 characters or fewer." })
      .optional(),
  ),
  score: emptyToUndefined(leadScoreSchema.optional()),
  search: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .string({ error: "search must be text." })
      .trim()
      .max(200, { error: "search must be 200 characters or fewer." })
      .optional(),
  ),
  from: queryDate(false),
  to: queryDate(true),
});

export type LeadQuery = z.infer<typeof leadQuerySchema>;

/* -------------------------------------------------------------------------
 * DTOs shared between API and web
 * ---------------------------------------------------------------------- */

export interface CampaignDTO {
  id: string;
  name: string;
  slug: string | null;
  fieldSchema: CampaignFieldSchema;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCampaignDTO {
  id: string;
  name: string;
  fields: CampaignFieldSchema;
}

export interface PublicQrDTO {
  campaign: PublicCampaignDTO & { updatedAt: string };
  qr: { token: string; label: string };
}

export interface LeadDTO {
  id: string;
  campaignId: string;
  campaignName: string;
  clientUuid: string;
  data: Record<string, unknown>;
  score: LeadScore | null;
  status: string;
  createdAt: string;
  qrCodeId: string | null;
  qrLabel: string | null;
}

export interface QrCodeDTO {
  id: string;
  campaignId: string;
  campaignName: string;
  campaignSlug: string | null;
  label: string;
  publicToken: string;
  publicUrl: string;
  isPrimary: boolean;
  active: boolean;
  leadCount: number;
  lastLeadAt: string | null;
  createdAt: string;
  deactivatedAt: string | null;
  artifactSha256: string;
  artifactSizePx: number;
}

export interface CreatedLeadDTO {
  id: string;
  campaignId: string;
  clientUuid: string;
  status: string;
  createdAt: string;
  qrCodeId: string | null;
  qrLabel: string | null;
}

export const LEAD_CREATED_EVENT = "lead:created";
