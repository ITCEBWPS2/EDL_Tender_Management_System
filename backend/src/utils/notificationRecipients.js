// Placeholder utility to determine notification recipients for a record.
// In a full implementation this would query users, staff, or stakeholders
// based on the record's details. For now we return an empty array to avoid
// crashing the deadline reminder job.

/**
 * Get an array of recipient objects for a given record.
 * Each recipient should have at least an `email` property.
 * @param {object} record The record document.
 * @returns {Promise<Array<{email:string}>>} List of recipients.
 */
async function getNotificationRecipients(record) {
  // TODO: Implement actual logic. For now return empty list.
  return [];
}

module.exports = { getNotificationRecipients };

