import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  char,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (v) => Buffer.from(v),
  fromDriver: (v) => new Uint8Array(v),
});

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());

// ---- Better Auth tables (keys must match Better Auth field names) ----

export const user = pgTable("user", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  defaultCountry: char("default_country", { length: 2 }).notNull().default("US"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable("session", {
  id: id(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: uuid("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const account = pgTable("account", {
  id: id(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: uuid("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verification = pgTable("verification", {
  id: id(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---- App tables (§14) ----

export const groups = pgTable(
  "groups",
  {
    id: id(),
    ownerId: uuid("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    occasion: text("occasion"),
    notes: text("notes"),
    budgetMinor: bigint("budget_minor", { mode: "number" }),
    budgetCurrency: char("budget_currency", { length: 3 }),
    exchangeDate: date("exchange_date"),
    adminParticipates: boolean("admin_participates").notNull().default(false),
    giftsPerPerson: integer("gifts_per_person").notNull().default(1),
    avoidRepeats: boolean("avoid_repeats").notNull().default(true),
    noSwaps: boolean("no_swaps").notNull().default(false),
    singleChain: boolean("single_chain").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("groups_owner_idx").on(t.ownerId),
    check("budget_currency_required", sql`${t.budgetMinor} is null or ${t.budgetCurrency} is not null`),
  ],
);

export const participants = pgTable(
  "participants",
  {
    id: id(),
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    nameKey: text("name_key").notNull(),
    email: text("email"),
    phoneE164: text("phone_e164"),
    household: text("household"),
    isAdmin: boolean("is_admin").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    unique("participants_group_name_key").on(t.groupId, t.nameKey),
    uniqueIndex("one_admin_row").on(t.groupId).where(sql`${t.isAdmin}`),
  ],
);

export const exclusions = pgTable(
  "exclusions",
  {
    id: id(),
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    giverId: uuid("giver_id").notNull().references(() => participants.id, { onDelete: "cascade" }),
    receiverId: uuid("receiver_id").notNull().references(() => participants.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("exclusions_pair").on(t.giverId, t.receiverId),
    check("exclusions_not_self", sql`${t.giverId} <> ${t.receiverId}`),
  ],
);

export const drawStatuses = ["draft", "locked", "cancelled", "archived"] as const;
export type DrawStatus = (typeof drawStatuses)[number];

export const draws = pgTable(
  "draws",
  {
    id: id(),
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    status: text("status").$type<DrawStatus>().notNull(),
    giftsPerPerson: integer("gifts_per_person").notNull(),
    options: jsonb("options").$type<{ avoidRepeats: boolean; noSwaps: boolean; singleChain: boolean }>().notNull(),
    seed: bytea("seed").notNull(),
    engineVersion: text("engine_version").notNull(),
    inputsHash: text("inputs_hash").notNull(),
    method: text("method").notNull(),
    relaxedPreviousDraws: integer("relaxed_previous_draws").notNull().default(0),
    redrawCount: integer("redraw_count").notNull().default(0),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    consentAttestedAt: timestamp("consent_attested_at", { withTimezone: true }),
    deliveryPaidAt: timestamp("delivery_paid_at", { withTimezone: true }),
    deliveryChannels: text("delivery_channels").array(),
    createdAt: createdAt(),
  },
  (t) => [
    check("draws_status", sql`${t.status} in ('draft','locked','cancelled','archived')`),
    uniqueIndex("one_current_draw").on(t.groupId).where(sql`${t.status} in ('draft','locked')`),
  ],
);

export const assignments = pgTable(
  "assignments",
  {
    id: id(),
    drawId: uuid("draw_id").notNull().references(() => draws.id, { onDelete: "cascade" }),
    giverId: uuid("giver_id").notNull().references(() => participants.id, { onDelete: "cascade" }),
    receiverId: uuid("receiver_id").notNull().references(() => participants.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [unique("assignments_edge").on(t.drawId, t.giverId, t.receiverId)],
);

export const revealLinks = pgTable(
  "reveal_links",
  {
    id: id(),
    drawId: uuid("draw_id").notNull().references(() => draws.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id").notNull().references(() => participants.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    firstOpenedAt: timestamp("first_opened_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("one_active_link").on(t.drawId, t.participantId).where(sql`${t.revokedAt} is null`)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("audit_group_created_idx").on(t.groupId, t.createdAt.desc())],
);

// Local-only email sink, used when RESEND_API_KEY is unset (see DECISIONS.md).
export const devEmails = pgTable("dev_emails", {
  id: id(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  text: text("text").notNull(),
  url: text("url"),
  createdAt: createdAt(),
});
