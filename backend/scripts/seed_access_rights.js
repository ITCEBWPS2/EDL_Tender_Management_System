require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/ceb_tms";

const DEFAULTS = {
  super_admin: {
    dashboard:          { add: false, view: true,  edit: false, delete: false },
    tender_records:     { add: true,  view: true,  edit: true,  delete: true  },
    tender_information: { add: true,  view: true,  edit: true,  delete: true  },
    bidder_details:     { add: true,  view: true,  edit: true,  delete: true  },
    manage_tender:      { add: true,  view: true,  edit: true,  delete: true  },
    bonds:              { add: true,  view: true,  edit: true,  delete: true  },
    remarks_status:     { add: true,  view: true,  edit: true,  delete: true  },
    workflow:           { add: true,  view: true,  edit: true,  delete: true  },
    suppliers:          { add: true,  view: true,  edit: true,  delete: true  },
    documents:          { add: true,  view: true,  edit: true,  delete: true  },
    reports:            { add: false, view: true,  edit: false, delete: false },
    user_management:    { add: true,  view: true,  edit: true,  delete: true  },
    audit_log:          { add: false, view: true,  edit: false, delete: false },
    access_rights:      { add: true,  view: true,  edit: true,  delete: true  }
  },
  admin: {
    dashboard:          { add: false, view: true,  edit: false, delete: false },
    tender_records:     { add: true,  view: true,  edit: true,  delete: true  },
    tender_information: { add: true,  view: true,  edit: true,  delete: true  },
    bidder_details:     { add: true,  view: true,  edit: true,  delete: true  },
    manage_tender:      { add: true,  view: true,  edit: true,  delete: true  },
    bonds:              { add: true,  view: true,  edit: true,  delete: true  },
    remarks_status:     { add: true,  view: true,  edit: true,  delete: true  },
    workflow:           { add: true,  view: true,  edit: true,  delete: true  },
    suppliers:          { add: true,  view: true,  edit: true,  delete: true  },
    documents:          { add: true,  view: true,  edit: true,  delete: true  },
    reports:            { add: false, view: true,  edit: false, delete: false },
    user_management:    { add: true,  view: true,  edit: true,  delete: true  },
    audit_log:          { add: false, view: true,  edit: false, delete: false },
    access_rights:      { add: false, view: false, edit: false, delete: false }
  },
  ce_com: {
    dashboard:          { add: false, view: true,  edit: false, delete: false },
    tender_records:     { add: false, view: true,  edit: false, delete: false },
    tender_information: { add: false, view: true,  edit: false, delete: false },
    bidder_details:     { add: false, view: true,  edit: false, delete: false },
    manage_tender:      { add: false, view: true,  edit: false, delete: false },
    bonds:              { add: false, view: true,  edit: false, delete: false },
    remarks_status:     { add: false, view: true,  edit: false, delete: false },
    workflow:           { add: false, view: true,  edit: false, delete: false },
    suppliers:          { add: false, view: true,  edit: false, delete: false },
    documents:          { add: false, view: true,  edit: false, delete: false },
    reports:            { add: false, view: true,  edit: false, delete: false },
    user_management:    { add: false, view: false, edit: false, delete: false },
    audit_log:          { add: false, view: false, edit: false, delete: false },
    access_rights:      { add: false, view: false, edit: false, delete: false }
  },
  clerk1: {
    dashboard:          { add: false, view: true,  edit: false, delete: false },
    tender_records:     { add: true,  view: true,  edit: true,  delete: false },
    tender_information: { add: true,  view: true,  edit: true,  delete: false },
    bidder_details:     { add: false, view: true,  edit: false, delete: false },
    manage_tender:      { add: false, view: true,  edit: false, delete: false },
    bonds:              { add: false, view: true,  edit: false, delete: false },
    remarks_status:     { add: true,  view: true,  edit: true,  delete: false },
    workflow:           { add: false, view: true,  edit: true,  delete: false },
    suppliers:          { add: true,  view: true,  edit: false, delete: false },
    documents:          { add: true,  view: true,  edit: false, delete: false },
    reports:            { add: false, view: true,  edit: false, delete: false },
    user_management:    { add: false, view: false, edit: false, delete: false },
    audit_log:          { add: false, view: false, edit: false, delete: false },
    access_rights:      { add: false, view: false, edit: false, delete: false }
  },
  clerk2: {
    dashboard:          { add: false, view: true,  edit: false, delete: false },
    tender_records:     { add: true,  view: true,  edit: true,  delete: false },
    tender_information: { add: false, view: true,  edit: false, delete: false },
    bidder_details:     { add: true,  view: true,  edit: true,  delete: false },
    manage_tender:      { add: true,  view: true,  edit: true,  delete: false },
    bonds:              { add: false, view: true,  edit: false, delete: false },
    remarks_status:     { add: true,  view: true,  edit: true,  delete: false },
    workflow:           { add: false, view: true,  edit: true,  delete: false },
    suppliers:          { add: true,  view: true,  edit: false, delete: false },
    documents:          { add: true,  view: true,  edit: false, delete: false },
    reports:            { add: false, view: true,  edit: false, delete: false },
    user_management:    { add: false, view: false, edit: false, delete: false },
    audit_log:          { add: false, view: false, edit: false, delete: false },
    access_rights:      { add: false, view: false, edit: false, delete: false }
  },
  clerk3: {
    dashboard:          { add: false, view: true,  edit: false, delete: false },
    tender_records:     { add: false, view: true,  edit: true,  delete: false },
    tender_information: { add: false, view: true,  edit: false, delete: false },
    bidder_details:     { add: false, view: true,  edit: false, delete: false },
    manage_tender:      { add: false, view: true,  edit: false, delete: false },
    bonds:              { add: true,  view: true,  edit: true,  delete: false },
    remarks_status:     { add: true,  view: true,  edit: true,  delete: false },
    workflow:           { add: false, view: true,  edit: true,  delete: false },
    suppliers:          { add: false, view: true,  edit: false, delete: false },
    documents:          { add: true,  view: true,  edit: false, delete: false },
    reports:            { add: false, view: true,  edit: false, delete: false },
    user_management:    { add: false, view: false, edit: false, delete: false },
    audit_log:          { add: false, view: false, edit: false, delete: false },
    access_rights:      { add: false, view: false, edit: false, delete: false }
  },
  user: {
    dashboard:          { add: false, view: true,  edit: false, delete: false },
    tender_records:     { add: false, view: true,  edit: false, delete: false },
    tender_information: { add: false, view: true,  edit: false, delete: false },
    bidder_details:     { add: false, view: true,  edit: false, delete: false },
    manage_tender:      { add: false, view: true,  edit: false, delete: false },
    bonds:              { add: false, view: true,  edit: false, delete: false },
    remarks_status:     { add: false, view: true,  edit: false, delete: false },
    workflow:           { add: false, view: true,  edit: false, delete: false },
    suppliers:          { add: false, view: true,  edit: false, delete: false },
    documents:          { add: false, view: true,  edit: false, delete: false },
    reports:            { add: false, view: false, edit: false, delete: false },
    user_management:    { add: false, view: false, edit: false, delete: false },
    audit_log:          { add: false, view: false, edit: false, delete: false },
    access_rights:      { add: false, view: false, edit: false, delete: false }
  }
};

async function seed() {
  const force = process.argv.includes("--force");
  console.log("Connecting to MongoDB at:", MONGODB_URI);
  await mongoose.connect(MONGODB_URI);
  console.log("Connected.");
  const RolePermission = require("../src/models/RolePermission");
  const count = await RolePermission.countDocuments();
  if (count > 0 && !force) {
    console.log(`Collection already has ${count} documents. Skipping (use --force to overwrite).`);
    await mongoose.disconnect(); return;
  }
  if (force) { await RolePermission.deleteMany({}); console.log("Cleared existing."); }
  for (const [role, perms] of Object.entries(DEFAULTS)) {
    await RolePermission.findOneAndUpdate({ role }, { role, permissions: perms, updatedBy: null, updatedAt: new Date() }, { upsert: true, new: true });
    console.log("  Seeded:", role);
  }
  console.log("Done."); await mongoose.disconnect();
}
seed().catch(e => { console.error(e); process.exit(1); });
