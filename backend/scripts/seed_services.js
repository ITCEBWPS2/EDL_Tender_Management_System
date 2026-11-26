const mongoose = require('mongoose');

async function seed() {
  await mongoose.connect('mongodb://127.0.0.1:27017/ceb_tms');
  const Record = mongoose.connection.collection('records');
  const ServiceRecord = mongoose.connection.collection('servicerecords');
  const Supplier = mongoose.connection.collection('suppliers');

  let sup1 = await Supplier.findOne({ name: 'Lanka Security Solutions (Pvt) Ltd' });
  if (!sup1) {
    const res = await Supplier.insertOne({
      name: 'Lanka Security Solutions (Pvt) Ltd',
      contact: '0112345678',
      email: 'info@lankasecurity.lk',
      created_at: new Date(),
      updated_at: new Date()
    });
    sup1 = { _id: res.insertedId, name: 'Lanka Security Solutions (Pvt) Ltd' };
  }

  let sup2 = await Supplier.findOne({ name: 'Ceylon Janitorial & Hygiene Services' });
  if (!sup2) {
    const res = await Supplier.insertOne({
      name: 'Ceylon Janitorial & Hygiene Services',
      contact: '0119876543',
      email: 'clean@ceylonjanitorial.lk',
      created_at: new Date(),
      updated_at: new Date()
    });
    sup2 = { _id: res.insertedId, name: 'Ceylon Janitorial & Hygiene Services' };
  }

  let sup3 = await Supplier.findOne({ name: 'Maga Engineering & Construction PLC' });
  if (!sup3) {
    const res = await Supplier.insertOne({
      name: 'Maga Engineering & Construction PLC',
      contact: '0114445555',
      email: 'build@maga.lk',
      created_at: new Date(),
      updated_at: new Date()
    });
    sup3 = { _id: res.insertedId, name: 'Maga Engineering & Construction PLC' };
  }

  // Tenders:
  let t1 = await Record.findOne({ tender_number: 'WPSII/T/2026/002' });
  if (!t1) {
    const res = await Record.insertOne({
      tender_number: 'WPSII/T/2026/002',
      category: 'Services',
      description: 'Provision of Security Services for WPS II Grid Substations',
      bid_open_date: new Date('2026-01-15'),
      approved_date: new Date('2026-02-20'),
      awarded_to: sup1.name,
      awarded_supplier: sup1._id,
      status: 'Awarded',
      created_at: new Date(),
      updated_at: new Date()
    });
    t1 = { _id: res.insertedId, tender_number: 'WPSII/T/2026/002' };
  }

  let t2 = await Record.findOne({ tender_number: 'WPSII/T/2026/003' });
  if (!t2) {
    const res = await Record.insertOne({
      tender_number: 'WPSII/T/2026/003',
      category: 'Services',
      description: 'Janitorial & Cleaning Services for CEB Regional Complex',
      bid_open_date: new Date('2026-01-22'),
      approved_date: new Date('2026-03-01'),
      awarded_to: sup2.name,
      awarded_supplier: sup2._id,
      status: 'Awarded',
      created_at: new Date(),
      updated_at: new Date()
    });
    t2 = { _id: res.insertedId, tender_number: 'WPSII/T/2026/003' };
  }

  let t3 = await Record.findOne({ tender_number: 'WPSII/T/2026/004' });
  if (!t3) {
    const res = await Record.insertOne({
      tender_number: 'WPSII/T/2026/004',
      category: 'Services',
      description: 'Routine Building Maintenance and Civil Repairs for Substation Offices',
      bid_open_date: new Date('2026-02-10'),
      approved_date: new Date('2026-03-15'),
      awarded_to: sup3.name,
      awarded_supplier: sup3._id,
      status: 'Awarded',
      created_at: new Date(),
      updated_at: new Date()
    });
    t3 = { _id: res.insertedId, tender_number: 'WPSII/T/2026/004' };
  }

  let t4 = await Record.findOne({ tender_number: 'WPSII/T/2026/005' });
  if (!t4) {
    const res = await Record.insertOne({
      tender_number: 'WPSII/T/2026/005',
      category: 'Services',
      description: 'Hiring of 4WD Double Cabs for Transmission Project Field Visits',
      bid_open_date: new Date('2026-03-05'),
      status: 'Under Evaluation',
      created_at: new Date(),
      updated_at: new Date()
    });
    t4 = { _id: res.insertedId, tender_number: 'WPSII/T/2026/005' };
  }

  let t5 = await Record.findOne({ tender_number: 'WPSII/T/2026/006' });
  if (!t5) {
    const res = await Record.insertOne({
      tender_number: 'WPSII/T/2026/006',
      category: 'Services',
      description: 'Specialized Vegetation Management along 220kV Corridor',
      bid_open_date: new Date('2026-02-28'),
      status: 'Reject',
      remark: 'Re-tender 2026/057',
      created_at: new Date(),
      updated_at: new Date()
    });
    t5 = { _id: res.insertedId, tender_number: 'WPSII/T/2026/006' };
  }

  await ServiceRecord.deleteMany({ record_id: { $in: [t1._id, t2._id, t3._id, t4._id, t5._id] } });

  await ServiceRecord.insertMany([
    {
      record_id: t1._id,
      tender_number: 'WPSII/T/2026/002',
      service_type: 'Security',
      description: 'Provision of Security Services for WPS II Grid Substations',
      awarded_supplier: sup1._id,
      awarded_supplier_name: sup1.name,
      awarded_date: new Date('2026-02-20'),
      awarded_price: 16836000.00,
      awarded_price_ex_vat: 16836000.00,
      contract_start_date: new Date('2026-03-16'),
      contract_end_date: new Date('2027-03-15'),
      performance_bond_expiry: new Date('2027-04-15'),
      note: '',
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      record_id: t2._id,
      tender_number: 'WPSII/T/2026/003',
      service_type: 'Janitorial',
      description: 'Janitorial & Cleaning Services for CEB Regional Complex',
      awarded_supplier: sup2._id,
      awarded_supplier_name: sup2.name,
      awarded_date: new Date('2026-03-01'),
      awarded_price: 5400000.00,
      awarded_price_ex_vat: 5400000.00,
      contract_start_date: new Date('2026-04-01'),
      contract_end_date: new Date('2027-03-31'),
      performance_bond_expiry: new Date('2027-05-15'),
      note: '',
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      record_id: t3._id,
      tender_number: 'WPSII/T/2026/004',
      service_type: 'Building',
      description: 'Routine Building Maintenance and Civil Repairs for Substation Offices',
      awarded_supplier: sup3._id,
      awarded_supplier_name: sup3.name,
      awarded_date: new Date('2026-03-15'),
      awarded_price: 8250000.00,
      awarded_price_ex_vat: 8250000.00,
      contract_start_date: new Date('2026-04-15'),
      contract_end_date: new Date('2027-04-14'),
      performance_bond_expiry: new Date('2027-06-01'),
      note: '',
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      record_id: t4._id,
      tender_number: 'WPSII/T/2026/005',
      service_type: 'Vehicle',
      description: 'Hiring of 4WD Double Cabs for Transmission Project Field Visits',
      awarded_supplier: null,
      awarded_supplier_name: '',
      awarded_date: null,
      awarded_price: 0,
      awarded_price_ex_vat: null,
      contract_start_date: null,
      contract_end_date: null,
      performance_bond_expiry: null,
      note: '',
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      record_id: t5._id,
      tender_number: 'WPSII/T/2026/006',
      service_type: 'Retender',
      description: 'Specialized Vegetation Management along 220kV Corridor',
      awarded_supplier: null,
      awarded_supplier_name: '',
      awarded_date: null,
      awarded_price: 0,
      awarded_price_ex_vat: null,
      contract_start_date: null,
      contract_end_date: null,
      performance_bond_expiry: null,
      note: 'Re-tender 2026/057',
      created_at: new Date(),
      updated_at: new Date()
    }
  ]);

  console.log('Successfully seeded 5 service records!');
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
