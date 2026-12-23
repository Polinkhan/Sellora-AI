import { z } from 'zod';
import { LANGUAGES, phoneSchema } from './schemas';

/** Roles an owner can give. The owner's own role never changes hands here. */
export const STAFF_ROLES = ['manager', 'order_handler'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const INVITE_DAYS = 7;

export const inviteStaffSchema = z.object({ phone: phoneSchema, role: z.enum(STAFF_ROLES) });
export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;
export const staffRoleSchema = z.object({ role: z.enum(STAFF_ROLES) });

export const profileSchema = z
  .object({
    name: z.string().trim().max(80, 'Name is too long.').transform((v) => v || null),
    language: z.enum(LANGUAGES),
  })
  .partial();
export type ProfileInput = z.infer<typeof profileSchema>;

export const listCustomersSchema = z.object({
  search: z.string().trim().max(80).default(''),
  sort: z.enum(['recent', 'orders', 'spent']).default('recent'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type ListCustomersInput = z.infer<typeof listCustomersSchema>;

/** `all` is one JSON file with everything the shop has. The others are sheets. */
export const EXPORTS = ['orders', 'customers', 'products', 'all'] as const;
export type ExportKind = (typeof EXPORTS)[number];

/** A closed shop can be opened again for this long. Then it is deleted with everything in it. */
export const CLOSED_DAYS = 30;
export const closeShopSchema = z.object({ name: z.string().max(120) });
export type CloseShopInput = z.infer<typeof closeShopSchema>;
