const mongoose = require('mongoose');
const Committee = require('../models/Committee');
const AuditLog = require('../utils/auditLogger');
const { sendNotification } = require('../utils/notificationHelper');

const formatCommittee = (committee) => {
  if (!committee) return null;

  const id = committee._id.toString();

  return {
    _id: id,
    id,
    committeeNumber: committee.committee_number || '',
    chairman: committee.member1 || '',
    member1: committee.member1 || '', // for backwards compat
    member2: committee.member2 || '',
    member3: committee.member3 || '',
    member4: committee.member4 || '',
    member1StaffId: committee.member1_staff_id || null,
    member2StaffId: committee.member2_staff_id || null,
    member3StaffId: committee.member3_staff_id || null,
    member4StaffId: committee.member4_staff_id || null,
    additionalMembersStaffIds: Array.isArray(committee.additional_members_staff_ids)
      ? committee.additional_members_staff_ids
      : [],
    additionalMembers: Array.isArray(committee.additional_members)
      ? committee.additional_members
      : [],
    appointedDate: committee.appointed_date
      ? committee.appointed_date.toISOString().slice(0, 10)
      : '',
    status: committee.status || 'Active',
    createdBy: committee.created_by || null,
    createdByName: committee.created_by_name || (committee.created_by && committee.created_by.name ? committee.created_by.name : ''),
    createdAt: committee.created_at,
    updatedAt: committee.updated_at
  };
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

exports.list = async (req, res, next) => {
  try {
    const filter = {};
    // If not Admin or Super Admin, only return Active committees for dropdowns
    const userRole = (req.user?.role || '').toLowerCase();
    const isAdmin = userRole === 'admin' || userRole === 'super_admin';
    if (!isAdmin) {
      filter.status = 'Active';
    }

    const committees = await Committee.find(filter)
      .populate('created_by', 'name email')
      .sort({ created_at: -1 });

    res.json(committees.map(formatCommittee));
  } catch (err) {
    next(err);
  }
};

exports.adminList = async (req, res, next) => {
  try {
    const committees = await Committee.find({})
      .populate('created_by', 'name email')
      .sort({ created_at: -1 });

    res.json(committees.map(formatCommittee));
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const committeeNumber = (req.body.committeeNumber || req.body.committee_number || '').trim();

    // Support both formats:
    // Format A (new user request): { chairman, member1, member2, member3 }
    // Format B (legacy): { member1 (chairman), member2, member3, member4 }
    let member1Val, member2Val, member3Val, member4Val;
    if (req.body.chairman !== undefined) {
      member1Val = String(req.body.chairman).trim();
      member2Val = String(req.body.member1 || '').trim();
      member3Val = String(req.body.member2 || '').trim();
      member4Val = req.body.member3 ? String(req.body.member3).trim() : '';
    } else {
      member1Val = String(req.body.member1 || '').trim();
      member2Val = String(req.body.member2 || '').trim();
      member3Val = req.body.member3 ? String(req.body.member3).trim() : '';
      member4Val = req.body.member4 ? String(req.body.member4).trim() : '';
    }

    const additionalMembers = Array.isArray(req.body.additionalMembers)
      ? req.body.additionalMembers
      : Array.isArray(req.body.additional_members)
        ? req.body.additional_members
        : [];

    const appointedDate = req.body.appointedDate || req.body.appointed_date;
    const status = req.body.status || 'Active';

    const createdBy = req.user?._id || req.user?.id || null;
    const createdByName = req.user?.name || req.user?.email || 'Clerk 1';

    const committee = await Committee.create({
      committee_number: committeeNumber,
      member1: member1Val,
      member1_staff_id: req.body.member1StaffId || req.body.chairmanStaffId || null,
      member2: member2Val,
      member2_staff_id: req.body.member2StaffId || req.body.member1StaffId_actual || null,
      member3: member3Val,
      member3_staff_id: req.body.member3StaffId || req.body.member2StaffId_actual || null,
      member4: member4Val,
      member4_staff_id: req.body.member4StaffId || req.body.member3StaffId_actual || null,
      additional_members: additionalMembers,
      additional_members_staff_ids: Array.isArray(req.body.additionalMembersStaffIds)
        ? req.body.additionalMembersStaffIds
        : [],
      appointed_date: appointedDate
        ? new Date(String(appointedDate).slice(0, 10))
        : new Date(),
      status,
      created_by: createdBy,
      created_by_name: createdByName
    });

    const item = formatCommittee(committee);

    // Audit log
    await AuditLog.create({
      user: req.user?.email,
      type: 'create:committee',
      message: `Created committee ${item.committeeNumber}`
    }).catch(err => console.error('AuditLog error:', err));

    // Send notification to Admin
    try {
      await sendNotification({
        role: 'admin',
        title: 'New Committee Added',
        message: `${createdByName} added new committee ${item.committeeNumber}`,
        type: 'committee'
      });
    } catch (notifErr) {
      console.warn('Notification error on committee create:', notifErr.message);
    }

    res.status(201).json(item);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({
        message: 'Committee number already exists'
      });
    }
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const committee = await Committee.findById(req.params.id);

    if (!committee) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    res.json(formatCommittee(committee));
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const committee = await Committee.findById(req.params.id);

    if (!committee) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    if (req.body.committeeNumber !== undefined) {
      committee.committee_number = req.body.committeeNumber;
    } else if (req.body.committee_number !== undefined) {
      committee.committee_number = req.body.committee_number;
    }

    if (req.body.chairman !== undefined) {
      committee.member1 = req.body.chairman;
    } else if (req.body.member1 !== undefined) {
      committee.member1 = req.body.member1;
    }

    if (req.body.chairman !== undefined && req.body.member1 !== undefined) {
      committee.member2 = req.body.member1;
    } else if (req.body.member2 !== undefined) {
      committee.member2 = req.body.member2;
    }

    if (req.body.chairman !== undefined && req.body.member2 !== undefined) {
      committee.member3 = req.body.member2;
    } else if (req.body.member3 !== undefined) {
      committee.member3 = req.body.member3 || '';
    }

    if (req.body.chairman !== undefined && req.body.member3 !== undefined) {
      committee.member4 = req.body.member3 || '';
    } else if (req.body.member4 !== undefined) {
      committee.member4 = req.body.member4 || '';
    }

    if (req.body.additionalMembers !== undefined) {
      committee.additional_members =
        Array.isArray(req.body.additionalMembers)
          ? req.body.additionalMembers
          : [];
    } else if (req.body.additional_members !== undefined) {
      committee.additional_members =
        Array.isArray(req.body.additional_members)
          ? req.body.additional_members
          : [];
    }

    const rawAppointedDate =
      req.body.appointedDate !== undefined
        ? req.body.appointedDate
        : req.body.appointed_date;

    if (rawAppointedDate !== undefined) {
      committee.appointed_date = rawAppointedDate
        ? new Date(String(rawAppointedDate).slice(0, 10))
        : null;
    }

    if (req.body.status !== undefined) {
      committee.status = req.body.status;
    }

    const updated = await committee.save();
    const item = formatCommittee(updated);

    await AuditLog.create({
      user: req.user?.email,
      type: 'update:committee',
      message: `Updated committee ${item.committeeNumber}`
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.json(item);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({
        message: 'Committee number already exists'
      });
    }

    next(err);
  }
};

exports.deactivate = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const committee = await Committee.findById(req.params.id);

    if (!committee) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    // Toggle or set status
    if (req.body.status) {
      committee.status = req.body.status;
    } else {
      committee.status = committee.status === 'Active' ? 'Inactive' : 'Active';
    }

    const updated = await committee.save();
    const item = formatCommittee(updated);

    await AuditLog.create({
      user: req.user?.email,
      type: 'update:committee_status',
      message: `Changed status of committee ${item.committeeNumber} to ${item.status}`
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.json(item);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const committee = await Committee.findByIdAndDelete(req.params.id);

    if (committee) {
      await AuditLog.create({
        user: req.user?.email,
        type: 'delete:committee',
        message: `Deleted committee ${committee.committee_number}`
      }).catch(err =>
        console.error('AuditLog error:', err)
      );
    }

    res.json({
      message: 'Deleted'
    });
  } catch (err) {
    next(err);
  }
};
