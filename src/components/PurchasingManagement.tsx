import React, { useState, useEffect, useMemo } from "react";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  serverTimestamp,
  getDocs,
} from "firebase/firestore";
import { db } from "../lib/db";
import { useToast } from "./Toast";
import { useDatabase } from "./FirebaseProvider";
import { Button, Card, Badge, Input, SearchableSelect } from "./UI";
import {
  ShoppingCart,
  Plus,
  Upload,
  Database,
  Search,
  Filter,
  Calendar,
  TrendingUp,
  DollarSign,
  CheckCircle,
  XCircle,
  AlertTriangle,
  FileText,
  Layers,
  User,
  Hospital,
  Clock,
  Trash2,
  Barcode,
  Truck,
  Download,
  Info,
  Edit2,
  Wallet,
  CheckSquare,
  PlusCircle,
  ExternalLink,
  Star,
  Receipt,
  Settings2,
  FileCheck,
  LayoutGrid,
  List,
  Paperclip,
  Printer,
  Eye,
  RotateCcw,
  Image,
} from "lucide-react";
import { format } from "date-fns";
import { motion, AnimatePresence } from "motion/react";
import { CSVImporter } from "./CSVImporter";
import { INITIAL_CONTRACTS } from "../data/contractsData";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";

// Type Definitions
interface Supplier {
  id: string;
  name: string; // Tên công ty
  shortName?: string; // Viết tắt tên CT
  taxCode: string; // Mã số thuế
  group: string; // Nhóm hàng
  serviceProvided?: string; // Dịch vụ cung cấp
  address: string; // Địa chỉ
  phone?: string; // ĐT
  email?: string; // Email
  website?: string; // Website
  fax?: string; // Fax
  
  // Legal
  representative?: string; // Đại diện bởi
  position?: string; // Chức vụ
  authorizationLetter?: string; // Giấy ủy quyền
  
  // Banking
  beneficiaryName?: string; // Tên người thụ hưởng
  bankAccount?: string; // Số tài khoản
  bankName?: string; // Ngân hàng
  bankAbbreviation?: string; // Viết tắt NH
  bankBranch?: string; // Chi nhánh
  pgd?: string; // PGD
  city?: string; // Tỉnh/Thành Phố
  
  // Contact details
  contactName: string; // Người liên hệ
  contactPhone?: string; // Số liên hệ
  orderEmail?: string; // Email order
  notes?: string; // Ghi chú
  rating: number; // Đánh giá
  status: "active" | "inactive"; // Trạng thái
}

interface PurchaseOrder {
  id: string;
  poCode: string;
  prCode: string;
  supplierName: string;
  issuedDate: string;
  deliveryStatus: string;
  paymentStatus: string;
  totalAmount: number;
  category: string;
  departmentName: string;
  attachment?: string;
  attachmentUrl?: string;

  // Additional 70 fields from Excel ledger
  group?: string;
  detailGroup?: string;
  proposalDate?: string;
  proposalMonth?: string;
  receivedDate?: string;
  proposerName?: string;
  approverName?: string;
  neededDate?: string;
  poDate?: string;
  reason?: string;
  prItemNo?: string;
  poItemNo?: string;
  itemNamePr?: string;
  itemNameInvoice?: string;
  unit?: string;
  quantity?: number;
  unitPrice?: number;
  subtotal?: number;
  vatRate?: string;
  vatAmount?: number;
  invoiceNo?: string;
  invoiceDate?: string;
  spec?: string;
  expiryDate?: string;
  manufacturer?: string;
  country?: string;
  tenderWinner?: string;
  tenderDecisionNo?: string;
  tenderValidity?: string;
  licenseNo?: string;
  insuranceNo?: string;
  issueDate?: string;
  tgbhCode?: string;
  licensePlate?: string;
  vehicleType?: string;
  vehicleModel?: string;
  chassisNo?: string;
  engineNo?: string;
  vehicleCapacity?: string;
  vehicleValue?: number;
  gtx?: string;
  equipmentModel?: string;
  equipmentManufacturer?: string;
  equipmentCountry?: string;
  equipmentYear?: string;
  serialNo?: string;
  installationDate?: string;
  acceptanceDate?: string;
  warrantyPeriod?: string;
  warrantyExpiryDate?: string;
  maintenanceFrequency?: string;
  installationLocation?: string;
  contractTerm?: string;
  paymentTerm?: string;
  paymentConditions?: string;
  paymentMethod?: string;
  attachedDocs?: string;
  procurementProgress?: string;
  orderDate?: string;
  expectedCompletionDate?: string;
  deliveryDate?: string;
  notes?: string;
  proposerPhone?: string;
  items?: PurchaseProposalItem[];
}

interface PaymentRequest {
  id: string;
  payCode: string;
  poCode: string;
  supplierName: string;
  amount: number;
  status: "pending" | "completed" | "rejected";
  date: string;
  notes?: string;
  proposerName?: string;
  departmentName?: string;
  paymentPurpose?: string;
  advanceAmount?: number;
  paymentMethod?: "cash" | "transfer" | "refund";
  beneficiaryName?: string;
  beneficiaryAccount?: string;
  beneficiaryBank?: string;
  attachedDocs?: string;
  paymentDate?: string;
}

interface PurchaseProposalItem {
  itemCode?: string;
  itemName?: string;
  quantity?: number;
  unit?: string;
  stock?: string;
  remarks?: string;
  imageUrl?: string;
  imageName?: string;
}

interface PurchaseProposal {
  id: string;
  code: string;
  title: string;
  departmentId: string;
  proposerName: string;
  category: string;
  estimatedCost: number;
  createdAt: any;
  status:
    | "pending_dept"
    | "pending_purchasing"
    | "pending_director"
    | "approved"
    | "ordering"
    | "delivering"
    | "completed"
    | "rejected";
  supplierName: string;
  date: string;
  poCode?: string;
  attachment?: string;
  attachmentUrl?: string;
  imageUrl?: string;
  imageName?: string;
  proposingDepartmentId?: string;
  proposerPhone?: string;
  reason?: string;
  items?: PurchaseProposalItem[];
}

interface PurchaseContract {
  id: string;
  contractCode: string;
  title: string;
  supplierName: string;
  value: number;
  startDate: string;
  endDate: string;
  status: "active" | "expired" | "negotiating" | "terminated";
  notes?: string;
  signedDate: string;
  createdAt?: string;
  stt?: string;
  contractType?: string;
  taxCode?: string;
  buyerName?: string;
  paymentTerm?: string;
  paymentMethod?: string;
  terminationClause?: string;
  rawStatus?: string;
  powerOfAttorney?: string;
  documentCount?: number;
  buyerSignerName?: string;
  buyerSignerRole?: string;
  supplierSignerName?: string;
  supplierSignerRole?: string;
}



const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
};

const AttachmentUpload: React.FC<{
  fileName: string;
  onUpload: (name: string, url: string) => void;
}> = ({ fileName, onUpload }) => {
  const [isDragOver, setIsDragOver] = React.useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const base64 = await fileToBase64(file);
        onUpload(file.name, base64);
      } catch (err) {
        console.error("Error reading file", err);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      try {
        const base64 = await fileToBase64(file);
        onUpload(file.name, base64);
      } catch (err) {
        console.error("Error reading file", err);
      }
    }
  };

  return (
    <div className="space-y-1.5 text-xs">
      <label className="font-bold text-zinc-700 flex items-center gap-1">
        <Paperclip className="w-3.5 h-3.5 text-tmmc-light" /> Đính kèm tài liệu
        chứng từ:
      </label>
      {fileName ? (
        <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-none">
          <span className="font-mono text-[11px] text-emerald-800 font-bold truncate max-w-[280px] flex items-center gap-1.5">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />{" "}
            {fileName}
          </span>
          <button
            type="button"
            onClick={() => onUpload("", "")}
            className="text-[10px] text-rose-600 hover:underline font-bold"
          >
            Xóa tệp
          </button>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center p-3.5 border border-dashed rounded-none cursor-pointer transition-all ${
            isDragOver
              ? "border-tmmc-light bg-tmmc-light/5"
              : "border-zinc-300 bg-zinc-50 hover:bg-zinc-100"
          }`}
        >
          <div className="text-center">
            <Paperclip className="w-5 h-5 mx-auto text-zinc-400 mb-1" />
            <p className="text-[11px] text-zinc-650 font-bold">
              Thả tài liệu vào đây hoặc{" "}
              <span className="text-tmmc-light underline cursor-pointer">
                chọn tệp
              </span>
            </p>
            <p className="text-[9px] text-zinc-400 font-normal mt-0.5">
              PDF, Word, Excel, JPG, PNG tối đa 15MB
            </p>
          </div>
          <input type="file" className="hidden" onChange={handleFileChange} />
        </label>
      )}
    </div>
  );
};

function getHierarchicalDepartments(departments: any[]): { label: string; value: string; cleanLabel: string; nameOnly: string }[] {
  const sortFn = (a: any, b: any) => {
    const nameA = (a.name || '').toLowerCase();
    const nameB = (b.name || '').toLowerCase();
    const isGroundA = nameA.includes('trệt') || nameA === 'g';
    const isGroundB = nameB.includes('trệt') || nameB === 'g';
    if (isGroundA && !isGroundB) return -1;
    if (!isGroundA && isGroundB) return 1;
    return (a.name || '').localeCompare(b.name || '', 'vi', { numeric: true, sensitivity: 'base' });
  };

  const buildings = departments.filter(d => d.type === 'building').sort(sortFn);
  const floors = departments.filter(d => d.type === 'floor').sort(sortFn);
  const units = departments.filter(d => d.type === 'unit').sort(sortFn);

  const result: { label: string; value: string; cleanLabel: string; nameOnly: string }[] = [];

  // Helper to add node and recurse
  buildings.forEach(building => {
    result.push({
      label: `🏢 ${building.name}`,
      value: building.id,
      cleanLabel: building.name,
      nameOnly: building.name
    });

    const buildingFloors = floors.filter(f => f.parentId === building.id).sort(sortFn);
    buildingFloors.forEach(floor => {
      result.push({
        label: `  └── 📁 ${floor.name}`,
        value: floor.id,
        cleanLabel: `${building.name} > ${floor.name}`,
        nameOnly: floor.name
      });

      const floorUnits = units.filter(u => u.parentId === floor.id).sort(sortFn);
      floorUnits.forEach(unit => {
        result.push({
          label: `      └── 📍 ${unit.name}`,
          value: unit.id,
          cleanLabel: `${building.name} > ${floor.name} > ${unit.name}`,
          nameOnly: unit.name
        });
      });
    });

    // Units directly under building (if any)
    const buildingUnits = units.filter(u => u.parentId === building.id).sort(sortFn);
    buildingUnits.forEach(unit => {
      result.push({
        label: `  └── 📍 ${unit.name}`,
        value: unit.id,
        cleanLabel: `${building.name} > ${unit.name}`,
        nameOnly: unit.name
      });
    });
  });

  // Process floors and units that are not linked to any building
  const processedIds = new Set(result.map(r => r.value));
  
  floors.forEach(floor => {
    if (!processedIds.has(floor.id)) {
      result.push({
        label: `📁 ${floor.name}`,
        value: floor.id,
        cleanLabel: floor.name,
        nameOnly: floor.name
      });
      processedIds.add(floor.id);

      const floorUnits = units.filter(u => u.parentId === floor.id).sort(sortFn);
      floorUnits.forEach(unit => {
        result.push({
          label: `  └── 📍 ${unit.name}`,
          value: unit.id,
          cleanLabel: `${floor.name} > ${unit.name}`,
          nameOnly: unit.name
        });
        processedIds.add(unit.id);
      });
    }
  });

  units.forEach(unit => {
    if (!processedIds.has(unit.id)) {
      result.push({
        label: `📍 ${unit.name}`,
        value: unit.id,
        cleanLabel: unit.name,
        nameOnly: unit.name
      });
    }
  });

  return result;
}

interface PurchasingManagementProps {
  users: any[];
  departments: any[];
  currentUser: any;
}

const CATEGORY_LABELS: Record<string, string> = {
  medicine: "Thuốc",
  medical_supplies: "Vật tư tiêu hao Y tế",
  medical_equipment: "Trang thiết bị Y tế",
  it: "Thiết bị & Phần mềm CNTT",
  chemical: "Hóa chất sinh phẩm",
  office_supplies: "Văn phòng phẩm & Hành chính",
  supplies: "Vật tư tiêu hao Y tế",
  vtyt: "Vật tư Y tế",
  VTYT: "Vật tư Y tế",
  biomed: "Trang thiết bị BIOMED",
  BIOMED: "Trang thiết bị BIOMED",
  hc: "Hành chính",
  HC: "Hành chính",
  hcxn: "Hóa chất xét nghiệm",
  HCXN: "Hóa chất xét nghiệm",
  admin: "Hành chính",
  rental: "Thuê TTB KSK",
  marketing: "Marketing",
  me: "M&E",
  hr: "Nhân sự",
  external: "Dịch vụ ngoài",
  other: "Khác",
  IT: "Thiết bị & Phần mềm CNTT",
};

const CATEGORY_COLORS: Record<string, string> = {
  medicine: "#3B82F6",
  medical_supplies: "#10B981",
  supplies: "#10B981",
  vtyt: "#10B981",
  VTYT: "#10B981",
  medical_equipment: "#8B5CF6",
  biomed: "#06B6D4",
  BIOMED: "#06B6D4",
  it: "#3F3F46",
  IT: "#3F3F46",
  chemical: "#F59E0B",
  hcxn: "#F59E0B",
  HCXN: "#F59E0B",
  office_supplies: "#6B7280",
  admin: "#6B7280",
  hc: "#6B7280",
  HC: "#6B7280",
  rental: "#8B5CF6",
  marketing: "#EC4899",
  me: "#F97316",
  hr: "#EF4444",
  external: "#84CC16",
  other: "#6B7280",
};

export const CONTRACT_CATEGORIES = [
  { id: "all", label: "Tất cả HĐ", color: "bg-zinc-100 text-zinc-800 border-zinc-200" },
  { id: "medicine", label: "1. HĐ THUỐC", color: "bg-tmmc-light/10 text-tmmc-dark border-tmmc-light/20" },
  { id: "supplies", label: "2. HĐ VTTH", color: "bg-emerald-50 text-emerald-700 border-emerald-100" },
  { id: "chemical", label: "3. HĐ HCXN", color: "bg-amber-50 text-amber-700 border-amber-100" },
  { id: "admin", label: "4. HĐ HÀNH CHÍNH", color: "bg-zinc-100 text-zinc-700 border-zinc-200" },
  { id: "rental", label: "5. HĐ THUÊ TTB KSK", color: "bg-purple-50 text-purple-700 border-purple-100" },
  { id: "marketing", label: "6. HĐ MARKETING", color: "bg-pink-50 text-pink-700 border-pink-100" },
  { id: "biomed", label: "7. HĐ TTB BIOMED", color: "bg-cyan-50 text-cyan-700 border-cyan-100" },
  { id: "me", label: "8. HĐ M&E", color: "bg-orange-50 text-orange-700 border-orange-100" },
  { id: "it", label: "9. HĐ IT", color: "bg-teal-50 text-teal-700 border-teal-100" },
  { id: "hr", label: "10. HĐ NHÂN SỰ", color: "bg-rose-50 text-rose-700 border-rose-100" },
  { id: "external", label: "11. HĐ DỊCH VỤ NGOÀI", color: "bg-lime-50 text-lime-700 border-lime-100" },
];

const parseDateString = (dateStr: string): Date | null => {
  if (!dateStr) return null;
  // If format is yyyy-MM-dd
  if (dateStr.includes("-")) {
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
  }
  // If format is dd/MM/yyyy
  if (dateStr.includes("/")) {
    const parts = dateStr.split("/");
    if (parts.length === 3) {
      return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    }
  }
  const timestamp = Date.parse(dateStr);
  return isNaN(timestamp) ? null : new Date(timestamp);
};

const getDaysRemaining = (endDateStr: string): number | null => {
  const endDate = parseDateString(endDateStr);
  if (!endDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);
  const diffTime = endDate.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const convertDateToInputFormat = (dateStr: string): string => {
  if (!dateStr) return "";
  if (dateStr.includes("/")) {
    const parts = dateStr.split("/");
    if (parts.length === 3) {
      const day = parts[0].padStart(2, "0");
      const month = parts[1].padStart(2, "0");
      const year = parts[2];
      return `${year}-${month}-${day}`;
    }
  }
  return dateStr;
};

const convertInputToDateFormat = (dateStr: string): string => {
  if (!dateStr) return "";
  if (dateStr.includes("-")) {
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const year = parts[0];
      const month = parts[1];
      const day = parts[2];
      return `${day}/${month}/${year}`;
    }
  }
  return dateStr;
};

export const PurchasingManagement: React.FC<PurchasingManagementProps> = ({
  users,
  departments,
  currentUser,
}) => {
  const { showToast } = useToast();
  const { hasPermission } = useDatabase();
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  // Custom confirmation state
  const [confirmDialog, setConfirmDialog] = React.useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const askConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      onConfirm
    });
  };

  const isPrOnly = !hasPermission('purchasing_po_view') && 
                   !hasPermission('purchasing_supplier_view') && 
                   !hasPermission('purchasing_contract_view') && 
                   !hasPermission('purchasing_payment_view');

  // Tab control states: 'overview' | 'suppliers' | 'pr' | 'po' | 'payments' | 'contracts'
  const [activeSubTab, setActiveSubTab] = useState<
    "overview" | "suppliers" | "pr" | "po" | "payments" | "contracts"
  >(isPrOnly ? "pr" : "overview");

  React.useEffect(() => {
    if (isPrOnly && activeSubTab !== "pr") {
      setActiveSubTab("pr");
    }
  }, [isPrOnly, activeSubTab]);

  // Data collections loaded in real-time or fallbacked
  const [proposals, setProposals] = useState<PurchaseProposal[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [pos, setPOs] = useState<PurchaseOrder[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [contracts, setContracts] = useState<PurchaseContract[]>([]);

  // Modals & form visibility
  const [isPRModalOpen, setIsPRModalOpen] = useState(false);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [isPOModalOpen, setIsPOModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);

  const [supplierViewMode, setSupplierViewMode] = useState<"grid" | "list">(
    "grid",
  );

  // Dynamic Activity Groups (Categories) & Budgets States
  const [categories, setCategories] =
    useState<Record<string, string>>(CATEGORY_LABELS);
  const [categoryColors, setCategoryColors] =
    useState<Record<string, string>>(CATEGORY_COLORS);
  const [categoryList, setCategoryList] = useState<
    { id: string; key: string; label: string; color: string }[]
  >([]);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [editingCategoryLabel, setEditingCategoryLabel] = useState("");
  const [editingCategoryColor, setEditingCategoryColor] = useState("");
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [newCategoryKey, setNewCategoryKey] = useState("");
  const [newCategoryLabel, setNewCategoryLabel] = useState("");

  // Supplier search and filtering states
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierGroupFilter, setSupplierGroupFilter] = useState("all");
  const [supplierRatingFilter, setSupplierRatingFilter] = useState("all");
  const [supplierStatusFilter, setSupplierStatusFilter] = useState("all");

  const getCategoryLabel = (group: string | undefined): string => {
    if (!group) return "Khác";
    const g = group.trim().toLowerCase();
    if (g.includes("medicine") || g === "thuốc" || g === "thuoc") {
      return "Thuốc";
    }
    if (g.includes("supplies") || g === "vtyt" || g === "vtth" || g.includes("vật tư")) {
      return "Vật tư Y tế / Tiêu hao";
    }
    if (g.includes("equipment") || g.includes("biomed") || g.includes("trang thiết bị")) {
      return "Trang thiết bị Y tế";
    }
    if (g.includes("chemical") || g === "hcxn" || g.includes("hóa chất")) {
      return "Hóa chất & Sinh phẩm";
    }
    if (g === "it" || g.includes("cntt") || g.includes("thiết bị & phần mềm") || g.includes("phần mềm")) {
      return "Thiết bị & Phần mềm CNTT";
    }
    if (g === "admin" || g === "hc" || g.includes("office") || g.includes("hành chính") || g.includes("văn phòng")) {
      return "Hành chính";
    }
    if (g === "rental" || g.includes("thuê ttb") || g.includes("thuê thiết bị")) {
      return "Thuê TTB KSK";
    }
    if (g === "marketing") {
      return "Marketing";
    }
    if (g === "me" || g === "m&e") {
      return "M&E";
    }
    if (g === "hr" || g.includes("nhân sự")) {
      return "Nhân sự";
    }
    if (g === "external" || g.includes("dịch vụ ngoài")) {
      return "Dịch vụ ngoài";
    }
    return group.charAt(0).toUpperCase() + group.slice(1);
  };

  const getCategoryBadgeStyle = (group: string | undefined): string => {
    const label = getCategoryLabel(group);
    switch (label) {
      case "Thuốc":
        return "bg-tmmc-light/10 border-tmmc-light/20 text-tmmc-dark";
      case "Vật tư Y tế / Tiêu hao":
        return "bg-emerald-50 border-emerald-100 text-emerald-700";
      case "Trang thiết bị Y tế":
        return "bg-cyan-50 border-cyan-100 text-cyan-700";
      case "Hóa chất & Sinh phẩm":
        return "bg-amber-50 border-amber-100 text-amber-700";
      case "Thiết bị & Phần mềm CNTT":
        return "bg-purple-50 border-purple-100 text-purple-700";
      case "Hành chính":
        return "bg-zinc-100 border-zinc-200 text-zinc-700";
      case "Thuê TTB KSK":
        return "bg-tmmc-light/10 border-tmmc-light/20 text-tmmc-dark";
      case "Marketing":
        return "bg-pink-50 border-pink-100 text-pink-700";
      case "M&E":
        return "bg-orange-50 border-orange-100 text-orange-700";
      case "Nhân sự":
        return "bg-rose-50 border-rose-100 text-rose-700";
      case "Dịch vụ ngoài":
        return "bg-lime-50 border-lime-100 text-lime-700";
      default:
        return "bg-zinc-50 border-zinc-100 text-zinc-600";
    }
  };

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((sup) => {
      // 1. Search filter: search by Name, shortName, taxCode, contactName, phone, email, address
      const searchLower = supplierSearch.trim().toLowerCase();
      const matchesSearch =
        !searchLower ||
        sup.name.toLowerCase().includes(searchLower) ||
        (sup.shortName && sup.shortName.toLowerCase().includes(searchLower)) ||
        sup.taxCode.toLowerCase().includes(searchLower) ||
        (sup.contactName && sup.contactName.toLowerCase().includes(searchLower)) ||
        (sup.phone && sup.phone.toLowerCase().includes(searchLower)) ||
        (sup.email && sup.email.toLowerCase().includes(searchLower)) ||
        sup.address.toLowerCase().includes(searchLower);

      // 2. Group filter
      const matchesGroup =
        supplierGroupFilter === "all" ||
        getCategoryLabel(sup.group) === supplierGroupFilter;

      // 3. Rating filter (IMPORTANT!)
      const matchesRating =
        supplierRatingFilter === "all" ||
        sup.rating === parseInt(supplierRatingFilter);

      // 4. Status filter
      const matchesStatus =
        supplierStatusFilter === "all" ||
        sup.status === supplierStatusFilter;

      return matchesSearch && matchesGroup && matchesRating && matchesStatus;
    });
  }, [suppliers, supplierSearch, supplierGroupFilter, supplierRatingFilter, supplierStatusFilter]);

  const dynamicCategories = useMemo(() => {
    const set = new Set<string>();
    // Seed default standardized options first
    const defaultLabels = [
      "Thuốc",
      "Vật tư Y tế / Tiêu hao",
      "Trang thiết bị Y tế",
      "Hóa chất & Sinh phẩm",
      "Thiết bị & Phần mềm CNTT",
      "Hành chính",
      "Thuê TTB KSK",
      "Marketing",
      "M&E"
    ];
    defaultLabels.forEach(lbl => set.add(lbl));

    // Incorporate custom configured categories in Firestore
    Object.values(categories).forEach((lbl) => {
      if (typeof lbl === "string" && lbl) {
        set.add(getCategoryLabel(lbl));
      }
    });

    // Extract categories from real supplier records
    suppliers.forEach((sup) => {
      if (sup.group) {
        set.add(getCategoryLabel(sup.group));
      }
    });

    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [suppliers, categories]);

  const exportSuppliersToCSV = () => {
    const headers = [
      "STT",
      "Tên Nhà Cung Cấp",
      "Tên Viết Tắt",
      "Mã Số Thuế",
      "Lĩnh Vực Chủ Đạo",
      "Dịch Vụ Cung Cấp Cụ Thể",
      "Địa Chỉ Trụ Sở",
      "Điện Thoại",
      "Email",
      "Website",
      "Fax",
      "Người Đại Diện Pháp Luật",
      "Chức Vụ",
      "Giấy Ủy Quyền",
      "Tên Người Thụ Hưởng (Bank)",
      "Số Tài Khoản (Bank)",
      "Ngân Hàng",
      "Viết Tắt Ngân Hàng",
      "Chi Nhánh Ngân Hàng",
      "Phòng Giao Dịch",
      "Tỉnh/Thành Phố",
      "Người Liên Hệ Trực Tiếp",
      "Số Liên Hệ",
      "Email Nhận Đơn Hàng",
      "Đánh Giá (Số sao)",
      "Trạng Thái",
      "Ghi Chú"
    ];

    const rows = filteredSuppliers.map((sup, index) => {
      const categoryLabel = getCategoryLabel(sup.group);
      const statusText = sup.status === "active" ? "Đang hoạt động" : "Tạm ngưng";
      return [
        index + 1,
        `"${(sup.name || "").replace(/"/g, '""')}"`,
        `"${(sup.shortName || "").replace(/"/g, '""')}"`,
        `"${(sup.taxCode || "").replace(/"/g, '""')}"`,
        `"${categoryLabel.replace(/"/g, '""')}"`,
        `"${(sup.serviceProvided || "").replace(/"/g, '""')}"`,
        `"${(sup.address || "").replace(/"/g, '""')}"`,
        `"${(sup.phone || "").replace(/"/g, '""')}"`,
        `"${(sup.email || "").replace(/"/g, '""')}"`,
        `"${(sup.website || "").replace(/"/g, '""')}"`,
        `"${(sup.fax || "").replace(/"/g, '""')}"`,
        `"${(sup.representative || "").replace(/"/g, '""')}"`,
        `"${(sup.position || "").replace(/"/g, '""')}"`,
        `"${(sup.authorizationLetter || "").replace(/"/g, '""')}"`,
        `"${(sup.beneficiaryName || "").replace(/"/g, '""')}"`,
        `"${(sup.bankAccount || "").replace(/"/g, '""')}"`,
        `"${(sup.bankName || "").replace(/"/g, '""')}"`,
        `"${(sup.bankAbbreviation || "").replace(/"/g, '""')}"`,
        `"${(sup.bankBranch || "").replace(/"/g, '""')}"`,
        `"${(sup.pgd || "").replace(/"/g, '""')}"`,
        `"${(sup.city || "").replace(/"/g, '""')}"`,
        `"${(sup.contactName || "").replace(/"/g, '""')}"`,
        `"${(sup.contactPhone || "").replace(/"/g, '""')}"`,
        `"${(sup.orderEmail || "").replace(/"/g, '""')}"`,
        sup.rating || 0,
        `"${statusText}"`,
        `"${(sup.notes || "").replace(/"/g, '""')}"`
      ];
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Danh_Sach_Nha_Cung_Cap_Tam_Tri_Sai_Gon.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Xuất danh sách nhà cung cấp thành công!", "success");
  };

  const [budgets, setBudgets] = useState<Record<string, number>>({
    T1: 0,
    T2: 0,
    T3: 0,
    T4: 0,
    T5: 0,
    T6: 0,
    T7: 0,
    T8: 0,
    T9: 0,
    T10: 0,
    T11: 0,
    T12: 0,
  });
  const [tempBudgets, setTempBudgets] = useState<Record<string, number>>({});
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);

  const [printItem, setPrintItem] = useState<{
    type: "PR" | "PO" | "PAYMENT";
    data: any;
  } | null>(null);

  // Contract form fields state
  const [contractForm, setContractForm] = useState({
    id: "",
    contractCode: "",
    contractNumber: "",
    category: "medicine",
    contractType: "HỢP ĐỒNG CUNG CẤP HÀNG HÓA",
    title: "",
    supplierName: "",
    partnerName: "",
    value: "" as any,
    signingDate: "",
    signedDate: "",
    startDate: "",
    endDate: "",
    partnerRepName: "",
    partnerRepTitle: "",
    companyRepName: "",
    companyRepTitle: "",
    originalsCount: 1,
    copiesCount: 0,
    notes: "",
    paymentTerms: "",
    terminationTerms: "",
    paymentTerm: "",
    paymentMethod: "",
    terminationClause: "",
    status: "active" as any,
    stt: "",
    taxCode: "",
    buyerName: "PHÒNG KHÁM ĐA KHOA THUẬN MỸ SÀI GÒN",
    powerOfAttorney: "",
    documentCount: 1,
    buyerSignerName: "",
    buyerSignerRole: "",
    supplierSignerName: "",
    supplierSignerRole: "",
  });

  const [editingContract, setEditingContract] =
    useState<PurchaseContract | null>(null);
  const [isEditContractModalOpen, setIsEditContractModalOpen] = useState(false);

  // Editing states representing database documents
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [isEditSupplierModalOpen, setIsEditSupplierModalOpen] = useState(false);
  const [supplierModalTab, setSupplierModalTab] = useState<"general" | "legal" | "banking" | "transaction">("general");
  const [selectedDetailSupplier, setSelectedDetailSupplier] = useState<Supplier | null>(null);
  const [selectedDetailPO, setSelectedDetailPO] = useState<PurchaseOrder | null>(null);
  const [activePoDetailTab, setActivePoDetailTab] = useState<"general" | "pricing" | "technical" | "vehicle" | "contract">("general");

  const [editingPO, setEditingPO] = useState<PurchaseOrder | null>(null);
  const [isEditPOModalOpen, setIsEditPOModalOpen] = useState(false);

  const [editingPR, setEditingPR] = useState<PurchaseProposal | null>(null);
  const [isEditPRModalOpen, setIsEditPRModalOpen] = useState(false);

  // Form Fields State
  const [prForm, setPrForm] = useState({
    code: "",
    title: "",
    departmentId: currentUser?.departmentId || "",
    proposingDepartmentId: currentUser?.departmentId || "",
    proposerName: currentUser?.displayName || "",
    category: "medical_supplies",
    estimatedCost: "",
    reason: "",
    supplierName: "",
    attachment: "",
    attachmentUrl: "",
    proposerPhone: "",
    items: [] as PurchaseProposalItem[],
  });

  const [supplierForm, setSupplierForm] = useState({
    name: "",
    shortName: "",
    taxCode: "",
    group: "medical_supplies",
    serviceProvided: "",
    address: "",
    phone: "",
    email: "",
    website: "",
    fax: "",
    representative: "",
    position: "",
    authorizationLetter: "",
    beneficiaryName: "",
    bankAccount: "",
    bankName: "",
    bankAbbreviation: "",
    bankBranch: "",
    pgd: "",
    city: "",
    contactName: "",
    contactPhone: "",
    orderEmail: "",
    notes: "",
    rating: 5,
    status: "active" as "active" | "inactive",
  });

  const [poForm, setPoForm] = useState({
    poCode: "",
    prCode: "",
    prCodes: [] as string[],
    supplierName: "",
    totalAmount: "",
    category: "medical_supplies",
    departmentId: currentUser?.departmentId || "",
    attachment: "",
    attachmentUrl: "",
    isDirectPo: false,

    // Additional fields
    group: "",
    detailGroup: "",
    proposalDate: "",
    proposalMonth: "",
    receivedDate: "",
    proposerName: "",
    approverName: "",
    neededDate: "",
    poDate: "",
    reason: "",
    proposerPhone: "",
    items: [] as PurchaseProposalItem[],
    prItemNo: "",
    poItemNo: "",
    itemNamePr: "",
    itemNameInvoice: "",
    unit: "",
    quantity: "",
    unitPrice: "",
    subtotal: "",
    vatRate: "",
    vatAmount: "",
    invoiceNo: "",
    invoiceDate: "",
    spec: "",
    expiryDate: "",
    manufacturer: "",
    country: "",
    tenderWinner: "",
    tenderDecisionNo: "",
    tenderValidity: "",
    licenseNo: "",
    insuranceNo: "",
    issueDate: "",
    tgbhCode: "",
    licensePlate: "",
    vehicleType: "",
    vehicleModel: "",
    chassisNo: "",
    engineNo: "",
    vehicleCapacity: "",
    vehicleValue: "",
    gtx: "",
    equipmentModel: "",
    equipmentManufacturer: "",
    equipmentCountry: "",
    equipmentYear: "",
    serialNo: "",
    installationDate: "",
    acceptanceDate: "",
    warrantyPeriod: "",
    warrantyExpiryDate: "",
    maintenanceFrequency: "",
    installationLocation: "",
    contractTerm: "",
    paymentTerm: "",
    paymentConditions: "",
    paymentMethod: "",
    attachedDocs: "",
    procurementProgress: "",
    orderDate: "",
    expectedCompletionDate: "",
    deliveryDate: "",
    notes: "",
  });

  const [createPoTab, setCreatePoTab] = useState<"general" | "pricing" | "technical" | "vehicle" | "contract">("general");
  const [editPoTab, setEditPoTab] = useState<"general" | "pricing" | "technical" | "vehicle" | "contract">("general");

  const [paymentForm, setPaymentForm] = useState({
    poCode: "",
    supplierName: "",
    amount: "",
    notes: "",
    proposerName: currentUser?.name || "Cán bộ nghiệp vụ",
    departmentName: departments[0]?.name || "Văn phòng hành chính",
    paymentPurpose: "",
    advanceAmount: "0",
    paymentMethod: "transfer" as "cash" | "transfer" | "refund",
    beneficiaryName: "",
    beneficiaryAccount: "",
    beneficiaryBank: "",
    attachedDocs: "Hóa đơn tài chính, Biên bản bàn giao nghiệm thu",
    paymentDate: format(new Date(), "dd/MM/yyyy"),
  });

  // Filter conditions
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Contract-specific filter states
  const [contractSearchQuery, setContractSearchQuery] = useState("");
  const [contractTypeFilter, setContractTypeFilter] = useState("all");
  const [contractStatusFilter, setContractStatusFilter] = useState("all");
  const [activeContractCategory, setActiveContractCategory] = useState<string>("all");
  const [selectedContract, setSelectedContract] = useState<PurchaseContract | null>(null);
  const [isContractDetailModalOpen, setIsContractDetailModalOpen] = useState(false);

  // PO-specific filter states
  const [poSearchQuery, setPoSearchQuery] = useState("");
  const [poDeliveryFilter, setPoDeliveryFilter] = useState("all");
  const [poPaymentFilter, setPoPaymentFilter] = useState("all");

  // Payment-specific filter states
  const [paymentSearchQuery, setPaymentSearchQuery] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");

  // PR Auto-Generator rules states
  const [autoGenPRCode, setAutoGenPRCode] = useState(true);
  const [prSubsidiaryCode, setPrSubsidiaryCode] = useState("SG");

  const generatePRCode = (categoryKey: string, subsidiary: string) => {
    const currentYear = new Date().getFullYear().toString().slice(-2);
    
    // Check if pharmacy or consumables
    const categoryLabel = categories[categoryKey] || categoryKey || "";
    const isPharmacyOrConsumable = 
      ["medicine", "medical_supplies", "supplies", "vtyt", "VTYT"].includes(categoryKey) ||
      categoryLabel.toLowerCase().includes("thuốc") ||
      categoryLabel.toLowerCase().includes("tiêu hao") ||
      categoryLabel.toLowerCase().includes("vtyt") ||
      categoryLabel.toLowerCase().includes("vật tư y tế");

    // Get next sequence from existing proposals
    let maxSeq = 0;
    const regex = new RegExp(`PR/(?:P/)?${subsidiary}-${currentYear}-(\\d{4})`, "i");
    proposals.forEach((p) => {
      if (p.code) {
        const match = p.code.match(regex);
        if (match) {
          const seq = parseInt(match[1], 10);
          if (seq > maxSeq) {
            maxSeq = seq;
          }
        }
      }
    });
    const nextSeq = maxSeq + 1;
    const seqStr = String(nextSeq).padStart(4, "0");

    const pPart = isPharmacyOrConsumable ? "P/" : "";
    return `PR/${pPart}${subsidiary}-${currentYear}-${seqStr}`;
  };

  // Auto-generate PR code reactively
  useEffect(() => {
    if (isPRModalOpen && autoGenPRCode) {
      const generated = generatePRCode(prForm.category, prSubsidiaryCode);
      setPrForm((prev) => ({ ...prev, code: generated }));
    }
  }, [isPRModalOpen, prForm.category, prSubsidiaryCode, autoGenPRCode, proposals]);

  // PO Auto-Generator rules states
  const [autoGenPOCode, setAutoGenPOCode] = useState(true);
  const [poSubsidiaryCode, setPoSubsidiaryCode] = useState("SG");

  const autoDerivePOCode = (prCode: string) => {
    if (!prCode) return "";
    const trimmed = prCode.trim();
    if (trimmed.toUpperCase().startsWith("PR/")) {
      return "PO/" + trimmed.slice(3);
    }
    if (trimmed.toUpperCase().startsWith("PR-")) {
      return "PO-" + trimmed.slice(3);
    }
    if (trimmed.toUpperCase().startsWith("PR")) {
      return "PO" + trimmed.slice(2);
    }
    return "PO/" + trimmed;
  };

  const generatePOCode = (categoryKey: string, subsidiary: string) => {
    const currentYear = new Date().getFullYear().toString().slice(-2);
    
    // Check if pharmacy or consumables
    const categoryLabel = categories[categoryKey] || categoryKey || "";
    const isPharmacyOrConsumable = 
      ["medicine", "medical_supplies", "supplies", "vtyt", "VTYT"].includes(categoryKey) ||
      categoryLabel.toLowerCase().includes("thuốc") ||
      categoryLabel.toLowerCase().includes("tiêu hao") ||
      categoryLabel.toLowerCase().includes("vtyt") ||
      categoryLabel.toLowerCase().includes("vật tư y tế");

    // Get next sequence from existing pos
    let maxSeq = 0;
    const regex = new RegExp(`PO/(?:P/)?${subsidiary}-${currentYear}-(\\d{4})`, "i");
    pos.forEach((p) => {
      if (p.poCode) {
        const match = p.poCode.match(regex);
        if (match) {
          const seq = parseInt(match[1], 10);
          if (seq > maxSeq) {
            maxSeq = seq;
          }
        }
      }
    });
    const nextSeq = maxSeq + 1;
    const seqStr = String(nextSeq).padStart(4, "0");

    const pPart = isPharmacyOrConsumable ? "P/" : "";
    return `PO/${pPart}${subsidiary}-${currentYear}-${seqStr}`;
  };

  // Auto-generate PO code reactively
  useEffect(() => {
    if (isPOModalOpen && autoGenPOCode) {
      if (!poForm.isDirectPo) {
        // Link to PR -> derive from first selected PR, or single prCode field
        const referencedPR = poForm.prCodes && poForm.prCodes.length > 0 
          ? poForm.prCodes[0] 
          : poForm.prCode;
        if (referencedPR) {
          const derived = autoDerivePOCode(referencedPR);
          setPoForm((prev) => ({ ...prev, poCode: derived }));
        } else {
          setPoForm((prev) => ({ ...prev, poCode: "" }));
        }
      } else {
        // Direct PO -> generate based on category & subsidiary
        const generated = generatePOCode(poForm.category, poSubsidiaryCode);
        setPoForm((prev) => ({ ...prev, poCode: generated }));
      }
    }
  }, [isPOModalOpen, poForm.isDirectPo, poForm.prCodes, poForm.prCode, poForm.category, poSubsidiaryCode, autoGenPOCode, pos]);

  const filteredPOs = useMemo(() => {
    return pos.filter((po) => {
      const code = po.poCode || "";
      const prCode = po.prCode || "";
      const dept = po.departmentName || "";
      const supplier = po.supplierName || "";
      const matchSearch =
        !poSearchQuery ||
        code.toLowerCase().includes(poSearchQuery.toLowerCase()) ||
        prCode.toLowerCase().includes(poSearchQuery.toLowerCase()) ||
        dept.toLowerCase().includes(poSearchQuery.toLowerCase()) ||
        supplier.toLowerCase().includes(poSearchQuery.toLowerCase());
      
      const matchDelivery =
        poDeliveryFilter === "all" || po.deliveryStatus === poDeliveryFilter;
      const matchPayment =
        poPaymentFilter === "all" || po.paymentStatus === poPaymentFilter;
      
      return matchSearch && matchDelivery && matchPayment;
    });
  }, [pos, poSearchQuery, poDeliveryFilter, poPaymentFilter]);

  const filteredPaymentsList = useMemo(() => {
    return payments.filter((p) => {
      const code = p.payCode || "";
      const poCode = p.poCode || "";
      const supplier = p.supplierName || "";
      const notes = p.notes || "";
      const matchSearch =
        !paymentSearchQuery ||
        code.toLowerCase().includes(paymentSearchQuery.toLowerCase()) ||
        poCode.toLowerCase().includes(paymentSearchQuery.toLowerCase()) ||
        supplier.toLowerCase().includes(paymentSearchQuery.toLowerCase()) ||
        notes.toLowerCase().includes(paymentSearchQuery.toLowerCase());
      
      const matchStatus =
        paymentStatusFilter === "all" || p.status === paymentStatusFilter;
      
      return matchSearch && matchStatus;
    });
  }, [payments, paymentSearchQuery, paymentStatusFilter]);

  const filteredContracts = useMemo(() => {
    return contracts.filter((c) => {
      const matchesCategory =
        activeContractCategory === "all" ||
        c.category === activeContractCategory;

      const code = c.contractCode || c.contractNumber || "";
      const partner = c.supplierName || c.partnerName || "";
      const title = c.title || "";
      const buyerName = c.buyerName || "";
      const buyerSigner = c.buyerSignerName || c.companyRepName || "";
      const supplierSigner = c.supplierSignerName || c.partnerRepName || "";
      
      const matchesSearch =
        !contractSearchQuery ||
        code.toLowerCase().includes(contractSearchQuery.toLowerCase()) ||
        title.toLowerCase().includes(contractSearchQuery.toLowerCase()) ||
        partner.toLowerCase().includes(contractSearchQuery.toLowerCase()) ||
        buyerName.toLowerCase().includes(contractSearchQuery.toLowerCase()) ||
        buyerSigner.toLowerCase().includes(contractSearchQuery.toLowerCase()) ||
        supplierSigner.toLowerCase().includes(contractSearchQuery.toLowerCase());
      
      const matchesType =
        contractTypeFilter === "all" ||
        c.contractType === contractTypeFilter;

      let matchesStatus = false;
      if (contractStatusFilter === "all") {
        matchesStatus = true;
      } else if (contractStatusFilter === "expiring") {
        const days = getDaysRemaining(c.endDate);
        matchesStatus = c.status === "active" && days !== null && days >= 0 && days <= 30;
      } else {
        matchesStatus = c.status === contractStatusFilter;
      }

      return matchesCategory && matchesSearch && matchesType && matchesStatus;
    });
  }, [contracts, activeContractCategory, contractSearchQuery, contractTypeFilter, contractStatusFilter]);

  const expiringContractsCount = useMemo(() => {
    return contracts.filter((c) => {
      if (c.status !== "active") return false;
      const days = getDaysRemaining(c.endDate);
      return days !== null && days >= 0 && days <= 30;
    }).length;
  }, [contracts]);

  // Real-time integration using high-performance listeners (MongoDB bound via db proxy)
  useEffect(() => {
    const unsubPR = onSnapshot(
      collection(db, "purchasingProposals"),
      (snap) => {
        let list: PurchaseProposal[] = [];
        snap.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as any);
        });
        list.sort((a, b) => {
          const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tB - tA;
        });
        setProposals(list);
      },
    );


    // 2. Load Suppliers
    const unsubSup = onSnapshot(
      collection(db, "purchasingSuppliers"),
      (snap) => {
        let list: Supplier[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as any));
        setSuppliers(list);
      },
    );

    // 3. Load POs
    const unsubPO = onSnapshot(collection(db, "purchasingPOs"), (snap) => {
      let list: PurchaseOrder[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as any));
      setPOs(list);
    });

    // 4. Load Payments
    const unsubPay = onSnapshot(
      collection(db, "purchasingPayments"),
      (snap) => {
        let list: PaymentRequest[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as any));
        setPayments(list);
      },
    );

    // One-time cleanup of original seed contract data to let user enter fresh records
    if (!localStorage.getItem("has_cleared_seed_contracts_v1")) {
      const clearExistingSeed = async () => {
        try {
          const snapshot = await getDocs(collection(db, "purchasingContracts"));
          await Promise.all(snapshot.docs.map(docSnap => deleteDoc(doc(db, "purchasingContracts", docSnap.id))));
          localStorage.setItem("has_cleared_seed_contracts_v1", "true");
          console.log("Successfully cleared original contract data.");
        } catch (err) {
          console.error("Error clearing original contract data:", err);
        }
      };
      clearExistingSeed();
    }

    // 5. Load Contracts
    const unsubContract = onSnapshot(
      collection(db, "purchasingContracts"),
      (snap) => {
        let list: PurchaseContract[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as any));
        // Sort by STT sequence numerically
        list.sort((a, b) => {
          const sttA = parseFloat(a.stt || "0") || 0;
          const sttB = parseFloat(b.stt || "0") || 0;
          return sttA - sttB;
        });
        setContracts(list);
      },
    );

    // 6. Load Activity Groups / Categories
    const unsubCat = onSnapshot(
      collection(db, "purchasingCategories"),
      (snap) => {
        if (snap.empty) {
          // Seed default categories into Firestore
          Object.entries(CATEGORY_LABELS).forEach(async ([key, label]) => {
            try {
              await addDoc(collection(db, "purchasingCategories"), {
                key,
                label,
                color: CATEGORY_COLORS[key] || "#6B7280",
                createdAt: new Date().toISOString(),
              });
            } catch (e) {
              console.error("Error seeding category:", e);
            }
          });
        } else {
          const catMap: Record<string, string> = { ...CATEGORY_LABELS };
          const colorMap: Record<string, string> = { ...CATEGORY_COLORS };
          const list: {
            id: string;
            key: string;
            label: string;
            color: string;
          }[] = [];
          snap.forEach((d) => {
            const data = d.data();
            if (data.key && data.label) {
              catMap[data.key] = data.label;
              colorMap[data.key] = data.color || "#6B7280";
              list.push({
                id: d.id,
                key: data.key,
                label: data.label,
                color: data.color || "#6B7280",
              });
            }
          });
          setCategories(catMap);
          setCategoryColors(colorMap);
          setCategoryList(list);
        }
      },
    );

    // 7. Load Budgets
    const unsubBudget = onSnapshot(
      collection(db, "purchasingBudgets"),
      (snap) => {
        const bDoc = snap.docs.find((d) => d.id === "yearly_budget_2026");
        if (bDoc) {
          const data = bDoc.data() as Record<string, number>;
          setBudgets(data);
          setTempBudgets(data);
        } else {
          // First-time load: initialize with 0 for all T1-T12 months and save
          const initialDoc: Record<string, number> = {
            T1: 0,
            T2: 0,
            T3: 0,
            T4: 0,
            T5: 0,
            T6: 0,
            T7: 0,
            T8: 0,
            T9: 0,
            T10: 0,
            T11: 0,
            T12: 0,
          };
          setDoc(
            doc(db, "purchasingBudgets", "yearly_budget_2026"),
            initialDoc,
          ).catch((err) => console.error(err));
          setBudgets(initialDoc);
          setTempBudgets(initialDoc);
        }
      },
    );

    return () => {
      unsubPR();
      unsubSup();
      unsubPO();
      unsubPay();
      unsubContract();
      unsubCat();
      unsubBudget();
    };
  }, []);

  useEffect(() => {
    if (departments.length > 0) {
      setPrForm((prev) => ({
        ...prev,
        departmentId: prev.departmentId || departments[0].id,
        proposingDepartmentId:
          prev.proposingDepartmentId ||
          currentUser?.departmentId ||
          departments[0].id,
        proposerName: prev.proposerName || currentUser?.displayName || "",
      }));
    }
  }, [departments, currentUser]);

  const handleTempBudgetChange = (monthKey: string, val: number) => {
    setTempBudgets((prev) => ({
      ...prev,
      [monthKey]: val,
    }));
  };

  // Format currencies beautifully in VND million/billion
  const formatVND = (value: number) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(value);
  };

  const normalizeDeliveryStatus = (status: string | undefined): string => {
    if (!status) return "pending";
    const s = status.toLowerCase().trim();
    if (s === "pending" || s.includes("chờ") || s.includes("cho") || s.includes("chua")) return "pending";
    if (s === "delivering" || s.includes("đang") || s.includes("dang")) return "delivering";
    if (s === "delivered" || s.includes("đã giao") || s.includes("da giao") || s.includes("bàn giao") || s.includes("ban giao") || s.includes("hoàn thành") || s.includes("hoan thanh") || s.includes("hoàn tất") || s.includes("hoan tat")) return "delivered";
    return "pending";
  };

  const normalizePaymentStatus = (status: string | undefined): string => {
    if (!status) return "unpaid";
    const s = status.toLowerCase().trim();
    if (s === "unpaid" || s.includes("chưa") || s.includes("chua")) return "unpaid";
    if (s === "partially_paid" || s.includes("một phần") || s.includes("mot phan") || s.includes("lẻ") || s.includes("tam ung") || s.includes("tạm ứng")) return "partially_paid";
    if (s === "paid" || s.includes("đã thanh toán") || s.includes("da thanh toan") || s.includes("đã t.toán") || s.includes("đã chuyển khoản") || s.includes("đã giải ngân") || s.includes("da chuyen khoan") || s.includes("da giai ngan") || s.includes("tất toán") || s.includes("tat toan")) return "paid";
    return "unpaid";
  };

  const convertNumberToVietnameseWords = (num: number): string => {
    if (num === 0) return "Không đồng";
    const units = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];
    const digits = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

    const readThreeDigits = (n: number, showZeroHundred: boolean): string => {
      let hundred = Math.floor(n / 100);
      let ten = Math.floor((n % 100) / 10);
      let unit = n % 10;
      let res = "";

      if (hundred > 0 || showZeroHundred) {
        res += digits[hundred] + " trăm ";
      }

      if (ten > 1) {
        res += digits[ten] + " mươi ";
      } else if (ten === 1) {
        res += "mười ";
      } else if (hundred > 0 && unit > 0) {
        res += "lẻ ";
      }

      if (unit > 0) {
        if (unit === 1 && ten > 1) {
          res += "mốt";
        } else if (unit === 5 && ten > 0) {
          res += "lăm";
        } else {
          res += digits[unit];
        }
      }
      return res.trim();
    };

    let str = "";
    let temp = num;
    let unitIdx = 0;

    while (temp > 0) {
      let part = temp % 1000;
      if (part > 0) {
        let partStr = readThreeDigits(part, temp > 1000);
        str = partStr + " " + units[unitIdx] + " " + str;
      }
      temp = Math.floor(temp / 1000);
      unitIdx++;
    }

    str = str.trim().replace(/\s+/g, " ");
    if (!str) return "Không đồng";

    str = str.charAt(0).toUpperCase() + str.slice(1) + " đồng chẵn";
    return str;
  };

  // Aggregated analytical records from current live MongoDB states
  const totalSpend = useMemo(() => {
    return proposals
      .filter((p) =>
        ["completed", "delivering", "approved", "ordering"].includes(p.status),
      )
      .reduce((sum, p) => sum + p.estimatedCost, 0);
  }, [proposals]);

  const progressCounts = useMemo(() => {
    return {
      pending: proposals.filter(
        (p) =>
          p.status === "pending_dept" ||
          p.status === "pending_purchasing" ||
          p.status === "pending_director",
      ).length,
      po: pos.length,
      delivering: pos.filter((po) => po.deliveryStatus === "delivering").length,
      payment: payments.filter((pay) => pay.status === "pending").length,
      completed: payments.filter((pay) => pay.status === "completed").length,
    };
  }, [proposals, pos, payments]);

  // Handle Form Submissions to MongoDB
  const handleCreatePR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prForm.title || prForm.estimatedCost === "" || prForm.estimatedCost === undefined || prForm.estimatedCost === null || !prForm.supplierName) {
      showToast("Vui lòng điền đầy đủ các thông tin cần thiết!", "error");
      return;
    }

    if (!prForm.items || prForm.items.length === 0) {
      showToast("Vui lòng thêm ít nhất một mặt hàng đề xuất!", "error");
      return;
    }

    // Tự động gán hình ảnh mặc định nếu chưa tải lên để không chặn nghiệp vụ
    prForm.items.forEach((item) => {
      if (!item.imageUrl) {
        item.imageUrl = "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=150";
      }
    });

    try {
      let prCode = prForm.code.trim();
      if (!prCode) {
        prCode = generatePRCode(prForm.category, prSubsidiaryCode);
      }

      const newPR: Partial<PurchaseProposal> = {
        code: prCode,
        poCode: "-",
        title: prForm.title,
        departmentId: prForm.departmentId || departments[0]?.id || "dep-other",
        proposingDepartmentId:
          prForm.proposingDepartmentId ||
          prForm.departmentId ||
          departments[0]?.id ||
          "dep-other",
        category: prForm.category,
        estimatedCost: Number(prForm.estimatedCost),
        status: "pending_dept",
        supplierName: prForm.supplierName,
        proposerName:
          prForm.proposerName ||
          currentUser?.displayName ||
          "Trưởng phòng hành chính",
        date: format(new Date(), "dd/MM/yyyy"),
        createdAt: new Date().toISOString(),
        attachment: prForm.attachment || "",
        attachmentUrl: prForm.attachmentUrl || "",
        reason: prForm.reason || "",
        proposerPhone: prForm.proposerPhone || "",
        items: prForm.items || [],
      };

      await addDoc(collection(db, "purchasingProposals"), newPR);
      showToast(
        `Lập phiếu đề xuất mua hàng ${prCode} toàn viện thành công! Đang mở bản in...`,
        "success",
      );
      setIsPRModalOpen(false);
      setPrintItem({
        type: "PR",
        data: newPR,
      });
      setPrForm({
        code: "",
        title: "",
        departmentId: currentUser?.departmentId || "",
        proposingDepartmentId: currentUser?.departmentId || "",
        proposerName: currentUser?.displayName || "",
        category: "medical_supplies",
        estimatedCost: "",
        reason: "",
        supplierName: "",
        attachment: "",
        attachmentUrl: "",
        proposerPhone: "",
        items: [],
      });
    } catch (err) {
      showToast("Lỗi khi thêm phiếu đề xuất vào MongoDB", "error");
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierForm.name || !supplierForm.taxCode) {
      showToast("Vui lòng nhập tên và Mã số thuế đối tác!", "error");
      return;
    }

    try {
      await addDoc(collection(db, "purchasingSuppliers"), {
        ...supplierForm,
        rating: Number(supplierForm.rating),
      });
      showToast("Thêm đối tác cung ứng vào hệ thống thành công!", "success");
      setIsSupplierModalOpen(false);
      setSupplierForm({
        name: "",
        shortName: "",
        taxCode: "",
        group: "medical_supplies",
        serviceProvided: "",
        address: "",
        phone: "",
        email: "",
        website: "",
        fax: "",
        representative: "",
        position: "",
        authorizationLetter: "",
        beneficiaryName: "",
        bankAccount: "",
        bankName: "",
        bankAbbreviation: "",
        bankBranch: "",
        pgd: "",
        city: "",
        contactName: "",
        contactPhone: "",
        orderEmail: "",
        notes: "",
        rating: 5,
        status: "active",
      });
    } catch (err) {
      showToast("Liên kết lỗi dữ liệu đối tác!", "error");
    }
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    const activePrCodes = poForm.isDirectPo 
      ? [] 
      : (poForm.prCodes && poForm.prCodes.length > 0
          ? poForm.prCodes
          : [poForm.prCode].filter(Boolean));

    if (
      (!poForm.isDirectPo && activePrCodes.length === 0) ||
      !poForm.supplierName ||
      !poForm.totalAmount
    ) {
      showToast(
        poForm.isDirectPo
          ? "Yêu cầu điền tên nhà cung cấp và tổng kinh phí!"
          : "Yêu cầu chọn đề xuất PR, điền tên nhà cung cấp và tổng kinh phí!",
        "error",
      );
      return;
    }

    try {
      let poCode = poForm.poCode ? poForm.poCode.trim() : "";
      if (!poCode) {
        if (!poForm.isDirectPo) {
          const referencedPR = poForm.prCodes && poForm.prCodes.length > 0 
            ? poForm.prCodes[0] 
            : poForm.prCode;
          poCode = autoDerivePOCode(referencedPR) || `PO/SG-26-${Math.floor(1000 + Math.random() * 9000)}`;
        } else {
          poCode = generatePOCode(poForm.category, poSubsidiaryCode);
        }
      }
      const matchingDept = departments.find(
        (d) => d.id === poForm.departmentId,
      );

      const newPo: PurchaseOrder = {
        id: Math.random().toString(),
        poCode,
        prCode: poForm.isDirectPo ? "Không qua PR" : activePrCodes.join(", "),
        supplierName: poForm.supplierName,
        issuedDate: format(new Date(), "dd/MM/yyyy"),
        deliveryStatus: "pending",
        paymentStatus: "unpaid",
        totalAmount: Number(poForm.totalAmount),
        category: poForm.category,
        departmentName: matchingDept?.name || "Văn phòng hành chính",
        attachment: poForm.attachment || "",
        attachmentUrl: poForm.attachmentUrl || "",

        // Additional fields saved from the tabbed form
        group: poForm.group || "",
        detailGroup: poForm.detailGroup || "",
        proposalDate: poForm.proposalDate || "",
        proposalMonth: poForm.proposalMonth || "",
        receivedDate: poForm.receivedDate || "",
        proposerName: poForm.proposerName || "",
        approverName: poForm.approverName || "",
        neededDate: poForm.neededDate || "",
        poDate: poForm.poDate || "",
        reason: poForm.reason || "",
        prItemNo: poForm.prItemNo || "",
        poItemNo: poForm.poItemNo || "",
        itemNamePr: poForm.itemNamePr || "",
        itemNameInvoice: poForm.itemNameInvoice || "",
        unit: poForm.unit || "",
        quantity: poForm.quantity ? Number(poForm.quantity) : undefined,
        unitPrice: poForm.unitPrice ? Number(poForm.unitPrice) : undefined,
        subtotal: poForm.subtotal ? Number(poForm.subtotal) : undefined,
        vatRate: poForm.vatRate || "",
        vatAmount: poForm.vatAmount ? Number(poForm.vatAmount) : undefined,
        invoiceNo: poForm.invoiceNo || "",
        invoiceDate: poForm.invoiceDate || "",
        spec: poForm.spec || "",
        expiryDate: poForm.expiryDate || "",
        manufacturer: poForm.manufacturer || "",
        country: poForm.country || "",
        tenderWinner: poForm.tenderWinner || "",
        tenderDecisionNo: poForm.tenderDecisionNo || "",
        tenderValidity: poForm.tenderValidity || "",
        licenseNo: poForm.licenseNo || "",
        insuranceNo: poForm.insuranceNo || "",
        issueDate: poForm.issueDate || "",
        tgbhCode: poForm.tgbhCode || "",
        licensePlate: poForm.licensePlate || "",
        vehicleType: poForm.vehicleType || "",
        vehicleModel: poForm.vehicleModel || "",
        chassisNo: poForm.chassisNo || "",
        engineNo: poForm.engineNo || "",
        vehicleCapacity: poForm.vehicleCapacity || "",
        vehicleValue: poForm.vehicleValue ? Number(poForm.vehicleValue) : undefined,
        gtx: poForm.gtx || "",
        equipmentModel: poForm.equipmentModel || "",
        equipmentManufacturer: poForm.equipmentManufacturer || "",
        equipmentCountry: poForm.equipmentCountry || "",
        equipmentYear: poForm.equipmentYear || "",
        serialNo: poForm.serialNo || "",
        installationDate: poForm.installationDate || "",
        acceptanceDate: poForm.acceptanceDate || "",
        warrantyPeriod: poForm.warrantyPeriod || "",
        warrantyExpiryDate: poForm.warrantyExpiryDate || "",
        maintenanceFrequency: poForm.maintenanceFrequency || "",
        installationLocation: poForm.installationLocation || "",
        contractTerm: poForm.contractTerm || "",
        paymentTerm: poForm.paymentTerm || "",
        paymentConditions: poForm.paymentConditions || "",
        paymentMethod: poForm.paymentMethod || "",
        attachedDocs: poForm.attachedDocs || "",
        procurementProgress: poForm.procurementProgress || "",
        orderDate: poForm.orderDate || "",
        expectedCompletionDate: poForm.expectedCompletionDate || "",
        deliveryDate: poForm.deliveryDate || "",
        notes: poForm.notes || "",
        proposerPhone: poForm.proposerPhone || "",
        items: poForm.items || [],
      };

      await addDoc(collection(db, "purchasingPOs"), newPo);

      // Cập nhật ngược lại trạng thái của các PR được chọn
      if (!poForm.isDirectPo) {
        for (const prCode of activePrCodes) {
          const matchedPR = proposals.find((p) => p.code === prCode);
          if (matchedPR) {
            await updateDoc(doc(db, "purchasingProposals", matchedPR.id), {
              poCode: poCode,
              status: "approved",
            });
          }
        }
      }

      showToast(
        poForm.isDirectPo
          ? `Đã chính thức phát hành đơn đặt hàng trực tiếp ${poCode} thành công! Đang mở bản in...`
          : `Đã chính thức phát hành đơn đặt hàng ${poCode} liên kết ${activePrCodes.length} PR thành công! Đang mở bản in...`,
        "success",
      );
      setIsPOModalOpen(false);
      setPrintItem({
        type: "PO",
        data: newPo,
      });
      setPoForm({
        poCode: "",
        prCode: "",
        prCodes: [],
        supplierName: "",
        totalAmount: "",
        category: "medical_supplies",
        departmentId: currentUser?.departmentId || "",
        attachment: "",
        attachmentUrl: "",
        isDirectPo: false,
        group: "",
        detailGroup: "",
        proposalDate: "",
        proposalMonth: "",
        receivedDate: "",
        proposerName: "",
        approverName: "",
        neededDate: "",
        poDate: "",
        reason: "",
        proposerPhone: "",
        items: [],
        prItemNo: "",
        poItemNo: "",
        itemNamePr: "",
        itemNameInvoice: "",
        unit: "",
        quantity: "",
        unitPrice: "",
        subtotal: "",
        vatRate: "",
        vatAmount: "",
        invoiceNo: "",
        invoiceDate: "",
        spec: "",
        expiryDate: "",
        manufacturer: "",
        country: "",
        tenderWinner: "",
        tenderDecisionNo: "",
        tenderValidity: "",
        licenseNo: "",
        insuranceNo: "",
        issueDate: "",
        tgbhCode: "",
        licensePlate: "",
        vehicleType: "",
        vehicleModel: "",
        chassisNo: "",
        engineNo: "",
        vehicleCapacity: "",
        vehicleValue: "",
        gtx: "",
        equipmentModel: "",
        equipmentManufacturer: "",
        equipmentCountry: "",
        equipmentYear: "",
        serialNo: "",
        installationDate: "",
        acceptanceDate: "",
        warrantyPeriod: "",
        warrantyExpiryDate: "",
        maintenanceFrequency: "",
        installationLocation: "",
        contractTerm: "",
        paymentTerm: "",
        paymentConditions: "",
        paymentMethod: "",
        attachedDocs: "",
        procurementProgress: "",
        orderDate: "",
        expectedCompletionDate: "",
        deliveryDate: "",
        notes: "",
      });
      setCreatePoTab("general");
    } catch (err) {
      showToast("Lỗi phát hành PO!", "error");
    }
  };

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.poCode || !paymentForm.amount) {
      showToast("Dữ liệu thanh toán trống!", "error");
      return;
    }

    try {
      const paySuffix = Math.floor(100 + Math.random() * 900);
      const payCode = `HSTT-2026-${paySuffix}`;
      const newPay: PaymentRequest = {
        id: Math.random().toString(),
        payCode,
        poCode: paymentForm.poCode,
        supplierName: paymentForm.supplierName || "NCC Liên kết",
        amount: Number(paymentForm.amount),
        status: "pending",
        date: format(new Date(), "dd/MM/yyyy"),
        notes: paymentForm.notes,
        proposerName: paymentForm.proposerName,
        departmentName: paymentForm.departmentName,
        paymentPurpose: paymentForm.paymentPurpose || paymentForm.notes || "Thanh toán đợt mua hàng theo kế hoạch chung",
        advanceAmount: Number(paymentForm.advanceAmount || 0),
        paymentMethod: paymentForm.paymentMethod,
        beneficiaryName: paymentForm.beneficiaryName || paymentForm.supplierName,
        beneficiaryAccount: paymentForm.beneficiaryAccount,
        beneficiaryBank: paymentForm.beneficiaryBank,
        attachedDocs: paymentForm.attachedDocs,
        paymentDate: paymentForm.paymentDate || format(new Date(), "dd/MM/yyyy"),
      };

      await addDoc(collection(db, "purchasingPayments"), newPay);
      showToast(
        `Đã chuyển đề nghị thanh toán ${payCode} về phòng Kế toán! Đang mở bản in...`,
        "success",
      );
      setIsPaymentModalOpen(false);
      setPrintItem({
        type: "PAYMENT",
        data: newPay,
      });

      setPaymentForm({
        poCode: "",
        supplierName: "",
        amount: "",
        notes: "",
        proposerName: currentUser?.name || "Cán bộ nghiệp vụ",
        departmentName: departments[0]?.name || "Văn phòng hành chính",
        paymentPurpose: "",
        advanceAmount: "0",
        paymentMethod: "transfer" as "cash" | "transfer" | "refund",
        beneficiaryName: "",
        beneficiaryAccount: "",
        beneficiaryBank: "",
        attachedDocs: "Hóa đơn tài chính, Biên bản bàn giao nghiệm thu",
        paymentDate: format(new Date(), "dd/MM/yyyy"),
      });
    } catch (err) {
      showToast("Có lỗi xảy ra", "error");
    }
  };

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = contractForm.contractCode || contractForm.contractNumber;
    const partner = contractForm.supplierName || contractForm.partnerName;
    
    if (!code || !partner) {
      showToast(
        "Vui lòng điền Số hợp đồng và Tên đối tác!",
        "error",
      );
      return;
    }

    try {
      const valueNum = Number(contractForm.value) || 0;
      const signingDateVal = convertInputToDateFormat(contractForm.signedDate || contractForm.signingDate) || format(new Date(), "dd/MM/yyyy");
      const startDateVal = convertInputToDateFormat(contractForm.startDate) || format(new Date(), "dd/MM/yyyy");
      const endDateVal = convertInputToDateFormat(contractForm.endDate) || format(new Date(), "dd/MM/yyyy");

      await addDoc(collection(db, "purchasingContracts"), {
        ...contractForm,
        contractCode: code,
        contractNumber: code,
        supplierName: partner,
        partnerName: partner,
        signedDate: signingDateVal,
        signingDate: signingDateVal,
        startDate: startDateVal,
        endDate: endDateVal,
        value: valueNum,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      showToast("Thêm hợp đồng mới thành công!", "success");
      setIsContractModalOpen(false);
      setContractForm({
        id: "",
        contractCode: "",
        contractNumber: "",
        category: "medicine",
        contractType: "HỢP ĐỒNG CUNG CẤP HÀNG HÓA",
        title: "",
        supplierName: "",
        partnerName: "",
        value: "" as any,
        signingDate: "",
        signedDate: "",
        startDate: "",
        endDate: "",
        partnerRepName: "",
        partnerRepTitle: "",
        companyRepName: "",
        companyRepTitle: "",
        originalsCount: 1,
        copiesCount: 0,
        notes: "",
        paymentTerms: "",
        terminationTerms: "",
        paymentTerm: "",
        paymentMethod: "",
        terminationClause: "",
        status: "active" as any,
        stt: "",
        taxCode: "",
        buyerName: "PHÒNG KHÁM ĐA KHOA THUẬN MỸ SÀI GÒN",
        powerOfAttorney: "",
        documentCount: 1,
        buyerSignerName: "",
        buyerSignerRole: "",
        supplierSignerName: "",
        supplierSignerRole: "",
      });
    } catch (err) {
      showToast("Lỗi khi lưu hợp đồng vào database!", "error");
    }
  };

  const handleUpdateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContract) return;

    const code = editingContract.contractCode || editingContract.contractNumber;
    const partner = editingContract.supplierName || editingContract.partnerName;

    if (!code || !partner) {
      showToast(
        "Vui lòng điền Số hợp đồng và Tên đối tác!",
        "error",
      );
      return;
    }

    try {
      const { id, ...updateData } = editingContract;
      const valueNum = Number(updateData.value) || 0;
      const signedFormatted = convertInputToDateFormat(updateData.signedDate || updateData.signingDate || "");
      const startFormatted = convertInputToDateFormat(updateData.startDate || "");
      const endFormatted = convertInputToDateFormat(updateData.endDate || "");
      
      await updateDoc(doc(db, "purchasingContracts", id), {
        ...updateData,
        contractCode: code,
        contractNumber: code,
        supplierName: partner,
        partnerName: partner,
        value: valueNum,
        signedDate: signedFormatted,
        signingDate: signedFormatted,
        startDate: startFormatted,
        endDate: endFormatted,
        updatedAt: new Date().toISOString(),
      });

      showToast("Cập nhật hợp đồng thành công!", "success");
      setIsEditContractModalOpen(false);
      setEditingContract(null);
    } catch (err) {
      showToast("Lỗi khi cập nhật hợp đồng!", "error");
    }
  };

  const exportContractsToCSV = () => {
    // Generate CSV content
    const headers = [
      "STT",
      "Mã hợp đồng",
      "Loại hợp đồng",
      "Phân loại",
      "Tên hợp đồng / Nội dung",
      "Đối tác bên B",
      "Đơn vị bên A",
      "Đại diện bên A",
      "Chức vụ bên A",
      "Đại diện bên B",
      "Chức vụ bên B",
      "Ngày ký",
      "Hiệu lực từ",
      "Hiệu lực đến",
      "Giá trị (VNĐ)",
      "Thời hạn thanh toán",
      "Trạng thái",
      "Ghi chú"
    ];

    const rows = filteredContracts.map((c, index) => {
      const categoryLabel = CONTRACT_CATEGORIES.find(cat => cat.id === c.category)?.label || c.category || "";
      const code = c.contractCode || c.contractNumber || "";
      const partner = c.supplierName || c.partnerName || "";
      return [
        c.stt || (index + 1),
        `"${code.replace(/"/g, '""')}"`,
        `"${(c.contractType || "HỢP ĐỒNG CUNG CẤP HÀNG HÓA").replace(/"/g, '""')}"`,
        `"${categoryLabel.replace(/"/g, '""')}"`,
        `"${(c.title || "").replace(/"/g, '""')}"`,
        `"${partner.replace(/"/g, '""')}"`,
        `"${(c.buyerName || "PHÒNG KHÁM ĐA KHOA THUẬN MỸ SÀI GÒN").replace(/"/g, '""')}"`,
        `"${(c.buyerSignerName || c.companyRepName || "").replace(/"/g, '""')}"`,
        `"${(c.buyerSignerRole || c.companyRepTitle || "").replace(/"/g, '""')}"`,
        `"${(c.supplierSignerName || c.partnerRepName || "").replace(/"/g, '""')}"`,
        `"${(c.supplierSignerRole || c.partnerRepTitle || "").replace(/"/g, '""')}"`,
        `"${(c.signedDate || c.signingDate || "").replace(/"/g, '""')}"`,
        `"${(c.startDate || "").replace(/"/g, '""')}"`,
        `"${(c.endDate || "").replace(/"/g, '""')}"`,
        c.value || 0,
        `"${(c.paymentTerm || c.paymentMethod || c.paymentTerms || "").replace(/"/g, '""')}"`,
        c.status === "active" ? "Hiệu lực" : c.status === "expired" ? "Hết hạn" : c.status === "negotiating" ? "Thương thảo" : "Hủy bỏ",
        `"${(c.notes || "").replace(/"/g, '""')}"`
      ];
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    
    const catLabel = activeContractCategory === "all" ? "Tat_Ca" : activeContractCategory;
    link.setAttribute("download", `Bao_Cao_Hop_Dong_${catLabel}_Thuan_My.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Xuất báo cáo CSV thành công!", "success");
  };

  const exportPRToCSV = () => {
    const headers = [
      "Mã số PR",
      "Tên đề xuất",
      "Lý do",
      "Danh mục",
      "Bộ phận sử dụng",
      "Nhà cung cấp đề xuất",
      "Giá trị ước tính (VNĐ)",
      "Trạng thái duyệt",
      "Ngày tạo",
      "Người lập"
    ];

    const rows = filteredProposals.map((item) => {
      const deptObj = departments.find(
        (d) => d.id === item.proposingDepartmentId || d.id === item.departmentId
      );
      const deptName = deptObj ? deptObj.name : "N/A";
      const statusText = item.status === "pending" ? "Chờ duyệt" : item.status === "approved" ? "Đã duyệt" : item.status === "delivering" ? "Giao nhận" : "Đã T.Toán";
      return [
        `"${(item.code || "").replace(/"/g, '""')}"`,
        `"${(item.title || "").replace(/"/g, '""')}"`,
        `"${(item.reason || "").replace(/"/g, '""')}"`,
        `"${(categories[item.category] || item.category || "").replace(/"/g, '""')}"`,
        `"${deptName.replace(/"/g, '""')}"`,
        `"${(item.supplierName || "").replace(/"/g, '""')}"`,
        item.estimatedCost || 0,
        `"${statusText}"`,
        `"${(item.date || "").replace(/"/g, '""')}"`,
        `"${(item.proposerName || "").replace(/"/g, '""')}"`
      ];
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Bao_Cao_PR_Mua_Hang.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Xuất báo cáo PR thành công!", "success");
  };

  const exportPOToCSV = () => {
    const headers = [
      "Số PO",
      "Mã PR liên kết",
      "Bộ phận sử dụng",
      "Nhà cung cấp đối tác",
      "Ngày ban hành",
      "Tổng giá trị đơn (VNĐ)",
      "Trạng thái giao hàng",
      "Trạng thái thanh toán",
      "Mô tả chi tiết"
    ];

    const rows = filteredPOs.map((po) => {
      const deliveryText = po.deliveryStatus === "pending" ? "Chờ xử lý" : po.deliveryStatus === "delivering" ? "Đang giao" : "Đã giao";
      const paymentText = po.paymentStatus === "unpaid" ? "Chưa thu" : "Đã T.Toán";
      return [
        `"${(po.poCode || "").replace(/"/g, '""')}"`,
        `"${(po.prCode || "").replace(/"/g, '""')}"`,
        `"${(po.departmentName || "").replace(/"/g, '""')}"`,
        `"${(po.supplierName || "").replace(/"/g, '""')}"`,
        `"${(po.issuedDate || "").replace(/"/g, '""')}"`,
        po.totalAmount || 0,
        `"${deliveryText}"`,
        `"${paymentText}"`,
        `"${(po.notes || po.description || "").replace(/"/g, '""')}"`
      ];
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Bao_Cao_PO_Don_Hang.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Xuất báo cáo PO thành công!", "success");
  };

  const exportPaymentToCSV = () => {
    const headers = [
      "Số hồ sơ TT",
      "Mã đơn PO",
      "Đối tác nhận giải ngân",
      "Ngày hồ sơ",
      "Ghi chú chi tiết",
      "Số tiền thanh toán (VNĐ)",
      "Trạng thái thanh toán",
      "Phương thức"
    ];

    const rows = filteredPaymentsList.map((p) => {
      const statusText = p.status === "pending" ? "Chờ Kế Toán Chi" : "Đã chuyển khoản";
      const methodText = p.paymentMethod === "cash" ? "Tiền mặt" : p.paymentMethod === "transfer" ? "Chuyển khoản" : "Hoàn tạm ứng";
      return [
        `"${(p.payCode || "").replace(/"/g, '""')}"`,
        `"${(p.poCode || "").replace(/"/g, '""')}"`,
        `"${(p.supplierName || "").replace(/"/g, '""')}"`,
        `"${(p.date || "").replace(/"/g, '""')}"`,
        `"${(p.notes || "").replace(/"/g, '""')}"`,
        p.amount || 0,
        `"${statusText}"`,
        `"${methodText}"`
      ];
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Bao_Cao_De_Nghi_Thanh_Toan.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Xuất báo cáo đề nghị thanh toán thành công!", "success");
  };

  const handleResetContractData = async () => {
    askConfirm(
      "Khôi phục dữ liệu hợp đồng",
      "Bạn có chắc chắn muốn xóa toàn bộ và nạp lại 21 hợp đồng mẫu chuẩn theo 11 danh mục không?",
      async () => {
        try {
          const snapshot = await getDocs(collection(db, "purchasingContracts"));
          await Promise.all(snapshot.docs.map(docSnap => deleteDoc(doc(db, "purchasingContracts", docSnap.id))));
          
          for (const c of INITIAL_CONTRACTS) {
            await addDoc(collection(db, "purchasingContracts"), {
              ...c,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            });
          }
          showToast("Đã khôi phục dữ liệu hợp đồng chuẩn gốc thành công!", "success");
        } catch (err) {
          showToast("Có lỗi xảy ra khi khôi phục dữ liệu!", "error");
        }
      }
    );
  };

  const handleUpdateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupplier || !editingSupplier.name || !editingSupplier.taxCode) {
      showToast("Vui lòng nhập tên và Mã số thuế đối tác!", "error");
      return;
    }

    try {
      const { id, ...updateData } = editingSupplier;
      await updateDoc(doc(db, "purchasingSuppliers", id), updateData);
      showToast("Cập nhật thông tin đối tác cung ứng thành công!", "success");
      setIsEditSupplierModalOpen(false);
      setEditingSupplier(null);
    } catch (err) {
      showToast("Lỗi khi cập nhật đối tác!", "error");
    }
  };

  const handleUpdatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !editingPO ||
      !editingPO.poCode ||
      !editingPO.supplierName ||
      !editingPO.totalAmount
    ) {
      showToast("Yêu cầu điền đầy đủ thông tin PO!", "error");
      return;
    }

    try {
      const { id, ...updateData } = editingPO;
      await updateDoc(doc(db, "purchasingPOs", id), {
        ...updateData,
        totalAmount: Number(editingPO.totalAmount),
      });
      showToast(
        `Cập nhật thông tin đơn hàng ${editingPO.poCode} thành công!`,
        "success",
      );
      setIsEditPOModalOpen(false);
      setEditingPO(null);
    } catch (err) {
      showToast("Lỗi cập nhật PO!", "error");
    }
  };

  const handleUpdatePR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !editingPR ||
      !editingPR.title ||
      editingPR.estimatedCost === undefined ||
      editingPR.estimatedCost === null ||
      !editingPR.supplierName
    ) {
      showToast("Vui lòng điền đầy đủ thông tin yêu cầu PR!", "error");
      return;
    }

    if (!editingPR.items || editingPR.items.length === 0) {
      showToast("Danh sách mặt hàng đề xuất không được để trống!", "error");
      return;
    }

    // Tự động gán hình ảnh mặc định nếu chưa tải lên để không chặn nghiệp vụ
    editingPR.items.forEach((item) => {
      if (!item.imageUrl) {
        item.imageUrl = "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=150";
      }
    });

    try {
      const { id, ...updateData } = editingPR;
      await updateDoc(doc(db, "purchasingProposals", id), {
        ...updateData,
        estimatedCost: Number(editingPR.estimatedCost),
      });
      showToast(
        `Cập nhật phiếu đề xuất PR ${editingPR.code} thành công!`,
        "success",
      );
      setIsEditPRModalOpen(false);
      setEditingPR(null);
    } catch (err) {
      showToast("Lỗi cập nhật PR!", "error");
    }
  };

  // Dynamic filter lists
  const filteredProposals = useMemo(() => {
    return proposals.filter((p) => {
      const matchSearch =
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.supplierName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCat =
        categoryFilter === "all" || p.category === categoryFilter;
      const matchStatus = statusFilter === "all" || p.status === statusFilter;
      return matchSearch && matchCat && matchStatus;
    });
  }, [proposals, searchQuery, categoryFilter, statusFilter]);

  // 1. Calculate monthly spending from real proposals
  const monthlyActualSpend = useMemo(() => {
    const sums: Record<string, number> = {};
    proposals.forEach((p) => {
      // Parse pr date format 'dd/MM/yyyy'
      if (p.date) {
        const parts = p.date.split("/");
        if (parts.length === 3) {
          const monthIndex = parseInt(parts[1], 10); // e.g., 6 for June (Vietnamese T1-T12 are 1-based)
          if (monthIndex >= 1 && monthIndex <= 12) {
            const key = `T${monthIndex}`;
            sums[key] = (sums[key] || 0) + (p.estimatedCost || 0);
          }
        }
      }
    });
    return sums;
  }, [proposals]);

  // Recharts Line Chart Data for "Xu hướng chi tiêu vs Ngân sách"
  const lineChartData = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const key = `T${i + 1}`;
      return {
        name: key,
        "Thực tế": Number(
          ((monthlyActualSpend[key] || 0) / 1000000).toFixed(1),
        ), // convert to Millions with 1 decimal place
        "Ngân sách": budgets[key] || 0,
      };
    });
  }, [monthlyActualSpend, budgets]);

  // Pie Chart Data for "Cơ cấu chi tiêu theo nhóm"
  const pieChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    proposals.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + p.estimatedCost;
    });
    return Object.keys(counts)
      .map((key) => ({
        name: categories[key] || key,
        categoryKey: key,
        value: counts[key],
      }))
      .filter((item) => item.value > 0);
  }, [proposals, categories]);

  // Bar chart data for "Phân tích Chi phí sử dụng theo Khoa/Phòng"
  const barChartData = useMemo(() => {
    const listMap: Record<string, { name: string; spending: number }> = {};
    departments.forEach((d) => {
      listMap[d.id] = { name: d.name, spending: 0 };
    });

    proposals.forEach((p) => {
      if (listMap[p.departmentId]) {
        listMap[p.departmentId].spending += p.estimatedCost / 1000000; // in Million VNĐ
      }
    });

    return Object.values(listMap)
      .filter((item) => item.spending > 0)
      .sort((a, b) => b.spending - a.spending);
  }, [proposals, departments]);

  // Calculators for dynamic indicators
  const totalPRCount = proposals.length;

  const conversionRate = useMemo(() => {
    if (proposals.length === 0) return 0;
    const withPO = proposals.filter((p) => p.poCode && p.poCode !== "-").length;
    return Math.round((withPO / proposals.length) * 100);
  }, [proposals]);

  const uniqueSuppliersCount = suppliers.length;

  const totalSpendDisplay = useMemo(() => {
    if (totalSpend >= 1000000000) {
      return `${(totalSpend / 1000000000).toFixed(2)} Tỷ`;
    } else if (totalSpend >= 1000000) {
      return `${Math.round(totalSpend / 1000000)} Triệu`;
    }
    return formatVND(totalSpend);
  }, [totalSpend]);

  const poPendingCount = useMemo(() => {
    return pos.filter((po) => po.deliveryStatus === "pending").length;
  }, [pos]);

  const overduePaymentRequestsCount = useMemo(() => {
    return payments.filter((pay) => pay.status === "pending").length;
  }, [payments]);

  return (
    <div className="space-y-6">
      {/* Custom Navigation Tab bar from screenshot */}
      <div className="w-full bg-[#1E293B] text-slate-300 shrink-0 shadow-sm flex items-center justify-between overflow-x-auto hide-scrollbar rounded-none border-b border-slate-800">
        <div className="flex items-center overflow-x-auto hide-scrollbar w-full">
          {!isPrOnly && (
            <>
              <button
                id="tab-overview"
                onClick={() => setActiveSubTab("overview")}
                className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer ${activeSubTab === "overview" ? "border-tmmc-light/40 text-white bg-slate-800/50" : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"}`}
              >
                <Layers className="w-3.5 h-3.5" /> 1. Tổng quan
              </button>
              <button
                id="tab-suppliers"
                onClick={() => setActiveSubTab("suppliers")}
                className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer ${activeSubTab === "suppliers" ? "border-tmmc-light/40 text-white bg-slate-800/50" : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"}`}
              >
                <User className="w-3.5 h-3.5" /> 2. Nhà cung cấp
              </button>
            </>
          )}
          <button
            id="tab-pr"
            onClick={() => setActiveSubTab("pr")}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer ${activeSubTab === "pr" ? "border-tmmc-light/40 text-white bg-slate-800/50" : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"}`}
          >
            <FileText className="w-3.5 h-3.5" /> 3. Yêu cầu mua sắm (PR)
          </button>
          {!isPrOnly && (
            <>
              <button
                id="tab-po"
                onClick={() => setActiveSubTab("po")}
                className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer ${activeSubTab === "po" ? "border-tmmc-light/40 text-white bg-slate-800/50" : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"}`}
              >
                <Barcode className="w-3.5 h-3.5" /> 4. PO
              </button>
              <button
                id="tab-payments"
                onClick={() => setActiveSubTab("payments")}
                className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer ${activeSubTab === "payments" ? "border-tmmc-light/40 text-white bg-slate-800/50" : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"}`}
              >
                <Receipt className="w-3.5 h-3.5" /> 5. Thanh toán
              </button>
              <button
                id="tab-contracts"
                onClick={() => setActiveSubTab("contracts")}
                className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none cursor-pointer ${activeSubTab === "contracts" ? "border-tmmc-light/40 text-white bg-slate-800/50" : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"}`}
              >
                <FileCheck className="w-3.5 h-3.5" /> 6. Quản lý hợp đồng
              </button>
            </>
          )}
        </div>
      </div>

      {/* VIEW 1: OVERVIEW DASHBOARD */}
      {activeSubTab === "overview" && (
        <div className="space-y-6">
          {/* Section banner and title - Polished Mercurial theme header block */}
          <div className="bg-gradient-to-r from-zinc-900 via-zinc-800 to-indigo-950 p-6 rounded-none border border-zinc-200/10 shadow-lg text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.15),transparent_45%)]" />
            <div className="relative z-10">
              <h1 className="text-xl font-black tracking-tight flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                Tổng quan Hoạt động Mua hàng
              </h1>
              <p className="text-xs text-zinc-300 font-medium mt-1">
                Hệ thống phân tích hiệu suất và cơ sở dữ liệu chuỗi cung ứng
                toàn viện
              </p>
            </div>

            <div className="flex flex-wrap gap-2 relative z-10">
              <Button
                onClick={() => setIsAddCategoryModalOpen(true)}
                variant="default"
                className="bg-white/10 hover:bg-white/20 border border-white/20 text-white shadow-sm h-9 px-4 text-xs font-bold flex items-center gap-1.5 transition-all"
              >
                <Layers className="w-4 h-4 text-emerald-400" /> Tạo nhóm hoạt
                động
              </Button>
            </div>
          </div>

          {/* KPI Cards in Mercurial Premium design - sleek, flat, fine-bordered, rich values */}
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="bg-white border border-zinc-200/80 rounded-none p-4.5 shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-all duration-300 flex flex-col justify-between">
              <div className="flex justify-between items-start text-zinc-400">
                <span className="text-[10px] uppercase font-black tracking-wider block">
                  Tổng chi tiêu
                </span>
                <Wallet className="w-4 h-4 text-zinc-500" />
              </div>
              <p className="text-2xl font-black text-zinc-950 mt-3 tracking-tight">
                {totalSpendDisplay}
              </p>
              <div className="text-[10px] text-emerald-600 font-black flex items-center gap-1 mt-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Dữ liệu thời gian thực
              </div>
            </div>

            <div className="bg-white border border-zinc-200/80 rounded-none p-4.5 shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-all duration-300 flex flex-col justify-between">
              <div className="flex justify-between items-start text-zinc-400">
                <span className="text-[10px] uppercase font-black tracking-wider block">
                  PR đã nhận
                </span>
                <FileText className="w-4 h-4 text-zinc-500" />
              </div>
              <p className="text-2xl font-black text-zinc-950 mt-3 tracking-tight">
                {totalPRCount}
              </p>
              <div className="text-[10px] text-zinc-500 font-bold flex items-center gap-1 mt-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-tmmc-dark" />
                Phiếu đề xuất PR
              </div>
            </div>

            <div className="bg-white border border-zinc-200/80 rounded-none p-4.5 shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-all duration-300 flex flex-col justify-between">
              <div className="flex justify-between items-start text-zinc-400">
                <span className="text-[10px] uppercase font-black tracking-wider block">
                  Tỷ lệ lên đơn
                </span>
                <ShoppingCart className="w-4 h-4 text-zinc-500" />
              </div>
              <p className="text-2xl font-black text-zinc-950 mt-3 tracking-tight">
                {conversionRate}%
              </p>
              <div className="text-[10px] text-emerald-600 font-bold flex items-center gap-1 mt-2.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />{" "}
                Chuyển đổi PR-&gt;PO
              </div>
            </div>

            <div className="bg-white border border-zinc-200/80 rounded-none p-4.5 shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-all duration-300 flex flex-col justify-between">
              <div className="flex justify-between items-start text-zinc-400">
                <span className="text-[10px] uppercase font-black tracking-wider block">
                  NCC giao dịch
                </span>
                <User className="w-4 h-4 text-zinc-500" />
              </div>
              <p className="text-2xl font-black text-zinc-950 mt-3 tracking-tight">
                {uniqueSuppliersCount}
              </p>
              <div className="text-[10px] text-zinc-500 font-bold flex items-center gap-1 mt-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" /> Đối
                tác liên kết
              </div>
            </div>

            {/* Sắp hết hạn Card (Yellow/Amber container matching the picture) */}
            <div className="bg-amber-50/35 border border-amber-200 rounded-none p-4.5 shadow-[0_2px_8px_rgba(245,158,11,0.03)] hover:shadow-[0_4px_16px_rgba(245,158,11,0.06)] transition-all duration-300 flex flex-col justify-between">
              <div className="flex justify-between items-start text-amber-600">
                <span className="text-[10px] uppercase font-black tracking-wider block">
                  PO Chờ Nhận
                </span>
                <Clock className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black text-amber-950 mt-3 tracking-tight">
                {poPendingCount}
              </p>
              <div className="text-[10px] text-amber-600 font-extrabold flex items-center gap-1 mt-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />{" "}
                Đơn hàng chờ giao
              </div>
            </div>

            {/* Quá hạn Card (Red Container matching the picture) */}
            <div className="bg-rose-50/35 border border-rose-200 rounded-none p-4.5 shadow-[0_2px_8px_rgba(244,63,94,0.03)] hover:shadow-[0_4px_16px_rgba(244,63,94,0.06)] transition-all duration-300 flex flex-col justify-between">
              <div className="flex justify-between items-start text-rose-600">
                <span className="text-[10px] uppercase font-black tracking-wider block">
                  HS Chờ Chi
                </span>
                <AlertTriangle className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black text-rose-950 mt-3 tracking-tight">
                {overduePaymentRequestsCount}
              </p>
              <div className="text-[10px] text-rose-600 font-extrabold flex items-center gap-1 mt-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />{" "}
                Hồ sơ chờ tất toán
              </div>
            </div>
          </div>

          {/* WIP Progress cards row - Mercurial premium step indicator block */}
          <div className="bg-white border border-zinc-200/80 rounded-none p-6 shadow-[0_2px_8px_rgba(0,0,0,0.02)] space-y-4">
            <h3 className="text-[11px] font-black text-zinc-400 uppercase tracking-widest block">
              Tiến độ quy trình (Work in Progress)
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="bg-zinc-50 border border-zinc-200/50 p-4 rounded-none text-center space-y-2.5 transition-all hover:bg-zinc-100 hover:shadow-sm">
                <div className="w-9 h-9 rounded-full bg-tmmc-light/10 border border-tmmc-light/20 text-tmmc-light flex items-center justify-center mx-auto shadow-sm">
                  <FileText className="w-4 h-4" />
                </div>
                <p className="text-2xl font-black text-zinc-950">
                  {progressCounts.pending}
                </p>
                <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest leading-none">
                  1. PR (Chờ duyệt)
                </p>
              </div>

              <div className="bg-zinc-50 border border-zinc-200/50 p-4 rounded-none text-center space-y-2.5 transition-all hover:bg-zinc-100 hover:shadow-sm">
                <div className="w-9 h-9 rounded-full bg-tmmc-light/10 border border-tmmc-light/20 text-tmmc-light flex items-center justify-center mx-auto shadow-sm">
                  <ShoppingCart className="w-4 h-4" />
                </div>
                <p className="text-2xl font-black text-zinc-950">
                  {progressCounts.po}
                </p>
                <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest leading-none">
                  2. PO (Phát hành)
                </p>
              </div>

              <div className="bg-zinc-50 border border-zinc-200/50 p-4 rounded-none text-center space-y-2.5 transition-all hover:bg-zinc-100 hover:shadow-sm">
                <div className="w-9 h-9 rounded-full bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center mx-auto shadow-sm">
                  <Truck className="w-4 h-4" />
                </div>
                <p className="text-2xl font-black text-zinc-950">
                  {progressCounts.delivering}
                </p>
                <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest leading-none">
                  3. Giao hàng
                </p>
              </div>

              <div className="bg-zinc-50 border border-zinc-200/50 p-4 rounded-none text-center space-y-2.5 transition-all hover:bg-zinc-100 hover:shadow-sm">
                <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-sm">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <p className="text-2xl font-black text-zinc-950">
                  {progressCounts.payment}
                </p>
                <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest leading-none">
                  4. Chờ duyệt chi
                </p>
              </div>

              <div className="bg-zinc-50 border border-zinc-200/50 p-4 rounded-none text-center space-y-2.5 transition-all hover:bg-zinc-100 hover:shadow-sm">
                <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle className="w-4 h-4" />
                </div>
                <p className="text-2xl font-black text-zinc-950">
                  {progressCounts.completed}
                </p>
                <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest leading-none">
                  5. Đã tất toán
                </p>
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Xu hướng chi tiêu Line Chart (Takes 3 cols) */}
            <div className="lg:col-span-3 bg-white border border-zinc-200/80 rounded-none p-5 shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-4 border-b border-zinc-100 mb-2">
                <div>
                  <h3 className="text-sm font-black text-zinc-900 font-sans uppercase tracking-wider">
                    Xu hướng chi tiêu vs Ngân sách
                  </h3>
                  <p className="text-[10px] text-zinc-400 font-bold">
                    So sánh định mức chi theo từng tháng
                  </p>
                </div>
                <div className="flex gap-2 items-center">
                  <Button
                    onClick={() => {
                      setTempBudgets({ ...budgets });
                      setIsBudgetModalOpen(true);
                    }}
                    variant="default"
                    className="h-7 text-[10px] font-black border border-zinc-200 text-zinc-800 bg-zinc-50 hover:bg-zinc-100 flex items-center gap-1.5 px-3 py-1 rounded-none transition-all"
                  >
                    <Settings2 className="w-3.5 h-3.5 text-zinc-600" /> Nhập
                    Ngân sách
                  </Button>
                  <span className="text-[10px] bg-tmmc-light/10 border border-tmmc-light/20 text-tmmc-dark px-2 py-0.5 rounded-none font-black uppercase tracking-wider">
                    Năm nay
                  </span>
                </div>
              </div>
              <div className="h-64 text-xs font-bold text-zinc-500 mt-2">
                <ResponsiveContainer width="100%" height={240} minWidth={1} minHeight={1}>
                  <LineChart data={lineChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F4F4F5" />
                    <XAxis dataKey="name" stroke="#A1A1AA" />
                    <YAxis stroke="#A1A1AA" />
                    <Tooltip formatter={(v) => [`${v} Triệu VNĐ`, "Giá trị"]} />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="Thực tế"
                      stroke="#2563EB"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Ngân sách"
                      stroke="#EF4444"
                      strokeWidth={1.5}
                      strokeDasharray="5 5"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Donut Chart: Cơ cấu chi tiêu theo nhóm */}
            <Card
              className="lg:col-span-2 border-zinc-200"
              title="Cơ cấu chi tiêu theo Nhóm"
            >
              <div className="pb-4 border-b border-zinc-100 mb-2">
                <h3 className="text-sm font-black text-zinc-900 font-sans uppercase tracking-wider">
                  Cơ cấu chi tiêu theo Nhóm
                </h3>
                <p className="text-[10px] text-zinc-400 font-bold">
                  Phân bổ chi phí theo ngành hàng
                </p>
              </div>
              <div className="h-64 flex flex-col justify-between">
                <div className="flex-1 text-xs font-bold mt-2 flex items-center justify-center">
                  {pieChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={200} minWidth={1} minHeight={1}>
                      <PieChart>
                        <Pie
                          data={pieChartData}
                          innerRadius={55}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieChartData.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={
                                categoryColors[entry.categoryKey] ||
                                Object.values(CATEGORY_COLORS)[
                                  index % Object.values(CATEGORY_COLORS).length
                                ]
                              }
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => formatVND(Number(value))}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="text-center py-10 text-zinc-400 font-semibold italic text-[11px] leading-relaxed">
                      Chưa ghi nhận đề xuất mua sắm nào <br />
                      để phân tích cơ cấu chi tiêu.
                    </div>
                  )}
                </div>
                {/* Custom legend dynamically mapped */}
                {pieChartData.length > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center text-[10px] text-zinc-500 font-extrabold pb-2 max-h-12 overflow-y-auto">
                    {pieChartData.map((entry, index) => (
                      <div key={entry.name} className="flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{
                            backgroundColor:
                              categoryColors[entry.categoryKey] ||
                              Object.values(CATEGORY_COLORS)[
                                index % Object.values(CATEGORY_COLORS).length
                              ],
                          }}
                        />
                        {entry.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            {/* Bar Chart: Phân tích chi phí sử dụng theo Khoa/Phòng */}
            <Card
              className="lg:col-span-5 border-tmmc-light/20 shadow-md border-t-4"
              title="Phân tích Chi phí sử dụng theo Khoa/Phòng"
              actions={
                <span className="text-[10px] font-black text-tmmc-light bg-tmmc-light/10 px-2 py-1 rounded-none">
                  Dữ liệu phân bổ dựa trên PR
                </span>
              }
            >
              <div className="h-72 text-xs font-bold text-zinc-500">
                {barChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={260} minWidth={1} minHeight={1}>
                    <BarChart
                      data={barChartData}
                      margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#F1F5F9"
                      />
                      <XAxis
                        dataKey="name"
                        stroke="#64748B"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 9, fontWeight: "bold" }}
                      />
                      <YAxis
                        stroke="#64748B"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 9 }}
                      />
                      <Tooltip
                        formatter={(value) => [
                          `${value} Triệu VNĐ`,
                          "Giá trị phân bổ",
                        ]}
                      />
                      <Bar
                        dataKey="spending"
                        fill="#6366F1"
                        radius={[8, 8, 0, 0]}
                        barSize={45}
                      >
                        {barChartData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={index === 0 ? "#4F46E5" : "#6366F1"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-center py-24 text-zinc-400 font-semibold italic text-[11px] leading-relaxed">
                    Chưa có đề cử thanh khoản hay mua sắm từ khoa/phòng nào.{" "}
                    <br />
                    Vui lòng bấm{" "}
                    <span className="text-tmmc-light font-bold font-mono">
                      "Lập đề xuất PR"
                    </span>{" "}
                    để gán khoa phòng thụ hưởng thực tế.
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Đơn hàng cần chú ý (Recent & Pending) */}
          <div className="bg-white border border-zinc-200/80 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/30">
              <div>
                <h3 className="text-sm font-black text-zinc-900 uppercase tracking-wider">
                  Đơn hàng cần chú ý (Recent & Pending)
                </h3>
                <p className="text-[10px] text-zinc-400 font-medium">Báo cáo cập nhật tình trạng giao dịch đề xuất</p>
              </div>
              <button
                className="text-tmmc-light text-[11px] font-black hover:underline px-3 py-1 bg-tmmc-light/10 border border-tmmc-light/10 rounded-none"
                onClick={() => setActiveSubTab("overview")}
              >
                Xem tất cả
              </button>
            </div>
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead className="bg-zinc-50/70 border-b border-zinc-150 text-[9px] font-black text-zinc-400 uppercase tracking-widest">
                  <tr>
                    <th className="p-4">Số PR / PO</th>
                    <th className="p-4">Ngày ĐX</th>
                    <th className="p-4">Khoa / Nhóm</th>
                    <th className="p-4">Nhà cung cấp</th>
                    <th className="p-4 text-right">Giá trị (VNĐ)</th>
                    <th className="p-4 text-center">Chứng từ</th>
                    <th className="p-4 text-center">Trạng thái (Cập nhật)</th>
                    <th className="p-4 text-center">Tác vụ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredProposals.map((item) => {
                    const deptObj = departments.find(
                      (d) =>
                        d.id === item.proposingDepartmentId ||
                        d.id === item.departmentId,
                    );
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-zinc-50 transition-colors"
                      >
                        <td className="p-3 font-mono font-black text-zinc-900">
                          <div className="flex items-center gap-2">
                            {item.items?.[0]?.imageUrl && (
                              <div
                                className="w-8 h-8 rounded bg-zinc-150 border border-zinc-200 overflow-hidden shrink-0 cursor-zoom-in"
                                onClick={() => setPreviewImageUrl(item.items[0].imageUrl || null)}
                                title="Xem hình ảnh thực tế"
                              >
                                <img
                                  src={item.items[0].imageUrl}
                                  alt="PR Thumb"
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            )}
                            <div>
                              <div>{item.code}</div>
                              {item.poCode && item.poCode !== "-" && (
                                <div className="text-[10px] text-zinc-400">
                                  {item.poCode}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-zinc-500 font-bold">
                          {item.date}
                        </td>
                        <td className="p-3 font-bold">
                          <div>{deptObj?.name || "Tất cả khoa phòng"}</div>
                          <div className="text-[10px] text-zinc-400 font-medium">
                            {categories[item.category] || item.category}
                          </div>
                        </td>
                        <td className="p-3 text-zinc-700 font-extrabold">
                          {item.supplierName}
                        </td>
                        <td className="p-3 text-right font-black text-zinc-950">
                          {formatVND(item.estimatedCost)}
                        </td>
                        <td className="p-3 text-center">
                          {item.attachment ? (
                            <a
                              href={item.attachmentUrl || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-100 text-emerald-700 hover:bg-emerald-100 transition-colors font-sans text-[10px] select-none"
                              title={item.attachment}
                            >
                              <Paperclip className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[65px] font-bold">
                                {item.attachment}
                              </span>
                            </a>
                          ) : (
                            <span className="text-zinc-300 italic font-normal text-[10px]">
                              Trống
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          <select
                            className={`text-[10px] font-black uppercase rounded-none border border-zinc-200 p-1 px-2 bg-white focus:outline-none focus:ring-1 focus:ring-tmmc-light`}
                            value={item.status}
                            onChange={async (e) => {
                              try {
                                await updateDoc(
                                  doc(db, "purchasingProposals", item.id),
                                  { status: e.target.value },
                                );
                                showToast(
                                  `Đã chuyển trạng thái ${item.code} thành công!`,
                                  "success",
                                );
                              } catch {
                                showToast("Lỗi cập nhật trạng thái", "error");
                              }
                            }}
                          >
                            <option value="pending">Chờ duyệt</option>
                            <option value="approved">Đã duyệt</option>
                            <option value="delivering">Giao hàng</option>
                            <option value="completed">Đã T.Toán</option>
                          </select>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => {
                              askConfirm(
                                "Xóa phiếu đề xuất",
                                `Bạn có chắc chắn muốn xóa phiếu đề xuất ${item.code}?`,
                                async () => {
                                  try {
                                    await deleteDoc(
                                      doc(db, "purchasingProposals", item.id),
                                    );
                                    showToast(
                                      `Đã xóa thành công ${item.code}`,
                                      "success",
                                    );
                                  } catch {
                                    showToast("Lỗi khi xóa", "error");
                                  }
                                }
                              );
                            }}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-none transition-all"
                            title="Xóa đề xuất"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: QUẢN LÝ ĐỀ XUẤT MUA HÀNG (PR) */}
      {activeSubTab === "pr" && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-lg font-black text-zinc-950">
                Quản lý Phiếu Đề Xuất Mua Hàng (PR - Purchase Requests)
              </h2>
              <p className="text-xs text-zinc-500 font-bold">
                Hành chính số: Khởi tạo, đối soát, phê duyệt và lập phiếu yêu
                cầu dịch vụ toàn viện
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                onClick={exportPRToCSV}
                className="bg-emerald-600 hover:bg-emerald-700 text-white transition-all font-bold rounded-none h-9 px-3 text-xs flex items-center gap-1.5 shadow-sm"
                title="Xuất danh sách đề xuất PR hiện tại ra Excel/CSV"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Excel
              </button>
              <Button
                onClick={() => setIsPRModalOpen(true)}
                className="bg-zinc-950 text-white hover:bg-zinc-800 transition-all font-bold rounded-none h-9 text-xs flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Lập phiếu đề xuất PR
              </Button>
            </div>
          </div>

          {/* Search + filter bar */}
          <div className="bg-white border border-zinc-200/80 p-4 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã PR, tên đề xuất, nhà cung cấp..."
                className="pl-10 h-11"
              />
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <select
                className="border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs font-bold"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">Tất cả danh mục</option>
                {Object.keys(categories).map((k) => (
                  <option key={k} value={k}>
                    {categories[k] || k}
                  </option>
                ))}
              </select>

              <select
                className="border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs font-bold"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="pending">Chờ duyệt</option>
                <option value="approved">Đã duyệt</option>
                <option value="delivering">Giao nhận</option>
                <option value="completed">Đã T.Toán</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-zinc-200/80 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left font-bold text-zinc-700">
                <thead className="bg-zinc-50/70 border-b border-zinc-150 text-[9px] font-black text-zinc-400 uppercase tracking-widest">
                  <tr>
                    <th className="p-4">Mã số PR / PO</th>
                    <th className="p-4">Tên yêu cầu & Lý do</th>
                    <th className="p-4">Bộ phận sử dụng</th>
                    <th className="p-4">Nhà cung cấp đề xuất</th>
                    <th className="p-4 text-right">Giá trị ước tính</th>
                    <th className="p-4 text-center">Chứng từ</th>
                    <th className="p-4 text-center">Trạng thái duyệt</th>
                    <th className="p-4 text-center">Tác vụ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredProposals.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="p-8 text-center text-zinc-400 font-extrabold"
                      >
                        Không tìm thấy phiếu đề xuất PR nào phù hợp!
                      </td>
                    </tr>
                  ) : (
                    filteredProposals.map((item) => {
                      const deptObj = departments.find(
                        (d) =>
                          d.id === item.proposingDepartmentId ||
                          d.id === item.departmentId,
                      );
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-zinc-50 transition-colors"
                        >
                          <td className="p-4 font-mono font-black text-zinc-900">
                            <div className="flex items-center gap-2">
                              {item.items?.[0]?.imageUrl && (
                                <div
                                  className="w-10 h-10 rounded bg-zinc-150 border border-zinc-200 overflow-hidden shrink-0 cursor-zoom-in"
                                  onClick={() => setPreviewImageUrl(item.items[0].imageUrl || null)}
                                  title="Xem hình ảnh thực tế"
                                >
                                  <img
                                    src={item.items[0].imageUrl}
                                    alt="PR Thumb"
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                </div>
                              )}
                              <div>
                                <div>{item.code}</div>
                                {item.poCode && item.poCode !== "-" && (
                                  <div className="text-[10px] text-tmmc-light font-semibold">
                                    {item.poCode}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-4 max-w-xs">
                            <div className="text-zinc-950 font-extrabold text-sm">
                              {item.title}
                            </div>
                            <div className="text-zinc-400 text-[10px] font-normal italic mt-1">
                              Cấp bởi: {item.proposerName || "Hành chính"} |
                              Ngày đề xuất: {item.date}
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="text-zinc-800 font-bold">
                              {deptObj?.name || "Tất cả khoa phòng"}
                            </div>
                            <div className="text-[10px] text-zinc-400 font-medium">
                              {categories[item.category] || item.category}
                            </div>
                          </td>
                          <td className="p-4 text-zinc-700 font-extrabold">
                            {item.supplierName}
                          </td>
                          <td className="p-4 text-right font-black text-zinc-950">
                            {formatVND(item.estimatedCost)}
                          </td>
                          <td className="p-4 text-center">
                            {item.attachment ? (
                              <a
                                href={item.attachmentUrl || "#"}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-50 border border-emerald-100 text-emerald-700 hover:bg-emerald-100 transition-colors font-sans text-[10px]"
                                title={item.attachment}
                              >
                                <Paperclip className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[80px] font-extrabold">
                                  {item.attachment}
                                </span>
                              </a>
                            ) : (
                              <span className="text-zinc-300 italic font-normal text-[10px]">
                                Trống
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-center">
                            <select
                              className="text-[10px] font-black uppercase rounded-none border border-zinc-200 p-1 px-2 bg-white focus:outline-none focus:ring-1 focus:ring-tmmc-light disabled:opacity-60 disabled:cursor-not-allowed"
                              value={item.status}
                              disabled={!hasPermission('purchasing_pr_edit')}
                              onChange={async (e) => {
                                try {
                                  await updateDoc(
                                    doc(db, "purchasingProposals", item.id),
                                    { status: e.target.value },
                                  );
                                  showToast(
                                    `Đã chuyển trạng thái ${item.code} thành công!`,
                                    "success",
                                  );
                                } catch {
                                  showToast("Lỗi cập nhật trạng thái", "error");
                                }
                              }}
                            >
                              <option value="pending">Chờ duyệt</option>
                              <option value="approved">Đã duyệt</option>
                              <option value="delivering">Giao nhận</option>
                              <option value="completed">Đã T.Toán</option>
                            </select>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => {
                                  setEditingPR(item);
                                  setIsEditPRModalOpen(true);
                                }}
                                className="p-1.5 text-zinc-400 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded-none transition-all"
                                title="Chỉnh sửa PR"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() =>
                                  setPrintItem({ type: "PR", data: item })
                                }
                                className="p-1.5 text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-none transition-all"
                                title="In đề xuất PR"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              {(item.status === "pending" || currentUser?.role === "owner" || currentUser?.role === "it_staff") && (
                                <button
                                  onClick={() => {
                                    askConfirm(
                                      "Xóa phiếu đề xuất",
                                      `Bạn có chắc chắn muốn xóa phiếu đề xuất ${item.code}?`,
                                      async () => {
                                        try {
                                          await deleteDoc(
                                            doc(db, "purchasingProposals", item.id),
                                          );
                                          showToast(
                                            `Đã xóa thành công ${item.code}`,
                                            "success",
                                          );
                                        } catch {
                                          showToast("Lỗi khi xóa", "error");
                                        }
                                      }
                                    );
                                  }}
                                  className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-none transition-all"
                                  title="Xóa đề xuất"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: SUPPLIERS DATABASE */}
      {activeSubTab === "suppliers" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-lg font-black text-zinc-950">
                Danh sách Nhà Cung Cấp Đối Tác
              </h2>
              <p className="text-xs text-zinc-500 font-bold">
                Hệ thống cơ sở dữ liệu đối tác liên kết của Bệnh Viện Tâm Trí Sài Gòn
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 self-stretch sm:self-auto">
              <div className="bg-zinc-100 p-0.5 rounded-none border border-zinc-200 flex items-center">
                <button
                  onClick={() => setSupplierViewMode("grid")}
                  className={`p-1.5 rounded-none transition-all ${
                    supplierViewMode === "grid"
                      ? "bg-white text-tmmc-light shadow-sm"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                  title="Hiển thị dạng lưới (Grid)"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSupplierViewMode("list")}
                  className={`p-1.5 rounded-none transition-all ${
                    supplierViewMode === "list"
                      ? "bg-white text-tmmc-light shadow-sm"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                  title="Hiển thị dạng danh sách (List)"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

              <Button
                onClick={() => setIsSupplierModalOpen(true)}
                className="bg-zinc-950 text-white hover:bg-zinc-800 transition-all font-bold rounded-none h-9 text-xs flex-1 sm:flex-none shadow-sm"
              >
                <Plus className="w-4 h-4 mr-1" /> Thêm Nhà Cung Cấp
              </Button>
            </div>
          </div>

          {/* Quick Search, Filter & Export Control Bar */}
          <div className="bg-white border border-zinc-200/80 rounded-none p-4 shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex flex-col lg:flex-row items-center gap-3">
            {/* Quick Search */}
            <div className="relative w-full lg:flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={supplierSearch}
                onChange={(e) => setSupplierSearch(e.target.value)}
                placeholder="Tìm kiếm nhanh tên, viết tắt, mã số thuế, liên hệ, SĐT, email, địa chỉ..."
                className="w-full pl-9 pr-4 py-2 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold text-zinc-800 placeholder-zinc-400 outline-none focus:ring-1 focus:ring-tmmc-light focus:bg-white transition-all"
              />
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full lg:w-auto shrink-0">
              {/* Lĩnh vực chủ đạo */}
              <select
                value={supplierGroupFilter}
                onChange={(e) => setSupplierGroupFilter(e.target.value)}
                className="h-9 px-3 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-black text-zinc-700 outline-none focus:ring-1 focus:ring-tmmc-light"
              >
                <option value="all">Tất cả Lĩnh Vực</option>
                {dynamicCategories.map((label) => (
                  <option key={label} value={label}>{label}</option>
                ))}
              </select>

              {/* Đánh giá */}
              <select
                value={supplierRatingFilter}
                onChange={(e) => setSupplierRatingFilter(e.target.value)}
                className="h-9 px-3 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-black text-zinc-700 outline-none focus:ring-1 focus:ring-tmmc-light"
              >
                <option value="all">Tất cả Đánh giá</option>
                <option value="5">⭐⭐⭐⭐⭐ (5 sao)</option>
                <option value="4">⭐⭐⭐⭐ (4 sao)</option>
                <option value="3">⭐⭐⭐ (3 sao)</option>
                <option value="2">⭐⭐ (2 sao)</option>
                <option value="1">⭐ (1 sao)</option>
              </select>

              {/* Trạng thái */}
              <select
                value={supplierStatusFilter}
                onChange={(e) => setSupplierStatusFilter(e.target.value)}
                className="h-9 px-3 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-black text-zinc-700 outline-none focus:ring-1 focus:ring-tmmc-light"
              >
                <option value="all">Tất cả Trạng thái</option>
                <option value="active">Đang hoạt động</option>
                <option value="inactive">Tạm ngưng</option>
              </select>
            </div>

            {/* Export */}
            <div className="flex gap-2 w-full lg:w-auto shrink-0">
              <Button
                onClick={exportSuppliersToCSV}
                className="h-9 px-4 bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition-all font-bold rounded-none text-xs flex items-center justify-center gap-1.5 shadow-sm w-full lg:w-auto"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Excel
              </Button>
            </div>
          </div>

          {/* Results Summary & Clear Filters */}
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-bold text-zinc-500 px-1">
            <p>
              Hiển thị <span className="text-zinc-800 font-extrabold">{filteredSuppliers.length}</span> / <span className="text-zinc-800 font-extrabold">{suppliers.length}</span> đối tác
            </p>
            {(supplierSearch || supplierGroupFilter !== "all" || supplierRatingFilter !== "all" || supplierStatusFilter !== "all") && (
              <button
                onClick={() => {
                  setSupplierSearch("");
                  setSupplierGroupFilter("all");
                  setSupplierRatingFilter("all");
                  setSupplierStatusFilter("all");
                }}
                className="text-tmmc-light hover:text-tmmc-dark underline hover:no-underline"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>

          {supplierViewMode === "grid" ? (
            filteredSuppliers.length === 0 ? (
              <div className="bg-white border border-zinc-200/80 rounded-none p-12 text-center text-zinc-400 font-normal shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
                Không tìm thấy nhà cung cấp nào phù hợp với bộ lọc hoặc tìm kiếm.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredSuppliers.map((sup) => (
                  <div
                    key={sup.id}
                    className="bg-white border border-zinc-200/80 rounded-none p-4 shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:ring-1 hover:ring-zinc-400 transition-all space-y-3"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="space-y-1 flex-1 min-w-0">
                        <h3
                          onClick={() => setSelectedDetailSupplier(sup)}
                          className="font-extrabold text-sm text-zinc-900 break-words hover:text-tmmc-light cursor-pointer hover:underline"
                        >
                          {sup.name}
                        </h3>
                        <Badge
                          variant={
                            sup.status === "active" ? "success" : "default"
                          }
                        >
                          {sup.status === "active"
                            ? "Đang hoạt động"
                            : "Tạm ngưng"}
                        </Badge>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button
                          onClick={() => setSelectedDetailSupplier(sup)}
                          className="p-1 text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-none transition-colors"
                          title="Xem chi tiết nhà cung cấp"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingSupplier(sup);
                            setIsEditSupplierModalOpen(true);
                          }}
                          className="p-1 text-zinc-400 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded-none transition-colors"
                          title="Chỉnh sửa nhà cung cấp"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            askConfirm(
                              "Xóa nhà cung cấp",
                              `Bạn có chắc muốn xóa nhà cung cấp "${sup.name}"?`,
                              async () => {
                                try {
                                  await deleteDoc(
                                    doc(db, "purchasingSuppliers", sup.id),
                                  );
                                  showToast(
                                    `Đã xóa nhà cung cấp ${sup.name}`,
                                    "success",
                                  );
                                } catch {
                                  showToast("Lỗi khi xóa nhà cung cấp", "error");
                                }
                              }
                            );
                          }}
                          className="p-1 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-none transition-colors"
                          title="Xóa nhà cung cấp"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs font-bold text-zinc-600">
                      <p>
                        MST:{" "}
                        <span className="font-mono font-black text-zinc-800">
                          {sup.taxCode}
                        </span>
                      </p>
                      <p>
                        Người đại diện:{" "}
                        <span className="text-zinc-800">{sup.contactName}</span>
                      </p>
                      <p>
                        SĐT: <span className="text-zinc-800">{sup.phone}</span>
                      </p>
                      <p>
                        Email:{" "}
                        <span className="text-tmmc-light underline">
                          {sup.email}
                        </span>
                      </p>
                      <p className="text-[11px] truncate">
                        Địa chỉ: {sup.address}
                      </p>
                    </div>

                    <div className="border-t border-zinc-100 pt-3 flex justify-between items-center">
                      <span className={`text-[10px] border px-2 py-0.5 rounded-none font-black uppercase ${getCategoryBadgeStyle(sup.group)}`}>
                        {getCategoryLabel(sup.group)}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${i < sup.rating ? "fill-amber-400 text-amber-400" : "text-zinc-200"}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="bg-white border border-zinc-200/80 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden">
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left font-bold text-zinc-700">
                  <thead className="bg-zinc-50/70 border-b border-zinc-150 text-[9px] font-black text-zinc-400 uppercase tracking-widest">
                    <tr>
                      <th className="p-4">Tên Nhà Cung Cấp</th>
                      <th className="p-4">Mã Số Thuế</th>
                      <th className="p-4">Lĩnh Vực Chủ Đạo</th>
                      <th className="p-4">Liên Hệ Đại Diện</th>
                      <th className="p-4">Địa Chỉ Trụ Sở</th>
                      <th className="p-4 text-center">Đánh Giá</th>
                      <th className="p-4 text-center">Trạng Thái</th>
                      <th className="p-4 text-center">Hành Động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 bg-white">
                    {filteredSuppliers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="p-8 text-center text-zinc-400 font-normal"
                        >
                          Không tìm thấy nhà cung cấp nào phù hợp với bộ lọc hoặc tìm kiếm.
                        </td>
                      </tr>
                    ) : (
                      filteredSuppliers.map((sup) => (
                        <tr
                          key={sup.id}
                          className="hover:bg-zinc-50 transition-all font-bold text-zinc-700 text-xs"
                        >
                          <td className="p-4">
                            <div className="space-y-0.5">
                              <p
                                onClick={() => setSelectedDetailSupplier(sup)}
                                className="text-zinc-950 font-extrabold hover:text-tmmc-light cursor-pointer hover:underline"
                              >
                                {sup.name}
                              </p>
                              {sup.shortName && (
                                <p className="text-[10px] text-zinc-400 font-bold">
                                  Shortname: {sup.shortName}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="p-4 font-mono text-zinc-800">
                            {sup.taxCode}
                          </td>
                          <td className="p-4">
                            <span className={`text-[10px] border px-2 py-0.5 rounded-none font-black uppercase ${getCategoryBadgeStyle(sup.group)}`}>
                              {getCategoryLabel(sup.group)}
                            </span>
                          </td>
                          <td className="p-4">
                            <div className="space-y-0.5 text-[11px]">
                              <p className="text-zinc-900 font-extrabold">
                                {sup.contactName || "—"}
                              </p>
                              {sup.phone && (
                                <p className="text-zinc-500 font-normal font-mono">
                                  {sup.phone}
                                </p>
                              )}
                              {sup.email && (
                                <p className="text-tmmc-light underline font-normal font-mono text-[10.5px]">
                                  {sup.email}
                                </p>
                              )}
                            </div>
                          </td>
                          <td
                            className="p-4 text-zinc-500 max-w-xs truncate font-normal"
                            title={sup.address}
                          >
                            {sup.address}
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-0.5">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3 h-3 ${i < sup.rating ? "fill-amber-400 text-amber-400" : "text-zinc-200"}`}
                                />
                              ))}
                            </div>
                          </td>
                          <td className="p-4 text-center">
                            <Badge
                              variant={
                                sup.status === "active" ? "success" : "default"
                              }
                            >
                              {sup.status === "active"
                                ? "Đang hoạt động"
                                : "Tạm ngưng"}
                            </Badge>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => setSelectedDetailSupplier(sup)}
                                className="p-1 px-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-none transition-colors"
                                title="Xem chi tiết"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setEditingSupplier(sup);
                                  setIsEditSupplierModalOpen(true);
                                }}
                                className="p-1 px-1.5 bg-tmmc-light/10 text-tmmc-light hover:bg-tmmc-light/15 rounded-none transition-colors"
                                title="Chỉnh sửa"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  askConfirm(
                                    "Xóa nhà cung cấp",
                                    `Bạn có chắc muốn xóa nhà cung cấp "${sup.name}"?`,
                                    async () => {
                                      try {
                                        await deleteDoc(
                                          doc(db, "purchasingSuppliers", sup.id),
                                        );
                                        showToast(
                                          `Đã xóa nhà cung cấp ${sup.name}`,
                                          "success",
                                        );
                                      } catch {
                                        showToast("Lỗi khi xóa nhà cung cấp", "error");
                                      }
                                    }
                                  );
                                }}
                                className="p-1 px-1.5 bg-rose-50 text-rose-600 hover:bg-rose-150 rounded-none transition-colors"
                                title="Xóa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: PO ISSUANCE */}
      {activeSubTab === "po" && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-lg font-black text-zinc-950">
                Phát hành và Giám sát Đơn đặt hàng (Purchase Orders)
              </h2>
              <p className="text-xs text-zinc-500 font-bold">
                Quản lý lệnh phân hành, ký PO đối tác và tiến độ giao hàng toàn viện
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                onClick={exportPOToCSV}
                className="bg-emerald-600 hover:bg-emerald-700 text-white transition-all font-bold rounded-none h-9 px-3 text-xs flex items-center gap-1.5 shadow-sm"
                title="Xuất danh sách PO hiện tại ra Excel/CSV"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Excel
              </button>
              <Button
                onClick={() => setIsPOModalOpen(true)}
                className="bg-zinc-950 text-white hover:bg-zinc-800 transition-all font-bold rounded-none h-9 text-xs flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Phát hành PO Mới
              </Button>
            </div>
          </div>

          {/* Search + filter bar */}
          <div className="bg-white border border-zinc-200/80 p-4 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={poSearchQuery}
                onChange={(e) => setPoSearchQuery(e.target.value)}
                placeholder="Tìm số PO, mã PR liên kết, nhà cung cấp, bộ phận..."
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-none border border-zinc-200 bg-white placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-950 font-bold"
              />
            </div>
            <div className="flex gap-2 w-full md:w-auto shrink-0">
              <select
                className="border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs font-bold focus:outline-none"
                value={poDeliveryFilter}
                onChange={(e) => setPoDeliveryFilter(e.target.value)}
              >
                <option value="all">Tất cả giao nhận</option>
                <option value="pending">Chờ xử lý</option>
                <option value="delivering">Đang giao</option>
                <option value="delivered">Đã giao</option>
              </select>

              <select
                className="border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs font-bold focus:outline-none"
                value={poPaymentFilter}
                onChange={(e) => setPoPaymentFilter(e.target.value)}
              >
                <option value="all">Tất cả thanh toán</option>
                <option value="unpaid">Chưa thu</option>
                <option value="paid">Đã T.Toán</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-zinc-200/80 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left font-bold text-zinc-700">
                <thead className="bg-zinc-50/70 border-b border-zinc-150 text-[9px] font-black text-zinc-400 uppercase tracking-widest">
                  <tr>
                    <th className="p-4">Số PO</th>
                    <th className="p-4">Mã PR liên kết</th>
                    <th className="p-4">Bộ phận sử dụng</th>
                    <th className="p-4">Nhà cung cấp đối tác</th>
                    <th className="p-4">Ngày ban hành</th>
                    <th className="p-4 text-right">Tổng giá trị đơn</th>
                    <th className="p-4 text-center">Chứng từ</th>
                    <th className="p-4 text-center">Giao nhận</th>
                    <th className="p-4 text-center">Thanh toán</th>
                    <th className="p-4 text-center">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredPOs.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-zinc-400 font-extrabold">
                        Không tìm thấy đơn hàng PO nào phù hợp!
                      </td>
                    </tr>
                  ) : (
                    filteredPOs.map((po) => (
                    <tr key={po.id} className="hover:bg-zinc-50 transition-all">
                      <td 
                        onClick={() => setSelectedDetailPO(po)}
                        className="p-4 font-mono font-black text-tmmc-light cursor-pointer hover:underline hover:text-tmmc-dark"
                        title="Click để xem chi tiết PO đầy đủ"
                      >
                        {po.poCode}
                      </td>
                      <td className="p-4 font-mono text-zinc-400">
                        {po.prCode}
                      </td>
                      <td className="p-4">{po.departmentName}</td>
                      <td className="p-4 text-zinc-900 font-extrabold">
                        {po.supplierName}
                      </td>
                      <td className="p-4 text-zinc-500">{po.issuedDate}</td>
                      <td className="p-4 text-right font-black text-zinc-950">
                        {formatVND(po.totalAmount)}
                      </td>
                      <td className="p-4 text-center">
                        {po.attachment ? (
                          <a
                            href={po.attachmentUrl || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-50 border border-emerald-100 text-emerald-700 hover:bg-emerald-100 transition-colors font-sans text-[10px]"
                            title={po.attachment}
                          >
                            <Paperclip className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[80px] font-extrabold">
                              {po.attachment}
                            </span>
                          </a>
                        ) : (
                          <span className="text-zinc-300 italic font-normal text-[10px]">
                            Trống
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <select
                          className="text-[10px] font-black uppercase rounded-none border border-zinc-200 p-1 px-2 bg-white focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                          value={normalizeDeliveryStatus(po.deliveryStatus)}
                          onChange={async (e) => {
                            try {
                              await updateDoc(doc(db, "purchasingPOs", po.id), {
                                deliveryStatus: e.target.value,
                              });
                              showToast(
                                `Cập nhật trạng thái giao hàng của ${po.poCode} thành công!`,
                                "success",
                              );
                            } catch {
                              showToast("Lỗi cập nhật trạng thái", "error");
                            }
                          }}
                        >
                          <option value="pending">Chờ xử lý</option>
                          <option value="delivering">Đang giao</option>
                          <option value="delivered">Đã giao</option>
                        </select>
                      </td>
                      <td className="p-4 text-center">
                        <select
                          className="text-[10px] font-black uppercase rounded-none border border-zinc-200 p-1 px-2 bg-white focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                          value={normalizePaymentStatus(po.paymentStatus)}
                          onChange={async (e) => {
                            try {
                              await updateDoc(doc(db, "purchasingPOs", po.id), {
                                paymentStatus: e.target.value,
                              });
                              showToast(
                                `Cập nhật trạng thái thanh toán của ${po.poCode} thành công!`,
                                "success",
                              );
                            } catch {
                              showToast("Lỗi cập nhật trạng thái", "error");
                            }
                          }}
                        >
                          <option value="unpaid">Chưa thu</option>
                          <option value="partially_paid">T.Toán 1 phần</option>
                          <option value="paid">Đã T.Toán</option>
                        </select>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => setSelectedDetailPO(po)}
                            className="p-1.5 text-zinc-400 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded-none transition-all"
                            title="Xem chi tiết PO đầy đủ"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingPO(po);
                              setIsEditPOModalOpen(true);
                            }}
                            className="p-1.5 text-zinc-400 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded-none transition-all"
                            title="Sửa PO"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setPrintItem({ type: "PO", data: po })
                            }
                            className="p-1.5 text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-none transition-all"
                            title="In đơn hàng PO"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              askConfirm(
                                "Xóa đơn hàng PO",
                                `Bạn có chắc chắn muốn xóa đơn hàng PO ${po.poCode}?`,
                                async () => {
                                  try {
                                    await deleteDoc(
                                      doc(db, "purchasingPOs", po.id),
                                    );
                                    showToast(
                                      `Đã xóa đơn hàng ${po.poCode}`,
                                      "success",
                                    );
                                  } catch {
                                    showToast("Lỗi khi xóa PO", "error");
                                  }
                                }
                              );
                            }}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-none transition-all"
                            title="Xóa PO"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: PAYMENT REQUESTS */}
      {activeSubTab === "payments" && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-lg font-black text-zinc-950">
                Giải ngân & Đề nghị thanh toán (Payment Requests)
              </h2>
              <p className="text-xs text-zinc-500 font-bold">
                Quản lý hóa đơn chứng từ, quy trình chuyển đổi PR-PO và tất toán ngân sách mua hàng
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                onClick={exportPaymentToCSV}
                className="bg-emerald-600 hover:bg-emerald-700 text-white transition-all font-bold rounded-none h-9 px-3 text-xs flex items-center gap-1.5 shadow-sm"
                title="Xuất danh sách Đề nghị thanh toán hiện tại ra Excel/CSV"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Excel
              </button>
              <Button
                onClick={() => setIsPaymentModalOpen(true)}
                className="bg-zinc-950 text-white hover:bg-zinc-800 transition-all font-bold rounded-none h-9 text-xs shadow-sm flex items-center gap-1 shrink-0"
              >
                <Plus className="w-4 h-4" /> Đề nghị thanh toán
              </Button>
            </div>
          </div>

          {/* Search + filter bar */}
          <div className="bg-white border border-zinc-200/80 p-4 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={paymentSearchQuery}
                onChange={(e) => setPaymentSearchQuery(e.target.value)}
                placeholder="Tìm số hồ sơ TT, mã đơn PO, đối tác nhận giải ngân, ghi chú..."
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-none border border-zinc-200 bg-white placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-950 font-bold"
              />
            </div>
            <div className="flex gap-2 w-full md:w-auto shrink-0">
              <select
                className="border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs font-bold focus:outline-none"
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value)}
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="pending">Chờ Kế Toán Chi</option>
                <option value="completed">Đã chuyển khoản</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-zinc-200/80 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left font-bold text-zinc-700">
                <thead className="bg-zinc-50/70 border-b border-zinc-150 text-[9px] font-black text-zinc-400 uppercase tracking-widest">
                  <tr>
                    <th className="p-4">Số Hồ Sơ TT</th>
                    <th className="p-4">Mã đơn PO</th>
                    <th className="p-4">Đối tác nhận giải ngân</th>
                    <th className="p-4">Ngày hồ sơ</th>
                    <th className="p-4">Ghi chú chi tiết</th>
                    <th className="p-4 text-right">Số tiền (VNĐ)</th>
                    <th className="p-4 text-center">Trạng thái duyệt</th>
                    <th className="p-4 text-center">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredPaymentsList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-zinc-400 font-extrabold">
                        Không tìm thấy hồ sơ đề nghị thanh toán nào phù hợp!
                      </td>
                    </tr>
                  ) : (
                    filteredPaymentsList.map((p) => (
                    <tr key={p.id} className="hover:bg-zinc-50 transition-all">
                      <td className="p-4 font-mono font-black text-rose-600">
                        {p.payCode}
                      </td>
                      <td className="p-4 font-mono text-zinc-400">
                        {p.poCode}
                      </td>
                      <td className="p-4 text-zinc-900 font-extrabold">
                        {p.supplierName}
                      </td>
                      <td className="p-4 text-zinc-500">{p.date}</td>
                      <td className="p-4 text-zinc-500 font-normal italic">
                        {p.notes || "N/A"}
                      </td>
                      <td className="p-4 text-right font-black text-zinc-950">
                        {formatVND(p.amount)}
                      </td>
                      <td className="p-4 text-center">
                        <select
                          className="text-[10px] font-black uppercase rounded-none border border-zinc-200 p-1 px-2 bg-white focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                          value={p.status}
                          onChange={async (e) => {
                            try {
                              await updateDoc(
                                doc(db, "purchasingPayments", p.id),
                                { status: e.target.value },
                              );
                              showToast(
                                `Cập nhật hồ sơ ${p.payCode} thành công!`,
                                "success",
                              );
                            } catch {
                              showToast("Lỗi cập nhật", "error");
                            }
                          }}
                        >
                          <option value="pending">Chờ Kế Toán Chi</option>
                          <option value="completed">Đã chuyển khoản</option>
                        </select>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() =>
                              setPrintItem({ type: "PAYMENT", data: p })
                            }
                            className="p-1.5 text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-none transition-all"
                            title="In yêu cầu thanh toán"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              askConfirm(
                                "Xóa hồ sơ thanh toán",
                                `Bạn có chắc muốn xóa hồ sơ đề nghị thanh toán ${p.payCode}?`,
                                async () => {
                                  try {
                                    await deleteDoc(
                                      doc(db, "purchasingPayments", p.id),
                                    );
                                    showToast(
                                      `Đã xóa hồ sơ ${p.payCode}`,
                                      "success",
                                    );
                                  } catch {
                                    showToast("Lỗi khi xóa hồ sơ", "error");
                                  }
                                }
                              );
                            }}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-none transition-all"
                            title="Xóa hồ sơ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 6: CONTRACTS (QUẢN LÝ HỢP ĐỒNG) */}
      {activeSubTab === "contracts" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-lg font-black text-zinc-950 flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-tmmc-light" /> Hồ sơ Pháp lý & Hợp đồng Procurement
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={exportContractsToCSV}
                className="bg-emerald-600 hover:bg-emerald-700 text-white transition-all font-bold rounded-none h-9 px-3 text-xs flex items-center gap-1.5 shadow-sm"
                title="Xuất bảng kê hợp đồng hiện tại ra Excel/CSV"
              >
                <Download className="w-3.5 h-3.5" /> Xuất Excel (CSV)
              </button>
              <Button
                onClick={() => setIsContractModalOpen(true)}
                className="bg-zinc-950 text-white hover:bg-zinc-800 transition-all font-bold rounded-none h-9 text-xs flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Ký hợp đồng mới
              </Button>
            </div>
          </div>

          {/* Horizontally Scrollable Folder Tabs matching 11 Excel Sheets */}
          <div className="border-b border-zinc-200 pb-px">
            <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
              {CONTRACT_CATEGORIES.map((cat) => {
                const count = cat.id === "all" 
                  ? contracts.length 
                  : contracts.filter(c => c.category === cat.id).length;
                const isActive = activeContractCategory === cat.id;
                
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveContractCategory(cat.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-black rounded-none border whitespace-nowrap transition-all ${
                      isActive
                        ? "bg-tmmc-dark text-white border-tmmc-dark shadow-sm"
                        : "bg-white text-zinc-700 border-zinc-200/80 hover:bg-zinc-50 hover:border-zinc-300"
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                      isActive ? "bg-tmmc-dark text-white" : "bg-zinc-100 text-zinc-500"
                    }`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick analysis KPIs in Mercurial theme */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-zinc-200/80 rounded-none p-4 shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400 font-bold">Văn bản trong nhóm này</p>
                <h3 className="text-sm font-black text-zinc-950 mt-1">
                  {filteredContracts.length} văn bản / phụ lục
                </h3>
              </div>
              <div className="bg-tmmc-light/10 p-2.5 rounded-none text-tmmc-light">
                <FileCheck className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white border border-zinc-200/80 rounded-none p-4 shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400 font-bold">Hiệu lực hiện tại (Active)</p>
                <h3 className="text-sm font-black text-emerald-600 mt-1">
                  {filteredContracts.filter((c) => c.status === "active").length} hợp đồng
                </h3>
              </div>
              <div className="bg-emerald-50 p-2.5 rounded-none text-emerald-600">
                <CheckCircle className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white border border-zinc-200/80 rounded-none p-4 shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400 font-bold">
                  Tổng giá trị nhóm này
                </p>
                <h3 className="text-sm font-black text-indigo-950 mt-1">
                  {formatVND(
                    filteredContracts.reduce((sum, c) => sum + (c.value || 0), 0),
                  )}
                </h3>
              </div>
              <div className="bg-amber-50 p-2.5 rounded-none text-amber-600">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Expiration Warning Banner */}
          {expiringContractsCount > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-none p-4 shadow-sm flex items-start gap-3">
              <div className="bg-amber-100 p-2 rounded-none text-amber-700 mt-0.5">
                <AlertTriangle className="w-5 h-5 animate-bounce" />
              </div>
              <div className="flex-1 space-y-1">
                <h4 className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                  CẢNH BÁO: HỢP ĐỒNG PROCUREMENT SẮP HẾT HẠN
                </h4>
                <p className="text-[11px] text-amber-700 font-bold leading-relaxed">
                  Hệ thống phát hiện có <strong className="text-amber-950 font-black underline">{expiringContractsCount} hợp đồng</strong> đang hoạt động sẽ hết hạn trong vòng 30 ngày tới. Vui lòng rà soát lại các điều khoản để đàm phán gia hạn hoặc tiến hành thủ tục thanh lý.
                </p>
                <div className="pt-1.5">
                  <button
                    onClick={() => {
                      setContractStatusFilter("expiring");
                    }}
                    className="bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-black px-3 py-1.5 rounded-none transition-all shadow-sm"
                  >
                    Xem chi tiết các hợp đồng sắp hết hạn
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-white border border-zinc-200/80 rounded-none p-4 shadow-[0_2px_8px_rgba(0,0,0,0.02)] space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Tìm theo số HĐ, trích dẫn, đối tác, đại diện ký bên A, bên B..."
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-none border border-zinc-200 bg-white placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-950 font-bold"
                  value={contractSearchQuery}
                  onChange={(e) => setContractSearchQuery(e.target.value)}
                />
              </div>

              {/* Type Filter */}
              <div className="w-full md:w-56">
                <select
                  className="w-full px-3 py-2 text-xs rounded-none border border-zinc-200 bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 font-bold"
                  value={contractTypeFilter}
                  onChange={(e) => setContractTypeFilter(e.target.value)}
                >
                  <option value="all">Tất cả loại văn bản</option>
                  <option value="HỢP ĐỒNG CUNG CẤP HÀNG HÓA">HỢP ĐỒNG CUNG CẤP HÀNG HÓA</option>
                  <option value="PHỤ LỤC HỢP ĐỒNG">PHỤ LỤC HỢP ĐỒNG</option>
                  <option value="HỢP ĐỒNG CUNG CẤP DỊCH VỤ">HỢP ĐỒNG CUNG CẤP DỊCH VỤ</option>
                  <option value="HỢP ĐỒNG THUÊ THIẾT BỊ">HỢP ĐỒNG THUÊ THIẾT BỊ</option>
                </select>
              </div>

              {/* Status Filter */}
              <div className="w-full md:w-48">
                <select
                  className="w-full px-3 py-2 text-xs rounded-none border border-zinc-200 bg-white focus:outline-none focus:ring-1 focus:ring-zinc-950 font-bold"
                  value={contractStatusFilter}
                  onChange={(e) => setContractStatusFilter(e.target.value)}
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="active">Đang thực hiện (Hiệu lực)</option>
                  <option value="expiring">⚠️ Sắp hết hạn (≤ 30 ngày)</option>
                  <option value="expired">Hoàn tất / Hết hạn</option>
                  <option value="negotiating">Thương thảo</option>
                  <option value="terminated">Hủy bỏ</option>
                </select>
              </div>

              {/* Reset */}
              {(contractSearchQuery || contractTypeFilter !== "all" || contractStatusFilter !== "all" || activeContractCategory !== "all") && (
                <button
                  onClick={() => {
                    setContractSearchQuery("");
                    setContractTypeFilter("all");
                    setContractStatusFilter("all");
                    setActiveContractCategory("all");
                  }}
                  className="text-xs font-bold text-tmmc-light hover:text-tmmc-dark transition-all flex items-center justify-center px-3"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-zinc-200/80 rounded-none shadow-[0_2px_8px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto visible-scrollbar-x pb-2 text-xs">
              <table className="w-full min-w-[1200px] text-left font-bold text-zinc-700 font-sans">
                <thead className="bg-zinc-50/70 border-b border-zinc-150 text-[9px] font-black text-zinc-400 uppercase tracking-widest">
                  <tr>
                    <th className="p-4 w-12 text-center">STT</th>
                    <th className="p-4">Số / Ký Hiệu</th>
                    <th className="p-4">Loại hợp đồng</th>
                    <th className="p-4">Phân loại</th>
                    <th className="p-4">Tên Hợp Đồng / Nội dung</th>
                    <th className="p-4">Đối tác bên B</th>
                    <th className="p-4 text-center">Thời gian hiệu lực</th>
                    <th className="p-4 text-right">Tổng giá trị (VND)</th>
                    <th className="p-4 text-center">Trạng thái</th>
                    <th className="p-4 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredContracts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="p-8 text-center text-zinc-400 font-normal italic"
                      >
                        Chưa ghi nhận dữ liệu văn bản hợp đồng nào khớp với bộ lọc tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    filteredContracts.map((c) => {
                      const code = c.contractCode || c.contractNumber || "PHỤ LỤC";
                      const partner = c.supplierName || c.partnerName || "Chưa rõ";
                      const sDate = c.signedDate || c.signingDate || "-";
                      const categoryObj = CONTRACT_CATEGORIES.find(cat => cat.id === c.category);
                      
                      return (
                        <tr
                          key={c.id}
                          className="hover:bg-zinc-50/70 transition-all cursor-pointer group"
                          onClick={(e) => {
                            // Prevent modal open when clicking on interactive elements
                            const target = e.target as HTMLElement;
                            if (target.tagName === "SELECT" || target.closest("button")) return;
                            setSelectedContract(c);
                            setIsContractDetailModalOpen(true);
                          }}
                        >
                          <td className="p-4 text-center text-zinc-400 text-[10px]">
                            {c.stt || "-"}
                          </td>
                          <td className="p-4 font-mono font-black text-tmmc-light group-hover:underline">
                            {code}
                          </td>
                          <td className="p-4">
                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded whitespace-nowrap ${
                              c.contractType === "PHỤ LỤC HỢP ĐỒNG" 
                                ? "bg-amber-50 text-amber-600 border border-amber-100" 
                                : "bg-tmmc-light/10 text-tmmc-light border border-tmmc-light/20"
                            }`}>
                              {c.contractType === "PHỤ LỤC HỢP ĐỒNG" ? "Phụ lục" : "Hợp đồng"}
                            </span>
                          </td>
                          <td className="p-4">
                            {categoryObj && categoryObj.id !== "all" ? (
                              <span className={`text-[9px] font-black px-2 py-0.5 rounded border whitespace-nowrap ${categoryObj.color}`}>
                                {categoryObj.label.split(". ")[1]}
                              </span>
                            ) : (
                              <span className="text-zinc-400 text-[10px]">-</span>
                            )}
                          </td>
                          <td
                            className="p-4 text-zinc-900 font-extrabold max-w-xs truncate"
                            title={c.title}
                          >
                            {c.title}
                            {c.notes && (
                              <p className="text-[10px] text-zinc-400 font-normal italic mt-0.5 truncate">
                                {c.notes}
                              </p>
                            )}
                          </td>
                          <td className="p-4 text-zinc-800 font-bold max-w-xs truncate" title={partner}>
                            {partner}
                          </td>
                          <td className="p-4 text-center text-zinc-500 font-normal">
                            <div className="font-bold text-zinc-700">{sDate}</div>
                            <div className="text-[10px] text-zinc-400">{c.startDate} - {c.endDate}</div>
                            {(() => {
                              if (c.status === "active") {
                                const days = getDaysRemaining(c.endDate);
                                if (days !== null && days >= 0 && days <= 30) {
                                  return (
                                    <div className="mt-1">
                                      <span className="inline-flex items-center gap-1 text-[9px] font-black bg-amber-50 text-amber-600 border border-amber-200 rounded px-1 py-0.5 animate-pulse">
                                        ⚠️ Sắp hết hạn ({days} ngày)
                                      </span>
                                    </div>
                                  );
                                } else if (days !== null && days < 0) {
                                  return (
                                    <div className="mt-1">
                                      <span className="inline-flex items-center gap-1 text-[9px] font-black bg-rose-50 text-rose-600 border border-rose-200 rounded px-1 py-0.5">
                                        ⚠️ Quá hạn ({Math.abs(days)} ngày)
                                      </span>
                                    </div>
                                  );
                                }
                              }
                              return null;
                            })()}
                          </td>
                          <td className="p-4 text-right font-black text-zinc-950">
                            {formatVND(c.value)}
                          </td>
                          <td className="p-4 text-center">
                            <select
                              className="text-[10px] font-black uppercase rounded-none border border-zinc-200 p-1 px-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                              value={c.status}
                              onChange={async (e) => {
                                try {
                                  await updateDoc(
                                    doc(db, "purchasingContracts", c.id),
                                    { status: e.target.value },
                                  );
                                  showToast(
                                    `Cập nhật trạng thái hợp đồng ${code} thành công!`,
                                    "success",
                                  );
                                } catch {
                                  showToast(
                                    "Lỗi khi cập nhật trạng thái hợp đồng",
                                    "error",
                                  );
                                }
                              }}
                            >
                              <option value="active">Hiệu lực</option>
                              <option value="negotiating">Thương thảo</option>
                              <option value="expired">Hết hạn</option>
                              <option value="terminated">Hủy bỏ</option>
                            </select>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => {
                                  setSelectedContract(c);
                                  setIsContractDetailModalOpen(true);
                                }}
                                className="p-1.5 text-zinc-400 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded-none transition-all"
                                title="Xem chi tiết hồ sơ"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setEditingContract(c);
                                  setIsEditContractModalOpen(true);
                                }}
                                className="p-1.5 text-zinc-400 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded-none transition-all"
                                title="Sửa hợp đồng"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  askConfirm(
                                    "Xóa hợp đồng",
                                    `Bạn có chắc muốn xóa hợp đồng ${code}?`,
                                    async () => {
                                      try {
                                        await deleteDoc(
                                          doc(db, "purchasingContracts", c.id),
                                        );
                                        showToast(
                                          `Đã xóa hợp đồng ${code}`,
                                          "success",
                                        );
                                      } catch {
                                        showToast("Lỗi khi xóa hợp đồng", "error");
                                      }
                                    }
                                  );
                                }}
                                className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-none transition-all"
                                title="Xóa hợp đồng"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

          {/* Detail Modal: Contract Legal Dossier */}
          <AnimatePresence>
            {isContractDetailModalOpen && selectedContract && (
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  className="bg-white rounded-none p-6 max-w-2xl w-full border border-zinc-150 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
                >
                  <div className="flex justify-between items-start border-b border-zinc-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-widest bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded">
                          STT: {selectedContract.stt || "-"}
                        </span>
                        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded ${
                          selectedContract.contractType === "PHỤ LỤC HỢP ĐỒNG" 
                            ? "bg-amber-100 text-amber-700" 
                            : "bg-tmmc-light/15 text-tmmc-dark"
                        }`}>
                          {selectedContract.contractType || "HỢP ĐỒNG CUNG CẤP HÀNG HÓA"}
                        </span>
                      </div>
                      <h3 className="font-black text-zinc-950 text-base mt-1">
                        Chi tiết Hồ sơ Pháp lý Hợp đồng
                      </h3>
                      <p className="text-xs font-mono text-tmmc-light mt-0.5 font-bold">
                        Số, ký hiệu: {selectedContract.contractCode || "PHỤ LỤC"}
                      </p>
                    </div>
                    <button
                      onClick={() => setIsContractDetailModalOpen(false)}
                      className="text-zinc-500 hover:text-zinc-800 text-xs font-bold bg-zinc-100 hover:bg-zinc-200 p-1 px-2.5 rounded-none transition-all"
                    >
                      Đóng
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-2">
                      <div>
                        <span className="text-zinc-400 font-bold block">Tên hợp đồng / Trích dẫn</span>
                        <span className="text-zinc-900 font-extrabold">{selectedContract.title}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 font-bold block">Đơn vị chủ quản (Công ty)</span>
                        <span className="text-zinc-900 font-extrabold">{selectedContract.buyerName || "PHÒNG KHÁM ĐA KHOA THUẬN MỸ SÀI GÒN"}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 font-bold block">Đối tác cung ứng</span>
                        <span className="text-zinc-900 font-extrabold text-tmmc-light">{selectedContract.supplierName}</span>
                      </div>
                      {selectedContract.taxCode && (
                        <div>
                          <span className="text-zinc-400 font-bold block">Mã số thuế đối tác</span>
                          <span className="text-zinc-800 font-mono font-bold">{selectedContract.taxCode}</span>
                        </div>
                      )}
                      {selectedContract.powerOfAttorney && selectedContract.powerOfAttorney !== "-" && (
                        <div>
                          <span className="text-zinc-400 font-bold block">Giấy ủy quyền đối tác</span>
                          <span className="text-zinc-800 italic font-medium">{selectedContract.powerOfAttorney}</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 border-t md:border-t-0 md:border-l border-zinc-100 md:pl-4">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày ký ban hành</span>
                          <span className="text-zinc-800 font-bold">{selectedContract.signedDate || "-"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Số lượng văn bản</span>
                          <span className="text-zinc-800 font-bold">{selectedContract.documentCount || 1} bản</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-zinc-400 font-bold block">Bắt đầu hiệu lực</span>
                          <span className="text-zinc-800 font-bold">{selectedContract.startDate}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Kết thúc hiệu lực</span>
                          <span className="text-rose-600 font-bold">{selectedContract.endDate}</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-zinc-400 font-bold block">Tổng giá trị hợp đồng (ước tính)</span>
                        <span className="text-sm font-black text-emerald-600">{formatVND(selectedContract.value)}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 font-bold block">Trạng thái hệ thống</span>
                        <span className={`inline-block mt-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                          selectedContract.status === "active"
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
                            : selectedContract.status === "expired"
                            ? "bg-zinc-100 text-zinc-500 border border-zinc-200"
                            : "bg-amber-50 text-amber-600 border border-amber-200"
                        }`}>
                          {selectedContract.status === "active" ? "Đang thực hiện" : selectedContract.status === "expired" ? "Hết hạn" : "Thương thảo"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Advanced Legal Clauses */}
                  {(selectedContract.paymentTerm || selectedContract.paymentMethod || selectedContract.terminationClause) && (
                    <div className="border-t border-zinc-100 pt-3 space-y-3 text-xs bg-zinc-50/50 -mx-6 p-6 rounded-t-none">
                      <h4 className="font-black text-zinc-950 text-xs uppercase tracking-wider flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-tmmc-light" /> Các điều khoản hợp đồng chính yếu
                      </h4>
                      {selectedContract.paymentTerm && (
                        <div>
                          <span className="text-zinc-500 font-bold block">Thời hạn thanh toán:</span>
                          <p className="text-zinc-800 font-bold">{selectedContract.paymentTerm}</p>
                        </div>
                      )}
                      {selectedContract.paymentMethod && (
                        <div>
                          <span className="text-zinc-500 font-bold block">Điều khoản thanh toán:</span>
                          <p className="text-zinc-700 leading-relaxed font-medium">{selectedContract.paymentMethod}</p>
                        </div>
                      )}
                      {selectedContract.terminationClause && (
                        <div>
                          <span className="text-zinc-500 font-bold block">Điều khoản chấm dứt trước hạn:</span>
                          <p className="text-zinc-700 leading-relaxed italic font-medium">{selectedContract.terminationClause}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Signers Info */}
                  {(selectedContract.buyerSignerName || selectedContract.supplierSignerName) && (
                    <div className="border-t border-zinc-100 pt-3 grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-zinc-400 font-bold block">Đại diện ký (Công ty)</span>
                        <p className="text-zinc-900 font-black">{selectedContract.buyerSignerName || "-"}</p>
                        <p className="text-zinc-500 text-[10px] font-bold">{selectedContract.buyerSignerRole || "-"}</p>
                      </div>
                      <div>
                        <span className="text-zinc-400 font-bold block">Đại diện ký (Đối tác)</span>
                        <p className="text-zinc-900 font-black">{selectedContract.supplierSignerName || "-"}</p>
                        <p className="text-zinc-500 text-[10px] font-bold">{selectedContract.supplierSignerRole || "-"}</p>
                      </div>
                    </div>
                  )}

                  {/* Sửa / Xóa trong chi tiết hợp đồng */}
                  <div className="border-t border-zinc-150 pt-4 mt-4 flex justify-end gap-2 text-xs font-bold">
                    <button
                      onClick={() => {
                        setEditingContract(selectedContract);
                        setIsEditContractModalOpen(true);
                        setIsContractDetailModalOpen(false);
                      }}
                      className="bg-tmmc-light/10 text-tmmc-dark hover:bg-tmmc-light/15 transition-all rounded-none h-9 px-4 flex items-center gap-1.5 shadow-sm"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Sửa hợp đồng
                    </button>
                    <button
                      onClick={() => {
                        const code = selectedContract.contractCode || selectedContract.contractNumber || "PHỤ LỤC";
                        askConfirm(
                          "Xóa hợp đồng",
                          `Bạn có chắc muốn xóa hợp đồng ${code}?`,
                          async () => {
                            try {
                              await deleteDoc(
                                doc(db, "purchasingContracts", selectedContract.id),
                              );
                              showToast(
                                `Đã xóa hợp đồng ${code}`,
                                "success",
                              );
                              setIsContractDetailModalOpen(false);
                            } catch {
                              showToast("Lỗi khi xóa hợp đồng", "error");
                            }
                          }
                        );
                      }}
                      className="bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all rounded-none h-9 px-4 flex items-center gap-1.5 shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa hợp đồng
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

      {/* ============================================================== */}
      {/* MODALS FOR FORM SUBMISSION */}
      {/* ============================================================== */}

      {/* Modal 1: PR Creation */}
      <AnimatePresence>
        {isPRModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 z-50 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-xl w-full border border-zinc-150 shadow-2xl space-y-4 my-auto"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5">
                  <ShoppingCart className="w-4 h-4 text-tmmc-light" /> Tạo phiếu
                  đăng ký đề xuất PR mới
                </h3>
                <button
                  onClick={() => setIsPRModalOpen(false)}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              <form
                onSubmit={handleCreatePR}
                className="space-y-3.5 text-xs font-bold text-zinc-700"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Tiêu đề yêu cầu mua hàng:</label>
                    <Input
                      value={prForm.title}
                      onChange={(e) =>
                        setPrForm({ ...prForm, title: e.target.value })
                      }
                      placeholder="VD: Mua vật tư sinh hóa..."
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">
                        Mã đề xuất PR:
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer select-none text-[10px] text-tmmc-light font-bold">
                        <input
                          type="checkbox"
                          checked={autoGenPRCode}
                          onChange={(e) => setAutoGenPRCode(e.target.checked)}
                          className="rounded border-zinc-300 text-tmmc-light focus:ring-tmmc-light h-3 w-3"
                        />
                        <span>Tự tạo mã</span>
                      </label>
                    </div>
                    <div className="flex gap-1.5">
                      {autoGenPRCode && (
                        <select
                          value={prSubsidiaryCode}
                          onChange={(e) => setPrSubsidiaryCode(e.target.value)}
                          className="px-2.5 py-2 rounded-none border border-zinc-200 bg-zinc-50 text-[11px] font-bold text-zinc-700 outline-none focus:border-tmmc-light shrink-0"
                          title="Mã chi nhánh (AA)"
                        >
                          <option value="SG">SG (Sài Gòn)</option>
                          <option value="DN">DN (Đà Nẵng)</option>
                          <option value="NT">NT (Nha Trang)</option>
                          <option value="DT">DT (Đồng Tháp)</option>
                          <option value="HQ">HQ (Tập đoàn)</option>
                        </select>
                      )}
                      <div className="flex-1">
                        <Input
                          value={prForm.code}
                          onChange={(e) => {
                            setPrForm({ ...prForm, code: e.target.value });
                            if (autoGenPRCode) setAutoGenPRCode(false);
                          }}
                          placeholder="VD: PR/P/SG-26-0001"
                          disabled={autoGenPRCode}
                          className={autoGenPRCode ? "bg-zinc-50 font-mono text-zinc-600 border-dashed" : "font-mono"}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {autoGenPRCode && (
                  <div className="bg-tmmc-light/10/75 border border-tmmc-light/20 rounded-none p-3 text-[10.5px] text-indigo-950 font-medium leading-relaxed flex items-start gap-2.5 shadow-sm">
                    <Info className="w-4 h-4 text-tmmc-light shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold text-indigo-900 block mb-0.5">Quy ước số đề nghị mua hàng chuẩn (PR):</span>
                      Đang áp dụng: <code className="font-extrabold text-tmmc-dark bg-tmmc-light/15/80 px-1 py-0.5 rounded font-mono">{prForm.code}</code>
                      <span className="text-zinc-500 block mt-1 text-[9.5px]">
                        • Quy tắc: <span className="font-mono text-zinc-600">PR/[P]/[AA]-[YY]-[XXXX]</span>
                        <br />
                        • Phân nhóm hoạt động: <span className="text-zinc-700 font-extrabold">{["medicine", "medical_supplies", "supplies", "vtyt", "VTYT"].includes(prForm.category) ? "Thuốc & Vật tư tiêu hao (thêm P/)" : "Mặt hàng khác (không có P/)"}</span>
                      </span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1 min-w-0">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Phân nhóm hoạt động:</label>
                    <div className="flex gap-1.5 items-center min-w-0">
                      <div className="flex-1 min-w-0">
                        <SearchableSelect
                          options={Object.keys(categories).map((k) => ({
                            label: categories[k] || k,
                            value: k,
                          }))}
                          value={prForm.category}
                          onChange={(val) =>
                            setPrForm({ ...prForm, category: val })
                          }
                          placeholder="Chọn phân nhóm..."
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsAddCategoryModalOpen(true)}
                        className="h-10 w-[36px] bg-tmmc-light/10 border border-tmmc-light/20 text-tmmc-light rounded-none hover:bg-tmmc-light/15 transition-all flex items-center justify-center shrink-0"
                        title="Thêm nhóm hoạt động"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Tổng dự toán kinh phí (VNĐ):</label>
                    <Input
                      type="number"
                      value={prForm.estimatedCost}
                      onChange={(e) =>
                        setPrForm({ ...prForm, estimatedCost: e.target.value })
                      }
                      placeholder="VD: 54000000"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Khoa phòng đề xuất:</label>
                    <SearchableSelect
                      options={getHierarchicalDepartments(departments)}
                      value={prForm.proposingDepartmentId}
                      onChange={(val) =>
                        setPrForm({
                          ...prForm,
                          proposingDepartmentId: val,
                        })
                      }
                      placeholder="Chọn khoa phòng đề xuất..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Người đề xuất lập phiếu:</label>
                    <Input
                      value={prForm.proposerName}
                      onChange={(e) =>
                        setPrForm({ ...prForm, proposerName: e.target.value })
                      }
                      placeholder="Tên người đề xuất..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Số di động:</label>
                    <Input
                      value={prForm.proposerPhone}
                      onChange={(e) =>
                        setPrForm({ ...prForm, proposerPhone: e.target.value })
                      }
                      placeholder="Số di động..."
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Đối tác đề xuất liên kết (Nhà cung cấp):</label>
                  <SearchableSelect
                    options={suppliers.map((s) => ({
                      label: s.name,
                      value: s.name,
                    }))}
                    value={prForm.supplierName}
                    onChange={(val) =>
                      setPrForm({ ...prForm, supplierName: val })
                    }
                    placeholder="Chọn nhà cung cấp..."
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Lý do và tính cấp thiết sử dụng:</label>
                  <textarea
                    rows={2}
                    className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 focus:outline-none text-zinc-850 font-medium text-xs focus:ring-1 focus:ring-zinc-950 focus:border-zinc-950 transition-all placeholder:text-zinc-400"
                    value={prForm.reason}
                    onChange={(e) =>
                      setPrForm({ ...prForm, reason: e.target.value })
                    }
                    placeholder="Vui lòng nhập lý do sử dụng..."
                  />
                </div>

                {/* Dynamic Items Table */}
                <div className="space-y-2 border-t border-zinc-100 pt-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-indigo-650 uppercase tracking-widest block select-none">
                      Danh sách mặt hàng đề xuất:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const updatedItems = [...(prForm.items || [])];
                        updatedItems.push({
                          itemCode: "",
                          itemName: "",
                          quantity: 1,
                          unit: "Bộ",
                          stock: "0",
                          remarks: "",
                        });
                        setPrForm({ ...prForm, items: updatedItems });
                      }}
                      className="flex items-center gap-1 text-[10px] bg-tmmc-light/10 hover:bg-tmmc-light/15 border border-tmmc-light/20 text-tmmc-dark font-extrabold px-2 py-1 rounded-none transition-colors"
                    >
                      <Plus className="w-3 h-3 text-tmmc-dark" /> Thêm dòng
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-zinc-150 rounded-none bg-zinc-50/50 p-2 max-h-52 overflow-y-auto scrollbar-thin">
                    <table className="w-full text-[10px] border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-400 font-bold uppercase text-[9px] tracking-wider text-left">
                          <th className="p-1.5 w-8 text-center">STT</th>
                          <th className="p-1.5 w-16 text-center">Hình ảnh</th>
                          <th className="p-1.5 w-24">Mã Hàng</th>
                          <th className="p-1.5 min-w-[120px]">Tên Hàng</th>
                          <th className="p-1.5 w-16 text-center">Số lượng</th>
                          <th className="p-1.5 w-16 text-center">ĐVT</th>
                          <th className="p-1.5 w-16 text-center">Tồn kho</th>
                          <th className="p-1.5">Ghi chú</th>
                          <th className="p-1.5 w-8"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {(!prForm.items || prForm.items.length === 0) ? (
                          <tr>
                            <td colSpan={9} className="text-center py-4 text-zinc-400 font-medium">
                              Chưa có mặt hàng nào. Nhấn "Thêm dòng" để bắt đầu.
                            </td>
                          </tr>
                        ) : (
                          prForm.items.map((item, idx) => (
                            <tr key={idx} className="border-b border-zinc-100 last:border-b-0">
                              <td className="p-1 text-center font-bold text-zinc-500">{idx + 1}</td>
                              <td className="p-1 text-center">
                                <div className="flex flex-col items-center justify-center">
                                  {item.imageUrl ? (
                                    <div className="relative group w-9 h-9 rounded border border-zinc-200 overflow-hidden bg-white shrink-0">
                                      <img
                                        src={item.imageUrl}
                                        alt="Item"
                                        className="w-full h-full object-cover cursor-zoom-in"
                                        onClick={() => setPreviewImageUrl(item.imageUrl || null)}
                                        referrerPolicy="no-referrer"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = [...prForm.items];
                                          updated[idx].imageUrl = "";
                                          updated[idx].imageName = "";
                                          setPrForm({ ...prForm, items: updated });
                                        }}
                                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                                      >
                                        <Trash2 className="w-3 h-3 text-white" />
                                      </button>
                                    </div>
                                  ) : (
                                    <label className="w-9 h-9 border border-dashed border-zinc-350 hover:border-tmmc-light rounded flex flex-col items-center justify-center cursor-pointer bg-white transition-all shrink-0">
                                      <Image className="w-3.5 h-3.5 text-zinc-400 hover:text-tmmc-light" />
                                      <span className="text-[7px] text-zinc-400 font-black mt-0.5 uppercase tracking-tighter">Thêm</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={async (e) => {
                                          if (e.target.files && e.target.files[0]) {
                                            const file = e.target.files[0];
                                            try {
                                              const base64 = await fileToBase64(file);
                                              const updated = [...prForm.items];
                                              updated[idx].imageUrl = base64;
                                              updated[idx].imageName = file.name;
                                              setPrForm({ ...prForm, items: updated });
                                            } catch (err) {
                                              console.error("Error reading file", err);
                                            }
                                          }
                                        }}
                                      />
                                    </label>
                                  )}
                                </div>
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light"
                                  value={item.itemCode || ""}
                                  onChange={(e) => {
                                    const updated = [...prForm.items];
                                    updated[idx].itemCode = e.target.value;
                                    setPrForm({ ...prForm, items: updated });
                                  }}
                                  placeholder="Mã..."
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light"
                                  value={item.itemName || ""}
                                  onChange={(e) => {
                                    const updated = [...prForm.items];
                                    updated[idx].itemName = e.target.value;
                                    setPrForm({ ...prForm, items: updated });
                                  }}
                                  placeholder="Tên mặt hàng..."
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="number"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light text-center"
                                  value={item.quantity || 1}
                                  onChange={(e) => {
                                    const updated = [...prForm.items];
                                    updated[idx].quantity = Number(e.target.value) || 0;
                                    setPrForm({ ...prForm, items: updated });
                                  }}
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light text-center"
                                  value={item.unit || "Bộ"}
                                  onChange={(e) => {
                                    const updated = [...prForm.items];
                                    updated[idx].unit = e.target.value;
                                    setPrForm({ ...prForm, items: updated });
                                  }}
                                  placeholder="Bộ..."
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light text-center"
                                  value={item.stock || "0"}
                                  onChange={(e) => {
                                    const updated = [...prForm.items];
                                    updated[idx].stock = e.target.value;
                                    setPrForm({ ...prForm, items: updated });
                                  }}
                                  placeholder="0"
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light"
                                  value={item.remarks || ""}
                                  onChange={(e) => {
                                    const updated = [...prForm.items];
                                    updated[idx].remarks = e.target.value;
                                    setPrForm({ ...prForm, items: updated });
                                  }}
                                  placeholder="Ghi chú..."
                                />
                              </td>
                              <td className="p-1 text-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updated = prForm.items.filter((_, i) => i !== idx);
                                    setPrForm({ ...prForm, items: updated });
                                  }}
                                  className="text-rose-500 hover:text-rose-700 p-1 rounded-none hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3 h-3 text-rose-500" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <AttachmentUpload
                  fileName={prForm.attachment}
                  onUpload={(name, url) =>
                    setPrForm({
                      ...prForm,
                      attachment: name,
                      attachmentUrl: url,
                    })
                  }
                />

                <div className="pt-2 flex gap-2.5">
                  <Button
                    type="button"
                    onClick={() => setIsPRModalOpen(false)}
                    variant="default"
                    className="flex-1"
                  >
                    Hủy bỏ
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1 bg-tmmc-dark hover:bg-tmmc-dark"
                  >
                    Xác nhận Lưu trữ
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 2: Supplier Creation */}
      <AnimatePresence>
        {isSupplierModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 z-50 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-2xl w-full border border-zinc-150 shadow-2xl space-y-4 my-auto"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <div className="space-y-0.5">
                  <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5">
                    <User className="w-4 h-4 text-tmmc-light" /> Thêm mới đối tác cung ứng chuyên sâu
                  </h3>
                  <p className="text-[10px] text-zinc-500 font-bold">Quản lý toàn bộ 25 trường thông tin chi tiết nhà cung cấp</p>
                </div>
                <button
                  onClick={() => setIsSupplierModalOpen(false)}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              {/* Sub-tabs for form sections */}
              <div className="flex border-b border-zinc-100 pb-1.5 overflow-x-auto gap-1">
                <button
                  type="button"
                  onClick={() => setSupplierModalTab("general")}
                  className={`px-3 py-1.5 rounded-none text-xs font-bold whitespace-nowrap transition-all ${
                    supplierModalTab === "general"
                      ? "bg-tmmc-light/10 text-tmmc-light"
                      : "text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  1. Thông tin chung
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierModalTab("legal")}
                  className={`px-3 py-1.5 rounded-none text-xs font-bold whitespace-nowrap transition-all ${
                    supplierModalTab === "legal"
                      ? "bg-tmmc-light/10 text-tmmc-light"
                      : "text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  2. Pháp lý & Đại diện
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierModalTab("banking")}
                  className={`px-3 py-1.5 rounded-none text-xs font-bold whitespace-nowrap transition-all ${
                    supplierModalTab === "banking"
                      ? "bg-tmmc-light/10 text-tmmc-light"
                      : "text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  3. Ngân hàng thụ hưởng
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierModalTab("transaction")}
                  className={`px-3 py-1.5 rounded-none text-xs font-bold whitespace-nowrap transition-all ${
                    supplierModalTab === "transaction"
                      ? "bg-tmmc-light/10 text-tmmc-light"
                      : "text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  4. Liên hệ & Đặt hàng
                </button>
              </div>

              <form
                onSubmit={handleCreateSupplier}
                className="space-y-4 text-xs font-bold text-zinc-700"
              >
                {/* GENERAL INFO TAB */}
                {supplierModalTab === "general" && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-500">Tên công ty / Nhà cung cấp chính thức <span className="text-rose-500">*</span></label>
                        <Input
                          value={supplierForm.name}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, name: e.target.value })
                          }
                          placeholder="VD: Công ty TNHH Dược phẩm Hoàng Đức"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-500">Viết tắt tên CT (Shortname)</label>
                        <Input
                          value={supplierForm.shortName}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, shortName: e.target.value })
                          }
                          placeholder="VD: Hoàng Đức"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-500">Mã số thuế <span className="text-rose-500">*</span></label>
                        <Input
                          value={supplierForm.taxCode}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, taxCode: e.target.value })
                          }
                          placeholder="VD: 0301140748"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-500">Nhóm hàng / Lĩnh vực chủ đạo</label>
                        <select
                          value={supplierForm.group}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, group: e.target.value })
                          }
                          className="w-full h-9 bg-zinc-50 border border-zinc-200/80 rounded-none px-3 font-bold text-xs text-zinc-800 outline-none focus:ring-1 focus:ring-zinc-400"
                        >
                          <option value="">-- Chọn lĩnh vực --</option>
                          {dynamicCategories.map((label) => (
                            <option key={label} value={label}>{label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Dịch vụ cung cấp cụ thể</label>
                      <Input
                        value={supplierForm.serviceProvided}
                        onChange={(e) =>
                          setSupplierForm({ ...supplierForm, serviceProvided: e.target.value })
                        }
                        placeholder="Ví dụ: Thuốc vaccine, hóa chất xét nghiệm đông máu..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Địa chỉ đăng ký kinh doanh</label>
                      <Input
                        value={supplierForm.address}
                        onChange={(e) =>
                          setSupplierForm({ ...supplierForm, address: e.target.value })
                        }
                        placeholder="Địa chỉ ghi trên hóa đơn đỏ..."
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-500">Trạng thái hợp tác</label>
                        <select
                          className="w-full h-9 bg-zinc-50 border border-zinc-200 rounded-none px-3 font-bold text-xs"
                          value={supplierForm.status}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, status: e.target.value as any })
                          }
                        >
                          <option value="active">Đang hoạt động</option>
                          <option value="inactive">Tạm ngưng hợp tác</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-500">Xếp hạng uy tín (1-5 Sao)</label>
                        <select
                          className="w-full h-9 bg-zinc-50 border border-zinc-200 rounded-none px-3 font-bold text-xs"
                          value={supplierForm.rating}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, rating: Number(e.target.value) })
                          }
                        >
                          <option value="5">⭐⭐⭐⭐⭐ (Xuất sắc - Đối tác ưu tiên)</option>
                          <option value="4">⭐⭐⭐⭐ (Tốt)</option>
                          <option value="3">⭐⭐⭐ (Bình thường)</option>
                          <option value="2">⭐⭐ (Trung bình)</option>
                          <option value="1">⭐ (Kém)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* LEGAL & REPRESENTATIVE TAB */}
                {supplierModalTab === "legal" && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-400">Người đại diện pháp luật (Đại diện bởi)</label>
                        <Input
                          value={supplierForm.representative}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, representative: e.target.value })
                          }
                          placeholder="VD: Nguyễn Vũ Hoàng Trung"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-400">Chức vụ đại diện</label>
                        <Input
                          value={supplierForm.position}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, position: e.target.value })
                          }
                          placeholder="VD: Giám đốc, Tổng Giám đốc"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Thông tin Giấy ủy quyền (Nếu có ký thay)</label>
                      <Input
                        value={supplierForm.authorizationLetter}
                        onChange={(e) =>
                          setSupplierForm({ ...supplierForm, authorizationLetter: e.target.value })
                        }
                        placeholder="Số văn bản ủy quyền, ngày ban hành..."
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-400">ĐT liên hệ công ty</label>
                        <Input
                          value={supplierForm.phone}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, phone: e.target.value })
                          }
                          placeholder="VD: 02839 293 777"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-400">Email công ty (Hành chính / Thầu)</label>
                        <Input
                          value={supplierForm.email}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, email: e.target.value })
                          }
                          placeholder="VD: info@hoangduc.net"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-400">Trang thông tin Website</label>
                        <Input
                          value={supplierForm.website}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, website: e.target.value })
                          }
                          placeholder="VD: www.hoangduc.net"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-400">Số Fax công ty</label>
                        <Input
                          value={supplierForm.fax}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, fax: e.target.value })
                          }
                          placeholder="Số Fax hành chính..."
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* BANKING TAB */}
                {supplierModalTab === "banking" && (
                  <div className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-zinc-500">Tên người thụ hưởng chuyển khoản</label>
                      <Input
                        value={supplierForm.beneficiaryName}
                        onChange={(e) =>
                          setSupplierForm({ ...supplierForm, beneficiaryName: e.target.value })
                        }
                        placeholder="Thường trùng với tên Công ty..."
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-550">Số tài khoản ngân hàng</label>
                        <Input
                          value={supplierForm.bankAccount}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, bankAccount: e.target.value })
                          }
                          placeholder="Ghi rõ số tài khoản chuyển khoản..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-400">Tỉnh/Thành Phố của Ngân hàng</label>
                        <Input
                          value={supplierForm.city}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, city: e.target.value })
                          }
                          placeholder="VD: TP. Hồ Chí Minh, Hà Nội"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-500">Ngân hàng giao dịch chính</label>
                      <Input
                        value={supplierForm.bankName}
                        onChange={(e) =>
                          setSupplierForm({ ...supplierForm, bankName: e.target.value })
                        }
                        placeholder="VD: Ngân hàng TMCP Kỹ Thương Việt Nam"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-[10px] text-zinc-400 uppercase tracking-widest block">Viết tắt NH:</label>
                        <Input
                          value={supplierForm.bankAbbreviation}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, bankAbbreviation: e.target.value })
                          }
                          placeholder="Techcombank"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Chi nhánh</label>
                        <Input
                          value={supplierForm.bankBranch}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, bankBranch: e.target.value })
                          }
                          placeholder="Chi nhánh GD thầu..."
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Phòng giao dịch (PGD)</label>
                      <Input
                        value={supplierForm.pgd}
                        onChange={(e) =>
                          setSupplierForm({ ...supplierForm, pgd: e.target.value })
                        }
                        placeholder="Phòng giao dịch cụ thể..."
                      />
                    </div>
                  </div>
                )}

                {/* TRANSACTIONS & DETAILS TAB */}
                {supplierModalTab === "transaction" && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-500">Người liên hệ trực tiếp</label>
                        <Input
                          value={supplierForm.contactName}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, contactName: e.target.value })
                          }
                          placeholder="VD: Chị Hà Anh"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-500">Số liên hệ di động trực tiếp</label>
                        <Input
                          value={supplierForm.contactPhone}
                          onChange={(e) =>
                            setSupplierForm({ ...supplierForm, contactPhone: e.target.value })
                          }
                          placeholder="VD: 0833 999 019"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-500">Email nhận đơn đặt hàng (Email order)</label>
                      <Input
                        value={supplierForm.orderEmail}
                        onChange={(e) =>
                          setSupplierForm({ ...supplierForm, orderEmail: e.target.value })
                        }
                        placeholder="VD: dathang@hoangduc.net; tender@hoangduc.net"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Thông tin ghi chú giao dịch / Thông tin Sales</label>
                      <textarea
                        value={supplierForm.notes}
                        onChange={(e) =>
                          setSupplierForm({ ...supplierForm, notes: e.target.value })
                        }
                        rows={4}
                        className="w-full bg-zinc-50 border border-zinc-200/80 rounded-none p-3 font-bold text-xs text-zinc-800 outline-none focus:ring-1 focus:ring-zinc-400"
                        placeholder="Ghi chú chi tiết về Sales, chính sách freeship, liên lạc phòng công nợ..."
                      />
                    </div>
                  </div>
                )}

                {/* PROGRESSION ACTIONS BUTTONS */}
                <div className="pt-3 border-t border-zinc-100 flex justify-between items-center">
                  <div className="flex gap-1.5">
                    {supplierModalTab !== "general" && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          if (supplierModalTab === "legal") setSupplierModalTab("general");
                          else if (supplierModalTab === "banking") setSupplierModalTab("legal");
                          else if (supplierModalTab === "transaction") setSupplierModalTab("banking");
                        }}
                        className="h-9 px-4 text-xs font-black rounded-none"
                      >
                        Quay lại
                      </Button>
                    )}
                    {supplierModalTab !== "transaction" && (
                      <Button
                        type="button"
                        onClick={() => {
                          if (supplierModalTab === "general") setSupplierModalTab("legal");
                          else if (supplierModalTab === "legal") setSupplierModalTab("banking");
                          else if (supplierModalTab === "banking") setSupplierModalTab("transaction");
                        }}
                        className="h-9 px-4 text-xs font-black bg-zinc-100 text-zinc-800 hover:bg-zinc-200 rounded-none"
                      >
                        Tiếp theo
                      </Button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsSupplierModalOpen(false)}
                      className="h-9 px-4 text-xs font-black rounded-none"
                    >
                      Hủy bỏ
                    </Button>
                    <Button
                      type="submit"
                      className="bg-tmmc-dark text-white hover:bg-tmmc-dark h-9 px-5 text-xs font-black rounded-none shadow-sm"
                    >
                      Lưu thông tin nhà cung cấp
                    </Button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 3: PO Creation */}
      <AnimatePresence>
        {isPOModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 z-50 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-4xl w-full border border-zinc-150 shadow-2xl space-y-4 my-auto"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <div className="flex items-center gap-3">
                  <Barcode className="w-5 h-5 text-tmmc-light" />
                  <div>
                    <h3 className="font-black text-zinc-950 text-base">
                      Ký kết phát hành PO mới
                    </h3>
                    <p className="text-[11px] text-zinc-500 font-bold">
                      Hệ thống tự cấp số PO và kết chuyển dữ liệu
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsPOModalOpen(false)}
                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-600 w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreatePO} className="space-y-4 text-xs font-bold text-zinc-700">
                {/* Direct PO Selector Toggle */}
                <div className="bg-tmmc-light/5 border border-indigo-150 p-3.5 rounded-none flex items-center justify-between">
                  <div>
                    <p className="text-indigo-950 font-black text-xs">Lập đơn hàng trực tiếp (Không qua đề xuất PR)?</p>
                    <p className="text-zinc-500 font-bold text-[10.5px]">Bật chế độ này nếu PO không cần tham chiếu phiếu PR liên kết</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={poForm.isDirectPo}
                      onChange={(e) => {
                        setPoForm({
                          ...poForm,
                          isDirectPo: e.target.checked,
                          prCodes: [],
                          prCode: e.target.checked ? "" : poForm.prCode,
                        });
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-tmmc-dark"></div>
                  </label>
                </div>

                {/* Create PO Tab Selector */}
                <div className="flex gap-1 border-b border-zinc-100 pb-2 overflow-x-auto text-[11px] font-black uppercase tracking-wider scrollbar-none">
                  {[
                    { key: "general", label: "Thông tin chung & PR", icon: "📋" },
                    { key: "pricing", label: "Hàng hóa & Giá trị", icon: "💰" },
                    { key: "technical", label: "Đấu thầu & Thiết bị y tế", icon: "🔬" },
                    { key: "vehicle", label: "Xe cộ & Bảo hiểm", icon: "🚑" },
                    { key: "contract", label: "Thanh toán & Giao nhận", icon: "⏱️" }
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setCreatePoTab(t.key as any)}
                      className={`px-3 py-1.5 rounded-none border transition-all shrink-0 flex items-center gap-1.5 ${
                        createPoTab === t.key
                          ? "bg-zinc-950 border-zinc-950 text-white shadow-sm"
                          : "bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
                      }`}
                    >
                      <span>{t.icon}</span> {t.label}
                    </button>
                  ))}
                </div>

                {/* Form fields based on selected tab */}
                <div className="space-y-4">
                  {createPoTab === "general" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left Column: PR Linkage (Conditional) */}
                      {!poForm.isDirectPo ? (
                        <div className="space-y-2 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                          <label className="block text-zinc-800 font-black uppercase tracking-wider">
                            Chọn các Phiếu Đề Xuất PR Liên Kết:
                          </label>
                          <div className="max-h-[220px] overflow-y-auto border border-zinc-200 rounded-none p-2 bg-white space-y-1 scrollbar-thin">
                            {proposals.filter((p) => !p.poCode || p.poCode === "-").length === 0 ? (
                              <p className="text-zinc-400 font-normal italic text-[11px] py-6 text-center">
                                Không có đề xuất PR nào chưa tạo PO.
                              </p>
                            ) : (
                              proposals
                                .filter((p) => !p.poCode || p.poCode === "-")
                                .map((p) => {
                                  const isChecked = poForm.prCodes.includes(p.code);
                                  return (
                                    <label
                                      key={p.id}
                                      className="flex items-start gap-2.5 p-2 hover:bg-zinc-50 rounded-none cursor-pointer transition-colors border border-transparent hover:border-zinc-100"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        className="mt-0.5 rounded border-zinc-300 text-tmmc-light focus:ring-tmmc-light"
                                        onChange={() => {
                                          let newCodes = [...poForm.prCodes];
                                          if (isChecked) {
                                            newCodes = newCodes.filter((c) => c !== p.code);
                                          } else {
                                            newCodes.push(p.code);
                                          }

                                          const selectedObjects = proposals.filter((prop) => newCodes.includes(prop.code));
                                          const sumCost = selectedObjects.reduce((sum, prop) => sum + prop.estimatedCost, 0);
                                          const firstSup = selectedObjects[0]?.supplierName || "";
                                          const firstCat = selectedObjects[0]?.category || "medical_supplies";
                                          const firstDeptId = selectedObjects[0]?.departmentId || poForm.departmentId;

                                          setPoForm({
                                            ...poForm,
                                            prCodes: newCodes,
                                            prCode: newCodes[0] || "",
                                            supplierName: firstSup,
                                            totalAmount: sumCost > 0 ? sumCost.toString() : "",
                                            category: firstCat,
                                            departmentId: firstDeptId,
                                            reason: selectedObjects[0]?.reason || "",
                                            proposerName: selectedObjects[0]?.proposerName || "",
                                            proposerPhone: selectedObjects[0]?.proposerPhone || "",
                                            proposalDate: selectedObjects[0]?.date || "",
                                            items: selectedObjects[0]?.items || [],
                                            itemNamePr: selectedObjects[0]?.items?.[0]?.itemName || selectedObjects[0]?.title || "",
                                            quantity: selectedObjects[0]?.items?.[0]?.quantity?.toString() || "1",
                                            unit: selectedObjects[0]?.items?.[0]?.unit || "Bộ",
                                          });
                                        }}
                                      />
                                      <div className="min-w-0">
                                        <p className="font-mono text-[11.5px] text-zinc-950 font-black">
                                          {p.code}
                                        </p>
                                        <p className="text-[10px] text-zinc-500 truncate font-normal">
                                          {p.title} ({formatVND(p.estimatedCost)})
                                        </p>
                                        <p className="text-[9px] text-zinc-400 font-bold">
                                          NCC: {p.supplierName}
                                        </p>
                                      </div>
                                    </label>
                                  );
                                })
                            )}
                          </div>
                          {poForm.prCodes.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {poForm.prCodes.map((code) => (
                                <span
                                  key={code}
                                  className="text-[10px] bg-tmmc-light/10 border border-indigo-150 text-tmmc-dark px-2 py-0.5 rounded-none font-black"
                                >
                                  {code}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3.5 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                          <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                            📝 THÔNG TIN ĐỀ XUẤT ĐẶC THÙ (NẾU CÓ)
                          </h4>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Mã Đề xuất PR thủ công (nếu có):</label>
                              <Input
                                value={poForm.prCode}
                                onChange={(e) => setPoForm({ ...poForm, prCode: e.target.value })}
                                placeholder="Ví dụ: PR/HCVN-018"
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Ngày đề xuất:</label>
                              <Input
                                type="date"
                                value={poForm.proposalDate}
                                onChange={(e) => setPoForm({ ...poForm, proposalDate: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Tháng đề xuất:</label>
                              <Input
                                value={poForm.proposalMonth}
                                onChange={(e) => setPoForm({ ...poForm, proposalMonth: e.target.value })}
                                placeholder="Ví dụ: Tháng 03"
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Ngày nhận đề xuất:</label>
                              <Input
                                type="date"
                                value={poForm.receivedDate}
                                onChange={(e) => setPoForm({ ...poForm, receivedDate: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Tên người đề xuất:</label>
                              <Input
                                value={poForm.proposerName}
                                onChange={(e) => setPoForm({ ...poForm, proposerName: e.target.value })}
                                placeholder="Họ tên người đề xuất..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Tên người duyệt đề xuất:</label>
                              <Input
                                value={poForm.approverName}
                                onChange={(e) => setPoForm({ ...poForm, approverName: e.target.value })}
                                placeholder="Người ký duyệt đề xuất..."
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Right Column: Supplier & Key Finance Info */}
                      <div className="space-y-3.5 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          📦 THÔNG TIN ĐƠN HÀNG CHỦ CHỐT
                        </h4>
                        <div className="space-y-2.5">
                          {/* Mã PO Auto-Generator */}
                          <div className="space-y-1 bg-white p-3 rounded-none border border-zinc-200/60 shadow-sm">
                            <div className="flex justify-between items-center">
                              <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">
                                Mã số đơn đặt hàng PO:
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer select-none text-[10px] text-tmmc-light font-bold">
                                <input
                                  type="checkbox"
                                  checked={autoGenPOCode}
                                  onChange={(e) => setAutoGenPOCode(e.target.checked)}
                                  className="rounded border-zinc-300 text-tmmc-light focus:ring-tmmc-light h-3 w-3"
                                />
                                <span>Tự tạo mã PO</span>
                              </label>
                            </div>
                            <div className="flex gap-1.5 mt-1">
                              {autoGenPOCode && poForm.isDirectPo && (
                                <select
                                  value={poSubsidiaryCode}
                                  onChange={(e) => setPoSubsidiaryCode(e.target.value)}
                                  className="px-2 py-1.5 rounded-none border border-zinc-200 bg-zinc-50 text-[10px] font-bold text-zinc-700 outline-none focus:border-tmmc-light shrink-0"
                                  title="Mã chi nhánh (AA)"
                                >
                                  <option value="SG">SG (Sài Gòn)</option>
                                  <option value="DN">DN (Đà Nẵng)</option>
                                  <option value="NT">NT (Nha Trang)</option>
                                  <option value="DT">DT (Đồng Tháp)</option>
                                  <option value="HQ">HQ (Tập đoàn)</option>
                                </select>
                              )}
                              <div className="flex-1">
                                <Input
                                  value={poForm.poCode}
                                  onChange={(e) => {
                                    setPoForm({ ...poForm, poCode: e.target.value });
                                    if (autoGenPOCode) setAutoGenPOCode(false);
                                  }}
                                  placeholder="VD: PO/SG-26-0001"
                                  disabled={autoGenPOCode}
                                  className={autoGenPOCode ? "bg-zinc-50 font-mono text-zinc-600 border-dashed" : "font-mono"}
                                />
                              </div>
                            </div>
                            
                            {autoGenPOCode && (
                              <div className="mt-1.5 text-[9.5px] text-zinc-500 leading-normal border-t border-zinc-100 pt-1.5">
                                {!poForm.isDirectPo ? (
                                  <span className="text-emerald-700 font-bold">
                                    ✓ Đồng bộ trực tiếp từ mã PR: <code className="font-extrabold bg-emerald-50 px-1 py-0.5 rounded font-mono">{poForm.prCodes?.[0] || poForm.prCode || "Chưa chọn PR"}</code> (thay <code className="font-mono text-[9px]">PR/</code> bằng <code className="font-mono text-[9px]">PO/</code>)
                                  </span>
                                ) : (
                                  <span>
                                    • Định dạng direct PO: <code className="font-mono text-tmmc-light">PO/[P]/[AA]-[YY]-[XXXX]</code>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label>Tên nhà cung cấp chính thức ký PO:</label>
                            <Input
                              value={poForm.supplierName}
                              onChange={(e) => setPoForm({ ...poForm, supplierName: e.target.value })}
                              placeholder="NCC cung ứng dịch vụ hoặc chọn từ danh sách..."
                            />
                            {/* Autocomplete suggestion helper */}
                            {suppliers.filter(s => s.name.toLowerCase().includes(poForm.supplierName.toLowerCase()) && poForm.supplierName.length > 1).length > 0 && (
                              <div className="bg-white border border-zinc-200 rounded-none max-h-24 overflow-y-auto mt-1 p-1 space-y-0.5">
                                {suppliers
                                  .filter(s => s.name.toLowerCase().includes(poForm.supplierName.toLowerCase()))
                                  .slice(0, 3)
                                  .map(s => (
                                    <button
                                      key={s.id}
                                      type="button"
                                      onClick={() => setPoForm({ ...poForm, supplierName: s.name, group: s.group })}
                                      className="w-full text-left p-1.5 hover:bg-zinc-50 rounded-none text-[10.5px] font-bold text-zinc-700"
                                    >
                                      💡 {s.name} ({s.taxCode})
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Tổng kinh phí PO (VNĐ):</label>
                              <Input
                                type="number"
                                value={poForm.totalAmount}
                                onChange={(e) => setPoForm({ ...poForm, totalAmount: e.target.value })}
                                placeholder="Giá trị PO thực tế..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Hạng mục:</label>
                              <select
                                className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                                value={poForm.category}
                                onChange={(e) => setPoForm({ ...poForm, category: e.target.value })}
                              >
                                <option value="medical_supplies">Vật tư y tế</option>
                                <option value="office_supplies">Hành chính - Văn phòng</option>
                                <option value="it_equipment">Trang thiết bị CNTT</option>
                                <option value="others">Sửa chữa - Hạng mục khác</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label>Phòng ban nhận bàn giao:</label>
                              <select
                                className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                                value={poForm.departmentId}
                                onChange={(e) => setPoForm({ ...poForm, departmentId: e.target.value })}
                              >
                                {getHierarchicalDepartments(departments).map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label>Ngày cần hàng:</label>
                              <Input
                                type="date"
                                value={poForm.neededDate}
                                onChange={(e) => setPoForm({ ...poForm, neededDate: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Nhóm hàng:</label>
                              <Input
                                value={poForm.group}
                                onChange={(e) => setPoForm({ ...poForm, group: e.target.value })}
                                placeholder="Ví dụ: Thiết bị, Vật tư y tế..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Chi tiết nhóm hàng:</label>
                              <Input
                                value={poForm.detailGroup}
                                onChange={(e) => setPoForm({ ...poForm, detailGroup: e.target.value })}
                                placeholder="Ví dụ: Máy xét nghiệm, sinh phẩm..."
                              />
                            </div>
                          </div>
                          
                          <div className="space-y-1">
                            <label>Lý do mua hàng:</label>
                            <textarea
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold focus:ring-1 focus:ring-zinc-400 outline-none"
                              value={poForm.reason}
                              onChange={(e) => setPoForm({ ...poForm, reason: e.target.value })}
                              placeholder="Nêu rõ lý do hoặc mục đích mua sắm..."
                              rows={2}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {createPoTab === "pricing" && (
                    <div className="space-y-4 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                        🛍️ CHI TIẾT SẢN PHẨM & CẤU TRÚC GIÁ TÀI CHÍNH
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <label>Tên hàng hóa dịch vụ theo PR:</label>
                            <Input
                              value={poForm.itemNamePr}
                              onChange={(e) => setPoForm({ ...poForm, itemNamePr: e.target.value })}
                              placeholder="Tên gốc trên phiếu yêu cầu..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Tên hàng hóa dịch vụ theo Hóa Đơn:</label>
                            <Input
                              value={poForm.itemNameInvoice}
                              onChange={(e) => setPoForm({ ...poForm, itemNameInvoice: e.target.value })}
                              placeholder="Tên chính xác xuất hóa đơn..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Quy cách / Thông số kỹ thuật:</label>
                            <Input
                              value={poForm.spec}
                              onChange={(e) => setPoForm({ ...poForm, spec: e.target.value })}
                              placeholder="Ví dụ: Hộp 100 cái, Thép không gỉ..."
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Hãng sản xuất:</label>
                              <Input
                                value={poForm.manufacturer}
                                onChange={(e) => setPoForm({ ...poForm, manufacturer: e.target.value })}
                                placeholder="Roche, Abbot, Omron..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Nước sản xuất:</label>
                              <Input
                                value={poForm.country}
                                onChange={(e) => setPoForm({ ...poForm, country: e.target.value })}
                                placeholder="Đức, Mỹ, Nhật Bản..."
                              />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label>Đơn vị tính:</label>
                              <Input
                                value={poForm.unit}
                                onChange={(e) => setPoForm({ ...poForm, unit: e.target.value })}
                                placeholder="Cái, Bộ, Bình..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Số lượng:</label>
                              <Input
                                type="number"
                                value={poForm.quantity}
                                onChange={(e) => {
                                  const qty = e.target.value;
                                  const uPrice = poForm.unitPrice;
                                  const sub = qty && uPrice ? Number(qty) * Number(uPrice) : 0;
                                  setPoForm({
                                    ...poForm,
                                    quantity: qty,
                                    subtotal: sub ? sub.toString() : poForm.subtotal
                                  });
                                }}
                                placeholder="10"
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Đơn giá (chưa VAT):</label>
                              <Input
                                type="number"
                                value={poForm.unitPrice}
                                onChange={(e) => {
                                  const uPrice = e.target.value;
                                  const qty = poForm.quantity;
                                  const sub = qty && uPrice ? Number(qty) * Number(uPrice) : 0;
                                  setPoForm({
                                    ...poForm,
                                    unitPrice: uPrice,
                                    subtotal: sub ? sub.toString() : poForm.subtotal
                                  });
                                }}
                                placeholder="VNĐ"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label>Thành tiền (chưa VAT):</label>
                              <Input
                                type="number"
                                value={poForm.subtotal}
                                onChange={(e) => setPoForm({ ...poForm, subtotal: e.target.value })}
                                placeholder="Tự động tính hoặc điền..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Thuế suất VAT:</label>
                              <Input
                                value={poForm.vatRate}
                                onChange={(e) => setPoForm({ ...poForm, vatRate: e.target.value })}
                                placeholder="VD: 5%, 8%, 10%..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Tiền thuế VAT:</label>
                              <Input
                                type="number"
                                value={poForm.vatAmount}
                                onChange={(e) => setPoForm({ ...poForm, vatAmount: e.target.value })}
                                placeholder="VNĐ"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Số hóa đơn đỏ (nếu có):</label>
                              <Input
                                value={poForm.invoiceNo}
                                onChange={(e) => setPoForm({ ...poForm, invoiceNo: e.target.value })}
                                placeholder="Số hóa đơn GTGT..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Ngày xuất hóa đơn:</label>
                              <Input
                                type="date"
                                value={poForm.invoiceDate}
                                onChange={(e) => setPoForm({ ...poForm, invoiceDate: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1 col-span-2">
                              <label>Hạn sử dụng sản phẩm (Expiry Date):</label>
                              <Input
                                type="date"
                                value={poForm.expiryDate}
                                onChange={(e) => setPoForm({ ...poForm, expiryDate: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {createPoTab === "technical" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: Tender */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          ⚖️ ĐẤU THẦU & QUYẾT ĐỊNH
                        </h4>
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <label>Đơn vị trúng thầu:</label>
                            <Input
                              value={poForm.tenderWinner}
                              onChange={(e) => setPoForm({ ...poForm, tenderWinner: e.target.value })}
                              placeholder="Đơn vị trúng thầu chính thức..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Số quyết định trúng thầu:</label>
                            <Input
                              value={poForm.tenderDecisionNo}
                              onChange={(e) => setPoForm({ ...poForm, tenderDecisionNo: e.target.value })}
                              placeholder="Số QĐ..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Thời hạn hiệu lực thầu:</label>
                            <Input
                              value={poForm.tenderValidity}
                              onChange={(e) => setPoForm({ ...poForm, tenderValidity: e.target.value })}
                              placeholder="Ví dụ: 12 tháng kể từ ngày ký"
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Số ĐKKD / Giấy phép lưu hành thiết bị:</label>
                            <Input
                              value={poForm.licenseNo}
                              onChange={(e) => setPoForm({ ...poForm, licenseNo: e.target.value })}
                              placeholder="Số giấy đăng ký lưu hành..."
                            />
                          </div>
                        </div>
                      </div>

                      {/* Right: Technical Eq Details */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          🔬 THIẾT BỊ Y TẾ & BẢO HÀNH CHUYÊN SÂU
                        </h4>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="col-span-2">
                            <span className="text-zinc-500 text-[10.5px] block mb-1">Cấu hình máy:</span>
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Model / Nhãn hiệu thiết bị:</label>
                            <Input
                              value={poForm.equipmentModel}
                              onChange={(e) => setPoForm({ ...poForm, equipmentModel: e.target.value })}
                              placeholder="Model chính xác..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Hãng sản xuất:</label>
                            <Input
                              value={poForm.equipmentManufacturer}
                              onChange={(e) => setPoForm({ ...poForm, equipmentManufacturer: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Nước sản xuất:</label>
                            <Input
                              value={poForm.equipmentCountry}
                              onChange={(e) => setPoForm({ ...poForm, equipmentCountry: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Năm sản xuất:</label>
                            <Input
                              value={poForm.equipmentYear}
                              onChange={(e) => setPoForm({ ...poForm, equipmentYear: e.target.value })}
                              placeholder="2025"
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Số S/N (Serial No):</label>
                            <Input
                              value={poForm.serialNo}
                              onChange={(e) => setPoForm({ ...poForm, serialNo: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày lắp đặt:</label>
                            <Input
                              type="date"
                              value={poForm.installationDate}
                              onChange={(e) => setPoForm({ ...poForm, installationDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày nghiệm thu:</label>
                            <Input
                              type="date"
                              value={poForm.acceptanceDate}
                              onChange={(e) => setPoForm({ ...poForm, acceptanceDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Thời gian bảo hành:</label>
                            <Input
                              value={poForm.warrantyPeriod}
                              onChange={(e) => setPoForm({ ...poForm, warrantyPeriod: e.target.value })}
                              placeholder="VD: 24 tháng"
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày hết hạn bảo hành:</label>
                            <Input
                              type="date"
                              value={poForm.warrantyExpiryDate}
                              onChange={(e) => setPoForm({ ...poForm, warrantyExpiryDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Vị trí lắp đặt / Phòng lắp đặt:</label>
                            <Input
                              value={poForm.installationLocation}
                              onChange={(e) => setPoForm({ ...poForm, installationLocation: e.target.value })}
                              placeholder="VD: Phòng mổ 3, Khoa chẩn đoán hình ảnh..."
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Tần suất bảo trì bảo dưỡng định kỳ:</label>
                            <Input
                              value={poForm.maintenanceFrequency}
                              onChange={(e) => setPoForm({ ...poForm, maintenanceFrequency: e.target.value })}
                              placeholder="VD: 6 tháng/lần"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {createPoTab === "vehicle" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: Vehicle */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          🚗 XE CƠ GIỚI & XE CỨU THƯƠNG
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label>Biển kiểm soát xe:</label>
                            <Input
                              value={poForm.licensePlate}
                              onChange={(e) => setPoForm({ ...poForm, licensePlate: e.target.value })}
                              placeholder="VD: 51B-12345"
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Nhóm / Loại xe:</label>
                            <Input
                              value={poForm.vehicleType}
                              onChange={(e) => setPoForm({ ...poForm, vehicleType: e.target.value })}
                              placeholder="VD: Xe cứu thương, Xe chở khách..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Mẫu xe (Model):</label>
                            <Input
                              value={poForm.vehicleModel}
                              onChange={(e) => setPoForm({ ...poForm, vehicleModel: e.target.value })}
                              placeholder="VD: Toyota Hiace"
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Số chỗ ngồi / Tải trọng:</label>
                            <Input
                              value={poForm.vehicleCapacity}
                              onChange={(e) => setPoForm({ ...poForm, vehicleCapacity: e.target.value })}
                              placeholder="VD: 9 chỗ"
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Số khung:</label>
                            <Input
                              value={poForm.chassisNo}
                              onChange={(e) => setPoForm({ ...poForm, chassisNo: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Số máy:</label>
                            <Input
                              value={poForm.engineNo}
                              onChange={(e) => setPoForm({ ...poForm, engineNo: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Giá trị xe thị trường:</label>
                            <Input
                              type="number"
                              value={poForm.vehicleValue}
                              onChange={(e) => setPoForm({ ...poForm, vehicleValue: e.target.value })}
                              placeholder="VNĐ"
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Mã GTX:</label>
                            <Input
                              value={poForm.gtx}
                              onChange={(e) => setPoForm({ ...poForm, gtx: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Right: Insurance */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          🛡️ BẢO HIỂM THIỆT HẠI & TAI NẠN XE
                        </h4>
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label>Số Giấy chứng nhận bảo hiểm:</label>
                            <Input
                              value={poForm.insuranceNo}
                              onChange={(e) => setPoForm({ ...poForm, insuranceNo: e.target.value })}
                              placeholder="Mã số bảo hiểm..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày cấp bảo hiểm:</label>
                            <Input
                              type="date"
                              value={poForm.issueDate}
                              onChange={(e) => setPoForm({ ...poForm, issueDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Mã TGBH:</label>
                            <Input
                              value={poForm.tgbhCode}
                              onChange={(e) => setPoForm({ ...poForm, tgbhCode: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {createPoTab === "contract" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: Contract Terms */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          ✍️ HỢP ĐỒNG & THANH TOÁN
                        </h4>
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Thời hạn hợp đồng (Tháng):</label>
                              <Input
                                value={poForm.contractTerm}
                                onChange={(e) => setPoForm({ ...poForm, contractTerm: e.target.value })}
                                placeholder="12 tháng"
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Thời hạn thanh toán (Tháng):</label>
                              <Input
                                value={poForm.paymentTerm}
                                onChange={(e) => setPoForm({ ...poForm, paymentTerm: e.target.value })}
                                placeholder="1 tháng sau giao hàng"
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <label>Phương thức thanh toán:</label>
                            <select
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                              value={poForm.paymentMethod}
                              onChange={(e) => setPoForm({ ...poForm, paymentMethod: e.target.value })}
                            >
                              <option value="Chuyển khoản ngân hàng">Chuyển khoản ngân hàng</option>
                              <option value="Tiền mặt">Tiền mặt</option>
                              <option value="L/C thư tín dụng">L/C thư tín dụng</option>
                              <option value="Khác">Phương thức khác</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label>Chi tiết điều kiện thanh toán:</label>
                            <textarea
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold focus:ring-1 focus:ring-zinc-400 outline-none"
                              value={poForm.paymentConditions}
                              onChange={(e) => setPoForm({ ...poForm, paymentConditions: e.target.value })}
                              placeholder="Ví dụ: Đặt cọc 30% khi ký hợp đồng, 70% còn lại thanh toán sau nghiệm thu trong vòng 30 ngày..."
                              rows={3}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Right: Delivery Terms */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          📦 TIẾN ĐỘ THỰC HIỆN ĐƠN HÀNG (DELIVERY)
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1 col-span-2">
                            <label>Ngày đặt hàng chính thức:</label>
                            <Input
                              type="date"
                              value={poForm.orderDate}
                              onChange={(e) => setPoForm({ ...poForm, orderDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Tiến độ mua sắm thực tế:</label>
                            <Input
                              value={poForm.procurementProgress}
                              onChange={(e) => setPoForm({ ...poForm, procurementProgress: e.target.value })}
                              placeholder="Đang liên hệ xưởng, đang vận chuyển..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày giao hàng dự kiến:</label>
                            <Input
                              type="date"
                              value={poForm.expectedCompletionDate}
                              onChange={(e) => setPoForm({ ...poForm, expectedCompletionDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày giao hàng thực tế:</label>
                            <Input
                              type="date"
                              value={poForm.deliveryDate}
                              onChange={(e) => setPoForm({ ...poForm, deliveryDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Chứng từ bàn giao đính kèm:</label>
                            <Input
                              value={poForm.attachedDocs}
                              onChange={(e) => setPoForm({ ...poForm, attachedDocs: e.target.value })}
                              placeholder="BBBG, CO/CQ, Hóa đơn VAT..."
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-zinc-100 pt-3 flex items-center justify-between">
                  <div className="flex gap-1">
                    {createPoTab !== "general" && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          if (createPoTab === "pricing") setCreatePoTab("general");
                          else if (createPoTab === "technical") setCreatePoTab("pricing");
                          else if (createPoTab === "vehicle") setCreatePoTab("technical");
                          else if (createPoTab === "contract") setCreatePoTab("vehicle");
                        }}
                        className="h-9 px-4 text-xs font-black rounded-none"
                      >
                        Quay lại
                      </Button>
                    )}
                    {createPoTab !== "contract" && (
                      <Button
                        type="button"
                        onClick={() => {
                          if (createPoTab === "general") setCreatePoTab("pricing");
                          else if (createPoTab === "pricing") setCreatePoTab("technical");
                          else if (createPoTab === "technical") setCreatePoTab("vehicle");
                          else if (createPoTab === "vehicle") setCreatePoTab("contract");
                        }}
                        className="h-9 px-4 text-xs font-black bg-zinc-100 text-zinc-800 hover:bg-zinc-200 rounded-none"
                      >
                        Tiếp tục
                      </Button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      onClick={() => setIsPOModalOpen(false)}
                      variant="outline"
                      className="h-9 px-4 text-xs font-black rounded-none"
                    >
                      Hủy bỏ
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      className="h-9 px-5 text-xs font-black bg-tmmc-dark hover:bg-tmmc-dark rounded-none text-white shadow-sm"
                    >
                      Ký duyệt & Ban hành PO
                    </Button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 4: Payment Creation */}
      <AnimatePresence>
        {isPaymentModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 z-50 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-2xl w-full border border-zinc-150 shadow-2xl space-y-4 my-auto"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-tmmc-light" /> Tạo lập Hồ Sơ
                  Đề Nghị Thanh Toán (TMMC Standard)
                </h3>
                <button
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              <form
                onSubmit={handleCreatePayment}
                className="space-y-4 text-xs font-bold text-zinc-700"
              >
                <div className="grid grid-cols-2 gap-4">
                  {/* Left Column */}
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label>Mã Đơn Đặt Hàng PO Liên Quan:</label>
                      <select
                        className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 font-bold"
                        value={paymentForm.poCode}
                        onChange={(e) => {
                          const matchedPO = pos.find(
                            (p) => p.poCode === e.target.value,
                          );
                          if (matchedPO) {
                            const matchedSup = suppliers.find(
                              (s) => s.name === matchedPO.supplierName,
                            );
                            setPaymentForm({
                              ...paymentForm,
                              poCode: matchedPO.poCode,
                              supplierName: matchedPO.supplierName,
                              amount: matchedPO.totalAmount.toString(),
                              paymentPurpose: `Thanh toán đơn hàng ${matchedPO.poCode} - ${matchedPO.supplierName}`,
                              beneficiaryName: matchedSup?.beneficiaryName || matchedPO.supplierName,
                              beneficiaryAccount: matchedSup?.bankAccount || "",
                              beneficiaryBank: matchedSup?.bankName || "",
                            });
                          } else {
                            setPaymentForm({
                              ...paymentForm,
                              poCode: e.target.value,
                            });
                          }
                        }}
                      >
                        <option value="">
                          -- Chọn đơn hàng PO cần giải chi --
                        </option>
                        {pos.map((item) => (
                          <option key={item.id} value={item.poCode}>
                            {item.poCode} - {item.supplierName} ({formatVND(item.totalAmount)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label>Nhà đối tác giải ngân:</label>
                      <Input
                        value={paymentForm.supplierName}
                        disabled
                        placeholder="Hệ thống tự điền dựa trên đơn PO"
                      />
                    </div>

                    <div className="space-y-1">
                      <label>Người đề nghị lập phiếu:</label>
                      <Input
                        value={paymentForm.proposerName}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            proposerName: e.target.value,
                          })
                        }
                        placeholder="Nhập họ tên người đề nghị..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label>Khoa phòng đề xuất:</label>
                      <select
                        className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 font-bold"
                        value={paymentForm.departmentName}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            departmentName: e.target.value,
                          })
                        }
                      >
                        {getHierarchicalDepartments(departments).map((opt) => (
                          <option key={opt.value} value={opt.nameOnly}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label>Số tiền thanh toán (VNĐ):</label>
                      <Input
                        type="number"
                        value={paymentForm.amount}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            amount: e.target.value,
                          })
                        }
                        placeholder="VD: 45000000"
                      />
                    </div>

                    <div className="space-y-1">
                      <label>Số tiền tạm ứng nếu có (VNĐ):</label>
                      <Input
                        type="number"
                        value={paymentForm.advanceAmount}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            advanceAmount: e.target.value,
                          })
                        }
                        placeholder="VD: 0"
                      />
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label>Hình thức thanh toán:</label>
                      <select
                        className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 font-bold"
                        value={paymentForm.paymentMethod}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            paymentMethod: e.target.value as any,
                          })
                        }
                      >
                        <option value="transfer">Chuyển khoản</option>
                        <option value="cash">Tiền mặt</option>
                        <option value="refund">Hoàn tạm ứng</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label>Người thụ hưởng:</label>
                      <Input
                        value={paymentForm.beneficiaryName}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            beneficiaryName: e.target.value,
                          })
                        }
                        placeholder="Tên đối tác hoặc cá nhân nhận tiền..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label>Số tài khoản thụ hưởng:</label>
                      <Input
                        value={paymentForm.beneficiaryAccount}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            beneficiaryAccount: e.target.value,
                          })
                        }
                        placeholder="Số tài khoản ngân hàng..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label>Ngân hàng:</label>
                      <Input
                        value={paymentForm.beneficiaryBank}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            beneficiaryBank: e.target.value,
                          })
                        }
                        placeholder="Tên ngân hàng và chi nhánh..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label>Chứng từ đính kèm theo:</label>
                      <Input
                        value={paymentForm.attachedDocs}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            attachedDocs: e.target.value,
                          })
                        }
                        placeholder="VD: Hóa đơn tài chính, Biên bản bàn giao..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label>Thời gian thanh toán:</label>
                      <Input
                        value={paymentForm.paymentDate}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            paymentDate: e.target.value,
                          })
                        }
                        placeholder="VD: 26/06/2026 hoặc Đợt 1"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label>Nội dung lý do đề xuất thanh toán chi phí:</label>
                  <textarea
                    rows={2}
                    className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 focus:outline-none"
                    value={paymentForm.paymentPurpose}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        paymentPurpose: e.target.value,
                      })
                    }
                    placeholder="VD: Đề nghị được thanh toán chi phí vật tư y tế tiêu hao thuộc gói thầu tháng 6..."
                  />
                </div>

                <div className="space-y-1">
                  <label>Ý kiến của kiểm soát viên / Ghi chú thêm:</label>
                  <textarea
                    rows={1.5}
                    className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 focus:outline-none"
                    value={paymentForm.notes}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, notes: e.target.value })
                    }
                    placeholder="VD: Hồ sơ đã được đối soát đầy đủ chứng chỉ chất lượng CO-CQ..."
                  />
                </div>

                <div className="pt-3 flex gap-2.5 border-t border-zinc-100">
                  <Button
                    type="button"
                    onClick={() => setIsPaymentModalOpen(false)}
                    variant="default"
                    className="flex-1"
                  >
                    Hủy bỏ
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1 bg-tmmc-dark hover:bg-tmmc-dark text-white font-extrabold"
                  >
                    Xác nhận & Lưu trữ
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 5: Edit Supplier */}
      <AnimatePresence>
        {isEditSupplierModalOpen && editingSupplier && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 z-50 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-2xl w-full border border-zinc-150 shadow-2xl space-y-4 my-auto"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <div className="space-y-0.5">
                  <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5">
                    <User className="w-4 h-4 text-tmmc-light" /> Cập nhật đối tác cung ứng
                  </h3>
                  <p className="text-[10px] text-zinc-500 font-bold">Mã đối tác: {editingSupplier.id}</p>
                </div>
                <button
                  onClick={() => {
                    setIsEditSupplierModalOpen(false);
                    setEditingSupplier(null);
                  }}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              {/* Sub-tabs for form sections */}
              <div className="flex border-b border-zinc-100 pb-1.5 overflow-x-auto gap-1">
                <button
                  type="button"
                  onClick={() => setSupplierModalTab("general")}
                  className={`px-3 py-1.5 rounded-none text-xs font-bold whitespace-nowrap transition-all ${
                    supplierModalTab === "general"
                      ? "bg-tmmc-light/10 text-tmmc-light"
                      : "text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  1. Thông tin chung
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierModalTab("legal")}
                  className={`px-3 py-1.5 rounded-none text-xs font-bold whitespace-nowrap transition-all ${
                    supplierModalTab === "legal"
                      ? "bg-tmmc-light/10 text-tmmc-light"
                      : "text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  2. Pháp lý & Đại diện
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierModalTab("banking")}
                  className={`px-3 py-1.5 rounded-none text-xs font-bold whitespace-nowrap transition-all ${
                    supplierModalTab === "banking"
                      ? "bg-tmmc-light/10 text-tmmc-light"
                      : "text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  3. Ngân hàng thụ hưởng
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierModalTab("transaction")}
                  className={`px-3 py-1.5 rounded-none text-xs font-bold whitespace-nowrap transition-all ${
                    supplierModalTab === "transaction"
                      ? "bg-tmmc-light/10 text-tmmc-light"
                      : "text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  4. Liên hệ & Đặt hàng
                </button>
              </div>

              <form
                onSubmit={handleUpdateSupplier}
                className="space-y-4 text-xs font-bold text-zinc-700"
              >
                {/* GENERAL INFO TAB */}
                {supplierModalTab === "general" && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-500">Tên công ty / Nhà cung cấp chính thức <span className="text-rose-500">*</span></label>
                        <Input
                          value={editingSupplier.name}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, name: e.target.value })
                          }
                          placeholder="Tên nhà cung cấp chính thức..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-500">Viết tắt tên CT (Shortname)</label>
                        <Input
                          value={editingSupplier.shortName || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, shortName: e.target.value })
                          }
                          placeholder="Tên viết tắt..."
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-500">Mã số thuế <span className="text-rose-500">*</span></label>
                        <Input
                          value={editingSupplier.taxCode}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, taxCode: e.target.value })
                          }
                          placeholder="Mã số thuế doanh nghiệp..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-500">Nhóm hàng / Lĩnh vực chủ đạo</label>
                        <select
                          value={editingSupplier.group}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, group: e.target.value })
                          }
                          className="w-full h-9 bg-zinc-50 border border-zinc-200/80 rounded-none px-3 font-bold text-xs text-zinc-800 outline-none focus:ring-1 focus:ring-zinc-400"
                        >
                          <option value="">-- Chọn lĩnh vực --</option>
                          {dynamicCategories.map((label) => (
                            <option key={label} value={label}>{label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Dịch vụ cung cấp cụ thể</label>
                      <Input
                        value={editingSupplier.serviceProvided || ""}
                        onChange={(e) =>
                          setEditingSupplier({ ...editingSupplier, serviceProvided: e.target.value })
                        }
                        placeholder="Dịch vụ cung cấp cụ thể..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Địa chỉ đăng ký kinh doanh</label>
                      <Input
                        value={editingSupplier.address}
                        onChange={(e) =>
                          setEditingSupplier({ ...editingSupplier, address: e.target.value })
                        }
                        placeholder="Địa chỉ hóa đơn đỏ..."
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-500">Trạng thái hợp tác</label>
                        <select
                          className="w-full h-9 bg-zinc-50 border border-zinc-200 rounded-none px-3 font-bold text-xs"
                          value={editingSupplier.status}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, status: e.target.value as any })
                          }
                        >
                          <option value="active">Đang hoạt động</option>
                          <option value="inactive">Tạm ngưng hợp tác</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-500">Xếp hạng uy tín (1-5 Sao)</label>
                        <select
                          className="w-full h-9 bg-zinc-50 border border-zinc-200 rounded-none px-3 font-bold text-xs"
                          value={editingSupplier.rating}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, rating: Number(e.target.value) })
                          }
                        >
                          <option value="5">⭐⭐⭐⭐⭐ (Xuất sắc)</option>
                          <option value="4">⭐⭐⭐⭐ (Tốt)</option>
                          <option value="3">⭐⭐⭐ (Bình thường)</option>
                          <option value="2">⭐⭐ (Trung bình)</option>
                          <option value="1">⭐ (Kém)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* LEGAL & REPRESENTATIVE TAB */}
                {supplierModalTab === "legal" && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-400">Người đại diện pháp luật (Đại diện bởi)</label>
                        <Input
                          value={editingSupplier.representative || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, representative: e.target.value })
                          }
                          placeholder="Người đại diện pháp lý..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-400">Chức vụ đại diện</label>
                        <Input
                          value={editingSupplier.position || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, position: e.target.value })
                          }
                          placeholder="Chức danh..."
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Thông tin Giấy ủy quyền (Nếu có ký thay)</label>
                      <Input
                        value={editingSupplier.authorizationLetter || ""}
                        onChange={(e) =>
                          setEditingSupplier({ ...editingSupplier, authorizationLetter: e.target.value })
                        }
                        placeholder="Số quyết định hoặc giấy ủy quyền..."
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-400">ĐT liên hệ công ty</label>
                        <Input
                          value={editingSupplier.phone}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, phone: e.target.value })
                          }
                          placeholder="Số điện thoại tổng..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-400">Email công ty (Hành chính / Thầu)</label>
                        <Input
                          value={editingSupplier.email}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, email: e.target.value })
                          }
                          placeholder="Email tổng..."
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-400">Trang thông tin Website</label>
                        <Input
                          value={editingSupplier.website || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, website: e.target.value })
                          }
                          placeholder="VD: www.hoangduc.net"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-400">Số Fax công ty</label>
                        <Input
                          value={editingSupplier.fax || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, fax: e.target.value })
                          }
                          placeholder="Số Fax..."
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* BANKING TAB */}
                {supplierModalTab === "banking" && (
                  <div className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-zinc-500">Tên người thụ hưởng chuyển khoản</label>
                      <Input
                        value={editingSupplier.beneficiaryName || ""}
                        onChange={(e) =>
                          setEditingSupplier({ ...editingSupplier, beneficiaryName: e.target.value })
                        }
                        placeholder="Tên đơn vị thụ hưởng thầu..."
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-550">Số tài khoản ngân hàng</label>
                        <Input
                          value={editingSupplier.bankAccount || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, bankAccount: e.target.value })
                          }
                          placeholder="Số TK ngân hàng..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-400">Tỉnh/Thành Phố của Ngân hàng</label>
                        <Input
                          value={editingSupplier.city || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, city: e.target.value })
                          }
                          placeholder="Tỉnh thành đặt CN..."
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-500">Ngân hàng giao dịch chính</label>
                      <Input
                        value={editingSupplier.bankName || ""}
                        onChange={(e) =>
                          setEditingSupplier({ ...editingSupplier, bankName: e.target.value })
                        }
                        placeholder="Tên đầy đủ của ngân hàng..."
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-[10px] text-zinc-400 uppercase tracking-widest block">Viết tắt NH:</label>
                        <Input
                          value={editingSupplier.bankAbbreviation || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, bankAbbreviation: e.target.value })
                          }
                          placeholder="Techcombank..."
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block select-none">Chi nhánh</label>
                        <Input
                          value={editingSupplier.bankBranch || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, bankBranch: e.target.value })
                          }
                          placeholder="Chi nhánh ngân hàng..."
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Phòng giao dịch (PGD)</label>
                      <Input
                        value={editingSupplier.pgd || ""}
                        onChange={(e) =>
                          setEditingSupplier({ ...editingSupplier, pgd: e.target.value })
                        }
                        placeholder="Phòng giao dịch chi tiết..."
                      />
                    </div>
                  </div>
                )}

                {/* TRANSACTIONS & DETAILS TAB */}
                {supplierModalTab === "transaction" && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-zinc-500">Người liên hệ trực tiếp</label>
                        <Input
                          value={editingSupplier.contactName}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, contactName: e.target.value })
                          }
                          placeholder="Người đại diện liên hệ thầu/order..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-zinc-500">Số liên hệ di động trực tiếp</label>
                        <Input
                          value={editingSupplier.contactPhone || ""}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, contactPhone: e.target.value })
                          }
                          placeholder="SĐT di động trực tiếp..."
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-500">Email nhận đơn đặt hàng (Email order)</label>
                      <Input
                        value={editingSupplier.orderEmail || ""}
                        onChange={(e) =>
                          setEditingSupplier({ ...editingSupplier, orderEmail: e.target.value })
                        }
                        placeholder="Email nhận file đơn đặt hàng PO..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-zinc-400">Thông tin ghi chú giao dịch / Thông tin Sales</label>
                      <textarea
                        value={editingSupplier.notes || ""}
                        onChange={(e) =>
                          setEditingSupplier({ ...editingSupplier, notes: e.target.value })
                        }
                        rows={4}
                        className="w-full bg-zinc-50 border border-zinc-200/80 rounded-none p-3 font-bold text-xs text-zinc-800 outline-none focus:ring-1 focus:ring-zinc-400"
                        placeholder="Ghi chú về chiết khấu, chính sách công nợ..."
                      />
                    </div>
                  </div>
                )}

                {/* PROGRESSION ACTIONS BUTTONS */}
                <div className="pt-3 border-t border-zinc-100 flex justify-between items-center">
                  <div className="flex gap-1.5">
                    {supplierModalTab !== "general" && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          if (supplierModalTab === "legal") setSupplierModalTab("general");
                          else if (supplierModalTab === "banking") setSupplierModalTab("legal");
                          else if (supplierModalTab === "transaction") setSupplierModalTab("banking");
                        }}
                        className="h-9 px-4 text-xs font-black rounded-none"
                      >
                        Quay lại
                      </Button>
                    )}
                    {supplierModalTab !== "transaction" && (
                      <Button
                        type="button"
                        onClick={() => {
                          if (supplierModalTab === "general") setSupplierModalTab("legal");
                          else if (supplierModalTab === "legal") setSupplierModalTab("banking");
                          else if (supplierModalTab === "banking") setSupplierModalTab("transaction");
                        }}
                        className="h-9 px-4 text-xs font-black bg-zinc-100 text-zinc-800 hover:bg-zinc-200 rounded-none"
                      >
                        Tiếp theo
                      </Button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setIsEditSupplierModalOpen(false);
                        setEditingSupplier(null);
                      }}
                      className="h-9 px-4 text-xs font-black rounded-none"
                    >
                      Hủy bỏ
                    </Button>
                    <Button
                      type="submit"
                      className="bg-tmmc-dark text-white hover:bg-tmmc-dark h-9 px-5 text-xs font-black rounded-none shadow-sm"
                    >
                      Lưu thay đổi
                    </Button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Detailed Supplier Viewer */}
      <AnimatePresence>
        {selectedDetailSupplier && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-3xl w-full border border-zinc-150 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-start border-b border-zinc-100 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] bg-tmmc-light/10 border border-indigo-150 text-tmmc-dark px-2 py-0.5 rounded-none font-black">
                      MÃ: {selectedDetailSupplier.id}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-none font-black ${
                      selectedDetailSupplier.status === "active"
                        ? "bg-emerald-50 border border-emerald-150 text-emerald-700"
                        : "bg-rose-50 border border-rose-150 text-rose-700"
                    }`}>
                      {selectedDetailSupplier.status === "active" ? "Đang hoạt động" : "Tạm ngưng"}
                    </span>
                  </div>
                  <h3 className="font-black text-zinc-950 text-base md:text-lg">
                    {selectedDetailSupplier.name}
                  </h3>
                  {selectedDetailSupplier.shortName && (
                    <p className="text-xs text-zinc-500 font-bold">
                      Tên viết tắt: {selectedDetailSupplier.shortName}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setSelectedDetailSupplier(null)}
                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-600 w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              {/* Grid content for all 25 fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-zinc-800">
                {/* Section 1: Thông tin pháp nhân & General */}
                <div className="space-y-4 bg-zinc-50/50 border border-zinc-100 p-4.5 rounded-none">
                  <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light">
                    📂 THÔNG TIN DOANH NGHIỆP
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5">
                    <div>
                      <span className="text-zinc-400 font-bold block">Tên pháp nhân đầy đủ:</span>
                      <span className="font-black text-zinc-900">{selectedDetailSupplier.name}</span>
                    </div>
                    {selectedDetailSupplier.shortName && (
                      <div>
                        <span className="text-zinc-400 font-bold block">Tên viết tắt (Shortname):</span>
                        <span className="font-black text-zinc-900">{selectedDetailSupplier.shortName}</span>
                      </div>
                    )}
                    <div>
                      <span className="text-zinc-400 font-bold block">Mã số thuế:</span>
                      <span className="font-black text-zinc-900 font-mono text-[12.5px]">{selectedDetailSupplier.taxCode}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Nhóm hàng / Lĩnh vực cung ứng:</span>
                      <span className={`font-black px-2 py-0.5 border rounded-none inline-block mt-0.5 ${getCategoryBadgeStyle(selectedDetailSupplier.group)}`}>
                        {getCategoryLabel(selectedDetailSupplier.group)}
                      </span>
                    </div>
                    {selectedDetailSupplier.serviceProvided && (
                      <div>
                        <span className="text-zinc-400 font-bold block">Dịch vụ cung cấp cụ thể:</span>
                        <span className="font-black text-zinc-900">{selectedDetailSupplier.serviceProvided}</span>
                      </div>
                    )}
                    <div>
                      <span className="text-zinc-400 font-bold block">Địa chỉ đăng ký kinh doanh:</span>
                      <span className="font-black text-zinc-900 leading-relaxed">{selectedDetailSupplier.address}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Xếp hạng uy tín đối tác:</span>
                      <span className="font-black text-zinc-900">{"⭐".repeat(selectedDetailSupplier.rating || 5)}</span>
                    </div>
                  </div>
                </div>

                {/* Section 2: Đại diện pháp luật & Liên hệ Công ty */}
                <div className="space-y-4 bg-zinc-50/50 border border-zinc-100 p-4.5 rounded-none">
                  <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light">
                    ⚖️ PHÁP LÝ & ĐẠI DIỆN HÀNH CHÍNH
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5">
                    <div>
                      <span className="text-zinc-400 font-bold block">Người đại diện pháp lý:</span>
                      <span className="font-black text-zinc-900">{selectedDetailSupplier.representative || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Chức vụ đại diện:</span>
                      <span className="font-black text-zinc-900">{selectedDetailSupplier.position || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Văn bản Giấy ủy quyền ký kết:</span>
                      <span className="font-black text-zinc-900 leading-relaxed">{selectedDetailSupplier.authorizationLetter || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Số điện thoại công ty:</span>
                      <span className="font-black text-zinc-900 font-mono text-[12px]">{selectedDetailSupplier.phone || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Thư điện tử (Email) công ty:</span>
                      <span className="font-black text-zinc-900 font-mono text-[12px]">{selectedDetailSupplier.email || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Trang thông tin Website:</span>
                      <span className="font-black text-zinc-900 font-mono text-[12px]">{selectedDetailSupplier.website || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Số Fax hành chính:</span>
                      <span className="font-black text-zinc-900 font-mono text-[12px]">{selectedDetailSupplier.fax || "—"}</span>
                    </div>
                  </div>
                </div>

                {/* Section 3: Ngân hàng thụ hưởng */}
                <div className="space-y-4 bg-zinc-50/50 border border-zinc-100 p-4.5 rounded-none">
                  <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light">
                    💳 THÔNG TIN TÀI KHOẢN NGÂN HÀNG
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5">
                    <div>
                      <span className="text-zinc-400 font-bold block">Tên người thụ hưởng CK:</span>
                      <span className="font-black text-zinc-900 uppercase">{selectedDetailSupplier.beneficiaryName || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Số tài khoản:</span>
                      <span className="font-black text-zinc-950 text-sm font-mono tracking-wider">{selectedDetailSupplier.bankAccount || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Tên ngân hàng đầy đủ:</span>
                      <span className="font-black text-zinc-900">{selectedDetailSupplier.bankName || "—"}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-zinc-400 font-bold block">Viết tắt NH:</span>
                        <span className="font-black text-zinc-900 font-mono">{selectedDetailSupplier.bankAbbreviation || "—"}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 font-bold block">Tỉnh/TP Ngân hàng:</span>
                        <span className="font-black text-zinc-900">{selectedDetailSupplier.city || "—"}</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Chi nhánh giao dịch:</span>
                      <span className="font-black text-zinc-900">{selectedDetailSupplier.bankBranch || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Phòng giao dịch (PGD):</span>
                      <span className="font-black text-zinc-900">{selectedDetailSupplier.pgd || "—"}</span>
                    </div>
                  </div>
                </div>

                {/* Section 4: Liên hệ trực tiếp & Quy trình đặt hàng */}
                <div className="space-y-4 bg-zinc-50/50 border border-zinc-100 p-4.5 rounded-none">
                  <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light">
                    📞 LIÊN HỆ TRỰC TIẾP & QUY TRÌNH ORDER
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5">
                    <div>
                      <span className="text-zinc-400 font-bold block">Người liên hệ trực tiếp:</span>
                      <span className="font-black text-zinc-900">{selectedDetailSupplier.contactName || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Số di động liên hệ trực tiếp:</span>
                      <span className="font-black text-zinc-950 font-mono text-[12.5px]">{selectedDetailSupplier.contactPhone || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Email nhận đơn PO (Email order):</span>
                      <span className="font-black text-zinc-900 font-mono text-[12px]">{selectedDetailSupplier.orderEmail || "—"}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400 font-bold block">Ghi chú giao dịch & Sales thỏa thuận:</span>
                      <span className="font-bold text-zinc-800 leading-relaxed whitespace-pre-wrap block bg-white p-2.5 rounded-none border border-zinc-150 mt-1 max-h-32 overflow-y-auto">
                        {selectedDetailSupplier.notes || "Không có ghi chú bổ sung."}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex gap-2 justify-end">
                <Button
                  onClick={() => {
                    setEditingSupplier(selectedDetailSupplier);
                    setIsEditSupplierModalOpen(true);
                    setSelectedDetailSupplier(null);
                  }}
                  className="bg-tmmc-dark text-white hover:bg-tmmc-dark h-9 px-4 text-xs font-black rounded-none shadow-sm flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Chỉnh sửa thông tin
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setSelectedDetailSupplier(null)}
                  className="h-9 px-4 text-xs font-black rounded-none"
                >
                  Đóng lại
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Detailed PO Viewer */}
      <AnimatePresence>
        {selectedDetailPO && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-4xl w-full border border-zinc-150 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex justify-between items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] bg-tmmc-light/10 border border-indigo-150 text-tmmc-dark px-2.5 py-0.5 rounded-none font-black">
                      PO: {selectedDetailPO.poCode}
                    </span>
                    <span className="text-[10px] bg-zinc-50 border border-zinc-150 text-zinc-700 px-2.5 py-0.5 rounded-none font-black">
                      PR: {selectedDetailPO.prCode || "—"}
                    </span>
                    {selectedDetailPO.category && (
                      <span className="text-[10px] bg-amber-50 border border-amber-150 text-amber-700 px-2.5 py-0.5 rounded-none font-black uppercase">
                        {selectedDetailPO.category}
                      </span>
                    )}
                    <span className={`text-[10px] px-2.5 py-0.5 rounded-none font-black uppercase ${
                      selectedDetailPO.deliveryStatus?.toLowerCase().includes("hoàn thành") || selectedDetailPO.deliveryStatus === "delivered"
                        ? "bg-emerald-50 border border-emerald-150 text-emerald-700"
                        : "bg-amber-50 border border-amber-150 text-amber-700"
                    }`}>
                      {selectedDetailPO.deliveryStatus || "Chờ xử lý"}
                    </span>
                  </div>
                  <h3 className="font-black text-zinc-950 text-base md:text-lg mt-1.5">
                    {selectedDetailPO.supplierName}
                  </h3>
                  <p className="text-xs text-zinc-500 font-bold mt-1">
                    Tổng giá trị đơn: <span className="text-zinc-950 font-black">{formatVND(selectedDetailPO.totalAmount)}</span> (Bao gồm VAT)
                  </p>
                </div>
                <button
                  onClick={() => setSelectedDetailPO(null)}
                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-600 w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              {/* Tab Selector */}
              <div className="flex gap-1.5 border-b border-zinc-100 pb-2.5 overflow-x-auto text-[11px] font-black uppercase tracking-wider scrollbar-none">
                {[
                  { key: "general", label: "Thông tin chung", icon: "📋" },
                  { key: "pricing", label: "Hàng hóa & Giá trị", icon: "💰" },
                  { key: "technical", label: "Đấu thầu & Thiết bị (TTB)", icon: "🔬" },
                  { key: "vehicle", label: "Xe cộ & Bảo hiểm", icon: "🚑" },
                  { key: "contract", label: "Thanh toán & Tiến độ", icon: "⏱️" }
                ].map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setActivePoDetailTab(t.key as any)}
                    className={`px-3.5 py-1.5 rounded-none border transition-all shrink-0 flex items-center gap-1.5 ${
                      activePoDetailTab === t.key
                        ? "bg-zinc-950 border-zinc-950 text-white shadow-sm"
                        : "bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
                    }`}
                  >
                    <span>{t.icon}</span> {t.label}
                  </button>
                ))}
              </div>

              {/* Tab Contents */}
              <div className="text-xs text-zinc-600 space-y-5">
                {activePoDetailTab === "general" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light uppercase">
                        📄 THÔNG TIN ĐỀ XUẤT (PR) & PHÂN LOẠI
                      </h4>
                      <div className="grid grid-cols-1 gap-2.5">
                        <div>
                          <span className="text-zinc-400 font-bold block">Số PR đề xuất:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.prCode || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày đề xuất:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.proposalDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Tháng đề xuất:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.proposalMonth || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày nhận đề xuất:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.receivedDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Khoa/ phòng đề xuất:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.departmentName || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Người đề xuất:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.proposerName || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Người duyệt đề xuất:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.approverName || "—"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light uppercase">
                        📦 CHI TIẾT ĐƠN HÀNG (PO) & MỤC TIÊU
                      </h4>
                      <div className="grid grid-cols-1 gap-2.5">
                        <div>
                          <span className="text-zinc-400 font-bold block">Số PO:</span>
                          <span className="font-black text-tmmc-light font-mono text-sm">{selectedDetailPO.poCode}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày trên PO:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.poDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Hạng mục:</span>
                          <span className="font-black text-zinc-900 uppercase">{selectedDetailPO.category || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Nhóm hàng:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.group || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Chi tiết nhóm hàng:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.detailGroup || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày cần hàng:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.neededDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Lý do mua hàng:</span>
                          <span className="font-bold text-zinc-800 bg-white p-2.5 rounded-none border border-zinc-150 mt-1 max-h-24 overflow-y-auto block leading-relaxed">
                            {selectedDetailPO.reason || "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activePoDetailTab === "pricing" && (
                  <div className="space-y-4">
                    <div className="bg-zinc-50/50 border border-zinc-100 p-4.5 rounded-none grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2.5">
                        <h4 className="font-black text-zinc-950 text-xs uppercase text-tmmc-light">🛍️ Tên hàng hóa dịch vụ</h4>
                        <div>
                          <span className="text-zinc-400 font-bold block">Tên hàng hóa/ dịch vụ theo PR:</span>
                          <span className="font-black text-zinc-900 block leading-relaxed">{selectedDetailPO.itemNamePr || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Tên hàng hóa/ dịch vụ theo hóa đơn:</span>
                          <span className="font-black text-zinc-900 block leading-relaxed">{selectedDetailPO.itemNameInvoice || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Quy cách kỹ thuật:</span>
                          <span className="font-black text-zinc-900 block leading-relaxed">{selectedDetailPO.spec || "—"}</span>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <h4 className="font-black text-zinc-950 text-xs uppercase text-tmmc-light">📐 Đơn vị & Sản xuất</h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-zinc-400 font-bold block">Đơn vị tính:</span>
                            <span className="font-black text-zinc-900">{selectedDetailPO.unit || "—"}</span>
                          </div>
                          <div>
                            <span className="text-zinc-400 font-bold block">Số lượng:</span>
                            <span className="font-black text-zinc-900">{selectedDetailPO.quantity !== undefined ? selectedDetailPO.quantity : "—"}</span>
                          </div>
                          <div>
                            <span className="text-zinc-400 font-bold block">Hãng sản xuất:</span>
                            <span className="font-black text-zinc-900">{selectedDetailPO.manufacturer || "—"}</span>
                          </div>
                          <div>
                            <span className="text-zinc-400 font-bold block">Nước sản xuất:</span>
                            <span className="font-black text-zinc-900">{selectedDetailPO.country || "—"}</span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-zinc-400 font-bold block">Hạn sử dụng:</span>
                            <span className="font-black text-rose-600">{selectedDetailPO.expiryDate || "—"}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-zinc-50/50 border border-zinc-100 p-4.5 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs uppercase border-b border-zinc-150 pb-2 mb-3 text-tmmc-light">💲 Chi tiết giá trị tài chính đơn hàng</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                          <span className="text-zinc-400 font-bold block">Đơn giá (chưa VAT):</span>
                          <span className="font-black text-zinc-900 text-sm font-mono">{selectedDetailPO.unitPrice ? formatVND(selectedDetailPO.unitPrice) : "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Thành tiền (chưa VAT):</span>
                          <span className="font-black text-zinc-900 text-sm font-mono">{selectedDetailPO.subtotal ? formatVND(selectedDetailPO.subtotal) : "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Thuế VAT:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.vatRate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Tiền thuế VAT:</span>
                          <span className="font-black text-zinc-900 text-sm font-mono">{selectedDetailPO.vatAmount ? formatVND(selectedDetailPO.vatAmount) : "—"}</span>
                        </div>
                        <div className="col-span-2 md:col-span-4 bg-white border border-zinc-150 p-3 rounded-none flex justify-between items-center mt-1">
                          <span className="text-zinc-500 font-extrabold text-xs uppercase tracking-wider">Tổng cộng giá trị (Có VAT):</span>
                          <span className="font-black text-zinc-950 font-mono text-base md:text-lg">{formatVND(selectedDetailPO.totalAmount)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activePoDetailTab === "technical" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light uppercase">
                        ⚖️ ĐƠN VỊ TRÚNG THẦU & LIÊN QUAN
                      </h4>
                      <div className="grid grid-cols-1 gap-2.5">
                        <div>
                          <span className="text-zinc-400 font-bold block">Đơn vị trúng thầu:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.tenderWinner || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Số quyết định trúng thầu:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.tenderDecisionNo || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Hiệu lực thầu:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.tenderValidity || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Số ĐKKD / Giấy phép lưu hành:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.licenseNo || "—"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light uppercase">
                        🔬 TRANG THIẾT BỊ Y TẾ (TTB) CHUYÊN DỤNG
                      </h4>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="col-span-2">
                          <span className="text-zinc-400 font-bold block">Model / Nhãn hiệu:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.equipmentModel || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Hãng sản xuất (TTB):</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.equipmentManufacturer || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Nước sản xuất (TTB):</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.equipmentCountry || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Năm sản xuất (TTB):</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.equipmentYear || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Số Seri (S/N):</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.serialNo || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày lắp đặt:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.installationDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày nghiệm thu:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.acceptanceDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Thời hạn bảo hành:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.warrantyPeriod || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày hết hạn bảo hành:</span>
                          <span className="font-black text-rose-600">{selectedDetailPO.warrantyExpiryDate || "—"}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-400 font-bold block">Tần suất bảo trì định kỳ:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.maintenanceFrequency || "—"}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-400 font-bold block">Vị trí lắp đặt / Khu vực thi công:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.installationLocation || "—"}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activePoDetailTab === "vehicle" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light uppercase">
                        🚗 THÔNG TIN XE CƠ GIỚI & CỨU THƯƠNG
                      </h4>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <span className="text-zinc-400 font-bold block">Biển kiểm soát:</span>
                          <span className="font-black text-zinc-950 font-mono text-[12.5px]">{selectedDetailPO.licensePlate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Nhóm, loại xe:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.vehicleType || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Mẫu xe:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.vehicleModel || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Số chỗ / Trọng tải:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.vehicleCapacity || "—"}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-400 font-bold block">Số khung:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.chassisNo || "—"}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-400 font-bold block">Số máy:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.engineNo || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Giá trị xe thị trường:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.vehicleValue ? formatVND(selectedDetailPO.vehicleValue) : "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">GTX:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.gtx || "—"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light uppercase">
                        🛡️ BẢO HIỂM THIỆT HẠI & TAI NẠN
                      </h4>
                      <div className="grid grid-cols-1 gap-2.5">
                        <div>
                          <span className="text-zinc-400 font-bold block">Số giấy chứng nhận bảo hiểm:</span>
                          <span className="font-black text-zinc-950 font-mono">{selectedDetailPO.insuranceNo || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày cấp bảo hiểm:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.issueDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Mã TGBH:</span>
                          <span className="font-black text-zinc-900 font-mono">{selectedDetailPO.tgbhCode || "—"}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activePoDetailTab === "contract" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light uppercase">
                        ✍️ ĐIỀU KHOẢN HỢP ĐỒNG & THANH TOÁN
                      </h4>
                      <div className="grid grid-cols-1 gap-2.5">
                        <div>
                          <span className="text-zinc-400 font-bold block">Thời hạn hợp đồng (Tháng):</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.contractTerm || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Thời hạn thanh toán (Tháng):</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.paymentTerm || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Điều kiện thanh toán chi tiết:</span>
                          <span className="font-bold text-zinc-800 bg-white p-2.5 rounded-none border border-zinc-150 mt-1 max-h-24 overflow-y-auto block leading-relaxed">
                            {selectedDetailPO.paymentConditions || "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Phương thức thanh toán:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.paymentMethod || "—"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 flex items-center gap-1.5 text-tmmc-light uppercase">
                        📦 TIẾN ĐỘ THỰC HIỆN ĐƠN HÀNG (DELIVERY)
                      </h4>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày đặt hàng:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.orderDate || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Tiến độ mua hàng:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.procurementProgress || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Tình trạng đơn hàng:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.deliveryStatus || "—"}</span>
                        </div>
                        <div>
                          <span className="text-zinc-400 font-bold block">Ngày dự kiến xong:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.expectedCompletionDate || "—"}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-400 font-bold block">Ngày giao hàng thực tế:</span>
                          <span className="font-black text-emerald-600">{selectedDetailPO.deliveryDate || "—"}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-400 font-bold block">Chứng từ đính kèm:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.attachedDocs || "—"}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-400 font-bold block">Ghi chú bổ sung:</span>
                          <span className="font-black text-zinc-900">{selectedDetailPO.notes || "—"}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="pt-3.5 border-t border-zinc-100 flex gap-2 justify-end">
                <Button
                  onClick={() => {
                    setEditingPO(selectedDetailPO);
                    setIsEditPOModalOpen(true);
                    setSelectedDetailPO(null);
                  }}
                  className="bg-tmmc-dark text-white hover:bg-tmmc-dark h-9 px-4 text-xs font-black rounded-none shadow-sm flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Chỉnh sửa PO
                </Button>
                <Button
                  onClick={() => {
                    setPrintItem({ type: "PO", data: selectedDetailPO });
                  }}
                  className="bg-emerald-600 text-white hover:bg-emerald-700 h-9 px-4 text-xs font-black rounded-none shadow-sm flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> In đơn hàng
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setSelectedDetailPO(null)}
                  className="h-9 px-4 text-xs font-black rounded-none"
                >
                  Đóng lại
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 6: Edit Purchase Order */}
      <AnimatePresence>
        {isEditPOModalOpen && editingPO && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-4xl w-full border border-zinc-150 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <div className="flex items-center gap-3">
                  <Barcode className="w-5 h-5 text-tmmc-light" />
                  <div>
                    <h3 className="font-black text-zinc-950 text-base">
                      Cập nhật Đơn đặt hàng PO ({editingPO.poCode})
                    </h3>
                    <p className="text-[11px] text-zinc-500 font-bold">
                      Mã PR tham chiếu: {editingPO.prCode || "Không qua PR"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsEditPOModalOpen(false);
                    setEditingPO(null);
                  }}
                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-600 w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleUpdatePO} className="space-y-4 text-xs font-bold text-zinc-700">
                {/* Edit PO Tab Selector */}
                <div className="flex gap-1 border-b border-zinc-100 pb-2 overflow-x-auto text-[11px] font-black uppercase tracking-wider scrollbar-none">
                  {[
                    { key: "general", label: "Thông tin chung & PR", icon: "📋" },
                    { key: "pricing", label: "Hàng hóa & Giá trị", icon: "💰" },
                    { key: "technical", label: "Đấu thầu & Thiết bị y tế", icon: "🔬" },
                    { key: "vehicle", label: "Xe cộ & Bảo hiểm", icon: "🚑" },
                    { key: "contract", label: "Thanh toán & Giao nhận", icon: "⏱️" }
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setEditPoTab(t.key as any)}
                      className={`px-3 py-1.5 rounded-none border transition-all shrink-0 flex items-center gap-1.5 ${
                        editPoTab === t.key
                          ? "bg-zinc-950 border-zinc-950 text-white shadow-sm"
                          : "bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
                      }`}
                    >
                      <span>{t.icon}</span> {t.label}
                    </button>
                  ))}
                </div>

                {/* Tab content */}
                <div className="space-y-4">
                  {editPoTab === "general" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left side: PR proposal general details */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          📝 THÔNG TIN ĐỀ XUẤT THAM CHIẾU
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1 col-span-2">
                            <label>Mã Đề xuất PR liên kết:</label>
                            <Input value={editingPO.prCode || ""} disabled />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày đề xuất:</label>
                            <Input
                              type="date"
                              value={editingPO.proposalDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, proposalDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Tháng đề xuất:</label>
                            <Input
                              value={editingPO.proposalMonth || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, proposalMonth: e.target.value })}
                              placeholder="Ví dụ: Tháng 03"
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày nhận đề xuất:</label>
                            <Input
                              type="date"
                              value={editingPO.receivedDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, receivedDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Tên người đề xuất:</label>
                            <Input
                              value={editingPO.proposerName || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, proposerName: e.target.value })}
                              placeholder="Họ tên người đề xuất..."
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Tên người duyệt đề xuất:</label>
                            <Input
                              value={editingPO.approverName || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, approverName: e.target.value })}
                              placeholder="Người ký duyệt đề xuất..."
                            />
                          </div>
                        </div>
                      </div>

                      {/* Right side: Key PO Info */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          📦 THÔNG TIN ĐƠN HÀNG CHỦ CHỐT
                        </h4>
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <label>Tên nhà cung cấp chính thức ký PO:</label>
                            <select
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                              value={editingPO.supplierName}
                              onChange={(e) => setEditingPO({ ...editingPO, supplierName: e.target.value })}
                            >
                              {suppliers.map((s) => (
                                <option key={s.id} value={s.name}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Tổng kinh phí PO (VNĐ):</label>
                              <Input
                                type="number"
                                value={editingPO.totalAmount}
                                onChange={(e) => setEditingPO({ ...editingPO, totalAmount: Number(e.target.value) })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Hạng mục:</label>
                              <select
                                className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                                value={editingPO.category || "medical_supplies"}
                                onChange={(e) => setEditingPO({ ...editingPO, category: e.target.value })}
                              >
                                <option value="medical_supplies">Vật tư y tế</option>
                                <option value="office_supplies">Hành chính - Văn phòng</option>
                                <option value="it_equipment">Trang thiết bị CNTT</option>
                                <option value="others">Sửa chữa - Hạng mục khác</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label>Phòng ban nhận bàn giao:</label>
                              <select
                                className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                                value={editingPO.departmentName || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, departmentName: e.target.value })}
                              >
                                {getHierarchicalDepartments(departments).map((opt) => (
                                  <option key={opt.value} value={opt.nameOnly}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label>Ngày cần hàng:</label>
                              <Input
                                type="date"
                                value={editingPO.neededDate || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, neededDate: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Nhóm hàng:</label>
                              <Input
                                value={editingPO.group || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, group: e.target.value })}
                                placeholder="Ví dụ: Thiết bị, Vật tư..."
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Chi tiết nhóm hàng:</label>
                              <Input
                                value={editingPO.detailGroup || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, detailGroup: e.target.value })}
                                placeholder="Ví dụ: Máy xét nghiệm..."
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label>Lý do mua hàng:</label>
                            <textarea
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold focus:ring-1 focus:ring-zinc-400 outline-none"
                              value={editingPO.reason || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, reason: e.target.value })}
                              placeholder="Mục đích sử dụng..."
                              rows={2}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {editPoTab === "pricing" && (
                    <div className="space-y-4 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                      <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                        🛍️ CHI TIẾT SẢN PHẨM & CẤU TRÚC GIÁ TÀI CHÍNH
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <label>Tên hàng hóa dịch vụ theo PR:</label>
                            <Input
                              value={editingPO.itemNamePr || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, itemNamePr: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Tên hàng hóa dịch vụ theo Hóa Đơn:</label>
                            <Input
                              value={editingPO.itemNameInvoice || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, itemNameInvoice: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Quy cách / Thông số kỹ thuật:</label>
                            <Input
                              value={editingPO.spec || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, spec: e.target.value })}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Hãng sản xuất:</label>
                              <Input
                                value={editingPO.manufacturer || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, manufacturer: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Nước sản xuất:</label>
                              <Input
                                value={editingPO.country || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, country: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label>Đơn vị tính:</label>
                              <Input
                                value={editingPO.unit || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, unit: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Số lượng:</label>
                              <Input
                                type="number"
                                value={editingPO.quantity !== undefined ? editingPO.quantity : ""}
                                onChange={(e) => {
                                  const qty = e.target.value ? Number(e.target.value) : undefined;
                                  const uPrice = editingPO.unitPrice;
                                  const sub = qty !== undefined && uPrice !== undefined ? qty * uPrice : editingPO.subtotal;
                                  setEditingPO({
                                    ...editingPO,
                                    quantity: qty,
                                    subtotal: sub
                                  });
                                }}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Đơn giá (chưa VAT):</label>
                              <Input
                                type="number"
                                value={editingPO.unitPrice !== undefined ? editingPO.unitPrice : ""}
                                onChange={(e) => {
                                  const uPrice = e.target.value ? Number(e.target.value) : undefined;
                                  const qty = editingPO.quantity;
                                  const sub = qty !== undefined && uPrice !== undefined ? qty * uPrice : editingPO.subtotal;
                                  setEditingPO({
                                    ...editingPO,
                                    unitPrice: uPrice,
                                    subtotal: sub
                                  });
                                }}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label>Thành tiền (chưa VAT):</label>
                              <Input
                                type="number"
                                value={editingPO.subtotal !== undefined ? editingPO.subtotal : ""}
                                onChange={(e) => setEditingPO({ ...editingPO, subtotal: e.target.value ? Number(e.target.value) : undefined })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Thuế suất VAT:</label>
                              <Input
                                value={editingPO.vatRate || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, vatRate: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Tiền thuế VAT:</label>
                              <Input
                                type="number"
                                value={editingPO.vatAmount !== undefined ? editingPO.vatAmount : ""}
                                onChange={(e) => setEditingPO({ ...editingPO, vatAmount: e.target.value ? Number(e.target.value) : undefined })}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Số hóa đơn đỏ (nếu có):</label>
                              <Input
                                value={editingPO.invoiceNo || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, invoiceNo: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Ngày xuất hóa đơn:</label>
                              <Input
                                type="date"
                                value={editingPO.invoiceDate || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, invoiceDate: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1 col-span-2">
                              <label>Hạn sử dụng sản phẩm (Expiry Date):</label>
                              <Input
                                type="date"
                                value={editingPO.expiryDate || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, expiryDate: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {editPoTab === "technical" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: Tender */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          ⚖️ ĐẤU THẦU & QUYẾT ĐỊNH
                        </h4>
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <label>Đơn vị trúng thầu:</label>
                            <Input
                              value={editingPO.tenderWinner || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, tenderWinner: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Số quyết định trúng thầu:</label>
                            <Input
                              value={editingPO.tenderDecisionNo || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, tenderDecisionNo: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Thời hạn hiệu lực thầu:</label>
                            <Input
                              value={editingPO.tenderValidity || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, tenderValidity: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Số ĐKKD / Giấy phép lưu hành thiết bị:</label>
                            <Input
                              value={editingPO.licenseNo || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, licenseNo: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Right: Technical Eq Details */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          🔬 THIẾT BỊ Y TẾ & BẢO HÀNH CHUYÊN SÂU
                        </h4>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1 col-span-2">
                            <label>Model / Nhãn hiệu thiết bị:</label>
                            <Input
                              value={editingPO.equipmentModel || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, equipmentModel: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Hãng sản xuất:</label>
                            <Input
                              value={editingPO.equipmentManufacturer || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, equipmentManufacturer: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Nước sản xuất:</label>
                            <Input
                              value={editingPO.equipmentCountry || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, equipmentCountry: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Năm sản xuất:</label>
                            <Input
                              value={editingPO.equipmentYear || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, equipmentYear: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Số S/N (Serial No):</label>
                            <Input
                              value={editingPO.serialNo || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, serialNo: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày lắp đặt:</label>
                            <Input
                              type="date"
                              value={editingPO.installationDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, installationDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày nghiệm thu:</label>
                            <Input
                              type="date"
                              value={editingPO.acceptanceDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, acceptanceDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Thời gian bảo hành:</label>
                            <Input
                              value={editingPO.warrantyPeriod || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, warrantyPeriod: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày hết hạn bảo hành:</label>
                            <Input
                              type="date"
                              value={editingPO.warrantyExpiryDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, warrantyExpiryDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Vị trí lắp đặt / Phòng lắp đặt:</label>
                            <Input
                              value={editingPO.installationLocation || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, installationLocation: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Tần suất bảo trì bảo dưỡng định kỳ:</label>
                            <Input
                              value={editingPO.maintenanceFrequency || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, maintenanceFrequency: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {editPoTab === "vehicle" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: Vehicle */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          🚗 XE CƠ GIỚI & XE CỨU THƯƠNG
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label>Biển kiểm soát xe:</label>
                            <Input
                              value={editingPO.licensePlate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, licensePlate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Nhóm / Loại xe:</label>
                            <Input
                              value={editingPO.vehicleType || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, vehicleType: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Mẫu xe (Model):</label>
                            <Input
                              value={editingPO.vehicleModel || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, vehicleModel: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Số chỗ ngồi / Tải trọng:</label>
                            <Input
                              value={editingPO.vehicleCapacity || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, vehicleCapacity: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Số khung:</label>
                            <Input
                              value={editingPO.chassisNo || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, chassisNo: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Số máy:</label>
                            <Input
                              value={editingPO.engineNo || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, engineNo: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Giá trị xe thị trường:</label>
                            <Input
                              type="number"
                              value={editingPO.vehicleValue || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, vehicleValue: e.target.value ? Number(e.target.value) : undefined })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Mã GTX:</label>
                            <Input
                              value={editingPO.gtx || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, gtx: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Right: Insurance */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          🛡️ BẢO HIỂM THIỆT HẠI & TAI NẠN XE
                        </h4>
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label>Số Giấy chứng nhận bảo hiểm:</label>
                            <Input
                              value={editingPO.insuranceNo || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, insuranceNo: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày cấp bảo hiểm:</label>
                            <Input
                              type="date"
                              value={editingPO.issueDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, issueDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Mã TGBH:</label>
                            <Input
                              value={editingPO.tgbhCode || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, tgbhCode: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {editPoTab === "contract" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: Contract Terms */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          ✍️ HỢP ĐỒNG & THANH TOÁN
                        </h4>
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label>Thời hạn hợp đồng (Tháng):</label>
                              <Input
                                value={editingPO.contractTerm || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, contractTerm: e.target.value })}
                              />
                            </div>
                            <div className="space-y-1">
                              <label>Thời hạn thanh toán (Tháng):</label>
                              <Input
                                value={editingPO.paymentTerm || ""}
                                onChange={(e) => setEditingPO({ ...editingPO, paymentTerm: e.target.value })}
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <label>Phương thức thanh toán:</label>
                            <select
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                              value={editingPO.paymentMethod || "Chuyển khoản ngân hàng"}
                              onChange={(e) => setEditingPO({ ...editingPO, paymentMethod: e.target.value })}
                            >
                              <option value="Chuyển khoản ngân hàng">Chuyển khoản ngân hàng</option>
                              <option value="Tiền mặt">Tiền mặt</option>
                              <option value="L/C thư tín dụng">L/C thư tín dụng</option>
                              <option value="Khác">Phương thức khác</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label>Tiến độ Thanh toán thực tế:</label>
                            <select
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                              value={normalizePaymentStatus(editingPO.paymentStatus)}
                              onChange={(e) => setEditingPO({ ...editingPO, paymentStatus: e.target.value as any })}
                            >
                              <option value="unpaid">Chưa thu / Chưa chuyển</option>
                              <option value="partially_paid">Thanh toán một phần</option>
                              <option value="paid">Tất toán toàn bộ</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label>Chi tiết điều kiện thanh toán:</label>
                            <textarea
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold focus:ring-1 focus:ring-zinc-400 outline-none"
                              value={editingPO.paymentConditions || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, paymentConditions: e.target.value })}
                              rows={3}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Right: Delivery Terms */}
                      <div className="space-y-3 bg-zinc-50/50 border border-zinc-100 p-4 rounded-none">
                        <h4 className="font-black text-zinc-950 text-xs border-b border-zinc-150 pb-1.5 uppercase text-tmmc-light">
                          📦 TIẾN ĐỘ THỰC HIỆN ĐƠN HÀNG (DELIVERY)
                        </h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1 col-span-2">
                            <label>Tình trạng Giao nhận thực tế:</label>
                            <select
                              className="w-full border border-zinc-200 rounded-none p-2 bg-white text-zinc-850 text-xs font-bold"
                              value={normalizeDeliveryStatus(editingPO.deliveryStatus)}
                              onChange={(e) => setEditingPO({ ...editingPO, deliveryStatus: e.target.value as any })}
                            >
                              <option value="pending">Chờ xử lý</option>
                              <option value="delivering">Đang giao hàng</option>
                              <option value="delivered">Đã bàn giao lắp đặt</option>
                            </select>
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Ngày đặt hàng chính thức:</label>
                            <Input
                              type="date"
                              value={editingPO.orderDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, orderDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Tiến độ mua sắm thực tế:</label>
                            <Input
                              value={editingPO.procurementProgress || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, procurementProgress: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày giao hàng dự kiến:</label>
                            <Input
                              type="date"
                              value={editingPO.expectedCompletionDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, expectedCompletionDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1">
                            <label>Ngày giao hàng thực tế:</label>
                            <Input
                              type="date"
                              value={editingPO.deliveryDate || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, deliveryDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1 col-span-2">
                            <label>Chứng từ bàn giao đính kèm:</label>
                            <Input
                              value={editingPO.attachedDocs || ""}
                              onChange={(e) => setEditingPO({ ...editingPO, attachedDocs: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-zinc-100 pt-3 flex items-center justify-between">
                  <div className="flex gap-1">
                    {editPoTab !== "general" && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          if (editPoTab === "pricing") setEditPoTab("general");
                          else if (editPoTab === "technical") setEditPoTab("pricing");
                          else if (editPoTab === "vehicle") setEditPoTab("technical");
                          else if (editPoTab === "contract") setEditPoTab("vehicle");
                        }}
                        className="h-9 px-4 text-xs font-black rounded-none"
                      >
                        Quay lại
                      </Button>
                    )}
                    {editPoTab !== "contract" && (
                      <Button
                        type="button"
                        onClick={() => {
                          if (editPoTab === "general") setEditPoTab("pricing");
                          else if (editPoTab === "pricing") setEditPoTab("technical");
                          else if (editPoTab === "technical") setEditPoTab("vehicle");
                          else if (editPoTab === "vehicle") setEditPoTab("contract");
                        }}
                        className="h-9 px-4 text-xs font-black bg-zinc-100 text-zinc-800 hover:bg-zinc-200 rounded-none"
                      >
                        Tiếp tục
                      </Button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      onClick={() => {
                        setIsEditPOModalOpen(false);
                        setEditingPO(null);
                      }}
                      variant="outline"
                      className="h-9 px-4 text-xs font-black rounded-none"
                    >
                      Hủy bỏ
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      className="h-9 px-5 text-xs font-black bg-tmmc-dark hover:bg-tmmc-dark rounded-none text-white shadow-sm"
                    >
                      Cập nhật PO
                    </Button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>


      {/* Modal 7: Edit Purchase Proposal (PR) */}
      <AnimatePresence>
        {isEditPRModalOpen && editingPR && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 z-50 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-lg w-full border border-zinc-150 shadow-2xl space-y-4 my-auto"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5">
                  <ShoppingCart className="w-4 h-4 text-tmmc-light" /> Hiệu
                  chỉnh Đề xuất mua PR
                </h3>
                <button
                  onClick={() => {
                    setIsEditPRModalOpen(false);
                    setEditingPR(null);
                  }}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              <form
                onSubmit={handleUpdatePR}
                className="space-y-3.5 text-xs font-bold text-zinc-700"
              >
                <div className="space-y-1">
                  <label>Mã số đề xuất:</label>
                  <Input value={editingPR.code} disabled />
                </div>

                <div className="space-y-1">
                  <label>Tiêu đề yêu cầu mua hàng:</label>
                  <Input
                    value={editingPR.title}
                    onChange={(e) =>
                      setEditingPR({ ...editingPR, title: e.target.value })
                    }
                    placeholder="Mục đích sử dụng..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label>Phân nhóm hoạt động:</label>
                    <select
                      className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-zinc-850 font-bold text-xs"
                      value={editingPR.category}
                      onChange={(e) =>
                        setEditingPR({ ...editingPR, category: e.target.value })
                      }
                    >
                      {Object.keys(CATEGORY_LABELS).map((k) => (
                        <option key={k} value={k}>
                          {CATEGORY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label>Kinh phí ước tính (VNĐ):</label>
                    <Input
                      type="number"
                      value={editingPR.estimatedCost}
                      onChange={(e) =>
                        setEditingPR({
                          ...editingPR,
                          estimatedCost: Number(e.target.value),
                        })
                      }
                      placeholder="VD: 54000000"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label>Khoa phòng đề xuất:</label>
                    <SearchableSelect
                      options={getHierarchicalDepartments(departments)}
                      value={editingPR.proposingDepartmentId || ""}
                      onChange={(val) =>
                        setEditingPR({
                          ...editingPR,
                          proposingDepartmentId: val,
                        })
                      }
                      placeholder="Chọn khoa phòng đề xuất..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label>Người đề xuất:</label>
                    <Input
                      value={editingPR.proposerName || ""}
                      onChange={(e) =>
                        setEditingPR({
                          ...editingPR,
                          proposerName: e.target.value,
                        })
                      }
                      placeholder="Họ và tên..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label>Số di động:</label>
                    <Input
                      value={editingPR.proposerPhone || ""}
                      onChange={(e) =>
                        setEditingPR({
                          ...editingPR,
                          proposerPhone: e.target.value,
                        })
                      }
                      placeholder="Số di động..."
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label>Nhà cung cấp đề xuất:</label>
                  <select
                    className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-zinc-850 font-bold text-xs"
                    value={editingPR.supplierName}
                    onChange={(e) =>
                      setEditingPR({
                        ...editingPR,
                        supplierName: e.target.value,
                      })
                    }
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label>Trạng thái duyệt:</label>
                  <select
                    className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-zinc-850 font-bold text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                    value={editingPR.status}
                    disabled={!hasPermission('purchasing_pr_edit')}
                    onChange={(e) =>
                      setEditingPR({
                        ...editingPR,
                        status: e.target.value as any,
                      })
                    }
                  >
                    <option value="pending">Chờ duyệt</option>
                    <option value="approved">Đã duyệt</option>
                    <option value="delivering">Giao nhận</option>
                    <option value="completed">Đã T.Toán</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label>Lý do và tính cấp thiết sử dụng:</label>
                  <textarea
                    rows={2}
                    className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 focus:outline-none text-zinc-850 font-medium text-xs focus:ring-1 focus:ring-tmmc-light focus:border-tmmc-light transition-all placeholder:text-zinc-400"
                    value={editingPR.reason || ""}
                    onChange={(e) =>
                      setEditingPR({ ...editingPR, reason: e.target.value })
                    }
                    placeholder="Vui lòng nhập lý do sử dụng..."
                  />
                </div>

                {/* Dynamic Items Table in Edit Modal */}
                <div className="space-y-2 border-t border-zinc-100 pt-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-indigo-650 uppercase tracking-widest block select-none">
                      Danh sách mặt hàng đề xuất:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const updatedItems = [...(editingPR.items || [])];
                        updatedItems.push({
                          itemCode: "",
                          itemName: "",
                          quantity: 1,
                          unit: "Bộ",
                          stock: "0",
                          remarks: "",
                        });
                        setEditingPR({ ...editingPR, items: updatedItems });
                      }}
                      className="flex items-center gap-1 text-[10px] bg-tmmc-light/10 hover:bg-tmmc-light/15 border border-tmmc-light/20 text-tmmc-dark font-extrabold px-2 py-1 rounded-none transition-colors"
                    >
                      <Plus className="w-3 h-3 text-tmmc-dark" /> Thêm dòng
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-zinc-150 rounded-none bg-zinc-50/50 p-2 max-h-52 overflow-y-auto scrollbar-thin">
                    <table className="w-full text-[10px] border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-400 font-bold uppercase text-[9px] tracking-wider text-left">
                          <th className="p-1.5 w-8 text-center">STT</th>
                          <th className="p-1.5 w-16 text-center">Hình ảnh</th>
                          <th className="p-1.5 w-24">Mã Hàng</th>
                          <th className="p-1.5 min-w-[120px]">Tên Hàng</th>
                          <th className="p-1.5 w-16 text-center">Số lượng</th>
                          <th className="p-1.5 w-16 text-center">ĐVT</th>
                          <th className="p-1.5 w-16 text-center">Tồn kho</th>
                          <th className="p-1.5">Ghi chú</th>
                          <th className="p-1.5 w-8"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {(!editingPR.items || editingPR.items.length === 0) ? (
                          <tr>
                            <td colSpan={9} className="text-center py-4 text-zinc-400 font-medium">
                              Chưa có mặt hàng nào. Nhấn "Thêm dòng" để bắt đầu.
                            </td>
                          </tr>
                        ) : (
                          editingPR.items.map((item, idx) => (
                            <tr key={idx} className="border-b border-zinc-100 last:border-b-0">
                              <td className="p-1 text-center font-bold text-zinc-500">{idx + 1}</td>
                              <td className="p-1 text-center">
                                <div className="flex flex-col items-center justify-center">
                                  {item.imageUrl ? (
                                    <div className="relative group w-9 h-9 rounded border border-zinc-200 overflow-hidden bg-white shrink-0">
                                      <img
                                        src={item.imageUrl}
                                        alt="Item"
                                        className="w-full h-full object-cover cursor-zoom-in"
                                        onClick={() => setPreviewImageUrl(item.imageUrl || null)}
                                        referrerPolicy="no-referrer"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = [...editingPR.items];
                                          updated[idx].imageUrl = "";
                                          updated[idx].imageName = "";
                                          setEditingPR({ ...editingPR, items: updated });
                                        }}
                                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                                      >
                                        <Trash2 className="w-3 h-3 text-white" />
                                      </button>
                                    </div>
                                  ) : (
                                    <label className="w-9 h-9 border border-dashed border-zinc-355 hover:border-tmmc-light rounded flex flex-col items-center justify-center cursor-pointer bg-white transition-all shrink-0">
                                      <Image className="w-3.5 h-3.5 text-zinc-400 hover:text-tmmc-light" />
                                      <span className="text-[7px] text-zinc-400 font-black mt-0.5 uppercase tracking-tighter">Thêm</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={async (e) => {
                                          if (e.target.files && e.target.files[0]) {
                                            const file = e.target.files[0];
                                            try {
                                              const base64 = await fileToBase64(file);
                                              const updated = [...editingPR.items];
                                              updated[idx].imageUrl = base64;
                                              updated[idx].imageName = file.name;
                                              setEditingPR({ ...editingPR, items: updated });
                                            } catch (err) {
                                              console.error("Error reading file", err);
                                            }
                                          }
                                        }}
                                      />
                                    </label>
                                  )}
                                </div>
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light"
                                  value={item.itemCode || ""}
                                  onChange={(e) => {
                                    const updated = [...editingPR.items];
                                    updated[idx].itemCode = e.target.value;
                                    setEditingPR({ ...editingPR, items: updated });
                                  }}
                                  placeholder="Mã..."
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light"
                                  value={item.itemName || ""}
                                  onChange={(e) => {
                                    const updated = [...editingPR.items];
                                    updated[idx].itemName = e.target.value;
                                    setEditingPR({ ...editingPR, items: updated });
                                  }}
                                  placeholder="Tên mặt hàng..."
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="number"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light text-center"
                                  value={item.quantity || 1}
                                  onChange={(e) => {
                                    const updated = [...editingPR.items];
                                    updated[idx].quantity = Number(e.target.value) || 0;
                                    setEditingPR({ ...editingPR, items: updated });
                                  }}
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light text-center"
                                  value={item.unit || ""}
                                  onChange={(e) => {
                                    const updated = [...editingPR.items];
                                    updated[idx].unit = e.target.value;
                                    setEditingPR({ ...editingPR, items: updated });
                                  }}
                                  placeholder="Bộ..."
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light text-center"
                                  value={item.stock || "0"}
                                  onChange={(e) => {
                                    const updated = [...editingPR.items];
                                    updated[idx].stock = e.target.value;
                                    setEditingPR({ ...editingPR, items: updated });
                                  }}
                                  placeholder="0"
                                />
                              </td>
                              <td className="p-1">
                                <input
                                  type="text"
                                  className="w-full border border-zinc-200 rounded-none p-1 bg-white text-[10px] font-bold focus:outline-none focus:border-tmmc-light"
                                  value={item.remarks || ""}
                                  onChange={(e) => {
                                    const updated = [...editingPR.items];
                                    updated[idx].remarks = e.target.value;
                                    setEditingPR({ ...editingPR, items: updated });
                                  }}
                                  placeholder="Ghi chú..."
                                />
                              </td>
                              <td className="p-1 text-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updated = editingPR.items.filter((_, i) => i !== idx);
                                    setEditingPR({ ...editingPR, items: updated });
                                  }}
                                  className="text-rose-500 hover:text-rose-700 p-1 rounded-none hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3 h-3 text-rose-500" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <AttachmentUpload
                  fileName={editingPR.attachment || ""}
                  onUpload={(name, url) =>
                    setEditingPR({
                      ...editingPR,
                      attachment: name,
                      attachmentUrl: url,
                    })
                  }
                />

                <div className="pt-3 flex gap-2.5">
                  <Button
                    type="button"
                    onClick={() => {
                      setIsEditPRModalOpen(false);
                      setEditingPR(null);
                    }}
                    variant="default"
                    className="flex-1"
                  >
                    Hủy bỏ
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1 bg-tmmc-dark hover:bg-tmmc-dark"
                  >
                    Lưu thay đổi
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 8: Contract Creation */}
      <AnimatePresence>
        {isContractModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-2xl w-full border border-zinc-150 shadow-2xl space-y-4 text-xs font-bold text-zinc-700"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-tmmc-light" /> Ký kết hợp đồng Procurement mới
                </h3>
                <button
                  onClick={() => setIsContractModalOpen(false)}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              <form onSubmit={handleCreateContract} className="space-y-4">
                <div className="max-h-[70vh] overflow-y-auto pr-2 space-y-4 text-xs font-bold text-zinc-700 scrollbar-thin">
                  {/* I. THÔNG TIN CHUNG & PHÁP LÝ */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      I. THÔNG TIN CHUNG & PHÁP LÝ
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>STT / Số thứ tự:</label>
                        <Input
                          value={contractForm.stt || ""}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              stt: e.target.value,
                            })
                          }
                          placeholder="VD: 01"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Mã / Số hợp đồng:</label>
                        <Input
                          value={contractForm.contractCode}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              contractCode: e.target.value,
                            })
                          }
                          placeholder="VD: 0409/2024/PKTM-ĐQ"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Loại hợp đồng:</label>
                        <Input
                          value={contractForm.contractType}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              contractType: e.target.value,
                            })
                          }
                          placeholder="VD: HỢP ĐỒNG CUNG CẤP HÀNG HÓA"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Phân loại nhóm (Category):</label>
                        <select
                          className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs text-zinc-800 font-bold focus:outline-none"
                          value={contractForm.category}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              category: e.target.value,
                            })
                          }
                        >
                          {CONTRACT_CATEGORIES.filter((cat) => cat.id !== "all").map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1">
                      <label>Tên hợp đồng / Trích dẫn nội dung:</label>
                      <Input
                        value={contractForm.title}
                        onChange={(e) =>
                          setContractForm({
                            ...contractForm,
                            title: e.target.value,
                          })
                        }
                        placeholder="VD: Cung cấp hóa chất xét nghiệm huyết học đợt II"
                      />
                    </div>
                  </div>

                  {/* II. ĐƠN VỊ CHỦ QUẢN & ĐỐI TÁC */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      II. ĐƠN VỊ CHỦ QUẢN & ĐỐI TÁC
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>Đơn vị chủ quản (Bên A):</label>
                        <Input
                          value={contractForm.buyerName}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              buyerName: e.target.value,
                            })
                          }
                          placeholder="PHÒNG KHÁM ĐA KHOA THUẬN MỸ SÀI GÒN"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Đối tác cung ứng (Bên B):</label>
                        <Input
                          value={contractForm.supplierName}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              supplierName: e.target.value,
                              partnerName: e.target.value,
                            })
                          }
                          placeholder="Nhập hoặc chọn từ danh sách..."
                          list="create_suppliers_list"
                        />
                        <datalist id="create_suppliers_list">
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.name} />
                          ))}
                        </datalist>
                      </div>
                    </div>
                  </div>

                  {/* III. THỜI HẠN & GIÁ TRỊ */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      III. THỜI HẠN & GIÁ TRỊ
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>Giá trị hợp đồng (VNĐ):</label>
                        <Input
                          type="number"
                          value={contractForm.value}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              value: e.target.value,
                            })
                          }
                          placeholder="VD: 450000000"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Trạng thái pháp lý:</label>
                        <select
                          className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs text-zinc-800 font-bold focus:outline-none"
                          value={contractForm.status}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              status: e.target.value as any,
                            })
                          }
                        >
                          <option value="active">Hiệu lực</option>
                          <option value="negotiating">Thương thảo</option>
                          <option value="expired">Hết hạn</option>
                          <option value="terminated">Hủy bỏ</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label>Ngày ký chính thức:</label>
                        <input
                          type="date"
                          className="w-full border border-zinc-200 rounded-none p-2 bg-zinc-50 text-xs p-2.5 font-sans font-bold text-zinc-800 focus:outline-none"
                          value={convertDateToInputFormat(contractForm.signedDate || contractForm.signingDate)}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              signedDate: e.target.value,
                              signingDate: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Ngày bắt đầu:</label>
                        <input
                          type="date"
                          className="w-full border border-zinc-200 rounded-none p-2 bg-zinc-50 text-xs p-2.5 font-sans font-bold text-zinc-800 focus:outline-none"
                          value={convertDateToInputFormat(contractForm.startDate)}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              startDate: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Ngày hết hạn:</label>
                        <input
                          type="date"
                          className="w-full border border-zinc-200 rounded-none p-2 bg-zinc-50 text-xs p-2.5 font-sans font-bold text-zinc-800 focus:outline-none"
                          value={convertDateToInputFormat(contractForm.endDate)}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              endDate: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Số lượng văn bản:</label>
                        <Input
                          type="number"
                          value={contractForm.documentCount}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              documentCount: Number(e.target.value) || 1,
                            })
                          }
                          placeholder="VD: 1"
                        />
                      </div>
                    </div>
                  </div>

                  {/* IV. ĐẠI DIỆN KÝ KẾT */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      IV. ĐẠI DIỆN KÝ KẾT
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>Đại diện Bên A (Công ty):</label>
                        <Input
                          value={contractForm.buyerSignerName}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              buyerSignerName: e.target.value,
                              companyRepName: e.target.value,
                            })
                          }
                          placeholder="VD: Lương Minh Hưng"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Chức danh Bên A:</label>
                        <Input
                          value={contractForm.buyerSignerRole}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              buyerSignerRole: e.target.value,
                              companyRepTitle: e.target.value,
                            })
                          }
                          placeholder="VD: Người đứng đầu CN"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Đại diện Bên B (Đối tác):</label>
                        <Input
                          value={contractForm.supplierSignerName}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              supplierSignerName: e.target.value,
                              partnerRepName: e.target.value,
                            })
                          }
                          placeholder="VD: Nguyễn Thị Thu Trang"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Chức danh Bên B:</label>
                        <Input
                          value={contractForm.supplierSignerRole}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              supplierSignerRole: e.target.value,
                              partnerRepTitle: e.target.value,
                            })
                          }
                          placeholder="VD: Giám đốc"
                        />
                      </div>
                    </div>
                  </div>

                  {/* V. ĐIỀU KHOẢN KHÁC & GHI CHÚ */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      V. ĐIỀU KHOẢN KHÁC & GHI CHÚ
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>Mã số thuế đối tác:</label>
                        <Input
                          value={contractForm.taxCode || ""}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              taxCode: e.target.value,
                            })
                          }
                          placeholder="Mã số thuế bên B..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Quyết định ủy quyền (nếu có):</label>
                        <Input
                          value={contractForm.powerOfAttorney || ""}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              powerOfAttorney: e.target.value,
                            })
                          }
                          placeholder="VD: UQ-01..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Điều khoản thanh toán:</label>
                        <Input
                          value={contractForm.paymentTerm || ""}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              paymentTerm: e.target.value,
                            })
                          }
                          placeholder="VD: Thanh toán 100% trong vòng 30 ngày..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Phương thức thanh toán:</label>
                        <Input
                          value={contractForm.paymentMethod || ""}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              paymentMethod: e.target.value,
                            })
                          }
                          placeholder="VD: Chuyển khoản ngân hàng"
                        />
                      </div>

                      <div className="space-y-1 md:col-span-2">
                        <label>Điều khoản chấm dứt:</label>
                        <Input
                          value={contractForm.terminationClause || ""}
                          onChange={(e) =>
                            setContractForm({
                              ...contractForm,
                              terminationClause: e.target.value,
                            })
                          }
                          placeholder="Các quy định về chấm dứt hợp đồng..."
                        />
                      </div>
                    </div>

                    <div className="mt-3 space-y-1">
                      <label>Ghi chú phụ lục:</label>
                      <textarea
                        rows={2}
                        className="w-full border border-zinc-200 rounded-none p-2 bg-zinc-50 font-normal focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                        value={contractForm.notes}
                        onChange={(e) =>
                          setContractForm({
                            ...contractForm,
                            notes: e.target.value,
                          })
                        }
                        placeholder="Các điều khoản thanh toán chính, điều khoản phạt vi phạm..."
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex gap-2.5">
                  <Button
                    type="button"
                    onClick={() => setIsContractModalOpen(false)}
                    variant="default"
                    className="flex-1"
                  >
                    Hủy bỏ
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1 bg-tmmc-dark hover:bg-tmmc-dark"
                  >
                    Lưu hợp đồng
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal 9: Edit Contract Details */}
      <AnimatePresence>
        {isEditContractModalOpen && editingContract && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-2xl w-full border border-zinc-150 shadow-2xl space-y-4 text-xs font-bold text-zinc-700"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-tmmc-light" /> Sửa thông tin hợp đồng
                </h3>
                <button
                  onClick={() => {
                    setIsEditContractModalOpen(false);
                    setEditingContract(null);
                  }}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              <form onSubmit={handleUpdateContract} className="space-y-4">
                <div className="max-h-[70vh] overflow-y-auto pr-2 space-y-4 text-xs font-bold text-zinc-700 scrollbar-thin">
                  {/* I. THÔNG TIN CHUNG & PHÁP LÝ */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      I. THÔNG TIN CHUNG & PHÁP LÝ
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>STT / Số thứ tự:</label>
                        <Input
                          value={editingContract.stt || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              stt: e.target.value,
                            })
                          }
                          placeholder="VD: 01"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Mã / Số hợp đồng:</label>
                        <Input
                          value={editingContract.contractCode || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              contractCode: e.target.value,
                            })
                          }
                          placeholder="VD: 0409/2024/PKTM-ĐQ"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Loại hợp đồng:</label>
                        <Input
                          value={editingContract.contractType || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              contractType: e.target.value,
                            })
                          }
                          placeholder="VD: HỢP ĐỒNG CUNG CẤP HÀNG HÓA"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Phân loại nhóm (Category):</label>
                        <select
                          className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs text-zinc-800 font-bold focus:outline-none"
                          value={editingContract.category || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              category: e.target.value,
                            })
                          }
                        >
                          {CONTRACT_CATEGORIES.filter((cat) => cat.id !== "all").map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1">
                      <label>Tên hợp đồng / Trích dẫn nội dung:</label>
                      <Input
                        value={editingContract.title || ""}
                        onChange={(e) =>
                          setEditingContract({
                            ...editingContract,
                            title: e.target.value,
                          })
                        }
                        placeholder="VD: Cung cấp hóa chất xét nghiệm huyết học đợt II"
                      />
                    </div>
                  </div>

                  {/* II. ĐƠN VỊ CHỦ QUẢN & ĐỐI TÁC */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      II. ĐƠN VỊ CHỦ QUẢN & ĐỐI TÁC
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>Đơn vị chủ quản (Bên A):</label>
                        <Input
                          value={editingContract.buyerName || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              buyerName: e.target.value,
                            })
                          }
                          placeholder="PHÒNG KHÁM ĐA KHOA THUẬN MỸ SÀI GÒN"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Đối tác cung ứng (Bên B):</label>
                        <Input
                          value={editingContract.supplierName || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              supplierName: e.target.value,
                              partnerName: e.target.value,
                            })
                          }
                          placeholder="Nhập hoặc chọn từ danh sách..."
                          list="edit_suppliers_list"
                        />
                        <datalist id="edit_suppliers_list">
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.name} />
                          ))}
                        </datalist>
                      </div>
                    </div>
                  </div>

                  {/* III. THỜI HẠN & GIÁ TRỊ */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      III. THỜI HẠN & GIÁ TRỊ
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>Giá trị hợp đồng (VNĐ):</label>
                        <Input
                          type="number"
                          value={editingContract.value || 0}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              value: Number(e.target.value),
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Trạng thái pháp lý:</label>
                        <select
                          className="w-full border border-zinc-200 rounded-none p-2.5 bg-zinc-50 text-xs text-zinc-800 font-bold focus:outline-none"
                          value={editingContract.status || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              status: e.target.value as any,
                            })
                          }
                        >
                          <option value="active">Hiệu lực</option>
                          <option value="negotiating">Thương thảo</option>
                          <option value="expired">Hết hạn</option>
                          <option value="terminated">Hủy bỏ</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label>Ngày ký chính thức:</label>
                        <input
                          type="date"
                          className="w-full border border-zinc-200 rounded-none p-2 bg-zinc-50 text-xs p-2.5 font-sans font-bold text-zinc-800 focus:outline-none"
                          value={convertDateToInputFormat(editingContract.signedDate || editingContract.signingDate || "")}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              signedDate: e.target.value,
                              signingDate: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Ngày bắt đầu:</label>
                        <input
                          type="date"
                          className="w-full border border-zinc-200 rounded-none p-2 bg-zinc-50 text-xs p-2.5 font-sans font-bold text-zinc-800 focus:outline-none"
                          value={convertDateToInputFormat(editingContract.startDate || "")}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              startDate: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Ngày hết hạn:</label>
                        <input
                          type="date"
                          className="w-full border border-zinc-200 rounded-none p-2 bg-zinc-50 text-xs p-2.5 font-sans font-bold text-zinc-800 focus:outline-none"
                          value={convertDateToInputFormat(editingContract.endDate || "")}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              endDate: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Số lượng văn bản:</label>
                        <Input
                          type="number"
                          value={editingContract.documentCount || 1}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              documentCount: Number(e.target.value) || 1,
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* IV. ĐẠI DIỆN KÝ KẾT */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      IV. ĐẠI DIỆN KÝ KẾT
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>Đại diện Bên A (Công ty):</label>
                        <Input
                          value={editingContract.buyerSignerName || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              buyerSignerName: e.target.value,
                              companyRepName: e.target.value,
                            })
                          }
                          placeholder="VD: Lương Minh Hưng"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Chức danh Bên A:</label>
                        <Input
                          value={editingContract.buyerSignerRole || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              buyerSignerRole: e.target.value,
                              companyRepTitle: e.target.value,
                            })
                          }
                          placeholder="VD: Người đứng đầu CN"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Đại diện Bên B (Đối tác):</label>
                        <Input
                          value={editingContract.supplierSignerName || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              supplierSignerName: e.target.value,
                              partnerRepName: e.target.value,
                            })
                          }
                          placeholder="VD: Nguyễn Thị Thu Trang"
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Chức danh Bên B:</label>
                        <Input
                          value={editingContract.supplierSignerRole || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              supplierSignerRole: e.target.value,
                              partnerRepTitle: e.target.value,
                            })
                          }
                          placeholder="VD: Giám đốc"
                        />
                      </div>
                    </div>
                  </div>

                  {/* V. ĐIỀU KHOẢN KHÁC & GHI CHÚ */}
                  <div>
                    <div className="border-b border-zinc-100 pb-1 text-tmmc-light font-black uppercase text-[10px] tracking-wider mb-2">
                      V. ĐIỀU KHOẢN KHÁC & GHI CHÚ
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label>Mã số thuế đối tác:</label>
                        <Input
                          value={editingContract.taxCode || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              taxCode: e.target.value,
                            })
                          }
                          placeholder="Mã số thuế bên B..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Quyết định ủy quyền (nếu có):</label>
                        <Input
                          value={editingContract.powerOfAttorney || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              powerOfAttorney: e.target.value,
                            })
                          }
                          placeholder="VD: UQ-01..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Điều khoản thanh toán:</label>
                        <Input
                          value={editingContract.paymentTerm || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              paymentTerm: e.target.value,
                            })
                          }
                          placeholder="VD: Thanh toán 100% trong vòng 30 ngày..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label>Phương thức thanh toán:</label>
                        <Input
                          value={editingContract.paymentMethod || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              paymentMethod: e.target.value,
                            })
                          }
                          placeholder="VD: Chuyển khoản ngân hàng"
                        />
                      </div>

                      <div className="space-y-1 md:col-span-2">
                        <label>Điều khoản chấm dứt:</label>
                        <Input
                          value={editingContract.terminationClause || ""}
                          onChange={(e) =>
                            setEditingContract({
                              ...editingContract,
                              terminationClause: e.target.value,
                            })
                          }
                          placeholder="Các quy định về chấm dứt hợp đồng..."
                        />
                      </div>
                    </div>

                    <div className="mt-3 space-y-1">
                      <label>Ghi chú phụ lục:</label>
                      <textarea
                        rows={2}
                        className="w-full border border-zinc-200 rounded-none p-2 bg-zinc-50 font-normal focus:outline-none focus:ring-1 focus:ring-tmmc-light"
                        value={editingContract.notes || ""}
                        onChange={(e) =>
                          setEditingContract({
                            ...editingContract,
                            notes: e.target.value,
                          })
                        }
                        placeholder="Các điều khoản thanh toán chính, điều khoản phạt vi phạm..."
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex gap-2.5">
                  <Button
                    type="button"
                    onClick={() => {
                      setIsEditContractModalOpen(false);
                      setEditingContract(null);
                    }}
                    variant="default"
                    className="flex-1"
                  >
                    Hủy bỏ
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1 bg-tmmc-dark hover:bg-tmmc-dark"
                  >
                    Lưu thay đổi
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DIALOG XEM TRƯỚC VÀ IN CHỨNG TỪ (PR, PO, THANH TOÁN) */}
      <AnimatePresence>
        {printItem && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-none border border-zinc-200 shadow-2xl p-6 w-full max-w-3xl space-y-6 relative max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-4 border-b border-zinc-100 no-print-element">
                <span className="flex items-center gap-1.5 text-xs text-indigo-650 font-black uppercase tracking-wider">
                  <Printer className="w-4 h-4 text-tmmc-light" /> Bản xem trước
                  in ấn chuẩn hóa hệ thống
                </span>
                <button
                  onClick={() => setPrintItem(null)}
                  className="p-1 px-2.5 bg-zinc-100 hover:bg-rose-50 text-zinc-500 hover:text-rose-600 rounded-none transition-colors font-extrabold text-xs"
                >
                  Đóng lại
                </button>
              </div>

              {/* Thanh thao tác in */}
              <div className="flex items-center justify-end bg-zinc-50 border border-zinc-100 p-3 rounded-none gap-3 no-print-element">
                <div className="flex gap-2 shrink-0">
                  <Button
                    onClick={() => setPrintItem(null)}
                    variant="outline"
                    className="text-xs font-bold h-9 border-zinc-300 text-zinc-700 bg-white"
                  >
                    Hủy
                  </Button>
                  <Button
                    onClick={() => {
                      window.print();
                    }}
                    className="bg-tmmc-dark hover:bg-tmmc-dark font-black h-9 text-xs flex items-center gap-1.5 text-white"
                  >
                    <Printer className="w-4 h-4 text-white" /> In
                  </Button>
                </div>
              </div>

              {/* BẢN KHUÔN IN TIÊU CHUẨN ĐƯỢC CÔ LẬP TRÊN GIẤY A4 */}
              <div
                id="print-capture-area"
                className="bg-white text-zinc-900 p-8 border border-zinc-250 rounded-none font-sans text-xs space-y-6 select-text"
              >
                <style>{`
                  @media print {
                    body {
                      visibility: hidden !important;
                    }
                    #print-capture-area, #print-capture-area * {
                      visibility: visible !important;
                    }
                    html, body, #root, div, section, main, article {
                      overflow: visible !important;
                      height: auto !important;
                      max-height: none !important;
                      min-height: 0 !important;
                      position: static !important;
                      transform: none !important;
                      box-shadow: none !important;
                      filter: none !important;
                      backdrop-filter: none !important;
                    }
                    #print-capture-area {
                      position: absolute !important;
                      left: 0 !important;
                      top: 0 !important;
                      width: 100% !important;
                      border: none !important;
                      margin: 0 !important;
                      padding: 15px !important;
                      background: white !important;
                      color: black !important;
                    }
                    .no-print-element {
                      display: none !important;
                      visibility: hidden !important;
                    }
                  }
                `}</style>

                {printItem.type === "PO" ? (
                  <div className="space-y-6 text-zinc-900 font-sans text-[11px] select-text">
                    {/* Top Header Section */}
                    <div className="grid grid-cols-12 gap-4 items-start border-b-2 border-zinc-950 pb-4">
                      {/* Left: Hospital Info with beautiful vector TMMC logo */}
                      <div className="col-span-4 space-y-1">
                        <div className="flex flex-col items-start gap-1">
                          <img
                            src="https://vms.bvtamtrisaigon.com.vn/img/Logo.png?v=mtvwGoNfP42VuSwVpU0tSYykOOlTjWA8OEulGKWrLPo"
                            alt="TMMC Healthcare"
                            className="h-24 object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <p className="font-black text-[10px] text-zinc-950 uppercase mt-2">
                          Tam Tri Sai Gon General Hospital
                        </p>
                        <p className="text-[9px] text-zinc-600 font-bold">
                          171/3 Truong Chinh, D.12
                        </p>
                      </div>

                      {/* Center: Title */}
                      <div className="col-span-4 text-center py-2 self-center">
                        <h1 className="text-xs font-black tracking-widest text-zinc-800 leading-none">
                          PURCHASING ORDER
                        </h1>
                        <h2 className="text-base font-black tracking-tight text-zinc-950 uppercase mt-1">
                          ĐƠN ĐẶT HÀNG
                        </h2>
                      </div>

                      {/* Right: Metadata Table with solid borders */}
                      <div className="col-span-4">
                        <table className="w-full border-collapse border-2 border-zinc-950 text-[10px]">
                          <tbody>
                            <tr className="border-b border-zinc-950">
                              <td className="border-r border-zinc-950 px-2 py-1 font-bold text-zinc-700 bg-zinc-50/80 w-1/2">Date/ Ngày</td>
                              <td className="px-2 py-1 font-bold text-zinc-900 w-1/2">
                                {printItem.data.poDate || printItem.data.issuedDate || format(new Date(), "dd/MM/yyyy")}
                              </td>
                            </tr>
                            <tr className="border-b border-zinc-950">
                              <td className="border-r border-zinc-950 px-2 py-1 font-bold text-zinc-700 bg-zinc-50/80">PR No./ Số PR</td>
                              <td className="px-2 py-1 font-black text-zinc-950 bg-yellow-50">
                                {printItem.data.prCode || "PR/SG-26-5431"}
                              </td>
                            </tr>
                            <tr className="border-b border-zinc-950">
                              <td className="border-r border-zinc-950 px-2 py-1 font-bold text-zinc-700 bg-zinc-50/80">PO No./ Số PO</td>
                              <td className="px-2 py-1 font-black text-zinc-950 bg-yellow-50 font-mono">
                                {printItem.data.poCode}
                              </td>
                            </tr>
                            <tr>
                              <td className="border-r border-zinc-950 px-2 py-1 font-bold text-zinc-700 bg-zinc-50/80">Sub/Chi Nhánh</td>
                              <td className="px-2 py-1 font-bold text-zinc-900 font-mono">
                                {(() => {
                                  const code = ((printItem.data.poCode || printItem.data.prCode || "")).toUpperCase();
                                  if (code.includes("SG")) return "SG";
                                  if (code.includes("DN")) return "DN";
                                  if (code.includes("NT")) return "NT";
                                  if (code.includes("DT")) return "DT";
                                  if (code.includes("HQ")) return "HQ";
                                  return "SG";
                                })()}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Supplier vs Buyer Table Section with solid borders */}
                    <div className="border-2 border-zinc-950">
                      <table className="w-full border-collapse text-[10px]">
                        <tbody>
                          <tr className="border-b-2 border-zinc-950">
                            {/* Supplier Column */}
                            <td className="w-1/2 p-3 border-r-2 border-zinc-950 valign-top space-y-1.5 align-top">
                              <p className="font-bold text-zinc-900">
                                Supplier name: <span className="font-extrabold text-zinc-950">{printItem.data.supplierName}</span>
                              </p>
                              <p className="font-medium text-zinc-700 mt-1">
                                Adress: <span className="text-zinc-900 font-semibold">
                                  {suppliers.find(s => s.name === printItem.data.supplierName)?.address || printItem.data.supplierAddress || "10/10 Trần Nhật Duật, phường Tân Định, Quận 1, TP. HCM"}
                                </span>
                              </p>
                              <p className="font-medium text-zinc-700">
                                Tax code: <span className="text-zinc-900 font-bold font-mono">
                                  {suppliers.find(s => s.name === printItem.data.supplierName)?.taxCode || printItem.data.supplierTaxCode || "0101760825-001"}
                                </span>
                              </p>
                              <p className="font-medium text-zinc-700">
                                Contact person: <span className="text-zinc-900 font-semibold">
                                  {suppliers.find(s => s.name === printItem.data.supplierName)?.representative || suppliers.find(s => s.name === printItem.data.supplierName)?.contactName || printItem.data.supplierContact || "Phan Văn Nam"}
                                </span>
                              </p>
                              <p className="font-medium text-zinc-700">
                                Email: <span className="text-zinc-900 font-semibold font-mono">
                                  {suppliers.find(s => s.name === printItem.data.supplierName)?.email || printItem.data.supplierEmail || "info@nhaphong.com"}
                                </span>
                              </p>
                            </td>

                            {/* Buyer Column */}
                            <td className="w-1/2 p-3 valign-top space-y-1.5 align-top">
                              <p className="font-bold text-zinc-900">
                                Buyer: <span className="font-extrabold text-zinc-950">CÔNG TY TNHH BỆNH VIỆN ĐA KHOA TÂM TRÍ SÀI GÒN</span>
                              </p>
                              <p className="font-medium text-zinc-700 mt-1">
                                Adress: <span className="text-zinc-900 font-semibold">171/3 Trường Chinh, P. Đông Hưng Thuận, TP. HCM</span>
                              </p>
                              <p className="font-medium text-zinc-700">
                                Tax code: <span className="text-zinc-900 font-bold font-mono">0303 203 915</span>
                              </p>
                              <p className="font-medium text-zinc-700">
                                Contact person: <span className="text-zinc-900 font-semibold">Phòng Hành Chính - Mua Hàng</span>
                              </p>
                              <p className="font-medium text-zinc-700">
                                Email: <span className="text-zinc-900 font-semibold font-mono">purchasing@tamtrisaigon.com.vn</span>
                              </p>
                            </td>
                          </tr>
                          {/* Payment term & Delivery row */}
                          <tr className="bg-zinc-50/50">
                            <td className="p-2 border-r-2 border-zinc-950 font-bold text-zinc-850">
                              Payment term: <span className="font-normal text-zinc-900">{printItem.data.paymentMethod || printItem.data.paymentConditions || "Chuyển khoản"}</span>
                            </td>
                            <td className="p-2 font-bold text-zinc-850">
                              Delivery at the buyer's place: <span className="font-normal text-zinc-900">Tâm Trí Sài Gòn</span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Products Grid Table with solid borders */}
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border-2 border-zinc-950 text-[10px]">
                        <thead>
                          <tr className="bg-zinc-100 border-b-2 border-zinc-950 text-center font-extrabold text-[8.5px] leading-tight">
                            <th className="border-2 border-zinc-950 p-1 w-[4%]">No.<br />STT</th>
                            <th className="border-2 border-zinc-950 p-1 w-[9%]">Item code<br />Mã Hàng</th>
                            <th className="border-2 border-zinc-950 p-1 w-[26%]">Item name<br />Tên Hàng</th>
                            <th className="border-2 border-zinc-950 p-1 w-[5%]">Q'ty<br />Số lượng</th>
                            <th className="border-2 border-zinc-950 p-1 w-[5%]">Unit<br />ĐVT</th>
                            <th className="border-2 border-zinc-950 p-1 w-[10%]">Unit Price<br />Đơn giá</th>
                            <th className="border-2 border-zinc-950 p-1 w-[11%]">Total B4 VAT<br />thành tiền (not VAT)</th>
                            <th className="border-2 border-zinc-950 p-1 w-[6%]">Thuế suất<br />VAT rate</th>
                            <th className="border-2 border-zinc-950 p-1 w-[12%]">Total after VAT<br />Thành tiền</th>
                            <th className="border-2 border-zinc-950 p-1 w-[6%]">Stock<br />Tồn kho</th>
                            <th className="border-2 border-zinc-950 p-1 w-[6%]">Level stock<br />Cơ số tồn</th>
                            <th className="border-2 border-zinc-950 p-1 w-[8%]">Expected delivery date<br />Ngày giao dự kiến</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(!printItem.data.items || printItem.data.items.length === 0) ? (
                            <tr className="text-center font-bold">
                              <td className="border-2 border-zinc-950 p-2">1</td>
                              <td className="border-2 border-zinc-950 p-2 font-mono">{printItem.data.serialNo || printItem.data.equipmentModel || "—"}</td>
                              <td className="border-2 border-zinc-950 p-2 text-left font-black text-zinc-950 uppercase">
                                {printItem.data.itemNamePr || printItem.data.itemNameInvoice || printItem.data.title || "Thiết bị vật tư mua sắm tiêu chuẩn"}
                                {printItem.data.spec && (
                                  <span className="block text-[8.5px] text-zinc-500 font-normal mt-0.5">Specs: {printItem.data.spec}</span>
                                )}
                              </td>
                              <td className="border-2 border-zinc-950 p-2 text-zinc-950 font-black">{printItem.data.quantity || 1}</td>
                              <td className="border-2 border-zinc-950 p-2">{printItem.data.unit || "Bộ"}</td>
                              <td className="border-2 border-zinc-950 p-2 text-right font-mono">
                                {printItem.data.unitPrice ? formatVND(printItem.data.unitPrice) : "—"}
                              </td>
                              <td className="border-2 border-zinc-950 p-2 text-right font-mono">
                                {printItem.data.subtotal ? formatVND(printItem.data.subtotal) : formatVND(printItem.data.totalAmount || 0)}
                              </td>
                              <td className="border-2 border-zinc-950 p-2 font-bold">{printItem.data.vatRate || "0%"}</td>
                              <td className="border-2 border-zinc-950 p-2 text-right text-zinc-950 font-black font-mono">
                                {formatVND(printItem.data.totalAmount)}
                              </td>
                              <td className="border-2 border-zinc-950 p-2">{printItem.data.stock || "0"}</td>
                              <td className="border-2 border-zinc-950 p-2">{printItem.data.levelStock || "0"}</td>
                              <td className="border-2 border-zinc-950 p-2 font-medium text-[8.5px]">
                                {printItem.data.expectedCompletionDate || printItem.data.deliveryDate || "—"}
                              </td>
                            </tr>
                          ) : (
                            printItem.data.items.map((item: any, idx: number) => {
                              const itemQty = item.quantity || 1;
                              const itemPrice = item.unitPrice || 0;
                              const itemSubtotal = itemQty * itemPrice;
                              const vatVal = parseInt(printItem.data.vatRate) || 0;
                              const itemTotal = itemSubtotal * (1 + vatVal / 100);
                              return (
                                <tr key={idx} className="text-center font-bold">
                                  <td className="border-2 border-zinc-950 p-2">{idx + 1}</td>
                                  <td className="border-2 border-zinc-950 p-2 font-mono">{item.itemCode || "—"}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-left font-black text-zinc-950 uppercase">{item.itemName}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-zinc-950 font-black">{itemQty}</td>
                                  <td className="border-2 border-zinc-950 p-2">{item.unit || "Bộ"}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-right font-mono">{itemPrice ? formatVND(itemPrice) : "—"}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-right font-mono">{formatVND(itemSubtotal)}</td>
                                  <td className="border-2 border-zinc-950 p-2">{printItem.data.vatRate || "0%"}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-right text-zinc-950 font-black font-mono">{formatVND(itemTotal || itemSubtotal)}</td>
                                  <td className="border-2 border-zinc-950 p-2">{item.stock || "0"}</td>
                                  <td className="border-2 border-zinc-950 p-2">{item.levelStock || "—"}</td>
                                  <td className="border-2 border-zinc-950 p-2 font-medium text-[8.5px]">{printItem.data.expectedCompletionDate || "—"}</td>
                                </tr>
                              );
                            })
                          )}

                          {/* Row: Total after discount/ Tổng sau khi trừ chiết khấu */}
                          <tr className="bg-zinc-100 font-extrabold text-zinc-950 text-[10px]">
                            <td colSpan={8} className="border-2 border-zinc-950 p-2.5 text-right font-black">
                              Total after discount / Tổng sau khi trừ chiết khấu:
                            </td>
                            <td className="border-2 border-zinc-950 p-2.5 text-right font-black font-mono text-[11px] bg-yellow-50">
                              {formatVND(printItem.data.totalAmount)}
                            </td>
                            <td colSpan={3} className="border-2 border-zinc-950 bg-zinc-50"></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Note/Lưu ý section */}
                    <div className="border-2 border-zinc-950 p-3 rounded-none bg-zinc-50/20">
                      <span className="font-extrabold text-zinc-900 text-[10px] block">Note/Lưu ý:</span>
                      <p className="text-zinc-800 leading-relaxed font-semibold text-[9.5px] whitespace-pre-line mt-1">
                        {printItem.data.notes || "Hao mòn do sử dụng lâu ngày: kêu to, không ra nước, không chạy mũi khoan, không hoạt động. Giao hàng đúng cam kết và chất lượng theo biên bản thỏa thuận. Xuất hóa đơn tài chính hợp lệ và đúng hạn định."}
                      </p>
                    </div>

                    {/* Signatures Section */}
                    <div className="space-y-6 pt-2">
                      {/* Sub/Branch Approvals */}
                      <div className="space-y-2">
                        <p className="font-black text-zinc-900 text-[10px] uppercase border-b-2 border-zinc-800 pb-1 italic">
                          Approved : For POs at Subs/ Đối với những PO tại chi nhánh
                        </p>
                        <div className="grid grid-cols-4 gap-4 text-center">
                          <div className="space-y-1">
                            <p className="font-extrabold text-zinc-950 text-[10px] leading-tight underline underline-offset-4 decoration-zinc-400">Purchaser/ HOP</p>
                            <p className="text-[9px] text-zinc-500 font-bold italic leading-tight">Nhân viên mua hàng/ HC</p>
                            <div className="h-16 flex items-end justify-center pb-1">
                              <span className="text-[9px] text-emerald-600 font-bold italic tracking-wide">✓ Đã ký duyệt điện tử</span>
                            </div>
                            <p className="font-extrabold text-zinc-800 text-[11px]">&nbsp;</p>
                          </div>

                          <div className="space-y-1">
                            <p className="font-extrabold text-zinc-950 text-[10px] leading-tight underline underline-offset-4 decoration-zinc-400">Operations Team</p>
                            <p className="text-[9px] text-zinc-500 font-bold italic leading-tight">Phòng vận hành</p>
                            <div className="h-16 flex items-end justify-center pb-1">
                              <span className="text-[9px] text-emerald-600 font-bold italic tracking-wide">✓ Đã ký duyệt điện tử</span>
                            </div>
                            <p className="font-extrabold text-zinc-800 text-[11px]">&nbsp;</p>
                          </div>

                          <div className="space-y-1">
                            <p className="font-extrabold text-zinc-950 text-[10px] leading-tight underline underline-offset-4 decoration-zinc-400">Accounting Team</p>
                            <p className="text-[9px] text-zinc-500 font-bold italic leading-tight">BP Kế Toán</p>
                            <div className="h-16 flex items-end justify-center pb-1">
                              <span className="text-[9px] text-emerald-600 font-bold italic tracking-wide">✓ Đã kiểm soát ngân khoản</span>
                            </div>
                            <p className="font-extrabold text-zinc-800 text-[11px]">&nbsp;</p>
                          </div>

                          <div className="space-y-1">
                            <p className="font-extrabold text-zinc-950 text-[10px] leading-tight underline underline-offset-4 decoration-zinc-400">Approval by CEO /</p>
                            <p className="text-[9px] text-zinc-500 font-bold italic leading-tight">Giám đốc điều hành</p>
                            <div className="h-16 flex items-end justify-center pb-1">
                              <span className="text-[9px] text-emerald-600 font-bold italic tracking-wide">✓ Đã phê duyệt chính thức</span>
                            </div>
                            <p className="font-extrabold text-zinc-800 text-[11px]">&nbsp;</p>
                          </div>
                        </div>
                      </div>

                      {/* Group Approvals */}
                      <div className="space-y-2 pt-2 border-t border-zinc-150">
                        <p className="font-black text-zinc-900 text-[10px] uppercase border-b border-zinc-300 pb-1 italic">
                          Approved : For POs at Group/ Đối với những PO do Tập đoàn phát hành
                        </p>
                        <div className="grid grid-cols-3 gap-6 text-center max-w-3xl mx-auto mt-2">
                          <div className="space-y-1">
                            <p className="font-bold text-zinc-900 text-[10px] leading-tight underline underline-offset-4 decoration-zinc-400">Controller/ Kiểm soát</p>
                            <p className="text-[9px] text-zinc-500 font-medium italic leading-tight">(Mua hàng tập đoàn)</p>
                            <div className="h-12 mt-2"></div>
                            <p className="text-zinc-300 font-medium text-[9px]">........................................</p>
                          </div>

                          <div className="space-y-1">
                            <p className="font-bold text-zinc-900 text-[10px] leading-tight underline underline-offset-4 decoration-zinc-400">Finance Team/ BP Tài chính</p>
                            <div className="h-12 mt-5"></div>
                            <p className="text-zinc-300 font-medium text-[9px]">........................................</p>
                          </div>

                          <div className="space-y-1">
                            <p className="font-bold text-zinc-900 text-[10px] leading-tight underline underline-offset-4 decoration-zinc-400">GCEO / Tổng Giám đốc</p>
                            <div className="h-12 mt-5"></div>
                            <p className="text-zinc-300 font-medium text-[9px]">........................................</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : printItem.type === "PR" ? (
                  <div className="space-y-6 text-zinc-900 font-sans text-[11px] select-text">
                    {/* Top Header Section */}
                    <div className="grid grid-cols-12 gap-4 items-start border-b-2 border-zinc-950 pb-4">
                      {/* Left: TMMC hospital logo and address */}
                      <div className="col-span-8 space-y-1">
                        <div className="flex items-start gap-2.5">
                          <div className="flex flex-col items-center shrink-0">
                            <img
                              src="https://vms.bvtamtrisaigon.com.vn/img/Logo.png?v=mtvwGoNfP42VuSwVpU0tSYykOOlTjWA8OEulGKWrLPo"
                              alt="TMMC Healthcare"
                              className="h-24 object-contain"
                              referrerPolicy="no-referrer"
                            />
                          </div>

                          <div className="text-left font-sans space-y-0.5 mt-1">
                            <p className="font-extrabold text-[12px] text-zinc-900 leading-tight">Tam Tri Sai Gon General Hospital</p>
                            <p className="font-bold text-[9px] text-zinc-600 leading-normal">171/3 Truong Chinh, D.12</p>
                          </div>
                        </div>
                      </div>

                      {/* Right: PR label */}
                      <div className="col-span-4 text-right space-y-1">
                        <span className="text-[9.5px] bg-yellow-50 border-2 border-zinc-950 px-3 py-1 rounded font-black text-zinc-900 font-mono tracking-wider">
                          MÃ HS: {printItem.data.code}
                        </span>
                        <p className="text-[8.5px] text-zinc-500 font-bold mt-1">
                          Hệ thống Procurement ERP
                        </p>
                      </div>
                    </div>

                    {/* Centered Document Title */}
                    <div className="text-center space-y-1 py-1">
                      <h1 className="text-sm font-black tracking-widest text-zinc-900 uppercase">
                        PURCHASING REQUEST
                      </h1>
                      <h2 className="text-lg font-black tracking-normal text-zinc-950 italic">
                        Đơn Đề Xuất
                      </h2>
                    </div>

                    {/* Requestor / Metadata Form Box */}
                    <table className="w-full border-collapse border-2 border-zinc-950 text-[10px] text-left font-sans">
                      <tbody>
                        <tr className="border-b border-zinc-950">
                          <td className="p-2 border-r border-zinc-950 w-[18%] font-extrabold text-zinc-800">
                            Requestor:<br />
                            <span className="font-normal italic text-zinc-500 text-[8.5px]">Người yêu cầu</span>
                          </td>
                          <td className="p-2 border-r border-zinc-950 w-[42%] font-black text-zinc-950 uppercase text-[10.5px]">
                            {printItem.data.proposerName || "Cán bộ nghiệp vụ"}
                          </td>
                          <td className="p-2 border-r border-zinc-950 w-[12%] font-extrabold text-zinc-800">
                            Date:<br />
                            <span className="font-normal italic text-zinc-500 text-[8.5px]">Ngày</span>
                          </td>
                          <td className="p-2 w-[28%] font-black text-zinc-900 text-center text-[10.5px]">
                            {printItem.data.date || format(new Date(), "dd/MM/yyyy")}
                          </td>
                        </tr>
                        <tr className="border-b border-zinc-950">
                          <td className="p-2 border-r border-zinc-950 font-extrabold text-zinc-800">
                            Phone number:<br />
                            <span className="font-normal italic text-zinc-500 text-[8.5px]">Số di động</span>
                          </td>
                          <td className="p-2 border-r border-zinc-950 font-black text-zinc-950 font-mono text-[10.5px]">
                            {printItem.data.proposerPhone || "—"}
                          </td>
                          <td className="p-2 border-r border-zinc-950 font-extrabold text-zinc-800">
                            PR No.:<br />
                            <span className="font-normal italic text-zinc-500 text-[8.5px]">Số PR</span>
                          </td>
                          <td className="p-2 font-black text-zinc-950 text-center font-mono text-[10.5px] bg-yellow-50">
                            {printItem.data.code}
                          </td>
                        </tr>
                        <tr className="border-b border-zinc-950">
                          <td className="p-2 border-r border-zinc-950 font-extrabold text-zinc-800">
                            Department:<br />
                            <span className="font-normal italic text-zinc-500 text-[8.5px]">Bộ phận</span>
                          </td>
                          <td colSpan={3} className="p-2 font-black text-zinc-900 text-[10.5px]">
                            {departments.find(
                              (d) => d.id === printItem.data.proposingDepartmentId || d.id === printItem.data.departmentId
                            )?.name || "Hành chính viện"}
                          </td>
                        </tr>
                        <tr>
                          <td className="p-2.5 border-r border-zinc-950 font-extrabold text-zinc-800">
                            Clarify:<br />
                            <span className="font-normal italic text-zinc-500 text-[8.5px]">Làm rõ lý do</span>
                          </td>
                          <td colSpan={3} className="p-2.5 font-bold text-zinc-850 leading-relaxed whitespace-pre-line text-[10px]">
                            {printItem.data.reason || printItem.data.title || "—"}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* Products Grid Table */}
                    <div className="space-y-2">
                      <p className="font-extrabold text-zinc-950 text-[12px]">
                        Danh sách mặt hàng đề xuất mua sắm:
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse border-2 border-zinc-950">
                          <thead>
                            <tr className="bg-zinc-100 text-center font-extrabold text-zinc-900 text-[11px] leading-tight">
                              <th className="border-2 border-zinc-950 p-1.5 w-10 text-center">No.<br />STT</th>
                              <th className="border-2 border-zinc-950 p-1.5 text-left">Code/Tên hàng<br /><span className="text-[10px] font-normal italic">Tên mặt hàng, quy cách</span></th>
                              <th className="border-2 border-zinc-950 p-1.5 w-16">Q'ty<br />Số lượng</th>
                              <th className="border-2 border-zinc-950 p-1.5 w-16">Unit<br />ĐVT</th>
                              <th className="border-2 border-zinc-950 p-1.5 w-24">Remarks<br />Ghi chú</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(!printItem.data.items || printItem.data.items.length === 0) ? (
                              <tr className="text-center font-bold">
                                <td className="border-2 border-zinc-950 p-2">1</td>
                                <td className="border-2 border-zinc-950 p-2 text-left font-black text-zinc-900 uppercase">
                                  {printItem.data.title || "Hàng hóa dịch vụ mua sắm theo đề xuất"}
                                </td>
                                <td className="border-2 border-zinc-950 p-2 text-zinc-950 font-black">1</td>
                                <td className="border-2 border-zinc-950 p-2">Bộ</td>
                                <td className="border-2 border-zinc-950 p-2 text-left font-normal italic text-zinc-400">—</td>
                              </tr>
                            ) : (
                              printItem.data.items.map((item: any, idx: number) => (
                                <tr key={idx} className="text-center font-bold">
                                  <td className="border-2 border-zinc-950 p-2">{idx + 1}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-left font-black text-zinc-900 uppercase">{item.itemName}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-zinc-950 font-black">{item.quantity || 1}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-zinc-800">{item.unit || "Bộ"}</td>
                                  <td className="border-2 border-zinc-950 p-2 text-left font-normal italic text-zinc-600">{item.remarks || "—"}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Standard Notes & System Credits */}
                    <div className="space-y-1 text-[9px] leading-relaxed text-zinc-500 pt-3 border-t-2 border-zinc-950">
                      <p className="font-extrabold text-zinc-700">
                        Hồ sơ tài liệu làm căn cứ giải trình đi kèm:
                      </p>
                      <p className="font-normal italic">
                        {printItem.data.attachment
                          ? `- Hồ sơ gồm có tệp chứng từ đính kèm đã kiểm chứng: ${printItem.data.attachment}`
                          : "- Bản in hệ thống tự sinh số hóa (Không đính kèm tệp chứng từ rời)"}
                        <br />- Hồ sơ này được khởi lập, theo dõi phê duyệt tự động trên hệ thống ERP MedEHR Hospital, tuân thủ đúng định biên quản lý kinh tế của Ban Điều Hành Bệnh Viện Đa Khoa Tâm Trí Sài Gòn.
                      </p>
                    </div>

                    {/* Signatures Sections with 5 physical columns */}
                    <div className="space-y-2 pt-2">
                      <p className="font-extrabold text-zinc-950 text-[10.5px] uppercase border-b-2 border-zinc-950 pb-1 italic">
                        Approved : For PRs at Subs / Đối với những PR tại chi nhánh
                      </p>
                      <div className="grid grid-cols-5 gap-2 text-center mt-3">
                        <div className="space-y-1">
                          <p className="font-black text-zinc-900 text-[10.5px] leading-tight underline underline-offset-2">Requestor</p>
                          <p className="text-[9.5px] text-zinc-500 font-bold italic leading-none">Người đề nghị</p>
                          <div className="h-20 flex items-end justify-center pb-1">
                            <span className="text-[9.5px] text-emerald-600 font-extrabold italic tracking-wide">✓ Đã ký đề nghị</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <p className="font-black text-zinc-900 text-[10.5px] leading-tight underline underline-offset-2">Head of Dept.</p>
                          <p className="text-[9.5px] text-zinc-500 font-bold italic leading-none">Trưởng phòng</p>
                          <div className="h-20 flex items-end justify-center pb-1">
                            <span className="text-[9.5px] text-emerald-600 font-extrabold italic tracking-wide">✓ Đã phê duyệt khoa</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <p className="font-black text-zinc-900 text-[10.5px] leading-tight underline underline-offset-2">Head of Controller</p>
                          <p className="text-[9.5px] text-zinc-500 font-bold italic leading-none">Người kiểm soát</p>
                          <div className="h-20 flex items-end justify-center pb-1">
                            <span className="text-[9.5px] text-emerald-600 font-extrabold italic tracking-wide">✓ Đã kiểm soát soát xét</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <p className="font-black text-zinc-900 text-[10.5px] leading-tight underline underline-offset-2">Purchaser</p>
                          <p className="text-[9.5px] text-zinc-500 font-bold italic leading-none">Nhân viên mua hàng</p>
                          <div className="h-20 flex items-end justify-center pb-1">
                            <span className="text-[9.5px] text-emerald-600 font-extrabold italic tracking-wide">✓ Đã tiếp nhận xử lý</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <p className="font-black text-zinc-900 text-[10.5px] leading-tight underline underline-offset-2">Head of Operations/ CMO</p>
                          <p className="text-[9.5px] text-zinc-500 font-bold italic leading-none">TP. Vận hành/ CMO</p>
                          <div className="h-20 flex items-end justify-center pb-1">
                            <span className="text-[9.5px] text-emerald-600 font-extrabold italic tracking-wide">✓ BGĐ Phê Duyệt</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Header Box (3 Columns, Bordered) */}
                    <table className="w-full border-2 border-zinc-950 border-collapse text-[10px]">
                      <tbody>
                        <tr>
                          <td className="w-[20%] border-2 border-zinc-950 p-2 text-center align-middle">
                            <div className="flex flex-col items-center">
                              <img
                                src="https://vms.bvtamtrisaigon.com.vn/img/Logo.png?v=mtvwGoNfP42VuSwVpU0tSYykOOlTjWA8OEulGKWrLPo"
                                alt="TMMC Healthcare"
                                className="h-24 object-contain mx-auto"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                          </td>
                          <td className="w-[55%] border-2 border-zinc-950 p-3 text-center">
                            <h2 className="font-extrabold text-[10.5px] text-zinc-900 uppercase">Công ty TNHH BV ĐK Tâm Trí Sài Gòn</h2>
                            <p className="text-[8.5px] text-zinc-600">171/3 Trường Chinh, P. Đông Hưng Thuận, TP. HCM</p>
                            <p className="text-[8.5px] text-zinc-600 mb-2">ĐT: 028 601100</p>
                            <h1 className="text-xs font-black tracking-wider text-zinc-950 uppercase border-t border-zinc-300 pt-1.5">
                              PHIẾU ĐỀ NGHỊ HOÀN ỨNG - THANH TOÁN
                            </h1>
                          </td>
                          <td className="w-[25%] border-2 border-zinc-950 p-2 text-left space-y-1 text-[8px] leading-tight">
                            <p><span className="font-bold">Mẫu:</span> 0002/2017/BM-AC</p>
                            <p><span className="font-bold">Ngày ban hành:</span> 12/08/2017</p>
                            <p><span className="font-bold">Soạn thảo:</span> KTAC</p>
                            <p><span className="font-bold">Duyệt:</span> CFO và CEO</p>
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* Kính gửi */}
                    <div className="text-left font-bold text-[10.5px] mt-3 space-y-1 pl-4">
                      <p className="italic">
                        Kính gửi: <span className="ml-1">- Ban Tổng Giám Đốc Công ty</span>
                      </p>
                      <p className="italic">
                        <span className="ml-14">- Phòng Tài chính - Kế toán</span>
                      </p>
                    </div>

                    {/* Core Properties Table */}
                    <table className="w-full border-2 border-zinc-950 border-collapse mt-3 text-[10px]">
                      <tbody>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold w-[25%] bg-zinc-50/50">Người đề nghị:</td>
                          <td className="border-2 border-zinc-950 p-2 w-[35%] font-medium">{printItem.data.proposerName || "Cán bộ nghiệp vụ"}</td>
                          <td className="border-2 border-zinc-950 p-2 font-bold w-[15%] bg-zinc-50/50">Phòng ban:</td>
                          <td className="border-2 border-zinc-950 p-2 w-[25%] font-medium">{printItem.data.departmentName || "Văn phòng hành chính"}</td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Đề nghị được thanh toán khoản chi phí:</td>
                          <td className="border-2 border-zinc-950 p-2 font-medium" colSpan={3}>
                            {printItem.data.paymentPurpose || "Thanh toán đợt mua hàng theo kế hoạch chung."}
                          </td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Số tiền thanh toán:</td>
                          <td className="border-2 border-zinc-950 p-2 font-black text-zinc-950" colSpan={3}>
                            {formatVND(Number(printItem.data.amount || 0))}
                          </td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Bằng Chữ:</td>
                          <td className="border-2 border-zinc-950 p-2 font-bold italic text-zinc-800" colSpan={3}>
                            {convertNumberToVietnameseWords(Number(printItem.data.amount || 0))}
                          </td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50" rowSpan={2}>Tạm ứng (nếu có)</td>
                          <td className="border-2 border-zinc-950 p-2 font-medium" colSpan={3}>
                            <span className="font-bold mr-2">Số tiền tạm ứng:</span>
                            {printItem.data.advanceAmount ? formatVND(Number(printItem.data.advanceAmount)) : "0 ₫"}
                          </td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-medium" colSpan={3}>
                            <span className="font-bold mr-2">Số tiền thực chi:</span>
                            {formatVND(Number(printItem.data.amount || 0) + Number(printItem.data.advanceAmount || 0))}
                          </td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Hình thức thanh toán:</td>
                          <td className="border-2 border-zinc-950 p-2" colSpan={3}>
                            <div className="flex gap-6 font-bold text-[9.5px]">
                              <label className="flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={printItem.data.paymentMethod === "cash"}
                                  disabled
                                  className="rounded text-tmmc-light focus:ring-0 w-3 h-3 border-zinc-950"
                                />
                                <span>Tiền mặt</span>
                              </label>
                              <label className="flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={printItem.data.paymentMethod === "transfer"}
                                  disabled
                                  className="rounded text-tmmc-light focus:ring-0 w-3 h-3 border-zinc-950"
                                />
                                <span>Chuyển khoản</span>
                              </label>
                              <label className="flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={printItem.data.paymentMethod === "refund"}
                                  disabled
                                  className="rounded text-tmmc-light focus:ring-0 w-3 h-3 border-zinc-950"
                                />
                                <span>Hoàn tạm ứng</span>
                              </label>
                            </div>
                          </td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Người thụ hưởng:</td>
                          <td className="border-2 border-zinc-950 p-2 font-medium" colSpan={3}>{printItem.data.beneficiaryName || printItem.data.supplierName}</td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Số TK người thụ hưởng:</td>
                          <td className="border-2 border-zinc-950 p-2 font-mono font-bold" colSpan={3}>{printItem.data.beneficiaryAccount || "—"}</td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Ngân hàng:</td>
                          <td className="border-2 border-zinc-950 p-2 font-medium" colSpan={3}>{printItem.data.beneficiaryBank || "—"}</td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Chứng từ kèm theo:</td>
                          <td className="border-2 border-zinc-950 p-2 font-medium" colSpan={3}>{printItem.data.attachedDocs || "Hóa đơn giá trị gia tăng kèm theo."}</td>
                        </tr>
                        <tr>
                          <td className="border-2 border-zinc-950 p-2 font-bold bg-zinc-50/50">Thời gian thanh toán:</td>
                          <td className="border-2 border-zinc-950 p-2 font-medium" colSpan={3}>{printItem.data.paymentDate || printItem.data.date}</td>
                        </tr>
                      </tbody>
                    </table>

                    {/* Detail Table */}
                    <div className="mt-3">
                      <p className="font-bold text-[10px] text-zinc-950 mb-1 italic">Chi tiết chứng từ đề nghị thanh toán:</p>
                      <table className="w-full border-2 border-zinc-950 border-collapse text-[9.5px]">
                        <thead>
                          <tr className="bg-zinc-50 font-bold text-center">
                            <th className="border-2 border-zinc-950 p-1.5 w-[5%]">Stt</th>
                            <th className="border-2 border-zinc-950 p-1.5 w-[45%] text-left">Diễn giải chi tiết nội dung thanh toán</th>
                            <th className="border-2 border-zinc-950 p-1.5 w-[15%] text-right">Thành tiền VNĐ</th>
                            <th className="border-2 border-zinc-950 p-1.5 w-[12%]">Loại chứng từ</th>
                            <th className="border-2 border-zinc-950 p-1.5 w-[13%]">Phòng/ban nhận ngân sách</th>
                            <th className="border-2 border-zinc-950 p-1.5 w-[10%]">Mã ngân sách</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const matchedPOForDetail = pos.find(p => p.poCode === printItem.data.poCode);
                            const detailItems = matchedPOForDetail?.items && matchedPOForDetail.items.length > 0 
                              ? matchedPOForDetail.items 
                              : [];
                            
                            if (detailItems.length > 0) {
                              return detailItems.map((item: any, idx: number) => (
                                <tr key={idx} className="text-center font-medium">
                                  <td className="border-2 border-zinc-950 p-1.5">{idx + 1}</td>
                                  <td className="border-2 border-zinc-950 p-1.5 text-left">
                                    {item.itemName || item.itemNamePr || "Sản phẩm / Dịch vụ mua sắm"}
                                    {item.spec && <span className="block text-[8px] text-zinc-500 font-normal">Spec: {item.spec}</span>}
                                  </td>
                                  <td className="border-2 border-zinc-950 p-1.5 font-bold text-right">
                                    {formatVND(Number(item.subtotal || item.totalAmount || (item.quantity * item.unitPrice) || 0))}
                                  </td>
                                  <td className="border-2 border-zinc-950 p-1.5">Hóa đơn VAT</td>
                                  <td className="border-2 border-zinc-950 p-1.5">{printItem.data.departmentName || "Phòng Hành Chính"}</td>
                                  <td className="border-2 border-zinc-950 p-1.5 font-mono">NS-2026</td>
                                </tr>
                              ));
                            } else {
                              return (
                                <tr className="text-center font-medium">
                                  <td className="border-2 border-zinc-950 p-1.5">1</td>
                                  <td className="border-2 border-zinc-950 p-1.5 text-left">
                                    {printItem.data.paymentPurpose || "Thanh toán đợt mua sắm theo đơn hàng PO " + printItem.data.poCode}
                                  </td>
                                  <td className="border-2 border-zinc-950 p-1.5 font-bold text-right">
                                    {formatVND(Number(printItem.data.amount || 0))}
                                  </td>
                                  <td className="border-2 border-zinc-950 p-1.5">Hóa đơn VAT</td>
                                  <td className="border-2 border-zinc-950 p-1.5">{printItem.data.departmentName || "Phòng Hành Chính"}</td>
                                  <td className="border-2 border-zinc-950 p-1.5 font-mono">NS-2026</td>
                                </tr>
                              );
                            }
                          })()}
                        </tbody>
                      </table>
                    </div>

                    {/* Signatures (4 Columns) */}
                    <table className="w-full border-2 border-zinc-950 border-collapse mt-4 text-[10px]">
                      <thead>
                        <tr className="bg-zinc-50 text-center font-extrabold uppercase">
                          <th className="border-2 border-zinc-950 p-2 w-[25%]">Người Đề Nghị</th>
                          <th className="border-2 border-zinc-950 p-2 w-[25%]">Trưởng Bộ Phận</th>
                          <th className="border-2 border-zinc-950 p-2 w-[25%]">Phòng Kế Toán</th>
                          <th className="border-2 border-zinc-950 p-2 w-[25%]">Phó Giám Đốc</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="text-center">
                          {/* Người đề nghị */}
                          <td className="border-2 border-zinc-950 p-2 h-28 align-bottom">
                            <div className="h-14 flex items-center justify-center">
                              <span className="text-[8.5px] text-emerald-600 font-extrabold italic tracking-wide">✓ Đã lập đề nghị</span>
                            </div>
                            <div className="mt-1">
                              <p className="font-extrabold text-zinc-900 leading-tight">&nbsp;</p>
                              <p className="text-[8px] text-zinc-500 font-bold">&nbsp;</p>
                            </div>
                          </td>
                          
                          {/* Trưởng Bộ Phận */}
                          <td className="border-2 border-zinc-950 p-2 h-28 align-bottom">
                            <div className="h-14 flex items-center justify-center">
                              <span className="text-[8.5px] text-emerald-600 font-extrabold italic tracking-wide">✓ Đã duyệt nội dung</span>
                            </div>
                            <div className="mt-1">
                              <p className="font-extrabold text-zinc-850 leading-tight">&nbsp;</p>
                              <p className="text-[8px] text-zinc-400 font-medium">&nbsp;</p>
                            </div>
                          </td>

                          {/* Phòng Kế Toán */}
                          <td className="border-2 border-zinc-950 p-2 h-28 align-bottom">
                            <div className="h-14 flex items-center justify-center">
                              <span className="text-[8.5px] text-tmmc-light font-extrabold italic tracking-wide">✓ Xác nhận chi</span>
                            </div>
                            <div className="mt-1">
                              <p className="font-extrabold text-zinc-850 leading-tight">&nbsp;</p>
                              <p className="text-[8px] text-zinc-400 font-medium">&nbsp;</p>
                            </div>
                          </td>

                          {/* Phó Giám Đốc */}
                          <td className="border-2 border-zinc-950 p-2 h-28 align-bottom">
                            <div className="h-14 flex items-center justify-center">
                              <span className="text-[8.5px] text-emerald-600 font-extrabold italic tracking-wide">✓ BGĐ phê duyệt</span>
                            </div>
                            <div className="mt-1">
                              <p className="font-extrabold text-zinc-850 leading-tight">&nbsp;</p>
                              <p className="text-[8px] text-zinc-400 font-medium">&nbsp;</p>
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal quản lý danh bạ nhóm hoạt động (CRUD) */}
      <AnimatePresence>
        {isAddCategoryModalOpen && (
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-55 no-print-element"
            style={{ zIndex: 60 }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-md w-full border border-zinc-150 shadow-2xl space-y-5"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5 animate-pulse">
                  <Layers className="w-4 h-4 text-tmmc-light animate-bounce" />{" "}
                  Quản lý Nhóm hoạt động
                </h3>
                <button
                  onClick={() => {
                    setIsAddCategoryModalOpen(false);
                    setEditingCategoryId(null);
                    setNewCategoryKey("");
                    setNewCategoryLabel("");
                  }}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              {/* 1. Danh sách hiện có */}
              <div className="space-y-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                  Danh sách phân nhóm hiện có ({categoryList.length})
                </p>
                <div className="max-h-56 overflow-y-auto border border-zinc-100 rounded-none p-2 bg-zinc-50/50 space-y-1.5 scrollbar-thin">
                  {categoryList.length === 0 ? (
                    <p className="text-center text-xs text-zinc-400 py-4 font-medium">
                      Chưa có nhóm nào được lưu.
                    </p>
                  ) : (
                    categoryList.map((cat) => {
                      const isEditing = editingCategoryId === cat.id;
                      return (
                        <div
                          key={cat.id}
                          className={`flex items-center justify-between p-2 rounded-none border transition-all ${
                            isEditing
                              ? "bg-tmmc-light/5 border-tmmc-light/20"
                              : "bg-white border-zinc-100 hover:border-zinc-200"
                          }`}
                        >
                          {isEditing ? (
                            <div className="flex-1 flex gap-2 items-center">
                              <input
                                type="color"
                                value={editingCategoryColor}
                                onChange={(e) =>
                                  setEditingCategoryColor(e.target.value)
                                }
                                className="w-6 h-6 border-0 p-0 bg-transparent rounded-full cursor-pointer shrink-0"
                              />
                              <Input
                                value={editingCategoryLabel}
                                onChange={(e) =>
                                  setEditingCategoryLabel(e.target.value)
                                }
                                placeholder="Tên hiển thị..."
                                className="h-8 text-xs font-bold"
                              />
                              <div className="flex gap-1 shrink-0">
                                <button
                                  onClick={async () => {
                                    if (!editingCategoryLabel.trim()) {
                                      showToast(
                                        "Tên hiển thị không được bỏ trống!",
                                        "error",
                                      );
                                      return;
                                    }
                                    try {
                                      await updateDoc(
                                        doc(db, "purchasingCategories", cat.id),
                                        {
                                          label: editingCategoryLabel.trim(),
                                          color: editingCategoryColor,
                                        },
                                      );
                                      showToast(
                                        `Cập nhật thành công nhóm "${editingCategoryLabel}"`,
                                        "success",
                                      );
                                      setEditingCategoryId(null);
                                    } catch {
                                      showToast(
                                        "Lỗi cập nhật phân nhóm",
                                        "error",
                                      );
                                    }
                                  }}
                                  className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-none"
                                  title="Lưu lại"
                                >
                                  <CheckSquare className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setEditingCategoryId(null)}
                                  className="p-1 text-rose-500 hover:bg-rose-50 rounded-none"
                                  title="Hủy"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2 min-w-0">
                                <div
                                  className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                                  style={{ backgroundColor: cat.color }}
                                />
                                <div className="text-left leading-tight min-w-0">
                                  <div className="text-zinc-800 font-extrabold text-xs truncate">
                                    {cat.label}
                                  </div>
                                  <div className="text-[10px] text-zinc-400 font-mono">
                                    ID: {cat.key}
                                  </div>
                                </div>
                              </div>
                              <div className="flex gap-1 shrink-0">
                                <button
                                  onClick={() => {
                                    setEditingCategoryId(cat.id);
                                    setEditingCategoryLabel(cat.label);
                                    setEditingCategoryColor(cat.color);
                                  }}
                                  className="p-1 text-zinc-500 hover:text-tmmc-light hover:bg-zinc-100 rounded-none transition-all"
                                  title="Chỉnh sửa"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    askConfirm(
                                      "Xóa phân nhóm",
                                      `Bạn có chắc chắn muốn xóa nhóm hoạt động "${cat.label}"? Người dùng sẽ không thể chọn nhóm này nữa.`,
                                      async () => {
                                        try {
                                          await deleteDoc(
                                            doc(
                                              db,
                                              "purchasingCategories",
                                              cat.id,
                                            ),
                                          );
                                          showToast(
                                            `Đã xóa nhóm hoạt động "${cat.label}"`,
                                            "success",
                                          );
                                        } catch {
                                          showToast(
                                            "Lỗi khi xóa phân nhóm!",
                                            "error",
                                          );
                                        }
                                      }
                                    );
                                  }}
                                  className="p-1 text-zinc-500 hover:text-rose-600 hover:bg-zinc-100 rounded-none transition-all"
                                  title="Xóa phân nhóm"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 2. Thêm nhóm mới */}
              <div className="border-t border-zinc-100 pt-4 space-y-3">
                <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                  Thêm phân nhóm mới
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1 text-[11px] font-black text-zinc-600">
                    <label>Mã nhóm (vaccine, dental,...):</label>
                    <Input
                      value={newCategoryKey}
                      onChange={(e) =>
                        setNewCategoryKey(
                          e.target.value
                            .toLowerCase()
                            .replace(/\s+/g, "_")
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, ""),
                        )
                      }
                      placeholder="VD: vaccine"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1 text-[11px] font-black text-zinc-600">
                    <label>Tên hiển thị tiếng Việt:</label>
                    <Input
                      value={newCategoryLabel}
                      onChange={(e) => setNewCategoryLabel(e.target.value)}
                      placeholder="VD: Vắc xin & Sinh phẩm"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    type="button"
                    onClick={() => {
                      setNewCategoryKey("");
                      setNewCategoryLabel("");
                    }}
                    variant="default"
                    className="flex-1 text-xs font-bold h-9"
                  >
                    Làm mới ô
                  </Button>
                  <Button
                    type="button"
                    onClick={async () => {
                      if (!newCategoryKey.trim() || !newCategoryLabel.trim()) {
                        showToast(
                          "Vui lòng nhập đầy đủ mã nhóm và tên hiển thị.",
                          "error",
                        );
                        return;
                      }

                      // Kiểm tra xem trùng lặp key không
                      const keyExists = categoryList.some(
                        (c) => c.key === newCategoryKey.trim(),
                      );
                      if (keyExists) {
                        showToast(
                          "Mã nhóm này đã tồn tại! Vui lòng chọn mã khác.",
                          "error",
                        );
                        return;
                      }

                      try {
                        await addDoc(collection(db, "purchasingCategories"), {
                          key: newCategoryKey.trim(),
                          label: newCategoryLabel.trim(),
                          color:
                            "#" +
                            Math.floor(Math.random() * 16777215).toString(16),
                          createdAt: new Date().toISOString(),
                        });
                        showToast(
                          `Đã bổ sung nhóm hoạt động "${newCategoryLabel}" thành công!`,
                          "success",
                        );
                        setNewCategoryKey("");
                        setNewCategoryLabel("");
                      } catch {
                        showToast(
                          "Không lưu trữ được nhóm hoạt động mới",
                          "error",
                        );
                      }
                    }}
                    className="flex-1 bg-tmmc-dark hover:bg-tmmc-dark text-white text-xs font-black h-9"
                  >
                    Bổ sung nhóm mới
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal cấu hình ngân sách hàng tháng */}
      <AnimatePresence>
        {isBudgetModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 no-print-element">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-6 max-w-xl w-full border border-zinc-150 shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center border-b border-zinc-100 pb-3">
                <h3 className="font-black text-zinc-950 text-sm flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-indigo-650" /> Cấu hình
                  Ngân Sách Quản lý (Khởi tạo Triệu VNĐ)
                </h3>
                <button
                  onClick={() => setIsBudgetModalOpen(false)}
                  className="text-zinc-500 hover:text-zinc-800 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>

              <div className="text-xs text-zinc-650 leading-relaxed font-bold">
                Đặt ngân sách dự kiến hàng tháng (Đơn vị tính:{" "}
                <span className="text-tmmc-light font-extrabold font-mono">
                  Triệu VNĐ
                </span>
                ). Hệ thống sẽ ngay lập tức đối chiếu với tổng chi phí các phiếu
                PR đề xuất trong tháng tương ứng.
              </div>

              <div className="grid grid-cols-3 gap-3 max-h-[300px] overflow-y-auto pr-1">
                {Array.from({ length: 12 }, (_, i) => {
                  const mKey = `T${i + 1}`;
                  return (
                    <div
                      key={mKey}
                      className="space-y-1 bg-zinc-50 border border-zinc-200 p-2.5 rounded-none flex flex-col justify-between"
                    >
                      <label className="text-[10px] font-black text-zinc-600 uppercase">
                        Tháng {i + 1} (Thực tế:{" "}
                        {((monthlyActualSpend[mKey] || 0) / 1000000).toFixed(1)}{" "}
                        Tr)
                      </label>
                      <div className="relative mt-1">
                        <Input
                          type="number"
                          value={
                            tempBudgets[mKey] !== undefined
                              ? tempBudgets[mKey]
                              : budgets[mKey] || 0
                          }
                          onChange={(e) =>
                            handleTempBudgetChange(mKey, Number(e.target.value))
                          }
                          className="pr-6 font-bold"
                        />
                        <span className="absolute right-2.5 top-2.5 text-[9px] text-zinc-400 font-bold">
                          Tr
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2.5 pt-2">
                <Button
                  type="button"
                  onClick={() => setIsBudgetModalOpen(false)}
                  variant="default"
                  className="flex-1 text-xs font-bold"
                >
                  Bỏ qua
                </Button>
                <Button
                  type="button"
                  onClick={async () => {
                    try {
                      // Save all budgets to Firestore document
                      const docRef = doc(
                        db,
                        "purchasingBudgets",
                        "yearly_budget_2026",
                      );
                      await setDoc(docRef, tempBudgets);
                      showToast(
                        "Cập nhật chỉ tiêu ngân sách thành công!",
                        "success",
                      );
                      setIsBudgetModalOpen(false);
                    } catch (err) {
                      showToast("Lỗi khi lưu thông số ngân sách", "error");
                    }
                  }}
                  className="flex-1 bg-tmmc-dark hover:bg-tmmc-dark text-white text-xs font-black"
                >
                  Lưu ngân sách
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Lightbox / Image Preview Modal */}
      <AnimatePresence>
        {previewImageUrl && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative max-w-3xl max-h-[85vh] overflow-hidden bg-zinc-950 rounded-none border border-zinc-850 flex flex-col shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setPreviewImageUrl(null)}
                className="absolute top-4 right-4 z-10 px-3 py-1.5 text-white bg-black/60 hover:bg-black/90 rounded-none transition-colors font-black text-xs uppercase tracking-wider"
                title="Đóng"
              >
                ✕ Đóng
              </button>
              <div className="p-4 flex-1 flex items-center justify-center overflow-auto min-h-0">
                <img
                  src={previewImageUrl}
                  alt="Full-size actual item"
                  className="max-w-full max-h-[70vh] object-contain rounded-none"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="bg-zinc-900 border-t border-zinc-800 px-6 py-3 text-center">
                <p className="text-zinc-400 font-bold text-[11px] uppercase tracking-wide">Hình ảnh thực tế mặt hàng đề xuất mua sắm</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {confirmDialog && confirmDialog.isOpen && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-zinc-200 rounded-none max-w-sm w-full p-6 shadow-xl space-y-4"
            >
              <div className="space-y-2">
                <h3 className="font-black text-zinc-900 text-sm uppercase tracking-wider">{confirmDialog.title}</h3>
                <p className="text-xs text-zinc-500 font-bold leading-relaxed">{confirmDialog.message}</p>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 h-9 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-black rounded-none transition-colors cursor-pointer border-none"
                >
                  HỦY BỎ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    confirmDialog.onConfirm();
                    setConfirmDialog(null);
                  }}
                  className="px-4 h-9 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-none transition-colors cursor-pointer border-none shadow-sm"
                >
                  XÁC NHẬN
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
