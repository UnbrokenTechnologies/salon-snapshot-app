import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// ---------------------------------------------------------------- public reads

export const getCatalogue = createServerFn({ method: "GET" }).handler(async () => {
  const { rpc } = await import("./salon-db.server");
  return rpc<any>("salon_catalogue");
});

const availabilitySchema = z.object({
  branchId: z.string().uuid(),
  variantIds: z.array(z.string().uuid()).min(1),
  date: z.string(),
  staffId: z.string().uuid().nullable().optional(),
});

export const getAvailability = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => availabilitySchema.parse(d))
  .handler(async ({ data }) => {
    const { rpc } = await import("./salon-db.server");
    return rpc<any>("salon_availability", {
      p_branch: data.branchId,
      p_variant_ids: data.variantIds,
      p_date: data.date,
      p_staff: data.staffId ?? null,
    });
  });

// ---------------------------------------------------------------- booking

const bookingSchema = z.object({
  branchId: z.string().uuid(),
  startsAt: z.string(),
  note: z.string().max(500).optional().default(""),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        staffId: z.string().uuid().nullable().optional(),
      }),
    )
    .min(1),
  customer: z.object({
    fullName: z.string().min(2).max(120),
    phone: z.string().min(6).max(30),
    email: z.string().email().optional().or(z.literal("")),
    marketing: z.boolean().optional().default(false),
  }),
});

export const createHold = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => bookingSchema.parse(d))
  .handler(async ({ data }) => {
    const { rpc } = await import("./salon-db.server");
    const { getSupabaseUserId } = await import("./salon-auth.server");
    const userId = await getSupabaseUserId();

    const customer = await rpc<{ id: string }>("salon_upsert_customer", {
      p_user: userId,
      p_full_name: data.customer.fullName,
      p_phone: data.customer.phone,
      p_email: data.customer.email || null,
      p_marketing: data.customer.marketing ?? false,
    });

    return rpc<any>("salon_hold_booking", {
      p_branch: data.branchId,
      p_customer_id: customer.id,
      p_user: userId,
      p_items: data.items.map((i) => ({ variant_id: i.variantId, staff_id: i.staffId ?? null })),
      p_starts_at: data.startsAt,
      p_note: data.note ?? "",
      p_source: "online",
    });
  });

export const confirmHold = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ appointmentId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { rpc } = await import("./salon-db.server");
    const { getSupabaseUserId } = await import("./salon-auth.server");
    return rpc<any>("salon_confirm_booking", {
      p_appointment: data.appointmentId,
      p_user: await getSupabaseUserId(),
    });
  });

export const getAppointment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ appointmentId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { rpc } = await import("./salon-db.server");
    return rpc<any>("salon_appointment_detail", {
      p_appointment: data.appointmentId,
    });
  });

// ---------------------------------------------------------------- customer panel

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { rpc } = await import("./salon-db.server");
    return rpc<any>("salon_my_account", { p_user: context.userId });
  });

export const saveMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        fullName: z.string().min(2).max(120),
        phone: z.string().min(6).max(30),
        email: z.string().email().or(z.literal("")),
        marketing: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { rpc } = await import("./salon-db.server");
    return rpc("salon_upsert_customer", {
      p_user: context.userId,
      p_full_name: data.fullName,
      p_phone: data.phone,
      p_email: data.email || null,
      p_marketing: data.marketing,
    });
  });

export const cancelMyAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ appointmentId: z.string().uuid(), reason: z.string().max(300).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { rpc } = await import("./salon-db.server");
    const account = await rpc<any>("salon_my_account", { p_user: context.userId });
    const owns = (account?.appointments ?? []).some((a: any) => a.id === data.appointmentId);
    if (!owns) throw new Error("NOT_ALLOWED");
    return rpc("salon_set_appointment_status", {
      p_appointment: data.appointmentId,
      p_status: "cancelled",
      p_user: context.userId,
      p_reason: data.reason ?? "Cancelled by customer",
    });
  });

// ---------------------------------------------------------------- management

export const getAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { rpc } = await import("./salon-db.server");
    return rpc<any>("salon_access", { p_user: context.userId });
  });

export const claimOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ fullName: z.string().min(2).max(120) }).parse(d))
  .handler(async ({ data, context }) => {
    const { rpc } = await import("./salon-db.server");
    return rpc("salon_claim_owner", { p_user: context.userId, p_full_name: data.fullName });
  });

