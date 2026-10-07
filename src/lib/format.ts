export const inr = (value: number | string | null | undefined) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

export const timeAt = (iso: string | null | undefined, tz = "Asia/Kolkata") =>
  iso
    ? new Intl.DateTimeFormat("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: tz,
      }).format(new Date(iso))
    : "—";

export const dayAt = (iso: string | null | undefined, tz = "Asia/Kolkata") =>
  iso
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: tz,
      }).format(new Date(iso))
    : "—";

export const dateTimeAt = (iso: string | null | undefined, tz = "Asia/Kolkata") =>
  iso ? `${dayAt(iso, tz)} · ${timeAt(iso, tz)}` : "—";

export const todayISO = (tz = "Asia/Kolkata") =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

export const statusLabel = (status: string) =>
  status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export const friendlyError = (error: unknown) => {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const map: Record<string, string> = {
    SLOT_TAKEN: "That time was just taken. Please pick another slot.",
    HOLD_EXPIRED: "Your hold expired before confirmation. Please choose a time again.",
    SERVICE_UNAVAILABLE: "One of the selected services isn't available at this branch.",
    INVALID_STATE: "That change isn't allowed from the current status.",
    NOT_ALLOWED: "You don't have permission to do that.",
    NOT_FOUND: "We couldn't find that record.",
    SELF_APPROVAL: "An expense cannot be approved by the person who submitted it.",
    AMOUNT_EXCEEDS_BALANCE: "The amount is more than the outstanding balance.",
    INVOICE_NOT_ISSUED: "Issue the invoice before recording a payment.",
    NOT_APPROVED: "Only approved expenses can be paid.",
    ALREADY_INVOICED: "This appointment already has an invoice.",
    HAS_PAYMENTS: "This invoice has payments recorded, so it can't be voided. Refund the payments first.",
    REASON_REQUIRED: "Please give a reason for voiding.",
    DUPLICATE_NAME: "Two options of this service have the same name. Use a different name.",
    OWNER_EXISTS: "An owner account already exists for this salon.",
    SESSION_OPEN: "A cash session is already open.",
    NO_SESSION: "Open a cash session first.",
  };
  for (const key of Object.keys(map)) if (raw.includes(key)) return map[key];
  return "Something went wrong and nothing was saved. Please try again.";
};
