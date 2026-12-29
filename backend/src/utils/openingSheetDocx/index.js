const { Document, Packer } = require('docx');
const { getA4LandscapeSectionProperties } = require('./shared');
const { formatOpeningSheetAmountsForExport } = require('../amountFormat');
const { buildBuildingRentalDocx } = require('./buildingRental');
const { buildVehicleHiringDocx } = require('./vehicleHiring');
const { buildSecurityServicesDocx } = require('./securityServices');
const { buildJanitorialServicesDocx } = require('./janitorialServices');
const { buildMaterialsSupplyDocx } = require('./materialsSupply');
const { buildMaterial2Docx } = require('./material2');
const { buildLotWiseBidsDocx } = require('./lotWiseBids');
const { buildPolesSupplyDocx } = require('./polesSupply');
const { buildCivilBoqDocx } = require('./civilBoq');

const { buildBoltsNutsDocx } = require('./boltsNuts');
const { buildItRelatedItemsDocx } = require('./itRelatedItems');
const { buildCanteenServicesDocx } = require('./canteenServices');
const { PageOrientation } = require('docx');
const openingConfig = require('../../config/openingSheetConfig');

const BUILDERS = {
  building_rental: buildBuildingRentalDocx,
  vehicle_hiring: buildVehicleHiringDocx,
  security_services: buildSecurityServicesDocx,
  janitorial_services: buildJanitorialServicesDocx,
  canteen_services: buildCanteenServicesDocx,
  material_1: buildMaterialsSupplyDocx,
  material_2: buildBoltsNutsDocx,
  materials_supply: buildMaterialsSupplyDocx,
  circuit_breakers: buildMaterialsSupplyDocx,
  it_related_items: buildItRelatedItemsDocx,
  bolts_nuts: buildBoltsNutsDocx,
  lot_wise_bids: buildLotWiseBidsDocx,
  poles_supply: buildPolesSupplyDocx,
  civil_boq_numbered: buildCivilBoqDocx,
  civil_boq_named: buildCivilBoqDocx
};

/**
 * Main entry used by openingSheetController.
 * Maps data.sheetType to the corresponding builder, creates an A4 Landscape Document,
 * and returns a Buffer.
 *
 * @param {object} data
 * @returns {Promise<Buffer>}
 */
async function generateOpeningSheetDocx(data = {}) {
  const normalizedType = openingConfig.normalizeSheetType(data.sheetType || 'building_rental');
  const type = normalizedType || 'building_rental';
  const builder = BUILDERS[type];

  if (!builder) {
    throw new Error(`Unknown opening sheet type: ${type}`);
  }

  const formattedData = formatOpeningSheetAmountsForExport(data);
  const paragraphs = builder(formattedData);

  const sectionProps =
    type === 'canteen_services'
      ? {
          page: {
            size: {
              width: 11906,
              height: 16838,
              orientation: PageOrientation.PORTRAIT
            },
            margin: {
              top: 680,
              bottom: 680,
              left: 720,
              right: 720
            }
          }
        }
      : type === 'it_related_items'
        ? {
            page: {
              size: {
                orientation: PageOrientation.LANDSCAPE,
                width: 11906,
                height: 16838
              },
              margin: {
                top: 454,
                bottom: 454,
                left: 567,
                right: 567
              }
            }
          }
        : getA4LandscapeSectionProperties();

  const doc = new Document({
    sections: [
      {
        properties: sectionProps,
        children: paragraphs
      }
    ]
  });

  return Packer.toBuffer(doc);
}

module.exports = {
  generateOpeningSheetDocx,
  BUILDERS
};