async function assertStaff(userId: string, branchId?: string) {
  const { rpc } = await import("./salon-db.server");
  const access = await rpc<any>("salon_access", { p_user: userId });
  const roles: string[] = access?.roles ?? [];
  if (roles.length === 0) throw new Error("NOT_ALLOWED");
  if (branchId) {
    const branches: any[] = access?.branches ?? [];
    if (!branches.some((b) => b.id === branchId)) throw new Error("NOT_ALLOWED");
  }
  return access;
}

function managed<TInput extends z.ZodTypeAny, TOut>(
  schema: TInput,
  run: (
    data: z.infer<TInput>,
    ctx: { userId: string; access: any; rpc: typeof import("./salon-db.server").rpc },
  ) => Promise<any>,
) {
  return createServerFn({ method: "POST" })
    .middleware([requireSupabaseAuth])
    .inputValidator((d: unknown) => schema.parse(d))
    .handler(async ({ data, context }) => {
      const { rpc } = await import("./salon-db.server");
      const access = await assertStaff(context.userId, (data as any)?.branchId);
      return run(data, { userId: context.userId, access, rpc });
    });
}

const branchDate = z.object({ branchId: z.string().uuid(), date: z.string() });

export const getDashboard = managed(branchDate, (d, { rpc }) =>
  rpc<any>("salon_dashboard", { p_branch: d.branchId, p_date: d.date }),
);

export const getCalendar = managed(branchDate, (d, { rpc }) =>
  rpc<any>("salon_calendar", { p_branch: d.branchId, p_date: d.date }),
);

export const setAppointmentStatus = managed(
  z.object({
    branchId: z.string().uuid(),
    appointmentId: z.string().uuid(),
    status: z.enum(["confirmed", "checked_in", "in_progress", "completed", "cancelled", "no_show"]),
    reason: z.string().max(300).optional(),
  }),
  (d, { rpc, userId }) =>
    rpc("salon_set_appointment_status", {
      p_appointment: d.appointmentId,
      p_status: d.status,
      p_user: userId,
      p_reason: d.reason ?? null,
    }),
);

export const listCustomers = managed(
  z.object({
    branchId: z.string().uuid(),
    search: z.string().max(80).optional().default(""),
    limit: z.number().int().min(1).max(100).default(25),
    offset: z.number().int().min(0).default(0),
  }),
  (d, { rpc }) =>
    rpc<any>("salon_customers", {
      p_branch: d.branchId,
      p_search: d.search,
      p_limit: d.limit,
      p_offset: d.offset,
    }),
);

export const getCustomerDetail = managed(
  z.object({ branchId: z.string().uuid(), customerId: z.string().uuid() }),
  (d, { rpc, access }) =>
    rpc<any>("salon_customer_detail", {
      p_customer: d.customerId,
      p_include_private: (access?.permissions ?? []).includes("customer.read_private"),
    }),
);

export const listInvoices = managed(
  z.object({
    branchId: z.string().uuid(),
    status: z.string().optional().default(""),
    search: z.string().max(80).optional().default(""),
    limit: z.number().int().min(1).max(100).default(25),
    offset: z.number().int().min(0).default(0),
  }),
  (d, { rpc }) =>
    rpc<any>("salon_invoices", {
      p_branch: d.branchId,
      p_status: d.status,
      p_search: d.search,
      p_limit: d.limit,
      p_offset: d.offset,
    }),
);

export const getInvoice = managed(
  z.object({ branchId: z.string().uuid(), invoiceId: z.string().uuid() }),
  (d, { rpc }) => rpc<any>("salon_invoice_detail", { p_invoice: d.invoiceId }),
);

export const createInvoice = managed(
  z.object({
    branchId: z.string().uuid(),
    customerId: z.string().uuid(),
    appointmentId: z.string().uuid().nullable().optional(),
    lines: z
      .array(
        z.object({
          line_type: z.enum(["service", "product", "package", "membership", "fee"]),
          description: z.string().min(1).max(200),
          quantity: z.number().positive(),
          unit_price: z.number().nonnegative(),
          discount_amount: z.number().nonnegative().default(0),
          tax_rate: z.number().min(0).max(100).default(0),
          appointment_item_id: z.string().uuid().nullable().optional(),
          product_id: z.string().uuid().nullable().optional(),
        }),
      )
      .min(1),
  }),
  (d, { rpc, userId }) =>
    rpc<any>("salon_create_invoice", {
      p_branch: d.branchId,
      p_customer: d.customerId,
      p_appointment: d.appointmentId ?? null,
      p_lines: d.lines,
      p_user: userId,
    }),
);

