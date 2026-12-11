/**
 * Migration Script Wrapper: Migrate legacy 'materials_supply' opening sheet type to 'material_1'
 *
 * Dry-run (default, no DB changes):
 *   node backend/migrations/migrate_materials_supply_to_material_1.js
 *
 * Apply changes:
 *   node backend/migrations/migrate_materials_supply_to_material_1.js --apply
 */

const { migrateMaterialsSupplyToMaterial1 } = require('../scripts/migrate_materials_supply_to_material_1');

if (require.main === module) {
  const applyFlag = process.argv.includes('--apply');
  migrateMaterialsSupplyToMaterial1({ apply: applyFlag });
}

module.exports = { migrateMaterialsSupplyToMaterial1 };
