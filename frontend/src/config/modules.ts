/**
 * MODULES CONFIG — Frontend mirror of backend/src/config/modules.js
 * Keep in sync manually when adding new modules.
 */
export interface ModuleDefinition {
  key: string;
  label: string;
  description: string;
}

export const MODULES: ModuleDefinition[] = [
  { key: "dashboard",          label: "Dashboard",             description: "Role-specific dashboard home page with stats and quick links" },
  { key: "tender_records",     label: "Tender Records",        description: "View the tender records list and individual record details" },
  { key: "tender_information", label: "Tender Information",    description: "Clerk 1 section: tender number, PL code, category, important dates, BEC committee" },
  { key: "bidder_details",     label: "Bidder Details",        description: "Clerk 2 section: bidder selection, approved date, service agreement dates" },
  { key: "manage_tender",      label: "Manage Tender",         description: "Clerk 2 section: PPC, Poles, Materials, Service records management" },
  { key: "bonds",              label: "Bonds",                 description: "Clerk 3 section: bid bond and performance bond fields" },
  { key: "remarks_status",     label: "Remarks & Status",      description: "Tender status, remark and final remark fields" },
  { key: "workflow",           label: "Workflow",              description: "Sequential tender approval stage submission, return and completion" },
  { key: "bec_emails",         label: "BEC Emails",            description: "View and resend BEC Committee appointment emails" },
  { key: "suppliers",          label: "Suppliers",             description: "Supplier / bidder master list management" },
  { key: "documents",          label: "Documents",             description: "Upload, view and delete file attachments on tender records" },
  { key: "reports",            label: "Reports / Export",      description: "Export tender data to Excel or PDF" },
  { key: "user_management",    label: "User Management",       description: "Create, edit, activate/deactivate and delete system users" },
  { key: "audit_log",          label: "Audit Log",             description: "Read-only view of all system events and changes" },
  { key: "access_rights",      label: "Access Rights",         description: "Manage role permissions (super_admin only — always locked)" }
];

export type ModuleKey = typeof MODULES[number]["key"];
export const MODULE_KEYS: Set<ModuleKey> = new Set(MODULES.map(m => m.key));
export const LOCKED_MODULES: ModuleKey[] = ["access_rights"];