export const issueInvoice = managed(
  z.object({ branchId: z.string().uuid(), invoiceId: z.string().uuid() }),
  (d, { rpc, userId }) =>
    rpc<any>("salon_issue_invoice", { p_invoice: d.invoiceId, p_user: userId }),
);

export const recordPayment = managed(
  z.object({
    branchId: z.string().uuid(),
    invoiceId: z.string().uuid(),
    amount: z.number().positive(),
    method: z.enum(["cash", "card", "upi", "bank_transfer"]),
    reference: z.string().max(80).optional().default(""),
    idempotencyKey: z.string().min(8).max(80),
  }),
  (d, { rpc, userId }) =>
    rpc<any>("salon_record_payment", {
      p_branch: d.branchId,
      p_invoice: d.invoiceId,
      p_amount: d.amount,
      p_method: d.method,
      p_reference: d.reference,
      p_user: userId,
      p_idempotency: d.idempotencyKey,
    }),
);

export const listExpenses = managed(
  z.object({
    branchId: z.string().uuid(),
    status: z.string().optional().default(""),
    from: z.string().optional().nullable(),
    to: z.string().optional().nullable(),
    limit: z.number().int().min(1).max(100).default(25),
    offset: z.number().int().min(0).default(0),
  }),
  (d, { rpc }) =>
    rpc<any>("salon_expenses", {
      p_branch: d.branchId,
      p_status: d.status,
      p_from: d.from || null,
      p_to: d.to || null,
      p_limit: d.limit,
      p_offset: d.offset,
    }),
);

export const saveExpense = managed(
  z.object({
    branchId: z.string().uuid(),
    id: z.string().uuid().optional().nullable(),
    categoryId: z.string().uuid(),
    supplierId: z.string().uuid().optional().nullable(),
    expenseDate: z.string(),
    description: z.string().min(2).max(300),
    amount: z.number().positive(),
    taxAmount: z.number().nonnegative().default(0),
  }),
  (d, { rpc, userId }) =>
    rpc("salon_save_expense", {
      p_branch: d.branchId,
      p_user: userId,
      p_payload: {
        id: d.id ?? "",
        category_id: d.categoryId,
        supplier_id: d.supplierId ?? "",
        expense_date: d.expenseDate,
        description: d.description,
        amount: d.amount,
        tax_amount: d.taxAmount,
      },
    }),
);

export const transitionExpense = managed(
  z.object({
    branchId: z.string().uuid(),
    expenseId: z.string().uuid(),
    action: z.enum(["submit", "approve", "reject", "void"]),
    reason: z.string().max(300).optional(),
  }),
  (d, { rpc, userId }) =>
    rpc("salon_expense_transition", {
      p_expense: d.expenseId,
      p_action: d.action,
      p_user: userId,
      p_reason: d.reason ?? null,
    }),
);

export const payExpense = managed(
  z.object({
    branchId: z.string().uuid(),
    expenseId: z.string().uuid(),
    amount: z.number().positive(),
    method: z.enum(["cash", "card", "upi", "bank_transfer"]),
    reference: z.string().max(80).optional().default(""),
    idempotencyKey: z.string().min(8).max(80),
  }),
  (d, { rpc }) =>
    rpc("salon_pay_expense", {
      p_expense: d.expenseId,
      p_amount: d.amount,
      p_method: d.method,
      p_reference: d.reference,
      p_idempotency: d.idempotencyKey,
    }),
);

const branchOnly = z.object({ branchId: z.string().uuid() });

export const getInventory = managed(branchOnly, (d, { rpc }) =>
  rpc<any>("salon_inventory", { p_branch: d.branchId }),
);

export const getTeam = managed(branchOnly, (d, { rpc }) =>
  rpc<any>("salon_team", { p_branch: d.branchId }),
);

export const clockStaff = managed(
  z.object({ branchId: z.string().uuid(), staffId: z.string().uuid() }),
  (d, { rpc }) => rpc("salon_clock", { p_staff: d.staffId, p_branch: d.branchId }),
);

export const getCashRegister = managed(branchOnly, (d, { rpc }) =>
  rpc<any>("salon_cash_register", { p_branch: d.branchId }),
);

