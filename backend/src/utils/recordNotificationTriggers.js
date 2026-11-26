// Placeholder implementation for record notification triggers.
// Currently used only for the `handleRecordTransitions` function imported by
// `recordController.js`. This stub can be expanded later with actual notification
// logic (e.g., creating NotificationLog entries, sending emails, etc.).

/**
 * Handle transitions for a record.
 * @param {object} record - The record object that changed.
 * @param {string} previousStatus - The status before the change.
 * @param {string} newStatus - The status after the change.
 * @returns {Promise<void>} Resolves when processing is complete.
 */
async function handleRecordTransitions(record, previousStatus, newStatus) {
  // Basic stub: log the transition. Real implementation may create a
  // NotificationLog entry, send emails, or trigger other side‑effects.
  console.log('[RecordTransition] Record', record?._id ?? record?.id, 'from', previousStatus, 'to', newStatus);
  // No operation needed for now.
}

module.exports = { handleRecordTransitions };

