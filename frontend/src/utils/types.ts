export type Status = 'Under Evaluation' | 'Doc Review' | 'Negotiate or Clarification' | 'Re-evaluation' | 'Reject' | 'Awarded' | 'Cancel' | 'Close' | 'Retender' | 'In PPC';
export type Category = 'Goods' | 'Services' | 'Works' | 'Consultancy';
export type CategoryStatus = 'Active' | 'Inactive';
export type DepartmentStatus = 'Active' | 'Inactive';
export type RemarkType = string;
export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'ce_com'
  | 'clerk1'
  | 'clerk2'
  | 'clerk3'
  | 'procurement'
  | 'user'
  | 'Super Admin'
  | 'Admin'
  | 'Procurement'
  | 'Clerk'
  | 'Clerk 1'
  | 'Clerk 2'
  | 'Clerk 3'
  | 'Clerk 4'
  | 'CECOM'
  | 'User';
export type UserStatus = 'Active' | 'Inactive';
export type CommitteeStatus = 'Active' | 'Inactive';
export interface RecordDocument {
  id?: string;
  _id?: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedBy?: any;
  uploadedByName?: string;
  uploadedByEmail?: string;
  uploadedAt: string | Date;
}

export interface Record {
  id: string;
  _id?: string;

  // Tender Information
  tenderNumber: string;
  plCode?: string; // PL Code format e.g. A02122 (one letter + 5 digits)
  items?: Array<{
    plCode: string;
    description: string;
    quantity?: number | null;
    unit?: string;
    unitPrice?: number | null;
  }>;
  relevantTo: string; // Department (from dropdown)
  category: string; // Category (from dropdown)
  description: string;
  other?: string; // Staff member (from dropdown)

  // Important Dates
  bidStartDate: string;
  bidOpenDate: string;
  bidClosingDate: string;
  approvedDate?: string;
  fileSentToTecDate: string;
  fileSentToTecSecondTime?: string;

  // Bid Time Schedule
  timeSchedule?: {
    schemaVersion?: number;
    activities?: Array<{
      id: number;
      key: string;
      label: string;
      weeks: number;
      date: string | null;
      actualDate: string | null;
      source: 'manual' | 'auto';
      overridden?: boolean;
    }>;
    steps: Array<{
      key: string;
      no: number;
      activity: string;
      duration: number;
      applicable: boolean;
      expectedDate: string | null;
      expectedOverridden: boolean;
      actualDate: string | null;
      actualOverridden?: boolean;
      source?: 'manual' | 'auto';
    }>;
    bidValidity: {
      from: string | null;
      to: string | null;
      fromOverridden?: boolean;
      days?: number;
      toOverridden?: boolean;
    };
    bidSecurityValidity: {
      from: string | null;
      to: string | null;
      fromOverridden?: boolean;
      days?: number;
      toOverridden?: boolean;
    };
    legacyUnusedSteps?: any[];
  } | null;
  bidValidityFrom?: string;
  bidValidityTo?: string;
  bidSecurityValidityFrom?: string;
  bidSecurityValidityTo?: string;

  // Opening Sheet
  openingSheetCategoryId?: string;
  openingSheetType?: string;
  openingSheetTypeSource?: 'auto' | 'manual' | '';
  openingSheetRemarks?: string;

  // Bid Bond Requirements
  bidBondRequired?: boolean;
  bidBondAmount?: number | string;
  bidBondValidityDays?: number | string;
  bidBondExpiryDate?: string;
  bidBondIssuer?: string;
  bidBondRemarks?: string;

  // Bid Bond
  bidBondNumber?: string;
  bidBondType?: 'bank' | 'piv' | 'cheque' | '';
  bidBondBank?: string;
  bidBondBranch?: string;
  bidValidityPeriod?: string; // Expire Period
  bidValidityDate?: string;
  bidBondVerificationStatus?: 'pending' | 'verified' | 'rejected';
  bidBondVerifiedBy?: string;
  bidBondVerifiedAt?: string;
  bidBondVerificationNote?: string;
  remark?: RemarkType;
  status: Status;

  // TEC Committee
  tecCommitteeNumber?: string;
  tecChairman: string; // Staff (from dropdown)
  tecMember1: string; // Staff (from dropdown)
  tecMember2: string; // Acc Assistant (from dropdown)
  tecMember3?: string; // Optional 4th member
  bec?: {
    chairman?: { staffId?: string; name?: string; designation?: string; unit?: string; email?: string };
    member1?: { staffId?: string; name?: string; designation?: string; unit?: string; email?: string };
    member2?: { staffId?: string; name?: string; designation?: string; unit?: string; email?: string };
    member3?: { staffId?: string; name?: string; designation?: string; unit?: string; email?: string };
  };
  delay?: number; // Auto-generated after status = Awarded
  isDraft?: boolean;

  // Selected Bidder / Manage Details
  awardedTo?: string; // Bidder (from dropdown)
  awardedSupplier?: Supplier | null;
  ppcItemNumber?: string;
  ppcDate?: string;
  serviceAgreementStartDate?: string;
  serviceAgreementEndDate?: string;
  bidderTenderType?: 'service_civil' | 'material' | '';
  dateOfAward?: string;
  deliveryPeriod?: string;

