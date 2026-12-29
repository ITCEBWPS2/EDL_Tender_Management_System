import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SecuritySheetConfig, createDefaultSecuritySheetConfig, SRI_LANKAN_BANKS } from '../../config/securitySheetConfig';
import { SecurityTableDesigner } from './SecurityTableDesigner';
import { SecuritySheetPreview } from './SecuritySheetPreview';
import {
  BoltsConfig,
  BoltsColumnDef,
  DEFAULT_BOLTS_NUTS_ITEMS,
  DEFAULT_BOLTS_COLUMNS,
  createDefaultBoltsConfig,
  normalizeBoltsColumnWidths,
  formatBoltsQuantity,
  computeBoltsRowFinancials
} from '../../config/boltsNutsConfig';
import {
  ItBidderItem,
  ItColumnDef,
  ItConfig,
  DEFAULT_IT_COLUMNS,
  IT_MAX_ITEMS_PER_BIDDER,
  IT_ESTIMATED_ROWS_FIT,
  createDefaultItConfig,
  normalizeItColumnWidths,
  resolveMultiItemColumns,
  resolveItBidderNameAddressLines,
  buildItemRows,
  createEmptyItItem,
  computeItItemFinancials,
  migrateLegacyItBidder,
  syncFirstItItemToFlatFields,
  validateItBidderItems,
  createItItemId
} from '../../config/itEquipmentConfig';
import { formatPlCodeDisplay } from '../../config/plCodeRule';
import { OpeningDateTimeValue } from './OpeningDateTimeValue';
import { FieldHighlightProvider, useFieldHighlight } from '../../context/FieldHighlightContext';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Download,
  Save,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Printer,
  Plus,
  Minus,
  Users,
  Trash2,
  Copy,
  Layers,
  Search,
  Lock,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  ZoomIn,
  ZoomOut,
  Edit2,
  AlertTriangle
} from 'lucide-react';
import { MeasuredSheetPage } from './MeasuredSheetPage';
import { SHEET_LAYOUT } from '../../config/sheetLayout';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { apiFetch } from '../../utils/api';
import {
  OPENING_SHEET_DESCRIPTION_PREFIX,
  SHEET_FOOTER_LABEL,
  buildSheetDescription
} from '../../config/categoryOpeningSheetMap';
import {
  getEditorOpeningSheetEntries,
  hasOpeningSheetTemplate,
  normalizeRegistryKey,
} from '../../config/openingSheetRegistry';
import { AmountInput } from '../common/AmountInput';
import { YesNoSelect } from '../common/YesNoSelect';
import { BankPivInput } from '../common/BankPivInput';
import { BondTypeSelect } from '../common/BondTypeSelect';
import { BidderSelect, BidderSelectionValue } from '../common/BidderSelect';
import { formatAmount, formatMoneyFixed2, resolveSecurityMergedTotal } from '../../utils/amountFormat';
import { normalizeDuplicateValue } from '../../utils/duplicateValue';
import { BidSecurityValue, formatBidSecurityText, formatBondTypeDisplay, resolveBidSecurityValue } from '../../utils/bidSecurity';
import {
  calcJanitorialTotals,
  getBidderJanitorialLocations,
  JanitorialLocationRow
} from '../../utils/janitorialCalc';
import { getBidderLots, formatLotDateDot, LotRow } from '../../utils/lotWiseCalc';
import {
  parseBidBondExpiryToIso,
  formatBidBondExpiryForPrint,
  isExpiryBeforeOpeningDate
} from '../../utils/bidBondExpiry';
import {
  CivilBillItem,
  CIVIL_NUMBERED_DEFAULT_ITEMS,
  CIVIL_NAMED_DEFAULT_ITEMS,
  CivilBoqControls,
  CivilBoqPreviewPage,
  filterCivilDisplayItems
} from './CivilBoqSection';
import { paginateCivilBoqSlices } from '../../utils/civilBoqCalc';
import {
  CANTEEN_COL_PCT,
  CANTEEN_MASTER_ITEMS,
  CanteenPricesMap,
  computeCanteenApplicantTotal,
  formatCanteenDate,
  formatCanteenTime,
  buildCanteenTitleLine1,
  getCanteenBidderKey,
  getCanteenPriceDisplay,
  splitBidderNameAddress,
  paginateCanteenItems
} from '../../config/canteenItemsData';
import { CanteenPriceEntryGrid } from './CanteenPriceEntryGrid';


import { CanteenApplicantCombobox } from './CanteenApplicantCombobox';

// ==========================================
// Civil BOQ single-total mode helpers
// ==========================================

const DEFAULT_CIVIL_SINGLE_TOTAL_LABEL =
    'Total Amount for proposed crack sealing work at division 3 building, Ethulkotte (Sub Total . 01)';
const SINGLE_TOTAL_BILL_ID = 'single_total_01';

const desc = (i: CivilBillItem) => String(i.description || '');

const isSubTotal2 = (i: CivilBillItem) => /sub\s*total\s*\.?\s*0?2\b/i.test(desc(i));
const isSubTotal3 = (i: CivilBillItem) => /sub\s*total\s*\.?\s*0?3\b/i.test(desc(i));
const isDiscountRow = (i: CivilBillItem) => /discount/i.test(desc(i));
const isContingenciesRow = (i: CivilBillItem) => /contingenc/i.test(desc(i));
// "Add: VAT 18%" only. It must not match "Total Bid Amount ... (VAT)"
const isVatAddRow = (i: CivilBillItem) => /^\s*add\b.*(\bvat\b|value\s*added)/i.test(desc(i));

// Anything that is NOT one of the real bills (Preliminaries / Demolition / Construction)
const isSummaryLikeRow = (i: CivilBillItem) =>
    /discount|contingenc|\bvat\b|value\s*added|provisional|sub\s*total|total|in\s*words/i.test(desc(i));

const isReplaceableBillRow = (i: CivilBillItem) =>
    i.rowType === 'bill' && i.id !== SINGLE_TOTAL_BILL_ID && !isSummaryLikeRow(i);

// Hide a separate "Sub Total 01" row so it isn't duplicated
const isDuplicateSubTotal1Row = (i: CivilBillItem) =>
    i.id !== SINGLE_TOTAL_BILL_ID && /sub\s*total\s*\.?\s*0?1\b/i.test(desc(i));

const buildSingleTotalItems = (label: string): CivilBillItem[] => [
  { id: SINGLE_TOTAL_BILL_ID, rowType: 'bill', billNo: '', description: label, bold: true, spansLeft: true },
  { id: 'c2_disc', rowType: 'bill', billNo: '', description: 'Less: Discount if any', bold: true, spansLeft: true },
  { id: 'c2_st2', rowType: 'subtotal', billNo: '', description: 'Sub Total ...................2', bold: true, spansLeft: true },
  { id: 'c2_cont', rowType: 'bill', billNo: '', description: 'Add 10% contingencies', bold: true, spansLeft: true },
  { id: 'c2_st3', rowType: 'subtotal', billNo: '', description: 'Sub Total ...................3', bold: true, spansLeft: true },
  { id: 'c2_vat', rowType: 'bill', billNo: '', description: 'Add VAT 18%', bold: true, spansLeft: true },
  { id: 'c2_tot', rowType: 'summary', billNo: '', description: 'Total Bid Amount with VAT', bold: true, spansLeft: true },
];

const stripSingleRows = (items: CivilBillItem[]): CivilBillItem[] =>
    items.filter((i) => i.id !== SINGLE_TOTAL_BILL_ID);

const getCivilDefaultItems = (sheetType: string): CivilBillItem[] =>
    sheetType === 'civil_boq_numbered' ? CIVIL_NUMBERED_DEFAULT_ITEMS : CIVIL_NAMED_DEFAULT_ITEMS;

// Guarantees: Less: Discount (before ST2), Add: 10% Contingencies (between ST2 and ST3),
// Add: VAT 18% (after ST3)
const ensureCivilSummaryRows = (items: CivilBillItem[], defaults: CivilBillItem[]): CivilBillItem[] => {
  const rows = items.map((i) => ({ ...i }));
  const st2 = rows.find(isSubTotal2) || defaults.find(isSubTotal2);
  const rowType: CivilBillItem['rowType'] = st2?.rowType ?? 'bill';

  const make = (m: (i: CivilBillItem) => boolean, id: string, text: string): CivilBillItem => {
    const tpl = defaults.find(m);
    return tpl
        ? { ...tpl, spansLeft: true }
        : { id, rowType, billNo: '', description: text, spansLeft: true };
  };

  if (!rows.some(isDiscountRow)) {
    const idx = rows.findIndex(isSubTotal2);
    rows.splice(idx >= 0 ? idx : rows.length, 0,
        make(isDiscountRow, 'less_discount', 'Less: Discount if any'));
  }
  if (!rows.some(isContingenciesRow)) {
    const st3 = rows.findIndex(isSubTotal3);
    const s2 = rows.findIndex(isSubTotal2);
    const at = st3 >= 0 ? st3 : s2 >= 0 ? s2 + 1 : rows.length;
    rows.splice(at, 0, make(isContingenciesRow, 'add_contingencies_10', 'Add: 10% Contingencies'));
  }
  if (!rows.some(isVatAddRow)) {
    const st3 = rows.findIndex(isSubTotal3);
    const incl = rows.findIndex((i) => /including\s*vat/i.test(desc(i)));
    const at = st3 >= 0 ? st3 + 1 : incl >= 0 ? incl : rows.length;
    rows.splice(at, 0, make(isVatAddRow, 'add_vat_18', 'Add: VAT 18%'));
  }
  return rows;
};

const getActiveCivilBillItems = (data: OpeningSheetData): CivilBillItem[] => {
  const defaults = getCivilDefaultItems(data.sheetType);
  const baseItems = stripSingleRows(
      Array.isArray(data.civilBillItems) && data.civilBillItems.length > 0
          ? data.civilBillItems
          : defaults
  );

  if (data.civilStructureMode !== 'single_total') return baseItems;

  const label = data.civilSingleTotalLabel || DEFAULT_CIVIL_SINGLE_TOTAL_LABEL;
  return buildSingleTotalItems(label);
};

// Existing interfaces continue below
interface CommitteeMember {
  name: string;
  designation: string;
  order: number;
}


interface CommitteeMember {
  name: string;
  designation: string;
  order: number;
}

interface LocationRow {
  name: string;
  janitors?: string;
  supervisors?: string;
  daysPerMonth?: string;
}

interface ItemRow {
  plCode?: string;
  plCodeDisplay?: string;
  description: string;
  qty: string;
  unit: string;
}

interface OpeningSheetData {
  tenderId: string;
  tenderNumber: string;
  tenderDescription: string;
  spacedTenderNumber: string;
  sheetType:
    | 'building_rental'
    | 'vehicle_hiring'
    | 'security_services'
    | 'janitorial_services'
    | 'canteen_services'
    | 'material_1'
    | 'material_2'
    | 'materials_supply'
    | 'circuit_breakers'
    | 'bolts_nuts'
    | 'it_related_items'
    | 'lot_wise_bids'
    | 'poles_supply'
    | 'civil_boq_numbered'
    | 'civil_boq_named';
  mergeSecurityColumns?: boolean;
  showPlCode?: boolean;
  boltsConfig?: BoltsConfig | null;
  itConfig?: ItConfig | null;
  canteenShowApplicantNamesInHeader?: boolean;
  canteenShowTotalRow?: boolean;
  prices?: CanteenPricesMap;
  canteen?: {
    tenderNo: string;
    tenderNoSource: 'auto' | 'manual';
    description: string;
    openingDate: string;
    openingTime: string;
    applicants: Array<{
      id: string;
      supplierId: string | null;
      name: string;
      address: string;
    }>;
  } | null;
  bidSecurityAmount?: string;
  deliveryPlace?: string;
  footerText?: string;
  descriptionRowA?: string;
  descriptionRowB?: string;
  items?: ItemRow[];
  locationRows?: LocationRow[];
  totalRowLabel?: string;
  companyHeading?: string;
  sheetDescription?: string;
  defaultSheetDescription?: string;
  openingDate: string | null;
  openingDateFormatted: string;
  openingTime: string;
  tableColumns: string[];
  rowCount: number;
  lotCount?: number;
  orientation: 'landscape';
  committee: CommitteeMember[];
  tecCommitteeFallback?: CommitteeMember[];
  bidders: any[];
  civilBillItems?: CivilBillItem[];
  civilBiddersPerPage?: number;
  civilFirstBidderNo?: number;
  civilRemarksHeight?: 'normal' | 'tall';
  civilShowBidBond?: boolean;
  civilShowDuplicate?: boolean;
  civilShowRemarks?: boolean;
  civilShowDiscount?: boolean;
  civilShowProvisional?: boolean;
  civilShowVat?: boolean;

  // Civil BOQ display mode
  civilStructureMode?: 'multi_bill' | 'single_total';
  civilSingleTotalLabel?: string;
  civilSavedMultiBillItems?: CivilBillItem[];

  overriddenFields?: string[];
  lastSyncedValues?: {
    tenderNumber?: string;
    tenderDescription?: string;
    openingDate?: string | null;
    sheetType?: string;
  };
  tenderDetails?: {
    tenderNumber?: string;
    description?: string;
    bidOpenDate?: string | null;
    category?: string;
    openingSheetType?: string;
    bidders?: any[];
    items?: any[];
  };
  generatedBy?: string;
  generatedAt?: string | null;
  isSaved?: boolean;
}

export interface OpeningSheetEditorProps {
  tenderId?: string;
  type?: string;
  lockType?: boolean;
  onBack?: () => void;
  showBack?: boolean;
}

type JanitorialLocRow = JanitorialLocationRow & {
  materialsPrice?: string;
  janitorialPrice?: string;
  vatComponent?: string;
  totalPerYear?: string;
};

const emptyJanLoc = (name = ''): JanitorialLocRow => ({
  locationName: name,
  janitors: '',
  supervisors: '',
  totalPricePerMonth: '',
  materialsPrice: '',
  janitorialPrice: '',
  vatComponent: '',
  totalPerYear: '',
  isManualTotal: true
});

const parseAmt = (v: unknown): number | null => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** Sum of the numeric values, '' when nothing was entered. */
const sumAmt = (vals: unknown[]): string => {
  let total = 0;
  let any = false;
  vals.forEach((v) => {
    const n = parseAmt(v);
    if (n !== null) { total += n; any = true; }
  });
  return any ? (Math.round(total * 100) / 100).toFixed(2) : '';
};

const getIndependentJanitorialLocations = (
    bidder: any,
    templateLocs: Array<{ name: string }>
): JanitorialLocRow[] => {
  if (bidder && Array.isArray(bidder.locations) && bidder.locations.length > 0) {
    return bidder.locations.map((l: any, idx: number) => ({
      locationName: String(l.locationName ?? l.name ?? ''),
      janitors: String(l.janitors ?? ''),
      supervisors: String(l.supervisors ?? ''),
      totalPricePerMonth: String(l.totalPricePerMonth ?? ''),
      // old data had these once per bidder → show them on the first location
      materialsPrice: String(l.materialsPrice ?? (idx === 0 ? bidder.materialsPricePerMonth ?? '' : '')),
      janitorialPrice: String(l.janitorialPrice ?? ''),
      vatComponent: String(l.vatComponent ?? (idx === 0 ? bidder.vatPerMonth ?? '' : '')),
      totalPerYear: String(l.totalPerYear ?? ''),
      isManualTotal: true
    }));
  }
  // new / empty bidder: copy ONLY the location names
  return templateLocs.map((l) => emptyJanLoc(l.name || ''));
};

const createDefaultBoltsItems = (): ItemRow[] => [
  { description: 'Washer G.I. 16mm', qty: '13000', unit: 'Nos' },
  { description: 'Bolts & Nuts G.I. 120x16mm', qty: '20000', unit: 'Nos' },
  { description: 'Bolts & Nuts G.I. 250x16mm', qty: '3000', unit: 'Nos' },
  { description: 'Bolts & Nuts G.I. 300x16mm', qty: '1750', unit: 'Nos' }
];

const DEFAULT_BOLTS_COMMITTEE: CommitteeMember[] = [
  { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
  { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)', order: 2 },
  { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Cl.1', order: 3 }
];

const isPlaceholderOrOtherTemplateItems = (items?: ItemRow[]): boolean => {
  if (!Array.isArray(items) || items.length === 0) return true;
  const nonEmpty = items.filter(
      (it) =>
          String(it?.description || '').trim() !== '' ||
          String(it?.qty || '').trim() !== '' ||
          String(it?.plCode || '').trim() !== ''
  );
  if (nonEmpty.length === 0) return true;
  return nonEmpty.every((it) => {
    const desc = String(it?.description || '').trim();
    return (
        /^New Material Item$/i.test(desc) ||
        /^Material 2 Supply Item$/i.test(desc) ||
        /^Wearable Medium Voltage/i.test(desc) ||
        /^Moulded Case Circuit Breakers/i.test(desc)
    );
  });
};

const IT_BIDDERS_PER_PAGE = 5;

function OpeningSheetEditorInner({
  tenderId: propTenderId,
  type: propType,
  lockType = false,
  onBack,
  showBack = true
}: OpeningSheetEditorProps = {}) {
  const { effectivePermissions } = useAuth();
  const { activeField, focusField, blurField, triggerFlash, isFieldFlashing } = useFieldHighlight();
  const canAddSupplier = Boolean(effectivePermissions?.suppliers?.add);
  const [canteenTenderNoEditing, setCanteenTenderNoEditing] = useState(false);

  const { id: routeId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTenderId = searchParams.get('tenderId');
  const templateParam = propType || searchParams.get('template');
  const templateParamRef = useRef(templateParam);
  templateParamRef.current = templateParam;
  const navigate = useNavigate();

  // Determine effective tender id: prop > route param > query param > localStorage
  const [selectedTenderId, setSelectedTenderId] = useState<string>(() => {
    return propTenderId || routeId || queryTenderId || localStorage.getItem('last_selected_opening_tender') || '';
  });

  const effectiveId = propTenderId || routeId || selectedTenderId;

  // Tender options for selector
  const [tenderList, setTenderList] = useState<Array<{ id: string; tenderNumber: string; description: string; category?: string }>>([]);
  const [tenderSearch, setTenderSearch] = useState('');
  const [isLoadingTenders, setIsLoadingTenders] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [unknownTemplateError, setUnknownTemplateError] = useState<string | null>(null);
  const [isBoltsDesignerOpen, setIsBoltsDesignerOpen] = useState(false);
  const [isItDesignerOpen, setIsItDesignerOpen] = useState(false);
  const [itFitScale, setItFitScale] = useState<number>(1);
  const [itMaxRowsAtScale1, setItMaxRowsAtScale1] = useState<number>(IT_ESTIMATED_ROWS_FIT);
  const [itRowHeightMm, setItRowHeightMm] = useState<number>(20);

  // Form State
  const [formData, setFormData] = useState<OpeningSheetData | null>(null);
  const [securityConfig, setSecurityConfig] = useState<SecuritySheetConfig>(() => createDefaultSecuritySheetConfig());
  const [savedSnapshot, setSavedSnapshot] = useState<string>('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  // Preview Zoom & True A4 Sizing (297mm x 210mm)
  const A4_WIDTH_PX = 1122.5; // 297mm at standard 96 DPI
  const A4_HEIGHT_PX = 793.7; // 210mm at standard 96 DPI
  const A4_PORTRAIT_WIDTH_PX = 793.7; // 210mm at standard 96 DPI
  const A4_PORTRAIT_HEIGHT_PX = 1122.5; // 297mm at standard 96 DPI
  const isPortraitPreview = formData?.sheetType === 'canteen_services';
  const activePageWidthPx = isPortraitPreview ? A4_PORTRAIT_WIDTH_PX : A4_WIDTH_PX;
  const activePageHeightPx = isPortraitPreview ? A4_PORTRAIT_HEIGHT_PX : A4_HEIGHT_PX;
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [zoomMode, setZoomMode] = useState<'fit' | '75' | '100' | 'custom'>('fit');
  const [customZoom, setCustomZoom] = useState<number>(1);
  const [expandedBidders, setExpandedBidders] = useState<Record<string, boolean>>({});
  const [rowCountInput, setRowCountInput] = useState<string>('3');
  const [pageOverflowMap, setPageOverflowMap] = useState<Record<number, boolean>>({});
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPageOverflowMap({});
  }, [formData?.sheetType]);

  const hasContentOverflow = Object.values(pageOverflowMap).some(Boolean);

  useEffect(() => {
    if (formData?.bidders) {
      setRowCountInput(String(formData.bidders.length));
    }
  }, [formData?.bidders?.length]);

  // Compute effective scale
  const fitScale = containerWidth > 0
    ? Math.min(1, Math.max(0.25, (containerWidth - 20) / activePageWidthPx))
    : 0.65;
  const currentScale = zoomMode === 'fit'
    ? fitScale
    : (zoomMode === '75' ? 0.75 : (zoomMode === '100' ? 1.0 : customZoom));

  // Keep routeId or query param or prop in sync with selectedTenderId
  useEffect(() => {
    if (propTenderId) {
      setSelectedTenderId(propTenderId);
      localStorage.setItem('last_selected_opening_tender', propTenderId);
    } else if (routeId) {
      setSelectedTenderId(routeId);
      localStorage.setItem('last_selected_opening_tender', routeId);
    } else if (queryTenderId) {
      setSelectedTenderId(queryTenderId);
      localStorage.setItem('last_selected_opening_tender', queryTenderId);
    }
  }, [propTenderId, routeId, queryTenderId]);

  // Fetch tenders list for the selector
  useEffect(() => {
    let isMounted = true;
    const fetchTenders = async () => {
      setIsLoadingTenders(true);
      try {
        const res = await apiFetch('/api/records?limit=500');
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
          if (isMounted) {
            const mapped = list.map((item: any) => ({
              id: item._id || item.id,
              tenderNumber: item.tenderNumber || item.tender_no || 'Untitled',
              description: item.description || '',
              category: item.category || ''
            }));
            setTenderList(mapped);
          }
        }
      } catch (err) {
        console.error('Failed to load tenders list:', err);
      } finally {
        if (isMounted) setIsLoadingTenders(false);
      }
    };
    fetchTenders();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el && el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    window.addEventListener('resize', updateWidth);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [isLoading, formData]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Format Helper: date to YYYY-MM-DD for input[type="date"]
  const toDateInputString = (dateVal: any): string => {
    if (!dateVal) return '';
    try {
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return '';
      return d.toISOString().slice(0, 10);
    } catch {
      return '';
    }
  };

  // Format Helper: date to "dd.mm.yyyy"
  const formatDotDate = (dateVal: string | null): string => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  // Load merged Opening Sheet data
  const loadData = useCallback(async () => {
    if (!effectiveId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await apiFetch(`/api/tenders/${effectiveId}/opening-sheet`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const statusText = res.statusText ? ` (${res.statusText})` : '';
        throw new Error(errJson.message || `HTTP ${res.status}${statusText}: Failed to fetch opening sheet`);
      }
      const data: OpeningSheetData = await res.json();

      if ((data as any).security_config) {
        setSecurityConfig((data as any).security_config);
      }

      // Normalize legacy aliases (e.g. civil -> civil_boq_numbered, material_2 -> bolts_nuts, canteen -> canteen_services)
      if (data.sheetType) {
        data.sheetType = normalizeRegistryKey(data.sheetType) as any;
      }
      if (!data.boltsConfig || !Array.isArray(data.boltsConfig.columns) || data.boltsConfig.columns.length === 0) {
        data.boltsConfig = createDefaultBoltsConfig();
      }
      if (!data.itConfig || !Array.isArray(data.itConfig.columns) || data.itConfig.columns.length === 0) {
        data.itConfig = createDefaultItConfig();
      }
      data.showPlCode = Boolean(data.showPlCode);

      // If a template is specified in URL query, normalize and switch to it
      const currentTemplateParam = templateParamRef.current;
      const targetTemplate = currentTemplateParam
        ? normalizeRegistryKey(currentTemplateParam)
        : data.sheetType;

      // Ensure formData has at least 1 bidder entry and matches rowCount
      const initialCount = Math.max(1, Math.min(12, data.rowCount || (Array.isArray(data.bidders) && data.bidders.length > 0 ? data.bidders.length : 3)));
      let initialBidders = Array.isArray(data.bidders) ? [...data.bidders] : [];
      if (initialBidders.length < initialCount) {
        const toAdd = initialCount - initialBidders.length;
        const placeholders = Array.from({ length: toAdd }).map((_, idx) => {
          const uniqueId = `b_${Date.now()}_${initialBidders.length + idx}_${Math.random().toString(36).substring(2, 6)}`;
          return {
            id: uniqueId,
            bidderId: uniqueId,
            name: '',
            address: '',
            nameAndAddress: '',
            values: {}
          };
        });
        initialBidders = [...initialBidders, ...placeholders];
      }
      data.bidders = initialBidders.map((b, idx) => {
        const rawDup = b.duplicateReceived ?? b.duplicate ?? b.values?.duplicateReceived ?? b.values?.duplicate;
        const normDup = rawDup !== undefined ? normalizeDuplicateValue(rawDup) : undefined;
        return {
          ...b,
          id: b.id || b.bidderId || b._id || `b_${Date.now()}_${idx}`,
          ...(normDup !== undefined
            ? {
              duplicateReceived: normDup,
              duplicate: normDup,
              ...(b.values && typeof b.values === 'object'
                ? {
                  values: {
                    ...b.values,
                    ...(b.values.duplicateReceived !== undefined ? { duplicateReceived: normDup } : {}),
                    ...(b.values.duplicate !== undefined ? { duplicate: normDup } : {})
                  }
                }
                : {})
            }
            : {})
        };
      });

      data.rowCount = data.bidders.length;

      const originalSavedSheetType = normalizeRegistryKey(data.sheetType || '');
      const effectiveSheetType = (targetTemplate || data.sheetType) as OpeningSheetData['sheetType'];

      if (effectiveSheetType === 'it_related_items') {
        const firstTenderDesc = String(data?.tenderDetails?.items?.[0]?.description || '').trim();
        const defaultNewItem = { description: firstTenderDesc, qty: '', unit: 'Nos' };
        const legacySheetItem =
          data.isSaved && Array.isArray(data.items) && data.items.length > 0
            ? data.items[0]
            : null;
        const migrationFallback = legacySheetItem || defaultNewItem;
        data.bidders = data.bidders.map((b: any, idx: number) =>
          syncFirstItItemToFlatFields(migrateLegacyItBidder(b, migrationFallback, idx))
        );
      }

      if (effectiveSheetType === 'bolts_nuts') {
        data.sheetType = 'bolts_nuts';

        const isSwitchingFromOtherSavedTemplate =
            !data.isSaved || originalSavedSheetType !== 'bolts_nuts';

        while (data.bidders.length < 3) {
          const uniqueId = `b_${Date.now()}_${data.bidders.length}_${Math.random().toString(36).substring(2, 6)}`;

          data.bidders.push({
            id: uniqueId,
            bidderId: uniqueId,
            name: '',
            address: '',
            nameAndAddress: '',
            values: {}
          });
        }

        data.rowCount = data.bidders.length;

        // Always start with the 4 default items (Washer + 3 Bolts & Nuts)
        // when nothing real has been entered yet (empty or placeholder-only items)
        if (isPlaceholderOrOtherTemplateItems(data.items)) {
          data.items = createDefaultBoltsItems();
        }

        // Replace bid security values left over from other templates
        const secAmt = String(data.bidSecurityAmount || '').trim();

        if (!secAmt || secAmt === '5,000/-' || secAmt === '20,000/-') {
          data.bidSecurityAmount = 'Rs.95,000.00';
        }

        if (isSwitchingFromOtherSavedTemplate) {
          if (!data.companyHeading || data.companyHeading.toUpperCase() === 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED') {
            data.companyHeading = 'Electricity Distribution Lanka (Private) Limited';
          }

          if (!data.committee || data.committee.length === 0 || data.committee[0]?.name === 'Ms.(Eng.)G.C.Chandrasekara') {
            data.committee = DEFAULT_BOLTS_COMMITTEE.map((m) => ({ ...m }));
          }
        }
      }

// Restore Civil BOQ structure mode when loading a saved sheet
      if (
          effectiveSheetType === 'civil_boq_numbered' ||
          effectiveSheetType === 'civil_boq_named'
      ) {
        data.sheetType = effectiveSheetType;

        const savedSingleRow = Array.isArray(data.civilBillItems)
            ? data.civilBillItems.find((item) => item.id === SINGLE_TOTAL_BILL_ID)
            : undefined;

        data.civilStructureMode =
            data.civilStructureMode || (savedSingleRow ? 'single_total' : 'multi_bill');

        data.civilSingleTotalLabel =
            data.civilSingleTotalLabel ||
            savedSingleRow?.description ||
            DEFAULT_CIVIL_SINGLE_TOTAL_LABEL;

        if (data.civilStructureMode === 'multi_bill' && Array.isArray(data.civilBillItems)) {
          data.civilBillItems = stripSingleRows(data.civilBillItems);
        }
        if (Array.isArray(data.civilSavedMultiBillItems)) {
          data.civilSavedMultiBillItems = stripSingleRows(data.civilSavedMultiBillItems);
        }


      }

      setFormData(data);

      setCanteenTenderNoEditing(
          data.canteen?.tenderNoSource === 'manual' ||
          (Array.isArray(data.overriddenFields) && data.overriddenFields.includes('tender_number'))
      );

      setSavedSnapshot(JSON.stringify({
        sheetType: data.sheetType,
        companyHeading: data.companyHeading || '',
        sheetDescription: data.sheetDescription || '',
        openingDate: data.openingDate || '',
        openingTime: data.openingTime || '',
        bidSecurityAmount: data.bidSecurityAmount || '',
        rowCount: data.rowCount,
        lotCount: data.lotCount || 6,
        tableColumns: data.tableColumns || [],
        committee: data.committee || [],
        items: data.items || [],
        locationRows: data.locationRows || [],
        totalRowLabel: data.totalRowLabel || '',
        descriptionRowA: data.descriptionRowA || '',
        descriptionRowB: data.descriptionRowB || '',

        // Civil BOQ structure mode and settings
        civilBillItems: data.civilBillItems || [],
        civilBiddersPerPage: data.civilBiddersPerPage ?? null,
        civilFirstBidderNo: data.civilFirstBidderNo ?? 1,
        civilRemarksHeight: data.civilRemarksHeight || 'normal',
        civilShowBidBond: data.civilShowBidBond !== undefined ? data.civilShowBidBond : true,
        civilShowDuplicate: data.civilShowDuplicate !== undefined ? data.civilShowDuplicate : true,
        civilShowRemarks: data.civilShowRemarks !== undefined ? data.civilShowRemarks : true,
        civilStructureMode: data.civilStructureMode || 'multi_bill',
        civilSingleTotalLabel: data.civilSingleTotalLabel || DEFAULT_CIVIL_SINGLE_TOTAL_LABEL,

        canteenShowApplicantNamesInHeader: Boolean(data.canteenShowApplicantNamesInHeader),
        canteenShowTotalRow: Boolean(data.canteenShowTotalRow),
        showPlCode: Boolean(data.showPlCode),
        mergeSecurityColumns: Boolean(data.mergeSecurityColumns),
        boltsConfig: data.boltsConfig || null,
        itConfig: data.itConfig || null,
        prices: data.prices || {},
        bidders: data.bidders || []
      }));

      if (targetTemplate && targetTemplate !== data.sheetType) {
        // Will be applied in useEffect or handleSheetTypeChange
      }
    } catch (err: any) {
      console.error('Failed to load opening sheet:', err);
      setFetchError(err.message || 'An unexpected error occurred while loading the opening sheet.');
    } finally {
      setIsLoading(false);
    }
  }, [effectiveId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Apply template query parameter if provided (and redirect legacy aliases)
  useEffect(() => {
    if (!templateParam) {
      setUnknownTemplateError(null);
      return;
    }
    const queryTemplate = searchParams.get('template');
    if (queryTemplate === 'civil_boq_named' || queryTemplate === 'civil-named' || queryTemplate === 'civil') {
      const next = new URLSearchParams(searchParams);
      next.set('template', 'civil_boq_numbered');
      setSearchParams(next, { replace: true });
      return;
    }
    if (queryTemplate === 'materials_supply' || queryTemplate === 'material-supply' || queryTemplate === 'materials-supply' || queryTemplate === 'material_supply') {
      const next = new URLSearchParams(searchParams);
      next.set('template', 'material_1');
      setSearchParams(next, { replace: true });
      return;
    }
    if (queryTemplate === 'material_2' || queryTemplate === 'material-2' || queryTemplate === 'bolts-nuts') {
      const next = new URLSearchParams(searchParams);
      next.set('template', 'bolts_nuts');
      setSearchParams(next, { replace: true });
      return;
    }
    const resolvedType = normalizeRegistryKey(templateParam) as any;
    if (!hasOpeningSheetTemplate(resolvedType)) {
      setUnknownTemplateError(`Unknown opening sheet template "${templateParam}".`);
      return;
    }
    if (queryTemplate && resolvedType !== queryTemplate) {
      const next = new URLSearchParams(searchParams);
      next.set('template', resolvedType);
      setSearchParams(next, { replace: true });
      return;
    }
    setUnknownTemplateError(null);
    if (!formData) return;
    if (formData.sheetType !== resolvedType) {
      handleSheetTypeChange(resolvedType);
    }
  }, [templateParam, formData?.tenderId]);

  // Template switch handler
  const handleSheetTypeChange = (
    rawNewType:
      | 'building_rental'
      | 'vehicle_hiring'
      | 'security_services'
      | 'janitorial_services'
      | 'material_1'
      | 'material_2'
      | 'materials_supply'
      | 'lot_wise_bids'
      | 'poles_supply'
      | 'civil_boq_numbered'
      | 'civil_boq_named'
      | 'canteen_services'
      | 'circuit_breakers'
      | 'bolts_nuts'
      | 'it_related_items'
  ) => {
    if (!formData) return;
    const newType =
      rawNewType === 'materials_supply'
        ? 'material_1'
        : rawNewType === 'material_2'
        ? 'bolts_nuts'
        : rawNewType;
    if (formData.sheetType === newType) return;

    const hasBidderData = Array.isArray(formData.bidders) && formData.bidders.some(b =>
      (b.name && String(b.name).trim()) ||
      (b.address && String(b.address).trim()) ||
      (b.values && Object.values(b.values).some(v => String(v).trim()))
    );

    if (hasBidderData) {
      const confirmChange = window.confirm('Changing the sheet type will reset the opening sheet data. Continue?');
      if (!confirmChange) return;
    }

    // Sync URL ?template= so useEffect does not revert to the old templateParam
    const nextParams = new URLSearchParams(window.location.search);
    nextParams.set('template', newType);
    navigate(`${window.location.pathname}?${nextParams.toString()}`, { replace: true });

    setFormData(prev => {
      if (!prev) return prev;
      const tenderComposedDesc = buildSheetDescription(prev.tenderDetails?.description || '');
      // Check if user has manually edited sheetDescription away from tender-derived description
      const wasDescriptionUnedited =
        !(prev.overriddenFields || []).includes('tender_description') ||
        !prev.sheetDescription ||
        prev.sheetDescription === prev.defaultSheetDescription ||
        prev.sheetDescription === prev.tenderDescription ||
        prev.sheetDescription === tenderComposedDesc;

      if (newType === 'poles_supply') {
        const polesCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
          ];
        return {
          ...prev,
          sheetType: 'poles_supply',
          bidSecurityAmount: 'Rs.815,000.00',
          openingTime: prev.openingTime || '10.00am',
          footerText: prev.footerText || 'WPSII',
          sheetDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.sheetDescription,
          tenderDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.tenderDescription,
          defaultSheetDescription: tenderComposedDesc,
          rowCount: Math.min(prev.rowCount || 4, 10),
          committee: polesCommittee
        };
      } else if (newType === 'lot_wise_bids') {
        const lotWiseCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
          ];
        return {
          ...prev,
          sheetType: 'lot_wise_bids',
          bidSecurityAmount: '',
          footerText: prev.footerText || 'WPSII',
          sheetDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.sheetDescription,
          tenderDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.tenderDescription,
          defaultSheetDescription: tenderComposedDesc,
          rowCount: Math.min(prev.rowCount || 4, 10),
          lotCount: prev.lotCount || 6,
          committee: lotWiseCommittee
        };
      } else if (newType === 'material_1') {
        const materialsCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
          ];
        const defaultItems = (prev.items && prev.items.length > 0 && prev.sheetType === 'material_1')
          ? prev.items
          : [
            { description: 'Wearable Medium Voltage Detectors', qty: '15', unit: 'Nos' }
          ];
        return {
          ...prev,
          sheetType: 'material_1',
          bidSecurityAmount: '20,000/-',
          footerText: prev.footerText || 'WPSII',
          items: defaultItems,
          sheetDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.sheetDescription,
          tenderDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.tenderDescription,
          defaultSheetDescription: tenderComposedDesc,
          rowCount: Math.min(prev.rowCount || 2, 8),
          committee: materialsCommittee
        };
      } else if (newType === 'janitorial_services') {
        const janitorialCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Ms. (Eng.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Cl.I', order: 3 }
          ];
        const defaultLocs = (prev.locationRows && prev.locationRows.length > 0)
            ? prev.locationRows.map((l) => ({ name: l.name }))
            : [
              { name: 'Office of Electrical Engineer (Horana)' },
              { name: 'Horana Consumer Service Centre' },
              { name: 'Ingiriya Consumer Service Centre' },
              { name: 'Bulathsinghala Consumer Service Centre' },
              { name: 'Moragahahena Consumer Service Centre' },
              { name: 'Horana Area' }
            ];
        return {
          ...prev,
          sheetType: 'janitorial_services',
          bidSecurityAmount: 'Rs.40,000.00',
          locationRows: defaultLocs,
          totalRowLabel: prev.totalRowLabel || 'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)',
          sheetDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.sheetDescription,
          tenderDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.tenderDescription,
          defaultSheetDescription: tenderComposedDesc,
          rowCount: Math.min(prev.rowCount || 2, 6),
          committee: janitorialCommittee
        };
      } else if (newType === 'security_services') {
        const securityCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
          ];
        return {
          ...prev,
          sheetType: 'security_services',
          bidSecurityAmount: 'RS.70,000.00',
          descriptionRowA: prev.descriptionRowA || 'Per Person per 12 hr. shift Without firearms',
          descriptionRowB: prev.descriptionRowB || 'Total amount for 366 days & 4 Units(Excluding Taxes)',
          rowCount: Math.min(prev.rowCount || 3, 8),
          committee: securityCommittee
        };
      } else if (newType === 'vehicle_hiring') {
        const vehicleCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Eng.(Ms) G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Procurement Clerk 1', order: 3 }
          ];
        return {
          ...prev,
          sheetType: 'vehicle_hiring',
          bidSecurityAmount: '5,000/-',
          footerText: prev.footerText || 'WPSII',
          rowCount: Math.min(prev.rowCount || 3, 10),
          committee: vehicleCommittee
        };
      } else if (newType === 'civil_boq_numbered' || newType === 'civil_boq_named') {
        const isNumbered = newType === 'civil_boq_numbered';
        const isSwitchingBetweenCivil = prev.sheetType === 'civil_boq_numbered' || prev.sheetType === 'civil_boq_named';
        const defaultItems = (isNumbered ? CIVIL_NUMBERED_DEFAULT_ITEMS : CIVIL_NAMED_DEFAULT_ITEMS).map((item) => ({ ...item }));
        const civilCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : isNumbered
            ? [
              { name: 'Ms.G.C. Chandrasekara', designation: 'EE (DM)', order: 1 },
              { name: 'Mrs. K.A.D.S. Gayani', designation: 'AA (Exp.)', order: 2 },
              { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'DEO', order: 3 }
            ]
            : [
              { name: 'Eng (Ms) G.C. Chandrasekara', designation: 'EE (EM)', order: 1 },
              { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)', order: 2 },
              { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro.Clerk 1', order: 3 }
            ];
        return {
          ...prev,
          sheetType: newType,
          openingTime: prev.openingTime || '10.00am',
          civilBillItems: isSwitchingBetweenCivil && Array.isArray(prev.civilBillItems) && prev.civilBillItems.length > 0
            ? prev.civilBillItems
            : defaultItems,
          civilBiddersPerPage: isNumbered ? 6 : 4,
          civilFirstBidderNo: prev.civilFirstBidderNo || 1,
          civilRemarksHeight: isNumbered ? 'normal' : 'tall',

          civilShowBidBond: prev.civilShowBidBond !== undefined ? prev.civilShowBidBond : true,
          civilShowDuplicate: prev.civilShowDuplicate !== undefined ? prev.civilShowDuplicate : true,
          civilShowRemarks: prev.civilShowRemarks !== undefined ? prev.civilShowRemarks : true,

// Civil BOQ structure mode
          civilStructureMode: isSwitchingBetweenCivil
              ? (prev.civilStructureMode || 'multi_bill')
              : 'multi_bill',
          civilSingleTotalLabel: prev.civilSingleTotalLabel || DEFAULT_CIVIL_SINGLE_TOTAL_LABEL,

          rowCount: Math.max(prev.rowCount || (isNumbered ? 6 : 4), 1),
          committee: civilCommittee

        };
      } else if (newType === 'bolts_nuts') {
        const boltsCommittee = (prev.committee && prev.committee.length > 0 && prev.isSaved)
            ? prev.committee
            : DEFAULT_BOLTS_COMMITTEE.map((m) => ({ ...m }));

        const defaultItems =
            prev.isSaved && !isPlaceholderOrOtherTemplateItems(prev.items)
                ? prev.items!
                : createDefaultBoltsItems();

        const minThreeBidders = [...(prev.bidders || [])];
        while (minThreeBidders.length < 3) {
          const uniqueId = `b_${Date.now()}_${minThreeBidders.length}_${Math.random().toString(36).substring(2, 6)}`;
          minThreeBidders.push({
            id: uniqueId,
            bidderId: uniqueId,
            name: '',
            address: '',
            nameAndAddress: '',
            values: {}
          });
        }

        const resolvedBidSecurity =
            prev.sheetType === 'bolts_nuts' &&
            prev.bidSecurityAmount &&
            prev.bidSecurityAmount !== '5,000/-' &&
            prev.bidSecurityAmount !== '20,000/-'
                ? prev.bidSecurityAmount
                : 'Rs.95,000.00';

        return {
          ...prev,
          sheetType: 'bolts_nuts',
          companyHeading: 'Electricity Distribution Lanka (Private) Limited',
          bidSecurityAmount: resolvedBidSecurity,
          openingTime: prev.openingTime || '10.00am',
          footerText: prev.footerText || '',
          items: defaultItems,
          bidders: minThreeBidders,
          boltsConfig: prev.boltsConfig?.columns?.length ? prev.boltsConfig : createDefaultBoltsConfig(),
          showPlCode: Boolean(prev.showPlCode),
          mergeSecurityColumns: Boolean(prev.mergeSecurityColumns),
          sheetDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.sheetDescription,
          tenderDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.tenderDescription,
          defaultSheetDescription: tenderComposedDesc,
          rowCount: Math.max(minThreeBidders.length, 3),
          committee: boltsCommittee
        };
      } else if (newType === 'circuit_breakers') {
        const cbCommittee = (prev.committee && prev.committee.length > 0)
            ? prev.committee
            : [
              { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
              { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)', order: 2 },
              { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Cl.1', order: 3 }
            ];
        const defaultItems = (prev.items && prev.items.length > 0 && prev.sheetType === 'circuit_breakers')
            ? prev.items
            : [
              { description: 'Moulded Case Circuit Breakers (MCCB) 1600A - 4 Pole (Without Enclosure) with Cable Extension', qty: '10', unit: 'Nos' }
            ];
        const minFourBidders = [...(prev.bidders || [])];
        while (minFourBidders.length < 4) {
          const uniqueId = `b_${Date.now()}_${minFourBidders.length}_${Math.random().toString(36).substring(2, 6)}`;
          minFourBidders.push({
            id: uniqueId,
            bidderId: uniqueId,
            name: '',
            address: '',
            nameAndAddress: '',
            values: {}
          });
        }
        return {
          ...prev,
          sheetType: 'circuit_breakers',
          companyHeading: prev.companyHeading || 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED',
          bidSecurityAmount: prev.sheetType === 'circuit_breakers' && prev.bidSecurityAmount ? prev.bidSecurityAmount : 'Rs.45,000.00',
          deliveryPlace: prev.deliveryPlace || 'a) WPS II stores at Kolonnawa',
          openingTime: prev.openingTime || '10.00am',
          items: defaultItems,
          bidders: minFourBidders,
          sheetDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.sheetDescription,
          tenderDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.tenderDescription,
          defaultSheetDescription: tenderComposedDesc,
          rowCount: Math.max(minFourBidders.length, 4),
          committee: cbCommittee
        };
      } else if (newType === 'canteen_services') {
        const canteenCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'D.H.G.A.Ariyadasa', designation: 'AA (Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
          ];
        return {
          ...prev,
          sheetType: 'canteen_services',
          bidSecurityAmount: '',
          openingTime: prev.openingTime || '10.00 A.M.',
          footerText: '',
          sheetDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.sheetDescription,
          tenderDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.tenderDescription,
          defaultSheetDescription: tenderComposedDesc,
          rowCount: Math.min(prev.rowCount || 3, 12),
          committee: canteenCommittee
        };
      } else if (newType === 'it_related_items') {
        const itCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Preathilaka', designation: 'Pro. Clerk 1', order: 3 }
          ];
        const firstTenderDesc = String(prev?.tenderDetails?.items?.[0]?.description || '').trim();
        const defaultItItem = { description: firstTenderDesc, qty: '', unit: 'Nos' };
        const migratedBidders = (prev.bidders || []).map((b: any, idx: number) =>
          syncFirstItItemToFlatFields(migrateLegacyItBidder(b, defaultItItem, idx))
        );
        return {
          ...prev,
          sheetType: 'it_related_items',
          bidSecurityAmount: '',
          openingTime: prev.openingTime || '10.00 A.M.',
          footerText: prev.footerText || 'WPSII',
          bidders: migratedBidders,
          itConfig: prev.itConfig?.columns?.length ? prev.itConfig : createDefaultItConfig(),
          sheetDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.sheetDescription,
          tenderDescription: wasDescriptionUnedited ? tenderComposedDesc : prev.tenderDescription,
          defaultSheetDescription: tenderComposedDesc,
          rowCount: Math.min(prev.rowCount || 5, 10),
          committee: itCommittee
        };
      } else {
        const buildingCommittee = (prev.committee && prev.committee.length > 0)
          ? prev.committee
          : [
            { name: 'Ms.(Eng.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Ass.(Exp.)', order: 2 },
            { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro.Clerk 1', order: 3 }
          ];
        return {
          ...prev,
          sheetType: 'building_rental',
          tableColumns: prev.tableColumns && prev.tableColumns.length >= 2
            ? prev.tableColumns
            : ['Name & Address of the Bidder', 'Monthly Rental', 'No. of saft.', 'Remarks'],
          rowCount: Math.min(prev.rowCount || 3, 12),
          committee: buildingCommittee
        };
      }
    });
  };



  const handleCivilStructureModeChange = (nextMode: 'multi_bill' | 'single_total') => {
    setFormData((prev) => {
      if (!prev) return prev;
      if ((prev.civilStructureMode || 'multi_bill') === nextMode) return prev;

      const defaults = getCivilDefaultItems(prev.sheetType);

      if (nextMode === 'single_total') {
        const rawDesc = (prev.tenderDetails?.description || prev.tenderDescription || '')
          .replace(/^opening\s+schedule\s+for\s+/i, '')
          .trim();
        const autoLabel = rawDesc
          ? `Total Amount for ${rawDesc} (Sub Total . 01)`
          : DEFAULT_CIVIL_SINGLE_TOTAL_LABEL;
        const label = prev.civilSingleTotalLabel || autoLabel;
        const current = stripSingleRows(
            Array.isArray(prev.civilBillItems) && prev.civilBillItems.length > 0
                ? prev.civilBillItems
                : defaults
        );

        return {
          ...prev,
          civilStructureMode: 'single_total',
          civilSingleTotalLabel: label,
          civilSavedMultiBillItems: current.map((i) => ({ ...i })),
          civilBillItems: buildSingleTotalItems(label),
        };
      }

      const saved = stripSingleRows(prev.civilSavedMultiBillItems || []);
      return {
        ...prev,
        civilStructureMode: 'multi_bill',
        civilBillItems: (saved.length > 0 ? saved : defaults).map((i) => ({ ...i })),
      };
    });
  };

  const handleCivilSingleTotalLabelChange = (nextLabel: string) => {
    setFormData((prev) => {
      if (!prev) return prev;

      const baseItems = getActiveCivilBillItems({
        ...prev,
        civilStructureMode: 'single_total',
        civilSingleTotalLabel: nextLabel,
      });

      const updatedItems = baseItems.map((item) =>
          item.id === SINGLE_TOTAL_BILL_ID
              ? { ...item, description: nextLabel }
              : item
      );

      return {
        ...prev,
        civilSingleTotalLabel: nextLabel,
        civilBillItems: updatedItems,
      };
    });
  };



  // Handlers for Form inputs
  const handleDateChange = (val: string) => {
    setFormData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        openingDate: val,
        openingDateFormatted: formatDotDate(val)
      };
    });
    triggerFlash('openingDate');
  };

  const handleTimeChange = (val: string) => {
    setFormData(prev => (prev ? { ...prev, openingTime: val } : prev));
    triggerFlash('openingTime');
  };

  const handleRowCountChange = (val: number) => {
    let maxAllowed = 12;
    if (formData?.sheetType === 'janitorial_services') maxAllowed = 6;
    else if (formData?.sheetType === 'security_services') maxAllowed = 8;
    else if (formData?.sheetType === 'material_1' || formData?.sheetType === 'material_2' || formData?.sheetType === 'materials_supply') maxAllowed = 8;
    else if (formData?.sheetType === 'lot_wise_bids') maxAllowed = 10;
    else if (formData?.sheetType === 'poles_supply') maxAllowed = 10;
    else if (formData?.sheetType === 'vehicle_hiring') maxAllowed = 10;
    else if (formData?.sheetType === 'civil_boq_numbered' || formData?.sheetType === 'civil_boq_named') maxAllowed = 24;

    const clamped = Math.max(1, Math.min(maxAllowed, val || 1));
    setFormData(prev => (prev ? { ...prev, rowCount: clamped } : prev));
  };

  const handleLotCountChange = (val: number) => {
    const clamped = Math.max(1, Math.min(20, val || 1));
    setFormData(prev => (prev ? { ...prev, lotCount: clamped } : prev));
  };

  // Item management (for Materials Supply)
  const handleItemChange = (index: number, field: keyof ItemRow, value: string) => {
    setFormData(prev => {
      if (!prev || !prev.items) return prev;
      const updated = [...prev.items];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, items: updated };
    });
  };

  const handleAddItem = () => {
    setFormData(prev => {
      if (!prev) return prev;
      const current = prev.items || [];
      if (current.length >= 8) {
        showToast('Maximum 8 item rows allowed.', 'error');
        return prev;
      }
      const isBolts = prev.sheetType === 'bolts_nuts' || prev.sheetType === 'material_2';
      return {
        ...prev,
        items: [...current, { description: isBolts ? '' : 'New Material Item', qty: '', unit: 'Nos' }]
      };
    });
  };

  const handleRemoveItem = (index: number) => {
    setFormData(prev => {
      if (!prev || !prev.items) return prev;
      if (prev.items.length <= 1) {
        showToast('At least 1 item is required.', 'error');
        return prev;
      }
      const updated = prev.items.filter((_, i) => i !== index);
      return { ...prev, items: updated };
    });
  };

  const handleMoveItem = (index: number, direction: -1 | 1) => {
    setFormData(prev => {
      if (!prev || !prev.items) return prev;
      const target = index + direction;
      if (target < 0 || target >= prev.items.length) return prev;
      const updated = [...prev.items];
      const [moved] = updated.splice(index, 1);
      updated.splice(target, 0, moved);
      return { ...prev, items: updated };
    });
  };

  const handleLoadTenderMaterials = async () => {
    const recId = effectiveId;
    if (!recId) return;
    try {
      const res = await apiFetch(`/api/records/${recId}/materials`);
      if (res.ok) {
        const matData = await res.json();
        const matList = Array.isArray(matData.data) ? matData.data : (Array.isArray(matData) ? matData : []);
        if (matList.length > 0) {
          const loaded = matList.map((m: any) => ({
            plCode: m.plCode || '',
            plCodeDisplay: m.plCode ? formatPlCodeDisplay(m.plCode) : '',
            description: m.description || '',
            qty: m.quantity !== undefined && m.quantity !== null && String(m.quantity).trim() !== '' ? String(m.quantity) : '',
            unit: m.unit || 'Nos'
          }));
          setFormData(prev => prev ? { ...prev, items: loaded } : prev);
          showToast(`Loaded ${loaded.length} material item(s) from tender.`, 'success');
          return;
        }
      }
      const recRes = await apiFetch(`/api/records/${recId}`);
      if (recRes.ok) {
        const recJson = await recRes.json();
        const rec = recJson?.data || recJson;
        if (Array.isArray(rec?.items) && rec.items.length > 0) {
          const loaded = rec.items.map((it: any) => ({
            plCode: it.plCode || '',
            plCodeDisplay: it.plCode ? formatPlCodeDisplay(it.plCode) : '',
            description: it.description || '',
            qty: it.quantity !== undefined && it.quantity !== null && String(it.quantity).trim() !== '' ? String(it.quantity) : '',
            unit: it.unit || 'Nos'
          }));
          setFormData(prev => prev ? { ...prev, items: loaded } : prev);
          showToast(`Loaded ${loaded.length} item(s) from tender record.`, 'success');
          return;
        }
      }
      showToast('No material items found for this tender.', 'error');
    } catch (err: any) {
      console.error('Failed to load tender materials:', err);
      showToast('Failed to load tender materials.', 'error');
    }
  };

  // Location row management (for Janitorial Services)
  const handleLocationRowChange = (index: number, field: keyof LocationRow, value: string) => {
    setFormData(prev => {
      if (!prev || !prev.locationRows) return prev;
      const updated = [...prev.locationRows];
      updated[index] = { ...updated[index], [field]: value };

      const updatedBidders = (prev.bidders || []).map((b: any) => {
        if (!Array.isArray(b.locations) || !b.locations[index]) return b;
        const nextLocs = [...b.locations];
        nextLocs[index] = {
          ...nextLocs[index],
          locationName: field === 'name' ? value : nextLocs[index].locationName
        };
        return { ...b, locations: nextLocs };
      });

      return { ...prev, locationRows: updated, bidders: updatedBidders };
    });
  };

  const handleAddLocationRow = () => {
    setFormData(prev => {
      if (!prev) return prev;
      const current = prev.locationRows || [];
      if (current.length >= 10) {
        showToast('Maximum 10 location rows allowed.', 'error');
        return prev;
      }
      const updatedBidders = (prev.bidders || []).map((b: any) => {
        if (!Array.isArray(b.locations)) return b;
        return {
          ...b,
          locations: [
            ...b.locations,
            emptyJanLoc('New Location')
          ]
        };
      });
      return {
        ...prev,
        locationRows: [...current, { name: 'New Location' }],
        bidders: updatedBidders
      };
    });
  };

  const handleRemoveLocationRow = (index: number) => {
    setFormData(prev => {
      if (!prev || !prev.locationRows) return prev;
      if (prev.locationRows.length <= 1) {
        showToast('At least 1 location row is required.', 'error');
        return prev;
      }
      const updated = prev.locationRows.filter((_, i) => i !== index);
      const updatedBidders = (prev.bidders || []).map((b: any) => {
        if (!Array.isArray(b.locations)) return b;
        return { ...b, locations: b.locations.filter((_: any, i: number) => i !== index) };
      });
      return { ...prev, locationRows: updated, bidders: updatedBidders };
    });
  };

  // Column management (for Building Rental only)
  const handleColumnTitleChange = (index: number, newTitle: string) => {
    setFormData(prev => {
      if (!prev) return prev;
      const updated = [...prev.tableColumns];
      updated[index] = newTitle;
      return { ...prev, tableColumns: updated };
    });
  };

  const handleAddColumn = () => {
    setFormData(prev => {
      if (!prev) return prev;
      if (prev.tableColumns.length >= 6) {
        showToast('Maximum 6 columns allowed.', 'error');
        return prev;
      }
      return {
        ...prev,
        tableColumns: [...prev.tableColumns, `Column ${prev.tableColumns.length + 1}`]
      };
    });
  };

  const handleRemoveColumn = (index: number) => {
    setFormData(prev => {
      if (!prev) return prev;
      if (prev.tableColumns.length <= 2) {
        showToast('At least 2 columns are required.', 'error');
        return prev;
      }
      const updated = prev.tableColumns.filter((_, i) => i !== index);
      const updatedBidders = (prev.bidders || []).map(b => {
        if (!b) return b;
        const newValues: Record<string, any> = {};
        const oldValues = b.values || {};
        for (let c = 0; c < prev.tableColumns.length; c++) {
          const oldVal = oldValues[`col_${c}`] !== undefined
            ? oldValues[`col_${c}`]
            : (c === 0 ? (b.nameAndAddress || b.name) : (c === 1 ? b.monthlyRental : (c === 2 ? b.sqft : (c === 3 ? b.remarks : ''))));
          if (c < index) {
            newValues[`col_${c}`] = oldVal;
          } else if (c > index) {
            newValues[`col_${c - 1}`] = oldVal;
          }
        }
        return { ...b, values: newValues };
      });
      return { ...prev, tableColumns: updated, bidders: updatedBidders };
    });
  };

  // Helper: Get active columns for bidder entry by template
  const getBidderFieldsForTemplate = useCallback((): Array<{ key: string; label: string; type: 'text' | 'textarea' | 'number' | 'currency' | 'yes_no' | 'bank_piv' | 'date'; inForm?: boolean }> => {
    if (!formData) return [];
    const type = formData.sheetType;

    if (type === 'building_rental') {
      const cols = formData.tableColumns || ['Name & Address of the Bidder', 'Monthly Rental', 'No. of saft.', 'Remarks'];
      return cols.map((colTitle, idx) => {
        const lower = colTitle.toLowerCase();
        let fieldType: 'text' | 'textarea' | 'number' | 'currency' = 'text';
        if (lower.includes('name') || lower.includes('address')) {
          fieldType = 'textarea';
        } else if (lower.includes('rental') || lower.includes('price') || lower.includes('amount') || lower.includes('cost')) {
          fieldType = 'currency';
        } else if (lower.includes('sqft') || lower.includes('saft') || lower.includes('qty') || lower.includes('no.')) {
          fieldType = 'number';
        }
        return {
          key: `col_${idx}`,
          label: colTitle,
          type: fieldType
        };
      });
    }

    if (type === 'civil_boq_numbered' || type === 'civil_boq_named') {
      return [
        { key: 'nameAndAddress', label: 'Bidder Name & Address', type: 'textarea' },
        { key: 'bidBondBank', label: 'Bid Bond - Bank / PIV', type: 'bank_piv' },
        { key: 'bidBondNo', label: 'Bid Bond - Bond No.', type: 'text' },
        { key: 'bidBondExpiry', label: 'Bid Bond - Expire On', type: 'date' },
        { key: 'duplicate', label: 'Duplicate', type: 'yes_no' },
        { key: 'remarks', label: 'Remarks', type: 'text' }
      ];
    }

    if (type === 'vehicle_hiring') {
      return [
        { key: 'bidderNameAddress', label: 'NAME & ADDRESS OF THE BIDDER', type: 'textarea' },
        { key: 'duplicateReceived', label: 'DUPLICATE RECEIVED', type: 'yes_no' },
        { key: 'capitalCost', label: 'CAPITAL COST (CC)', type: 'currency' },
        { key: 'runningCost', label: 'RUNNING COST (RC)', type: 'currency' },
        { key: 'fuelEconomy', label: 'FUEL ECONOMY (e) (km/L)', type: 'text' },
        { key: 'bidPrices2000km', label: 'BID PRICES PER.(2000KM)', type: 'currency' },
        { key: 'vehicleNo', label: 'VEHICLE NO', type: 'text' },
        { key: 'yearOfRegistra', label: 'YEAR OF REGISTRA.', type: 'text' },
        { key: 'vehicleType', label: 'VEHICLE TYPE', type: 'text' },
        { key: 'bankPiv', label: 'BANK / PIV', type: 'bank_piv' },
        { key: 'bondNo', label: 'BOND NO:', type: 'text' },
        { key: 'bidBondExpierdOn', label: 'BID BOND EXPIERD ON', type: 'date' },
      ];
    }

    if (type === 'security_services') {
      return [
        { key: 'bidderNameAddress', label: 'NAME & ADDRESS OF THE BIDDER', type: 'textarea' },
        { key: 'duplicateReceived', label: 'DUPLICATE RECEIVED', type: 'yes_no' },
        { key: 'bankPiv', label: 'Bank / PIV', type: 'bank_piv' },
        { key: 'bondNo', label: 'Bond No:', type: 'text' },
        { key: 'bidBondExpiredOn', label: 'Bid Bond Expired On', type: 'date' },
        { key: 'remarks', label: 'Remaks', type: 'text' }
      ];
    }

    if (type === 'janitorial_services') {
      return [
        { key: 'bidderNameAddress', label: 'NAME & ADDRESS OF THE BIDDER', type: 'textarea' },
        { key: 'duplicateReceived', label: 'DUPLICATE RECEIVED', type: 'yes_no' },
        // Janitors, Supervisors and all prices are entered per work location (card list below)
        { key: 'bankPiv', label: 'BANK / PIV', type: 'bank_piv' },
        { key: 'bondNo', label: 'BOND NO:', type: 'text' },
        { key: 'bidBondExpiredDate', label: 'BID BOND EXPIERED ON', type: 'date' },
        { key: 'remarks', label: 'REMARKS', type: 'text' }
      ];
    }

    if (type === 'bolts_nuts' || type === 'material_2') {
      return [
        { key: 'bidderNameAddress', label: "Bidder's Name & Address", type: 'textarea' },
        { key: 'bankPiv', label: 'Bank/PIV', type: 'bank_piv' },
        { key: 'bondNo', label: 'Bond No', type: 'text' },
        { key: 'bidBondExpiredDate', label: 'Bid Bond Expired on', type: 'date' },
        { key: 'remarks', label: 'Remarks', type: 'text' }
      ];
    }

    if (type === 'circuit_breakers') {
      return [
        { key: 'bidderNameAddress', label: "Bidder's Name & Address", type: 'textarea' },
        { key: 'partModelNo', label: 'Part / Model No (as stated in catalogue)', type: 'text' },
        { key: 'unitExFactoryPrice', label: 'Unit Ex-Factory Price (Excl. VAT)', type: 'currency' },
        { key: 'totalExFactoryPriceLkr', label: 'Total Ex-Factory Price in LKR (Excl. VAT)', type: 'currency' },
        { key: 'transportChargesLkr', label: 'Transport Charges (LKR)', type: 'currency' },
        { key: 'bankPiv', label: 'Bank / PIV', type: 'bank_piv' },
        { key: 'bondNo', label: 'Bond No', type: 'text' },
        { key: 'bidBondExpieredOn', label: 'Bid Bond Expired on', type: 'date' },
        { key: 'remarks', label: 'Remarks', type: 'text' }
      ];
    }

    if (type === 'material_1' || type === 'materials_supply') {
      return [
        { key: 'bidderNameAddress', label: 'NAME & ADDRESS OF THE BIDDER', type: 'textarea' },
        { key: 'itemDescription', label: 'Item Description', type: 'text' },
        { key: 'qty', label: 'Qty', type: 'text' },
        { key: 'unitPriceWithoutVat', label: 'UNIT PRICE WITHOUT VAT Rs.', type: 'currency' },
        { key: 'totalPriceWithoutVat', label: 'TOTAL PRICE WITHOUT VAT Rs.', type: 'currency' },
        { key: 'totalVat', label: 'TOTAL VAT Rs.', type: 'currency' },
        { key: 'totalPriceWithVat', label: 'TOTAL PRICE WITH VAT Rs.', type: 'currency' },
        { key: 'bankPiv', label: 'BANK / PIV', type: 'bank_piv' },
        { key: 'bondNo', label: 'BOND NO:', type: 'text' },
        { key: 'bidBondExpieredOn', label: 'BID BOND EXPIERED ON', type: 'date' },
        { key: 'remarks', label: 'REMAKS', type: 'text' }
      ];
    }

    if (type === 'it_related_items') {
      return [
        { key: 'bidderNameAddress', label: 'NAME & ADDRESS OF THE BIDDER', type: 'textarea' }
      ];
    }

    if (type === 'canteen_services') {
      return [
        { key: 'bidderNameAddress', label: 'Applicant Details', type: 'textarea' }
      ];
    }

    if (type === 'lot_wise_bids') {
      return [
        { key: 'bidderNameAddress', label: 'NAME & ADDRESS OF THE BIDDER', type: 'textarea' },
        { key: 'duplicateReceived', label: 'DUPLICATE RECEIVED', type: 'yes_no' },
        { key: 'priceExclVat', label: 'Price (Excluding VAT)', type: 'currency' },
        { key: 'priceInclVat', label: 'Price (Including VAT)', type: 'currency' },
        { key: 'bankPiv', label: 'BANK / PIV', type: 'bank_piv' },
        { key: 'bondNo', label: 'BOND NO:', type: 'text' },
        { key: 'bidBondExpieredOn', label: 'BID BOND EXPIERED ON', type: 'date' },
        { key: 'remarks', label: 'REMAKS', type: 'text' }
      ];
    }

    if (type === 'poles_supply') {
      return [
        { key: 'bidderNameAddress', label: 'NAME & ADDRESS OF THE BIDDER', type: 'textarea' },
        { key: 'duplicate', label: 'Duplicate', type: 'yes_no' },
        { key: 'unitPriceFigures', label: 'Unit Price per Pole in Figures Rs.', type: 'currency' },
        { key: 'totalWithoutVat', label: 'Total Amount Without VAT Rs.', type: 'currency' },
        { key: 'totalVat', label: 'Total VAT Component Rs.', type: 'currency' },
        { key: 'totalWithVat', label: 'Total Amount with VAT Rs.', type: 'currency' },
        { key: 'bankPiv', label: 'Bank/PIV', type: 'bank_piv' },
        { key: 'bondNo', label: 'Bond No.', type: 'text' },
        { key: 'bidBondExpiredOn', label: 'Bid Bond Expired on', type: 'date' },
        { key: 'remarks', label: 'Remarks', type: 'text' }
      ];
    }

    return [
      { key: 'bidderNameAddress', label: 'Name & Address of the Bidder', type: 'textarea' },
      { key: 'remarks', label: 'Remarks', type: 'text' }
    ];
  }, [formData]);

  // Max bidders allowed by template (range 1-12, or 1-24 for Civil BOQ)
  const getMaxBiddersForTemplate = useCallback(() => {
    if (formData?.sheetType === 'civil_boq_numbered' || formData?.sheetType === 'civil_boq_named') return 24;
    return 12;
  }, [formData?.sheetType]);

  // Helper: check if a bidder entry contains non-empty user data
  const bidderHasData = (bidder: any): boolean => {
    if (!bidder) return false;
    const topKeys = ['name', 'address', 'nameAndAddress', 'bidderNameAddress', 'bidderName'];
    for (const k of topKeys) {
      if (typeof bidder[k] === 'string' && bidder[k].trim() !== '') return true;
    }
    if (bidder.values && typeof bidder.values === 'object') {
      for (const val of Object.values(bidder.values)) {
        if (val !== null && val !== undefined && String(val).trim() !== '') return true;
      }
    }
    for (const [k, val] of Object.entries(bidder)) {
      if (['id', 'bidderId', '_id', 'values'].includes(k)) continue;
      if (k === 'items' && Array.isArray(val)) {
        if (val.length > 1) return true;
        const hasItemData = val.some((it: any) =>
          Boolean(
            it &&
            (String(it.makeModel || '').trim() ||
              String(it.unitPrice || '').trim() ||
              String(it.totalExcl || '').trim() ||
              String(it.totalVat || '').trim() ||
              String(it.totalIncl || '').trim())
          )
        );
        if (hasItemData) return true;
        continue;
      }
      if (val !== null && val !== undefined && String(val).trim() !== '') return true;
    }
    return false;
  };

  // Helper: Read a bidder field value safely
  const getBidderFieldValue = (bidder: any, fieldKey: string, colIdx?: number): string => {
    if (!bidder) return '';
    // If fieldKey is col_N, look inside bidder.values or bidder[fieldKey] or direct array
    if (fieldKey.startsWith('col_')) {
      const idx = colIdx !== undefined ? colIdx : parseInt(fieldKey.replace('col_', ''), 10);
      if (bidder.values && bidder.values[fieldKey] !== undefined) return String(bidder.values[fieldKey]);
      if (Array.isArray(bidder)) return String(bidder[idx] || '');
      if (idx === 0) return String(bidder.nameAndAddress || bidder.name || '');
      if (idx === 1) return String(bidder.monthlyRental || bidder.quotedPrice || '');
      if (idx === 2) return String(bidder.sqft || bidder.saft || bidder.deliveryPeriod || '');
      if (idx === 3) return String(bidder.remarks || '');
      return String(bidder[fieldKey] || '');
    }

    // Direct property lookup with fallbacks
    if (fieldKey === 'bidderNameAddress') {
      return String(bidder.nameAndAddress || bidder.bidderNameAddress || bidder.name || bidder.bidderName || '');
    }
    if (fieldKey === 'duplicateReceived' || fieldKey === 'duplicate') {
      const v = bidder.duplicateReceived ?? bidder.duplicate;
      return normalizeDuplicateValue(v);
    }
    if (fieldKey === 'branch') {
      if (bidder.bidSecurity?.type === 'piv' || bidder.bondType === 'piv' || bidder.securityType === 'piv') return '';
      return String(bidder.bidSecurity?.branch || bidder.branch || bidder.values?.branch || '');
    }
    if (fieldKey === 'bankPiv' || fieldKey === 'bidBondBank') {
      const rawVal = bidder.values?.[fieldKey] ?? bidder[fieldKey] ?? bidder.bankPiv ?? bidder.bidBondBank ?? '';
      const resolvedBs = resolveBidSecurityValue(
        String(rawVal || ''),
        bidder.bidSecurity,
        bidder.bondType || bidder.securityType
      );
      return formatBidSecurityText(resolvedBs);
    }
    if (fieldKey === 'remarks') {
      return String(bidder.remarks || bidder.remaks || '');
    }
    if (fieldKey === 'bidBondExpiredOn' || fieldKey === 'bidBondExpieredOn' || fieldKey === 'bidBondExpierdOn' || fieldKey === 'bidBondExpiredDate') {
      return String(bidder.bidBondExpiredOn || bidder.bidBondExpieredOn || bidder.bidBondExpierdOn || bidder.bidBondExpiredDate || '');
    }

    if (bidder.values && bidder.values[fieldKey] !== undefined) {
      return String(bidder.values[fieldKey]);
    }

    return bidder[fieldKey] !== undefined && bidder[fieldKey] !== null ? String(bidder[fieldKey]) : '';
  };

  // Set row count directly (syncs rows with bidder entries, clamps 1-12, warns on data loss)
  const handleSetRowCount = (newCount: number) => {
    if (!formData) return;
    const clamped = Math.max(1, Math.min(12, newCount));
    const currentList = formData.bidders || [];
    const currentCount = currentList.length;

    if (clamped === currentCount) {
      setRowCountInput(String(currentCount));
      return;
    }

    if (clamped > currentCount) {
      const toAdd = clamped - currentCount;
      const defaultItItem =
        formData.sheetType === 'it_related_items'
          ? getDefaultItNewItem(formData)
          : null;
      const newEntries = Array.from({ length: toAdd }).map((_, i) => {
        const uniqueId = `b_${Date.now()}_${currentCount + i}_${Math.random().toString(36).substring(2, 6)}`;
        const base: any = {
          id: uniqueId,
          bidderId: uniqueId,
          name: '',
          address: '',
          nameAndAddress: '',
          values: {}
        };
        if (defaultItItem) {
          base.remarks = '';
          base.items = [createEmptyItItem(defaultItItem)];
          return syncFirstItItemToFlatFields(base);
        }
        return base;
      });
      const updated = [...currentList, ...newEntries];
      setFormData(prev => prev ? {
        ...prev,
        bidders: updated,
        rowCount: updated.length
      } : prev);
      setRowCountInput(String(updated.length));
      if (newEntries.length > 0) {
        setExpandedBidders(prev => ({ ...prev, [newEntries[0].id]: true }));
      }
    } else {
      const entriesToRemove = currentList.slice(clamped);
      const withDataCount = entriesToRemove.filter(bidderHasData).length;

      if (withDataCount > 0) {
        const noun = withDataCount === 1 ? '1 bidder entry that contains data' : `${withDataCount} bidder entries that contain data`;
        const confirmed = window.confirm(`Reducing the rows will remove ${noun}. Continue?`);
        if (!confirmed) {
          setRowCountInput(String(currentCount));
          return;
        }
      }

      const updated = currentList.slice(0, clamped);
      setFormData(prev => prev ? {
        ...prev,
        bidders: updated,
        rowCount: updated.length
      } : prev);
      setRowCountInput(String(updated.length));
    }
  };

  const handleStepRowCount = (delta: number) => {
    if (!formData) return;
    const current = (formData.bidders || []).length;
    handleSetRowCount(current + delta);
  };

  const handleRowCountInputChange = (val: string) => {
    setRowCountInput(val);
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 12) {
      handleSetRowCount(parsed);
    }
  };

  const handleRowCountInputBlur = () => {
    if (!formData) return;
    const current = (formData.bidders || []).length;
    const parsed = parseInt(rowCountInput, 10);
    if (isNaN(parsed) || parsed < 1 || parsed > 12) {
      setRowCountInput(String(current));
    } else if (parsed !== current) {
      handleSetRowCount(parsed);
    }
  };

  // Bidder CRUD handlers
  const handleAddBidder = () => {
    if (!formData) return;
    const currentCount = (formData.bidders || []).length;
    if (currentCount >= 12) {
      showToast('Maximum 12 bidders allowed.', 'error');
      return;
    }
    handleSetRowCount(currentCount + 1);
  };

  const handleRemoveBidder = (index: number) => {
    if (!formData || !formData.bidders) return;
    if (formData.bidders.length <= 1) {
      showToast('At least 1 bidder entry is required.', 'error');
      return;
    }
    const bidder = formData.bidders[index];
    if (bidderHasData(bidder)) {
      const confirmDelete = window.confirm(`Delete row #${index + 1}? Any entered data for this bidder will be lost.`);
      if (!confirmDelete) return;
    }

    const deletedBidder = formData.bidders[index];
    const deletedKey = getCanteenBidderKey(deletedBidder, index);
    const updated = formData.bidders.filter((_, i) => i !== index);
    setFormData(prev => {
      if (!prev) return prev;
      const nextPrices = prev.prices ? { ...prev.prices } : undefined;
      if (nextPrices && deletedKey && nextPrices[deletedKey]) {
        delete nextPrices[deletedKey];
      }
      return {
        ...prev,
        bidders: updated,
        rowCount: updated.length,
        ...(nextPrices ? { prices: nextPrices } : {})
      };
    });
    setRowCountInput(String(updated.length));
  };

  const handleInsertRowAt = (insertIndex: number) => {
    if (!formData) return;
    const currentList = formData.bidders || [];
    if (currentList.length >= 12) {
      showToast('Maximum 12 rows allowed.', 'error');
      return;
    }
    const uniqueId = `b_${Date.now()}_${insertIndex}_${Math.random().toString(36).substring(2, 6)}`;
    const defaultItItem =
      formData.sheetType === 'it_related_items'
        ? getDefaultItNewItem(formData)
        : null;
    const newBidder: any = {
      id: uniqueId,
      bidderId: uniqueId,
      name: '',
      address: '',
      nameAndAddress: '',
      values: {},
      ...(defaultItItem
        ? { remarks: '', items: [createEmptyItItem(defaultItItem)] }
        : {})
    };
    const finalNewBidder = defaultItItem ? syncFirstItItemToFlatFields(newBidder) : newBidder;
    const updated = [...currentList];
    updated.splice(insertIndex, 0, finalNewBidder);
    setFormData(prev => prev ? {
      ...prev,
      bidders: updated,
      rowCount: updated.length
    } : prev);
    setRowCountInput(String(updated.length));
    setExpandedBidders(prev => ({ ...prev, [uniqueId]: true }));
  };

  const handleDeleteRowAt = (deleteIndex: number) => {
    handleRemoveBidder(deleteIndex);
  };

  const handleMoveBidder = (index: number, direction: 'up' | 'down') => {
    if (!formData || !formData.bidders) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= formData.bidders.length) return;

    const list = [...formData.bidders];
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    setFormData(prev => prev ? { ...prev, bidders: list } : prev);
  };

  const handleBidderFieldChange = (index: number, fieldKey: string, value: string) => {
    if (!formData || !formData.bidders) return;
    const updated = [...formData.bidders];
    const b = { ...(updated[index] || {}) };

    if (!b.values) b.values = {};
    b.values[fieldKey] = value;
    (b as any)[fieldKey] = value;

    // Maintain common aliases for export and preview compatibility
    if (fieldKey === 'bidderNameAddress' || fieldKey === 'col_0') {
      b.nameAndAddress = value;
      b.bidderNameAddress = value;
      b.name = value;
    } else if (fieldKey === 'duplicateReceived' || fieldKey === 'duplicate') {
      b.duplicateReceived = value;
      b.duplicate = value;
    } else if (fieldKey === 'remarks' || fieldKey === 'remaks') {
      b.remarks = value;
      b.remaks = value;
    } else if (fieldKey === 'col_1' && formData.sheetType === 'building_rental') {
      b.monthlyRental = value;
    } else if (fieldKey === 'col_2' && formData.sheetType === 'building_rental') {
      b.sqft = value;
    }

    // Security Services auto-calculations: (c-f) and b-(c+d+e)
    if (
      formData.sheetType === 'security_services' &&
      ['ratesShiftWithoutFirearms', 'priceC', 'epfEmployeeD', 'etfEmployeeE', 'epfShiftF'].includes(fieldKey)
    ) {
      const parseNum = (v: unknown) => {
        const s = String(v ?? '').replace(/,/g, '').trim();
        if (!s) return null;
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
      };
      const bVal = parseNum(b.values?.ratesShiftWithoutFirearms ?? (b as any).ratesShiftWithoutFirearms);
      const cVal = parseNum(b.values?.priceC ?? (b as any).priceC);
      const dVal = parseNum(b.values?.epfEmployeeD ?? (b as any).epfEmployeeD);
      const eVal = parseNum(b.values?.etfEmployeeE ?? (b as any).etfEmployeeE);
      const fVal = parseNum(b.values?.epfShiftF ?? (b as any).epfShiftF);

      if (cVal !== null || fVal !== null) {
        const cf = Math.round(((cVal ?? 0) - (fVal ?? 0)) * 100) / 100;
        b.values.priceInclEpfCF = String(cf);
        (b as any).priceInclEpfCF = String(cf);
      } else {
        b.values.priceInclEpfCF = '';
        (b as any).priceInclEpfCF = '';
      }

      if (bVal !== null || cVal !== null || dVal !== null || eVal !== null) {
        const comm = Math.round(((bVal ?? 0) - ((cVal ?? 0) + (dVal ?? 0) + (eVal ?? 0))) * 100) / 100;
        b.values.commission12Hr = String(comm);
        (b as any).commission12Hr = String(comm);
      } else {
        b.values.commission12Hr = '';
        (b as any).commission12Hr = '';
      }
      b.saft = value;
    } else if (fieldKey === 'col_3' && formData.sheetType === 'building_rental') {
      b.remarks = value;
    }

    updated[index] = b;
    setFormData(prev => (prev ? { ...prev, bidders: updated } : prev));
  };

  const handleSecurityRowFieldChange = (
      index: number,
      rIdx: number,
      colId: string,
      value: string,
      isMergedTotal = false
  ) => {
    if (!formData || !formData.bidders) return;
    const updated = [...formData.bidders];
    const b = { ...(updated[index] || {}) };
    if (!b.values) b.values = {};

    if (isMergedTotal) {
      const totalKey = `row_${rIdx}_total`;
      b[totalKey] = value;
      b.values[totalKey] = value;
      if (rIdx === 1) {
        b.totalRowB = value;
        b.values.totalRowB = value;
      } else if (rIdx === 3) {
        b.totalRowD = value;
        b.values.totalRowD = value;
      }
      const fieldKey =
        rIdx === 1
          ? `bidder-${index}-totalRowB`
          : rIdx === 3
            ? `bidder-${index}-totalRowD`
            : `bidder-${index}-row_${rIdx}_total`;
      triggerFlash(fieldKey);
      updated[index] = b;
      setFormData(prev => (prev ? { ...prev, bidders: updated } : prev));
      return;
    }

    const rowKey = `row_${rIdx}_${colId}`;
    b[rowKey] = value;
    b.values[rowKey] = value;

    // Keep legacy Row 0 keys in sync for backward compatibility
    const legacyRow0Map: Record<string, string> = {
      price_with_comm: 'ratesShiftWithoutFirearms',
      price_c: 'priceC',
      epf_paid_to_emp: 'epfEmployeeD',
      etf_paid_to_emp: 'etfEmployeeE',
      epf_paid_from_emp: 'epfShiftF',
      price_incl_epf: 'priceInclEpfCF',
      commission_12hr: 'commission12Hr',
      total_excl_vat: 'totalCostExclVat',
      vat_component: 'vatComponent'
    };

    if (rIdx === 0 && legacyRow0Map[colId]) {
      const legKey = legacyRow0Map[colId];
      b[legKey] = value;
      b.values[legKey] = value;
    }

    // Auto-calculate (c - f) and b - (c + d + e) for this row
    if (['price_with_comm', 'price_c', 'epf_paid_to_emp', 'etf_paid_to_emp', 'epf_paid_from_emp'].includes(colId)) {
      const parseNum = (v: unknown) => {
        const s = String(v ?? '').replace(/,/g, '').trim();
        if (!s) return null;
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
      };

      const readRowCol = (cId: string) => {
        const direct = b[`row_${rIdx}_${cId}`] ?? b.values?.[`row_${rIdx}_${cId}`];
        if (direct !== undefined && direct !== '') return direct;
        if (rIdx === 0 && legacyRow0Map[cId]) {
          return b[legacyRow0Map[cId]] ?? b.values?.[legacyRow0Map[cId]];
        }
        return '';
      };

      const bVal = parseNum(readRowCol('price_with_comm'));
      const cVal = parseNum(readRowCol('price_c'));
      const dVal = parseNum(readRowCol('epf_paid_to_emp'));
      const eVal = parseNum(readRowCol('etf_paid_to_emp'));
      const fVal = parseNum(readRowCol('epf_paid_from_emp'));

      const cfStr = cVal !== null || fVal !== null
          ? String(Math.round(((cVal ?? 0) - (fVal ?? 0)) * 100) / 100)
          : '';
      b[`row_${rIdx}_price_incl_epf`] = cfStr;
      b.values[`row_${rIdx}_price_incl_epf`] = cfStr;
      if (rIdx === 0) {
        b.priceInclEpfCF = cfStr;
        b.values.priceInclEpfCF = cfStr;
      }

      const commStr = bVal !== null || cVal !== null || dVal !== null || eVal !== null
          ? String(Math.round(((bVal ?? 0) - ((cVal ?? 0) + (dVal ?? 0) + (eVal ?? 0))) * 100) / 100)
          : '';
      b[`row_${rIdx}_commission_12hr`] = commStr;
      b.values[`row_${rIdx}_commission_12hr`] = commStr;
      if (rIdx === 0) {
        b.commission12Hr = commStr;
        b.values.commission12Hr = commStr;
      }
    }

    updated[index] = b;
    setFormData(prev => (prev ? { ...prev, bidders: updated } : prev));
  };

  const handleBidderBankPivChange = (
    index: number,
    fieldKey: string,
    nextBidSecurity: BidSecurityValue,
    printedText: string
  ) => {
    if (!formData) return;
    const updated = [...(formData.bidders || [])];
    const b = { ...(updated[index] || {}) };
    if (!b.values) b.values = {};
    const { branch: _omitBranch, ...cleanBidSecurity } = nextBidSecurity;
    b.bidSecurity = cleanBidSecurity;
    b.bondType = nextBidSecurity.type || '';
    b.securityType = nextBidSecurity.type || '';
    b.securityBank = nextBidSecurity.bank || '';
    b.values[fieldKey] = printedText;
    (b as any)[fieldKey] = printedText;
    b.bankPiv = printedText;
    b.bidBondBank = printedText;
    b.bank = printedText;
    updated[index] = b;
    setFormData(prev => prev ? { ...prev, bidders: updated } : prev);
  };

  // IT Equipment default item helper (uses tender.items[0].description if present; never reads removed sheet-level card)
  const getDefaultItNewItem = (data: Pick<OpeningSheetData, 'tenderDetails'> | null | undefined) => ({
    description: String(data?.tenderDetails?.items?.[0]?.description || '').trim(),
    qty: '',
    unit: 'Nos'
  });

  // IT Equipment per-bidder multi-item handlers
  const handleItItemChange = (
    bidderIdx: number,
    itemIdx: number,
    patch: Partial<ItBidderItem>
  ) => {
    setFormData((prev) => {
      if (!prev) return prev;
      const nextBidders = [...(prev.bidders || [])];
      const target = { ...(nextBidders[bidderIdx] || {}) } as any;
      const defaultItItem = getDefaultItNewItem(prev);
      const currentItems: ItBidderItem[] =
        Array.isArray(target.items) && target.items.length > 0
          ? [...target.items]
          : [createEmptyItItem(defaultItItem)];

      const existing = currentItems[itemIdx] || createEmptyItItem(defaultItItem);
      const merged: ItBidderItem = { ...existing, ...patch };
      currentItems[itemIdx] = merged;

      target.items = currentItems;
      nextBidders[bidderIdx] = syncFirstItItemToFlatFields(target);
      return { ...prev, bidders: nextBidders };
    });
  };

  const handleAddItItem = (bidderIdx: number) => {
    setFormData((prev) => {
      if (!prev) return prev;
      const nextBidders = [...(prev.bidders || [])];
      const target = { ...(nextBidders[bidderIdx] || {}) } as any;
      const defaultItItem = getDefaultItNewItem(prev);
      const currentItems: ItBidderItem[] =
        Array.isArray(target.items) && target.items.length > 0
          ? [...target.items]
          : [createEmptyItItem(defaultItItem)];
      if (currentItems.length >= IT_MAX_ITEMS_PER_BIDDER) {
        showToast(`Maximum ${IT_MAX_ITEMS_PER_BIDDER} items per bidder allowed.`, 'error');
        return prev;
      }
      const newItemIdx = currentItems.length;
      target.items = [...currentItems, createEmptyItItem(defaultItItem)];
      nextBidders[bidderIdx] = syncFirstItItemToFlatFields(target);
      const newFieldKey = `bidder-${bidderIdx}-item-${newItemIdx}-description`;
      window.setTimeout(() => {
        focusField(newFieldKey);
        triggerFlash(newFieldKey);
      }, 90);
      return { ...prev, bidders: nextBidders };
    });
  };

  const handleDuplicateItItem = (bidderIdx: number, itemIdx: number) => {
    setFormData((prev) => {
      if (!prev) return prev;
      const nextBidders = [...(prev.bidders || [])];
      const target = { ...(nextBidders[bidderIdx] || {}) } as any;
      const currentItems: ItBidderItem[] = Array.isArray(target.items) ? [...target.items] : [];
      if (currentItems.length >= IT_MAX_ITEMS_PER_BIDDER) {
        showToast(`Maximum ${IT_MAX_ITEMS_PER_BIDDER} items per bidder allowed.`, 'error');
        return prev;
      }
      const source = currentItems[itemIdx];
      if (!source) return prev;
      const copy: ItBidderItem = {
        ...source,
        id: createItItemId()
      };
      currentItems.splice(itemIdx + 1, 0, copy);
      target.items = currentItems;
      nextBidders[bidderIdx] = syncFirstItItemToFlatFields(target);
      return { ...prev, bidders: nextBidders };
    });
  };

  const handleRemoveItItem = (bidderIdx: number, itemIdx: number) => {
    setFormData((prev) => {
      if (!prev) return prev;
      const nextBidders = [...(prev.bidders || [])];
      const target = { ...(nextBidders[bidderIdx] || {}) } as any;
      const currentItems: ItBidderItem[] = Array.isArray(target.items) ? [...target.items] : [];
      if (currentItems.length <= 1) {
        showToast('At least 1 item row is required per bidder.', 'error');
        return prev;
      }
      target.items = currentItems.filter((_, idx) => idx !== itemIdx);
      nextBidders[bidderIdx] = syncFirstItItemToFlatFields(target);
      return { ...prev, bidders: nextBidders };
    });
  };

  const handleCopyItItemsFromFirstBidder = (bidderIdx: number) => {
    if (bidderIdx === 0) return;
    setFormData((prev) => {
      if (!prev || !Array.isArray(prev.bidders) || !prev.bidders[0]) return prev;
      const firstBidderItems: ItBidderItem[] = Array.isArray(prev.bidders[0].items) && prev.bidders[0].items.length > 0
        ? prev.bidders[0].items
        : [createEmptyItItem(getDefaultItNewItem(prev))];
      const nextBidders = [...prev.bidders];
      const target = { ...(nextBidders[bidderIdx] || {}) } as any;
      target.items = firstBidderItems.slice(0, IT_MAX_ITEMS_PER_BIDDER).map((it) => ({
        id: createItItemId(),
        description: it.description || '',
        qty: it.qty || '',
        unit: it.unit || 'Nos',
        makeModel: '',
        unitPrice: '',
        totalExcl: '',
        totalVat: '',
        totalIncl: '',
        remarks: ''
      }));
      nextBidders[bidderIdx] = syncFirstItItemToFlatFields(target);
      return { ...prev, bidders: nextBidders };
    });
    showToast('Copied item list from Bidder #1.', 'success');
  };

  // Committee management (1-5 members)
  const handleCommitteeChange = (index: number, field: 'name' | 'designation', value: string) => {
    setFormData(prev => {
      if (!prev) return prev;
      const updated = [...prev.committee];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, committee: updated };
    });
  };

  const handleAddCommitteeMember = () => {
    setFormData(prev => {
      if (!prev) return prev;
      if (prev.committee.length >= 5) {
        showToast('Maximum 5 committee members allowed.', 'error');
        return prev;
      }
      return {
        ...prev,
        committee: [...prev.committee, { name: '', designation: '', order: prev.committee.length + 1 }]
      };
    });
  };

  const handleRemoveCommitteeMember = (index: number) => {
    setFormData(prev => {
      if (!prev) return prev;
      if (prev.committee.length <= 1) {
        showToast('At least 1 committee member is required.', 'error');
        return prev;
      }
      const updated = prev.committee.filter((_, i) => i !== index).map((m, idx) => ({ ...m, order: idx + 1 }));
      return { ...prev, committee: updated };
    });
  };

  const handleCopyFromTec = () => {
    if (!formData?.tecCommitteeFallback || formData.tecCommitteeFallback.length === 0) {
      showToast('No BEC committee members found on this tender record.', 'error');
      return;
    }
    setFormData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        committee: prev.tecCommitteeFallback!.map((m, idx) => ({ ...m, order: idx + 1 }))
      };
    });
    showToast('Copied committee members from BEC successfully.', 'success');
  };

  // Submit / Save
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!formData || !effectiveId) return;

    for (let i = 0; i < formData.committee.length; i++) {
      if (!formData.committee[i].name.trim()) {
        showToast(`Please enter the name for Committee Member #${i + 1}`, 'error');
        return;
      }
    }

    if (formData.sheetType === 'building_rental') {
      for (let i = 0; i < formData.tableColumns.length; i++) {
        if (!formData.tableColumns[i].trim()) {
          showToast(`Column #${i + 1} title cannot be empty`, 'error');
          return;
        }
      }
    }

    if (formData.sheetType === 'it_related_items') {
      const itVal = validateItBidderItems(formData.bidders || []);
      if (itVal.firstError) {
        showToast(itVal.firstError, 'error');
        return;
      }
    }

    setIsSaving(true);
    try {
      const defaultSec = formData.sheetType === 'poles_supply'
        ? 'Rs.815,000.00'
        : (formData.sheetType === 'janitorial_services'
          ? 'Rs.50,000.00'
          : (formData.sheetType === 'material_1' || formData.sheetType === 'material_2' || formData.sheetType === 'materials_supply'
            ? '20,000/-'
            : (formData.sheetType === 'lot_wise_bids'
              ? ''
              : (formData.sheetType === 'security_services' ? 'RS.70,000.00' : '5,000/-'))));

      const overriddenSet = new Set<string>(formData.overriddenFields || []);
      if (formData.tenderDetails?.tenderNumber && formData.tenderNumber !== formData.tenderDetails.tenderNumber) {
        overriddenSet.add('tender_number');
      }
      if (formData.tenderDetails?.description && formData.tenderDescription !== formData.tenderDetails.description) {
        overriddenSet.add('tender_description');
      }
      if (formData.sheetDescription && formData.sheetDescription !== formData.tenderDescription) {
        overriddenSet.add('tender_description');
      }
      if (formData.openingDate && formData.tenderDetails?.bidOpenDate &&
        toDateInputString(formData.openingDate) !== toDateInputString(formData.tenderDetails.bidOpenDate)) {
        overriddenSet.add('opening_date');
      }

      const payload = {
        sheetType: formData.sheetType,
        tenderNumber: formData.tenderNumber,
        tenderDescription: formData.tenderDescription,
        bidSecurityAmount: formData.bidSecurityAmount !== undefined ? formData.bidSecurityAmount : defaultSec,
        companyHeading: formData.companyHeading,
        sheetDescription: formData.sheetDescription,
        descriptionRowA: formData.descriptionRowA,
        descriptionRowB: formData.descriptionRowB,
        items: formData.items,
        locationRows: formData.locationRows,
        totalRowLabel: formData.totalRowLabel,
        openingDate: formData.openingDate,
        openingTime: formData.openingTime,
        tableColumns: formData.tableColumns,
        rowCount: formData.rowCount,
        lotCount: formData.lotCount || 6,
        committee: formData.committee,
        civilBillItems: formData.sheetType.startsWith('civil_boq')
            ? getActiveCivilBillItems(formData)
            : formData.civilBillItems,
        civilSavedMultiBillItems: formData.civilSavedMultiBillItems,
        civilBiddersPerPage: formData.civilBiddersPerPage,

        civilFirstBidderNo: formData.civilFirstBidderNo,
        civilRemarksHeight: formData.civilRemarksHeight,
        civilShowBidBond: formData.civilShowBidBond,
        civilShowDuplicate: formData.civilShowDuplicate,
        civilShowRemarks: formData.civilShowRemarks,

        civilStructureMode: formData.civilStructureMode || 'multi_bill',
        civilSingleTotalLabel: formData.civilSingleTotalLabel || DEFAULT_CIVIL_SINGLE_TOTAL_LABEL,

        mergeSecurityColumns: Boolean(formData.mergeSecurityColumns),
        showPlCode: Boolean(formData.showPlCode),
        boltsConfig: formData.boltsConfig || createDefaultBoltsConfig(),
        itConfig: formData.itConfig || createDefaultItConfig(),
        measuredLayout: isItEquipment
          ? { rowHeightMm: itRowHeightMm, fitScale: itFitScale, maxRowsAtScale1: itMaxRowsAtScale1 }
          : undefined,
        canteenShowApplicantNamesInHeader: Boolean(formData.canteenShowApplicantNamesInHeader),
        canteenShowTotalRow: Boolean(formData.canteenShowTotalRow),
        prices: formData.prices || {},
        canteen: formData.sheetType === 'canteen_services' ? {
          tenderNo: formData.tenderNumber || '',
          tenderNoSource: (canteenTenderNoEditing || (formData.overriddenFields || []).includes('tender_number')) ? 'manual' : 'auto',
          description: formData.sheetDescription || formData.tenderDescription || '',
          openingDate: toDateInputString(formData.openingDate),
          openingTime: formData.openingTime || '10.00 A.M.',
          applicants: (formData.bidders || []).map((b: any, idx: number) => {
            const { name, address } = splitBidderNameAddress(b);
            return {
              id: getCanteenBidderKey(b, idx),
              supplierId: b.supplierId || (b.bidderId && !String(b.bidderId).startsWith('b_') ? String(b.bidderId) : null),
              name,
              address
            };
          })
        } : undefined,
        bidders: formData.bidders,
        security_config: securityConfig,
        overriddenFields: Array.from(overriddenSet)
      };

      const res = await apiFetch(`/api/tenders/${effectiveId}/opening-sheet`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Save failed (HTTP ${res.status})`);
      }

      const resData = await res.json();
      if (resData.data) {
        setFormData(resData.data);
        setSavedSnapshot(JSON.stringify({
          sheetType: resData.data.sheetType,
          companyHeading: resData.data.companyHeading || '',
          sheetDescription: resData.data.sheetDescription || '',
          openingDate: resData.data.openingDate || '',
          openingTime: resData.data.openingTime || '',
          bidSecurityAmount: resData.data.bidSecurityAmount || '',
          rowCount: resData.data.rowCount,
          lotCount: resData.data.lotCount || 6,
          tableColumns: resData.data.tableColumns || [],
          committee: resData.data.committee || [],
          items: resData.data.items || [],
          locationRows: resData.data.locationRows || [],
          totalRowLabel: resData.data.totalRowLabel || '',
          descriptionRowA: resData.data.descriptionRowA || '',
          descriptionRowB: resData.data.descriptionRowB || '',
          civilBillItems: resData.data.civilBillItems || [],
          civilBiddersPerPage: resData.data.civilBiddersPerPage ?? null,
          civilFirstBidderNo: resData.data.civilFirstBidderNo ?? 1,
          civilRemarksHeight: resData.data.civilRemarksHeight || 'normal',
          civilShowBidBond: resData.data.civilShowBidBond !== undefined ? resData.data.civilShowBidBond : true,
          civilShowDuplicate: resData.data.civilShowDuplicate !== undefined ? resData.data.civilShowDuplicate : true,
          civilShowRemarks: resData.data.civilShowRemarks !== undefined ? resData.data.civilShowRemarks : true,

          civilStructureMode: resData.data.civilStructureMode || 'multi_bill',
          civilSingleTotalLabel: resData.data.civilSingleTotalLabel || DEFAULT_CIVIL_SINGLE_TOTAL_LABEL,

          canteenShowApplicantNamesInHeader: Boolean(resData.data.canteenShowApplicantNamesInHeader),
          canteenShowTotalRow: Boolean(resData.data.canteenShowTotalRow),
          showPlCode: Boolean(resData.data.showPlCode),
          mergeSecurityColumns: Boolean(resData.data.mergeSecurityColumns),
          boltsConfig: resData.data.boltsConfig || createDefaultBoltsConfig(),
          itConfig: resData.data.itConfig || createDefaultItConfig(),
          prices: resData.data.prices || {},
          bidders: resData.data.bidders || []
        }));
      }
      showToast('Tender Opening Sheet saved successfully!', 'success');
    } catch (err: any) {
      console.error('Save error:', err);
      showToast(err.message || 'Failed to save Tender Opening Sheet.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Export Download Handlers
  const handleDownload = async (format: 'pdf' | 'docx') => {
    if (!effectiveId || !formData) return;
    if (format === 'pdf') setIsExportingPdf(true);
    else setIsExportingDocx(true);

    try {
      // Send current form state as POST payload so download strictly reflects current selected template and inputs
      const downloadPayload = {
        format,
        sheetType: formData.sheetType,
        tenderNumber: formData.tenderNumber,
        tenderDescription: formData.tenderDescription,
        companyHeading: formData.companyHeading,
        sheetDescription: formData.sheetDescription,
        openingDate: formData.openingDate,
        openingTime: formData.openingTime,
        bidSecurityAmount: formData.bidSecurityAmount,
        deliveryPlace: formData.deliveryPlace,
        footerText: formData.footerText || SHEET_FOOTER_LABEL,
        rowCount: formData.rowCount,
        lotCount: formData.lotCount || 6,
        tableColumns: formData.tableColumns,
        committee: formData.committee,
        items: formData.items,
        locationRows: formData.locationRows,
        totalRowLabel: formData.totalRowLabel,
        descriptionRowA: formData.descriptionRowA,
        descriptionRowB: formData.descriptionRowB,
        civilBillItems: formData.sheetType.startsWith('civil_boq')
            ? getActiveCivilBillItems(formData)
            : formData.civilBillItems,
        civilBiddersPerPage: formData.civilBiddersPerPage,
        civilFirstBidderNo: formData.civilFirstBidderNo,
        civilRemarksHeight: formData.civilRemarksHeight,
        civilShowBidBond: formData.civilShowBidBond,
        civilShowDuplicate: formData.civilShowDuplicate,
        civilShowRemarks: formData.civilShowRemarks,

        civilStructureMode: formData.civilStructureMode || 'multi_bill',
        civilSingleTotalLabel: formData.civilSingleTotalLabel || DEFAULT_CIVIL_SINGLE_TOTAL_LABEL,

        security_config: securityConfig,
        mergeSecurityColumns: Boolean(formData.mergeSecurityColumns),
        showPlCode: Boolean(formData.showPlCode),
        boltsConfig: formData.boltsConfig || createDefaultBoltsConfig(),
        itConfig: formData.itConfig || createDefaultItConfig(),
        measuredLayout: isItEquipment
          ? { rowHeightMm: itRowHeightMm, fitScale: itFitScale, maxRowsAtScale1: itMaxRowsAtScale1 }
          : undefined,
        canteenShowApplicantNamesInHeader: Boolean(formData.canteenShowApplicantNamesInHeader),
        canteenShowTotalRow: Boolean(formData.canteenShowTotalRow),
        prices: formData.prices || {},
        canteen: formData.sheetType === 'canteen_services' ? {
          tenderNo: formData.tenderNumber || '',
          tenderNoSource: (canteenTenderNoEditing || (formData.overriddenFields || []).includes('tender_number')) ? 'manual' : 'auto',
          description: formData.sheetDescription || formData.tenderDescription || '',
          openingDate: toDateInputString(formData.openingDate),
          openingTime: formData.openingTime || '10.00 A.M.',
          applicants: (formData.bidders || []).map((b: any, idx: number) => {
            const { name, address } = splitBidderNameAddress(b);
            return {
              id: getCanteenBidderKey(b, idx),
              supplierId: b.supplierId || (b.bidderId && !String(b.bidderId).startsWith('b_') ? String(b.bidderId) : null),
              name,
              address
            };
          })
        } : undefined,
        bidders: formData.bidders
      };

      const res = await apiFetch(`/api/tenders/${effectiveId}/opening-sheet/download?format=${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(downloadPayload)
      });

      if (!res.ok) {
        let errMsg = `Download failed (HTTP ${res.status})`;
        try {
          const errText = await res.text();
          const parsed = JSON.parse(errText);
          if (parsed && parsed.message) errMsg = parsed.message;
        } catch {
          // not json text
        }
        throw new Error(errMsg);
      }

      // Read filename from Content-Disposition header if available
      const disposition = res.headers.get('Content-Disposition') || '';
      let filename = '';
      const match = disposition.match(/filename=["']?([^"';]+)["']?/i);
      if (match && match[1]) {
        filename = match[1].trim();
      } else {
        const sanitizedNum = (formData.tenderNumber || 'Tender').replace(/[\/\\:]/g, '-');
        filename = `Opening_Sheet_${sanitizedNum}.${format}`;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      showToast(`Opening Sheet downloaded as ${format.toUpperCase()}`, 'success');
    } catch (err: any) {
      console.error('Download error:', err);
      showToast(err.message || `Failed to download ${format.toUpperCase()}.`, 'error');
    } finally {
      if (format === 'pdf') setIsExportingPdf(false);
      else setIsExportingDocx(false);
    }
  };

  const handlePrint = async () => {
    const container = document.getElementById('opening-sheet-print-container');
    if (!container) return;

    const pageW = isPortraitPreview ? 210 : 297;
    const pageH = isPortraitPreview ? 297 : 210;
    const margin = 10; // mm, keeps text away from the printer's unprintable edge
    const w = pageW - margin * 2;
    const h = pageH - margin * 2 - 1;

    // Sheets with few columns can use large text; wide sheets need smaller text
    const roomy = formData?.sheetType === 'building_rental';
    const dense = isSecurity || isJanitorial;
    const titlePt = roomy ? 18 : 16;
    const headPt = roomy ? 13 : 11.5;
    const thPt = roomy ? 12.5 : dense ? 7.5 : 9;
    const tdPt = roomy ? 12 : dense ? 8.5 : 10;
    const footPt = roomy ? 12.5 : 11;

    const iframe = document.createElement('iframe');
    iframe.style.cssText = `position:fixed;left:-10000px;top:0;width:${pageW}mm;height:${pageH}mm;border:0;visibility:hidden`;
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument!;

    const headStyles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map((el) => el.outerHTML)
        .join('\n');

    const typography = isCanteen ? '' : isCivil ? `
      .a4-landscape-page-inner, .a4-landscape-page-inner * { font-size: 11pt !important; line-height: 1.25 !important; }
      .a4-landscape-page-inner th, .a4-landscape-page-inner td { padding: 4px 5px !important; }
    ` : isItEquipment ? `
      [data-sheet-header] { margin-bottom: 6px !important; }
      .it-equipment-table { border-collapse: collapse !important; width: 100% !important; table-layout: fixed !important; }
      .it-equipment-table th { font-size: 9pt !important; line-height: 1.15 !important; padding: 3px !important; }
      .it-equipment-table td { line-height: 1.15 !important; }
      .sheet-cell-data { text-align: center !important; vertical-align: middle !important; }
      [data-sheet-footer] { padding-top: 6px !important; }
    ` : `
      [data-sheet-header] { margin-bottom: 10px !important; }
      [data-sheet-header] > div.text-center { font-size: ${titlePt}pt !important; }
      [data-sheet-header][class*="space-y"], [data-sheet-header] [class*="space-y"] { font-size: ${headPt}pt !important; line-height: 1.5 !important; }
      table:not([data-sheet-footer] table) th { font-size: ${thPt}pt !important; padding: 4px 3px !important; }
      table:not([data-sheet-footer] table) td { font-size: ${tdPt}pt !important; padding: 3px !important; }
      [data-sheet-footer], [data-sheet-footer] * { font-size: ${footPt}pt !important; }
      [data-sheet-footer] tbody tr { height: 28px !important; }
    `;

    doc.open();
    doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8">${headStyles}
      <style>
                @page { size: A4 ${isPortraitPreview ? 'portrait' : 'landscape'}; margin: 0; }
        html, body { margin: 0 !important; padding: 0 !important; width: ${pageW}mm !important;
          height: auto !important; min-height: 0 !important; background: #fff !important; }
        #opening-sheet-print-container { width: ${pageW}mm !important; margin: 0 !important; }
        #opening-sheet-print-container > * { margin: 0 !important; display: block !important; }
        .a4-landscape-page-wrapper { width: ${pageW}mm !important; height: ${pageH - 1}mm !important;
          box-sizing: border-box !important; margin: 0 !important; padding: ${margin}mm !important;
          border: 0 !important; box-shadow: none !important;
          border-radius: 0 !important; overflow: hidden !important; break-inside: avoid; }
        .a4-landscape-page-inner .flex-1.min-h-0 { flex: 1 0 auto !important; min-height: auto !important; }
        #opening-sheet-print-container > * + * { break-before: page; }
        .a4-landscape-page-inner { position: static !important; width: 100% !important; height: 100% !important;
          min-height: 0 !important; padding: 0 !important; transform: none !important;
          display: flex !important; flex-direction: column !important; }
        [data-sheet-footer] { margin-top: auto !important; }
        .no-print { display: none !important; }
        ${typography}
      </style></head><body>${container.outerHTML}</body></html>`);
    doc.close();

    // Wait for stylesheets and fonts before measuring
    await Promise.all(Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).map(
        (l) => l.sheet ? null : new Promise((r) => { l.onload = l.onerror = r; setTimeout(r, 3000); })
    ));

    // Remove the preview's print rules, which conflict with the ones above
    Array.from(doc.styleSheets).forEach((sheet) => {
      try {
        for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
          const rule = sheet.cssRules[i] as CSSMediaRule;
          if (rule.media?.mediaText === 'print') sheet.deleteRule(i);
        }
      } catch { /* cross-origin stylesheet */ }
    });
    const pageStyle = doc.createElement('style');
    pageStyle.textContent = `@page { size: A4 ${isPortraitPreview ? 'portrait' : 'landscape'}; margin: 0 !important; }`;
    doc.body.appendChild(pageStyle);
    await doc.fonts.ready;

    doc.querySelectorAll<HTMLElement>('.a4-landscape-page-inner').forEach((inner) => {
      const table = inner.querySelector<HTMLTableElement>('table');
      const footer = inner.querySelector<HTMLElement>('[data-sheet-footer]');

      // Make every preview wrapper fill the page
      let el = (footer ?? table)?.parentElement;
      while (el && el !== inner) {
        el.style.cssText += ';width:100%;height:100%;min-height:0;transform:none;zoom:1;display:flex;flex-direction:column';
        el = el.parentElement;
      }

      // Stretch the table rows into the empty space (keep measured row heights intact on IT multi-item blocks)
      if (table && !isCanteen && !isItEquipment && (footer || isCivil)) {
        const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>('tbody > tr'));
        let gap = 0;

        if (isCivil) {
          // Free space = page bottom - table bottom - committee block
          const tables = inner.querySelectorAll('table');
          const committee = tables.length > 1 ? tables[tables.length - 1] : null;
          gap = inner.getBoundingClientRect().bottom
              - table.getBoundingClientRect().bottom
              - (committee ? committee.getBoundingClientRect().height + 50 : 16);
        } else if (footer) {
          gap = footer.getBoundingClientRect().top - table.getBoundingClientRect().bottom - 16;
        }

        if (rows.length && gap > 0) {
          const heights = rows.map((r) => r.getBoundingClientRect().height);
          rows.forEach((r, i) =>
              r.style.setProperty('height', `${heights[i] + Math.floor(gap / rows.length)}px`, 'important'));
        }
      }

      // Shrink only if the content is too big for the page (clamped down to min 0.65)
      const scale = Math.min(inner.clientWidth / inner.scrollWidth, inner.clientHeight / inner.scrollHeight);
      if (scale < 0.99) {
        const clampedPrintScale = isItEquipment ? Math.max(0.65, scale) : scale;
        inner.style.setProperty('zoom', String(clampedPrintScale));
      }
    });

    iframe.contentWindow!.addEventListener('afterprint', () => iframe.remove(), { once: true });
    iframe.contentWindow!.focus();
    iframe.contentWindow!.print();
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-white/20 rounded-lg w-64"></div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 h-[650px] bg-white rounded-xl"></div>
          <div className="lg:col-span-7 h-[650px] bg-white rounded-xl"></div>
        </div>
      </div>
    );
  }

  if (fetchError || (!formData && effectiveId)) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center space-y-4">
        <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Unable to load Opening Sheet</h2>
        <p className="text-slate-600 text-sm">{fetchError || 'Tender details could not be found.'}</p>
        <div className="flex justify-center gap-3 pt-2">
          <Button variant="secondary" onClick={() => navigate('/clerk/records')}>
            Back to Records
          </Button>
          <Button onClick={loadData} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // If no tender is selected yet (e.g. fresh click from sidebar without a prior tender)
  if (!effectiveId || !formData) {
    const filteredTenders = tenderList.filter(t => {
      const q = tenderSearch.toLowerCase().trim();
      if (!q) return true;
      return t.tenderNumber.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.category && t.category.toLowerCase().includes(q));
    });

    return (
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 hover:bg-white/10 rounded-lg text-white/80 hover:text-white transition-colors"
              title="Go Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1
                  className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
                  style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
                >
                  Tender Opening Sheet
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A] shadow-sm">
                  A4 Landscape
                </span>
              </div>
              <p
                className="text-white/80 text-xs sm:text-sm mt-0.5 font-normal"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
              >
                Select a tender to view and edit its official opening sheet
              </p>
            </div>
          </div>
        </div>

        {/* Tender Selection Card */}
        <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-md border border-slate-200 p-6 md:p-8 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Select Tender</h2>
            <p className="text-xs text-slate-500">
              Choose an existing tender record to open its opening sheet editor
            </p>
          </div>

          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search tender number, description, category..."
                value={tenderSearch}
                onChange={(e) => setTenderSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] focus:bg-white text-slate-800"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Tender Records ({filteredTenders.length})</label>
              <select
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] text-slate-800 font-medium"
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) {
                    setSelectedTenderId(val);
                    localStorage.setItem('last_selected_opening_tender', val);
                    const templateQuery = templateParam ? `&template=${encodeURIComponent(templateParam)}` : '';
                    navigate(`/clerk/clerk1/tenders/${val}/opening-sheet${templateQuery ? `?${templateQuery.slice(1)}` : ''}`);
                  }
                }}
              >
                <option value="" disabled>-- Select a tender --</option>
                {filteredTenders.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.tenderNumber} - {t.description.slice(0, 60)}{t.description.length > 60 ? '...' : ''}
                  </option>
                ))}
              </select>
            </div>

            {isLoadingTenders && (
              <p className="text-xs text-slate-400">Loading tenders...</p>
            )}

            {!isLoadingTenders && filteredTenders.length === 0 && (
              <div className="p-4 bg-slate-50 rounded-lg text-center text-xs text-slate-500">
                No matching tenders found.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isPoles = formData.sheetType === 'poles_supply';
  const isLotWise = formData.sheetType === 'lot_wise_bids';
  const isMaterial1 = formData.sheetType === 'material_1' || formData.sheetType === 'materials_supply';
  const isMaterial2 = false;
  const isMaterials = isMaterial1;
  const isBoltsNuts = formData.sheetType === 'bolts_nuts' || formData.sheetType === 'material_2';
  const isCircuitBreakers = formData.sheetType === 'circuit_breakers';
  const isCanteen = formData.sheetType === 'canteen_services';
  const isItEquipment = formData.sheetType === 'it_related_items';
  const isJanitorial = formData.sheetType === 'janitorial_services';
  const isVehicle = formData.sheetType === 'vehicle_hiring';
  const isSecurity = formData.sheetType === 'security_services';
  const itItemValidation = isItEquipment
    ? validateItBidderItems(formData.bidders || [])
    : { firstError: null, errorsByKey: {} as Record<string, string> };
  const isCivilNumbered = formData.sheetType === 'civil_boq_numbered';
  const isCivilNamed = formData.sheetType === 'civil_boq_named';
  const isCivil = isCivilNumbered || isCivilNamed;

  const currentSnapshot = JSON.stringify({
    sheetType: formData.sheetType,
    companyHeading: formData.companyHeading || '',
    sheetDescription: formData.sheetDescription || '',
    openingDate: formData.openingDate || '',
    openingTime: formData.openingTime || '',
    bidSecurityAmount: formData.bidSecurityAmount || '',
    rowCount: formData.rowCount,
    lotCount: formData.lotCount || 6,
    tableColumns: formData.tableColumns || [],
    committee: formData.committee || [],
    items: formData.items || [],
    locationRows: formData.locationRows || [],
    totalRowLabel: formData.totalRowLabel || '',
    descriptionRowA: formData.descriptionRowA || '',
    descriptionRowB: formData.descriptionRowB || '',
    civilBillItems: formData.civilBillItems || [],
    civilBiddersPerPage: formData.civilBiddersPerPage ?? null,
    civilFirstBidderNo: formData.civilFirstBidderNo ?? 1,
    civilRemarksHeight: formData.civilRemarksHeight || 'normal',
    civilShowBidBond: formData.civilShowBidBond !== undefined ? formData.civilShowBidBond : true,
    civilShowDuplicate: formData.civilShowDuplicate !== undefined ? formData.civilShowDuplicate : true,
    civilShowRemarks: formData.civilShowRemarks !== undefined ? formData.civilShowRemarks : true,

    civilStructureMode: formData.civilStructureMode || 'multi_bill',
    civilSingleTotalLabel: formData.civilSingleTotalLabel || DEFAULT_CIVIL_SINGLE_TOTAL_LABEL,

    canteenShowApplicantNamesInHeader: Boolean(formData.canteenShowApplicantNamesInHeader),
    canteenShowTotalRow: Boolean(formData.canteenShowTotalRow),
    showPlCode: Boolean(formData.showPlCode),
    mergeSecurityColumns: Boolean(formData.mergeSecurityColumns),
    boltsConfig: formData.boltsConfig || null,
    itConfig: formData.itConfig || null,
    prices: formData.prices || {},
    bidders: formData.bidders || []
  });

  const hasUnsavedChanges = Boolean(savedSnapshot && currentSnapshot !== savedSnapshot);

  const getBiddersPerPage = () => {
    if (isCivil) return Math.max(1, Math.min(8, Number(formData.civilBiddersPerPage) || (isCivilNumbered ? 6 : 4)));
    if (isBoltsNuts) return 3;
    if (isCircuitBreakers) return 4;
    if (isItEquipment) return IT_BIDDERS_PER_PAGE;
    if (isCanteen) return 3;
    if (isJanitorial) return 2;
    if (isLotWise) return 4;
    if (isSecurity) return 3;
    if (isMaterials) return 3;
    if (isVehicle) return 4;
    if (isPoles) return 4;
    return 5;
  };

  const biddersPerPage = getBiddersPerPage();
  const allCanteenBidderKeys = isCanteen
    ? (formData.bidders || []).map((b, idx) => getCanteenBidderKey(b, idx))
    : [];
  const canteenItemPages = isCanteen
    ? paginateCanteenItems(CANTEEN_MASTER_ITEMS, 658, 928, formData.prices, allCanteenBidderKeys)
    : [];
  const canteenApplicantSets = isCanteen ? Math.max(1, Math.ceil(Math.max((formData.bidders || []).length, 1) / 3)) : 1;

  const civilRawBillItems: CivilBillItem[] = isCivil
      ? getActiveCivilBillItems(formData)
      : [];

  const civilFilteredItems = isCivil
    ? filterCivilDisplayItems(civilRawBillItems, {
        showDiscount: formData.civilShowDiscount !== false,
        showProvisional: formData.civilShowProvisional !== false,
        showVat: formData.civilShowVat !== false,
      })
    : [];
  const civilVerticalSlices = isCivil
    ? paginateCivilBoqSlices(civilFilteredItems, {
        showBidBond: formData.civilShowBidBond !== false,
        showDuplicate: formData.civilShowDuplicate !== false,
        showRemarks: formData.civilShowRemarks !== false,
        remarksTall: (formData.civilRemarksHeight || (isCivilNumbered ? 'normal' : 'tall')) === 'tall',
        maxUnitsWithFooter: 27,
        maxUnitsCont: 35,
      })
    : [];
  const civilBidderPages = Math.max(1, Math.ceil(Math.max((formData.bidders || []).length, 1) / biddersPerPage));

  const totalPages = isCanteen
    ? canteenItemPages.length * canteenApplicantSets
    : isCivil
    ? civilBidderPages * Math.max(1, civilVerticalSlices.length)
    : Math.max(1, Math.ceil(Math.max((formData.bidders || []).length, 1) / biddersPerPage));

  // Hover row action buttons for live preview table (Insert row below / Delete row)
  const renderRowHoverActions = (rowIndex: number) => (
    <div className="no-print absolute -left-7 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 flex flex-col items-center gap-1 z-30 pointer-events-auto transition-opacity duration-150">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleInsertRowAt(rowIndex + 1);
        }}
        disabled={(formData?.bidders || []).length >= 12}
        title="Insert row below"
        className="w-5 h-5 rounded bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-md disabled:opacity-20 disabled:pointer-events-none transition-colors"
      >
        <Plus className="w-3 h-3 stroke-[2.5]" />
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleDeleteRowAt(rowIndex);
        }}
        disabled={(formData?.bidders || []).length <= 1}
        title="Delete row"
        className="w-5 h-5 rounded bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-md disabled:opacity-20 disabled:pointer-events-none transition-colors"
      >
        <Trash2 className="w-3 h-3 stroke-[2.5]" />
      </button>
    </div>
  );

  const renderBuildingRentalPage = (pageIdx: number, total: number) => {
    const pageBidders = (formData.bidders || []).slice(pageIdx * 5, (pageIdx + 1) * 5);
    const displayCount = Math.max(3, pageBidders.length);
    const isFirstPage = pageIdx === 0;
    const isLastPage = pageIdx === total - 1;

    const rowHeight = 'var(--sheet-row-h, 74px)';

    return (
      <div className="flex flex-col justify-between flex-1 h-full">
        <div className="flex-1 min-h-0">
          {/* Top Block: Times New Roman, bold values, colons column aligned */}
          {isFirstPage ? (
            <div data-sheet-header className="mb-3 space-y-1.5 text-[14px] shrink-0">
              <div className="flex items-start">
                <span className="w-56 shrink-0 font-normal">Name of the Tender</span>
                <span className="w-6 shrink-0 text-center font-normal">:</span>
                <span data-sheet-desc data-base-pt="10.5" className="font-bold flex-1 leading-[1.15]" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                  {formData.sheetDescription || formData.tenderDescription || OPENING_SHEET_DESCRIPTION_PREFIX.trim()}
                </span>
              </div>
              <div className="flex items-start">
                <span className="w-56 shrink-0 font-normal">Tender No.</span>
                <span className="w-6 shrink-0 text-center font-normal">:</span>
                <span className="font-bold flex-1" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                  {formData.spacedTenderNumber || formData.tenderNumber || '[Tender No]'}
                </span>
              </div>
              <div className="flex items-start">
                <span className="w-56 shrink-0 font-normal">Date & Time of the Opening</span>
                <span className="w-6 shrink-0 text-center font-normal">:</span>
                <OpeningDateTimeValue
                  date={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                  time={formData.openingTime}
                  separator=" - "
                  datePlaceholder="[Date]"
                  timePlaceholder="10.00 A.M."
                  className="font-bold flex-1"
                />
              </div>
            </div>
          ) : (
            <div data-sheet-header className="mb-3 pb-2 border-b border-black text-[13.5px] flex items-center justify-between shrink-0">
              <div>
                <span className="font-bold">Tender No.: </span>
                <span>{formData.spacedTenderNumber || formData.tenderNumber}</span>
                <span className="mx-2">|</span>
                <span className="font-bold">Name: </span>
                <span className="italic">{formData.tenderDescription?.slice(0, 65)}{formData.tenderDescription && formData.tenderDescription.length > 65 ? '...' : ''}</span>
              </div>
              <span className="font-bold italic">Page {pageIdx + 1} of {total} (Continuation)</span>
            </div>
          )}

          {/* Table: Full width, outer borders on all 4 sides including right, centered italic bold headers */}
          <div className="mb-4">
            <table
              className="w-full text-[13.5px]"
              style={{
                tableLayout: 'fixed',
                width: '100%',
                borderCollapse: 'collapse',
                border: '1px solid #000'
              }}
            >
              <thead>
                <tr style={{ height: '42px' }}>
                  {/* Narrow blank serial column */}
                  <th style={{ width: '6%', border: '1px solid #000', backgroundColor: '#ffffff' }}></th>
                  {formData.tableColumns.map((col, idx) => {
                    let colWidth = '23.5%';
                    if (formData.tableColumns.length === 4) {
                      if (idx === 0) colWidth = '38%';
                      else if (idx === 1) colWidth = '18%';
                      else if (idx === 2) colWidth = '16%';
                      else if (idx === 3) colWidth = '22%';
                    }
                    return (
                      <th
                        key={idx}
                        className="p-2 text-center font-bold italic align-middle"
                        style={{ width: colWidth, border: '1px solid #000', backgroundColor: '#ffffff' }}
                      >
                        {col}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: displayCount }).map((_, rIdx) => {
                  const bidder = pageBidders[rIdx];
                  const serialNum = (pageIdx * 5) + rIdx + 1;
                  const globalRowIdx = (pageIdx * 5) + rIdx;
                  return (
                    <tr key={rIdx} style={{ height: rowHeight }} className="group">
                      <td
                        className="sheet-cell-data text-center align-middle font-normal relative"
                        style={{ border: '1px solid #000' }}
                      >
                        {bidder && renderRowHoverActions(globalRowIdx)}
                        {serialNum}
                      </td>
                      {formData.tableColumns.map((_, cIdx) => {
                        let cellVal = '';
                        if (bidder) {
                          cellVal = getBidderFieldValue(bidder, `col_${cIdx}`, cIdx);
                          const colMeta = getBidderFieldsForTemplate()[cIdx];
                          if (colMeta?.type === 'currency') {
                            cellVal = formatAmount(cellVal);
                          }
                        }
                        return (
                          <td
                            key={cIdx}
                            className="sheet-cell-data p-2 align-middle text-center font-normal whitespace-pre-line"
                            style={{
                              border: '1px solid #000',
                              overflowWrap: 'anywhere',
                              wordBreak: 'break-word'
                            }}
                          >
                            {cellVal}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Committee block on the last page */}
        {isLastPage && (
          <div data-sheet-footer className="shrink-0 space-y-2 text-[14.5px] mt-auto pt-2">
            <div>
              <span className="font-bold text-[15px]">Tender Opening Committee:</span>
            </div>
            <table className="w-full border-none border-collapse text-[14px]" style={{ tableLayout: 'fixed' }}>
              <thead>
                <tr>
                  <th style={{ width: '4%' }}></th>
                  <th className="officials-name-col text-left pb-1 font-bold italic" style={{ width: '32%' }}>
                    <span className="underline underline-offset-4">Name</span>
                  </th>
                  <th className="text-left pb-1 font-bold italic" style={{ width: '32%' }}>
                    <span className="underline underline-offset-4">Designation</span>
                  </th>
                  <th className="text-left pb-1 font-bold italic" style={{ width: '32%' }}>
                    <span className="underline underline-offset-4">Signature</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {formData.committee.map((member, idx) => (
                  <tr key={idx} style={{ height: '32px' }}>
                    <td className="align-middle font-bold italic text-slate-900">{idx + 1}.</td>
                    <td className="officials-name-col align-middle font-bold italic text-slate-900 pr-2" title={member.name}>{member.name}</td>
                    <td className="align-middle font-bold italic text-slate-900 pr-2 truncate" title={member.designation}>{member.designation}</td>
                    <td className="align-middle text-slate-700 font-normal">
                      ..................................................
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  const renderTemplatePage = (pageIdx: number, total: number) => {
    const isFirstPage = pageIdx === 0;
    const isLastPage = pageIdx === total - 1;

    if (isPoles) {
      const pageBidders = (formData.bidders || []).slice(pageIdx * 4, (pageIdx + 1) * 4);
      const displayCount = pageBidders.length;
      return (
        <div className="flex flex-col justify-between flex-1 h-full">
          <div className="flex-1 min-h-0">
            {isFirstPage ? (
              <div data-sheet-header className="shrink-0">
                <div className="text-center font-bold text-[18px] mb-2 text-slate-900">
                  {formData.companyHeading && formData.companyHeading.trim()
                    ? formData.companyHeading.trim()
                    : 'Electricity Distribution Lanka (Private) Limited'}
                </div>
                <div className="mb-2 space-y-1 text-[13px] leading-[1.15]">
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">TENDER NUMBER</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <span className="font-bold flex-1" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formData.tenderNumber || '[Tender No]'}</span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">DISCRIPTION OF THE TENDER</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <span data-sheet-desc data-base-pt="10" className="font-bold flex-1 leading-[1.15]" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {formData.sheetDescription !== undefined && formData.sheetDescription !== null
                        ? formData.sheetDescription
                        : (formData.defaultSheetDescription || formData.tenderDescription || '[Tender Description]')}
                    </span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">DATE & TIME OF THE OPENING</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <OpeningDateTimeValue
                      date={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                      time={formData.openingTime}
                      separator=" at "
                      timePlaceholder="10.00am"
                      className="font-bold flex-1"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div data-sheet-header className="mb-3 pb-2 border-b border-black text-[12px] flex items-center justify-between shrink-0">
                <div>
                  <span className="font-bold">TENDER NUMBER: </span>
                  <span>{formData.tenderNumber}</span>
                  <span className="mx-2">|</span>
                  <span className="font-bold">DISCRIPTION: </span>
                  <span className="italic">{formData.sheetDescription || formData.tenderDescription}</span>
                </div>
                <span className="font-bold italic">Page {pageIdx + 1} of {total} (Continuation)</span>
              </div>
            )}

            <div className="mb-3">
                  <table
                    className="w-full text-[9px] leading-tight"
                    style={{ tableLayout: 'fixed', width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}
                      >
              <colgroup>
              <col style={{ width: '4.5%' }} />
              <col style={{ width: '24.5%' }} />
              <col style={{ width: '5.0%' }} />
              <col style={{ width: '10.0%' }} />
              <col style={{ width: '10.0%' }} />
              <col style={{ width: '9.5%' }} />
              <col style={{ width: '10.0%' }} />
              <col style={{ width: '5.5%' }} />
              <col style={{ width: '5.5%' }} />
              <col style={{ width: '6.0%' }} />
              <col style={{ width: '9.5%' }} />
            </colgroup>
            <thead>
            <tr style={{ height: '30px' }}>
              <th rowSpan={2} style={{ width: '4.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Offer No</th>
              <th rowSpan={2} style={{ width: '24.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">NAME &amp; ADDRESS OF THE BIDDER</th>
              <th rowSpan={2} style={{ width: '5.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Duplicate</th>
              <th rowSpan={2} style={{ width: '10.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Unit Price per Pole in Figures Rs. (with transport, loading &amp; unloading cost)</th>
              <th rowSpan={2} style={{ width: '10.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Total Amount Without VAT Rs. (with transport, loading &amp; unloading cost)</th>
              <th rowSpan={2} style={{ width: '9.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Total VAT Component Rs.</th>
              <th rowSpan={2} style={{ width: '10.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Total Amount with VAT Rs. (with transport, loading &amp; unloading cost)</th>
              <th colSpan={3} style={{ width: '17.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Value of the Bid Security {formatAmount(formData.bidSecurityAmount || 'Rs.815,000.00')}</th>
              <th rowSpan={2} style={{ width: '9.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Remarks</th>
            </tr>
            <tr style={{ height: '22px' }}>
              <th style={{ width: '5.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Bank/PIV</th>
              <th style={{ width: '5.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Bond No.</th>
              <th style={{ width: '6.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Bid Bond Expired on</th>
            </tr>
            </thead>
            <tbody>
            {Array.from({ length: Math.max(4, displayCount) }).map((_, rIdx) => {
              const bidder = pageBidders[rIdx];
              const bidderName = bidder?.nameAndAddress || bidder?.bidderNameAddress || bidder?.name || '';
              const dupStr = bidder?.duplicate || bidder?.duplicateReceived || '';
              const serialNum = (pageIdx * 4) + rIdx + 1;
              const globalRowIdx = (pageIdx * 4) + rIdx;
              return (
                  <tr key={rIdx} style={{ height: 'var(--sheet-row-h, 64px)' }} className="group">
                    <td style={{ border: '1px solid #000' }} className="sheet-cell-data text-center font-bold align-middle relative">
                      {renderRowHoverActions(globalRowIdx)}
                      {bidder ? serialNum : ''}
                    </td>
                    <td style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data p-1 align-middle font-normal text-center whitespace-pre-line">{bidderName}</td>
                    <td style={{ border: '1px solid #000' }} className="sheet-cell-data text-center font-normal align-middle">{dupStr}</td>
                    <td style={{ border: '1px solid #000' }} className="sheet-cell-data text-center font-normal align-middle">{formatAmount(getBidderFieldValue(bidder, 'unitPriceFigures'))}</td>
                    <td style={{ border: '1px solid #000' }} className="sheet-cell-data text-center font-normal align-middle">{formatAmount(getBidderFieldValue(bidder, 'totalWithoutVat'))}</td>
                    <td style={{ border: '1px solid #000' }} className="sheet-cell-data text-center font-normal align-middle">{formatAmount(getBidderFieldValue(bidder, 'totalVat'))}</td>
                    <td style={{ border: '1px solid #000' }} className="sheet-cell-data text-center font-normal align-middle">{formatAmount(getBidderFieldValue(bidder, 'totalWithVat'))}</td>
                    <td style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data text-center font-normal align-middle">{getBidderFieldValue(bidder, 'bankPiv')}</td>
                    <td style={{ border: '1px solid #000' }} className="sheet-cell-data text-center font-normal align-middle">{getBidderFieldValue(bidder, 'bondNo')}</td>
                    <td style={{ border: '1px solid #000' }} className="sheet-cell-data text-center font-normal align-middle">{formatBidBondExpiryForPrint(getBidderFieldValue(bidder, 'bidBondExpiredOn'), formData.sheetType)}</td>
                    <td style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data p-1 align-middle font-normal text-center">{getBidderFieldValue(bidder, 'remarks')}</td>
                  </tr>
              );
            })}
            </tbody>
          </table>
            </div>
          </div>

          {isLastPage && (
            <div data-sheet-footer className="shrink-0">
              <div className="grid grid-cols-12 gap-4 text-xs mt-2">
                <div className="col-span-7">
                  <div className="font-bold underline mb-1.5 text-[13px]">BOC OFFICIALS</div>
                  <table className="w-full text-[11.5px] border-none border-collapse">
                    <thead>
                      <tr>
                        <th className="w-6"></th>
                        <th className="officials-name-col text-left pb-1 font-bold">NAME</th>
                        <th className="text-left pb-1 font-bold">DESIGNATION</th>
                        <th className="text-left pb-1 font-bold">SIGNATURE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formData.committee.map((member, idx) => (
                        <tr key={idx} style={{ height: '24px' }}>
                          <td className="align-middle font-bold">{idx + 1}</td>
                          <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                          <td className="align-middle font-bold pr-2">{member.designation}</td>
                          <td className="align-middle text-slate-700 font-normal">..........................</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="col-span-5 space-y-1.5 text-[12px] font-bold pl-4 border-l border-slate-200">
                  <div>Received ................originals & duplicates of the above tender.</div>
                  <div className="pt-1">Name        :..............................</div>
                  <div>Designation :..............................</div>
                  <div>Signature   :..............................</div>
                </div>
              </div>

              <div className="text-right text-xs font-bold text-slate-700 mt-2">
                {formData.footerText || 'WPSII'}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (isLotWise) {
      const perPage = 4;
      const pageBidders = (formData.bidders || []).slice(pageIdx * perPage, (pageIdx + 1) * perPage);
      const displayCount = perPage; // always draw 4 bidder blocks
      const lotsCount = formData.lotCount || 6;

      return (
        <div className="flex flex-col justify-between flex-1 h-full">
          <div className="flex-1 min-h-0">
            {isFirstPage ? (
              <div data-sheet-header className="shrink-0">
                <div className="text-center font-bold text-[17px] mb-2 text-slate-900">
                  {formData.companyHeading && formData.companyHeading.trim()
                    ? formData.companyHeading.trim()
                    : 'Electricity Distribution Lanka (Private) Limited'}
                </div>
                <div className="mb-2 space-y-1 text-[13px] leading-[1.15]">
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">TENDER NUMBER</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <span className="font-bold flex-1" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formData.tenderNumber || '[Tender No]'}</span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">DISCRIPTION OF THE TENDER</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <span data-sheet-desc data-base-pt="10" className="font-bold flex-1 leading-[1.15]" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {formData.sheetDescription !== undefined && formData.sheetDescription !== null
                        ? formData.sheetDescription
                        : (formData.defaultSheetDescription || formData.tenderDescription || '[Tender Description]')}
                    </span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">DATE & TIME OF THE OPENING</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <OpeningDateTimeValue
                      date={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                      time={formData.openingTime}
                      timePlaceholder="10.00A.M"
                      className="font-bold flex-1"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div data-sheet-header className="mb-3 pb-2 border-b border-black text-[12px] flex items-center justify-between shrink-0">
                <div>
                  <span className="font-bold">TENDER NUMBER: </span>
                  <span>{formData.tenderNumber}</span>
                  <span className="mx-2">|</span>
                  <span className="font-bold">DISCRIPTION: </span>
                  <span className="italic">{formData.sheetDescription || formData.tenderDescription}</span>
                </div>
                <span className="font-bold italic">Page {pageIdx + 1} of {total} (Continuation)</span>
              </div>
            )}

            <div className="mb-2">
              <table
                className="w-full text-[9px] leading-tight"
                style={{ tableLayout: 'fixed', width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}
              >
                <thead>
                  <tr style={{ height: '22px' }}>
                    <th rowSpan={2} style={{ width: '5.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">OFFER<br />NO</th>
                    <th rowSpan={2} style={{ width: '18.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">NAME & ADDRESS OF THE BIDDER</th>
                    <th rowSpan={2} style={{ width: '6.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">DUPLICATE<br />RECEIVED</th>
                    <th colSpan={3} style={{ width: '23.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">BID PRICES</th>
                    <th colSpan={4} style={{ width: '31.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                      {formData.bidSecurityAmount && formData.bidSecurityAmount.trim()
                        ? `VALUE OF THE BID SECURITY ${formatAmount(formData.bidSecurityAmount.trim())}`
                        : 'VALUE OF THE BID SECURITY'}
                    </th>

                    <th rowSpan={2} style={{ width: '11.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">REMAKS</th>
                  </tr>
                  <tr style={{ height: '22px' }}>
                    <th style={{ width: '3.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Lot<br />No.</th>
                    <th style={{ width: '10.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Price<br />(Excluding VAT)</th>
                    <th style={{ width: '10.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Price<br />(Including VAT)</th>
                    <th style={{ width: '6.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">BANK / PIV</th>
                    <th style={{ width: '8.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Branch</th>
                    <th style={{ width: '8.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">BOND NO:</th>
                    <th style={{ width: '8.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">BID BOND<br />EXPIRED ON</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: displayCount }).map((_, bIdx) => {
                    const bidder = pageBidders[bIdx];

                    const serialNum = (pageIdx * perPage) + bIdx + 1;
                    const globalRowIdx = (pageIdx * perPage) + bIdx;

                    const offerNo = bidder?.offerNo || (bidder ? `${serialNum}` : '');
                    const bidderName = bidder?.nameAndAddress || bidder?.bidderNameAddress || bidder?.name || '';
                    const dupReceived = bidder ? getBidderFieldValue(bidder, 'duplicateReceived') : '';
                    const remarks = bidder ? getBidderFieldValue(bidder, 'remarks') : '';

                    const bidderLots = getBidderLots(bidder || {}, lotsCount); // safe for blank rows
                    const bLotsCount = bidderLots.length;

                    return bidderLots.map((lot, lIdx) => {
                      const isFirstLot = lIdx === 0;
                      return (
                        <tr key={`${bIdx}-${lIdx}`} style={{ height: '18px' }} className="group">
                          {isFirstLot && (
                            <>
                              <td rowSpan={bLotsCount} className="p-1 text-center align-middle font-bold text-[10px] relative" style={{ border: '1px solid #000' }}>
                                {bidder && renderRowHoverActions(globalRowIdx)}
                                {offerNo}
                              </td>
                              <td rowSpan={bLotsCount} className="sheet-cell-data p-1 text-center align-middle font-normal text-[9.5px] leading-tight whitespace-pre-line" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                {bidderName}
                              </td>
                              <td rowSpan={bLotsCount} className="sheet-cell-data p-1 text-center align-middle font-normal text-[9.5px]" style={{ border: '1px solid #000' }}>
                                {dupReceived}
                              </td>
                            </>
                          )}
                          <td className="sheet-cell-data p-0.5 text-center align-middle font-bold text-[9px]" style={{ border: '1px solid #000' }}>{lot.lotNo}</td>
                          <td className="sheet-cell-data p-0.5 text-center align-middle text-[9px]" style={{ border: '1px solid #000' }}>{lot.priceExclVat ? formatAmount(lot.priceExclVat) : ''}</td>
                          <td className="sheet-cell-data p-0.5 text-center align-middle text-[9px]" style={{ border: '1px solid #000' }}>{lot.priceInclVat ? formatAmount(lot.priceInclVat) : ''}</td>
                          <td className="sheet-cell-data p-0.5 text-center align-middle text-[9px]" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formatBondTypeDisplay(lot.bondType, lot.bank)}</td>
                          <td className="sheet-cell-data p-0.5 text-center align-middle text-[9px]" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{lot.bondType === 'piv' ? '' : (lot.branch || '')}</td>
                          <td className="sheet-cell-data p-0.5 text-center align-middle text-[9px]" style={{ border: '1px solid #000' }}>{lot.bondNo || ''}</td>
                          <td className="sheet-cell-data p-0.5 text-center align-middle text-[9px]" style={{ border: '1px solid #000' }}>{formatLotDateDot(lot.bidBondExpiredOn)}</td>
                          {isFirstLot && (
                            <>
                              <td rowSpan={bLotsCount} className="sheet-cell-data p-1 text-center align-middle font-normal text-[9.5px]" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{remarks}</td>
                            </>
                          )}
                        </tr>
                      );
                    });
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {isLastPage && (
            <div data-sheet-footer className="shrink-0">
              <div className="flex items-start justify-between gap-6 pt-1 text-[11px]">
                <div className="w-[58%]">
                  <div className="font-bold underline text-[12.5px] mb-1.5 tracking-wide">BOC OFFICIALS</div>
                  <table className="w-full border-none border-collapse text-[10.5px]">
                    <thead>
                      <tr className="text-left font-bold">
                        <th className="w-5 pb-1"></th>
                        <th className="w-44 pb-1">NAME</th>
                        <th className="w-36 pb-1">DESIGNATION</th>
                        <th className="pb-1">SIGNATURE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formData.committee.slice(0, 5).map((member, idx) => (
                        <tr key={idx} style={{ height: '20px' }}>
                          <td className="align-middle font-bold">{idx + 1}</td>
                          <td className="align-middle font-bold pr-2">{member.name}</td>
                          <td className="align-middle font-bold pr-2">{member.designation}</td>
                          <td className="align-middle text-slate-700 font-normal">..........................</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="w-[40%] space-y-1 text-[10.5px] font-bold pt-1">
                  <div>Received ................originals & duplicates of the above tender.</div>
                  <div className="pt-0.5">Name        :..............................</div>
                  <div>Designation :..............................</div>
                  <div>Signature   :..............................</div>
                </div>
              </div>

              <div className="mt-1 text-right font-bold text-[11px] text-slate-800">
                {formData.footerText || 'WPSII'}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (isBoltsNuts) {
      const pageBidders = (formData.bidders || []).slice(pageIdx * 3, (pageIdx + 1) * 3);
      const boltsDisplayCount = Math.max(3, pageBidders.length);
      const displayCount = boltsDisplayCount;

      const itemsList =
          formData.items && formData.items.length > 0
              ? formData.items
              : createDefaultBoltsItems();
      const itemsCount = itemsList.length;
      const totalBodyRows = Math.max(1, displayCount) * itemsCount;
      const bodyFontSize = totalBodyRows > 14 ? '9px' : totalBodyRows > 10 ? '10px' : '10.5px';
      const rawCols =
        formData.boltsConfig?.columns && formData.boltsConfig.columns.length > 0
          ? formData.boltsConfig.columns
          : DEFAULT_BOLTS_COLUMNS;
      const visibleCols = normalizeBoltsColumnWidths(rawCols);
      const bidSecCols = visibleCols.filter((c) => c.group === 'bid_security');
      const firstBidSecIdx = visibleCols.findIndex((c) => c.group === 'bid_security');
      const bidSecAmt = formatAmount(formData.bidSecurityAmount || 'Rs.95,000.00');
      const descVal =
        formData.sheetDescription && formData.sheetDescription.trim()
          ? formData.sheetDescription
          : formData.tenderDescription || 'Supply & Delivery of Bolts & Nuts';
      const openDateStr = formData.openingDateFormatted || formatDotDate(formData.openingDate);
      const openTimeStr = formData.openingTime ?? '';

      const isColMerged = (col: BoltsColumnDef) => {
        if (col.key === 'offer_no' || col.key === 'bidder_name_address') return true;
        return col.mergeRows !== undefined ? Boolean(col.mergeRows) : Boolean(formData.mergeSecurityColumns);
      };

      const renderBidderNameLines = (rawName: string) => {
        const trimmed = String(rawName || '').trim();
        if (!trimmed) return null;
        const lines = trimmed.split(/\r?\n/);
        const firstLine = lines[0] || '';
        const restLines = lines.slice(1).join('\n');
        return (
          <div className="text-center leading-[1.12]">
            <div className="font-bold">{firstLine}</div>
            {restLines && <div className="font-normal whitespace-pre-wrap">{restLines}</div>}
          </div>
        );
      };

      const renderItemDisplay = (item: ItemRow) => {
        const desc = (item.description || '').trim();
        const codeDisp = item.plCode ? (item.plCodeDisplay || formatPlCodeDisplay(item.plCode)) : (item.plCodeDisplay || '');
        if (formData.showPlCode && codeDisp) {
          return desc && !desc.startsWith(codeDisp) ? `${codeDisp} - ${desc}` : (desc || codeDisp);
        }
        return desc || codeDisp;
      };

      return (
        <div className="flex flex-col justify-between flex-1 h-full">
          <div className="flex-1 min-h-0">
            {isFirstPage && (
              <div data-sheet-header className="shrink-0 mb-[3mm]">
                <div className="text-center font-bold text-[15px] mb-1.5 text-slate-900">
                  {formData.companyHeading && formData.companyHeading.trim()
                    ? formData.companyHeading.trim()
                    : 'Electricity Distribution Lanka (Private) Limited'}
                </div>
                <div className="space-y-0.5 text-[11px] leading-[1.15]">
                  <div className={`flex items-start ${isFieldFlashing('tenderNumber') ? 'ring-2 ring-amber-400 bg-amber-50/70 rounded px-1' : ''}`}>
                    <span className="w-48 shrink-0 font-normal whitespace-nowrap">Tender No</span>
                    <span className="w-4 shrink-0 text-center font-normal">:</span>
                    <span className="flex-1 font-normal" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {formData.tenderNumber || '[Tender No]'}
                    </span>
                  </div>
                  <div className={`flex items-start ${isFieldFlashing('tenderDescription') ? 'ring-2 ring-amber-400 bg-amber-50/70 rounded px-1' : ''}`}>
                    <span className="w-48 shrink-0 font-normal whitespace-nowrap">Description of the Tender</span>
                    <span className="w-4 shrink-0 text-center font-normal">:</span>
                    <span data-sheet-desc data-base-pt="10" className="flex-1 font-normal leading-[1.15]" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {descVal}
                    </span>
                  </div>
                  <div className={`flex items-start ${(isFieldFlashing('openingDate') || isFieldFlashing('openingTime')) ? 'ring-2 ring-amber-400 bg-amber-50/70 rounded px-1' : ''}`}>
                    <span className="w-48 shrink-0 font-normal whitespace-nowrap">Date &amp; Time of the Opening</span>
                    <span className="w-4 shrink-0 text-center font-normal">:</span>
                    <OpeningDateTimeValue
                      date={openDateStr}
                      time={openTimeStr}
                      timePlaceholder="10.00am"
                      className="flex-1 font-normal"
                    />
                  </div>
                </div>
              </div>
            )}

            <table
              data-sheet-table
              className="bolts-nuts-table w-full border-collapse"
              style={{ tableLayout: 'fixed', fontSize: bodyFontSize, border: '1.5px solid #000' }}
            >
              <colgroup>
                {visibleCols.map((col) => (
                  <col key={col.id} style={{ width: `${col.widthPct.toFixed(4)}%` }} />
                ))}
              </colgroup>
              <thead data-sheet-table-head>
                <tr style={{ backgroundColor: '#ffffff' }}>
                  {visibleCols.map((col, cIdx) => {
                    if (col.group === 'bid_security') {
                      if (cIdx === firstBidSecIdx) {
                        return (
                          <th
                            key="bid_security_group"
                            colSpan={bidSecCols.length}
                            className={isFieldFlashing('bidSecurityAmount') ? 'bg-amber-100' : ''}
                            style={{
                              border: '1px solid #000',
                              borderTop: '1.5px solid #000',
                              padding: '1px 2px',
                              fontSize: '7.5pt',
                              lineHeight: 1.1,
                              overflow: 'visible',
                              wordBreak: 'normal',
                              overflowWrap: 'normal',
                              hyphens: 'none',
                              fontWeight: 700,
                              textAlign: 'center',
                              verticalAlign: 'middle'
                            }}
                          >
                            Value of the Bid Security {bidSecAmt}
                          </th>
                        );
                      }
                      return null;
                    }
                    return (
                      <th
                        key={col.id}
                        rowSpan={bidSecCols.length > 0 ? 2 : 1}
                        style={{
                          border: '1px solid #000',
                          borderTop: '1.5px solid #000',
                          borderBottom: '1.5px solid #000',
                          borderLeft: cIdx === 0 ? '1.5px solid #000' : '1px solid #000',
                          borderRight: cIdx === visibleCols.length - 1 ? '1.5px solid #000' : '1px solid #000',
                          padding: '1px 2px',
                          fontSize: col.widthPct <= 5 ? '7pt' : '7.5pt',
                          lineHeight: 1.1,
                          overflow: 'visible',
                          wordBreak: 'normal',
                          overflowWrap: 'normal',
                          hyphens: 'none',
                          fontWeight: 700,
                          textAlign: 'center',
                          verticalAlign: 'middle'
                        }}
                      >
                        {col.label}
                      </th>
                    );
                  })}
                </tr>
                {bidSecCols.length > 0 && (
                  <tr style={{ backgroundColor: '#ffffff' }}>
                    {bidSecCols.map((col) => (
                      <th
                        key={col.id}
                        style={{
                          border: '1px solid #000',
                          borderBottom: '1.5px solid #000',
                          padding: '1px 2px',
                          fontSize: col.widthPct <= 5 ? '7pt' : '7.5pt',
                          lineHeight: 1.1,
                          overflow: 'visible',
                          wordBreak: 'normal',
                          overflowWrap: 'normal',
                          hyphens: 'none',
                          fontWeight: 700,
                          textAlign: 'center',
                          verticalAlign: 'middle'
                        }}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                )}
              </thead>
              <tbody>
              {Array.from({ length: boltsDisplayCount }).map((_, pBIdx) => {
                const bidder = pageBidders[pBIdx] || null;
                const globalIdx = pageIdx * 3 + pBIdx;
                const bidderName = bidder ? getBidderFieldValue(bidder, 'bidderNameAddress') : '';
                const itemValues = Array.isArray(bidder?.itemValues) ? bidder.itemValues : [];
                const hasItemPricing = itemValues.some(
                    (iv: any) =>
                        iv &&
                        Object.values(iv).some(
                            (v) => typeof v !== 'boolean' && String(v ?? '').trim() !== ''
                        )
                );
                const hasAnyData = Boolean(bidder && (bidderHasData(bidder) || hasItemPricing));
                const offerNo =
                    bidder?.offerNo !== undefined && bidder?.offerNo !== ''
                        ? String(bidder.offerNo)
                        : hasAnyData
                            ? `${globalIdx + 1}`
                            : '';

                  const getBidderLevelVal = (colKey: string) => {
                    if (!bidder) return '';
                    switch (colKey) {
                      case 'bank_piv':
                        return getBidderFieldValue(bidder, 'bankPiv')
                            .replace(/^Bank\s*[-–—:]\s*/i, '');
                      case 'bond_no':
                        return getBidderFieldValue(bidder, 'bondNo');
                      case 'bid_bond_expired_on':
                        return formatBidBondExpiryForPrint(getBidderFieldValue(bidder, 'bidBondExpiredDate'));

                      case 'remarks':
                        return getBidderFieldValue(bidder, 'remarks');
                      default:
                        return String(bidder?.customValues?.[colKey] || '');
                    }
                  };

                  return itemsList.map((item, rIdx) => {
                    const isFirstRow = rIdx === 0;
                    const isLastRow = rIdx === itemsCount - 1;
                    const fin = computeBoltsRowFinancials(item, itemValues[rIdx]);
                    const rowTopBorder = isFirstRow ? '1.5px solid #000' : '0.75px solid #000';
                    const rowBottomBorder = isLastRow ? '1.5px solid #000' : '0.75px solid #000';

                    return (
                      <tr
                        key={`${globalIdx}-${rIdx}`}
                        className="group relative"
                        style={{ height: 'var(--sheet-row-h, 10mm)' }}
                      >
                        {visibleCols.map((col, cIdx) => {
                          const leftBorder = cIdx === 0 ? '1.5px solid #000' : '0.75px solid #000';
                          const rightBorder = cIdx === visibleCols.length - 1 ? '1.5px solid #000' : '0.75px solid #000';
                          const merged = isColMerged(col);

                          if (col.key === 'offer_no') {
                            if (!isFirstRow) return null;
                            return (
                              <td
                                key={col.id}
                                rowSpan={itemsCount}
                                className="sheet-cell-data"
                                style={{
                                  borderTop: '1.5px solid #000',
                                  borderBottom: '1.5px solid #000',
                                  borderLeft: leftBorder,
                                  borderRight: rightBorder,
                                  padding: '2px',
                                  fontWeight: 700,
                                  position: 'relative',
                                  textAlign: 'center',
                                  verticalAlign: 'middle'
                                }}
                              >
                                {offerNo}
                                {bidder && renderRowHoverActions(globalIdx)}
                              </td>
                            );
                          }

                          if (col.key === 'bidder_name_address') {
                            if (!isFirstRow) return null;
                            return (
                              <td
                                key={col.id}
                                rowSpan={itemsCount}
                                className="sheet-cell-data"
                                style={{
                                  borderTop: '1.5px solid #000',
                                  borderBottom: '1.5px solid #000',
                                  borderLeft: leftBorder,
                                  borderRight: rightBorder,
                                  padding: '2px 4px',
                                  textAlign: 'center',
                                  verticalAlign: 'middle'
                                }}
                              >
                                {renderBidderNameLines(bidderName)}
                              </td>
                            );
                          }

                          const isBidderLevelCol =
                            ['bank_piv', 'bond_no', 'bid_bond_expired_on', 'remarks'].includes(col.key) ||
                            Boolean(col.isCustom);

                          if (isBidderLevelCol && merged) {
                            if (!isFirstRow) return null;
                            return (
                              <td
                                key={col.id}
                                rowSpan={itemsCount}
                                className="sheet-cell-data"
                                style={{
                                  borderTop: '1.5px solid #000',
                                  borderBottom: '1.5px solid #000',
                                  borderLeft: leftBorder,
                                  borderRight: rightBorder,
                                  padding: col.key === 'remarks' ? '2px 4px' : '2px',
                                  textAlign: 'center',
                                  verticalAlign: 'middle'
                                }}
                              >
                                {getBidderLevelVal(col.key)}
                              </td>
                            );
                          }

                          if (col.key === 'item_name') {
                            return (
                              <td
                                key={col.id}
                                className="sheet-cell-data"
                                style={{
                                  borderTop: rowTopBorder,
                                  borderBottom: rowBottomBorder,
                                  borderLeft: leftBorder,
                                  borderRight: rightBorder,
                                  padding: '2px 4px',
                                  textAlign: 'center',
                                  verticalAlign: 'middle',
                                  lineHeight: 1.15
                                }}
                              >
                                {hasAnyData ? renderItemDisplay(item) : ''}
                              </td>
                            );
                          }

                          if (col.key === 'total_qty') {
                            return (
                              <td
                                key={col.id}
                                className="sheet-cell-data"
                                style={{
                                  borderTop: rowTopBorder,
                                  borderBottom: rowBottomBorder,
                                  borderLeft: leftBorder,
                                  borderRight: rightBorder,
                                  padding: '2px',
                                  fontWeight: 700,
                                  textAlign: 'center',
                                  verticalAlign: 'middle'
                                }}
                              >
                                {hasAnyData ? formatBoltsQuantity(item.qty) : ''}
                              </td>
                            );
                          }

                          if (col.key === 'make_model') {
                            return (
                              <td
                                key={col.id}
                                className="sheet-cell-data"
                                style={{
                                  borderTop: rowTopBorder,
                                  borderBottom: rowBottomBorder,
                                  borderLeft: leftBorder,
                                  borderRight: rightBorder,
                                  padding: '2px',
                                  textAlign: 'center',
                                  verticalAlign: 'middle'
                                }}
                              >
                                {fin.makeModel}
                              </td>
                            );
                          }

                          if (
                            col.key === 'unit_price_excl_vat' ||
                            col.key === 'total_amount_excl_vat' ||
                            col.key === 'total_vat_component' ||
                            col.key === 'total_amount_incl_vat'
                          ) {
                            const moneyVal =
                              col.key === 'unit_price_excl_vat'
                                ? fin.unitPriceExcl
                                : col.key === 'total_amount_excl_vat'
                                ? fin.totalExcl
                                : col.key === 'total_vat_component'
                                ? fin.totalVat
                                : fin.totalIncl;
                            return (
                              <td
                                key={col.id}
                                className="sheet-cell-data"
                                style={{
                                  borderTop: rowTopBorder,
                                  borderBottom: rowBottomBorder,
                                  borderLeft: leftBorder,
                                  borderRight: rightBorder,
                                  padding: '2px 4px',
                                  textAlign: 'center',
                                  verticalAlign: 'middle'
                                }}
                              >
                                {moneyVal}
                              </td>
                            );
                          }

                          return (
                            <td
                              key={col.id}
                              className="sheet-cell-data"
                              style={{
                                borderTop: rowTopBorder,
                                borderBottom: rowBottomBorder,
                                borderLeft: leftBorder,
                                borderRight: rightBorder,
                                padding: col.key === 'remarks' ? '2px 4px' : '2px',
                                textAlign: 'center',
                                verticalAlign: 'middle'
                              }}
                            >
                              {getBidderLevelVal(col.key)}

                            </td>
                          );
                        })}
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </div>

          {isLastPage && (
            <div data-sheet-footer className="shrink-0 pt-2" style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
              <div className="grid grid-cols-12 gap-4 items-start">
                <div className="col-span-7 space-y-1">
                  <div className="font-bold text-[12px]">
                    <span className="underline underline-offset-4">BOC OFFICIALS</span>
                  </div>
                  <table className="w-full border-none border-collapse text-[11px]">
                    <thead>
                      <tr>
                        <th className="w-5"></th>
                        <th className="officials-name-col text-left pb-0.5 font-bold">NAME</th>
                        <th className="text-left pb-0.5 font-bold">Designation</th>
                        <th className="text-left pb-0.5 font-bold">SIGNATURE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formData.committee.map((member, idx) => (
                        <tr key={idx} style={{ height: '18px' }}>
                          <td className="align-middle font-bold">{idx + 1}</td>
                          <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                          <td className="align-middle font-bold pr-2">{member.designation}</td>
                          <td className="align-middle text-slate-700 font-normal">..........................</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="col-span-5 space-y-1 text-[11.5px] font-bold pl-3 text-left">
                  <div>Received..............Originals &amp;............... Duplicates of the above Tender.</div>
                  <div className="pt-0.5">Name        :............................................</div>
                  <div>Designation :............................................</div>
                  <div>Signature   :............................................</div>
                </div>
              </div>

              <div className="text-right text-[10.5px] font-bold text-slate-700 mt-1">
                {formData.footerText || 'WPSII'}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (isItEquipment) {
      const pageStart = pageIdx * IT_BIDDERS_PER_PAGE;
      const pageBidders = (formData.bidders || []).slice(pageStart, pageStart + IT_BIDDERS_PER_PAGE);

// Fill the rest of the page with blank bidders
      const paddedBidders = Array.from({ length: IT_BIDDERS_PER_PAGE }, (_, i) =>
              pageBidders[i] || {
                id: `blank-${pageIdx}-${i}`,
                items: [{ id: `blank-item-${pageIdx}-${i}`, description: '', qty: '', unit: 'Nos' }]
              }
      );
      const rawDesc =
        formData.sheetDescription && formData.sheetDescription.trim()
          ? formData.sheetDescription
          : formData.tenderDescription || '';
      const descVal = rawDesc ? buildSheetDescription(rawDesc) : '';
      const openDateStr = formData.openingDateFormatted || formatDotDate(formData.openingDate);
      const openTimeStr = formData.openingTime ?? '';

      const allCols = resolveMultiItemColumns(formData.itConfig);
      const visibleCols = allCols.filter((c) => c && c.visible !== false);
      const colFieldNameMap: Record<string, string> = {
        bidder_name_address: 'name',
        description: 'description',
        qty: 'qty',
        make_model: 'makeModel',
        unit_price_no_vat: 'unitPrice',
        total_price_no_vat: 'totalExcl',
        total_vat: 'totalVat',
        total_price_with_vat: 'totalIncl',
        remarks: 'remarks'
      };
      const isCellHighlighted = (key: string) => activeField === key || isFieldFlashing(key);

      const builtRows = buildItemRows(paddedBidders, {
        defaultItem: { description: '', qty: '', unit: 'Nos' },
        padItem: { description: '', qty: '', unit: 'Nos' },
        padToMinRows: 5
      });

      return (
        <div className="flex flex-col justify-between flex-1 h-full bg-white">
          <div data-sheet-header className="shrink-0">
            <div className="text-center font-bold text-[17px] mb-1.5 text-black tracking-wide">
              {formData.companyHeading && formData.companyHeading.trim()
                ? formData.companyHeading.trim()
                : 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED'}
            </div>

            <div className="mb-2 space-y-0.5 text-[13.5px] leading-[1.15] text-black">
              <div className="flex items-start">
                <span className="w-60 shrink-0 font-normal">TENDER NUMBER</span>
                <span className="w-4 shrink-0 text-center font-normal">:</span>
                <span className="font-bold flex-1">{formData.tenderNumber || ''}</span>
              </div>
              <div className="flex items-start">
                <span className="w-60 shrink-0 font-normal">DISCRIPTION OF THE TENDER</span>
                <span className="w-4 shrink-0 text-center font-normal">:</span>
                <span
                  data-sheet-desc
                  data-base-pt="10.5"
                  className="font-bold flex-1"
                  style={{ lineHeight: 1.15, overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                >
                  {descVal}
                </span>
              </div>
              <div className="flex items-center">
                <span className="w-60 shrink-0 font-normal">DATE &amp; TIME OF THE OPENING</span>
                <span className="w-4 shrink-0 text-center font-normal">:</span>
                <OpeningDateTimeValue
                  date={openDateStr}
                  time={openTimeStr}
                  timePlaceholder="10.00 A.M."
                  className="font-bold flex-1"
                />
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0">
            <table
              data-sheet-table
              className="it-equipment-table w-full border-collapse"
              style={{ tableLayout: 'fixed', border: '1.5px solid #000' }}
            >
              <colgroup>
                {visibleCols.map((col) => (
                  <col key={col.id} style={{ width: `${col.widthPct}%` }} />
                ))}
              </colgroup>
              <thead data-sheet-table-head>
                <tr style={{ height: '40px', backgroundColor: '#ffffff' }}>
                  {visibleCols.map((col, cIdx) => (
                    <th
                      key={col.id}
                      style={{
                        border: '0.75px solid #000',
                        borderTop: '1.5px solid #000',
                        borderBottom: '1.5px solid #000',
                        borderLeft: cIdx === 0 ? '1.5px solid #000' : '0.75px solid #000',
                        borderRight: cIdx === visibleCols.length - 1 ? '1.5px solid #000' : '0.75px solid #000',
                        fontSize: '9pt',
                        fontWeight: 700,
                        padding: '3px'
                      }}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {builtRows.map((row) => {
                  const bidder = row.bidder;
                  const item = row.item;
                  const rIdx = row.itemIndex;
                  const isFirstRow = row.isFirstOfBlock;
                  const isLastRow = row.isLastOfBlock;
                  const blockRowCount = row.blockSize;
                  const globalIdx = pageStart + row.bidderIndex;
                  const remarks = row.cells.remarks || '';
                  const { companyName, addressLines, combined } = resolveItBidderNameAddressLines(bidder);
                  const fin = row.financials;

                  return (
                      <tr
                        key={`${bidder?.id || bidder?.bidderId || globalIdx}_${item.id || rIdx}`}
                        className={isFirstRow ? 'group relative' : undefined}
                        style={{ height: 'var(--sheet-row-h, 74px)' }}
                      >
                        {visibleCols.map((col, cIdx) => {
                          const isLeftEdge = cIdx === 0;
                          const isRightEdge = cIdx === visibleCols.length - 1;

                          if (col.mergeRows) {
                            if (!isFirstRow) return null;
                            const mergedBorderStyle: React.CSSProperties = {
                              borderTop: '1.5px solid #000',
                              borderBottom: '1.5px solid #000',
                              borderLeft: isLeftEdge ? '1.5px solid #000' : '0.75px solid #000',
                              borderRight: isRightEdge ? '1.5px solid #000' : '0.75px solid #000',
                              position: 'relative'
                            };

                            if (col.key === 'bidder_name_address') {
                              const fKey = `bidder-${globalIdx}-name`;
                              return (
                                <td
                                  key={col.id}
                                  rowSpan={blockRowCount}
                                  data-field={fKey}
                                  className={`sheet-cell-data ${isCellHighlighted(fKey) ? 'bg-amber-100/90 outline outline-2 outline-amber-400' : ''}`}
                                  style={{
                                    ...mergedBorderStyle,
                                    padding: '4px 5px',
                                    fontSize: '9pt',
                                    verticalAlign: 'middle',
                                    textAlign: 'center',
                                    whiteSpace: 'pre-wrap'
                                  }}
                                >
                                  <div
                                    data-shrink-bidder-cell
                                    data-base-pt="9"
                                    data-min-pt="6.5"
                                    style={{ lineHeight: 1.15, wordBreak: 'normal', overflowWrap: 'break-word', textAlign: 'center' }}
                                  >
                                    {companyName ? <div className="font-bold">{companyName}</div> : null}
                                    {addressLines.length > 0 ? <div>{addressLines.join('\n')}</div> : null}
                                    {!companyName && !addressLines.length && combined ? <div>{combined}</div> : null}
                                  </div>
                                  {bidder && row.bidderIndex < pageBidders.length && renderRowHoverActions(globalIdx)}
                                </td>
                              );
                            }

                            if (col.key === 'remarks') {
                              const fKey = `bidder-${globalIdx}-remarks`;
                              return (
                                <td
                                  key={col.id}
                                  rowSpan={blockRowCount}
                                  data-field={fKey}
                                  className={`sheet-cell-data ${isCellHighlighted(fKey) ? 'bg-amber-100/90 outline outline-2 outline-amber-400' : ''}`}
                                  style={{
                                    ...mergedBorderStyle,
                                    padding: '4px 5px',
                                    fontSize: '8pt',
                                    verticalAlign: 'middle',
                                    textAlign: 'center',
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'normal',
                                    overflowWrap: 'break-word'
                                  }}
                                >
                                  {remarks}
                                </td>
                              );
                            }

                            const customMergedKey = `bidder-${globalIdx}-${col.key}`;
                            const customMergedVal = String(row.cells[col.key] || '');
                            return (
                              <td
                                key={col.id}
                                rowSpan={blockRowCount}
                                data-field={customMergedKey}
                                className={`sheet-cell-data ${isCellHighlighted(customMergedKey) ? 'bg-amber-100/90 outline outline-2 outline-amber-400' : ''}`}
                                style={{
                                  ...mergedBorderStyle,
                                  padding: '4px 5px',
                                  fontSize: '8pt',
                                  verticalAlign: 'middle',
                                  textAlign: 'center',
                                  whiteSpace: 'pre-wrap'
                                }}
                              >
                                {customMergedVal}
                              </td>
                            );
                          }

                          // Item-level cell (1 per item row)
                          const itemBorderStyle: React.CSSProperties = {
                            borderTop: isFirstRow ? '1.5px solid #000' : '0.75px solid #000',
                            borderBottom: isLastRow ? '1.5px solid #000' : '0.75px solid #000',
                            borderLeft: isLeftEdge ? '1.5px solid #000' : '0.75px solid #000',
                            borderRight: isRightEdge ? '1.5px solid #000' : '0.75px solid #000'
                          };
                          const fieldCol = colFieldNameMap[col.key] || col.key;
                          const fKey = `bidder-${globalIdx}-item-${rIdx}-${fieldCol}`;
                          const hlCls = isCellHighlighted(fKey)
                            ? 'bg-amber-100/90 outline outline-2 outline-amber-400'
                            : '';

                          if (col.key === 'bidder_name_address') {
                            return (
                              <td
                                key={col.id}
                                data-field={fKey}
                                className={`sheet-cell-data ${hlCls}`}
                                style={{
                                  ...itemBorderStyle,
                                  padding: '4px 5px',
                                  fontSize: '9pt',
                                  verticalAlign: 'middle',
                                  textAlign: 'center',
                                  whiteSpace: 'pre-wrap',
                                  position: 'relative'
                                }}
                              >
                                {isFirstRow && (
                                  <>
                                    {companyName ? <div className="font-bold">{companyName}</div> : null}
                                    {addressLines.length > 0 ? <div>{addressLines.join('\n')}</div> : null}
                                    {bidder && row.bidderIndex < pageBidders.length && renderRowHoverActions(globalIdx)}
                                  </>
                                )}
                              </td>
                            );
                          }

                          if (col.key === 'description') {
                            return (
                              <td
                                key={col.id}
                                data-field={fKey}
                                className={`sheet-cell-data ${hlCls}`}
                                style={{
                                  ...itemBorderStyle,
                                  padding: '3px 5px',
                                  fontSize: '8.5pt',
                                  verticalAlign: 'middle',
                                  textAlign: 'center'
                                }}
                              >
                                <div
                                  data-shrink-cell
                                  data-base-pt="8.5"
                                  data-min-pt="6.5"
                                  data-max-lines="3"
                                  style={{
                                    lineHeight: 1.15,
                                    wordBreak: 'normal',
                                    overflowWrap: 'break-word',
                                    textAlign: 'center'
                                  }}
                                >
                                  {row.cells.description}
                                </div>
                              </td>
                            );
                          }

                          if (col.key === 'qty') {
                            return (
                              <td
                                key={col.id}
                                data-field={fKey}
                                className={`sheet-cell-data ${hlCls}`}
                                style={{
                                  ...itemBorderStyle,
                                  padding: '3px 2px',
                                  fontSize: '8pt',
                                  verticalAlign: 'middle',
                                  textAlign: 'center'
                                }}
                              >
                                {row.cells.qty}
                              </td>
                            );
                          }

                          if (col.key === 'make_model') {
                            return (
                              <td
                                key={col.id}
                                data-field={fKey}
                                className={`sheet-cell-data ${hlCls}`}
                                style={{
                                  ...itemBorderStyle,
                                  padding: '3px 4px',
                                  fontSize: '8pt',
                                  verticalAlign: 'middle',
                                  textAlign: 'center'
                                }}
                              >
                                {fin.makeModel}
                              </td>
                            );
                          }

                          if (
                            col.key === 'unit_price_no_vat' ||
                            col.key === 'total_price_no_vat' ||
                            col.key === 'total_vat' ||
                            col.key === 'total_price_with_vat'
                          ) {
                            const moneyText =
                              col.key === 'unit_price_no_vat'
                                ? fin.unitPrice
                                : col.key === 'total_price_no_vat'
                                  ? fin.totalExcl
                                  : col.key === 'total_vat'
                                    ? fin.totalVat
                                    : fin.totalIncl;
                            return (
                              <td
                                key={col.id}
                                data-field={fKey}
                                className={`sheet-cell-data ${hlCls}`}
                                style={{
                                  ...itemBorderStyle,
                                  padding: '3px 4px',
                                  fontSize: '8pt',
                                  verticalAlign: 'middle',
                                  textAlign: 'center'
                                }}
                              >
                                {moneyText}
                              </td>
                            );
                          }

                          if (col.key === 'remarks') {
                            const rowRemark = row.cells.remarks || '';
                            return (
                              <td
                                key={col.id}
                                data-field={fKey}
                                className={`sheet-cell-data ${hlCls}`}
                                style={{
                                  ...itemBorderStyle,
                                  padding: '3px 5px',
                                  fontSize: '8pt',
                                  verticalAlign: 'middle',
                                  textAlign: 'center',
                                  whiteSpace: 'pre-wrap'
                                }}
                              >
                                {rowRemark}
                              </td>
                            );
                          }

                          const customVal = String(row.cells[col.key] || '');
                          return (
                            <td
                              key={col.id}
                              data-field={fKey}
                              className={`sheet-cell-data ${hlCls}`}
                              style={{
                                ...itemBorderStyle,
                                padding: '3px 4px',
                                fontSize: '8pt',
                                verticalAlign: 'middle',
                                textAlign: 'center'
                              }}
                            >
                              {customVal}
                            </td>
                          );
                        })}
                      </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div data-sheet-footer className="shrink-0 pt-2 text-black">
            <div className="grid grid-cols-12 gap-4 items-start">
              <div className="col-span-7">
                <div className="font-bold text-[11.5px] mb-0.5">
                  <span className="underline underline-offset-4">BOC OFFICIALS</span>
                </div>
                <table className="w-full border-none border-collapse text-[11px]">
                  <thead>
                    <tr>
                      <th className="w-6"></th>
                      <th className="officials-name-col text-left pb-0.5 font-bold" style={{ width: '42%' }}>NAME</th>
                      <th className="text-left pb-0.5 font-bold" style={{ width: '24%' }}>DESIGNATION</th>
                      <th className="text-left pb-0.5 font-bold" style={{ width: '34%' }}>SIGNATURE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.committee.map((member, idx) => (
                      <tr key={idx} style={{ height: '18px' }}>
                        <td className="align-middle font-bold">{idx + 1}</td>
                        <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                        <td className="align-middle font-bold pr-2">{member.designation}</td>
                        <td className="align-middle font-normal">..............................</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="col-span-5 space-y-0.5 text-[11px] font-bold pl-3 pt-1">
                <div>Received.............Originals &amp; .............Duplicates of the above Tender.</div>
                <div className="pt-0.5">Name        :..............................</div>
                <div>Designation :..............................</div>
                <div>Signature   :..............................</div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (isMaterial1) {
      const perPage = isCircuitBreakers ? 4 : 3;
      const pageBidders = (formData.bidders || []).slice(pageIdx * perPage, (pageIdx + 1) * perPage);
      const displayCount = pageBidders.length;
      const itemsList = (formData.items && formData.items.length > 0)
        ? formData.items
        : [{ description: 'Wearable Medium Voltage Detectors', qty: '15', unit: 'Nos' }];
      const itemsPerBlock = itemsList.length;

      return (
        <div className="flex flex-col justify-between flex-1 h-full">
          <div className="flex-1 min-h-0">
            {isFirstPage ? (
              <div data-sheet-header className="shrink-0">
                <div className="text-center font-bold text-[17px] mb-2 text-slate-900">
                  {formData.companyHeading && formData.companyHeading.trim()
                    ? formData.companyHeading.trim()
                    : 'Electricity Distribution Lanka (Private) Limited'}
                </div>
                <div className="mb-2 space-y-1 text-[13px] leading-[1.15]">
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">TENDER NUMBER</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <span className="font-bold flex-1" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formData.tenderNumber || '[Tender No]'}</span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">DISCRIPTION OF THE TENDER</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <span data-sheet-desc data-base-pt="10" className="font-bold flex-1 leading-[1.15]" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {formData.sheetDescription !== undefined && formData.sheetDescription !== null
                        ? formData.sheetDescription
                        : (formData.defaultSheetDescription || formData.tenderDescription || '[Tender Description]')}
                    </span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">DATE & TIME OF THE OPENING</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <OpeningDateTimeValue
                      date={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                      time={formData.openingTime}
                      timePlaceholder={isCircuitBreakers ? '10.00am' : '10.00A.M.'}
                      className="font-bold flex-1"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div data-sheet-header className="mb-3 pb-2 border-b border-black text-[12px] flex items-center justify-between shrink-0">
                <div>
                  <span className="font-bold">TENDER NUMBER: </span>
                  <span>{formData.tenderNumber}</span>
                  <span className="mx-2">|</span>
                  <span className="font-bold">DISCRIPTION: </span>
                  <span className="italic">{formData.sheetDescription || formData.tenderDescription}</span>
                </div>
                <span className="font-bold italic">Page {pageIdx + 1} of {total} (Continuation)</span>
              </div>
            )}

            <div className="mb-2">
              <table
                className="w-full text-[9px] leading-tight"
                style={{ tableLayout: 'fixed', width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}
              >
                <thead>
                  <tr style={{ height: '22px' }}>
                    <th rowSpan={2} style={{ width: '4.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">OFFER<br />NO</th>
                    <th rowSpan={2} style={{ width: '16.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">NAME & ADDRESS OF<br />THE BIDDER</th>
                    <th rowSpan={2} style={{ width: '13.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Item Description</th>
                    <th rowSpan={2} style={{ width: '5.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Qty</th>
                    <th rowSpan={2} style={{ width: '7.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">UNIT PRICE<br />WITHOUT<br />VAT Rs.</th>
                    <th rowSpan={2} style={{ width: '7.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">TOTAL PRICE<br />WITHOUT<br />VAT Rs.</th>
                    <th rowSpan={2} style={{ width: '6.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">TOTAL VAT<br />Rs.</th>
                    <th rowSpan={2} style={{ width: '7.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">TOTAL PRICE<br />WITH VAT<br />Rs.</th>
                    <th colSpan={4} style={{ width: '25.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold bg-slate-50/50">VALUE OF THE BID SECURITY {formatAmount(formData.bidSecurityAmount || '20,000/-')}</th>
                    <th rowSpan={2} style={{ width: '7.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">REMAKS</th>
                  </tr>
                  <tr style={{ height: '22px' }}>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">BANK /<br />PIV</th>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">Branch</th>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">BOND<br />NO:</th>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">BID BOND<br />EXPIERED ON</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: displayCount }).map((_, bIdx) => {
                    const bidder = pageBidders[bIdx];
                    const serialNum = (pageIdx * perPage) + bIdx + 1;
                    const globalRowIdx = (pageIdx * perPage) + bIdx;
                    return (
                      <React.Fragment key={bIdx}>
                        {itemsList.map((it, iIdx) => (
                          <tr key={iIdx} style={{ height: itemsPerBlock === 1 ? 'var(--sheet-row-h, 64px)' : `calc(var(--sheet-row-h, 64px) / ${itemsPerBlock})` }} className="group">
                            {iIdx === 0 && (
                              <td rowSpan={itemsPerBlock} className="sheet-cell-data p-1 align-middle text-center font-normal relative" style={{ border: '1px solid #000' }}>
                                {renderRowHoverActions(globalRowIdx)}
                                {bidder ? serialNum : ''}
                              </td>
                            )}
                            {iIdx === 0 && (
                              <td rowSpan={itemsPerBlock} className="sheet-cell-data p-2 align-middle text-center font-normal whitespace-pre-line" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                {bidder?.nameAndAddress || bidder?.bidderNameAddress || bidder?.name || ''}
                              </td>
                            )}
                            <td className="sheet-cell-data p-2 align-middle text-center font-normal" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                              {bidder && bidderHasData(bidder) ? (it.description || getBidderFieldValue(bidder, 'itemDescription')) : ''}
                            </td>
                            <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>
                              {bidder && bidderHasData(bidder) ? (it.qty ? `${it.qty} ${it.unit || 'Nos'}`.trim() : getBidderFieldValue(bidder, 'qty')) : ''}
                            </td>
                            <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8.5px]">{bidder ? formatAmount(getBidderFieldValue(bidder, 'unitPriceWithoutVat')) : ''}</td>
                            <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8.5px]">{bidder ? formatAmount(getBidderFieldValue(bidder, 'totalPriceWithoutVat')) : ''}</td>
                            <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8.5px]">{bidder ? formatAmount(getBidderFieldValue(bidder, 'totalVat')) : ''}</td>
                            <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8.5px]">{bidder ? formatAmount(getBidderFieldValue(bidder, 'totalPriceWithVat')) : ''}</td>
                            {iIdx === 0 && (
                              <>
                                <td rowSpan={itemsPerBlock} style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'bankPiv') : ''}</td>
                                <td rowSpan={itemsPerBlock} style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'branch') : ''}</td>
                                <td rowSpan={itemsPerBlock} style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'bondNo') : ''}</td>
                                <td rowSpan={itemsPerBlock} style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? formatBidBondExpiryForPrint(getBidderFieldValue(bidder, 'bidBondExpieredOn'), formData.sheetType) : ''}</td>
                                <td rowSpan={itemsPerBlock} style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data p-1 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'remarks') : ''}</td>
                              </>
                            )}
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>




          {isLastPage && (
            <div data-sheet-footer className="shrink-0">
              <div className="grid grid-cols-12 gap-6 pt-2">
                <div className="col-span-7 space-y-2">
                  <div className="font-bold text-[13.5px]">
                    <span className="underline underline-offset-4">BOC OFFICIALS</span>
                  </div>
                  <table className="w-full border-none border-collapse text-[12.5px]">
                    <thead>
                      <tr>
                        <th className="w-6"></th>
                        <th className="officials-name-col text-left pb-1 font-bold">NAME</th>
                        <th className="text-left pb-1 font-bold">DESIGNATION</th>
                        <th className="text-left pb-1 font-bold">SIGNATURE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formData.committee.map((member, idx) => (
                        <tr key={idx} style={{ height: '24px' }}>
                          <td className="align-middle font-bold">{idx + 1}</td>
                          <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                          <td className="align-middle font-bold pr-2">{member.designation}</td>
                          <td className="align-middle text-slate-700 font-normal">..........................</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="col-span-5 space-y-1.5 text-[12.5px] font-bold pl-4 border-l border-slate-100">
                  <div>Received ................originals & duplicates of the above tender.</div>
                  <div className="pt-1">Name        :..............................</div>
                  <div>Designation :..............................</div>
                  <div>Signature   :..............................</div>
                </div>
              </div>

              <div className="text-right font-bold text-[13px] pt-2 text-slate-800">
                {formData.footerText || SHEET_FOOTER_LABEL}
              </div>
            </div>
          )}
        </div>
      );
    }


    if (isCircuitBreakers) {
      const perPage = 4;
      const pageBidders = (formData.bidders || []).slice(pageIdx * perPage, (pageIdx + 1) * perPage);
      const displayCount = Math.max(perPage, pageBidders.length);
      const itemsList = (formData.items && formData.items.length > 0)
          ? formData.items
          : [{ description: 'Moulded Case Circuit Breakers (MCCB) 1600A - 4 Pole (Without Enclosure) with Cable Extension', qty: '10', unit: 'Nos' }];
      const itemsPerBlock = itemsList.length;
      const openDateStr = formData.openingDateFormatted || formatDotDate(formData.openingDate) || '18.11.2026';
      const openTimeStr = formData.openingTime || '10.00am';
      const deliveryPlaceText = formData.deliveryPlace !== undefined
          ? formData.deliveryPlace
          : 'a) WPS II stores at Kolonnawa';

      return (
          <div className="flex flex-col justify-between flex-1 h-full bg-white text-black">
            <div className="flex-1 min-h-0">
              {isFirstPage ? (
                  <div data-sheet-header className="shrink-0">
                    <div className="text-center font-bold text-[15px] mb-1.5 tracking-wide uppercase">
                      {formData.companyHeading && formData.companyHeading.trim()
                          ? formData.companyHeading.trim()
                          : 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED'}
                    </div>
                    <div className="mb-2 space-y-0.5 text-[12px] leading-[1.2]">
                      <div className="flex items-start">
                        <span className="w-56 shrink-0 font-normal">Tender No</span>
                        <span className="w-4 shrink-0 text-center font-normal">:</span>
                        <span className="font-normal flex-1" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {formData.tenderNumber || '[Tender No]'}
                    </span>
                      </div>
                      <div className="flex items-start">
                        <span className="w-56 shrink-0 font-normal">Description of the Tender</span>
                        <span className="w-4 shrink-0 text-center font-normal">:</span>
                        <span
                            data-sheet-desc
                            data-base-pt="9.5"
                            className="font-normal flex-1 leading-[1.15]"
                            style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                        >
                      {formData.sheetDescription !== undefined && formData.sheetDescription !== null
                          ? formData.sheetDescription
                          : (formData.defaultSheetDescription || formData.tenderDescription || '[Tender Description]')}
                    </span>
                      </div>
                      <div className="flex items-start pt-1">
                        <span className="w-56 shrink-0 font-normal">Date &amp; Time of the Opening</span>
                        <span className="w-4 shrink-0 text-center font-normal">:</span>
                        <div className="flex-1 font-normal flex items-center gap-24">
                          <span>{openTimeStr}</span>
                          <span>{openDateStr}</span>
                        </div>
                      </div>
                    </div>
                  </div>
              ) : (
                  <div data-sheet-header className="mb-2 pb-1.5 border-b border-black text-[11px] flex items-center justify-between shrink-0">
                    <div>
                      <span className="font-bold">Tender No: </span>
                      <span>{formData.tenderNumber}</span>
                      <span className="mx-2">|</span>
                      <span className="font-bold">Description: </span>
                      <span className="italic">{formData.sheetDescription || formData.tenderDescription}</span>
                    </div>
                    <span className="font-bold italic">Page {pageIdx + 1} of {total} (Continuation)</span>
                  </div>
              )}

              <div className="mb-1.5">
                <table
                    className="circuit-breakers-table w-full text-[8.5pt] leading-[1.15]"
                    style={{ tableLayout: 'fixed', width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}
                >
                  <colgroup>
                    <col style={{ width: '3.2%' }} />  {/* Offer No */}
                    <col style={{ width: '19.5%' }} /> {/* Bidder's Name & Address */}
                    <col style={{ width: '17.0%' }} /> {/* Item Description */}
                    <col style={{ width: '5.5%' }} />  {/* Total Quantity (Nos) */}
                    <col style={{ width: '7.5%' }} />  {/* Part / Model No */}
                    <col style={{ width: '7.5%' }} />  {/* Unit Ex-Factory Price */}
                    <col style={{ width: '7.8%' }} />  {/* Total Ex-Factory Price */}
                    <col style={{ width: '12.5%' }} /> {/* Transport Charges */}
                    <col style={{ width: '4.2%' }} />  {/* Bank/PIV */}
                    <col style={{ width: '4.2%' }} />  {/* Bond No */}
                    <col style={{ width: '4.1%' }} />  {/* Bid Bond Expired on */}
                    <col style={{ width: '3.5%' }} />  {/* Remarks */}
                  </colgroup>
                  <thead>
                  <tr style={{ height: '20px' }}>
                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-1 text-center font-bold">
                      Offer<br />No
                    </th>
                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-1 text-center font-bold">
                      Bidder&apos;s Name &amp; Address
                    </th>
                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-1 text-center font-bold">
                      Item Description
                    </th>
                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-1 text-center font-bold">
                      Total<br />Quantity<br />(Nos)
                    </th>
                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-1 text-center font-bold">
                      Part / Model<br />No of the<br />offered item as<br />stated in the<br />catalogue
                    </th>
                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-1 text-center font-bold">
                      Unit Ex-<br />Factory Price<br />(in Bid<br />Currency),<br />Excluding<br />VAT
                    </th>
                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-1 text-center font-bold">
                      Total Ex-<br />Factory Price<br />in Bid<br />Currency, (in<br />LKR)<br />Excluding<br />VAT
                    </th>
                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-1 text-center font-bold">
                      <div>
                        Transport Charges to the<br />places of delivery stated in<br />the Bid Data Sheet , (in<br />LKR)
                      </div>
                      {deliveryPlaceText && (
                          <div className="mt-1.5 font-bold">{deliveryPlaceText}</div>
                      )}
                    </th>
                    <th colSpan={3} style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                      Value of the Bid Security {formatAmount(formData.bidSecurityAmount || 'Rs.45,000.00')}
                    </th>

                    <th rowSpan={2} style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                      Remarks
                    </th>
                  </tr>
                  <tr style={{ height: '64px' }}>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">Bank/PIV</th>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">Bond No</th>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                      Bid<br />Bond<br />Expir<br />ed on
                    </th>
                  </tr>
                  </thead>
                  <tbody>
                  {Array.from({ length: displayCount }).map((_, bIdx) => {
                    const bidder = pageBidders[bIdx] || null;
                    const globalRowIdx = (pageIdx * perPage) + bIdx;
                    const hasAnyBidderData = bidder ? bidderHasData(bidder) : false;
                    const offerNoDisplay = bidder?.offerNo
                        ? String(bidder.offerNo)
                        : (hasAnyBidderData ? String(globalRowIdx + 1) : '');

                    return (
                        <React.Fragment key={bIdx}>
                          {itemsList.map((it, iIdx) => (
                              <tr
                                  key={iIdx}
                                  style={{
                                    height: itemsPerBlock === 1
                                        ? 'var(--sheet-row-h, 76px)'
                                        : `calc(var(--sheet-row-h, 76px) / ${itemsPerBlock})`
                                  }}
                                  className="group"
                              >
                                {iIdx === 0 && (
                                    <td
                                        rowSpan={itemsPerBlock}
                                        className="sheet-cell-data p-1 align-middle text-center font-normal relative"
                                        style={{ border: '1px solid #000' }}
                                    >
                                      {bidder && renderRowHoverActions(globalRowIdx)}
                                      {offerNoDisplay}
                                    </td>
                                )}
                                {iIdx === 0 && (
                                    <td
                                        rowSpan={itemsPerBlock}
                                        className="sheet-cell-data p-1.5 align-middle text-center font-normal whitespace-pre-line"
                                        style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                                    >
                                      {bidder ? (bidder.nameAndAddress || bidder.bidderNameAddress || bidder.name || '') : ''}
                                    </td>
                                )}
                                <td
                                    className="sheet-cell-data p-1.5 align-middle text-center font-normal"
                                    style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                                >
                                  {hasAnyBidderData ? (it.description || (bidder ? getBidderFieldValue(bidder, 'itemDescription') : '')) : ''}
                                </td>
                                <td
                                    className="sheet-cell-data p-1 align-middle text-center font-normal"
                                    style={{ border: '1px solid #000' }}
                                >
                                  {hasAnyBidderData ? (it.qty || (bidder ? getBidderFieldValue(bidder, 'qty') : '')) : ''}
                                </td>
                                <td
                                    style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                                    className="sheet-cell-data p-1 text-center align-middle font-normal"
                                >
                                  {bidder ? getBidderFieldValue(bidder, 'partModelNo') : ''}
                                </td>
                                <td
                                    className="sheet-cell-data p-1 text-center align-middle font-normal"
                                    style={{ border: '1px solid #000' }}
                                >
                                  {bidder ? formatAmount(getBidderFieldValue(bidder, 'unitExFactoryPrice')) : ''}
                                </td>
                                <td
                                    className="sheet-cell-data p-1 text-center align-middle font-normal"
                                    style={{ border: '1px solid #000' }}
                                >
                                  {bidder ? formatAmount(getBidderFieldValue(bidder, 'totalExFactoryPriceLkr')) : ''}
                                </td>
                                <td
                                    className="sheet-cell-data p-1 text-center align-middle font-normal"
                                    style={{ border: '1px solid #000' }}
                                >
                                  {bidder ? formatAmount(getBidderFieldValue(bidder, 'transportChargesLkr')) : ''}
                                </td>
                                {iIdx === 0 && (
                                    <>
                                      <td
                                          rowSpan={itemsPerBlock}
                                          style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                                          className="sheet-cell-data p-0.5 text-center align-middle font-normal"
                                      >
                                        {bidder ? getBidderFieldValue(bidder, 'bankPiv') : ''}
                                      </td>
                                      <td
                                          rowSpan={itemsPerBlock}
                                          style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                                          className="sheet-cell-data p-0.5 text-center align-middle font-normal"
                                      >
                                        {bidder ? getBidderFieldValue(bidder, 'bondNo') : ''}
                                      </td>
                                      <td
                                          rowSpan={itemsPerBlock}
                                          style={{ border: '1px solid #000' }}
                                          className="sheet-cell-data p-0.5 text-center align-middle font-normal"
                                      >
                                        {bidder ? formatBidBondExpiryForPrint(getBidderFieldValue(bidder, 'bidBondExpieredOn'), formData.sheetType) : ''}
                                      </td>
                                      <td
                                          rowSpan={itemsPerBlock}
                                          style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                                          className="sheet-cell-data p-1 text-center align-middle font-normal"
                                      >
                                        {bidder ? getBidderFieldValue(bidder, 'remarks') : ''}
                                      </td>
                                    </>
                                )}
                              </tr>
                          ))}
                        </React.Fragment>
                    );
                  })}
                  </tbody>
                </table>
              </div>
            </div>

            {isLastPage && (
                <div data-sheet-footer className="shrink-0 pt-1">
                  <div className="grid grid-cols-12 gap-4 items-start">
                    <div className="col-span-7">
                      <div className="font-bold text-[11px] mb-0.5">
                        <span className="underline underline-offset-2">BOC OFFICIALS</span>
                      </div>
                      <table className="w-full border-none border-collapse text-[10.5px]">
                        <thead>
                        <tr>
                          <th className="w-6"></th>
                          <th className="officials-name-col text-left pb-0.5 font-bold" style={{ width: '36%' }}>NAME</th>
                          <th className="text-left pb-0.5 font-bold" style={{ width: '28%' }}>Designation</th>
                          <th className="text-left pb-0.5 font-bold" style={{ width: '36%' }}>SIGNATURE</th>
                        </tr>
                        </thead>
                        <tbody>
                        {formData.committee.map((member, idx) => (
                            <tr key={idx} style={{ height: '20px' }}>
                              <td className="align-middle font-bold">{idx + 1}</td>
                              <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                              <td className="align-middle font-bold pr-2">{member.designation}</td>
                              <td className="align-middle font-normal">.....................................</td>
                            </tr>
                        ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="col-span-5 space-y-1 text-[10.5px] font-bold pl-3">
                      <div>Received...............Originals &amp;............... Duplicates of the above Tender.</div>
                      <div className="pt-0.5">Name        :............................................</div>
                      <div>Designation :............................................</div>
                      <div>Signature   :............................................</div>
                    </div>
                  </div>
                </div>
            )}
          </div>
      );
    }


    if (isCanteen) {
      const pagesPerSet = Math.max(1, canteenItemPages.length);
      const setIdx = Math.floor(pageIdx / pagesPerSet);
      const innerPageIdx = pageIdx % pagesPerSet;
      const pageItems = canteenItemPages[innerPageIdx] || [];
      const isSetFirstPage = innerPageIdx === 0;
      const isSetLastPage = innerPageIdx === pagesPerSet - 1;
      const baseAppNo = setIdx * 3;
      const appNums = [baseAppNo + 1, baseAppNo + 2, baseAppNo + 3].map((n) => String(n).padStart(2, '0'));
      const setBidders = [
        (formData.bidders || [])[baseAppNo] || null,
        (formData.bidders || [])[baseAppNo + 1] || null,
        (formData.bidders || [])[baseAppNo + 2] || null
      ];
      const titleLine1 = buildCanteenTitleLine1(formData.sheetDescription, formData.tenderDescription);
      const dateStr = formatCanteenDate(formData.openingDate || formData.openingDateFormatted);
      const timeStr = formatCanteenTime(formData.openingTime);
      const committeeList =
        formData.committee && formData.committee.length > 0
          ? formData.committee
          : [
              { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
              { name: 'D.H.G.A.Ariyadasa', designation: 'AA (Exp.)', order: 2 },
              { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
            ];

      return (
        <div
          className="canteen-sheet-page flex flex-col justify-start h-full bg-white text-black"
          style={{
            fontFamily: '"Iskoola Pota", "Nirmala UI", "Noto Sans Sinhala", "Times New Roman", serif',
            fontSize: '8.5pt',
            lineHeight: 1.2
          }}
        >
          {isSetFirstPage && (
            <div className="mb-2">
              <div className="text-center font-bold underline underline-offset-2 text-[11.5px] leading-snug">
                <div>{titleLine1}</div>
                <div>මිල ගණන් විවෘත කිරීමේ ලේඛනය</div>
              </div>

              <div className="mt-2.5 space-y-1 text-[10.5px]">
                <div className="flex items-baseline">
                  <span className="w-8 shrink-0 font-bold">01&apos;</span>
                  <span className="w-36 shrink-0">ටෙන්ඩර් අංකය</span>
                  <span className="w-3 shrink-0">:</span>
                  <span className="font-normal flex-1">{formData.tenderNumber || ''}</span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-8 shrink-0 font-bold">02&apos;</span>
                  <span className="w-36 shrink-0">දිනය සහ වේලාව</span>
                  <span className="w-3 shrink-0">:</span>
                  <OpeningDateTimeValue
                    date={dateStr}
                    time={timeStr}
                    preserveRawDate
                    className="flex-1"
                  />
                </div>

                {setBidders.map((b, idx) => {
                  const { name, address } = splitBidderNameAddress(b);
                  return (
                    <div key={idx} className={idx > 0 ? 'pt-2 space-y-0.5' : 'pt-0.5 space-y-0.5'}>
                      <div className="flex items-baseline">
                        <span className="w-8 shrink-0 font-bold">{idx === 0 ? "03'" : ''}</span>
                        <span className="w-36 shrink-0">අයදුම්කරු&nbsp;&nbsp;&nbsp;{appNums[idx]}</span>
                        <span className="w-3 shrink-0">:</span>
                        <span
                          className={`flex-1 mr-6 ${name ? 'font-bold' : ''}`}
                          style={{
                            borderBottom: '1px dotted #000',
                            minHeight: '13px',
                            display: 'inline-block',
                            lineHeight: 1.25
                          }}
                        >
                          {name || '\u00A0'}
                        </span>
                      </div>
                      <div className="flex items-baseline">
                        <span className="w-8 shrink-0" />
                        <span className="w-36 shrink-0">ලිපිනය</span>
                        <span className="w-3 shrink-0">:</span>
                        <span
                          className="flex-1 mr-6 font-normal"
                          style={{
                            borderBottom: '1px dotted #000',
                            minHeight: '13px',
                            display: 'inline-block',
                            lineHeight: 1.25,
                            whiteSpace: 'pre-wrap',
                            overflowWrap: 'anywhere'
                          }}
                        >
                          {address || '\u00A0'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2.5 ml-6 font-bold underline underline-offset-2 text-[11px]">
                මිල ලැයිස්තුව
              </div>
            </div>
          )}

          <table
            className="canteen-items-table w-full border-collapse"
            style={{ tableLayout: 'fixed', fontSize: '7.6pt' }}
          >
            <colgroup>
              {CANTEEN_COL_PCT.map((wPct, cIdx) => (
                <col key={cIdx} style={{ width: `${wPct}%` }} />
              ))}
            </colgroup>
            <thead>
              <tr style={{ backgroundColor: '#ffffff' }}>
                <th style={{ border: '0.75pt solid #000', padding: '2px', fontWeight: 700, textAlign: 'center', lineHeight: 1.15 }}>
                  අනු<br />අංකය
                </th>
                <th style={{ border: '0.75pt solid #000', padding: '2px', fontWeight: 700, textAlign: 'center' }}>
                  වර්ගය
                </th>
                <th style={{ border: '0.75pt solid #000', padding: '2px', fontWeight: 700, textAlign: 'center' }}>
                  ප්‍රමාණය
                </th>
                <th style={{ border: '0.75pt solid #000', padding: '2px', fontWeight: 700, textAlign: 'center', lineHeight: 1.15 }}>
                  අයදුම්කරු<br />{appNums[0]}
                  {formData.canteenShowApplicantNamesInHeader && splitBidderNameAddress(setBidders[0]).name && (
                    <div style={{ fontSize: '6.3pt', fontWeight: 400, marginTop: '1px' }}>
                      {splitBidderNameAddress(setBidders[0]).name}
                    </div>
                  )}
                </th>
                <th style={{ border: '0.75pt solid #000', padding: '2px', fontWeight: 700, textAlign: 'center', lineHeight: 1.15 }}>
                  අයදුම්කරු<br />{appNums[1]}
                  {formData.canteenShowApplicantNamesInHeader && splitBidderNameAddress(setBidders[1]).name && (
                    <div style={{ fontSize: '6.3pt', fontWeight: 400, marginTop: '1px' }}>
                      {splitBidderNameAddress(setBidders[1]).name}
                    </div>
                  )}
                </th>
                <th style={{ border: '0.75pt solid #000', padding: '2px', fontWeight: 700, textAlign: 'center', lineHeight: 1.15 }}>
                  අයදුම්කරු<br />{appNums[2]}
                  {formData.canteenShowApplicantNamesInHeader && splitBidderNameAddress(setBidders[2]).name && (
                    <div style={{ fontSize: '6.3pt', fontWeight: 400, marginTop: '1px' }}>
                      {splitBidderNameAddress(setBidders[2]).name}
                    </div>
                  )}
                </th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((item) => (
                <tr key={item.no} style={{ minHeight: '15px' }}>
                  <td style={{ border: '0.75pt solid #000', padding: '1px 2px', textAlign: 'center', verticalAlign: 'middle' }}>
                    {item.no}
                  </td>
                  <td
                    className="canteen-align-left"
                    style={{ border: '0.75pt solid #000', padding: '1px 4px', textAlign: 'left', verticalAlign: 'middle', lineHeight: 1.15 }}
                  >
                    {item.description}
                  </td>
                  {!item.qtyMergedIntoPrev && (
                    <td
                      rowSpan={item.qtyRowSpan && item.qtyRowSpan > 1 ? item.qtyRowSpan : undefined}
                      style={{ border: '0.75pt solid #000', padding: '1px 3px', textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.15 }}
                    >
                      {item.qty}
                    </td>
                  )}
                  {[0, 1, 2].map((slotIdx) => {
                    const b = setBidders[slotIdx];
                    const bKey = b ? getCanteenBidderKey(b, baseAppNo + slotIdx) : '';
                    const disp = bKey
                      ? getCanteenPriceDisplay(formData.prices, bKey, item.sn)
                      : { display: '', isNumeric: false, isNegative: false };
                    const cellFont = disp.display.length > 11 ? '6.5pt' : '7.5pt';
                    return (
                      <td
                        key={slotIdx}
                        className="sheet-cell-data"
                        style={{
                          border: '0.75pt solid #000',
                          padding: '1px 3px',
                          textAlign: 'center',
                          verticalAlign: 'middle',
                          fontSize: cellFont,
                          fontFamily: '"Times New Roman", Times, serif',
                          lineHeight: 1.15,
                          whiteSpace: disp.isNumeric && disp.display.length <= 14 ? 'nowrap' : 'normal',
                          overflowWrap: 'anywhere'
                        }}
                      >
                        {disp.display}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {isSetLastPage && formData.canteenShowTotalRow && (
                <tr style={{ minHeight: '17px', fontWeight: 700, backgroundColor: '#ffffff' }}>
                  <td style={{ border: '0.75pt solid #000', padding: '2px' }} />
                  <td
                    className="canteen-align-left"
                    style={{
                      border: '0.75pt solid #000',
                      padding: '2px 4px',
                      textAlign: 'left',
                      fontWeight: 700,
                      fontFamily: '"Times New Roman", Times, serif'
                    }}
                  >
                    Total
                  </td>
                  <td style={{ border: '0.75pt solid #000', padding: '2px' }} />
                  {[0, 1, 2].map((slotIdx) => {
                    const b = setBidders[slotIdx];
                    const bKey = b ? getCanteenBidderKey(b, baseAppNo + slotIdx) : '';
                    const totalStr = bKey
                      ? computeCanteenApplicantTotal(formData.prices, bKey, CANTEEN_MASTER_ITEMS)
                      : '';
                    return (
                      <td
                        key={slotIdx}
                        className="sheet-cell-data"
                        style={{
                          border: '0.75pt solid #000',
                          padding: '2px 3px',
                          textAlign: 'center',
                          verticalAlign: 'middle',
                          fontWeight: 700,
                          fontSize: totalStr.length > 11 ? '6.5pt' : '7.5pt',
                          fontFamily: '"Times New Roman", Times, serif'
                        }}
                      >
                        {totalStr}
                      </td>
                    );
                  })}
                </tr>
              )}
            </tbody>
          </table>

          {isSetLastPage && (
            <div className="mt-4 text-black" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
              <div className="font-bold text-[11px] mb-2">Tender Opening Committee :</div>
              <table className="w-[72%] border-none border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th className="w-8" />
                    <th className="text-left pb-2 font-bold" style={{ width: '40%' }}>
                      <span className="underline underline-offset-2">Name</span>
                    </th>
                    <th className="text-left pb-2 font-bold" style={{ width: '25%' }}>
                      <span className="underline underline-offset-2">Designation</span>
                    </th>
                    <th className="text-left pb-2 font-bold" style={{ width: '35%' }}>
                      <span className="underline underline-offset-2">Signature</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {committeeList.slice(0, 5).map((m, idx) => (
                    <tr key={idx} style={{ height: '24px' }}>
                      <td className="italic align-middle">{idx + 1}.</td>
                      <td className="italic align-middle pr-2">{m.name}</td>
                      <td className="italic align-middle pr-2">{m.designation}</td>
                      <td className="align-middle">.......................</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // JANITORIAL SERVICES  (new layout, matches Janitorial2.xls)
    //
    // REPLACE the whole existing `if (isJanitorial) { ... }` block inside
    // renderTemplatePage() with this one.
    //
    // What changed vs. the old table
    //   1. The location-name column moved from AFTER "Duplicate Received" to
    //      directly next to the bidder cell. Both sit under ONE header:
    //      "NAME & ADDRESS OF THE BIDDER" (colSpan 2).
    //   2. Column order is now:
    //      Bidder | Location | Duplicate | Janitors | Supervisors |
    //      Price/month | Materials | Janitorial svc | VAT | Total/yr |
    //      Bank/PIV | Bond No | Expiry | Remarks            (14 columns)
    //   3. "Total Price per Year With VAT" is a tall header (rowSpan 3) and its
    //      value now lives in the Total row, not merged across the block.
    //   4. Each bidder block gets a "Total price for janitorial service per year…"
    //      row after the location rows (set SHOW_TOTAL_ROW = false to hide it).
    // ─────────────────────────────────────────────────────────────────────────────
    if (isJanitorial) {
      const SHOW_TOTAL_ROW = true;

      const pageBidders = (formData.bidders || []).slice(pageIdx * 2, (pageIdx + 1) * 2);
      const locList = (formData.locationRows && formData.locationRows.length > 0)
          ? formData.locationRows
          : [
            { name: 'Office of Electrical Engineer (Horana)', janitors: '2', supervisors: '', daysPerMonth: '26' },
            { name: 'Horana Consumer Service Centre', janitors: '1', supervisors: '', daysPerMonth: '26' },
            { name: 'Ingiriya Consumer Service Centre', janitors: '1', supervisors: '', daysPerMonth: '26' },
            { name: 'Bulathsinghala Consumer Service Centre', janitors: '1', supervisors: '', daysPerMonth: '26' },
            { name: 'Moragahahena Consumer Service Centre', janitors: '1', supervisors: '', daysPerMonth: '26' },
            { name: 'Horana Area', janitors: '', supervisors: '1', daysPerMonth: '26' }
          ];
      const totalLabel =
          formData.totalRowLabel ||
          'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)';

      const B = { border: '1px solid #000' } as const;
      const BW = { border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' } as const;

      return (
          <div className="flex flex-col justify-between flex-1 h-full">
            <div className="flex-1 min-h-0">
              {isFirstPage ? (
                  <div data-sheet-header className="shrink-0">
                    <div className="text-center font-bold text-[17px] mb-2 text-slate-900">
                      {formData.companyHeading && formData.companyHeading.trim()
                          ? formData.companyHeading.trim()
                          : 'Electricity Distribution Lanka (Private) Limited'}
                    </div>
                    <div className="mb-2 space-y-1 text-[13px] leading-[1.15]">
                      <div className="flex items-start">
                        <span className="w-60 shrink-0 font-normal">TENDER NUMBER</span>
                        <span className="w-6 shrink-0 text-center font-normal">:</span>
                        <span className="font-bold flex-1" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formData.tenderNumber || '[Tender No]'}</span>
                      </div>
                      <div className="flex items-start">
                        <span className="w-60 shrink-0 font-normal">DISCRIPTION OF THE TENDER</span>
                        <span className="w-6 shrink-0 text-center font-normal">:</span>
                        <span data-sheet-desc data-base-pt="10" className="font-bold flex-1 leading-[1.15]" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {formData.sheetDescription !== undefined && formData.sheetDescription !== null
                          ? formData.sheetDescription
                          : (formData.defaultSheetDescription || formData.tenderDescription || '[Tender Description]')}
                    </span>
                      </div>
                      <div className="flex items-start">
                        <span className="w-60 shrink-0 font-normal">DATE & TIME OF THE OPENING</span>
                        <span className="w-6 shrink-0 text-center font-normal">:</span>
                        <OpeningDateTimeValue
                          date={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                          time={formData.openingTime}
                          timePlaceholder="10.00A.M."
                          className="font-bold flex-1"
                        />
                      </div>
                    </div>
                  </div>
              ) : (
                  <div data-sheet-header className="mb-3 pb-2 border-b border-black text-[12px] flex items-center justify-between shrink-0">
                    <div>
                      <span className="font-bold">TENDER NUMBER: </span>
                      <span>{formData.tenderNumber}</span>
                      <span className="mx-2">|</span>
                      <span className="font-bold">DISCRIPTION: </span>
                      <span className="italic">{formData.sheetDescription || formData.tenderDescription}</span>
                    </div>
                    <span className="font-bold italic">Page {pageIdx + 1} of {total} (Continuation)</span>
                  </div>
              )}

              <div className="mb-2">
                <table
                    className="w-full text-[8px] leading-tight"
                    style={{ tableLayout: 'fixed', width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}
                >
                  {/* 14 columns – widths are taken from the Excel column widths */}
                  <colgroup>
                    <col style={{ width: '13%' }} />   {/* 1  bidder name & address   */}
                    <col style={{ width: '15%' }} />   {/* 2  location               */}
                    <col style={{ width: '5%' }} />    {/* 3  duplicate received     */}
                    <col style={{ width: '4%' }} />    {/* 4  janitors               */}
                    <col style={{ width: '4.5%' }} />  {/* 5  supervisors            */}
                    <col style={{ width: '7.4%' }} />  {/* 6  total price / month    */}
                    <col style={{ width: '7.4%' }} />  {/* 7  materials & equipment  */}
                    <col style={{ width: '7.4%' }} />  {/* 8  janitorial services    */}
                    <col style={{ width: '7.4%' }} />  {/* 9  VAT component          */}
                    <col style={{ width: '7.4%' }} />  {/* 10 total price / year     */}
                    <col style={{ width: '4.5%' }} />  {/* 11 bank / PIV             */}
                    <col style={{ width: '5.5%' }} />  {/* 12 bond no                */}
                    <col style={{ width: '5.5%' }} />  {/* 13 bid bond expired on    */}
                    <col style={{ width: '6%' }} />    {/* 14 remarks                */}
                  </colgroup>

                  <thead>
                  <tr style={{ height: '20px' }}>
                    <th rowSpan={3} colSpan={2} style={B} className="p-0.5 text-center font-bold uppercase">NAME & ADDRESS OF THE BIDDER</th>
                    <th rowSpan={3} style={B} className="p-0.5 text-center font-bold uppercase">DUPLICATE<br />RECEIVED</th>
                    <th colSpan={6} style={B} className="p-0.5 text-center font-bold"></th>
                    <th rowSpan={3} style={B} className="p-0.5 text-center font-bold">Total Price per Year<br />With VAT (Rs.)</th>
                    <th colSpan={3} style={B} className="p-0.5 text-center font-bold">Value of Bid Security {formatAmount(formData.bidSecurityAmount || 'Rs.40,000.00')}</th>
                    <th rowSpan={3} style={B} className="p-0.5 text-center font-bold uppercase">REMARKS</th>
                  </tr>
                  <tr style={{ height: '24px' }}>
                    <th colSpan={2} style={B} className="p-0.5 text-center font-bold">No. of persons wishes to be employed</th>
                    <th rowSpan={2} style={B} className="p-0.5 text-center font-bold">Total Price per month<br />(Excluding VAT)</th>
                    <th rowSpan={2} style={B} className="p-0.5 text-center font-bold">Total Price for Materials & Equipments per month (excluding VAT)</th>
                    <th rowSpan={2} style={B} className="p-0.5 text-center font-bold">Total Price for Janitorial Services (including expenses of materials & employees) per month (Excluding VAT)</th>
                    <th rowSpan={2} style={B} className="p-0.5 text-center font-bold">Total VAT<br />Component</th>
                    <th rowSpan={2} style={B} className="p-0.5 text-center font-bold">BANK / PIV</th>
                    <th rowSpan={2} style={B} className="p-0.5 text-center font-bold">BOND NO:</th>
                    <th rowSpan={2} style={B} className="p-0.5 text-center font-bold">BID BOND<br />EXPIERED ON</th>
                  </tr>
                  <tr style={{ height: '60px' }}>
                    <th style={B} className="p-0.5 text-center font-bold">Janitors</th>
                    <th style={B} className="p-0.5 text-center font-bold">Supervisors</th>
                  </tr>
                  </thead>

                  <tbody>
                  {[0, 1].map((bIdx) => {
                    const bidder = pageBidders[bIdx] || null;
                    const globalRowIdx = (pageIdx * 2) + bIdx;
                    const locs = getIndependentJanitorialLocations(bidder, locList);
                    const nLocs = locs.length;
                    const rowsInBlock = nLocs + (SHOW_TOTAL_ROW ? 1 : 0);
                    const yearTotal = bidder ? sumAmt(locs.map((l) => l.totalPerYear)) : '';
                    const money = (v?: string) => formatMoneyFixed2(v);

                    return (
                        <React.Fragment key={bIdx}>
                          {locs.map((loc, lIdx) => (
                              <tr key={lIdx} style={{ height: '21px' }} className="group">
                                {lIdx === 0 && (
                                    <td rowSpan={rowsInBlock} className="sheet-cell-data p-1 align-middle text-center font-normal whitespace-pre-line relative" style={BW}>
                                      {bidder && renderRowHoverActions(globalRowIdx)}
                                      {bidder?.nameAndAddress || bidder?.bidderNameAddress || bidder?.name || ''}
                                    </td>
                                )}
                                <td className="p-0.5 align-middle text-left font-normal text-[7.5px] leading-tight" style={BW}>{loc.locationName || ''}</td>
                                {lIdx === 0 && (
                                    <td rowSpan={nLocs} className="sheet-cell-data p-0.5 align-middle text-center font-normal" style={B}>
                                      {bidder ? getBidderFieldValue(bidder, 'duplicateReceived') : ''}
                                    </td>
                                )}
                                <td className="sheet-cell-data p-0.5 align-middle text-center font-normal" style={B}>{loc.janitors || ''}</td>
                                <td className="sheet-cell-data p-0.5 align-middle text-center font-normal" style={B}>{loc.supervisors || ''}</td>
                                <td className="sheet-cell-data px-1 py-0.5 align-middle text-center whitespace-nowrap font-normal" style={B}>{money(loc.totalPricePerMonth)}</td>
                                <td className="sheet-cell-data px-1 py-0.5 align-middle text-center whitespace-nowrap font-normal" style={B}>{money(loc.materialsPrice)}</td>
                                <td className="sheet-cell-data px-1 py-0.5 align-middle text-center whitespace-nowrap font-normal" style={B}>{money(loc.janitorialPrice)}</td>
                                <td className="sheet-cell-data px-1 py-0.5 align-middle text-center whitespace-nowrap font-normal" style={B}>{money(loc.vatComponent)}</td>
                                <td className="sheet-cell-data px-1 py-0.5 align-middle text-center whitespace-nowrap font-normal" style={B}>{money(loc.totalPerYear)}</td>
                                {lIdx === 0 && (
                                    <>
                                      <td rowSpan={rowsInBlock} style={BW} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'bankPiv') : ''}</td>
                                      <td rowSpan={rowsInBlock} style={B} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'bondNo') : ''}</td>
                                      <td rowSpan={rowsInBlock} style={B} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? formatBidBondExpiryForPrint(getBidderFieldValue(bidder, 'bidBondExpiredDate'), formData.sheetType) : ''}</td>
                                      <td rowSpan={rowsInBlock} style={BW} className="sheet-cell-data p-1 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'remarks') : ''}</td>
                                    </>
                                )}
                              </tr>
                          ))}

                          {SHOW_TOTAL_ROW && (
                              <tr style={{ height: '28px' }}>
                                <td colSpan={8} className="p-0.5 align-middle text-left font-normal text-[7.5px] leading-tight" style={BW}>{totalLabel}</td>
                                <td className="sheet-cell-data px-1 py-0.5 align-middle text-center whitespace-nowrap font-bold" style={B}>{money(yearTotal)}</td>
                              </tr>
                          )}
                        </React.Fragment>
                    );
                  })}
                  </tbody>

                </table>
              </div>
            </div>

            {/* BOC officials + receipt block – unchanged from the old version */}
            {isLastPage && (
                <div data-sheet-footer className="shrink-0 grid grid-cols-12 gap-6 pt-2">
                  <div className="col-span-7 space-y-2">
                    <div className="font-bold text-[13.5px]">
                      <span className="underline underline-offset-4">BOC OFFICIALS</span>
                    </div>
                    <table className="w-full border-none border-collapse text-[12.5px]">
                      <thead>
                      <tr>
                        <th className="w-6"></th>
                        <th className="officials-name-col text-left pb-1 font-bold">NAME</th>
                        <th className="text-left pb-1 font-bold">Designation</th>
                        <th className="text-left pb-1 font-bold">SIGNATURE</th>
                      </tr>
                      </thead>
                      <tbody>
                      {formData.committee.map((member, idx) => (
                          <tr key={idx} style={{ height: '24px' }}>
                            <td className="align-middle font-bold">{idx + 1}</td>
                            <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                            <td className="align-middle font-bold pr-2">{member.designation}</td>
                            <td className="align-middle text-slate-700 font-normal">..........................</td>
                          </tr>
                      ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="col-span-5 space-y-1.5 text-[12.5px] font-bold pl-4 border-l border-slate-100">
                    <div>Received...............Originals &...............</div>
                    <div>Duplicates of the above Tender.</div>
                    <div className="pt-1">Name        :..............................</div>
                    <div>Designation :..............................</div>
                    <div>Signature   :..............................</div>
                  </div>
                </div>
            )}
          </div>
      );
    }

    if (isSecurity) {
      const pageBidders = (formData.bidders || []).slice(pageIdx * 3, (pageIdx + 1) * 3);
      const displayCount = pageBidders.length;

      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            {isFirstPage ? (
              <>
                <div className="text-center font-bold text-[17px] mb-3 text-slate-900">
                  ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED
                </div>
                <div className="mb-3 space-y-1.5 text-[13px]">
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">TENDER NUMBER</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <span className="font-bold flex-1" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formData.tenderNumber || '[Tender No]'}</span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">DISCRIPTION OF THE TENDER</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <span className="font-bold flex-1 leading-snug" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formData.tenderDescription || '[Tender Description]'}</span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-60 shrink-0 font-normal">DATE & TIME OF THE OPENING</span>
                    <span className="w-6 shrink-0 text-center font-normal">:</span>
                    <OpeningDateTimeValue
                      date={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                      time={formData.openingTime}
                      datePlaceholder="[Date]"
                      timePlaceholder="10.00 A.M."
                      className="font-bold flex-1"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="mb-3 pb-2 border-b border-black text-[12px] flex items-center justify-between">
                <div>
                  <span className="font-bold">TENDER NUMBER: </span>
                  <span>{formData.tenderNumber}</span>
                  <span className="mx-2">|</span>
                  <span className="font-bold">DISCRIPTION: </span>
                  <span className="italic">{formData.tenderDescription}</span>
                </div>
                <span className="font-bold italic">Page {pageIdx + 1} of {total} (Continuation)</span>
              </div>
            )}

            <div className="mb-2">
              <table
                className="w-full text-[8.5px] leading-tight"
                style={{ tableLayout: 'fixed', width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}
              >
                <thead>
                  <tr style={{ height: '20px' }}>
                    <th rowSpan={2} style={{ width: '3.4%', border: '1px solid #000' }} className="p-0.5 text-center font-bold uppercase">OFFER<br />NO</th>
                    <th rowSpan={2} style={{ width: '11.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold uppercase">NAME & ADDRESS OF<br />THE BIDDER</th>
                    <th rowSpan={2} style={{ width: '4.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold uppercase">DUPLICATE<br />RECEIVED</th>
                    <th rowSpan={2} style={{ width: '10.6%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Description</th>
                    <th rowSpan={2} style={{ width: '5.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Price Per 12 hr<br />shift (with<br />commission)(b)</th>
                    <th rowSpan={2} style={{ width: '5.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Price Per<br />12 hr<br />shift (c)</th>
                    <th rowSpan={2} style={{ width: '4.4%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">EPF<br />(Paid to<br />employee)(d)</th>
                    <th rowSpan={2} style={{ width: '4.4%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">ETF<br />(Paid to<br />employee)(e)</th>
                    <th rowSpan={2} style={{ width: '4.4%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">EPF<br />(Paid from<br />shift)(f)</th>
                    <th rowSpan={2} style={{ width: '5.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Price Per 12 hr<br />shift (Including<br />EPF)(c-f)</th>
                    <th rowSpan={2} style={{ width: '5.6%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Commission for<br />12 hrs shift<br />(per 1 day)<br />(b-(c+d+e))</th>
                    <th rowSpan={2} style={{ width: '5.3%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Total Cost<br />excluding<br />VAT</th>
                    <th rowSpan={2} style={{ width: '4.6%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">VAT<br />Component</th>
                    <th colSpan={4} style={{ width: '18.3%', border: '1px solid #000' }} className="p-0.5 text-center font-bold bg-slate-50/50">VALUE OF THE BID SECURITY {formatAmount(formData.bidSecurityAmount || 'RS.70,000.00')}</th>
                    <th rowSpan={2} style={{ width: '5.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">Remaks</th>
                  </tr>
                  <tr style={{ height: '22px' }}>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">Bank /<br />PIV</th>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">Branch</th>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">Bond<br />No:</th>
                    <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">Bid Bond<br />Expired On</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: displayCount }).map((_, bIdx) => {
                    const bidder = pageBidders[bIdx];
                    const serialNum = (pageIdx * 3) + bIdx + 1;
                    const globalRowIdx = (pageIdx * 3) + bIdx;
                    return (
                      <React.Fragment key={bIdx}>
                        <tr style={{ height: displayCount <= 3 ? '26px' : '22px' }} className="group">
                          <td rowSpan={2} className="sheet-cell-data text-center align-middle font-normal relative" style={{ border: '1px solid #000' }}>
                            {renderRowHoverActions(globalRowIdx)}
                            {bidder ? serialNum : ''}
                          </td>
                          <td rowSpan={2} className="sheet-cell-data p-1 align-middle text-center font-normal whitespace-pre-line" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                            {bidder?.nameAndAddress || bidder?.bidderNameAddress || bidder?.name || ''}
                          </td>
                          <td rowSpan={2} className="sheet-cell-data p-0.5 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>
                            {bidder ? getBidderFieldValue(bidder, 'duplicateReceived') : ''}
                          </td>
                          <td className="p-1 align-middle text-left font-normal text-[8px]" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                            {formData.descriptionRowA || 'Per Person per 12 hr. shift Without firearms'}
                          </td>
                          <td rowSpan={2} style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8px]">
                            {bidder ? getBidderFieldValue(bidder, 'noOfShifts') : ''}
                          </td>
                          <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8px]">{bidder ? formatAmount(getBidderFieldValue(bidder, 'ratesShiftWithoutFirearms')) : ''}</td>
                          <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8px]">{bidder ? formatAmount(getBidderFieldValue(bidder, 'priceC')) : ''}</td>
                          {(['epfEmployeeD', 'etfEmployeeE', 'epfShiftF', 'priceInclEpfCF', 'commission12Hr', 'totalCostExclVat', 'vatComponent'] as const).map((colKey) => (
                            <td key={colKey} style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8px]">
                              {bidder ? formatAmount(getBidderFieldValue(bidder, colKey)) : ''}
                            </td>
                          ))}
                          <td rowSpan={2} style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'bankPiv') : ''}</td>
                          <td rowSpan={2} style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'branch') : ''}</td>
                          <td rowSpan={2} style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'bondNo') : ''}</td>
                          <td rowSpan={2} style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal">{bidder ? formatBidBondExpiryForPrint(getBidderFieldValue(bidder, 'bidBondExpiredOn'), formData.sheetType) : ''}</td>
                          <td rowSpan={2} style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }} className="sheet-cell-data p-1 text-center align-middle font-normal">{bidder ? getBidderFieldValue(bidder, 'remarks') : ''}</td>
                        </tr>
                        <tr style={{ height: displayCount <= 3 ? '26px' : '22px' }}>
                          <td className="p-1 align-middle text-left font-normal text-[8px]" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                            {formData.descriptionRowB || 'Total amount for 366 days & 4 Units(Excluding Taxes)'}
                          </td>
                          <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8px]">{bidder ? formatAmount(getBidderFieldValue(bidder, 'totalCostExclVat')) : ''}</td>
                          <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8px]">{bidder ? formatAmount(getBidderFieldValue(bidder, 'vatComponent')) : ''}</td>
                          {Array.from({ length: 7 }).map((__, c) => (
                            <td key={c} style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8px]"></td>
                          ))}
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {isLastPage && (
            <div className="grid grid-cols-12 gap-6 pt-2">
              <div className="col-span-7 space-y-2">
                <div className="font-bold text-[13.5px]">
                  <span className="underline underline-offset-4">BOC OFFICIALS</span>
                </div>
                <table className="w-full border-none border-collapse text-[12.5px]">
                  <thead>
                    <tr>
                      <th className="w-6"></th>
                      <th className="officials-name-col text-left pb-1 font-bold">NAME</th>
                      <th className="text-left pb-1 font-bold">DESIGNATION</th>
                      <th className="text-left pb-1 font-bold">SIGNATURE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.committee.map((member, idx) => (
                      <tr key={idx} style={{ height: '24px' }}>
                        <td className="align-middle font-bold">{idx + 1}</td>
                        <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                        <td className="align-middle font-bold pr-2">{member.designation}</td>
                        <td className="align-middle text-slate-700 font-normal">..........................</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="col-span-5 space-y-1.5 text-[12.5px] font-bold pl-4 border-l border-slate-100">
                <div>Received...............Originals &............... Duplicates</div>
                <div>of the above Tender.</div>
                <div className="pt-1">Name        :..............................</div>
                <div>Designation :..............................</div>
                <div>Signature   :..............................</div>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (isVehicle) {
      const pageBidders = (formData.bidders || []).slice(pageIdx * 4, (pageIdx + 1) * 4);
      const displayCount = pageBidders.length;

      return (
        <div className="flex flex-col justify-between flex-1 h-full">
          <div className="flex-1 min-h-0">
            {isFirstPage ? (
              <div data-sheet-header className="shrink-0">
                <div className="text-center font-bold text-[18px] mb-2 text-slate-900">
                  Electricity Distribution Lanka (Private) Limited
                </div>
                <div className="mb-2 space-y-1 text-[13.5px] leading-[1.15]">
                  <div className="flex items-start">
                    <span className="w-64 shrink-0 font-normal">TENDER NUMBER</span>
                    <span className="w-8 shrink-0 text-center font-normal">:</span>
                    <span className="font-bold flex-1" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formData.tenderNumber || '[Tender No]'}</span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-64 shrink-0 font-normal">DISCRIPTION OF THE TENDER</span>
                    <span className="w-8 shrink-0 text-center font-normal">:</span>
                    <span data-sheet-desc data-base-pt="10" className="font-bold flex-1 leading-[1.15]" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{formData.tenderDescription || '[Tender Description]'}</span>
                  </div>
                  <div className="flex items-start">
                    <span className="w-64 shrink-0 font-normal">DATE & TIME OF THE OPENING</span>
                    <span className="w-8 shrink-0 text-center font-normal">:</span>
                    <OpeningDateTimeValue
                      date={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                      time={formData.openingTime}
                      datePlaceholder="[Date]"
                      timePlaceholder="10.00A.M."
                      className="font-bold flex-1"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div data-sheet-header className="mb-3 pb-2 border-b border-black text-[12px] flex items-center justify-between shrink-0">
                <div>
                  <span className="font-bold">TENDER NUMBER: </span>
                  <span>{formData.tenderNumber}</span>
                  <span className="mx-2">|</span>
                  <span className="font-bold">DISCRIPTION: </span>
                  <span className="italic">{formData.tenderDescription}</span>
                </div>
                <span className="font-bold italic">Page {pageIdx + 1} of {total} (Continuation)</span>
              </div>
            )}

            <div className="mb-3">
              <table
                className="w-full text-[10.5px] leading-tight"
                style={{ tableLayout: 'fixed', width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}
              >
                <thead>
                  <tr style={{ height: '22px' }}>
                    <th rowSpan={2} style={{ width: '4.2%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">OFFER<br />NO</th>
                    <th rowSpan={2} style={{ width: '13.5%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">NAME & ADDRESS OF<br />THE BIDDER</th>
                    <th rowSpan={2} style={{ width: '6.0%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">DUPLICATE<br />RECEIVED</th>
                    <th rowSpan={2} style={{ width: '6.0%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">CAPITAL<br />COST (CC)</th>
                    <th rowSpan={2} style={{ width: '6.0%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">RUNNING<br />COST (RC)</th>
                    <th rowSpan={2} style={{ width: '6.0%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">FUEL<br />ECONOMY<br />( e )</th>
                    <th rowSpan={2} style={{ width: '7.0%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">BID PRICES<br />PER.(2000KM)</th>
                    <th colSpan={3} style={{ width: '19.5%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase bg-slate-50/50">DETAILS OF THE VEHICLE</th>
                    <th colSpan={3} style={{ width: '26.5%', border: '1px solid #000' }} className="p-1 text-center font-bold uppercase bg-slate-50/50">VALUE OF THE BID SECURITY {formatAmount(formData.bidSecurityAmount || '5,000/-')}</th>
                  </tr>
                  <tr style={{ height: '24px' }}>
                    <th style={{ border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">VEHICLE<br />NO</th>
                    <th style={{ border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">YEAR OF<br />REGISTRA.</th>
                    <th style={{ border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">VEHICLE<br />TYPE</th>
                    <th style={{ border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">BANK /<br />PIV</th>
                    <th style={{ border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">BOND<br />NO:</th>
                    <th style={{ border: '1px solid #000' }} className="p-1 text-center font-bold uppercase">BID BOND<br />EXPIERD ON</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: Math.max(4, displayCount) }).map((_, rIdx) => {
                    const bidder = pageBidders[rIdx];
                    const serialNum = (pageIdx * 4) + rIdx + 1;
                    const globalRowIdx = (pageIdx * 4) + rIdx;
                    return (
                      <tr key={rIdx} style={{ height: displayCount <= 3 ? '72px' : '55px' }} className="group">
                        <td className="sheet-cell-data text-center align-middle font-normal relative" style={{ border: '1px solid #000' }}>
                          {renderRowHoverActions(globalRowIdx)}
                          {bidder ? (bidder?.offerNo || serialNum) : ''}
                        </td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal whitespace-pre-line" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                          {bidder?.nameAndAddress || bidder?.bidderNameAddress || bidder?.name || ''}
                        </td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? getBidderFieldValue(bidder, 'duplicateReceived') : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? formatAmount(getBidderFieldValue(bidder, 'capitalCost')) : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? formatAmount(getBidderFieldValue(bidder, 'runningCost')) : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? getBidderFieldValue(bidder, 'fuelEconomy') : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? formatAmount(getBidderFieldValue(bidder, 'bidPrices2000km')) : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? getBidderFieldValue(bidder, 'vehicleNo') : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? getBidderFieldValue(bidder, 'yearOfRegistra') : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? getBidderFieldValue(bidder, 'vehicleType') : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{bidder ? getBidderFieldValue(bidder, 'bankPiv') : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? getBidderFieldValue(bidder, 'bondNo') : ''}</td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>{bidder ? formatBidBondExpiryForPrint(getBidderFieldValue(bidder, 'bidBondExpierdOn'), formData.sheetType) : ''}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {isLastPage && (
            <div data-sheet-footer className="shrink-0">
              <div className="grid grid-cols-12 gap-6 pt-2">
                <div className="col-span-7 space-y-2">
                  <div className="font-bold text-[14px]">
                    <span className="underline underline-offset-4">BOC OFFICIALS</span>
                  </div>
                  <table className="w-full border-none border-collapse text-[13px]">
                    <thead>
                      <tr>
                        <th className="w-6"></th>
                        <th className="officials-name-col text-left pb-1 font-bold">NAME</th>
                        <th className="text-left pb-1 font-bold">DESIGNATION</th>
                        <th className="text-left pb-1 font-bold">SIGNATURE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formData.committee.map((member, idx) => (
                        <tr key={idx} style={{ height: '26px' }}>
                          <td className="align-middle font-bold">{idx + 1}</td>
                          <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                          <td className="align-middle font-bold pr-2">{member.designation}</td>
                          <td className="align-middle text-slate-700 font-normal">..........................</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="col-span-5 space-y-2 text-[13.5px] font-bold pl-4 border-l border-slate-100">
                  <div>Received...............Originals</div>
                  <div>&................ Duplicates of the Tender.</div>
                  <div className="pt-1">Name :..............................</div>
                  <div>Designation :.........................</div>
                  <div>Signature :...........................</div>
                </div>
              </div>

              <div className="text-right text-xs text-slate-600 mt-3">
                {formData.footerText || 'WPSII'}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (isCivil) {
      const sliceCount = Math.max(1, civilVerticalSlices.length);
      const bidderPageIdx = Math.floor(pageIdx / sliceCount);
      const verticalIdx = pageIdx % sliceCount;
      return (
          <CivilBoqPreviewPage
              formData={{
                ...formData,
                civilBillItems: civilRawBillItems,
                civilStructureMode: formData.civilStructureMode || 'multi_bill',
              }}
              pageIdx={bidderPageIdx}
              verticalSlice={civilVerticalSlices[verticalIdx]}
          />
      );
    }
    // Default: Building Rental
    return renderBuildingRentalPage(pageIdx, total);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-xl text-white text-sm font-medium animate-in slide-in-from-top-2 duration-300 ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
            }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {showBack && (
            <button
              type="button"
              onClick={() => {
                if (onBack) onBack();
                else if (effectiveId) navigate(`/clerk/clerk1/tenders/edit/${effectiveId}`);
                else navigate(-1);
              }}
              className="p-2 hover:bg-white/10 rounded-lg text-white/80 hover:text-white transition-colors"
              title="Go Back to Tender Form"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1
                className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
              >
                Tender Opening Sheet
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF1C2] text-[#7A5600] border border-[#FFE08A] shadow-sm">
                A4 Landscape
              </span>
            </div>
            <p
              className="text-white/80 text-xs sm:text-sm mt-0.5 font-normal"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}
            >
              Opening document for: <strong className="text-white">{formData.tenderNumber}</strong>
            </p>
          </div>
        </div>

        {/* Download Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={handlePrint}
            className="bg-white/90 hover:bg-[#FFF6E5] text-slate-700 shadow-sm border border-slate-200"
            leftIcon={<Printer className="w-4 h-4 text-slate-600" />}
          >
            Print
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={() => handleDownload('docx')}
            isLoading={isExportingDocx}
            className="bg-white/90 hover:bg-[#FFF6E5] text-slate-800 shadow-sm border border-slate-200"
            leftIcon={<Download className="w-4 h-4 text-blue-600" />}
          >
            Download Word (.docx)
          </Button>

          <Button
            type="button"
            onClick={() => handleDownload('pdf')}
            isLoading={isExportingPdf}
            variant="primary"
            leftIcon={<Download className="w-4 h-4 text-white" />}
          >
            Download PDF
          </Button>
        </div>
      </div>

      {/* Unknown Template Banner */}
      {unknownTemplateError && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-red-800 shadow-sm">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{unknownTemplateError} Please select a valid template from Sheet Type below.</span>
        </div>
      )}

      {/* Main Grid: Left Form Card + Right Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Sheet Details Form */}
        <div className="lg:col-span-5 min-w-0 bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Sheet Details</h2>
              <p className="text-xs text-slate-500">A4 Landscape tender opening sheet configuration</p>
            </div>
            {hasUnsavedChanges ? (
              <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md animate-pulse">
                Unsaved changes
              </span>
            ) : (
              <span className={`text-xs font-medium px-2.5 py-1 rounded-md ${formData.isSaved ? 'text-green-700 bg-green-50 border border-green-200' : 'text-slate-500 bg-slate-100'
                }`}>
                {formData.isSaved ? 'Saved' : 'Default Preset'}
              </span>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-5 text-sm">
            {/* Sheet Type Selector */}
            <div className="space-y-1.5 p-3.5 bg-amber-50/60 rounded-xl border border-amber-200/80">
              <label className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-700" />
                Sheet Type (Template) {lockType && <span className="text-[10px] font-normal text-amber-700">(Locked for this sheet)</span>}
              </label>
              <select
                value={formData.sheetType || 'building_rental'}
                disabled={lockType}
                onChange={(e) => handleSheetTypeChange(e.target.value as any)}
                className="w-full px-3 py-2 text-sm bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] font-medium text-slate-800 disabled:bg-slate-100 disabled:cursor-not-allowed"
              >
                {getEditorOpeningSheetEntries().map((entry) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.description}
                  </option>
                ))}
              </select>
              <p className="text-[11.5px] text-amber-800/80">
                {isCivilNumbered
                  ? 'Civil: Landscape schedule with Bidder No. columns, Bill Nos., Bid Bond & BOC Committee.'
                  : (isCivilNamed
                    ? 'Civil BOQ (Named): Landscape schedule with Bidder Name & Address columns, Contingencies, VAT & tall Remarks.'
                    : (isBoltsNuts
                      ? 'Official Materials 2 - Bolts & Nuts template with 14 columns, multi-item bidder blocks, auto-calculated excl./incl. VAT totals, Value of the Bid Security group, BOC officials, and receipt block.'
                      : (isCircuitBreakers
                        ? 'Circuit Breakers template with 13 columns, 4 bidder rows, bid security group, BOC officials, and receipt block.'
                        : (isItEquipment
                          ? 'IT Related Items template with item description, qty, make/model, prices with/without VAT, and BOC officials.'
                          : (isCanteen
                            ? 'Official Canteen Services A4 Portrait Sinhala template with 102-item master list, 3 applicant columns per sheet, and Tender Opening Committee block.'
                            : (isPoles
                              ? 'Poles supply template with 14 columns (Offer No, Name & Address, Duplicate, Unit Price in figures & words, Total without VAT, Total VAT, Total with VAT, Value of Bid Security with 4 sub-columns, Remarks), tall bidder rows, BOC officials, and receipt block.'
                              : (isLotWise
                                ? 'Lot-wise bids template with 12 columns, multi-lot bidder blocks (each lot 1..N has separate prices and bid security), BOC officials, and receipt block.'
                                : (isMaterial2
                                  ? 'Material 2 template (dedicated customizable layout) with 13 columns, material item rows, bid security group header, BOC officials, and receipt block.'
                                  : (isMaterial1
                                    ? 'Material 1 template with 13 columns, material item rows, bid security group header, BOC officials, and receipt block.'
                                  : (isJanitorial
                                    ? 'Janitorial services template with 14 columns, bidder blocks (location rows + total row), BOC officials, and receipt block.'
                                    : (isSecurity
                                      ? 'Security services template with 19 columns, two-row bidder blocks, BOC officials, and receipt block.'
                                      : (isVehicle
                                        ? 'Vehicle hiring template with two-level grouped headers, BOC officials, and receipt block.'
                                        : 'Standard building rental template with customizable columns and committee block.'))))))))))))}
              </p>
            </div>

            {/* Editable Tender Number */}
            {isCanteen ? (
              (() => {
                const hasTenderRecord = Boolean(formData.tenderDetails?.tenderNumber);
                const isManual =
                  !hasTenderRecord ||
                  canteenTenderNoEditing ||
                  (formData.overriddenFields || []).includes('tender_number');
                const isAutoLocked = hasTenderRecord && !isManual;
                const differsFromTender =
                  hasTenderRecord &&
                  (formData.tenderDetails?.tenderNumber || '').trim() !== (formData.tenderNumber || '').trim();

                return (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <label className="text-xs font-semibold text-slate-700">Tender Number</label>
                        {isAutoLocked && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">
                            Auto
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {isAutoLocked && (
                          <button
                            type="button"
                            onClick={() => setCanteenTenderNoEditing(true)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B0A2B] hover:underline"
                          >
                            <Edit2 className="w-3 h-3" />
                            Edit
                          </button>
                        )}
                        {hasTenderRecord && (isManual || differsFromTender) && (
                          <button
                            type="button"
                            onClick={() => {
                              const tenderVal = formData.tenderDetails?.tenderNumber || '';
                              setCanteenTenderNoEditing(false);
                              setFormData(prev => {
                                if (!prev) return prev;
                                const ov = new Set(prev.overriddenFields || []);
                                ov.delete('tender_number');
                                return {
                                  ...prev,
                                  tenderNumber: tenderVal,
                                  overriddenFields: Array.from(ov)
                                };
                              });
                            }}
                            className="text-[11px] font-semibold text-[#8B0A2B] hover:underline"
                          >
                            Reset to tender value
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      readOnly={isAutoLocked}
                      value={formData.tenderNumber || ''}
                      onChange={(e) => {
                        if (isAutoLocked) return;
                        const val = e.target.value;
                        setFormData(prev => {
                          if (!prev) return prev;
                          const ov = new Set(prev.overriddenFields || []);
                          ov.add('tender_number');
                          return {
                            ...prev,
                            tenderNumber: val,
                            overriddenFields: Array.from(ov)
                          };
                        });
                      }}
                      className={`w-full px-3 py-2 border rounded-lg text-xs font-mono focus:outline-none ${
                        isAutoLocked
                          ? 'bg-slate-100 border-slate-200 text-slate-700 cursor-default'
                          : 'bg-white border-slate-300 text-slate-800 focus:ring-2 focus:ring-[#8B0A2B]'
                      }`}
                      placeholder="e.g. WPSII/T/2026/0023"
                    />
                  </div>
                );
              })()
            ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Tender Number</label>
                {formData.tenderDetails?.tenderNumber &&
                  formData.tenderDetails.tenderNumber.trim() !== (formData.tenderNumber || '').trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const tenderVal = formData.tenderDetails?.tenderNumber || '';
                        setFormData(prev => {
                          if (!prev) return prev;
                          const ov = new Set(prev.overriddenFields || []);
                          ov.delete('tender_number');
                          return {
                            ...prev,
                            tenderNumber: tenderVal,
                            overriddenFields: Array.from(ov)
                          };
                        });
                      }}
                      className="text-[11px] font-semibold text-[#8B0A2B] hover:underline"
                    >
                      Use tender value ({formData.tenderDetails.tenderNumber})
                    </button>
                  )}
              </div>
              <input
                type="text"
                value={formData.tenderNumber || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData(prev => {
                    if (!prev) return prev;
                    const ov = new Set(prev.overriddenFields || []);
                    ov.add('tender_number');
                    return {
                      ...prev,
                      tenderNumber: val,
                      overriddenFields: Array.from(ov)
                    };
                  });
                }}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                placeholder="e.g. WPSII / T / 2026 / 056"
              />
              {formData.tenderDetails?.tenderNumber &&
                formData.tenderDetails.tenderNumber.trim() !== (formData.tenderNumber || '').trim() && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between gap-2 shadow-sm animate-in fade-in">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="truncate">Changed in tender: <strong className="font-mono">{formData.tenderDetails.tenderNumber}</strong></span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const tenderVal = formData.tenderDetails?.tenderNumber || '';
                        setFormData(prev => {
                          if (!prev) return prev;
                          const ov = new Set(prev.overriddenFields || []);
                          ov.delete('tender_number');
                          return {
                            ...prev,
                            tenderNumber: tenderVal,
                            overriddenFields: Array.from(ov)
                          };
                        });
                      }}
                      className="px-2 py-0.5 text-xs font-bold text-white bg-[#8B0A2B] hover:bg-[#6b0720] rounded shadow-sm shrink-0 cursor-pointer transition"
                    >
                      Use tender value
                    </button>
                  </div>
                )}
            </div>
            )}

            {/* Notice if tender description changed in Add/Edit Tender */}
            {formData.tenderDetails?.description !== undefined &&
              buildSheetDescription(formData.tenderDetails.description).trim() !== (formData.sheetDescription || formData.tenderDescription || '').trim() && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between gap-2 shadow-sm animate-in fade-in">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="truncate">
                      Changed in tender: <strong>{buildSheetDescription(formData.tenderDetails.description)}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const composedDesc = buildSheetDescription(formData.tenderDetails?.description || '');
                      setFormData(prev => {
                        if (!prev) return prev;
                        const ov = new Set(prev.overriddenFields || []);
                        ov.delete('tender_description');
                        return {
                          ...prev,
                          tenderDescription: composedDesc,
                          sheetDescription: composedDesc,
                          defaultSheetDescription: composedDesc,
                          overriddenFields: Array.from(ov)
                        };
                      });
                    }}
                    className="px-2 py-0.5 text-xs font-bold text-white bg-[#8B0A2B] hover:bg-[#6b0720] rounded shadow-sm shrink-0 cursor-pointer transition"
                  >
                    Use tender value
                  </button>
                </div>
              )}

            {/* Description of the Tender: Editable for all templates with "Use tender value" quick action */}
            {(isPoles || isJanitorial || isMaterials || isLotWise) ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">DISCRIPTION OF THE TENDER</label>
                  <button
                    type="button"
                    onClick={() => {
                      const composedDesc = buildSheetDescription(formData.tenderDetails?.description || '');
                      setFormData(prev => {
                        if (!prev) return prev;
                        const ov = new Set(prev.overriddenFields || []);
                        ov.delete('tender_description');
                        return {
                          ...prev,
                          sheetDescription: composedDesc,
                          tenderDescription: composedDesc,
                          defaultSheetDescription: composedDesc,
                          overriddenFields: Array.from(ov)
                        };
                      });
                    }}
                    className="text-[11px] font-semibold text-[#8B0A2B] hover:underline"
                  >
                    Use tender value
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={formData.sheetDescription !== undefined && formData.sheetDescription !== null ? formData.sheetDescription : (formData.tenderDescription || OPENING_SHEET_DESCRIPTION_PREFIX.trim())}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData(prev => {
                      if (!prev) return prev;
                      const ov = new Set(prev.overriddenFields || []);
                      ov.add('tender_description');
                      return { ...prev, sheetDescription: val, tenderDescription: val, overriddenFields: Array.from(ov) };
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] resize-none"
                  placeholder="Opening Schedule for ..."
                />
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Tender Description</label>
                  <button
                    type="button"
                    onClick={() => {
                      const composedDesc = buildSheetDescription(formData.tenderDetails?.description || '');
                      setFormData(prev => {
                        if (!prev) return prev;
                        const ov = new Set(prev.overriddenFields || []);
                        ov.delete('tender_description');
                        return {
                          ...prev,
                          tenderDescription: composedDesc,
                          sheetDescription: composedDesc,
                          defaultSheetDescription: composedDesc,
                          overriddenFields: Array.from(ov)
                        };
                      });
                    }}
                    className="text-[11px] font-semibold text-[#8B0A2B] hover:underline"
                  >
                    Use tender value
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={formData.sheetDescription || formData.tenderDescription || ''}
                  onInput={(e) => {
                    if (!isCanteen) return;
                    const el = e.currentTarget;
                    el.style.height = 'auto';
                    el.style.height = `${Math.min(el.scrollHeight, 88)}px`;
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData(prev => {
                      if (!prev) return prev;
                      const ov = new Set(prev.overriddenFields || []);
                      ov.add('tender_description');
                      return {
                        ...prev,
                        tenderDescription: val,
                        sheetDescription: val,
                        overriddenFields: Array.from(ov)
                      };
                    });
                  }}
                  style={isCanteen ? { maxHeight: '88px', overflowY: 'auto' } : undefined}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] resize-none"
                  placeholder="Opening Schedule for ..."
                />
                {isCanteen && (
                  <p className="text-[10.5px] text-slate-500">
                    Not shown in the sheet header for the Canteen template.
                  </p>
                )}
              </div>
            )}

            {/* Editable Opening Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-slate-700">Opening Date</span>
                  {formData.tenderDetails?.bidOpenDate &&
                    toDateInputString(formData.tenderDetails.bidOpenDate) !== toDateInputString(formData.openingDate) && (
                      <button
                        type="button"
                        onClick={() => handleDateChange(toDateInputString(formData.tenderDetails?.bidOpenDate))}
                        className="text-[11px] font-semibold text-[#8B0A2B] hover:underline"
                      >
                        Use tender date ({formatDotDate(formData.tenderDetails.bidOpenDate)})
                      </button>
                    )}
                </div>
                <DatePicker
                  value={toDateInputString(formData.openingDate)}
                  onChange={(e) => handleDateChange(e.target.value)}
                  onFocus={() => focusField('openingDate')}
                  onBlur={blurField}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Opening Time</label>
                <input
                  type="text"
                  value={formData.openingTime}
                  onChange={(e) => handleTimeChange(e.target.value)}
                  onFocus={() => focusField('openingTime')}
                  onBlur={blurField}
                  placeholder="10.00 A.M."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                />
              </div>
            </div>

            {/* Poles Supply Specific Fields: Bid Security Amount */}
            {isPoles && (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Bid Security Amount</label>
                  <AmountInput
                    value={formData.bidSecurityAmount || 'Rs.815,000.00'}
                    onValueChange={(val) => setFormData(prev => prev ? { ...prev, bidSecurityAmount: val } : prev)}
                    placeholder="Rs.815,000.00"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium focus:ring-1 focus:ring-[#8B0A2B]"
                  />
                  <p className="text-[10.5px] text-slate-500">Group header columns 9–12</p>
                </div>
              </div>
            )}
            {(isMaterials || isBoltsNuts || isCircuitBreakers) && (
              <div className="space-y-4 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Bid Security Amount</label>
                  <AmountInput
                    value={formData.bidSecurityAmount || (isBoltsNuts ? 'Rs.95,000.00' : (isCircuitBreakers ? 'Rs.45,000.00' : '20,000/-'))}
                    defaultSuffix={isBoltsNuts || isCircuitBreakers ? '' : '/-'}
                    onValueChange={(val) => setFormData(prev => prev ? { ...prev, bidSecurityAmount: val } : prev)}
                    placeholder={isBoltsNuts ? 'Rs.95,000.00' : (isCircuitBreakers ? 'Rs.45,000.00' : '20,000/-')}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium focus:ring-1 focus:ring-[#8B0A2B]"
                  />
                  <p className="text-[10.5px] text-slate-500">
                    {isBoltsNuts ? 'Displayed in group header columns 10–13' : 'Group header columns 9–12'}
                  </p>
                </div>

                {isCircuitBreakers && (
                    <div className="space-y-1 pt-2 border-t border-slate-200">
                      <label className="text-xs font-semibold text-slate-700">Place of Delivery (Transport Column)</label>
                      <input
                          type="text"
                          value={formData.deliveryPlace ?? 'a) WPS II stores at Kolonnawa'}
                          onChange={(e) => setFormData(prev => prev ? { ...prev, deliveryPlace: e.target.value } : prev)}
                          placeholder="a) WPS II stores at Kolonnawa"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium focus:ring-1 focus:ring-[#8B0A2B]"
                      />
                      <p className="text-[10.5px] text-slate-500">Shown under Transport Charges header in column 8</p>
                    </div>
                )}

                {isBoltsNuts && (
                    <div className="space-y-2 pt-1">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={Boolean(formData.showPlCode)}
                            onChange={(e) =>
                                setFormData(prev => prev ? { ...prev, showPlCode: e.target.checked } : prev)
                            }
                            className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                        />
                        <span>Show PL code before item name</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={Boolean(formData.mergeSecurityColumns)}
                            onChange={(e) =>
                                setFormData(prev => {
                                  if (!prev) return prev;
                                  const nextMerge = e.target.checked;
                                  const currentCols = prev.boltsConfig?.columns?.length
                                      ? prev.boltsConfig.columns
                                      : DEFAULT_BOLTS_COLUMNS;
                                  const nextCols = currentCols.map((c) =>
                                      ['bank_piv', 'bond_no', 'bid_bond_expired_on', 'remarks'].includes(c.key)
                                          ? { ...c, mergeRows: nextMerge }
                                          : c
                                  );
                                  return { ...prev, mergeSecurityColumns: nextMerge, boltsConfig: { columns: nextCols } };
                                })
                            }
                            className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                        />
                        <span>Merge Bid Security &amp; Remarks across item rows</span>
                      </label>
                    </div>
                )}

                {/* Items List Editor */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        {isCircuitBreakers
                            ? `Tender Items (${(formData.items || []).length})`
                            : `Material Items (${(formData.items || []).length})`}
                      </label>
                      <p className="text-[10.5px] text-slate-500">
                        {isCircuitBreakers
                            ? 'Sets Item Description & Total Quantity (Nos) across all bidder rows'
                            : 'Repeated across every bidder block'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                          type="button"
                          onClick={handleLoadTenderMaterials}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 border border-slate-300 px-2 py-0.5 rounded bg-white"
                          title="Load items from tender materials"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Load from tender materials
                      </button>
                      <button
                          type="button"
                          onClick={handleAddItem}
                          disabled={(formData.items || []).length >= 8}
                          className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] hover:text-[#6B0720] font-semibold disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Item
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {(formData.items || []).map((it, iIdx) =>
                        isCircuitBreakers ? (
                            <div key={iIdx} className="bg-white p-2.5 rounded-lg border border-slate-200 space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-600 text-[11px]">Item #{iIdx + 1}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                      type="button"
                                      onClick={() => handleMoveItem(iIdx, -1)}
                                      disabled={iIdx === 0}
                                      className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                      title="Move up"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                      type="button"
                                      onClick={() => handleMoveItem(iIdx, 1)}
                                      disabled={iIdx >= (formData.items || []).length - 1}
                                      className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                      title="Move down"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                      type="button"
                                      onClick={() => handleRemoveItem(iIdx)}
                                      disabled={(formData.items || []).length <= 1}
                                      className="p-0.5 text-slate-400 hover:text-red-500 disabled:opacity-30"
                                      title="Remove item"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-12 gap-2">
                                <div className="col-span-9 space-y-1">
                                  <label className="block text-[11px] font-semibold text-slate-700">
                                    Item Description
                                  </label>
                                  <textarea
                                      rows={2}
                                      value={it.description}
                                      onChange={(e) => handleItemChange(iIdx, 'description', e.target.value)}
                                      placeholder="e.g., Moulded Case Circuit Breakers (MCCB) 1600A - 4 Pole..."
                                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-[#8B0A2B] focus:border-[#8B0A2B]"
                                  />
                                </div>
                                <div className="col-span-3 space-y-1">
                                  <label className="block text-[11px] font-semibold text-slate-700">
                                    Total Quantity (Nos)
                                  </label>
                                  <input
                                      type="text"
                                      value={it.qty}
                                      onChange={(e) => handleItemChange(iIdx, 'qty', e.target.value)}
                                      placeholder="10"
                                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-center text-xs font-medium focus:ring-1 focus:ring-[#8B0A2B] focus:border-[#8B0A2B]"
                                  />
                                </div>
                              </div>
                            </div>
                        ) : (
                            <div key={iIdx} className="flex items-center gap-1.5 bg-white p-2 rounded border border-slate-200 text-xs">
                              <span className="w-4 text-center font-bold text-slate-400">{iIdx + 1}</span>
                              <input
                                  type="text"
                                  value={it.description}
                                  onChange={(e) => handleItemChange(iIdx, 'description', e.target.value)}
                                  placeholder="Item Description"
                                  className="flex-1 min-w-0 px-1.5 py-1 border border-slate-300 rounded text-xs"
                                  title="Item Description"
                              />
                              <input
                                  type="text"
                                  value={it.qty}
                                  onChange={(e) => handleItemChange(iIdx, 'qty', e.target.value)}
                                  placeholder="Qty"
                                  className="w-20 px-1.5 py-1 border border-slate-300 rounded text-center text-xs"
                                  title="Quantity"
                              />
                              <input
                                  type="text"
                                  value={it.unit}
                                  onChange={(e) => handleItemChange(iIdx, 'unit', e.target.value)}
                                  placeholder="Unit"
                                  className="w-12 px-1 py-1 border border-slate-300 rounded text-center text-xs"
                                  title="Unit"
                              />
                              <button
                                  type="button"
                                  onClick={() => handleMoveItem(iIdx, -1)}
                                  disabled={iIdx === 0}
                                  className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                  title="Move up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                  type="button"
                                  onClick={() => handleMoveItem(iIdx, 1)}
                                  disabled={iIdx >= (formData.items || []).length - 1}
                                  className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                  title="Move down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                  type="button"
                                  onClick={() => handleRemoveItem(iIdx)}
                                  disabled={(formData.items || []).length <= 1}
                                  className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30"
                                  title="Remove item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                        )
                    )}
                  </div>
                </div>

                {/* Bolts & Nuts Table Designer (Columns) */}
                {isBoltsNuts && (() => {
                  const boltsCols =
                      formData.boltsConfig?.columns && formData.boltsConfig.columns.length > 0
                          ? formData.boltsConfig.columns
                          : DEFAULT_BOLTS_COLUMNS;
                  const normalizedPreview = normalizeBoltsColumnWidths(boltsCols);
                  const widthLookup = new Map(normalizedPreview.map((c) => [c.id, c.widthPct]));

                  const updateBoltsColumns = (nextCols: BoltsColumnDef[]) => {
                    setFormData((prev) =>
                        prev ? { ...prev, boltsConfig: { columns: nextCols } } : prev
                    );
                  };

                  return (
                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <button
                              type="button"
                              onClick={() => setIsBoltsDesignerOpen((v) => !v)}
                              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider hover:text-[#8B0A2B]"
                          >
                            {isBoltsDesignerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            <span>Table Designer — Columns ({boltsCols.filter((c) => c.visible !== false).length}/{boltsCols.length})</span>
                          </button>
                          <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm('Reset columns, widths, and row settings to official Excel default?')) return;
                                setFormData((prev) => {
                                  if (!prev) return prev;
                                  return {
                                    ...prev,
                                    rowCount: 3,
                                    showPlCode: false,
                                    mergeSecurityColumns: false,
                                    boltsConfig: createDefaultBoltsConfig(),
                                    items: createDefaultBoltsItems()
                                  };
                                });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2 py-0.5 rounded"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Reset to Excel Default
                          </button>
                        </div>

                        {isBoltsDesignerOpen && (
                            <div className="space-y-2 bg-white p-2.5 rounded-lg border border-slate-200">
                              <div className="flex items-center justify-between text-[11px] text-slate-500 pb-1 border-b border-slate-100">
                                <span>Edit headers, show/hide, reorder, add custom columns, or toggle &ldquo;Merge rows&rdquo;.</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                      const customKey = `custom_${Date.now()}`;
                                      updateBoltsColumns([
                                        ...boltsCols,
                                        {
                                          id: customKey,
                                          key: customKey,
                                          label: 'Custom Column',
                                          widthPct: 5,
                                          rowSpan: 2,
                                          visible: true,
                                          mergeRows: false,
                                          isCustom: true
                                        }
                                      ]);
                                    }}
                                    className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] font-semibold hover:underline shrink-0 ml-2"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Add Column
                                </button>
                              </div>

                              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                                {boltsCols.map((col, cIdx) => {
                                  const canToggleMerge =
                                      ['bank_piv', 'bond_no', 'bid_bond_expired_on', 'remarks'].includes(col.key) ||
                                      Boolean(col.isCustom);
                                  const pct = widthLookup.get(col.id);
                                  return (
                                      <div key={col.id} className="flex items-center gap-1.5 p-1.5 rounded border border-slate-200 bg-slate-50/70 text-[11px]">
                                        <input
                                            type="checkbox"
                                            checked={col.visible !== false}
                                            disabled={col.locked}
                                            onChange={(e) => {
                                              const next = [...boltsCols];
                                              next[cIdx] = { ...col, visible: e.target.checked };
                                              updateBoltsColumns(next);
                                            }}
                                            title={col.locked ? 'Core column cannot be hidden' : 'Show column'}
                                            className="rounded border-slate-300 text-[#8B0A2B]"
                                        />
                                        <input
                                            type="text"
                                            value={col.label}
                                            onChange={(e) => {
                                              const next = [...boltsCols];
                                              next[cIdx] = { ...col, label: e.target.value };
                                              updateBoltsColumns(next);
                                            }}
                                            className="flex-1 min-w-0 px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px]"
                                        />
                                        <span className="w-11 text-right font-mono text-[10px] text-slate-500">
                                    {pct !== undefined ? `${pct.toFixed(1)}%` : 'Hidden'}
                                  </span>
                                        {canToggleMerge && (
                                            <label className="inline-flex items-center gap-1 text-[10px] text-slate-600 cursor-pointer shrink-0" title="Merge bidder-level cell vertically across item rows">
                                              <input
                                                  type="checkbox"
                                                  checked={Boolean(col.mergeRows)}
                                                  onChange={(e) => {
                                                    const next = [...boltsCols];
                                                    next[cIdx] = { ...col, mergeRows: e.target.checked };
                                                    updateBoltsColumns(next);
                                                  }}
                                                  className="rounded border-slate-300 text-[#8B0A2B]"
                                              />
                                              <span>Merge rows</span>
                                            </label>
                                        )}
                                        <button
                                            type="button"
                                            disabled={cIdx === 0}
                                            onClick={() => {
                                              if (cIdx === 0) return;
                                              const next = [...boltsCols];
                                              const [m] = next.splice(cIdx, 1);
                                              next.splice(cIdx - 1, 0, m);
                                              updateBoltsColumns(next);
                                            }}
                                            className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                            title="Move column left"
                                        >
                                          <ArrowUp className="w-3 h-3" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={cIdx >= boltsCols.length - 1}
                                            onClick={() => {
                                              if (cIdx >= boltsCols.length - 1) return;
                                              const next = [...boltsCols];
                                              const [m] = next.splice(cIdx, 1);
                                              next.splice(cIdx + 1, 0, m);
                                              updateBoltsColumns(next);
                                            }}
                                            className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                            title="Move column right"
                                        >
                                          <ArrowDown className="w-3 h-3" />
                                        </button>
                                        {col.isCustom && (
                                            <button
                                                type="button"
                                                onClick={() => updateBoltsColumns(boltsCols.filter((_, idx) => idx !== cIdx))}
                                                className="p-0.5 text-slate-400 hover:text-red-500"
                                                title="Remove custom column"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                        )}
                                      </div>
                                  );
                                })}
                              </div>
                            </div>
                        )}
                      </div>
                  );
                })()}
              </div>
            )}

            {/* IT Equipment Table Designer (Columns & Merge rows) */}
            {isItEquipment && (() => {
              const itCols: ItColumnDef[] =
                formData.itConfig?.columns && formData.itConfig.columns.length > 0
                  ? formData.itConfig.columns
                  : DEFAULT_IT_COLUMNS;
              const normalizedPreview = normalizeItColumnWidths(itCols);
              const widthLookup = new Map(normalizedPreview.map((c) => [c.id, c.widthPct]));
              const updateItColumns = (nextCols: ItColumnDef[]) => {
                setFormData((prev) => (prev ? { ...prev, itConfig: { columns: nextCols } } : prev));
              };

              return (
                <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setIsItDesignerOpen((v) => !v)}
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider hover:text-[#8B0A2B]"
                    >
                      {isItDesignerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>Table Designer — Columns ({itCols.filter((c) => c.visible !== false).length}/{itCols.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm('Reset columns and merge settings to official IT Equipment default?')) return;
                        setFormData((prev) => {
                          if (!prev) return prev;
                          const defaultRow = getDefaultItNewItem(prev);
                          const resetBidders = (prev.bidders || []).map((b: any) =>
                            Array.isArray(b?.items) && b.items.length > 0
                              ? b
                              : syncFirstItItemToFlatFields({ ...b, items: [createEmptyItItem(defaultRow)] })
                          );
                          return {
                            ...prev,
                            itConfig: createDefaultItConfig(),
                            bidders: resetBidders
                          };
                        });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2 py-0.5 rounded"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Reset to Excel Default
                    </button>
                  </div>

                        {isItDesignerOpen && (
                          <div className="space-y-2 bg-white p-2.5 rounded-lg border border-slate-200">
                            <div className="flex items-center justify-between text-[11px] text-slate-500 pb-1 border-b border-slate-100">
                              <span>Show/hide, rename, reorder, add custom columns, or toggle &ldquo;Merge rows&rdquo;.</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const customKey = `custom_${Date.now()}`;
                                  updateItColumns([
                                    ...itCols,
                                    {
                                      id: customKey,
                                      key: customKey,
                                      label: 'Custom Column',
                                      widthPct: 6,
                                      rowSpan: 1,
                                      visible: true,
                                      mergeRows: false,
                                      isCustom: true,
                                      type: 'text',
                                      align: 'left'
                                    }
                                  ]);
                                }}
                                className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] font-semibold hover:underline shrink-0 ml-2"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Add Column
                              </button>
                            </div>

                            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                              {itCols.map((col, cIdx) => {
                                const pct = widthLookup.get(col.id);
                                return (
                                  <div key={col.id} className="flex items-center gap-1.5 p-1.5 rounded border border-slate-200 bg-slate-50/70 text-[11px]">
                                    <input
                                      type="checkbox"
                                      checked={col.visible !== false}
                                      disabled={col.locked}
                                      onChange={(e) => {
                                        const next = [...itCols];
                                        next[cIdx] = { ...col, visible: e.target.checked };
                                        updateItColumns(next);
                                      }}
                                      title={col.locked ? 'Core column cannot be hidden' : 'Show column'}
                                      className="rounded border-slate-300 text-[#8B0A2B]"
                                    />
                                    <input
                                      type="text"
                                      value={col.label}
                                      onChange={(e) => {
                                        const next = [...itCols];
                                        next[cIdx] = { ...col, label: e.target.value };
                                        updateItColumns(next);
                                      }}
                                      className="flex-1 min-w-0 px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px]"
                                    />
                                    <span className="w-11 text-right font-mono text-[10px] text-slate-500">
                                      {col.visible !== false && pct !== undefined ? `${pct.toFixed(1)}%` : 'Hidden'}
                                    </span>
                                    <label
                                      className="inline-flex items-center gap-1 text-[10px] text-slate-600 cursor-pointer shrink-0"
                                      title="Merge bidder-level cell vertically across all item rows in a bidder block"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={Boolean(col.mergeRows)}
                                        onChange={(e) => {
                                          const next = [...itCols];
                                          next[cIdx] = { ...col, mergeRows: e.target.checked };
                                          updateItColumns(next);
                                        }}
                                        className="rounded border-slate-300 text-[#8B0A2B]"
                                      />
                                      <span>Merge rows</span>
                                    </label>
                                    <button
                                      type="button"
                                      disabled={cIdx === 0}
                                      onClick={() => {
                                        if (cIdx === 0) return;
                                        const next = [...itCols];
                                        const [m] = next.splice(cIdx, 1);
                                        next.splice(cIdx - 1, 0, m);
                                        updateItColumns(next);
                                      }}
                                      className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                      title="Move column left"
                                    >
                                      <ArrowUp className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={cIdx >= itCols.length - 1}
                                      onClick={() => {
                                        if (cIdx >= itCols.length - 1) return;
                                        const next = [...itCols];
                                        const [m] = next.splice(cIdx, 1);
                                        next.splice(cIdx + 1, 0, m);
                                        updateItColumns(next);
                                      }}
                                      className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                      title="Move column right"
                                    >
                                      <ArrowDown className="w-3 h-3" />
                                    </button>
                                    {col.isCustom && (
                                      <button
                                        type="button"
                                        onClick={() => updateItColumns(itCols.filter((_, idx) => idx !== cIdx))}
                                        className="p-0.5 text-slate-400 hover:text-red-500"
                                        title="Remove custom column"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
              );
            })()}

            {/* Lot-wise Bids (Unserviceable Items) Specific Fields */}
            {isLotWise && (
              <div className="space-y-4 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Bid Security (Optional)</label>
                  <AmountInput
                    value={formData.bidSecurityAmount || ''}
                    onValueChange={(val) => setFormData(prev => prev ? { ...prev, bidSecurityAmount: val } : prev)}
                    placeholder="e.g. Rs. 50,000/- (leave blank if none)"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium focus:ring-1 focus:ring-[#8B0A2B]"
                  />
                  <p className="text-[10.5px] text-slate-500">Group header columns 7–10</p>
                </div>

                {/* Number of Lots per Bidder Block */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Number of Lots per Bidder ({formData.lotCount || 6})
                    </label>
                    <span className="text-[11px] text-slate-400">Default 6 (Range 1–20)</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={1}
                      max={20}
                      value={formData.lotCount || 6}
                      onChange={(e) => handleLotCountChange(parseInt(e.target.value, 10))}
                      className="flex-1 accent-[#8B0A2B]"
                    />
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={formData.lotCount || 6}
                      onChange={(e) => handleLotCountChange(parseInt(e.target.value, 10))}
                      className="w-16 px-2 py-1 text-center border border-slate-300 rounded-md text-sm font-semibold text-slate-800"
                    />
                  </div>
                </div>
              </div>
            )}

            {isCivil && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2.5">
                    <div>
                      <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                        Bill Structure Format
                      </label>
                      <p className="text-[11px] text-slate-500">
                        Choose between the 3 separate bills or a single combined total row.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                          type="button"
                          onClick={() => handleCivilStructureModeChange('multi_bill')}
                          className={`text-left p-2.5 rounded-lg border text-xs transition ${
                              (formData.civilStructureMode || 'multi_bill') === 'multi_bill'
                                  ? 'bg-[#8B0A2B]/10 border-[#8B0A2B] text-[#8B0A2B] font-semibold ring-1 ring-[#8B0A2B]'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                      >
                        <div className="font-bold">3 Separate Bills</div>
                        <div className="text-[10.5px] opacity-80 mt-0.5">
                          Preliminaries, Demolition, Construction of road
                        </div>
                      </button>

                      <button
                          type="button"
                          onClick={() => handleCivilStructureModeChange('single_total')}
                          className={`text-left p-2.5 rounded-lg border text-xs transition ${
                              formData.civilStructureMode === 'single_total'
                                  ? 'bg-[#8B0A2B]/10 border-[#8B0A2B] text-[#8B0A2B] font-semibold ring-1 ring-[#8B0A2B]'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                      >
                        <div className="font-bold">Single Combined Row</div>
                        <div className="text-[10.5px] opacity-80 mt-0.5">
                          One total row instead of Bills 01–03
                        </div>
                      </button>
                    </div>

                    {formData.civilStructureMode === 'single_total' && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-200">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[11px] font-semibold text-slate-700">
                              Combined Row Label
                            </label>
                            <button
                                type="button"
                                onClick={() => {
                                  const rawDesc = (
                                      formData.tenderDetails?.description ||
                                      formData.tenderDescription ||
                                      ''
                                  )
                                      .replace(/^opening\s+schedule\s+for\s+/i, '')
                                      .trim();

                                  if (rawDesc) {
                                    handleCivilSingleTotalLabelChange(
                                        `Total Amount for ${rawDesc} (Sub Total . 01)`
                                    );
                                  }
                                }}
                                className="text-[11px] font-semibold text-[#8B0A2B] hover:underline"
                            >
                              Use tender description
                            </button>
                          </div>

                          <textarea
                              rows={2}
                              value={formData.civilSingleTotalLabel ?? DEFAULT_CIVIL_SINGLE_TOTAL_LABEL}
                              onChange={(e) => handleCivilSingleTotalLabelChange(e.target.value)}
                              placeholder={DEFAULT_CIVIL_SINGLE_TOTAL_LABEL}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] resize-none"
                          />

                          <p className="text-[10.5px] text-slate-500">
                            Replaces Bill No. 01, 02, and 03 in both the bidder entry form and the sheet preview.
                          </p>
                          <div className="pt-1.5">
                            <label className="text-[11px] font-semibold text-slate-700 block mb-0.5">
                              Bid Bond Amount (optional, shown under Bid Bond)
                            </label>
                            <input
                              type="text"
                              value={formData.bidSecurityAmount || ''}
                              onChange={(e) => setFormData((prev) => (prev ? { ...prev, bidSecurityAmount: e.target.value } : prev))}
                              placeholder="e.g. Rs.20,000.00"
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                            />
                          </div>
                        </div>
                    )}
                  </div>

                  <CivilBoqControls
                      sheetType={formData.sheetType as 'civil_boq_numbered' | 'civil_boq_named'}
                      biddersPerPage={Number(formData.civilBiddersPerPage) || (isCivilNumbered ? 6 : 4)}
                      onBiddersPerPageChange={(val) => setFormData((prev) => (prev ? { ...prev, civilBiddersPerPage: val } : prev))}
                      showBidBond={formData.civilShowBidBond !== false}
                      onShowBidBondChange={(val) => setFormData((prev) => (prev ? { ...prev, civilShowBidBond: val } : prev))}
                      showDuplicate={formData.civilShowDuplicate !== false}
                      onShowDuplicateChange={(val) => setFormData((prev) => (prev ? { ...prev, civilShowDuplicate: val } : prev))}
                      showRemarks={formData.civilShowRemarks !== false}
                      onShowRemarksChange={(val) => setFormData((prev) => (prev ? { ...prev, civilShowRemarks: val } : prev))}
                      formOfBidPageNo={String((formData as any).civilFormOfBidPageNo || '')}
                      onFormOfBidPageNoChange={(val) => setFormData((prev) => (prev ? { ...prev, civilFormOfBidPageNo: val } as any : prev))}
                      vatPct={(formData as any).civilVatPct ?? 18}
                      onVatPctChange={(val) => setFormData((prev) => (prev ? { ...prev, civilVatPct: val } as any : prev))}
                      showDiscount={(formData as any).civilShowDiscount !== false}
                      onShowDiscountChange={(val) => setFormData((prev) => (prev ? { ...prev, civilShowDiscount: val } as any : prev))}
                      showProvisional={(formData as any).civilShowProvisional !== false}
                      onShowProvisionalChange={(val) => setFormData((prev) => (prev ? { ...prev, civilShowProvisional: val } as any : prev))}
                      showVat={(formData as any).civilShowVat !== false}
                      onShowVatChange={(val) => setFormData((prev) => (prev ? { ...prev, civilShowVat: val } as any : prev))}
                      billItems={civilRawBillItems}
                      onBillItemsChange={(items) =>
                          setFormData((prev) =>
                              prev ? { ...prev, civilBillItems: stripSingleRows(items) } : prev
                          )
                      }
                  />
                </div>
            )}

            {/* Janitorial Services Specific Fields */}
            {isJanitorial && (
              <div className="space-y-4 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Sheet Heading Text</label>
                  <input
                    type="text"
                    value={formData.companyHeading !== undefined && formData.companyHeading !== null && formData.companyHeading !== '' ? formData.companyHeading : 'Electricity Distribution Lanka (Private) Limied'}
                    onChange={(e) => setFormData(prev => prev ? { ...prev, companyHeading: e.target.value } : prev)}
                    placeholder="Electricity Distribution Lanka (Private) Limied"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium focus:ring-1 focus:ring-[#8B0A2B]"
                  />
                  <p className="text-[10.5px] text-slate-500">Top heading centered text (exact spelling: Limied)</p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Bid Security Amount</label>
                  <AmountInput
                    value={formData.bidSecurityAmount || 'Rs.50,000.00'}
                    onValueChange={(val) => setFormData(prev => prev ? { ...prev, bidSecurityAmount: val } : prev)}
                    placeholder="Rs.50,000.00"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium focus:ring-1 focus:ring-[#8B0A2B]"
                  />
                  <p className="text-[10.5px] text-slate-500">Displayed in the "Value of Bid Security" group header (Bank / Bond No / Expiry)</p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Total Row Label</label>
                  <textarea
                    rows={2}
                    value={formData.totalRowLabel || 'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)'}
                    onChange={(e) => setFormData(prev => prev ? { ...prev, totalRowLabel: e.target.value } : prev)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs focus:ring-1 focus:ring-[#8B0A2B] resize-none"
                  />
                  <p className="text-[10.5px] text-slate-500">Label shown in the Total row at the bottom of each bidder block</p>
                </div>

                {/* Work Locations Table Editor */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Work Location Rows ({(formData.locationRows || []).length})
                      </label>
                      <p className="text-[10.5px] text-slate-500">
                        Location names repeated in every bidder block (enter Janitors, Supervisors &amp; Price per bidder below)
                      </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleAddLocationRow}
                        disabled={(formData.locationRows || []).length >= 10}
                        className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] hover:text-[#6B0720] font-semibold disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Location
                    </button>
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {(formData.locationRows || []).map((loc, lIdx) => (
                        <div key={lIdx} className="flex items-center gap-1.5 bg-white p-2 rounded border border-slate-200 text-xs">
                          <span className="w-4 text-center font-bold text-slate-400">{lIdx + 1}</span>
                          <input
                              type="text"
                              value={loc.name}
                              onChange={(e) => handleLocationRowChange(lIdx, 'name', e.target.value)}
                              placeholder="Location name"
                              className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs"
                              title="Location name"
                          />
                          <button
                              type="button"
                              onClick={() => handleRemoveLocationRow(lIdx)}
                              disabled={(formData.locationRows || []).length <= 1}
                              className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30"
                              title="Remove location row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Security Services Specific Fields: Bid Security Amount & 2 Description texts */}
            {isSecurity && (
              <SecurityTableDesigner
                config={securityConfig}
                onChange={(next) => {
                  setSecurityConfig(next);
                  setFormData((prev) => (prev ? ({ ...prev, security_config: next } as any) : prev));

                }}
              />
            )}

            {/* Vehicle Hiring Specific Fields: Bid Security Amount */}
            {isVehicle && (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Bid Security Amount</label>
                  <AmountInput
                    value={formData.bidSecurityAmount || '5,000/-'}
                    defaultSuffix="/-"
                    onValueChange={(val) => setFormData(prev => prev ? { ...prev, bidSecurityAmount: val } : prev)}
                    placeholder="5,000/-"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium focus:ring-1 focus:ring-[#8B0A2B]"
                  />
                  <p className="text-[10.5px] text-slate-500">Displayed in group header #11-14</p>
                </div>
              </div>
            )}

            {/* BIDDER DETAILS (N) Area */}
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      BIDDER DETAILS ({(formData.bidders || []).length})
                    </label>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600 border border-slate-200">
                      {isCivil
                        ? `Max 24 (${getBiddersPerPage()} per page)`
                        : isCanteen
                          ? 'Max 3 per page'
                          : isItEquipment
                            ? (() => {
                                const totalItRows = (formData.bidders || []).reduce(
                                  (sum: number, b: any) => sum + Math.max(1, Array.isArray(b?.items) ? b.items.length : 1),
                                  0
                                );
                                return `${totalItRows} item row${totalItRows === 1 ? '' : 's'} — Up to about ${itMaxRowsAtScale1} rows fit on 1 page`;
                              })()
                            : isJanitorial
                              ? 'Max 6 (2 on 1 page)'
                              : isMaterials
                                ? 'Max 8 (2 on 1 page)'
                                : isSecurity
                                  ? 'Max 8 (Up to 4 on 1 page)'
                                  : isVehicle
                                    ? 'Max 10 (Up to 5 on 1 page)'
                                    : isPoles || isLotWise
                                      ? 'Max 10 (Up to 4 on 1 page)'
                                      : 'Max 12 (Up to 5 on 1 page)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {isCanteen
                      ? 'Each bidder fills one Applicant slot (Applicant 01, 02, 03) in the opening sheet.'
                      : isItEquipment
                        ? 'Enter details per bidder and item rows. Extra item rows appear directly inside each bidder block.'
                        : 'Enter details per bidder. Each entry fills one row in the opening sheet.'}
                  </p>
                  {isItEquipment && itFitScale < 0.8 && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Many item rows are scaling the page down ({Math.round(itFitScale * 100)}%) to fit on 1 page.
                      </span>
                    </div>
                  )}
                  {isCanteen && (
                    <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.canteenShowApplicantNamesInHeader)}
                        onChange={(e) =>
                          setFormData((prev) =>
                            prev ? { ...prev, canteenShowApplicantNamesInHeader: e.target.checked } : prev
                          )
                        }
                        className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                      />
                      <span>Show applicant names in table header</span>
                    </label>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleAddBidder}
                  disabled={(formData.bidders || []).length >= getMaxBiddersForTemplate()}
                  title={(formData.bidders || []).length >= getMaxBiddersForTemplate() ? `Maximum limit of ${getMaxBiddersForTemplate()} reached` : 'Add bidder'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#8B0A2B] hover:bg-[#6b0720] text-white rounded-lg text-xs font-semibold shadow-sm disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Bidder
                </button>
              </div>

              {/* Bidder Cards List */}
              <div className="space-y-2.5">
                {(formData.bidders || []).map((bidder: any, bIdx: number) => {
                  const bId = bidder.id || bidder.bidderId || `bidder_${bIdx}`;
                  const isExpanded = expandedBidders[bId] !== false; // default open
                  const templateFields = getBidderFieldsForTemplate();
                  const displayName = isCanteen
                    ? (splitBidderNameAddress(bidder).name || `Applicant ${String(bIdx + 1).padStart(2, '0')}`)
                    : (bidder.nameAndAddress || bidder.bidderNameAddress || bidder.name || `Bidder #${bIdx + 1}`);
                  const showCanteenSetDivider = isCanteen && bIdx % 3 === 0;
                  const setNumber = Math.floor(bIdx / 3) + 1;
                  const setStart = String(bIdx + 1).padStart(2, '0');
                  const setEnd = String(bIdx + 3).padStart(2, '0');

                  return (
                    <React.Fragment key={bId}>
                      {showCanteenSetDivider && (
                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                            Page set {setNumber} (Applicants {setStart}-{setEnd})
                          </span>
                          <span className="flex-1 h-px bg-slate-200" />
                        </div>
                      )}
                      <div
                        className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden transition-all"
                      >
                      {/* Bidder Card Header */}
                      <div className="px-3 py-2 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-2">
                        <div
                          className="flex items-center gap-2 cursor-pointer flex-1 min-w-0"
                          onClick={() => setExpandedBidders(prev => ({ ...prev, [bId]: !isExpanded }))}
                        >
                          <span className="w-6 h-6 rounded-md bg-[#8B0A2B]/10 text-[#8B0A2B] font-bold text-xs flex items-center justify-center shrink-0">
                            #{bIdx + 1}
                          </span>
                          <span className="text-xs font-semibold text-slate-800 truncate" title={displayName}>
                            {displayName.trim() ? displayName.split('\n')[0].slice(0, 40) : `Bidder #${bIdx + 1}`}
                          </span>
                          <span className="text-slate-400">
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </span>
                        </div>

                        {/* Action buttons: Move Up, Move Down, Delete */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMoveBidder(bIdx, 'up')}
                            disabled={bIdx === 0}
                            className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 transition-colors"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveBidder(bIdx, 'down')}
                            disabled={bIdx === (formData.bidders || []).length - 1}
                            className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 transition-colors"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveBidder(bIdx)}
                            disabled={(formData.bidders || []).length <= 1}
                            className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-20 transition-colors"
                            title="Delete Bidder"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Bidder Card Body (when expanded) */}
                      {isExpanded && (
                        <div className="p-3 bg-white space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {templateFields.filter((f) => f.inForm !== false).map((field) => {
                              const val = getBidderFieldValue(bidder, field.key);
                              const isBidderNameField =
                                field.key === 'col_0' ||
                                field.key === 'bidderNameAddress' ||
                                field.key === 'nameAndAddress';
                              const isFullWidth = field.type === 'textarea' || field.type === 'bank_piv' || isBidderNameField;

                              return (
                                <div
                                  key={field.key}
                                  className={`space-y-1 ${isFullWidth ? 'sm:col-span-2' : ''}`}
                                >
                                  <label className="text-[11px] font-semibold text-slate-700 flex items-center justify-between">
                                    <span>{field.label}</span>
                                    {field.type === 'currency' && (
                                      <span className="text-[10px] text-slate-400 font-normal">LKR</span>
                                    )}
                                  </label>

                                  {isCanteen && isBidderNameField ? (
                                    (() => {
                                      const { name: appName, address: appAddr } = splitBidderNameAddress(bidder);
                                      const currentSupplierId =
                                        bidder.supplierId ||
                                        (bidder.bidderId && !String(bidder.bidderId).startsWith('b_')
                                          ? String(bidder.bidderId)
                                          : null);
                                      const usedSupplierSlots: Record<string, number> = {};
                                      (formData.bidders || []).forEach((otherB: any, oIdx: number) => {
                                        const sid =
                                          otherB?.supplierId ||
                                          (otherB?.bidderId && !String(otherB.bidderId).startsWith('b_')
                                            ? String(otherB.bidderId)
                                            : null);
                                        if (sid) usedSupplierSlots[sid] = oIdx + 1;
                                      });
                                      return (
                                        <CanteenApplicantCombobox
                                          slotNumber={bIdx + 1}
                                          value={{
                                            name: appName,
                                            address: appAddr,
                                            supplierId: currentSupplierId,
                                            addressEditedForSheet: Boolean(bidder.addressEditedForSheet)
                                          }}
                                          tenderBidders={formData.tenderDetails?.bidders || []}
                                          usedSupplierSlots={usedSupplierSlots}
                                          canAddSupplier={canAddSupplier}
                                          onChange={(next) => {
                                            setFormData((prev: any) => {
                                              if (!prev) return prev;
                                              const nextBidders = [...(prev.bidders || [])];
                                              const cur = { ...(nextBidders[bIdx] || {}) };
                                              cur.applicantName = next.name;
                                              cur.applicantAddress = next.address;
                                              cur.supplierId = next.supplierId;
                                              cur.bidderId = next.supplierId || cur.id || null;
                                              cur.addressEditedForSheet = Boolean(next.addressEditedForSheet);
                                              cur.name = next.name;
                                              cur.address = next.address;
                                              const combined = [next.name.trim(), next.address.trim()].filter(Boolean).join('\n');
                                              cur.nameAndAddress = combined;
                                              cur.bidderNameAddress = combined;
                                              cur.nameAddressText = combined;
                                              nextBidders[bIdx] = cur;
                                              return { ...prev, bidders: nextBidders };
                                            });
                                          }}
                                        />
                                      );
                                    })()
                                  ) : isBidderNameField ? (
                                    <div
                                      onFocusCapture={isItEquipment ? () => focusField(`bidder-${bIdx}-name`) : undefined}
                                      onBlurCapture={isItEquipment ? blurField : undefined}
                                    >
                                      <BidderSelect
                                        value={{
                                          bidderId: bidder.bidderId || null,
                                          name: bidder.name || '',
                                          address: bidder.address || '',
                                          nameAddressText: val,
                                          isEditedSnapshot: Boolean(bidder.isEditedSnapshot)
                                        }}
                                        alreadySelectedIds={formData.bidders
                                          .map((b: any) => b?.bidderId)
                                          .filter(Boolean)}
                                        onChange={(next: BidderSelectionValue) => {
                                          setFormData((prev: any) => {
                                            const nextBidders = [...prev.bidders];
                                            const current = { ...(nextBidders[bIdx] || {}) };
                                            current.bidderId = next.bidderId || null;
                                            current.name = next.name || '';
                                            current.address = next.address || '';
                                            current.nameAddressText = next.nameAddressText;
                                            current.isEditedSnapshot = Boolean(next.isEditedSnapshot);
                                            if (field.key === 'col_0') {
                                              current.values = { ...(current.values || {}), col_0: next.nameAddressText };
                                            } else {
                                              current[field.key] = next.nameAddressText;
                                            }
                                            nextBidders[bIdx] = current;
                                            return { ...prev, bidders: nextBidders };
                                          });
                                          if (isItEquipment) triggerFlash(`bidder-${bIdx}-name`);
                                        }}
                                      />
                                    </div>
                                  ) : field.type === 'textarea' ? (
                                    <textarea
                                      rows={2}
                                      value={val}
                                      onChange={(e) => handleBidderFieldChange(bIdx, field.key, e.target.value)}
                                      placeholder={`Enter ${field.label.toLowerCase()}...`}
                                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] resize-none"
                                    />
                                  ) : field.key === 'materialsPricePerMonth' || field.key === 'vatPerMonth' ? (
                                    <div className="relative flex items-center">
                                      <span className="absolute left-2.5 text-[11px] font-medium text-slate-400 pointer-events-none select-none">
                                        Rs.
                                      </span>
                                      <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        inputMode="decimal"
                                        value={val}
                                        onChange={(e) => {
                                          const raw = e.target.value;
                                          if (raw === '' || Number(raw) >= 0) {
                                            handleBidderFieldChange(bIdx, field.key, raw);
                                          }
                                        }}
                                        placeholder="0.00"
                                        className="w-full pl-8 pr-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                      />
                                    </div>
                                  ) : formData.sheetType === 'janitorial_services' &&
                                    (field.key === 'janitorialServicesPricePerMonth' || field.key === 'totalPerYearWithVat') ? (
                                    (() => {
                                      const totals = calcJanitorialTotals(bidder, formData.locationRows);
                                      const computedVal =
                                        field.key === 'janitorialServicesPricePerMonth' ? totals.f : totals.totalPerYear;
                                      return (
                                        <div className="relative flex items-center">
                                          <span className="absolute left-2.5 text-[11px] font-medium text-slate-400 pointer-events-none select-none">
                                            Rs.
                                          </span>
                                          <input
                                            type="text"
                                            readOnly
                                            value={computedVal ? formatAmount(computedVal) : ''}
                                            placeholder="0.00"
                                            className="w-full pl-8 pr-12 py-1.5 bg-slate-100 border border-slate-200 rounded-md text-xs text-slate-800 cursor-default"
                                          />
                                          <span className="absolute right-2 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-semibold">
                                            Auto
                                          </span>
                                        </div>
                                      );
                                    })()
                                  ) : field.key === 'noOfShifts' ? (
                                    <input
                                      type="number"
                                      min="1"
                                      step="1"
                                      inputMode="numeric"
                                      value={val}
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        if (raw === '' || /^[1-9]\d*$/.test(raw)) {
                                          handleBidderFieldChange(bIdx, field.key, raw);
                                        }
                                      }}
                                      placeholder="e.g. 2"
                                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                    />
                                  ) : field.key === 'fuelEconomy' ? (
                                    <div className="relative flex items-center">
                                      <input
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        value={val}
                                        onChange={(e) => handleBidderFieldChange(bIdx, field.key, e.target.value)}
                                        placeholder="e.g. 12.5"
                                        className="w-full pl-2.5 pr-12 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                      />
                                      <span className="absolute right-2.5 text-[11px] font-medium text-slate-400 pointer-events-none select-none">
                                        km/L
                                      </span>
                                    </div>
                                  ) : field.type === 'bank_piv' ? (
                                    <BankPivInput
                                      legacyText={val || bidder.securityBank || bidder.bankPiv || ''}
                                      bidSecurity={bidder.bidSecurity}
                                      bondType={bidder.bondType || bidder.securityType || ''}
                                      onChange={(nextBs, printed) => handleBidderBankPivChange(bIdx, field.key, nextBs, printed)}
                                      ariaLabel={field.label}
                                    />
                                  ) : field.type === 'date' ? (
                                    (() => {
                                      const parsedIso = parseBidBondExpiryToIso(val);
                                      const isUnparsableLegacy = Boolean(val && val.trim() !== '' && parsedIso === null);
                                      const isBeforeOpening = Boolean(parsedIso && isExpiryBeforeOpeningDate(parsedIso, formData.openingDate));
                                      return (
                                        <div className="space-y-1">
                                          <DatePicker
                                            value={parsedIso || ''}
                                            onChange={(e) => handleBidderFieldChange(bIdx, field.key, e.target.value)}
                                            placeholder="dd/mm/yyyy"
                                            className="!h-auto !py-1.5 !pl-2.5 !text-xs !bg-slate-50 !border-slate-200 focus:!bg-white focus:!ring-1"
                                          />
                                          {isUnparsableLegacy && (
                                            <div className="flex items-center justify-between text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
                                              <span className="truncate">Old value: {val}</span>
                                              <button
                                                type="button"
                                                onClick={() => handleBidderFieldChange(bIdx, field.key, '')}
                                                className="font-semibold underline hover:text-amber-950 ml-2 shrink-0"
                                              >
                                                Clear
                                              </button>
                                            </div>
                                          )}
                                          {isBeforeOpening && (
                                            <p className="text-[11px] text-amber-700 font-medium">
                                              Expiry is before the opening date
                                            </p>
                                          )}
                                        </div>
                                      );
                                    })()
                                  ) : field.type === 'yes_no' ? (
                                    <YesNoSelect
                                      value={val}
                                      onValueChange={(next) => handleBidderFieldChange(bIdx, field.key, next)}
                                      aria-label={field.label}
                                    />
                                  ) : field.type === 'currency' ? (
                                    <AmountInput
                                      value={val}
                                      onValueChange={(raw) => handleBidderFieldChange(bIdx, field.key, raw)}
                                      placeholder="e.g. 50,000.00"
                                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                    />
                                  ) : (
                                    <input
                                      type={field.type === 'number' ? 'number' : 'text'}
                                      value={val}
                                      onChange={(e) => handleBidderFieldChange(bIdx, field.key, e.target.value)}
                                      placeholder={`Enter ${field.label.toLowerCase()}...`}
                                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          {isSecurity && (() => {
                            const rateCols = securityConfig.columns.filter(
                                (c) => !c.hidden && !c.mergeAcrossBlock && c.id !== 'description'
                            );
                            const legacyRow0Map: Record<string, string> = {
                              price_with_comm: 'ratesShiftWithoutFirearms',
                              price_c: 'priceC',
                              epf_paid_to_emp: 'epfEmployeeD',
                              etf_paid_to_emp: 'etfEmployeeE',
                              epf_paid_from_emp: 'epfShiftF',
                              price_incl_epf: 'priceInclEpfCF',
                              commission_12hr: 'commission12Hr',
                              total_excl_vat: 'totalCostExclVat',
                              vat_component: 'vatComponent'
                            };

                            return (
                                <div className="pt-2 border-t border-slate-100 space-y-3">
                                  {securityConfig.rowTemplates.map((rt, rIdx) => {
                                    const descLabel = rt.description
                                        .replace(/\{days\}/gi, String(securityConfig.labels.daysCount || 366))
                                        .replace(/366/g, String(securityConfig.labels.daysCount || 366));

                                    if (rt.layout === 'merged') {
                                      const totalVal = resolveSecurityMergedTotal(bidder, rIdx);
                                      const fieldKey =
                                        rIdx === 1
                                          ? `bidder-${bIdx}-totalRowB`
                                          : rIdx === 3
                                            ? `bidder-${bIdx}-totalRowD`
                                            : `bidder-${bIdx}-row_${rIdx}_total`;
                                      const shiftContextLabel =
                                        rIdx === 1
                                          ? `${descLabel} - Row B (12 hr shift without firearms)`
                                          : rIdx === 3
                                            ? `${descLabel} - Row D (9 hr shift with firearms)`
                                            : `Row ${rIdx + 1}: ${descLabel}`;
                                      const prevRowIdx = rIdx - 1;
                                      const prevRateRaw =
                                        prevRowIdx >= 0
                                          ? (bidder[`row_${prevRowIdx}_price_with_comm`] ??
                                            bidder.values?.[`row_${prevRowIdx}_price_with_comm`] ??
                                            (prevRowIdx === 0
                                              ? (bidder.ratesShiftWithoutFirearms ?? bidder.values?.ratesShiftWithoutFirearms)
                                              : ''))
                                          : '';
                                      const prevRateFormatted = formatMoneyFixed2(prevRateRaw);
                                      const prevRowLetter = rIdx === 1 ? 'Row A' : rIdx === 3 ? 'Row C' : `Row ${prevRowIdx + 1}`;
                                      return (
                                          <div
                                              key={rt.id || rIdx}
                                              className="p-2.5 bg-amber-50/50 border border-amber-200/80 rounded-lg space-y-1"
                                          >
                                            <label className="text-[11px] font-bold text-slate-800 flex items-center justify-between gap-2">
                                              <span>{shiftContextLabel}</span>
                                              <span className="text-[10px] text-slate-400 font-normal shrink-0">LKR</span>
                                            </label>
                                            <AmountInput
                                                formatDecimalsOnBlur
                                                value={totalVal}
                                                onValueChange={(raw) =>
                                                    handleSecurityRowFieldChange(bIdx, rIdx, 'total', raw, true)
                                                }
                                                onFocus={() => focusField(fieldKey)}
                                                onBlur={blurField}
                                                placeholder="e.g. 123,000,000.00"
                                                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                            />
                                            {prevRateFormatted && (
                                              <p className="text-[10.5px] text-slate-500">
                                                Per-person price ({prevRowLetter}): LKR {prevRateFormatted} (enter total manually)
                                              </p>
                                            )}
                                          </div>
                                      );
                                    }

                                    return (
                                        <div
                                            key={rt.id || rIdx}
                                            className="p-2.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2"
                                        >
                                          <div className="text-[11px] font-bold text-slate-800 border-b border-slate-200 pb-1">
                                            Row {rIdx + 1}: {descLabel}
                                          </div>
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {rateCols.map((col) => {
                                              let cellVal =
                                                  bidder[`row_${rIdx}_${col.id}`] ??
                                                  bidder.values?.[`row_${rIdx}_${col.id}`];
                                              if ((cellVal === undefined || cellVal === '') && rIdx === 0 && legacyRow0Map[col.id]) {
                                                cellVal =
                                                    bidder[legacyRow0Map[col.id]] ??
                                                    bidder.values?.[legacyRow0Map[col.id]];
                                              }
                                              return (
                                                  <div key={col.id} className="space-y-1">
                                                    <label className="text-[10.5px] font-semibold text-slate-700 flex items-center justify-between">
                                                      <span>{col.header}</span>
                                                      <span className="text-[10px] text-slate-400 font-normal">LKR</span>
                                                    </label>
                                                    <AmountInput
                                                        formatDecimalsOnBlur
                                                        value={cellVal !== undefined && cellVal !== null ? String(cellVal) : ''}
                                                        onValueChange={(raw) =>
                                                            handleSecurityRowFieldChange(bIdx, rIdx, col.id, raw, false)
                                                        }
                                                        placeholder="0.00"
                                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                                    />
                                                  </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                    );
                                  })}
                                </div>
                            );
                          })()}
                          {formData.sheetType === 'janitorial_services' && (() => {
                            const templateLocs = (formData.locationRows && formData.locationRows.length > 0)
                                ? formData.locationRows
                                : [
                                  { name: 'Office of Electrical Engineer (Horana)' },
                                  { name: 'Horana Consumer Service Centre' },
                                  { name: 'Ingiriya Consumer Service Centre' },
                                  { name: 'Bulathsinghala Consumer Service Centre' },
                                  { name: 'Moragahahena Consumer Service Centre' },
                                  { name: 'Horana Area' }
                                ];
                            const bidderLocs = getIndependentJanitorialLocations(bidder, templateLocs);
                            const firstBidderLocs = bIdx > 0
                                ? getIndependentJanitorialLocations(formData.bidders?.[0], templateLocs)
                                : [];

                            const updateLocations = (nextLocs: JanitorialLocRow[]) => {
                              setFormData((prev) => {
                                if (!prev) return prev;
                                const nextBidders = [...(prev.bidders || [])];
                                const target = { ...(nextBidders[bIdx] || {}) } as any;
                                target.locations = nextLocs.map((item) => ({ ...item }));
                                nextBidders[bIdx] = target;
                                return { ...prev, bidders: nextBidders };
                              });
                            };
                            const patchLoc = (lIdx: number, patch: Partial<JanitorialLocRow>) => {
                              const next = [...bidderLocs];
                              next[lIdx] = { ...next[lIdx], ...patch };
                              updateLocations(next);
                            };

                            const priceFields: Array<{ key: 'totalPricePerMonth' | 'materialsPrice' | 'janitorialPrice' | 'vatComponent' | 'totalPerYear'; label: string }> = [
                              { key: 'totalPricePerMonth', label: 'Total Price per month (Excluding VAT)' },
                              { key: 'materialsPrice', label: 'Total Price for Materials & Equipments per month (excluding VAT)' },
                              { key: 'janitorialPrice', label: 'Total Price for Janitorial Services (incl. expenses of materials & employees) per month (Excluding VAT)' },
                              { key: 'vatComponent', label: 'Total VAT Component' },
                              { key: 'totalPerYear', label: 'Total Price per Year With VAT (Rs.)' }
                            ];
                            const yearSum = sumAmt(bidderLocs.map((l) => l.totalPerYear));

                            return (
                                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                                    Work Locations ({bidderLocs.length}/10)
                                  </span>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {bIdx > 0 && firstBidderLocs.length > 0 && (
                                          <button
                                              type="button"
                                              onClick={() =>
                                                  updateLocations(
                                                      bidderLocs.map((l, idx) => ({
                                                        ...l,
                                                        janitors: firstBidderLocs[idx]?.janitors ?? l.janitors,
                                                        supervisors: firstBidderLocs[idx]?.supervisors ?? l.supervisors
                                                      }))
                                                  )
                                              }
                                              className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] font-medium text-slate-700 hover:bg-slate-50"
                                          >
                                            Copy staffing from #1
                                          </button>
                                      )}
                                      {bidderLocs.length < 10 && (
                                          <button
                                              type="button"
                                              onClick={() => updateLocations([...bidderLocs, emptyJanLoc('')])}
                                              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10.5px] font-medium text-slate-700 flex items-center gap-1"
                                          >
                                            <Plus className="w-3 h-3" /> Add Location
                                          </button>
                                      )}
                                    </div>
                                  </div>

                                  {bidderLocs.map((loc, lIdx) => (
                                      <div key={lIdx} className="p-2.5 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2">
                                        {/* Location header */}
                                        <div className="flex items-center gap-2">
                                          <span className="w-5 text-center text-[11px] font-bold text-slate-400">{lIdx + 1}</span>
                                          <input
                                              type="text"
                                              value={loc.locationName}
                                              onChange={(e) => patchLoc(lIdx, { locationName: e.target.value })}
                                              placeholder="Location name"
                                              className="flex-1 px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-semibold text-slate-800"
                                          />
                                          {bidderLocs.length > 1 && (
                                              <button
                                                  type="button"
                                                  onClick={() => updateLocations(bidderLocs.filter((_, i) => i !== lIdx))}
                                                  className="p-1 text-slate-400 hover:text-red-600"
                                                  title="Remove location"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                          )}
                                        </div>

                                        {/* Persons */}
                                        <div className="grid grid-cols-2 gap-2">
                                          <div className="space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700">Janitors</label>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                placeholder="0"
                                                value={loc.janitors}
                                                onChange={(e) => patchLoc(lIdx, { janitors: e.target.value })}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-[11px] text-center"
                                            />
                                          </div>
                                          <div className="space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700">Supervisors</label>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                placeholder="0"
                                                value={loc.supervisors}
                                                onChange={(e) => patchLoc(lIdx, { supervisors: e.target.value })}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-[11px] text-center"
                                            />
                                          </div>
                                        </div>

                                        {/* Prices */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                          {priceFields.map((pf) => (
                                              <div key={pf.key} className="space-y-0.5">
                                                <label className="text-[10.5px] font-semibold text-slate-700 flex items-start justify-between gap-1">
                                                  <span>{pf.label}</span>
                                                  <span className="text-[10px] text-slate-400 font-normal shrink-0">LKR</span>
                                                </label>
                                                <AmountInput
                                                    value={String(loc[pf.key] ?? '')}
                                                    onValueChange={(raw) => patchLoc(lIdx, { [pf.key]: raw } as Partial<JanitorialLocRow>)}
                                                    placeholder="0.00"
                                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                                />
                                              </div>
                                          ))}
                                        </div>
                                      </div>
                                  ))}

                                  <div className="flex items-center justify-between px-2.5 py-1.5 bg-amber-50/60 border border-amber-200/80 rounded-lg text-[11px]">
                                    <span className="font-semibold text-slate-700">Total Price per Year With VAT (sum of all locations)</span>
                                    <span className="font-bold text-slate-900">{yearSum ? `Rs. ${formatAmount(yearSum)}` : '—'}</span>
                                  </div>
                                </div>
                            );
                          })()}


                          {formData.sheetType === 'lot_wise_bids' && (() => {
                            const bidderLots = getBidderLots(bidder, formData.lotsPerBidder || 6);
                            const updateLots = (nextLots: LotRow[]) => {
                              setFormData((prev) => {
                                if (!prev) return prev;
                                const nextBidders = [...(prev.bidders || [])];
                                const target = { ...(nextBidders[bIdx] || {}) } as any;
                                target.lots = nextLots;
                                nextBidders[bIdx] = target;
                                return { ...prev, bidders: nextBidders };
                              });
            
                            };

                            return (
                              <div className="pt-2 border-t border-slate-100 space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-[11px] font-semibold text-slate-700">
                                    Lots ({bidderLots.length}/10)
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {bidderLots.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const first = bidderLots[0];
                                          if (!first) return;
                                          updateLots(
                                            bidderLots.map((l, idx) =>
                                              idx === 0 ? l : { ...l, bank: first.bank, branch: first.branch }
                                            )
                                          );
                                        }}
                                        className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] font-medium text-slate-700 hover:bg-slate-50"
                                      >
                                        Copy Lot 1 bank details to all
                                      </button>
                                    )}
                                    {bidderLots.length < 10 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          updateLots([
                                            ...bidderLots,
                                            {
                                              lotNo: bidderLots.length + 1,
                                              priceExclVat: '',
                                              priceInclVat: '',
                                              bank: '',
                                              branch: '',
                                              bondNo: '',
                                              bidBondExpiredOn: ''
                                            }
                                          ]);
                                        }}
                                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10.5px] font-medium text-slate-700 flex items-center gap-1"
                                      >
                                        <Plus className="w-3 h-3" /> Add Lot
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="overflow-x-auto border border-slate-200 rounded-md">
                                  <table className="w-full text-[10.5px] border-collapse">
                                    <thead className="bg-slate-50 text-slate-600">
                                      <tr>
                                        <th className="p-1 text-center font-semibold border-b border-slate-200 w-10">Lot</th>
                                        <th className="p-1 text-center font-semibold border-b border-slate-200">Price (Excl. VAT)</th>
                                        <th className="p-1 text-center font-semibold border-b border-slate-200">Price (Incl. VAT)</th>
                                        <th className="p-1 text-center font-semibold border-b border-slate-200">Bank / PIV</th>
                                        <th className="p-1 text-center font-semibold border-b border-slate-200">Branch</th>
                                        <th className="p-1 text-center font-semibold border-b border-slate-200">Bond No</th>
                                        <th className="p-1 text-center font-semibold border-b border-slate-200">Expired On</th>
                                        <th className="p-1 border-b border-slate-200 w-6"></th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {bidderLots.map((lot, lIdx) => (
                                        <tr key={lIdx} className="bg-white">
                                          <td className="p-1 text-center font-semibold text-slate-700">{lot.lotNo}</td>
                                          <td className="p-1">
                                            <input
                                              type="number"
                                              min="0"
                                              step="0.01"
                                              value={lot.priceExclVat}
                                              onChange={(e) => {
                                                const next = [...bidderLots];
                                                next[lIdx] = { ...lot, priceExclVat: e.target.value };
                                                updateLots(next);
                                              }}
                                              placeholder="0.00"
                                              className="w-full px-1.5 py-1 border border-slate-200 rounded text-[11px] text-right"
                                            />
                                          </td>
                                          <td className="p-1">
                                            <input
                                              type="number"
                                              min="0"
                                              step="0.01"
                                              value={lot.priceInclVat}
                                              onChange={(e) => {
                                                const next = [...bidderLots];
                                                next[lIdx] = { ...lot, priceInclVat: e.target.value };
                                                updateLots(next);
                                              }}
                                              placeholder="0.00"
                                              className="w-full px-1.5 py-1 border border-slate-200 rounded text-[11px] text-right"
                                            />
                                          </td>
                                          <td className="p-1 min-w-[170px]">
                                            <BondTypeSelect
                                              compact
                                              layout="stack"
                                              bondType={lot.bondType || ''}
                                              bank={lot.bank || ''}
                                              ariaLabel={`Lot ${lot.lotNo} Bank/PIV`}
                                              onChange={({ bondType: nextType, bank: nextBank }) => {
                                                const next = [...bidderLots];
                                                next[lIdx] = {
                                                  ...lot,
                                                  bondType: nextType,
                                                  bank: nextBank,
                                                  branch: nextType === 'piv' || nextType === '' ? '' : lot.branch
                                                };
                                                updateLots(next);
                                              }}
                                            />
                                          </td>
                                          <td className="p-1">
                                            {lot.bondType !== 'piv' && (
                                              <input
                                                type="text"
                                                value={lot.branch}
                                                onChange={(e) => {
                                                  const next = [...bidderLots];
                                                  next[lIdx] = { ...lot, branch: e.target.value };
                                                  updateLots(next);
                                                }}
                                                placeholder="Branch"
                                                className="w-full px-1.5 py-1 border border-slate-200 rounded text-[11px]"
                                              />
                                            )}
                                          </td>
                                          <td className="p-1">
                                            <input
                                              type="text"
                                              value={lot.bondNo}
                                              onChange={(e) => {
                                                const next = [...bidderLots];
                                                next[lIdx] = { ...lot, bondNo: e.target.value };
                                                updateLots(next);
                                              }}
                                              placeholder="Bond No"
                                              className="w-full px-1.5 py-1 border border-slate-200 rounded text-[11px]"
                                            />
                                          </td>
                                          <td className="p-1">
                                            <input
                                              type="date"
                                              value={lot.bidBondExpiredOn}
                                              onChange={(e) => {
                                                const next = [...bidderLots];
                                                next[lIdx] = { ...lot, bidBondExpiredOn: e.target.value };
                                                updateLots(next);
                                              }}
                                              className="w-full px-1 py-1 border border-slate-200 rounded text-[11px]"
                                            />
                                          </td>
                                          <td className="p-1 text-center">
                                            {bidderLots.length > 1 && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  updateLots(
                                                    bidderLots
                                                      .filter((_, i) => i !== lIdx)
                                                      .map((r, i) => ({ ...r, lotNo: i + 1 }))
                                                  )
                                                }
                                                className="text-slate-400 hover:text-red-600"
                                                title="Remove lot"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            )}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            );
                          })()}
                          {isBoltsNuts && (() => {
                            const customCols = (formData.boltsConfig?.columns || []).filter(
                              (c) => c.visible !== false && c.isCustom
                            );
                            if (customCols.length === 0) return null;
                            return (
                              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {customCols.map((col) => (
                                  <div key={col.id} className="space-y-1">
                                    <label className="text-[11px] font-medium text-slate-600 block">{col.label}</label>
                                    <input
                                      type="text"
                                      value={String(bidder.customValues?.[col.key] || '')}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setFormData((prev) => {
                                          if (!prev) return prev;
                                          const nextBidders = [...(prev.bidders || [])];
                                          const target = { ...(nextBidders[bIdx] || {}) } as any;
                                          target.customValues = { ...(target.customValues || {}), [col.key]: val };
                                          nextBidders[bIdx] = target;
                                          return { ...prev, bidders: nextBidders };
                                        });
                                      }}
                                      placeholder={`Enter ${col.label.toLowerCase()}...`}
                                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                    />
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                          {isBoltsNuts && (() => {
                            const fallbackDesc = (formData.tenderDetails?.description || formData.tenderDescription || formData.sheetDescription || 'Bolts & Nuts Item').trim();
                            const itemsForBidder =
                                formData.items && formData.items.length > 0
                                    ? formData.items
                                    : createDefaultBoltsItems();
                            const currentItemValues = Array.isArray(bidder.itemValues) ? bidder.itemValues : [];
                            const updateItemValue = (itemIdx: number, patch: Record<string, any>) => {
                              setFormData((prev) => {
                                if (!prev) return prev;
                                const nextBidders = [...(prev.bidders || [])];
                                const target = { ...(nextBidders[bIdx] || {}) } as any;
                                const nextValues = Array.isArray(target.itemValues) ? [...target.itemValues] : [];
                                while (nextValues.length <= itemIdx) nextValues.push({});
                                nextValues[itemIdx] = { ...(nextValues[itemIdx] || {}), ...patch };
                                target.itemValues = nextValues;
                                nextBidders[bIdx] = target;
                                return { ...prev, bidders: nextBidders };
                              });
                            };

                            return (
                              <div className="pt-2 border-t border-slate-100 space-y-2">
                                <span className="text-[11px] font-semibold text-slate-700 block">
                                  Per-Item Pricing ({itemsForBidder.length} items)
                                </span>
                                <div className="overflow-x-auto border border-slate-200 rounded-md">
                                  <table className="w-full text-[10.5px] border-collapse">
                                    <thead className="bg-slate-50 text-slate-600">
                                      <tr>
                                        <th className="p-1 text-left font-semibold border-b border-slate-200">Item</th>
                                        <th className="p-1 text-center font-semibold border-b border-slate-200 w-14">Qty</th>
                                        <th className="p-1 text-left font-semibold border-b border-slate-200 w-24">Make/Model</th>
                                        <th className="p-1 text-right font-semibold border-b border-slate-200 w-24">Unit Excl VAT</th>
                                        <th className="p-1 text-right font-semibold border-b border-slate-200 w-28">Total Excl (Auto)</th>
                                        <th className="p-1 text-right font-semibold border-b border-slate-200 w-24">Total VAT</th>
                                        <th className="p-1 text-right font-semibold border-b border-slate-200 w-28">Total Incl (Auto)</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {itemsForBidder.map((item, iIdx) => {
                                        const iv = currentItemValues[iIdx] || {};
                                        const fin = computeBoltsRowFinancials(item, iv);
                                        const isExclOverride = Boolean(iv.totalExclOverride);
                                        const isInclOverride = Boolean(iv.totalInclOverride);
                                        return (
                                          <tr key={iIdx} className="bg-white">
                                            <td className="p-1 text-slate-700 font-medium">
                                              {item.description?.trim() || `Item #${iIdx + 1}`}
                                            </td>
                                            <td className="p-1 text-center text-slate-700 font-semibold">{formatBoltsQuantity(item.qty)}</td>
                                            <td className="p-1">
                                              <input
                                                type="text"
                                                value={iv.makeModel || ''}
                                                onChange={(e) => updateItemValue(iIdx, { makeModel: e.target.value })}
                                                placeholder="Make/Model"
                                                className="w-full px-1.5 py-0.5 border border-slate-200 rounded text-[10.5px]"
                                              />
                                            </td>
                                            <td className="p-1">
                                              <AmountInput
                                                formatDecimalsOnBlur
                                                value={String(iv.unitPriceExcl ?? '')}
                                                onValueChange={(v) => updateItemValue(iIdx, { unitPriceExcl: v })}
                                                placeholder="0.00"
                                                className="w-full px-1.5 py-0.5 border border-slate-200 rounded text-right text-[10.5px]"
                                              />
                                            </td>
                                            <td className="p-1">
                                              <div className="flex items-center gap-1">
                                                {isExclOverride ? (
                                                  <AmountInput
                                                    formatDecimalsOnBlur
                                                    value={String(iv.totalExcl ?? '')}
                                                    onValueChange={(v) => updateItemValue(iIdx, { totalExcl: v })}
                                                    placeholder="0.00"
                                                    className="w-full px-1.5 py-0.5 bg-amber-50 border border-amber-300 rounded text-right text-[10.5px]"
                                                  />
                                                ) : (
                                                  <input
                                                    type="text"
                                                    readOnly
                                                    value={fin.totalExcl}
                                                    placeholder="Auto"
                                                    className="w-full px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-right text-[10.5px] text-slate-700 cursor-default"
                                                  />
                                                )}
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    updateItemValue(
                                                      iIdx,
                                                      isExclOverride
                                                        ? { totalExclOverride: false, totalExcl: '' }
                                                        : { totalExclOverride: true, totalExcl: fin.totalExcl || '' }
                                                    )
                                                  }
                                                  title={isExclOverride ? 'Reset to auto calculation' : 'Override total manually'}
                                                  className="text-[9.5px] px-1 py-0.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 shrink-0"
                                                >
                                                  {isExclOverride ? 'Auto' : 'Edit'}
                                                </button>
                                              </div>
                                            </td>
                                            <td className="p-1">
                                              <AmountInput
                                                formatDecimalsOnBlur
                                                value={String(iv.totalVat ?? '')}
                                                onValueChange={(v) => updateItemValue(iIdx, { totalVat: v })}
                                                placeholder="0.00"
                                                className="w-full px-1.5 py-0.5 border border-slate-200 rounded text-right text-[10.5px]"
                                              />
                                            </td>
                                            <td className="p-1">
                                              <div className="flex items-center gap-1">
                                                {isInclOverride ? (
                                                  <AmountInput
                                                    formatDecimalsOnBlur
                                                    value={String(iv.totalIncl ?? '')}
                                                    onValueChange={(v) => updateItemValue(iIdx, { totalIncl: v })}
                                                    placeholder="0.00"
                                                    className="w-full px-1.5 py-0.5 bg-amber-50 border border-amber-300 rounded text-right text-[10.5px] font-semibold"
                                                  />
                                                ) : (
                                                  <input
                                                    type="text"
                                                    readOnly
                                                    value={fin.totalIncl}
                                                    placeholder="Auto"
                                                    className="w-full px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-right text-[10.5px] text-slate-700 font-semibold cursor-default"
                                                  />
                                                )}
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    updateItemValue(
                                                      iIdx,
                                                      isInclOverride
                                                        ? { totalInclOverride: false, totalIncl: '' }
                                                        : { totalInclOverride: true, totalIncl: fin.totalIncl || '' }
                                                    )
                                                  }
                                                  title={isInclOverride ? 'Reset to auto calculation' : 'Override total manually'}
                                                  className="text-[9.5px] px-1 py-0.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 shrink-0"
                                                >
                                                  {isInclOverride ? 'Auto' : 'Edit'}
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            );
                          })()}
                          {isItEquipment && (() => {
                            const defaultItItem = getDefaultItNewItem(formData);
                            const bidderItems: ItBidderItem[] =
                              Array.isArray(bidder.items) && bidder.items.length > 0
                                ? bidder.items
                                : [createEmptyItItem(defaultItItem)];

                            return (
                              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                                      ITEMS ({bidderItems.length})
                                    </span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
                                      Max {IT_MAX_ITEMS_PER_BIDDER}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {bIdx > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopyItItemsFromFirstBidder(bIdx)}
                                        className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded transition-colors"
                                        title="Copy item descriptions, quantities, and units from Bidder #1"
                                      >
                                        <Copy className="w-3 h-3" />
                                        Copy items from bidder #1
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleAddItItem(bIdx)}
                                      disabled={bidderItems.length >= IT_MAX_ITEMS_PER_BIDDER}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold text-[#8B0A2B] bg-[#8B0A2B]/5 hover:bg-[#8B0A2B]/10 border border-[#8B0A2B]/20 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                      <Plus className="w-3 h-3" />
                                      Add item row
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  {bidderItems.map((item, rIdx) => {
                                    const fin = computeItItemFinancials(item);
                                    const errDesc = itItemValidation.errorsByKey[`${bIdx}-${rIdx}-description`];
                                    const errQty = itItemValidation.errorsByKey[`${bIdx}-${rIdx}-qty`];
                                    const errUnitPrice = itItemValidation.errorsByKey[`${bIdx}-${rIdx}-unitPrice`];
                                    const errTotalExcl = itItemValidation.errorsByKey[`${bIdx}-${rIdx}-totalExcl`];
                                    const errTotalVat = itItemValidation.errorsByKey[`${bIdx}-${rIdx}-totalVat`];
                                    const errTotalIncl = itItemValidation.errorsByKey[`${bIdx}-${rIdx}-totalIncl`];

                                    return (
                                      <div
                                        key={item.id || `${bIdx}-${rIdx}`}
                                        className="p-2.5 bg-slate-50/80 border border-slate-200 rounded-md space-y-2"
                                      >
                                        <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-200/80">
                                          <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700">
                                              Item #{rIdx + 1}
                                            </span>
                                            {item.description?.trim() && (
                                              <span className="text-[11px] font-medium text-slate-600 truncate">
                                                {item.description.trim()}
                                              </span>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-1 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => handleDuplicateItItem(bIdx, rIdx)}
                                              disabled={bidderItems.length >= IT_MAX_ITEMS_PER_BIDDER}
                                              title="Duplicate item row"
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                            >
                                              <Copy className="w-3 h-3" />
                                              Duplicate
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleRemoveItItem(bIdx, rIdx)}
                                              disabled={bidderItems.length <= 1}
                                              title={bidderItems.length <= 1 ? 'At least 1 item row is required' : 'Delete item row'}
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 hover:text-red-600 bg-white border border-slate-200 rounded disabled:opacity-35 disabled:cursor-not-allowed"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                              Delete
                                            </button>
                                          </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                          <div className="sm:col-span-6 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 flex items-center justify-between">
                                              <span>Description of Items</span>
                                              {(item.description || '').length > 250 && (
                                                <span className="text-[9.5px] font-normal text-slate-400">
                                                  {(item.description || '').length}/300
                                                </span>
                                              )}
                                            </label>
                                            <input
                                              type="text"
                                              autoComplete="off"
                                              maxLength={300}
                                              value={item.description || ''}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-description`)}
                                              onBlur={() => {
                                                blurField();
                                                const trimmed = (item.description || '').trim();
                                                if (trimmed !== (item.description || '')) {
                                                  handleItItemChange(bIdx, rIdx, { description: trimmed });
                                                }
                                              }}
                                              onChange={(e) => handleItItemChange(bIdx, rIdx, { description: e.target.value })}
                                              placeholder="e.g. Desktop Computer"
                                              className={`w-full px-2 py-1 bg-white border rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] ${
                                                errDesc ? 'border-red-400 focus:ring-red-500' : 'border-slate-200'
                                              }`}
                                            />
                                            {errDesc && (
                                              <p className="text-[10px] text-red-600 font-medium">{errDesc}</p>
                                            )}
                                          </div>

                                          <div className="sm:col-span-3 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 block">
                                              Qty
                                            </label>
                                            <input
                                              type="text"
                                              value={item.qty || ''}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-qty`)}
                                              onBlur={blurField}
                                              onChange={(e) => handleItItemChange(bIdx, rIdx, { qty: e.target.value })}
                                              placeholder="e.g. 4"
                                              className={`w-full px-2 py-1 bg-white border rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] ${
                                                errQty ? 'border-red-400 focus:ring-red-500' : 'border-slate-200'
                                              }`}
                                            />
                                            {errQty && (
                                              <p className="text-[10px] text-red-600 font-medium">{errQty}</p>
                                            )}
                                          </div>

                                          <div className="sm:col-span-3 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 block">
                                              Unit
                                            </label>
                                            <input
                                              type="text"
                                              value={item.unit ?? 'Nos'}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-qty`)}
                                              onBlur={blurField}
                                              onChange={(e) => handleItItemChange(bIdx, rIdx, { unit: e.target.value })}
                                              placeholder="Nos"
                                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                            />
                                          </div>

                                          <div className="sm:col-span-4 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 block">
                                              Make/Model
                                            </label>
                                            <input
                                              type="text"
                                              value={item.makeModel || ''}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-makeModel`)}
                                              onBlur={blurField}
                                              onChange={(e) => handleItItemChange(bIdx, rIdx, { makeModel: e.target.value })}
                                              placeholder="e.g. Dell OptiPlex"
                                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                            />
                                          </div>

                                          <div className="sm:col-span-4 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 flex items-center justify-between">
                                              <span>Unit Price without VAT</span>
                                              <span className="text-[9.5px] text-slate-400 font-normal">Rs.</span>
                                            </label>
                                            <AmountInput
                                              formatDecimalsOnBlur
                                              value={item.unitPrice || ''}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-unitPrice`)}
                                              onBlur={blurField}
                                              onValueChange={(raw) => handleItItemChange(bIdx, rIdx, { unitPrice: raw })}
                                              placeholder="0.00"
                                              className={`w-full px-2 py-1 bg-white border rounded text-right text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] ${
                                                errUnitPrice ? 'border-red-400 focus:ring-red-500' : 'border-slate-200'
                                              }`}
                                            />
                                            {errUnitPrice && (
                                              <p className="text-[10px] text-red-600 font-medium">{errUnitPrice}</p>
                                            )}
                                          </div>

                                          <div className="sm:col-span-4 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 flex items-center justify-between">
                                              <span>Total Price without VAT</span>
                                              <span className="text-[9.5px] text-slate-400 font-normal">Rs.</span>
                                            </label>
                                            <AmountInput
                                              formatDecimalsOnBlur
                                              value={item.totalExcl || ''}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-totalExcl`)}
                                              onBlur={blurField}
                                              onValueChange={(raw) => handleItItemChange(bIdx, rIdx, { totalExcl: raw })}
                                              placeholder="0.00"
                                              className={`w-full px-2 py-1 bg-white border rounded text-right text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] ${
                                                errTotalExcl ? 'border-red-400 focus:ring-red-500' : 'border-slate-200'
                                              }`}
                                            />
                                            {errTotalExcl && (
                                              <p className="text-[10px] text-red-600 font-medium">{errTotalExcl}</p>
                                            )}
                                          </div>

                                          <div className="sm:col-span-6 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 flex items-center justify-between">
                                              <span>Total VAT</span>
                                              <span className="text-[9.5px] text-slate-400 font-normal">Rs.</span>
                                            </label>
                                            <AmountInput
                                              formatDecimalsOnBlur
                                              value={item.totalVat || ''}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-totalVat`)}
                                              onBlur={blurField}
                                              onValueChange={(raw) => handleItItemChange(bIdx, rIdx, { totalVat: raw })}
                                              placeholder="0.00"
                                              className={`w-full px-2 py-1 bg-white border rounded text-right text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] ${
                                                errTotalVat ? 'border-red-400 focus:ring-red-500' : 'border-slate-200'
                                              }`}
                                            />
                                            {errTotalVat && (
                                              <p className="text-[10px] text-red-600 font-medium">{errTotalVat}</p>
                                            )}
                                          </div>

                                          <div className="sm:col-span-6 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 flex items-center justify-between">
                                              <span>Total Price with VAT</span>
                                              <span className="text-[9.5px] text-slate-400 font-normal">Rs.</span>
                                            </label>
                                            <AmountInput
                                              formatDecimalsOnBlur
                                              value={item.totalIncl || ''}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-totalIncl`)}
                                              onBlur={blurField}
                                              onValueChange={(raw) => handleItItemChange(bIdx, rIdx, { totalIncl: raw })}
                                              placeholder="0.00"
                                              className={`w-full px-2 py-1 bg-white border rounded text-right text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] ${
                                                errTotalIncl ? 'border-red-400 focus:ring-red-500' : 'border-slate-200'
                                              }`}
                                            />
                                            {errTotalIncl && (
                                              <p className="text-[10px] text-red-600 font-medium">{errTotalIncl}</p>
                                            )}
                                          </div>

                                          <div className="sm:col-span-12 space-y-0.5">
                                            <label className="text-[10.5px] font-semibold text-slate-700 block">
                                              Remarks
                                            </label>
                                            <input
                                              type="text"
                                              value={item.remarks || ''}
                                              onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-remarks`)}
                                              onBlur={blurField}
                                              onChange={(e) => handleItItemChange(bIdx, rIdx, { remarks: e.target.value })}
                                              placeholder="Enter remarks..."
                                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                            />
                                          </div>

                                          {(formData.itConfig?.columns || [])
                                            .filter((c) => c.visible !== false && c.isCustom && !c.mergeRows)
                                            .map((customCol) => (
                                              <div key={customCol.id} className="sm:col-span-6 space-y-0.5">
                                                <label className="text-[10.5px] font-semibold text-slate-700 block">
                                                  {customCol.label}
                                                </label>
                                                <input
                                                  type="text"
                                                  value={String(item.customValues?.[customCol.key] || '')}
                                                  onFocus={() => focusField(`bidder-${bIdx}-item-${rIdx}-${customCol.key}`)}
                                                  onBlur={blurField}
                                                  onChange={(e) => {
                                                    const nextCustom = {
                                                      ...(item.customValues || {}),
                                                      [customCol.key]: e.target.value
                                                    };
                                                    handleItItemChange(bIdx, rIdx, { customValues: nextCustom });
                                                  }}
                                                  placeholder={`Enter ${customCol.label.toLowerCase()}...`}
                                                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                                />
                                              </div>
                                            ))}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                {(formData.itConfig?.columns || [])
                                  .filter((c) => c.visible !== false && c.isCustom && c.mergeRows)
                                  .map((customCol) => (
                                    <div key={customCol.id} className="space-y-1 pt-1">
                                      <label className="text-[11px] font-semibold text-slate-700 block">
                                        {customCol.label}
                                      </label>
                                      <input
                                        type="text"
                                        value={String(bidder.customValues?.[customCol.key] || '')}
                                        onFocus={() => focusField(`bidder-${bIdx}-${customCol.key}`)}
                                        onBlur={blurField}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setFormData((prev) => {
                                            if (!prev) return prev;
                                            const nextBidders = [...(prev.bidders || [])];
                                            const target = { ...(nextBidders[bIdx] || {}) } as any;
                                            target.customValues = { ...(target.customValues || {}), [customCol.key]: val };
                                            nextBidders[bIdx] = target;
                                            return { ...prev, bidders: nextBidders };
                                          });
                                        }}
                                        placeholder={`Enter ${customCol.label.toLowerCase()}...`}
                                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                      />
                                    </div>
                                  ))}
                              </div>
                            );
                          })()}
                          {isCivil && civilRawBillItems.length > 0 && (
                            <details className="pt-2 border-t border-slate-100" open>
                              <summary className="text-[11px] font-semibold text-slate-600 cursor-pointer select-none hover:text-[#8B0A2B]">
                                Bid amounts &amp; summary (optional — leave blank for manual writing)
                              </summary>
                              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {civilRawBillItems
                                    .filter((item) =>
                                        item.id === SINGLE_TOTAL_BILL_ID || (item.rowType === 'bill' && !item.spansLeft)
                                    )
                                    .map((item) => {
                                      const amountVal = (bidder.amounts && bidder.amounts[item.id]) || '';
                                      const isSingleTotal = item.id === SINGLE_TOTAL_BILL_ID;

                                      return (
                                          <div
                                              key={item.id}
                                              className={`space-y-0.5 ${isSingleTotal ? 'sm:col-span-2' : ''}`}
                                          >
                                            <label
                                                className={`text-[10.5px] font-medium text-slate-600 block ${
                                                    isSingleTotal ? 'leading-snug' : 'truncate'
                                                }`}
                                                title={item.description}
                                            >
                                              {item.billNo ? `${item.billNo} — ` : ''}
                                              {item.description}
                                            </label>

                                            <AmountInput
                                                value={amountVal}
                                                onValueChange={(val) => {
                                                  setFormData((prev) => {
                                                    if (!prev) return prev;

                                                    const nextBidders = [...(prev.bidders || [])];
                                                    const target = { ...(nextBidders[bIdx] || {}) };

                                                    target.amounts = {
                                                      ...(target.amounts || {}),
                                                      [item.id]: val,
                                                    };

                                                    nextBidders[bIdx] = target;

                                                    return { ...prev, bidders: nextBidders };
                                                  });
                                                }}
                                                placeholder="Amount / text"
                                                className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                            />
                                          </div>
                                      );
                                    })}
                                <div className="space-y-0.5">
                                  <label className="text-[10.5px] font-medium text-slate-600 block">Discount % (0–100)</label>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    value={(bidder as any).civilDiscountPct ?? ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setFormData((prev) => {
                                        if (!prev) return prev;
                                        const nextBidders = [...(prev.bidders || [])];
                                        nextBidders[bIdx] = { ...(nextBidders[bIdx] || {}), civilDiscountPct: val } as any;
                                        return { ...prev, bidders: nextBidders };
                                      });
                                    }}
                                    placeholder="e.g. 10"
                                    className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                  />
                                </div>
                                <div className="space-y-0.5">
                                  <label className="text-[10.5px] font-medium text-slate-600 block">
                                    {formData.civilStructureMode === 'single_total' || formData.sheetType === 'civil_boq_named'
                                      ? 'Contingencies 10% (auto 10% if blank)'
                                      : 'Provisional Sum (Rs.)'}
                                  </label>
                                  <AmountInput
                                    value={String((bidder as any).civilProvisionalSum ?? '')}
                                    onValueChange={(val) => {
                                      setFormData((prev) => {
                                        if (!prev) return prev;
                                        const nextBidders = [...(prev.bidders || [])];
                                        nextBidders[bIdx] = { ...(nextBidders[bIdx] || {}), civilProvisionalSum: val } as any;
                                        return { ...prev, bidders: nextBidders };
                                      });
                                    }}
                                    placeholder="0.00"
                                    className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                                  />
                                </div>
                                <div className="sm:col-span-2 space-y-1">
                                  <div className="flex items-center justify-between">
                                    <label className="text-[10.5px] font-medium text-slate-600">Amount in Words (Excl. VAT)</label>
                                    {(bidder as any).civilInWordsManual ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFormData((prev) => {
                                            if (!prev) return prev;
                                            const nextBidders = [...(prev.bidders || [])];
                                            nextBidders[bIdx] = { ...(nextBidders[bIdx] || {}), civilInWordsManual: false, civilInWords: '' } as any;
                                            return { ...prev, bidders: nextBidders };
                                          });
                                        }}
                                        className="text-[10px] text-blue-600 hover:underline font-medium"
                                      >
                                        Reset to auto
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFormData((prev) => {
                                            if (!prev) return prev;
                                            const nextBidders = [...(prev.bidders || [])];
                                            nextBidders[bIdx] = { ...(nextBidders[bIdx] || {}), civilInWordsManual: true } as any;
                                            return { ...prev, bidders: nextBidders };
                                          });
                                        }}
                                        className="text-[10px] text-slate-500 hover:text-blue-600 hover:underline"
                                      >
                                        Edit manually
                                      </button>
                                    )}
                                  </div>
                                  <input
                                    type="text"
                                    readOnly={!(bidder as any).civilInWordsManual}
                                    value={
                                      (bidder as any).civilInWordsManual
                                        ? String((bidder as any).civilInWords || '')
                                        : 'Auto-calculated in preview from bill totals'
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setFormData((prev) => {
                                        if (!prev) return prev;
                                        const nextBidders = [...(prev.bidders || [])];
                                        nextBidders[bIdx] = { ...(nextBidders[bIdx] || {}), civilInWords: val } as any;
                                        return { ...prev, bidders: nextBidders };
                                      });
                                    }}
                                    className={`w-full px-2 py-1 border rounded text-xs ${
                                      (bidder as any).civilInWordsManual
                                        ? 'bg-white border-slate-300 text-slate-800'
                                        : 'bg-slate-100 border-slate-200 text-slate-500 cursor-default'
                                    }`}
                                  />
                                </div>
                              </div>
                            </details>
                          )}
                        </div>
                      )}
                    </div>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {isCanteen && (
              <CanteenPriceEntryGrid
                bidders={formData.bidders || []}
                items={CANTEEN_MASTER_ITEMS}
                prices={formData.prices || {}}
                onChangePrices={(nextPrices) =>
                  setFormData((prev) => (prev ? { ...prev, prices: nextPrices } : prev))
                }
                showTotalRow={Boolean(formData.canteenShowTotalRow)}
                onToggleTotalRow={(checked) =>
                  setFormData((prev) => (prev ? { ...prev, canteenShowTotalRow: checked } : prev))
                }
              />
            )}

            {/* Column Titles Editor (Building Rental only) */}
            {!isVehicle && !isSecurity && !isJanitorial && !isCanteen && !isMaterials && !isBoltsNuts && !isCircuitBreakers && !isItEquipment && !isLotWise && !isPoles && !isCivil && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Table Columns ({formData.tableColumns.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleAddColumn}
                    disabled={formData.tableColumns.length >= 6}
                    className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] hover:text-[#6B0720] font-semibold disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Column
                  </button>
                </div>
                <div className="space-y-2">
                  {formData.tableColumns.map((colTitle, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-5 text-center text-xs font-semibold text-slate-400">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={colTitle}
                        onChange={(e) => handleColumnTitleChange(idx, e.target.value)}
                        placeholder={`Column ${idx + 1}`}
                        className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveColumn(idx)}
                        disabled={formData.tableColumns.length <= 2}
                        className="p-1.5 text-slate-400 hover:text-red-500 disabled:opacity-30 transition-colors"
                        title="Remove Column"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {/* Committee Members Editor */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    {isJanitorial || isCanteen || isVehicle || isSecurity || isMaterials || isBoltsNuts || isCircuitBreakers || isItEquipment || isLotWise || isPoles || isCivil ? 'BOC Officials (1–5 Rows)' : 'Opening Committee (1–5 Rows)'}
                  </label>
                  <p className="text-[11px] text-slate-400">Officials signing the opening sheet</p>
                </div>
                <div className="flex items-center gap-2">
                  {formData.tecCommitteeFallback && formData.tecCommitteeFallback.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCopyFromTec}
                      className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 font-medium px-2 py-1 bg-slate-100 rounded hover:bg-slate-200 transition-colors"
                      title="Copy names and designations from tender's BEC Committee"
                    >
                      <Copy className="w-3 h-3 text-slate-500" />
                      Copy BEC
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddCommitteeMember}
                    disabled={formData.committee.length >= 5}
                    className="inline-flex items-center gap-1 text-xs text-[#8B0A2B] hover:text-[#6B0720] font-semibold disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {formData.committee.map((member, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-5 text-center text-xs font-semibold text-slate-400">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={member.name}
                      onChange={(e) => handleCommitteeChange(idx, 'name', e.target.value)}
                      placeholder="Full Name / Title"
                      className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                    />
                    <input
                      type="text"
                      value={member.designation}
                      onChange={(e) => handleCommitteeChange(idx, 'designation', e.target.value)}
                      placeholder="Designation"
                      className="w-36 px-2.5 py-1.5 border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveCommitteeMember(idx)}
                      disabled={formData.committee.length <= 1}
                      className="p-1.5 text-slate-400 hover:text-red-500 disabled:opacity-30 transition-colors"
                      title="Remove Member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
              <Button
                type="submit"
                isLoading={isSaving}
                variant="primary"
                leftIcon={<Save className="w-4 h-4" />}
              >
                Save Details
              </Button>
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN: Live Sheet Preview (A4 Landscape aspect ratio 297 : 210) */}
        <div className="lg:col-span-7 min-w-0 space-y-3">
          {/* Header & Zoom Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-white drop-shadow">
              LIVE SHEET PREVIEW ({({
                civil_boq_numbered: 'CIVIL',
                civil_boq_named: 'CIVIL',
                bolts_nuts: 'MATERIALS 2 - BOLTS & NUTS',
                circuit_breakers: 'CIRCUIT BREAKERS',
                it_related_items: 'IT RELATED ITEMS',
                canteen_services: 'CANTEEN SERVICES',
                poles_supply: 'POLES SUPPLY',
                lot_wise_bids: 'LOT-WISE BIDS',
                material_1: 'MATERIAL 1',
                material_2: 'MATERIALS 2 - BOLTS & NUTS',
                materials_supply: 'MATERIAL 1',
                janitorial_services: 'JANITORIAL SERVICES',
                security_services: 'SECURITY SERVICES',
                vehicle_hiring: 'VEHICLE HIRING'
              } as Record<string, string>)[formData.sheetType] || 'BUILDING RENTAL'} - {isCanteen ? 'A4 PORTRAIT 210 x 297 MM' : 'A4 LANDSCAPE 297 x 210 MM'})
            </span>

            <div className="flex items-center gap-2">
              {hasContentOverflow && !isCanteen && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/95 text-slate-950 text-xs font-bold shadow-sm border border-amber-300"
                  title="Sheet content still overflows one A4 landscape page at minimum scale (0.65)"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Content too long for one page
                </span>
              )}

              {/* Zoom Controls Toolbar */}
            <div className="flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/20 text-white text-xs shadow-sm">
              <button
                type="button"
                onClick={() => setZoomMode('fit')}
                className={`px-2 py-0.5 rounded font-medium transition ${zoomMode === 'fit' ? 'bg-white text-slate-900 font-bold shadow-sm' : 'hover:bg-white/20 text-white/90'
                  }`}
                title="Fit sheet width to preview container"
              >
                Fit width
              </button>
              <button
                type="button"
                onClick={() => { setZoomMode('75'); setCustomZoom(0.75); }}
                className={`px-2 py-0.5 rounded font-medium transition ${zoomMode === '75' ? 'bg-white text-slate-900 font-bold shadow-sm' : 'hover:bg-white/20 text-white/90'
                  }`}
                title="Scale to 75%"
              >
                75%
              </button>
              <button
                type="button"
                onClick={() => { setZoomMode('100'); setCustomZoom(1.0); }}
                className={`px-2 py-0.5 rounded font-medium transition ${zoomMode === '100' ? 'bg-white text-slate-900 font-bold shadow-sm' : 'hover:bg-white/20 text-white/90'
                  }`}

                  title="Scale to 100%"
              >
                100%
              </button>
              <span className="w-px h-3.5 bg-white/30 mx-0.5" />
              <button
                type="button"
                onClick={() => {
                  setZoomMode('custom');
                  setCustomZoom(prev => Math.max(0.25, Math.round((currentScale - 0.1) * 10) / 10));
                }}
                className="p-1 hover:bg-white/20 rounded text-white"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono w-9 text-center">
                {Math.round(currentScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => {
                  setZoomMode('custom');
                  setCustomZoom(prev => Math.min(1.5, Math.round((currentScale + 0.1) * 10) / 10));
                }}
                className="p-1 hover:bg-white/20 rounded text-white"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              </div>
            </div>
          </div>

          {/* Sheet Preview Scrollable Container */}
          <div
            ref={previewContainerRef}
            className="w-full min-w-0 overflow-y-auto overflow-x-auto pb-8 space-y-6"
            style={{ maxHeight: 'calc(100vh - 170px)' }}
          >
            {/* Scoped print style for true 100% A4 landscape printing */}
            <style>{`
              #opening-sheet-print-container table th,
              #opening-sheet-print-container table td {
                text-align: center !important;
                vertical-align: middle !important;
                white-space: normal !important;
                overflow-wrap: break-word !important;
              }
              #opening-sheet-print-container td.sheet-cell-data {
                text-align: center !important;
                vertical-align: middle !important;
              }
              #opening-sheet-print-container table th.officials-name-col,
              #opening-sheet-print-container table td.officials-name-col {
                text-align: left !important;
                padding-left: 2mm !important;
              }
              #opening-sheet-print-container .bolts-nuts-table th {
  font-size: 8.5pt !important;
  line-height: 1.15 !important;
  padding: 3px 2px !important;
  overflow: visible !important;
  word-break: normal !important;
  overflow-wrap: break-word !important;
  hyphens: none !important;
}

#opening-sheet-print-container .circuit-breakers-table th {
  font-size: 8.5pt !important;
  line-height: 1.15 !important;
  padding: 3px 3px !important;
}
              #opening-sheet-print-container .canteen-items-table td.canteen-align-left {
                text-align: left !important;
              }
              #opening-sheet-print-container .canteen-sheet-page table th,
              #opening-sheet-print-container .canteen-sheet-page table td {
                font-family: "Iskoola Pota", "Nirmala UI", "Noto Sans Sinhala", "Times New Roman", serif !important;
              }
              @media print {
                @page {
                  size: ${isCanteen ? 'A4 portrait' : 'A4 landscape'};
                  margin: ${isBoltsNuts ? '0' : (isCanteen ? '12mm' : '8mm 10mm')};
                }
                html, body {
                  -webkit-print-color-adjust: exact !important;
                  print-color-adjust: exact !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  background: #fff !important;
                }
                body * {
                  visibility: hidden !important;
                }
                #opening-sheet-print-container, #opening-sheet-print-container * {
                  visibility: visible !important;
                }
                #opening-sheet-print-container {
                  position: absolute !important;
                  left: 0 !important;
                  top: 0 !important;
                  width: 100% !important;
                  max-width: none !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  background: transparent !important;
                  display: block !important;
                  overflow: visible !important;
                }
                .a4-landscape-page-wrapper {
                  display: block !important;
                  width: 100% !important;
                  height: auto !important;
                  margin: 0 auto !important;
                  padding: 0 !important;
                  border: none !important;
                  border-radius: 0 !important;
                  box-shadow: none !important;
                  page-break-after: always !important;
                  break-after: page !important;
                  overflow: visible !important;
                }
                .a4-landscape-page-wrapper:last-child {
                  page-break-after: auto !important;
                  break-after: auto !important;
                }
                .a4-landscape-page-inner {
                  display: flex !important;
                  flex-direction: column !important;
                  justify-content: space-between !important;
                  position: static !important;
                  transform: none !important;
                  transform-origin: top center !important;
                  width: ${isBoltsNuts ? '297mm' : '100%'} !important;
                  height: ${isCanteen ? 'auto' : (isBoltsNuts ? '210mm' : '194mm')} !important;
                  min-height: ${isCanteen ? 'auto' : (isBoltsNuts ? '210mm' : '194mm')} !important;
                  margin: 0 auto !important;
                  padding: ${isBoltsNuts ? '8mm 10mm' : '0'} !important;
                  box-shadow: none !important;
                  border: none !important;
                  border-radius: 0 !important;
                  overflow: visible !important;
                  box-sizing: border-box !important;
                }
                #opening-sheet-print-container table {
                  width: 100% !important;
                  table-layout: fixed !important;
                  border-collapse: collapse !important;
                }
                #opening-sheet-print-container th {
                  font-family: "Times New Roman", Times, serif !important;
                  font-size: 11pt !important;
                  padding: 1px 2px !important;
                  line-height: 1.08 !important;
                  word-wrap: break-word !important;
                  overflow-wrap: break-word !important;
                }
                #opening-sheet-print-container td {
                  font-family: "Times New Roman", Times, serif !important;
                  font-size: 11pt !important;
                  padding: 1px 2px !important;
                  line-height: 1.08 !important;
                  word-wrap: break-word !important;
                  overflow-wrap: break-word !important;
                }
                
                
                #opening-sheet-print-container table th.officials-name-col,
                #opening-sheet-print-container table td.officials-name-col {
                  text-align: left !important;
                  padding-left: 2mm !important;
                }
                #opening-sheet-print-container .bolts-nuts-table th,
                #opening-sheet-print-container .bolts-nuts-table td {
                  font-size: 7.5pt !important;
                  line-height: 1.1 !important;
                  padding: 1px 2px !important;
                  overflow: visible !important;
                  word-break: normal !important;
                  overflow-wrap: normal !important;
                  hyphens: none !important;
                }
                #opening-sheet-print-container .it-equipment-table th {
                  font-size: 9pt !important;
                  line-height: 1.1 !important;
                }
                #opening-sheet-print-container .it-equipment-table td {
                  font-size: 8.5pt !important;
                  line-height: 1.1 !important;
                }
                #opening-sheet-print-container .canteen-items-table th,
                #opening-sheet-print-container .canteen-items-table td {
                  font-family: "Iskoola Pota", "Nirmala UI", "Noto Sans Sinhala", "Times New Roman", serif !important;
                  font-size: 7.6pt !important;
                  line-height: 1.15 !important;
                  padding: 1px 2px !important;
                }
                #opening-sheet-print-container thead {
                  display: table-header-group !important;
                }
                #opening-sheet-print-container tr {
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                }
                .no-print {
                  display: none !important;
                }
              }
            `}</style>

            <div id="opening-sheet-print-container" key={formData.sheetType} className="space-y-6">
              {Array.from({ length: totalPages }).map((_, pageIdx) => (
                <div key={pageIdx} className="flex flex-col items-center space-y-2 w-full">
                  {/* Multi-page badge */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between w-full max-w-[1123px] px-2 text-xs text-white/90 font-medium no-print">
                      <span className="bg-black/60 backdrop-blur-sm px-2.5 py-0.5 rounded-full border border-white/20 shadow-sm">
                        Page {pageIdx + 1} of {totalPages}
                      </span>
                      <span className="text-[11px] text-white/70">
                        {isCanteen ? '210 × 297 mm (A4 Portrait)' : '297 × 210 mm (A4 Landscape)'}
                      </span>
                    </div>
                  )}

                  {/* Scaled page box with exact physical layout footprint */}
                  <div
                    className="a4-landscape-page-wrapper rounded-xl shadow-2xl border border-slate-300 bg-white"
                    style={{
                      width: `${Math.round(activePageWidthPx * currentScale)}px`,
                      height: `${Math.round(activePageHeightPx * currentScale)}px`,
                      position: 'relative',
                      overflow: 'hidden',
                      margin: '0 auto',
                      boxSizing: 'border-box'
                    }}
                  >
                    <div
                      id={pageIdx === 0 ? "opening-sheet-preview" : undefined}
                      className="a4-landscape-page-inner bg-white text-slate-900 absolute top-0 left-0"
                      style={{
                        width: `${activePageWidthPx}px`,
                        height: `${activePageHeightPx}px`,
                        minHeight: `${activePageHeightPx}px`,
                        padding: isCanteen ? '36px 42px' : '22px',
                        fontFamily: '"Times New Roman", Times, Georgia, serif',
                        fontSize: '11pt',
                        lineHeight: 1.1,
                        transform: `scale(${currentScale})`,
                        transformOrigin: 'top left',
                        boxSizing: 'border-box'
                      }}
                    >
                      {isCanteen ? (
                        renderTemplatePage(pageIdx, totalPages)
                      ) : (
                          <MeasuredSheetPage
                              sheetType={formData.sheetType}
                              rowCount={
                                isItEquipment
                                    ? (() => {
                                      const start = pageIdx * IT_BIDDERS_PER_PAGE;
                                      const bs = (formData.bidders || []).slice(
                                          start,
                                          start + IT_BIDDERS_PER_PAGE
                                      );

                                      const itemRows = bs.reduce(
                                          (s: number, b: any) =>
                                              s + Math.max(1, Array.isArray(b?.items) ? b.items.length : 1),
                                          0
                                      );

                                      return itemRows + (IT_BIDDERS_PER_PAGE - bs.length);
                                    })()
                                    : isSecurity
                                        ? SHEET_LAYOUT.BIDDER_ROW_COUNT
                                        // Keep all your remaining existing conditions here
                                    : isBoltsNuts
                                        ? Math.max(
                                            1,
                                            Math.max(3, (formData.bidders || []).slice(pageIdx * 3, (pageIdx + 1) * 3).length) *
                                            Math.max(1, (formData.items && formData.items.length > 0 ? formData.items.length : 4))
                                        )
                                        : isCircuitBreakers
                                            ? Math.max(4, (formData.bidders || []).slice(pageIdx * 4, (pageIdx + 1) * 4).length) *
                                            Math.max(1, (formData.items && formData.items.length > 0 ? formData.items.length : 1))
                                            : Math.max(
                                                formData.sheetType === 'building_rental' ? 3 : 1,
                                                (formData.bidders || []).slice(pageIdx * biddersPerPage, (pageIdx + 1) * biddersPerPage).length
                                            )
                          }
                          printableWidthPx={activePageWidthPx - 44}
                          printableHeightPx={isItEquipment ? activePageHeightPx - 44 : 733}
                          zoomScale={currentScale}
                          recomputeKey={[
                            formData.sheetType,
                            formData.sheetDescription,
                            formData.tenderDescription,
                            formData.tenderNumber,
                            formData.openingDateFormatted || formData.openingDate,
                            formData.openingTime,
                            formData.showPlCode ? 'pl1' : 'pl0',
                            (formData.boltsConfig?.columns || []).filter((c) => c.visible !== false).length,
                            (formData.itConfig?.columns || []).map((c) => `${c.id}:${c.visible !== false ? 1 : 0}:${c.mergeRows ? 1 : 0}:${c.label}`).join(','),
                            (formData.bidders || []).map((b: any) => {
                              const itStr = Array.isArray(b?.items)
                                ? b.items.map((it: any) => `${it?.description || ''}|${it?.qty || ''}|${it?.makeModel || ''}|${it?.unitPrice || ''}|${it?.remarks || ''}`).join(',')
                                : '';
                              return `${b?.nameAndAddress || b?.bidderNameAddress || b?.name || ''}|${b?.remarks || ''}|${itStr}`;
                            }).join(';'),
                            (formData.items || []).map((it: any) => it?.description || '').join(';'),
                            (formData.civilBillItems || []).map((it: any) => `${it?.billNo || ''}|${it?.description || ''}`).join(';'),
                            (formData.committee || []).map((c: any) => `${c?.name || ''}|${c?.designation || ''}`).join(';'),
                            securityConfig.columns.length,
                            securityConfig.rowTemplates.length,
                            securityConfig.officials.length,
                            pageIdx
                          ].join('||')}
                          onFitMetricsChange={({ fitScale, maxRowsAtScale1, rowHeightMm }) => {
                            if (isItEquipment) {
                              setItFitScale(fitScale);
                              setItMaxRowsAtScale1(maxRowsAtScale1);
                              setItRowHeightMm(rowHeightMm);
                            }
                          }}
                          onOverflowChange={(overflowing) => {
                            setPageOverflowMap((prev) =>
                              prev[pageIdx] === overflowing ? prev : { ...prev, [pageIdx]: overflowing }
                            );
                          }}
                        >
                          {isSecurity ? (
                            <SecuritySheetPreview
                              config={securityConfig}
                              tenderNumber={formData.tenderNumber || ''}
                              description={formData.sheetDescription || formData.tenderDescription || ''}
                              openingTime={formData.openingTime ?? ''}
                              openingDate={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                              bidSecurityAmount={formData.bidSecurityAmount}
                              bidders={formData.bidders || []}
                            />
                          ) : (
                            renderTemplatePage(pageIdx, totalPages)
                          )}
                        </MeasuredSheetPage>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OpeningSheetEditor(props: OpeningSheetEditorProps = {}) {
  return (
    <FieldHighlightProvider>
      <OpeningSheetEditorInner {...props} />
    </FieldHighlightProvider>
  );
}
