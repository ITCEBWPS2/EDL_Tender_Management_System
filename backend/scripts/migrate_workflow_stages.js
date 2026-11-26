require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/ceb_tms";

async function migrateWorkflowStages() {
  console.log("Connecting to MongoDB at:", MONGODB_URI);
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB.");

  const Record = require("../src/models/Record");
  // Query raw collection documents so Mongoose schema defaults don't mask unmigrated fields
  const docs = await Record.collection.find({}).toArray();
  console.log(`Found ${docs.length} raw tender records to evaluate for workflow stage migration.`);

  let updatedCount = 0;
  let alreadySetCount = 0;

  for (const doc of docs) {
    if (doc.workflow_stage && ['clerk1_pending', 'clerk2_pending', 'clerk3_pending', 'completed'].includes(doc.workflow_stage)) {
      alreadySetCount++;
      continue;
    }

    const hasTenderNum = !!(doc.tender_number && String(doc.tender_number).trim());
    const hasCategory = !!(doc.category && String(doc.category).trim());
    const hasRelevantTo = !!(doc.relevant_to && String(doc.relevant_to).trim());
    const hasDesc = !!(doc.description && String(doc.description).trim());

    // Clerk 1 fields are filled
    const isClerk1Filled = hasTenderNum && hasCategory && hasRelevantTo && hasDesc;
    const initialStage = isClerk1Filled ? 'clerk2_pending' : 'clerk1_pending';

    const history = [
      {
        stage: initialStage,
        action: isClerk1Filled ? 'submitted' : 'reopened',
        by: null,
        by_name: 'Migration Script',
        by_email: 'system',
        role: 'system',
        note: isClerk1Filled ? 'Existing tender migrated to clerk2_pending (Clerk 1 fields filled)' : 'Existing tender initialized at clerk1_pending',
        at: new Date()
      }
    ];

    await Record.collection.updateOne(
      { _id: doc._id },
      {
        $set: {
          workflow_stage: initialStage,
          workflow_history: history
        }
      }
    );
    updatedCount++;
  }

  console.log(`Migration finished. Updated: ${updatedCount}, Already set: ${alreadySetCount}, Total: ${docs.length}`);
  await mongoose.disconnect();
}

migrateWorkflowStages().catch(err => {
  console.error("Migration failed:", err);
  process.exit(1);
});