  // Performance Bond / Remarks
  performanceBondNumber?: string;
  performanceBondType?: 'bank' | 'piv' | 'cheque' | '';
  performanceBondBank?: string;
  performanceBondBranch?: string;
  performanceBondExpiryDate?: string;
  performanceBondRemark?: string;
  finalRemark?: string;

  // Documents
  documents?: RecordDocument[];

  // Sequential Workflow
  workflowStage?: 'clerk1_pending' | 'clerk2_pending' | 'clerk3_pending' | 'completed';
  workflowHistory?: Array<{
    id?: string;
    stage: string;
    action: 'submitted' | 'returned' | 'completed' | 'reopened';
    by?: string | null;
    byName?: string;
    byEmail?: string;
    role?: string;
    note?: string;
    at: string | Date;
  }>;

  // Completion metadata (computed)
  completion?: {
    part1: {
      partNumber: number;
      ownerLabel: string;
      status: 'completed' | 'in_progress' | 'not_filled';
      filledCount: number;
      requiredCount: number;
      missingFields: string[];
    };
    part2: {
      partNumber: number;
      ownerLabel: string;
      status: 'completed' | 'in_progress' | 'not_filled';
      filledCount: number;
      requiredCount: number;
      missingFields: string[];
    };
    part3: {
      partNumber: number;
      ownerLabel: string;
      status: 'completed' | 'in_progress' | 'not_filled';
      filledCount: number;
      requiredCount: number;
      missingFields: string[];
    };
    overall: {
      completedParts: number;
      totalParts: number;
      percentage: number;
      isFullyCompleted: boolean;
    };
  };
}
export interface Staff {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone?: string;
  source?: string;
  createdBy?: any;
  createdByRole?: string;
  area: string;
  unit?: string;
  station?: string;
  office?: string;
  branch?: string;
  designation: string;
}
export type TecStaff = Staff;

export interface Bidder {
  id: string;
  _id?: string;
  name: string;
  email: string;
  emails?: string[];
  additionalEmails?: string[];
  address: string;
  contact: string;
  phone?: string;
  phones?: string[];
  additionalPhones?: string[];
  fax?: string;
  categories?: { code: string; name: string }[];
  areas?: string[];
  registrationNo?: string;
  notes?: string;
  source?: string;
}
export interface CategoryItem {
  id: string;
  name: string;
  description: string;
  status: CategoryStatus;
  createdDate: string;
}
export interface Department {
  id: string;
  name: string;
  code: string;
  description: string;
  headOfDepartment: string;
  status: DepartmentStatus;
  createdDate: string;
}
export interface BidOpeningCommittee {
  id: string;
  committeeNumber: string;
  chairman?: string;
  member1: string;
  member2: string;
  member3: string;
  member4?: string; // Optional Member 3
  additionalMembers?: string[];
  appointedDate: string;
  status: CommitteeStatus;
  createdBy?: any;
  createdByName?: string;
  createdAt?: string;
  updatedAt?: string;
}
export type Committee = BidOpeningCommittee;
export interface SystemUser {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  status: UserStatus;
  createdDate: string;
  lastLogin?: string;
}
export interface AuditLog {
  id: string;
  user: string;
  type: string;
  message: string;
  timestamp: string;
  ipAddress: string;
  userAgent?: string;
  createdAt?: string;
}
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin';
}
export interface Supplier {
  id: string;
  _id?: string;
  name: string;
  address?: string;
  contact?: string;
  email?: string;
  registrationNo?: string;
}

export interface PoleRecord {
  id: string;
  _id?: string;
  tenderId: string;
  tenderNumber: string;
  plCode?: string;
  poleType: 'RC' | 'PS';
  poleLength: number;
  poleWeight: number;
  computedLabel?: string;
  totalPoles: number;
  unitPrice: number;
  totalPrice: number;
  serialNumberAssign?: string;
  batchNo?: string;
  batchQuantity?: number;
  deliveryDate?: string;
  readyLetterReceivedDate?: string;
  testingTeamAppointedDate?: string;
  teamMembers?: string;
  testReportReceivedOn?: string;
  deliveredQuantity?: number;
  grnSignedDate?: string;
  paymentProcessDate?: string;
  supplier?: string | null;
  supplierName?: string;
  awardedDate?: string;
  performanceBondExpiry?: string;
  deliveryDueDate?: string;
  testedSerialNumbers?: string;
  testPass?: 'Yes' | 'No' | '';
  remarks?: string;
}

export interface MaterialRecord {
  id: string;
  _id?: string;
  tenderId: string;
  tenderNumber: string;
  itemCode: string;
  materialName?: string;
  description?: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  totalPrice: number;
  awardedSupplier?: string | null;
  awardedSupplierName?: string;
  awardedTo?: string;
  awardDate?: string;
  awardGroupId?: string;
  awardTotalPrice?: number | null;
  paymentDate?: string;
}

export interface ServiceRecord {
  id: string;
  _id?: string;
  tenderId: string;
  tenderNumber: string;
  description?: string;
  awardedPrice?: number;
  serviceType?: 'Janitorial' | 'Security' | 'Building' | 'Vehicle' | 'Retender' | string;
  awardedDate?: string;
  awardedSupplierId?: string;
  awardedSupplierName?: string;
  awardedPriceExVat?: number | null;
  contractStartDate?: string;
  contractEndDate?: string;
  performanceBondExpiry?: string;
  note?: string;
}

