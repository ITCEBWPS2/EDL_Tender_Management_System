require('dotenv').config();
const mongoose = require('mongoose');
const connectMongoDB = require('../src/config/mongodb');
const Record = require('../src/models/Record');
const Supplier = require('../src/models/Supplier');
const MaterialRecord = require('../src/models/MaterialRecord');

async function seed() {
  await connectMongoDB();
  console.log('Connected to DB');

  // Find or create test supplier "Sierra Cables PLC"
  let sierra = await Supplier.findOne({ name: /Sierra Cables/i });
  if (!sierra) {
    sierra = await Supplier.create({
      name: 'Sierra Cables PLC',
      contact_person: 'Mr. Perera',
      email: 'sales@sierracables.lk',
      phone: '0112345678',
      address: 'Colombo, Sri Lanka'
    });
    console.log('Created supplier Sierra Cables PLC');
  }

  // Find or create another supplier "Kelani Cables PLC"
  let kelani = await Supplier.findOne({ name: /Kelani Cables/i });
  if (!kelani) {
    kelani = await Supplier.create({
      name: 'Kelani Cables PLC',
      contact_person: 'Mr. Silva',
      email: 'info@kelanicables.lk',
      phone: '0118765432',
      address: 'Kelaniya, Sri Lanka'
    });
    console.log('Created supplier Kelani Cables PLC');
  }

  // Find or create a Tender e.g. WPSII/T/2026/001
  let tenderT = await Record.findOne({ tender_number: 'WPSII/T/2026/001' });
  if (!tenderT) {
    tenderT = await Record.create({
      tender_number: 'WPSII/T/2026/001',
      pl_code: 'A0001',
      title: 'Supply of Underground Distribution Cables for WPS II',
      description: 'Supply of Underground Distribution Cables',
      category: 'Materials',
      status: 'Awarded',
      current_step: 'Awarded',
      approved_date: new Date('2026-04-10'),
      awarded_to: 'Sierra Cables PLC',
      awarded_supplier: sierra._id
    });
    console.log('Created tender WPSII/T/2026/001');
  }

  // Find or create a Quotation e.g. WPSII/Q/2026/002
  let tenderQ = await Record.findOne({ tender_number: 'WPSII/Q/2026/002' });
  if (!tenderQ) {
    tenderQ = await Record.create({
      tender_number: 'WPSII/Q/2026/002',
      pl_code: 'A0002',
      title: 'Quotation for Station Batteries and Accessories',
      description: 'Station Batteries and Accessories',
      category: 'Materials',
      status: 'Awarded',
      current_step: 'Awarded',
      approved_date: new Date('2026-05-15'),
      awarded_to: 'Kelani Cables PLC',
      awarded_supplier: kelani._id
    });
    console.log('Created quotation WPSII/Q/2026/002');
  }

  // Clean old test materials for these tenders
  await MaterialRecord.deleteMany({
    tender_number: { $in: ['WPSII/T/2026/001', 'WPSII/Q/2026/002'] }
  });

  const awardGroupSierra = 'AWARD-SIERRA-01';
  const sharedAwardDate = new Date('2026-04-15');
  const sharedPaymentDate = new Date('2026-06-30');
  const sharedTotalPrice = 32064298.66; // Sierra Cables PLC lump sum award total

  // 1. Three cable items awarded together to Sierra Cables PLC (shared group, one total price)
  await MaterialRecord.create([
    {
      record_id: tenderT._id,
      tender_number: tenderT.tender_number,
      item_code: 'L0727',
      description: '33kV 3C 240 sqmm XLPE Insulated Underground Aluminium Power Cable',
      quantity: 500,
      unit: 'm',
      unit_price: 24500.00,
      total_price: 12250000.00,
      awarded_supplier: sierra._id,
      awarded_to: sierra.name,
      award_date: sharedAwardDate,
      award_group_id: awardGroupSierra,
      award_total_price: sharedTotalPrice,
      payment_date: sharedPaymentDate
    },
    {
      record_id: tenderT._id,
      tender_number: tenderT.tender_number,
      item_code: 'L0728',
      description: '33kV 3C 185 sqmm XLPE Insulated Underground Aluminium Power Cable',
      quantity: 1000,
      unit: 'm',
      unit_price: 15200.00,
      total_price: 15200000.00,
      awarded_supplier: sierra._id,
      awarded_to: sierra.name,
      award_date: sharedAwardDate,
      award_group_id: awardGroupSierra,
      award_total_price: sharedTotalPrice,
      payment_date: sharedPaymentDate
    },
    {
      record_id: tenderT._id,
      tender_number: tenderT.tender_number,
      item_code: 'L0729',
      description: '33kV Heat Shrinkable Cable Straight Through Jointing Kits for 240 sqmm',
      quantity: 86,
      unit: 'Sets',
      unit_price: 53654.64,
      total_price: 4614298.66,
      awarded_supplier: sierra._id,
      awarded_to: sierra.name,
      award_date: sharedAwardDate,
      award_group_id: awardGroupSierra,
      award_total_price: sharedTotalPrice,
      payment_date: sharedPaymentDate
    }
  ]);
  console.log('Created 3 cable items awarded together to Sierra Cables PLC');

  // 2. One "No PL" Quotation item with a unit price
  await MaterialRecord.create({
    record_id: tenderQ._id,
    tender_number: tenderQ.tender_number,
    item_code: 'No PL',
    description: '12V 26Ah AGM VRLA Sealed Lead Acid Battery Terminal Type -M5',
    quantity: 50,
    unit: 'Nos',
    unit_price: 26650.62,
    total_price: 1332531.00,
    awarded_supplier: kelani._id,
    awarded_to: kelani.name,
    award_date: new Date('2026-05-20'),
    award_group_id: '',
    award_total_price: null,
    payment_date: new Date('2026-07-15')
  });
  console.log('Created No PL quotation item with unit price');

  // 3. A few items without an award
  await MaterialRecord.create([
    {
      record_id: tenderT._id,
      tender_number: tenderT.tender_number,
      item_code: 'E0111',
      description: 'Earthing Rods 5/8 inch x 8ft Copper Clad with Clamps',
      quantity: 5000,
      unit: 'Nos',
      unit_price: 3200.00,
      total_price: 16000000.00,
      awarded_supplier: null,
      awarded_to: '',
      award_date: null,
      award_group_id: '',
      award_total_price: null,
      payment_date: null
    },
    {
      record_id: tenderT._id,
      tender_number: tenderT.tender_number,
      item_code: 'W0703',
      description: 'Galvanized Steel Stay Wire 7/8 SWG Grade 700',
      quantity: 2500,
      unit: 'kg',
      unit_price: 850.00,
      total_price: 2125000.00,
      awarded_supplier: null,
      awarded_to: '',
      award_date: null,
      award_group_id: '',
      award_total_price: null,
      payment_date: null
    }
  ]);
  console.log('Created 2 unawarded material items');

  console.log('Seeding materials successfully completed');
  process.exit(0);
}

seed().catch(err => {
  console.error('Seed error:', err);
  process.exit(1);
});
