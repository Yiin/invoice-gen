import { z } from "zod";

export const partySchema = z.object({
  name: z.string().min(1),
  legalForm: z.string().optional().nullable(),
  code: z.string().optional().nullable(),
  vatCode: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  director: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
});

export type Party = z.infer<typeof partySchema>;

export const rekvizitaiResponseSchema = partySchema;

export const bankDetailsSchema = z.object({
  bankName: z.string(),
  iban: z.string(),
  swift: z.string(),
});

export type BankDetails = z.infer<typeof bankDetailsSchema>;

export const lineItemSchema = z.object({
  description: z.string().min(1),
  quantity: z.coerce.number().min(0),
  unit: z.string(),
  unitPrice: z.coerce.number().min(0),
  vatRate: z.coerce.number().min(0).max(100),
});

export type LineItem = z.infer<typeof lineItemSchema>;

export const invoiceSchema = z.object({
  series: z.string().min(1),
  number: z.coerce.number().int().min(1),
  issueDate: z.string().min(1),
  operationDate: z.string().optional().nullable(),
  dueDate: z.string().min(1),
  currency: z.literal("EUR"),
  vatPayer: z.boolean(),
  seller: partySchema,
  buyer: partySchema,
  bank: bankDetailsSchema,
  items: z.array(lineItemSchema).min(1),
  notes: z.string(),
  issuedBy: z.string(),
});

export type Invoice = z.infer<typeof invoiceSchema>;