export const cashAction = managed(
  z.object({
    branchId: z.string().uuid(),
    action: z.enum(["open", "close", "deposit", "withdrawal"]),
    amount: z.number().nonnegative().optional(),
    reason: z.string().max(200).optional(),
  }),
  (d, { rpc, userId }) =>
    rpc<any>("salon_cash_action", {
      p_branch: d.branchId,
      p_user: userId,
      p_action: d.action,
      p_amount: d.amount ?? null,
      p_reason: d.reason ?? null,
    }),
);

export const getAdminOverview = managed(branchOnly, (d, { rpc }) =>
  rpc<any>("salon_admin_overview", { p_branch: d.branchId }),
);

export const getAdminCatalogue = managed(branchOnly, (d, { rpc }) =>
  rpc<any>("salon_catalogue_admin", { p_branch: d.branchId }),
);

export const getAppointmentForCheckout = managed(
  z.object({ branchId: z.string().uuid(), appointmentId: z.string().uuid() }),
  async (d, { rpc }) => {
    const appt = await rpc<any>("salon_appointment_detail", { p_appointment: d.appointmentId });
    if (!appt || appt.branch_id !== d.branchId) throw new Error("NOT_FOUND");
    return appt;
  },
);

function requireRole(access: any, roles: string[]) {
  const mine: string[] = access?.roles ?? [];
  if (!mine.some((r) => roles.includes(r))) throw new Error("NOT_ALLOWED");
}

export const voidInvoice = managed(
  z.object({ branchId: z.string().uuid(), invoiceId: z.string().uuid(), reason: z.string().trim().min(3).max(300) }),
  async (d, { rpc, userId, access }) => {
    requireRole(access, ["owner", "manager", "accounts"]);
    const inv = await rpc<any>("salon_invoice_detail", { p_invoice: d.invoiceId });
    if (!inv || inv.invoice?.branch_id !== d.branchId) throw new Error("NOT_FOUND");
    return rpc<any>("salon_void_invoice", { p_invoice: d.invoiceId, p_user: userId, p_reason: d.reason });
  },
);

const variantSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1).max(80),
  price: z.number().min(0).max(1000000),
  duration_minutes: z.number().int().min(5).max(600),
  buffer_minutes: z.number().int().min(0).max(120),
  tax_rate: z.number().min(0).max(100),
  tax_inclusive: z.boolean(),
  online_bookable: z.boolean(),
  active: z.boolean(),
});

export const saveService = managed(
  z.object({
    branchId: z.string().uuid(),
    service: z.object({
      id: z.string().uuid().optional().nullable(),
      category_id: z.string().uuid(),
      name: z.string().trim().min(2).max(120),
      description: z.string().trim().max(1000).optional().default(""),
      audience: z.enum(["unisex", "men", "women", "children"]),
      active: z.boolean(),
      variants: z.array(variantSchema).min(1).max(20),
    }),
  }),
  async (d, { rpc, userId, access }) => {
    requireRole(access, ["owner", "manager"]);
    return rpc("salon_save_service", { p_branch: d.branchId, p_user: userId, p_payload: d.service });
  },
);

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
export const saveSettings = managed(
  z.object({
    branchId: z.string().uuid(),
    branch: z.object({
      name: z.string().trim().min(2).max(120),
      phone: z.string().trim().max(30).optional().default(""),
      address: z.object({ line1: z.string().trim().max(200), city: z.string().trim().max(80), postal_code: z.string().trim().max(12) }),
      booking_policy: z.object({
        hold_minutes: z.number().int().min(5).max(60),
        deposit_percent: z.number().min(0).max(100),
        cancellation_hours: z.number().int().min(0).max(168),
      }),
    }),
    hours: z.array(z.object({ weekday: z.number().int().min(0).max(6), opens_at: time, closes_at: time }))
      .max(7)
      .refine((hs) => hs.every((h) => h.closes_at > h.opens_at), "Closing time must be after opening time")
      .refine((hs) => new Set(hs.map((h) => h.weekday)).size === hs.length, "Duplicate day"),
    company: z.object({
      company_name: z.string().trim().min(2).max(120),
      legal_name: z.string().trim().max(160).optional().default(""),
      email: z.string().trim().email().or(z.literal("")),
      phone: z.string().trim().max(30).optional().default(""),
      tax_registration: z.string().trim().max(30).optional().default(""),
    }),
  }),
  async (d, { rpc, userId, access }) => {
    requireRole(access, ["owner", "manager"]);
    const { branchId, ...payload } = d;
    return rpc<any>("salon_save_settings", { p_branch: branchId, p_user: userId, p_payload: payload });
  },
);
