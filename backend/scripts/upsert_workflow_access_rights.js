require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/ceb_tms";
const { DEFAULTS } = require("../src/config/accessRightsDefaults");

async function upsertWorkflowModule() {
  console.log("Connecting to MongoDB at:", MONGODB_URI);
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB.");

  const RolePermission = require("../src/models/RolePermission");

  for (const [role, perms] of Object.entries(DEFAULTS)) {
    const existing = await RolePermission.findOne({ role });
    if (!existing) {
      console.log(`RolePermission for ${role} not found. Creating from defaults...`);
      await RolePermission.create({
        role,
        permissions: perms,
        updatedBy: null,
        updatedAt: new Date()
      });
      console.log(`Created default permissions for ${role}`);
    } else {
      const currentPerms = existing.permissions || new Map();
      const workflowPerm = perms.workflow || { add: false, view: true, edit: false, delete: false };

      // Set workflow module permissions
      if (typeof currentPerms.set === "function") {
        currentPerms.set("workflow", workflowPerm);
      } else {
        currentPerms["workflow"] = workflowPerm;
      }

      existing.permissions = currentPerms;
      existing.updatedAt = new Date();
      await existing.save();
      console.log(`Upserted workflow module for role: ${role}`);
    }
  }

  console.log("Access Rights upsert completed successfully.");
  await mongoose.disconnect();
}

upsertWorkflowModule().catch(err => {
  console.error("Upsert failed:", err);
  process.exit(1);
});
