import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { 
  Users, 
  Briefcase, 
  Plus, 
  Edit, 
  Trash2, 
  Search, 
  Filter, 
  Mail, 
  FileText, 
  Download, 
  Settings as SettingsIcon, 
  Send, 
  Eye, 
  CheckSquare, 
  AlertTriangle, 
  Check, 
  Loader2, 
  Lock, 
  Inbox, 
  ChevronRight, 
  Coins, 
  Clock, 
  Sparkles, 
  RefreshCw, 
  X,
  FileSpreadsheet,
  EyeOff,
  UserCheck,
  Upload
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  getDocs, 
  query, 
  orderBy,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { db, handleDbError as handleFirestoreError } from '../lib/db';
import { UserProfile, Department } from '../types';
import { Card, Badge, Button, Input, Modal, Select, ConfirmModal } from './UI';
import { useToast } from './Toast';
import { cn } from '../lib/utils';
import { useDatabase } from './FirebaseProvider';
import { LOGO_BASE64 } from '../lib/logo';
import { isSuperAdmin, hasRole } from '../lib/permissions';

// Types for Employee and Payslips
interface HR_Employee {
  id: string;
  name: string;
  employeeId: string;
  email: string;
  phone: string;
  position: string;
  departmentId: string;
  basicSalary: number;
  allowance: number;
  deduction: number;
  pdfPassword?: string;
  hireDate?: string;
  noDependents?: number;
  standardWorkDays?: number;
  actualPaidDays?: number;
}

interface SMTP_Config {
  host: string;
  port: string;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  emailSubjectTemplate?: string;
  emailBodyTemplate?: string;
}

interface Sent_Email_Log {
  id: string;
  employeeId: string;
  employeeName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  sentAt: string;
  status: 'sent' | 'failed' | 'mock_delivered';
  isRealSent: boolean;
  errorMessage?: string;
  pdfPasswordUsed: string;
  pdfBase64: string;
  month: number;
  year: number;
  netSalary: number;
}

interface HRManagementProps {
  currentUser: UserProfile;
  departments: Department[];
}

export const HRManagement: React.FC<HRManagementProps> = ({ currentUser, departments }) => {
  const { showToast } = useToast();
  const { hasPermission, profile } = useDatabase();
  
  const isAdmin = hasRole(profile, 'owner') || isSuperAdmin(profile) || profile?.email === 'nguyendinhtri1987@gmail.com' || profile?.uid === 'owner-uid-tri';
  
  const canViewEmployees = isAdmin || hasPermission('hr_employees_view');
  const canViewPayroll = isAdmin || hasPermission('hr_payroll_view');
  const canViewSettings = isAdmin || hasPermission('hr_settings_view');
  const canViewSandbox = isAdmin || hasPermission('hr_sandbox_view');
  
  const canEditEmployees = isAdmin || hasPermission('hr_employees_edit');
  const canDeleteEmployees = isAdmin || hasPermission('hr_employees_delete');
  const canEditPayroll = isAdmin || hasPermission('hr_payroll_edit');
  const canDeletePayroll = isAdmin || hasPermission('hr_payroll_delete');
  const canEditSettings = isAdmin || hasPermission('hr_settings_edit');
  const canDeleteSandbox = isAdmin || hasPermission('hr_sandbox_delete');

  // State for Sub-tabs
  const [activeSubTab, setActiveSubTab] = useState<'employees' | 'payroll' | 'smtp' | 'mailbox'>('employees');

  // Verify and restrict sub-tab selections
  useEffect(() => {
    if (activeSubTab === 'employees' && !canViewEmployees) {
      if (canViewPayroll) setActiveSubTab('payroll');
      else if (canViewSettings) setActiveSubTab('smtp');
      else if (canViewSandbox) setActiveSubTab('mailbox');
    } else if (activeSubTab === 'payroll' && !canViewPayroll) {
      if (canViewEmployees) setActiveSubTab('employees');
      else if (canViewSettings) setActiveSubTab('smtp');
      else if (canViewSandbox) setActiveSubTab('mailbox');
    } else if (activeSubTab === 'smtp' && !canViewSettings) {
      if (canViewEmployees) setActiveSubTab('employees');
      else if (canViewPayroll) setActiveSubTab('payroll');
      else if (canViewSandbox) setActiveSubTab('mailbox');
    } else if (activeSubTab === 'mailbox' && !canViewSandbox) {
      if (canViewEmployees) setActiveSubTab('employees');
      else if (canViewPayroll) setActiveSubTab('payroll');
      else if (canViewSettings) setActiveSubTab('smtp');
    }
  }, [activeSubTab, canViewEmployees, canViewPayroll, canViewSettings, canViewSandbox]);

  // Employee Directory state
  const [employees, setEmployees] = useState<HR_Employee[]>([]);
  const [allPayrolls, setAllPayrolls] = useState<any[]>([]);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  
  // Employee Modal (Add / Edit) state
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<HR_Employee | null>(null);
  const [employeeForm, setEmployeeForm] = useState<Partial<HR_Employee>>({
    name: '',
    employeeId: '',
    email: '',
    phone: '',
    position: '',
    departmentId: '',
    basicSalary: 10000000,
    allowance: 500000,
    deduction: 1050000,
    pdfPassword: '',
    hireDate: '16/09/2024',
    noDependents: 0,
    standardWorkDays: 26,
    actualPaidDays: 26
  });

  // Employee Delete state
  const [deletingEmployeeId, setDeletingEmployeeId] = useState<string | null>(null);

  // Payroll / Bulk mailing state
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [isBulkSending, setIsBulkSending] = useState(false);
  const [bulkSendProgress, setBulkSendProgress] = useState({ current: 0, total: 0 });
  const [bulkSendLogs, setBulkSendLogs] = useState<string[]>([]);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [selectedEmployeesForBulk, setSelectedEmployeesForBulk] = useState<string[]>([]);

  // Excel Payroll & Database states
  const [payrollRecords, setPayrollRecords] = useState<any[]>([]);
  const [isLoadingPayroll, setIsLoadingPayroll] = useState(false);
  const [payrollSearchQuery, setPayrollSearchQuery] = useState('');
  const [payrollDeptFilter, setPayrollDeptFilter] = useState('');
  const [mailboxSearchQuery, setMailboxSearchQuery] = useState('');
  const [detailedRecordToView, setDetailedRecordToView] = useState<any | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isDeletePayrollConfirmOpen, setIsDeletePayrollConfirmOpen] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const employeeFileInputRef = useRef<HTMLInputElement>(null);

  // Preview / PDF States
  const [previewEmployee, setPreviewEmployee] = useState<HR_Employee | null>(null);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isGeneratingPdfId, setIsGeneratingPdfId] = useState<string | null>(null);

  // Edit Single Payroll overrides in Bảng lương (legacy support)
  const [payrollOverrides, setPayrollOverrides] = useState<{[key: string]: { allowance: number, deduction: number, notes: string }}>({});
  const [editingPayrollId, setEditingPayrollId] = useState<string | null>(null);
  const [payrollEditForm, setPayrollEditForm] = useState({ allowance: 0, deduction: 0, notes: '' });

  // SMTP Settings State
  const [smtpConfig, setSmtpConfig] = useState<SMTP_Config>({
    host: 'pro46.emailserver.vn',
    port: '465',
    secure: true,
    user: 'trindn.d12@tmmchealthcare.com',
    pass: '',
    fromName: 'Phòng Nhân sự TTSG',
    fromEmail: 'trindn.d12@tmmchealthcare.com',
    emailSubjectTemplate: '',
    emailBodyTemplate: ''
  });
  const [isSavingSmtp, setIsSavingSmtp] = useState(false);
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);

  // Mailbox Simulator State
  const [sentEmails, setSentEmails] = useState<Sent_Email_Log[]>([]);
  const [isLoadingMailbox, setIsLoadingMailbox] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<Sent_Email_Log | null>(null);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [enteredPassword, setEnteredPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isDecrypted, setIsDecrypted] = useState(false);
  const [isDeleteEmailConfirmOpen, setIsDeleteEmailConfirmOpen] = useState(false);
  const [isDeleteAllEmailsConfirmOpen, setIsDeleteAllEmailsConfirmOpen] = useState(false);
  const [emailToDeleteId, setEmailToDeleteId] = useState<string | null>(null);

  // Load employees and SMTP configuration
  const loadEmployees = async () => {
    setIsLoadingEmployees(true);
    try {
      const q = query(collection(db, 'hr_employees'), orderBy('employeeId', 'asc'));
      const snapshot = await getDocs(q);
      const list: HR_Employee[] = [];
      snapshot.forEach((docSnap: any) => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      setEmployees(list);
      // Select all for bulk by default
      setSelectedEmployeesForBulk(list.map(emp => emp.id));
    } catch (err) {
      console.error('Error fetching employees:', err);
      showToast('Không thể tải danh sách nhân viên', 'error');
    } finally {
      setIsLoadingEmployees(false);
    }
  };

  const loadAllPayrolls = async () => {
    try {
      const q = query(collection(db, 'monthly_payrolls'), orderBy('id', 'desc'));
      const snapshot = await getDocs(q);
      const list: any[] = [];
      snapshot.forEach((docSnap: any) => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      setAllPayrolls(list);
    } catch (err) {
      console.error('Error fetching all payrolls:', err);
    }
  };

  const getLatestPayrollForEmployee = (employeeId: string) => {
    for (const payroll of allPayrolls) {
      const record = payroll.records?.find(
        (r: any) => r.employeeId?.toLowerCase() === employeeId.toLowerCase()
      );
      if (record) {
        return {
          record: {
            ...record,
            month: payroll.month,
            year: payroll.year
          },
          month: payroll.month,
          year: payroll.year,
          id: payroll.id,
        };
      }
    }
    return null;
  };

  const loadSMTPConfig = async () => {
    try {
      const docRef = doc(db, 'settings', 'smtp');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setSmtpConfig(docSnap.data() as SMTP_Config);
      }
    } catch (err) {
      console.error('Error fetching SMTP settings:', err);
    }
  };

  const loadMailboxLogs = async () => {
    setIsLoadingMailbox(true);
    try {
      const q = query(collection(db, 'sent_emails'), orderBy('sentAt', 'desc'));
      const snapshot = await getDocs(q);
      const list: Sent_Email_Log[] = [];
      snapshot.forEach((docSnap: any) => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      setSentEmails(list);
    } catch (err) {
      console.error('Error fetching mailbox logs:', err);
    } finally {
      setIsLoadingMailbox(false);
    }
  };

  const filteredEmails = useMemo(() => {
    if (!mailboxSearchQuery.trim()) return sentEmails;
    const queryLower = mailboxSearchQuery.toLowerCase();
    return sentEmails.filter(email => {
      return (
        email.employeeName?.toLowerCase().includes(queryLower) ||
        email.employeeId?.toLowerCase().includes(queryLower) ||
        email.recipientEmail?.toLowerCase().includes(queryLower) ||
        email.subject?.toLowerCase().includes(queryLower) ||
        email.body?.toLowerCase().includes(queryLower)
      );
    });
  }, [sentEmails, mailboxSearchQuery]);

  const triggerDeleteEmail = (id: string) => {
    if (!canDeleteSandbox) {
      showToast('Bạn không có quyền xóa thư điện tử trong hộp thư mô phỏng!', 'error');
      return;
    }
    setEmailToDeleteId(id);
    setIsDeleteEmailConfirmOpen(true);
  };

  const confirmDeleteEmail = async () => {
    if (!canDeleteSandbox) {
      showToast('Bạn không có quyền xóa thư điện tử trong hộp thư mô phỏng!', 'error');
      return;
    }
    if (!emailToDeleteId) return;
    try {
      await deleteDoc(doc(db, 'sent_emails', emailToDeleteId));
      showToast('Đã xóa thư điện tử thành công', 'success');
      if (selectedEmail?.id === emailToDeleteId) {
        setSelectedEmail(null);
      }
      setIsDeleteEmailConfirmOpen(false);
      setEmailToDeleteId(null);
      loadMailboxLogs();
    } catch (err) {
      console.error('Error deleting email log:', err);
      showToast('Không thể xóa thư điện tử', 'error');
    }
  };

  const confirmDeleteAllEmails = async () => {
    if (!canDeleteSandbox) {
      showToast('Bạn không có quyền xóa thư điện tử trong hộp thư mô phỏng!', 'error');
      return;
    }
    try {
      setIsLoadingMailbox(true);
      setIsDeleteAllEmailsConfirmOpen(false);
      const q = query(collection(db, 'sent_emails'));
      const snapshot = await getDocs(q);
      const deletePromises: Promise<void>[] = [];
      snapshot.forEach((docSnap) => {
        deletePromises.push(deleteDoc(doc(db, 'sent_emails', docSnap.id)));
      });
      await Promise.all(deletePromises);
      showToast('Đã xóa toàn bộ thư điện tử thành công', 'success');
      setSelectedEmail(null);
      loadMailboxLogs();
    } catch (err) {
      console.error('Error deleting all email logs:', err);
      showToast('Không thể xóa toàn bộ thư điện tử', 'error');
    } finally {
      setIsLoadingMailbox(false);
    }
  };

  useEffect(() => {
    loadEmployees();
    loadSMTPConfig();
    loadAllPayrolls();
  }, []);

  useEffect(() => {
    if (activeSubTab === 'mailbox') {
      loadMailboxLogs();
    }
  }, [activeSubTab]);

  const loadMonthlyPayroll = async () => {
    setIsLoadingPayroll(true);
    try {
      const docId = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
      const docRef = doc(db, 'monthly_payrolls', docId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        const records = data.records || [];
        setPayrollRecords(records);
        setSelectedEmployeesForBulk(records.map((r: any) => r.employeeId));
      } else {
        setPayrollRecords([]);
        setSelectedEmployeesForBulk([]);
      }
    } catch (err) {
      console.error('Error fetching monthly payroll:', err);
      showToast('Không thể tải dữ liệu bảng lương', 'error');
    } finally {
      setIsLoadingPayroll(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'payroll') {
      loadMonthlyPayroll();
    }
  }, [selectedMonth, selectedYear, activeSubTab]);

  // Create or Update Employee
  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeForm.name || !employeeForm.employeeId || !employeeForm.email) {
      showToast('Vui lòng điền đầy đủ thông tin bắt buộc', 'error');
      return;
    }

    try {
      const payload = {
        name: employeeForm.name,
        employeeId: employeeForm.employeeId.trim(),
        email: employeeForm.email.trim(),
        phone: employeeForm.phone || '',
        position: employeeForm.position || '',
        departmentId: employeeForm.departmentId || '',
        basicSalary: Number(employeeForm.basicSalary) || 0,
        allowance: Number(employeeForm.allowance) || 0,
        deduction: Number(employeeForm.deduction) || 0,
        pdfPassword: employeeForm.pdfPassword?.trim() || employeeForm.phone?.trim() || '123456',
        hireDate: employeeForm.hireDate || '16/09/2024',
        noDependents: Number(employeeForm.noDependents) || 0,
        standardWorkDays: Number(employeeForm.standardWorkDays) || 26,
        actualPaidDays: Number(employeeForm.actualPaidDays) || 26,
      };

      if (editingEmployee) {
        const docRef = doc(db, 'hr_employees', editingEmployee.id);
        await updateDoc(docRef, payload);
        showToast('Cập nhật nhân viên thành công', 'success');
      } else {
        // Check duplication
        const existing = employees.find(emp => emp.employeeId.toLowerCase() === payload.employeeId.toLowerCase());
        if (existing) {
          showToast('Mã nhân viên đã tồn tại', 'error');
          return;
        }
        await addDoc(collection(db, 'hr_employees'), payload);
        showToast('Thêm nhân viên mới thành công', 'success');
      }

      setIsEmployeeModalOpen(false);
      setEditingEmployee(null);
      loadEmployees();
    } catch (err) {
      console.error('Error saving employee:', err);
      showToast('Lỗi khi lưu dữ liệu nhân viên', 'error');
    }
  };

  const openAddEmployeeModal = () => {
    setEditingEmployee(null);
    setEmployeeForm({
      name: '',
      employeeId: '',
      email: '',
      phone: '',
      position: '',
      departmentId: departments[0]?.id || '',
      basicSalary: 10000000,
      allowance: 500000,
      deduction: 1050000,
      pdfPassword: '',
      hireDate: '16/09/2024',
      noDependents: 0,
      standardWorkDays: 26,
      actualPaidDays: 26
    });
    setIsEmployeeModalOpen(true);
  };

  const openEditEmployeeModal = (emp: HR_Employee) => {
    setEditingEmployee(emp);
    setEmployeeForm({
      name: emp.name,
      employeeId: emp.employeeId,
      email: emp.email,
      phone: emp.phone,
      position: emp.position,
      departmentId: emp.departmentId,
      basicSalary: emp.basicSalary,
      allowance: emp.allowance,
      deduction: emp.deduction,
      pdfPassword: emp.pdfPassword || '',
      hireDate: emp.hireDate || '16/09/2024',
      noDependents: emp.noDependents || 0,
      standardWorkDays: emp.standardWorkDays || 26,
      actualPaidDays: emp.actualPaidDays || 26
    });
    setIsEmployeeModalOpen(true);
  };

  // Delete Employee
  const handleDeleteEmployee = async () => {
    if (!deletingEmployeeId) return;
    try {
      const docRef = doc(db, 'hr_employees', deletingEmployeeId);
      await deleteDoc(docRef);
      showToast('Đã xóa nhân viên khỏi hệ thống', 'success');
      setDeletingEmployeeId(null);
      loadEmployees();
    } catch (err) {
      console.error('Error deleting employee:', err);
      showToast('Lỗi khi xóa nhân viên', 'error');
    }
  };

  // Save SMTP settings
  const handleSaveSMTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSmtp(true);
    try {
      const docRef = doc(db, 'settings', 'smtp');
      await setDoc(docRef, smtpConfig);
      showToast('Đã lưu cấu hình máy chủ SMTP', 'success');
    } catch (err) {
      console.error('Error saving SMTP settings:', err);
      showToast('Lỗi khi lưu cấu hình SMTP', 'error');
    } finally {
      setIsSavingSmtp(false);
    }
  };

  // Test SMTP connection via sending a dummy email
  const handleTestSMTP = async () => {
    setIsTestingSmtp(true);
    try {
      const docRef = doc(db, 'settings', 'smtp');
      await setDoc(docRef, smtpConfig); // Save first

      // Let's create a test email payload
      const testEmployee = {
        name: currentUser.displayName || 'Quản trị viên Hệ thống',
        employeeId: 'TEST-SMTP',
        email: currentUser.email,
        phone: '123456789',
        position: 'Admin',
        departmentName: 'Phòng Hành chính Nhân sự',
        pdfPassword: 'test'
      };

      const testPayslip = {
        month: selectedMonth,
        year: selectedYear,
        basicSalary: 10000000,
        allowance: 2000000,
        deduction: 500000,
        netSalary: 11500000,
        notes: 'Đây là email kiểm tra kết nối hệ thống gửi thư điện tử bảo mật của bệnh viện.'
      };

      const response = await fetch('/api/hr/payslip/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee: testEmployee, payslip: testPayslip })
      });

      const result = await response.json();
      if (response.ok && result.success) {
        if (result.isRealSent) {
          showToast(`Kiểm tra thành công! Thư thực tế đã được gửi qua SMTP tới ${currentUser.email}`, 'success');
        } else {
          showToast('Kết nối SMTP chưa hoàn tất hoặc thông tin SMTP trống. Đã kích hoạt cơ chế Hộp thư mô phỏng!', 'info');
        }
      } else {
        showToast(`Lỗi kiểm thử SMTP: ${result.errorMessage || 'Unknown error'}`, 'error');
      }
    } catch (err: any) {
      console.error('Error testing SMTP:', err);
      showToast(`Không thể kết nối SMTP: ${err.message}`, 'error');
    } finally {
      setIsTestingSmtp(false);
    }
  };

  // --- EXCEL EMPLOYEE DIRECTORY HANDLERS ---
  const handleDownloadEmployeeTemplate = () => {
    const headers = [
      "Mã nhân viên", "Họ và tên", "Khoa/Phòng", "Chức danh", "Email", "Số điện thoại", "Mật khẩu PDF (Số CCCD/SĐT)", "Ngày vào làm (DD/MM/YYYY)", "Số người phụ thuộc", "Ngày công chuẩn", "Ngày công thực tế", "Lương cơ bản", "Phụ cấp", "Khấu trừ bảo hiểm (10.5%)"
    ];

    const sampleRow = [
      "SG2.8359", "Trần Văn Thành", "Phòng Công nghệ Thông tin", "Nhân viên Hỗ trợ Vận hành", "tranvanthanh@gmail.com", "0912345678", "123456789012", "16/09/2024", 0, 26, 26, 10000000, 500000, 1050000
    ];

    const sampleRow2 = [
      "SG1.1234", "Trần Thị Lan Anh", "Khoa Cấp cứu", "Điều dưỡng", "lananh@gmail.com", "0987654321", "987654321098", "01/02/2023", 1, 26, 24, 8000000, 500000, 840000
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([sampleRow, sampleRow2], { skipHeader: true });
    XLSX.utils.sheet_add_aoa(ws, [headers], { origin: "A1" });

    ws['!cols'] = [
      { wch: 15 }, { wch: 25 }, { wch: 25 }, { wch: 25 }, { wch: 25 }, { wch: 15 }, { wch: 25 }, { wch: 20 }, { wch: 18 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 22 }
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Danh Sách Nhân Sự");
    XLSX.writeFile(wb, "Mau_Danh_Sach_Nhan_Su_TTSG.xlsx");
    showToast("Đã tải xuống file mẫu danh sách nhân sự", "success");
  };

  const handleEmployeeExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[];

        if (rawRows.length < 2) {
          showToast('File Excel không có dữ liệu', 'error');
          return;
        }

        const headers = (rawRows[0] as any[]).map(h => String(h || '').trim().toLowerCase());
        const rows = rawRows.slice(1);

        const getColIdx = (aliases: string[]) => {
          return headers.findIndex(h => aliases.some(alias => h.includes(alias)));
        };

        const idxId = getColIdx(['mã nhân viên', 'ma nhan vien', 'mã nv', 'ma nv', 'employee id', 'employeeid']);
        const idxName = getColIdx(['họ và tên', 'ho va ten', 'họ tên', 'ho ten', 'name', 'employee name']);
        const idxDept = getColIdx(['khoa/phòng', 'khoa / phong', 'phòng', 'department', 'bộ phận', 'bo phan', 'khoa phòng']);
        const idxPos = getColIdx(['chức danh', 'chuc danh', 'position', 'chức vụ']);
        const idxEmail = getColIdx(['email', 'thư điện tử']);
        const idxPhone = getColIdx(['số điện thoại', 'so dien thoai', 'sđt', 'sdt', 'phone']);
        const idxCccd = getColIdx(['mật khẩu pdf', 'số cccd', 'cmnd', 'mật khẩu', 'password', 'cccd']);
        const idxHireDate = getColIdx(['ngày vào làm', 'ngày vào', 'ngay vao lam', 'hire date']);
        const idxDependents = getColIdx(['số người phụ thuộc', 'người phụ thuộc', 'no. of dependants', 'dependents']);
        const idxStdDays = getColIdx(['ngày công chuẩn', 'công chuẩn', 'standard working days', 'standard days']);
        const idxPaidDays = getColIdx(['ngày công thực tế', 'ngày công tính lương', 'actual paid days', 'actual days']);
        const idxBasicSalary = getColIdx(['lương cơ bản', 'basic salary']);
        const idxAllowance = getColIdx(['phụ cấp', 'allowance']);
        const idxDeduction = getColIdx(['khấu trừ bảo hiểm', 'bảo hiểm', 'deduction', 'khấu trừ']);

        if (idxId === -1 || idxName === -1 || idxEmail === -1) {
          showToast('File không đúng cấu trúc mẫu. Bắt buộc phải có cột: Mã nhân viên, Họ và tên, Email.', 'error');
          return;
        }

        let addedCount = 0;
        let updatedCount = 0;

        for (const row of rows) {
          if (!row || row.length === 0) continue;

          const getValue = (idx: number, fallback = '') => {
            if (idx === -1 || row[idx] === undefined || row[idx] === null) return fallback;
            return String(row[idx]);
          };

          const getNumericValue = (idx: number, fallback = 0) => {
            if (idx === -1 || row[idx] === undefined || row[idx] === null) return fallback;
            const val = String(row[idx]).replace(/[^0-9.-]/g, '');
            const num = Number(val);
            return isNaN(num) ? fallback : num;
          };

          const employeeId = getValue(idxId).trim();
          const name = getValue(idxName).trim();
          const email = getValue(idxEmail).trim();

          if (!employeeId || !name || !email) continue;

          // Map department name to departmentId if possible
          const deptNameInput = getValue(idxDept).trim().toLowerCase();
          let departmentId = '';
          if (deptNameInput) {
            const foundDept = departments.find(d => d.name.toLowerCase().includes(deptNameInput) || deptNameInput.includes(d.name.toLowerCase()));
            if (foundDept) {
              departmentId = foundDept.id;
            } else {
              departmentId = departments[0]?.id || '';
            }
          } else {
            departmentId = departments[0]?.id || '';
          }

          const payload = {
            employeeId,
            name,
            email,
            phone: getValue(idxPhone).trim(),
            position: getValue(idxPos, 'Nhân viên').trim(),
            departmentId,
            basicSalary: getNumericValue(idxBasicSalary, 10000000),
            allowance: getNumericValue(idxAllowance, 500000),
            deduction: getNumericValue(idxDeduction, 1050000),
            pdfPassword: getValue(idxCccd).trim() || getValue(idxPhone).trim() || '123456',
            hireDate: getValue(idxHireDate, '16/09/2024').trim(),
            noDependents: getNumericValue(idxDependents, 0),
            standardWorkDays: getNumericValue(idxStdDays, 26) || 26,
            actualPaidDays: getNumericValue(idxPaidDays, 26) || 26,
          };

          // Check if employee already exists
          const existing = employees.find(emp => emp.employeeId.toLowerCase() === employeeId.toLowerCase());
          if (existing) {
            const docRef = doc(db, 'hr_employees', existing.id);
            await updateDoc(docRef, payload);
            updatedCount++;
          } else {
            await addDoc(collection(db, 'hr_employees'), payload);
            addedCount++;
          }
        }

        showToast(`Nhập dữ liệu thành công! Đã thêm mới ${addedCount} và cập nhật ${updatedCount} hồ sơ nhân sự.`, 'success');
        loadEmployees();
      } catch (err) {
        console.error('Error importing employees:', err);
        showToast('Lỗi khi xử lý file Excel nhân sự', 'error');
      } finally {
        if (employeeFileInputRef.current) employeeFileInputRef.current.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  // --- EXCEL PAYROLL HANDLERS ---
  const handleDownloadTemplate = () => {
    const headers = [
      "Mã Nhân Viên", 
      "Họ Và Tên", 
      "Chức Danh", 
      "Khoa/Phòng", 
      "Email", 
      "Mật khẩu PDF (Số CCCD/SĐT)", 
      "Ngày vào làm (DD/MM/YYYY)", 
      "Số người phụ thuộc", 
      "Ngày công chuẩn", 
      "Ngày công tính lương",
      "Lương cơ bản (Basic Salary)", 
      "Phụ cấp trách nhiệm (Responsibility Allowance)", 
      "Phụ cấp độc hại (Hazard Allowance)", 
      "Hỗ trợ nhà ở, xăng xe, điện thoại (Housing, Transport & Phone)",
      "Lương thực tế (Actual Salary)", 
      "Tiền trực và làm thêm giờ (On-call & Overtime Pay)", 
      "Thưởng lễ, Tết, phép tồn (Bonus)", 
      "Sản phẩm (ABR/Product)", 
      "Phụ cấp khác (KSK, chỉ định...)", 
      "Điều chỉnh khác (Other Adjustments)",
      "Giảm trừ bản thân (Personal Deduction)", 
      "Giảm trừ người phụ thuộc (Dependants Deduction)", 
      "BHXH, BHYT, BHTN 10.5% (Insurance)", 
      "Điều chỉnh BHXH, BHYT, BHTN (Insurance Adjustment)",
      "Thu nhập tính thuế (Taxable Income)", 
      "Thuế thu nhập cá nhân (PIT)", 
      "Điều chỉnh sau thuế (Post-tax Adjustments)", 
      "Đoàn phí công đoàn (Trade Union Fee)", 
      "Các khoản giảm trừ (Total Deductions)", 
      "Thực lĩnh (Net Salary)"
    ];

    const sampleRow = [
      "TA1.1234", "Lê Văn Thiều", "GCEO", "Ban Giám Đốc", "levanthieu@tamtrisaigon.com.vn", "079087001234", "01/02/2023", 1, 26, 24,
      8000000, 0, 500000, 500000,
      7384615, 1500000, 500000, 0, 0, 0,
      15500000, 4400000, 840000, 0,
      9384615, 0, 0, 40000, 880000, 9504615
    ];

    const sampleRow2 = [
      "SG2.8359", "Trần Văn Thành", "Nhân viên IT", "Phòng Công Nghệ Thông Tin", "tranvanthanh@tamtrisaigon.com.vn", "079090005678", "16/09/2024", 0, 26, 26,
      10000000, 1000000, 500000, 1000000,
      12500000, 2000000, 1000000, 0, 0, 0,
      15500000, 0, 1312500, 0,
      0, 0, 0, 50000, 1362500, 14137500
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow, sampleRow2]);

    // Apply auto-column widths for nice display
    const wscols = headers.map(h => ({ wch: Math.max(h.length + 3, 14) }));
    ws['!cols'] = wscols;

    XLSX.utils.book_append_sheet(wb, ws, "Bảng Lương");
    XLSX.writeFile(wb, `Mau_Bang_Luong_TTSG_T${selectedMonth}_${selectedYear}.xlsx`);
    showToast("Đã tải xuống file mẫu bảng lương mới khớp 100% 1:1 với phiếu lương PDF mới", "success");
  };

  const handleExportPayrollExcel = () => {
    if (payrollRecords.length === 0) {
      showToast("Không có dữ liệu bảng lương tháng này để xuất Excel!", "warning");
      return;
    }

    const headers = [
      "Mã Nhân Viên", 
      "Họ Và Tên", 
      "Chức Danh", 
      "Khoa/Phòng", 
      "Email", 
      "Mật khẩu PDF (Số CCCD/SĐT)", 
      "Ngày vào làm (DD/MM/YYYY)", 
      "Số người phụ thuộc", 
      "Ngày công chuẩn", 
      "Ngày công tính lương",
      "Lương cơ bản (Basic Salary)", 
      "Phụ cấp trách nhiệm (Responsibility Allowance)", 
      "Phụ cấp độc hại (Hazard Allowance)", 
      "Hỗ trợ nhà ở, xăng xe, điện thoại (Housing, Transport & Phone)",
      "Lương thực tế (Actual Salary)", 
      "Tiền trực và làm thêm giờ (On-call & Overtime Pay)", 
      "Thưởng lễ, Tết, phép tồn (Bonus)", 
      "Sản phẩm (ABR/Product)", 
      "Phụ cấp khác (KSK, chỉ định...)", 
      "Điều chỉnh khác (Other Adjustments)",
      "Giảm trừ bản thân (Personal Deduction)", 
      "Giảm trừ người phụ thuộc (Dependants Deduction)", 
      "BHXH, BHYT, BHTN 10.5% (Insurance)", 
      "Điều chỉnh BHXH, BHYT, BHTN (Insurance Adjustment)",
      "Thu nhập tính thuế (Taxable Income)", 
      "Thuế thu nhập cá nhân (PIT)", 
      "Điều chỉnh sau thuế (Post-tax Adjustments)", 
      "Đoàn phí công đoàn (Trade Union Fee)", 
      "Các khoản giảm trừ (Total Deductions)", 
      "Thực lĩnh (Net Salary)"
    ];

    const exportRows = payrollRecords.map(r => [
      r.employeeId || '',
      r.name || '',
      r.position || '',
      r.departmentName || '',
      r.email || '',
      r.cccd || '',
      r.hireDate || '01/02/2023',
      r.noDependents ?? (r.numDependents ?? 0),
      r.standardWorkDays ?? 26,
      r.actualPaidDays ?? (r.paidWorkDays ?? 26),

      r.basicSalary ?? (r.baseSalary ?? 0),
      r.responsibilityAllowance ?? 0,
      r.hazardAllowance ?? (r.harmfulAllowance ?? 0),
      r.housingTransportPhoneAllowance ?? (r.allowance ?? 0),

      r.actualSalary ?? 0,
      r.onCallOvertimePay ?? (r.overtimePay ?? 0),
      r.bonusHolidayTetUnusedLeave ?? (r.holidayBonus ?? 0),
      r.abrProductPay ?? (r.abrProduct ?? 0),
      r.otherAllowances ?? 0,
      r.otherAdjustments ?? 0,

      r.personalDeduction ?? 15500000,
      r.dependantsDeduction ?? (r.dependentsDeduction ?? 0),
      r.insuranceDeduction ?? (r.mandatoryInsurance ?? 0),
      r.insuranceAdjustment ?? 0,

      r.taxableIncome ?? (r.assessableIncome ?? 0),
      r.pitTax ?? (r.pitMonthly ?? 0),
      r.postTaxAdjustments ?? (r.otherAfterTax ?? 0),
      r.tradeUnionFee ?? (r.unionFee ?? 0),
      r.totalDeductions ?? (r.total_C ?? 0),
      r.netTakeHome ?? (r.total_D ?? (r.netSalary ?? 0))
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...exportRows]);
    const wscols = headers.map(h => ({ wch: Math.max(h.length + 3, 14) }));
    ws['!cols'] = wscols;

    XLSX.utils.book_append_sheet(wb, ws, `Bảng Lương T${selectedMonth}-${selectedYear}`);
    XLSX.writeFile(wb, `Bang_Luong_TTSG_Thang_${selectedMonth}_${selectedYear}.xlsx`);
    showToast(`Đã xuất file Excel bảng lương cho ${payrollRecords.length} nhân viên thành công!`, "success");
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[];

        if (data.length < 2) {
          showToast('File Excel trống hoặc không đúng định dạng', 'error');
          return;
        }

        // Headers are in row 0
        const headers = data[0] as string[];
        
        // Find column indices
        const getColIdx = (names: string[]) => {
          return headers.findIndex(h => h && names.some(n => String(h).toLowerCase().trim().includes(n.toLowerCase().trim())));
        };

        const idxId = getColIdx(['mã nhân viên', 'ma nhan vien', 'manv', 'ma nv', 'mã nv']);
        const idxName = getColIdx(['họ và tên', 'ho va ten', 'ten', 'name', 'họ tên']);
        const idxDept = getColIdx(['khoa/phòng', 'khoa / phong', 'phòng', 'department', 'bộ phận', 'bo phan', 'khoa phòng']);
        const idxPos = getColIdx(['chức danh', 'chuc danh', 'position', 'chức vụ', 'chức danh']);
        const idxEmail = getColIdx(['email', 'thư điện tử']);
        const idxCccd = getColIdx(['mật khẩu pdf', 'số cccd', 'cmnd', 'mật khẩu', 'password', 'cccd']);
        
        // New template columns
        const idxHireDate = getColIdx(['ngày vào làm', 'ngày vào', 'ngay vao lam', 'hire date']);
        const idxDependents = getColIdx(['số người phụ thuộc', 'người phụ thuộc', 'no. of dependants', 'dependents']);
        const idxStdDays = getColIdx(['ngày công chuẩn', 'công chuẩn', 'standard working days', 'standard days']);
        const idxPaidDays = getColIdx(['ngày công thực tế', 'ngày công tính lương', 'actual paid days', 'actual days']);

        const idxBasicSalary = getColIdx(['lương cơ bản', 'basic salary']);
        const idxResponsibilityAllowance = getColIdx(['phụ cấp trách nhiệm', 'responsibility allowance']);
        const idxHazardAllowance = getColIdx(['phụ cấp độc hại', 'hazard allowance', 'harmful allowance']);
        const idxHousingAllowance = getColIdx(['hỗ trợ nhà ở', 'phụ cấp (allowance)', 'allowance', 'housing, transport']);
        
        const idxActualSalary = getColIdx(['lương thực tế', 'lương thực tế theo ngày công', 'actual salary']);
        const idxOnCallOvertime = getColIdx(['tiền trực và làm thêm giờ', 'tiền trực', 'on-call & overtime pay', 'overtime pay']);
        const idxBonusHoliday = getColIdx(['thưởng lễ, tết, phép tồn', 'thưởng lễ, tết', 'holiday bonus', 'bonus']);
        const idxAbrProduct = getColIdx(['sản phẩm', 'abr/sản phẩm', 'abr/product']);
        const idxOtherAllowances = getColIdx(['phụ cấp khác', 'other allowances', 'ksk, chỉ định']);
        const idxOtherAdjustments = getColIdx(['điều chỉnh khác', 'khác/điều chỉnh', 'other adjustments']);
        
        const idxPersonalDeduction = getColIdx(['giảm trừ bản thân', 'personal deduction']);
        const idxDependantsDeduction = getColIdx(['giảm trừ người phụ thuộc', 'giảm trừ cho người phụ thuộc', 'dependants deduction']);
        const idxMandatoryInsurance = getColIdx(['bhxh, bhyt, bhtn (10.5%)', 'bhxh, bhyt, bhtn', 'bảo hiểm bắt buộc', 'mandatory insurance', 'si, hi, ui 10.5%']);
        const idxInsuranceAdjustment = getColIdx(['điều chỉnh bhxh, bhyt, bhtn', 'bảo hiểm điều chỉnh', 'insurance adjustment']);
        const idxTaxableIncome = getColIdx(['thu nhập tính thuế', 'thu nhập chịu thuế', 'taxable income', 'assessable income']);
        const idxPitMonthly = getColIdx(['thuế thu nhập cá nhân', 'pit', 'pit monthly']);
        const idxPostTaxAdjustments = getColIdx(['điều chỉnh sau thuế', 'cộng trừ sau thuế', 'other after tax', 'post-tax adjustments']);
        const idxUnionFee = getColIdx(['đoàn phí công đoàn', 'union fee', 'trade union fee']);
        const idxTotalDeductions = getColIdx(['các khoản giảm trừ', 'cộng khoản giảm trừ', 'total deductions']);
        const idxNetTakeHome = getColIdx(['thực lĩnh', 'thực nhận', 'net take home', 'net salary']);

        // Check required columns
        if (idxId === -1 || idxName === -1 || idxEmail === -1) {
          showToast('File Excel thiếu các cột bắt buộc: Mã nhân viên, Họ và tên, Email', 'error');
          return;
        }

        // Check template style
        const hasLegacyPrefix = headers.some(h => h && /^\d+(\.\d+)?[\.\s]/.test(String(h).trim()));
        const isNewTemplate = !hasLegacyPrefix && idxBasicSalary !== -1;

        // Find column indices for older standard 1 to 30 items
        const itemIndices: Record<string, number> = {};
        if (!isNewTemplate) {
          for (let i = 1; i <= 30; i++) {
            if (i === 1) {
              itemIndices['1_1'] = headers.findIndex(h => h && String(h).trim().startsWith('1.1 '));
              itemIndices['1_2'] = headers.findIndex(h => h && String(h).trim().startsWith('1.2 '));
            } else if (i === 2) {
              itemIndices['2'] = headers.findIndex(h => h && String(h).trim().startsWith('2. '));
            } else {
              itemIndices[String(i)] = headers.findIndex(h => h && String(h).trim().startsWith(`${i}. `));
            }
          }
        }

        // Load fresh employees list to sync
        const employeesSnap = await getDocs(collection(db, 'hr_employees'));
        const dbEmployees: any[] = [];
        employeesSnap.forEach((docSnap) => {
          dbEmployees.push({ id: docSnap.id, ...docSnap.data() });
        });

        let syncAddedCount = 0;
        let syncUpdatedCount = 0;

        const parsedRecords: any[] = [];
        for (let rowIdx = 1; rowIdx < data.length; rowIdx++) {
          const row = data[rowIdx];
          if (!row || row.length === 0 || !row[idxId]) continue;

          const getValue = (idx: number, defaultValue: any = '') => {
            return idx !== -1 && row[idx] !== undefined ? row[idx] : defaultValue;
          };

          const getNumericValue = (idx: number) => {
            if (idx === -1 || row[idx] === undefined || row[idx] === null) return 0;
            const val = String(row[idx]).replace(/[^0-9.-]/g, '');
            const num = Number(val);
            return isNaN(num) ? 0 : num;
          };

          const record: any = {
            id: `row-${rowIdx}-${Date.now()}`,
            employeeId: String(getValue(idxId)).trim(),
            name: String(getValue(idxName)).trim(),
            departmentName: String(getValue(idxDept, 'Chưa phân bổ')).trim(),
            position: String(getValue(idxPos, 'Nhân viên')).trim(),
            email: String(getValue(idxEmail)).trim(),
            cccd: String(getValue(idxCccd, '123456')).trim(),
            isNewTemplate,
          };

          if (isNewTemplate) {
            record.hireDate = String(getValue(idxHireDate, '16/09/2024')).trim();
            record.noDependents = Number(getValue(idxDependents, 0));
            record.numDependents = record.noDependents;
            record.standardWorkDays = Number(getValue(idxStdDays, 26)) || 26;
            record.actualPaidDays = Number(getValue(idxPaidDays, 26)) || 26;
            record.paidWorkDays = record.actualPaidDays;
            record.workDays = `${record.actualPaidDays}/${record.standardWorkDays}`;

            record.basicSalary = getNumericValue(idxBasicSalary);
            record.baseSalary = record.basicSalary;
            record.responsibilityAllowance = getNumericValue(idxResponsibilityAllowance);
            record.hazardAllowance = getNumericValue(idxHazardAllowance);
            record.harmfulAllowance = record.hazardAllowance;
            record.housingTransportPhoneAllowance = getNumericValue(idxHousingAllowance);
            record.allowance = record.housingTransportPhoneAllowance;

            record.actualSalary = getNumericValue(idxActualSalary);
            record.onCallOvertimePay = getNumericValue(idxOnCallOvertime);
            record.overtimePay = record.onCallOvertimePay;
            record.bonusHolidayTetUnusedLeave = getNumericValue(idxBonusHoliday);
            record.holidayBonus = record.bonusHolidayTetUnusedLeave;
            record.abrProductPay = getNumericValue(idxAbrProduct);
            record.abrProduct = record.abrProductPay;
            record.otherAllowances = getNumericValue(idxOtherAllowances);
            record.otherAdjustments = getNumericValue(idxOtherAdjustments);
            
            record.total_B = getNumericValue(getColIdx(['tổng thu nhập', 'total gross'])) || (record.actualSalary + record.onCallOvertimePay + record.bonusHolidayTetUnusedLeave + record.abrProductPay + record.otherAllowances + record.otherAdjustments);
            record.totalGross = record.total_B;

            record.personalDeduction = getNumericValue(idxPersonalDeduction) || 15500000;
            record.dependantsDeduction = getNumericValue(idxDependantsDeduction) || (record.noDependents * 4400000);
            record.dependentsDeduction = record.dependantsDeduction;
            record.insuranceDeduction = getNumericValue(idxMandatoryInsurance);
            record.mandatoryInsurance = record.insuranceDeduction;
            record.insuranceAdjustment = getNumericValue(idxInsuranceAdjustment);

            record.taxableIncome = getNumericValue(idxTaxableIncome);
            record.assessableIncome = record.taxableIncome;
            record.pitTax = getNumericValue(idxPitMonthly);
            record.pitMonthly = record.pitTax;
            record.postTaxAdjustments = getNumericValue(idxPostTaxAdjustments);
            record.otherAfterTax = record.postTaxAdjustments;
            record.tradeUnionFee = getNumericValue(idxUnionFee);
            record.unionFee = record.tradeUnionFee;

            record.totalDeductions = getNumericValue(idxTotalDeductions) || (record.insuranceDeduction + record.insuranceAdjustment + record.pitTax + record.postTaxAdjustments + record.tradeUnionFee);
            record.total_C = record.totalDeductions;

            record.netTakeHome = getNumericValue(idxNetTakeHome) || (record.total_B - record.total_C);
            record.netSalary = record.netTakeHome;
            record.total_D = record.netTakeHome;
          } else {
            record.workDays = String(getValue(getColIdx(['ngày công', 'công chuẩn', 'ngay cong', 'ngày công tính lương']), '26/26')).trim();
            // Populate sub-items for legacy support
            for (const key of Object.keys(itemIndices)) {
              const idx = itemIndices[key];
              record[`item_${key}`] = getNumericValue(idx);
            }

            // Calculate summary values:
            // B = sum(3 to 19) - 11
            let sumB = 0;
            for (let k = 3; k <= 19; k++) {
              if (k === 11) continue;
              sumB += record[`item_${k}`] || 0;
            }
            record.total_B = sumB;

            // C = sum(20 to 27) + 30
            let sumC = 0;
            for (let k = 20; k <= 27; k++) {
              sumC += record[`item_${k}`] || 0;
            }
            sumC += record[`item_30`] || 0;
            record.total_C = sumC;

            // D = B - C + 29
            const val29 = record[`item_29`] || 0;
            record.total_D = sumB - sumC + val29;
          }

          // --- AUTOMATIC BI-DIRECTIONAL PROFILE SYNC ---
          const existingEmp = dbEmployees.find(emp => emp.employeeId && emp.employeeId.toLowerCase() === record.employeeId.toLowerCase());
          
          const deptNameInput = record.departmentName.trim().toLowerCase();
          let departmentId = '';
          if (deptNameInput) {
            const foundDept = departments.find(d => d.name.toLowerCase().includes(deptNameInput) || deptNameInput.includes(d.name.toLowerCase()));
            if (foundDept) {
              departmentId = foundDept.id;
            } else {
              departmentId = departments[0]?.id || '';
            }
          } else {
            departmentId = departments[0]?.id || '';
          }

          const empPayload: any = {
            employeeId: record.employeeId,
            name: record.name,
            email: record.email,
            position: record.position,
            departmentId,
            pdfPassword: record.cccd || '123456',
          };

          if (isNewTemplate) {
            empPayload.hireDate = record.hireDate || '16/09/2024';
            empPayload.noDependents = record.noDependents || 0;
            empPayload.standardWorkDays = record.standardWorkDays || 26;
            empPayload.actualPaidDays = record.actualPaidDays || 26;
            empPayload.basicSalary = record.basicSalary || 0;
            empPayload.allowance = record.allowance || 0;
            empPayload.deduction = record.mandatoryInsurance || 0;
          } else {
            empPayload.hireDate = existingEmp?.hireDate || '16/09/2024';
            empPayload.noDependents = existingEmp?.noDependents || 0;
            empPayload.standardWorkDays = existingEmp?.standardWorkDays || 26;
            empPayload.actualPaidDays = existingEmp?.actualPaidDays || 26;
            empPayload.basicSalary = existingEmp?.basicSalary || record.item_1_1 || 10000000;
            empPayload.allowance = existingEmp?.allowance || record.item_3 || 500000;
            empPayload.deduction = existingEmp?.deduction || record.item_20 || 1050000;
          }

          // Retain existing phone if available
          empPayload.phone = existingEmp?.phone || record.cccd || '';

          if (existingEmp) {
            const empDocRef = doc(db, 'hr_employees', existingEmp.id);
            await updateDoc(empDocRef, empPayload);
            syncUpdatedCount++;
          } else {
            await addDoc(collection(db, 'hr_employees'), empPayload);
            syncAddedCount++;
          }

          parsedRecords.push(record);
        }

        // Save states
        setPayrollRecords(parsedRecords);
        setSelectedEmployeesForBulk(parsedRecords.map(r => r.employeeId));

        // Save to central database (persistent cloud storage fallback)
        const docId = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
        const payrollDoc = {
          id: docId,
          month: selectedMonth,
          year: selectedYear,
          uploadedAt: new Date().toISOString(),
          records: parsedRecords
        };

        const docRef = doc(db, 'monthly_payrolls', docId);
        await setDoc(docRef, payrollDoc);
        
        // Refresh employees state so directory is instantly updated
        await loadEmployees();
        await loadAllPayrolls();

        showToast(`Đã lưu bảng lương và đồng bộ ${parsedRecords.length} hồ sơ nhân sự (Thêm mới: ${syncAddedCount}, Cập nhật: ${syncUpdatedCount})!`, 'success');

        // Clear the file input so it can be re-triggered
        if (fileInputRef.current) fileInputRef.current.value = '';
      } catch (err: any) {
        console.error('Error parsing Excel:', err);
        showToast(`Lỗi xử lý file Excel: ${err.message}`, 'error');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleClearMonthlyPayroll = async () => {
    try {
      const docId = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
      const docRef = doc(db, 'monthly_payrolls', docId);
      await deleteDoc(docRef);
      setPayrollRecords([]);
      setSelectedEmployeesForBulk([]);
      await loadAllPayrolls();
      showToast('Đã xóa bảng lương tháng này khỏi cơ sở dữ liệu!', 'info');
    } catch (err: any) {
      console.error('Error clearing payroll:', err);
      showToast('Không thể xóa bảng lương: ' + err.message, 'error');
    } finally {
      setIsDeletePayrollConfirmOpen(false);
    }
  };

  // Save specific monthly payroll overrides
  const startEditingPayroll = (emp: HR_Employee) => {
    setEditingPayrollId(emp.id);
    const savedOverride = payrollOverrides[emp.id] || { allowance: emp.allowance, deduction: emp.deduction, notes: '' };
    setPayrollEditForm({
      allowance: savedOverride.allowance,
      deduction: savedOverride.deduction,
      notes: savedOverride.notes
    });
  };

  const savePayrollOverride = (empId: string) => {
    setPayrollOverrides(prev => ({
      ...prev,
      [empId]: {
        allowance: Number(payrollEditForm.allowance) || 0,
        deduction: Number(payrollEditForm.deduction) || 0,
        notes: payrollEditForm.notes
      }
    }));
    setEditingPayrollId(null);
    showToast('Đã ghi nhận thay đổi lương tháng này', 'success');
  };

  // Helper: Format to Vietnam currency
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  // Filtered lists
  const filteredEmployees = useMemo(() => {
    return employees.filter(emp => {
      const matchesSearch = emp.name.toLowerCase().includes(employeeSearchQuery.toLowerCase()) || 
                            emp.employeeId.toLowerCase().includes(employeeSearchQuery.toLowerCase());
      const matchesDept = departmentFilter ? emp.departmentId === departmentFilter : true;
      return matchesSearch && matchesDept;
    });
  }, [employees, employeeSearchQuery, departmentFilter]);

  const filteredPayrollRecords = useMemo(() => {
    return payrollRecords.filter(rec => {
      const name = rec.name || '';
      const empId = rec.employeeId || '';
      const dept = rec.departmentName || '';
      const matchesSearch = name.toLowerCase().includes(payrollSearchQuery.toLowerCase()) ||
                            empId.toLowerCase().includes(payrollSearchQuery.toLowerCase());
      const matchesDept = payrollDeptFilter ? dept.toLowerCase() === payrollDeptFilter.toLowerCase() : true;
      return matchesSearch && matchesDept;
    });
  }, [payrollRecords, payrollSearchQuery, payrollDeptFilter]);

  const uniquePayrollDepts = useMemo(() => {
    const depts = new Set<string>();
    payrollRecords.forEach(rec => {
      if (rec.departmentName) depts.add(rec.departmentName);
    });
    return Array.from(depts);
  }, [payrollRecords]);

  // Payload builders for PDF/Email generation
  const getPayloadForExcelRecord = (record: any) => {
    let basicSalary = 0;
    let actualSalary = 0;
    let harmfulAllowance = 0;
    let allowance = 0;
    let holidayBonus = 0;
    let abrProduct = 0;
    let overtimePay = 0;
    let otherAdjustments = 0;
    let totalGross = 0;
    
    let personalDeduction = 15500000;
    let dependantsDeduction = 0;
    let mandatoryInsurance = 0;
    let insuranceAdjustment = 0;
    
    let taxableIncome = 0;
    let assessableIncome = 0;
    let pitMonthly = 0;
    let otherAfterTax = 0;
    let unionFee = 0;
    let netTakeHome = 0;

    if (record.isNewTemplate) {
      basicSalary = record.basicSalary || 0;
      actualSalary = record.actualSalary || 0;
      harmfulAllowance = record.harmfulAllowance || 0;
      allowance = record.allowance || 0;
      holidayBonus = record.holidayBonus || 0;
      abrProduct = record.abrProduct || 0;
      overtimePay = record.overtimePay || 0;
      otherAdjustments = record.otherAdjustments || 0;
      totalGross = record.totalGross || (actualSalary + harmfulAllowance + allowance + holidayBonus + abrProduct + overtimePay + otherAdjustments);
      
      personalDeduction = record.personalDeduction !== undefined ? record.personalDeduction : 15500000;
      dependantsDeduction = record.dependantsDeduction !== undefined ? record.dependantsDeduction : (record.noDependents || 0) * 4400000;
      mandatoryInsurance = record.mandatoryInsurance || 0;
      insuranceAdjustment = record.insuranceAdjustment || 0;
      
      taxableIncome = record.taxableIncome !== undefined ? record.taxableIncome : Math.max(0, totalGross - harmfulAllowance - allowance);
      assessableIncome = record.assessableIncome !== undefined ? record.assessableIncome : Math.max(0, taxableIncome - (personalDeduction + dependantsDeduction + mandatoryInsurance));
      pitMonthly = record.pitMonthly || 0;
      otherAfterTax = record.otherAfterTax || 0;
      unionFee = record.unionFee || 0;
      netTakeHome = record.netTakeHome || (totalGross - (mandatoryInsurance + insuranceAdjustment + pitMonthly + otherAfterTax + unionFee));
    } else {
      // Extract standard legacy columns items:
      basicSalary = record.item_2 || 0;
      actualSalary = record.item_13 || record.item_3 || 0;
      harmfulAllowance = record.item_12 || 0; 
      allowance = record.item_1_2 || record.item_10 || 0; 
      holidayBonus = record.item_15 || 0; 
      abrProduct = record.item_8 || record.item_19 || 0; 
      overtimePay = (record.item_5 || 0) + (record.item_6 || 0) + (record.item_7 || 0); 
      otherAdjustments = record.item_9 || 0; 
      
      totalGross = record.total_B || (actualSalary + harmfulAllowance + allowance + holidayBonus + abrProduct + overtimePay + otherAdjustments);
      
      personalDeduction = record.item_18 || 15500000; 
      dependantsDeduction = record.item_19 || (record.item_26 || 0) * 4400000; 
      mandatoryInsurance = record.item_20 || 0; 
      insuranceAdjustment = (record.item_21 || 0) + (record.item_22 || 0); 
      
      taxableIncome = record.item_22 || Math.max(0, totalGross - harmfulAllowance - allowance); 
      assessableIncome = record.item_23 || Math.max(0, taxableIncome - (personalDeduction + dependantsDeduction + mandatoryInsurance));
      pitMonthly = record.item_24 || 0; 
      otherAfterTax = record.item_25 || 0; 
      unionFee = record.item_23 || 0; 
      
      netTakeHome = record.total_D || (totalGross - (mandatoryInsurance + insuranceAdjustment + pitMonthly + otherAfterTax + unionFee));
    }

    const payslip = {
      month: record.month !== undefined ? record.month : selectedMonth,
      year: record.year !== undefined ? record.year : selectedYear,
      workDays: record.workDays,
      
      hireDate: record.hireDate || '16/09/2024',
      noDependents: record.noDependents || record.item_26 || 0,
      standardWorkDays: record.standardWorkDays || 26, 
      actualPaidDays: record.actualPaidDays || 26, 
      
      basicSalary,
      actualSalary,
      harmfulAllowance,
      allowance,
      holidayBonus,
      abrProduct,
      overtimePay,
      otherAdjustments,
      totalGross,
      
      personalDeduction,
      dependantsDeduction,
      mandatoryInsurance,
      insuranceAdjustment,
      
      taxableIncome,
      assessableIncome,
      pitMonthly,
      otherAfterTax,
      unionFee,
      netTakeHome,
      
      total_B: totalGross,
      total_C: mandatoryInsurance + insuranceAdjustment + pitMonthly + otherAfterTax + unionFee,
      total_D: netTakeHome,
      ...record
    };

    const employeeData = {
      name: record.name,
      employeeId: record.employeeId,
      email: record.email,
      phone: '',
      position: record.position,
      departmentName: record.departmentName || 'Chưa phân bổ',
      pdfPassword: (record.cccd || '123456').trim()
    };

    return { employeeData, payslip };
  };

  const getPayloadForDirectoryEmployee = (emp: HR_Employee, customMonth?: number, customYear?: number) => {
    const overrides = payrollOverrides[emp.id] || { allowance: emp.allowance, deduction: emp.deduction, notes: '' };
    const basicSalary = emp.basicSalary;
    
    const actualSalary = Math.round(basicSalary * (emp.actualPaidDays || 26) / (emp.standardWorkDays || 26));
    const harmfulAllowance = 500000; 
    const allowance = overrides.allowance || emp.allowance || 500000;
    const holidayBonus = 0;
    const abrProduct = 20000000; 
    const overtimePay = 2000000;
    const otherAdjustments = 2000000;
    
    const totalGross = actualSalary + harmfulAllowance + allowance + holidayBonus + abrProduct + overtimePay + otherAdjustments;
    
    const personalDeduction = 15500000;
    const dependantsDeduction = (emp.noDependents || 0) * 4400000; 
    const mandatoryInsurance = overrides.deduction || emp.deduction || Math.round(basicSalary * 0.105);
    const insuranceAdjustment = 0;
    
    const calculatedTaxable = totalGross - (harmfulAllowance + allowance);
    const calculatedAssessable = Math.max(0, calculatedTaxable - (personalDeduction + dependantsDeduction + mandatoryInsurance + insuranceAdjustment));
    
    const computePIT = (assessable: number) => {
      if (assessable <= 0) return 0;
      let pit = 0;
      if (assessable <= 5000000) {
        pit = assessable * 0.05;
      } else if (assessable <= 10000000) {
        pit = 250000 + (assessable - 5000000) * 0.10;
      } else if (assessable <= 18000000) {
        pit = 750000 + (assessable - 10000000) * 0.15;
      } else if (assessable <= 32000000) {
        pit = 1950000 + (assessable - 18000000) * 0.20;
      } else if (assessable <= 52000000) {
        pit = 4750000 + (assessable - 32000000) * 0.25;
      } else if (assessable <= 80000000) {
        pit = 9750000 + (assessable - 52000000) * 0.30;
      } else {
        pit = 18150000 + (assessable - 80000000) * 0.35;
      }
      return Math.round(pit);
    };
    
    const pitMonthly = computePIT(calculatedAssessable);
    const otherAfterTax = 0;
    const unionFee = 50000;
    const netTakeHome = totalGross - mandatoryInsurance - insuranceAdjustment - pitMonthly - unionFee - otherAfterTax;

    const payslip = {
      month: customMonth || selectedMonth,
      year: customYear || selectedYear,
      workDays: `${emp.actualPaidDays || 26}/${emp.standardWorkDays || 26}`,
      hireDate: emp.hireDate || '16/09/2024',
      noDependents: emp.noDependents || 0,
      standardWorkDays: emp.standardWorkDays || 26,
      actualPaidDays: emp.actualPaidDays || 26,
      
      basicSalary,
      responsibilityAllowance: 0,
      housingAllowance: 0,
      actualSalary,
      harmfulAllowance,
      allowance,
      holidayBonus,
      abrProduct,
      overtimePay,
      otherAllowances: 0,
      otherAdjustments,
      totalGross,
      
      personalDeduction,
      dependantsDeduction,
      mandatoryInsurance,
      insuranceAdjustment,
      
      taxableIncome: calculatedTaxable,
      assessableIncome: calculatedAssessable,
      pitMonthly,
      otherAfterTax,
      unionFee,
      netTakeHome,
      notes: overrides.notes,
      
      total_B: totalGross,
      total_C: mandatoryInsurance + insuranceAdjustment + pitMonthly + otherAfterTax + unionFee,
      total_D: netTakeHome
    };

    const employeeData = {
      name: emp.name,
      employeeId: emp.employeeId,
      email: emp.email,
      phone: emp.phone,
      position: emp.position,
      departmentName: departments.find(d => d.id === emp.departmentId)?.name || 'Chưa phân bổ',
      pdfPassword: emp.pdfPassword || emp.phone || '123456'
    };

    return { employeeData, payslip };
  };

  // Download PDF file directly from server
  const handleDownloadPdf = async (emp: any, isExcelRecord: boolean = false) => {
    setIsGeneratingPdfId(emp.id);
    try {
      const { employeeData, payslip } = isExcelRecord ? getPayloadForExcelRecord(emp) : getPayloadForDirectoryEmployee(emp);

      const response = await fetch('/api/hr/payslip/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee: employeeData, payslip })
      });

      if (!response.ok) {
        let errorMsg = 'Server returned an error generating PDF';
        try {
          const errorData = await response.json();
          if (errorData.error) errorMsg += ': ' + errorData.error;
        } catch(e) {}
        throw new Error(errorMsg);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PhieuLuong_${employeeData.employeeId}_T${selectedMonth}_${selectedYear}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      showToast(`Đã tải xuống phiếu lương mật cho ${employeeData.name}`, 'success');
    } catch (err: any) {
      console.error('Error generating PDF:', err);
      showToast(`Lỗi tạo PDF: ${err.message}`, 'error');
    } finally {
      setIsGeneratingPdfId(null);
    }
  };

  // Send single payslip email
  const handleSendSingleEmail = async (emp: any, isExcelRecord: boolean = false) => {
    setIsGeneratingPdfId(emp.id);
    try {
      const { employeeData, payslip } = isExcelRecord ? getPayloadForExcelRecord(emp) : getPayloadForDirectoryEmployee(emp);

      const response = await fetch('/api/hr/payslip/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee: employeeData, payslip })
      });

      const result = await response.json();
      if (response.ok && result.success) {
        if (result.status === 'sent') {
          showToast(`Đã gửi phiếu lương THÀNH CÔNG qua email thực tới ${employeeData.email}!`, 'success');
        } else {
          showToast(`Mô phỏng gửi thành công! Thư đã chuyển tới Hộp thư mô phỏng của ${employeeData.name}!`, 'info');
        }
      } else {
        showToast(`Lỗi gửi email: ${result.errorMessage || 'Lỗi không xác định'}`, 'error');
      }
    } catch (err: any) {
      console.error('Error sending email:', err);
      showToast(`Lỗi hệ thống: ${err.message}`, 'error');
    } finally {
      setIsGeneratingPdfId(null);
    }
  };

  // Bulk send payslips
  const handleBulkSendEmails = async () => {
    const isUsingExcel = payrollRecords.length > 0;
    const targetList = isUsingExcel ? payrollRecords : employees;
    const selectedIds = selectedEmployeesForBulk;

    if (selectedIds.length === 0) {
      showToast('Vui lòng chọn ít nhất một nhân viên để gửi', 'error');
      return;
    }

    setIsBulkModalOpen(false);
    setIsBulkSending(true);
    setBulkSendProgress({ current: 0, total: selectedIds.length });
    setBulkSendLogs(['Bắt đầu quy trình gửi bảng lương hàng loạt bảo mật...', `Tổng số nhân sự: ${selectedIds.length}`]);

    // Filter items to send
    const activeItems = targetList.filter(item => selectedIds.includes(isUsingExcel ? item.employeeId : item.id));

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < activeItems.length; i++) {
      const item = activeItems[i];
      setBulkSendProgress(prev => ({ ...prev, current: i + 1 }));
      setBulkSendLogs(prev => [...prev, `[${i + 1}/${activeItems.length}] Đang xử lý: ${item.name} (ID: ${item.employeeId})...`]);

      try {
        const { employeeData, payslip } = isUsingExcel ? getPayloadForExcelRecord(item) : getPayloadForDirectoryEmployee(item);

        // Add a realistic 400ms lag per document for beautiful progress visualizer
        await new Promise(r => setTimeout(r, 400));

        const response = await fetch('/api/hr/payslip/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ employee: employeeData, payslip })
        });

        const result = await response.json();
        if (response.ok && result.success) {
          successCount++;
          const statusText = result.status === 'sent' ? 'THÀNH CÔNG (GỬI THẬT)' : 'THÀNH CÔNG (MÔ PHỎNG)';
          setBulkSendLogs(prev => [...prev, `   ↳ Kết quả: ${statusText} - Mật khẩu CCCD: ${employeeData.pdfPassword}`]);
        } else {
          failCount++;
          setBulkSendLogs(prev => [...prev, `   ↳ THẤT BẠI: ${result.errorMessage || 'Lỗi server'}`]);
        }
      } catch (err: any) {
        failCount++;
        setBulkSendLogs(prev => [...prev, `   ↳ LỖI: ${err.message}`]);
      }
    }

    setBulkSendLogs(prev => [
      ...prev,
      '==================================================',
      'ĐỒNG BỘ HOÀN TẤT!',
      `✓ Đã xử lý thành công: ${successCount} nhân sự`,
      failCount > 0 ? `✗ Thất bại: ${failCount} nhân sự` : '✓ Tất cả phiếu lương đã được gửi và mã hóa tuyệt đối!'
    ]);

    showToast(`Đã gửi bảng lương hàng loạt thành công cho ${successCount} nhân sự!`, 'success');
    loadMailboxLogs(); // Reload simulated mailbox
  };

  // Handle encrypted attachment password opening inside sandbox mailbox
  const handleOpenEncryptedAttachment = () => {
    if (!selectedEmail) return;
    setPasswordError('');
    
    if (enteredPassword === selectedEmail.pdfPasswordUsed) {
      setIsDecrypted(true);
      showToast('Đã giải mã phiếu lương thành công!', 'success');
      
      // Trigger download of the decrypted file directly from the base64 data
      try {
        const byteCharacters = atob(selectedEmail.pdfBase64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `PhieuLuong_GiaiMa_${selectedEmail.employeeId}_T${selectedEmail.month}_${selectedEmail.year}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      } catch (err) {
        console.error('Error generating decrypted attachment blob:', err);
      }
      
      setIsPasswordModalOpen(false);
      setEnteredPassword('');
    } else {
      setPasswordError('Mật khẩu giải mã không đúng. Vui lòng thử lại.');
    }
  };

  return (
    <div className="flex flex-col h-full w-full max-w-7xl mx-auto pb-10">
      
      {/* Sub-tab Navigation */}
      <div className="bg-[#1E293B] text-slate-300 px-4 shrink-0 shadow-sm flex items-center justify-between overflow-x-auto hide-scrollbar rounded-none border-b border-slate-800 sticky top-0 z-10 w-full mb-6">
        <div className="flex items-center overflow-x-auto hide-scrollbar w-full">
          {canViewEmployees && (
            <button 
              onClick={() => setActiveSubTab('employees')} 
              className={cn(
                "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none flex items-center gap-2 cursor-pointer", 
                activeSubTab === 'employees' 
                  ? "border-tmmc-light/40 text-white bg-slate-800/50" 
                  : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
              )}
            >
              <Users className="w-4 h-4" />
              Hồ sơ Nhân sự
            </button>
          )}
          {canViewPayroll && (
            <button 
              onClick={() => setActiveSubTab('payroll')} 
              className={cn(
                "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none flex items-center gap-2 cursor-pointer", 
                activeSubTab === 'payroll' 
                  ? "border-tmmc-light/40 text-white bg-slate-800/50" 
                  : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
              )}
            >
              <Coins className="w-4 h-4" />
              Lập & Gửi Bảng lương
            </button>
          )}
          {canViewSettings && (
            <button 
              onClick={() => setActiveSubTab('smtp')} 
              className={cn(
                "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none flex items-center gap-2 cursor-pointer", 
                activeSubTab === 'smtp' 
                  ? "border-tmmc-light/40 text-white bg-slate-800/50" 
                  : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
              )}
            >
              <SettingsIcon className="w-4 h-4" />
              Cấu hình Mailer (SMTP)
            </button>
          )}
          {canViewSandbox && (
            <button 
              onClick={() => setActiveSubTab('mailbox')} 
              className={cn(
                "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap rounded-none flex items-center gap-2 relative cursor-pointer", 
                activeSubTab === 'mailbox' 
                  ? "border-tmmc-light/40 text-white bg-slate-800/50" 
                  : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
              )}
            >
              <Inbox className="w-4 h-4" />
              Hộp thư mô phỏng (Sandbox)
              {sentEmails.length > 0 && (
                <Badge variant="error" className="ml-1 px-1.5 py-0 rounded-none text-[8px] animate-pulse">
                  {sentEmails.length}
                </Badge>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area based on Sub-tab */}
      <div className="flex-1 overflow-y-auto min-h-0 flex flex-col px-2">
        
        {/* ======================= TAB 1: EMPLOYEES ======================= */}
        {activeSubTab === 'employees' && (
          <div className="space-y-6">
            
            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
              <div className="flex flex-1 gap-3 max-w-lg">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
                  <input 
                    type="text" 
                    placeholder="Tìm theo họ tên hoặc mã nhân viên..." 
                    className="pl-10 pr-4 py-2 bg-white border border-zinc-200 rounded-none text-xs font-medium focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-950 w-full"
                    value={employeeSearchQuery}
                    onChange={(e) => setEmployeeSearchQuery(e.target.value)}
                  />
                </div>
                
                <select 
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-none text-xs font-medium focus:outline-none focus:ring-1 focus:ring-zinc-900"
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                >
                  <option value="">Tất cả khoa phòng</option>
                  {departments.map(dept => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </select>
              </div>

              {canEditEmployees && (
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <input 
                    type="file" 
                    ref={employeeFileInputRef} 
                    onChange={handleEmployeeExcelUpload} 
                    accept=".xlsx,.xls" 
                    className="hidden" 
                  />
                  <Button 
                    onClick={handleDownloadEmployeeTemplate}
                    variant="outline"
                    className="h-9 px-3 text-xs font-bold gap-2 border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  >
                    <Download className="w-4 h-4" />
                    Tải mẫu Excel HSNS
                  </Button>
                  <Button 
                    onClick={() => employeeFileInputRef.current?.click()}
                    variant="outline"
                    className="h-9 px-3 text-xs font-bold gap-2 border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  >
                    <Upload className="w-4 h-4" />
                    Nhập Excel HSNS
                  </Button>
                  <Button onClick={openAddEmployeeModal} className="h-9 px-4 text-xs font-bold gap-2 bg-zinc-900 text-white border-zinc-950 shrink-0">
                    <Plus className="w-4 h-4" />
                    Thêm nhân viên
                  </Button>
                </div>
              )}
            </div>

            {/* Employee Directory Table */}
            {isLoadingEmployees ? (
              <div className="py-20 text-center flex flex-col items-center justify-center">
                <Loader2 className="w-8 h-8 text-zinc-400 animate-spin mb-3" />
                <p className="text-zinc-500 text-xs font-bold">Đang tải danh sách nhân viên...</p>
              </div>
            ) : filteredEmployees.length === 0 ? (
              <Card className="p-16 text-center border-zinc-100 flex flex-col items-center">
                <Users className="w-12 h-12 text-zinc-200 mb-4" />
                <p className="text-zinc-500 font-bold text-sm">Chưa có nhân viên nào phù hợp</p>
                <p className="text-zinc-400 text-xs mt-1">Bấm nút "Thêm nhân viên" để bắt đầu nhập dữ liệu.</p>
              </Card>
            ) : (
              <div className="bg-white border border-zinc-200/80 rounded-none shadow-sm">
                <div className="overflow-x-auto visible-scrollbar-x pb-2">
                  <table className="w-full min-w-[1250px] text-left border-collapse">
                    <thead>
                      <tr className="bg-zinc-100/40 border-b border-zinc-200 text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                        <th className="px-6 py-4 font-sans font-bold text-zinc-600 whitespace-nowrap w-[100px]">Mã NV</th>
                        <th className="px-6 py-4 font-sans font-bold text-zinc-600 whitespace-nowrap w-[180px]">Họ và tên</th>
                        <th className="px-6 py-4 font-sans font-bold text-zinc-600 whitespace-nowrap w-[220px]">Khoa phòng / Chức vụ</th>
                        <th className="px-6 py-4 font-sans font-bold text-zinc-600 whitespace-nowrap w-[180px]">Liên hệ</th>
                        <th className="px-6 py-4 text-right font-sans font-bold text-zinc-600 whitespace-nowrap w-[140px]">Lương cơ bản</th>
                        <th className="px-6 py-4 text-right font-sans font-bold text-zinc-600 whitespace-nowrap w-[140px]">Thực lãnh</th>
                        <th className="px-6 py-4 font-sans font-bold text-zinc-600 whitespace-nowrap w-[130px]">Mật khẩu PDF</th>
                        <th className="px-6 py-4 text-center font-sans font-bold text-zinc-600 whitespace-nowrap w-[160px]">Bảng lương PDF</th>
                        <th className="px-6 py-4 text-center font-sans font-bold text-zinc-600 whitespace-nowrap w-[100px]">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-xs">
                      {filteredEmployees.map(emp => {
                        const dept = departments.find(d => d.id === emp.departmentId);
                        const latestPayroll = getLatestPayrollForEmployee(emp.employeeId);
                        const isActualPayroll = !!latestPayroll;
                        const netSalary = isActualPayroll 
                          ? (latestPayroll.record.total_D || latestPayroll.record.netTakeHome || 0) 
                          : null;

                        return (
                          <tr key={emp.id} className="hover:bg-zinc-50/30 transition-colors">
                            <td className="px-6 py-4 font-mono font-bold text-zinc-900 whitespace-nowrap">{emp.employeeId}</td>
                            <td className="px-6 py-4 font-bold text-zinc-800 whitespace-nowrap">{emp.name}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <p className="font-semibold text-zinc-700">{dept?.name || 'Chưa phân bổ'}</p>
                              <p className="text-zinc-400 text-[10px]">{emp.position || 'Nhân viên'}</p>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <p className="font-semibold text-zinc-600">{emp.email}</p>
                              <p className="text-zinc-400 text-[10px]">{emp.phone || 'N/A'}</p>
                            </td>
                            <td className="px-6 py-4 text-right font-mono font-bold text-teal-600 whitespace-nowrap">{formatCurrency(emp.basicSalary)}</td>
                            <td className="px-6 py-4 text-right font-mono font-bold whitespace-nowrap">
                              {isActualPayroll && netSalary !== null ? (
                                <>
                                  <p className="text-emerald-600 font-black">{formatCurrency(netSalary)}</p>
                                  <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-100">
                                    Tháng {latestPayroll.month}/{latestPayroll.year}
                                  </span>
                                </>
                              ) : (
                                <span className="text-zinc-400 font-normal">-</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-zinc-100 border border-zinc-200 text-zinc-600 font-mono text-[10px]">
                                <Lock className="w-3 h-3 text-zinc-400" />
                                {emp.pdfPassword || emp.phone || '123456'}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center whitespace-nowrap">
                              {isActualPayroll ? (
                                <button
                                  onClick={() => handleDownloadPdf(latestPayroll.record, true)}
                                  disabled={isGeneratingPdfId === latestPayroll.record.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-none bg-zinc-900 border border-zinc-950 text-white font-bold text-[10px] hover:bg-zinc-800 transition-all shadow-sm"
                                  title={`Tải xuống phiếu lương chính thức Tháng ${latestPayroll.month}/${latestPayroll.year}`}
                                >
                                  {isGeneratingPdfId === latestPayroll.record.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <FileText className="w-3.5 h-3.5" />
                                  )}
                                  Tải PDF (T{latestPayroll.month}/{latestPayroll.year})
                                </button>
                              ) : (
                                <span className="text-zinc-400 font-normal">-</span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-2">
                                {canEditEmployees && (
                                  <button 
                                    onClick={() => openEditEmployeeModal(emp)}
                                    className="p-1.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-none transition-all"
                                    title="Chỉnh sửa thông tin"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canDeleteEmployees && (
                                  <button 
                                    onClick={() => setDeletingEmployeeId(emp.id)}
                                    className="p-1.5 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-none transition-all"
                                    title="Xóa nhân sự"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {!canEditEmployees && !canDeleteEmployees && (
                                  <span className="text-zinc-300 text-[10px] font-bold">Chỉ xem</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================= TAB 2: PAYROLL & BULK MAIL ======================= */}
        {activeSubTab === 'payroll' && (
          <div className="space-y-6">
            
            {/* Options Bar */}
            <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center bg-white border border-zinc-200 rounded-none p-5 shadow-sm">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Tháng làm việc</label>
                  <div className="flex items-center gap-2">
                    <select 
                      className="px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                        <option key={m} value={m}>Tháng {m}</option>
                      ))}
                    </select>
                    <select 
                      className="px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs font-bold focus:outline-none"
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(Number(e.target.value))}
                    >
                      {[2025, 2026, 2027].map(y => (
                        <option key={y} value={y}>Năm {y}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="h-8 w-[1px] bg-zinc-200 hidden md:block" />

                <div className="flex flex-col gap-0.5">
                  <p className="text-xs font-bold text-zinc-800 font-sans">Thống kê tháng: {selectedMonth}/{selectedYear}</p>
                  {payrollRecords.length > 0 ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-zinc-500">Có {payrollRecords.length} dòng bảng lương.</span>
                      <span className="text-[10px] font-bold text-emerald-600">Tổng thực nhận: {formatCurrency(payrollRecords.reduce((sum, r) => sum + (r.total_D || 0), 0))}</span>
                    </div>
                  ) : (
                    <p className="text-[10px] font-semibold text-zinc-400">Chưa tải bảng lương Excel cho tháng này.</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto self-stretch md:self-auto justify-end">
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleExcelUpload} 
                  accept=".xlsx,.xls" 
                  className="hidden" 
                />
                
                <Button 
                  onClick={handleDownloadTemplate}
                  variant="outline"
                  className="h-9 px-3 text-xs font-bold gap-2 border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                  title="Tải tệp Excel mẫu với cấu trúc bộ cột khớp 1:1 phiếu lương PDF"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  Tải mẫu Excel (Khớp 1:1 PDF)
                </Button>

                {payrollRecords.length > 0 && (
                  <Button 
                    onClick={handleExportPayrollExcel}
                    variant="outline"
                    className="h-9 px-3 text-xs font-bold gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    title="Xuất dữ liệu bảng lương tháng này ra file Excel chuẩn"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    Xuất Bảng Lương Excel
                  </Button>
                )}

                <Button 
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3 text-xs font-bold gap-2 bg-zinc-900 text-white border-zinc-950 hover:bg-zinc-800"
                >
                  <Upload className="w-4 h-4" />
                  Nhập file Excel
                </Button>

                {payrollRecords.length > 0 && (
                  <Button 
                    onClick={() => setIsDeletePayrollConfirmOpen(true)}
                    variant="outline"
                    className="h-9 px-3 text-xs font-bold gap-2 border-rose-200 text-rose-600 hover:bg-rose-50"
                    title="Xóa bảng lương đã lưu của tháng này"
                  >
                    <Trash2 className="w-4 h-4" />
                    Xóa bảng lương
                  </Button>
                )}

                <Button 
                  onClick={() => setIsBulkModalOpen(true)}
                  disabled={(payrollRecords.length === 0 && employees.length === 0) || isBulkSending}
                  className="h-9 px-4 text-xs font-bold gap-2 bg-rose-600 text-white border-rose-700 hover:bg-rose-700 w-full md:w-auto"
                >
                  <Send className="w-4 h-4" />
                  Gửi lương hàng loạt ({selectedEmployeesForBulk.length})
                </Button>
              </div>
            </div>

            {/* Bulk Sending Progress Modal Overlay */}
            {isBulkSending && (
              <Card className="border-rose-100 bg-rose-50/10 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Loader2 className="w-5 h-5 text-rose-500 animate-spin" />
                    <div>
                      <p className="text-xs font-bold text-zinc-900">Đang tiến hành mã hóa & gửi email hàng loạt...</p>
                      <p className="text-[10px] text-zinc-400">Độ trễ an toàn được kích hoạt chống nghẽn và SPAM bộ lọc.</p>
                    </div>
                  </div>
                  <Badge variant="error" className="px-2 py-0.5 text-[10px] font-mono">
                    {bulkSendProgress.current} / {bulkSendProgress.total}
                  </Badge>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-zinc-200 rounded-full h-2 overflow-hidden">
                  <div 
                    className="bg-rose-600 h-full transition-all duration-300" 
                    style={{ width: `${(bulkSendProgress.current / bulkSendProgress.total) * 100}%` }}
                  />
                </div>

                {/* Log terminal */}
                <div className="bg-zinc-900 rounded-none p-4 text-[10px] font-mono text-zinc-300 h-48 overflow-y-auto space-y-1 scrollbar-thin scrollbar-thumb-zinc-800">
                  {bulkSendLogs.map((log, index) => (
                    <p key={index} className={cn(
                      log.includes('✓') || log.includes('THÀNH CÔNG') ? 'text-emerald-400' :
                      log.includes('✗') || log.includes('THẤT BẠI') ? 'text-rose-400' :
                      log.includes('==') ? 'text-zinc-500' : 'text-zinc-300'
                    )}>
                      {log}
                    </p>
                  ))}
                </div>

                <div className="flex justify-end">
                  <Button 
                    variant="outline" 
                    onClick={() => setIsBulkSending(false)}
                    className="h-8 px-3 text-[10px] font-bold"
                  >
                    Ẩn tiến trình chạy ngầm
                  </Button>
                </div>
              </Card>
            )}

            {/* Main content conditional on parsed data */}
            {isLoadingPayroll ? (
              <Card className="p-16 text-center border-zinc-100 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-10 h-10 text-rose-500 animate-spin" />
                <p className="text-zinc-600 font-bold text-sm">Đang tải dữ liệu bảng lương tháng {selectedMonth}/{selectedYear}...</p>
              </Card>
            ) : payrollRecords.length === 0 ? (
              /* Excel Drop / Instruction Zone */
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-zinc-200 hover:border-zinc-400 bg-white hover:bg-zinc-50/50 rounded-none p-16 text-center flex flex-col items-center justify-center cursor-pointer transition-all space-y-4"
              >
                <div className="p-4 bg-emerald-50 rounded-none">
                  <FileSpreadsheet className="w-12 h-12 text-emerald-600" />
                </div>
                <div className="space-y-1">
                  <p className="text-zinc-800 font-bold text-sm">Tải Lên Bảng Lương Excel Tháng {selectedMonth}/{selectedYear}</p>
                  <p className="text-zinc-400 text-xs">Click để duyệt file hoặc kéo thả file Excel vào đây</p>
                </div>
                <div className="text-[10px] text-zinc-400 max-w-md bg-zinc-50 p-4 rounded-none border border-zinc-200/50 text-left space-y-1 font-mono">
                  <p className="font-bold text-zinc-600 uppercase tracking-wider text-[9px] mb-1">Các cột bắt buộc định danh:</p>
                  <p>• Mã nhân viên, Họ và tên, Email (để gửi mail)</p>
                  <p>• CCCD (để làm mật khẩu mã hóa PDF mặc định)</p>
                  <p>• Ngày công tính lương / Công chuẩn</p>
                  <p>• Các cột 1.1 đến 30. (Tự động nhận diện và tính tổng B, C, D)</p>
                </div>
                <Button 
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDownloadTemplate();
                  }}
                  variant="outline"
                  className="h-8 text-[11px] font-bold gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải bảng lương mẫu chuẩn TTSG
                </Button>
              </div>
            ) : (
              /* Excel Data Table */
              <div className="space-y-4">
                {/* Search and Filters */}
                <div className="flex flex-col sm:flex-row gap-3 items-center">
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input 
                      type="text"
                      placeholder="Tìm nhân viên trong bảng lương..."
                      className="pl-10 pr-4 py-2 bg-white border border-zinc-200 rounded-none text-xs font-medium focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-950 w-full"
                      value={payrollSearchQuery}
                      onChange={(e) => setPayrollSearchQuery(e.target.value)}
                    />
                  </div>

                  <div className="relative w-full sm:max-w-xs">
                    <select
                      className="px-3 py-2 bg-white border border-zinc-200 rounded-none text-xs font-medium focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-950 w-full appearance-none"
                      value={payrollDeptFilter}
                      onChange={(e) => setPayrollDeptFilter(e.target.value)}
                    >
                      <option value="">Tất cả khoa phòng</option>
                      {uniquePayrollDepts.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    <Filter className="absolute right-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
                  </div>

                  {payrollSearchQuery || payrollDeptFilter ? (
                    <button 
                      onClick={() => { setPayrollSearchQuery(''); setPayrollDeptFilter(''); }}
                      className="text-xs text-rose-500 font-bold hover:underline"
                    >
                      Xóa bộ lọc
                    </button>
                  ) : null}
                </div>

                <div className="bg-white border border-zinc-200/80 rounded-none shadow-sm">
                  <div className="p-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/30">
                    <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Chi tiết chi trả lương tháng {selectedMonth}/{selectedYear}</span>
                    <span className="text-[10px] font-semibold text-zinc-500">Mẹo: Nhấn nút xem chi tiết ở thao tác để kiểm tra đầy đủ 30 cột dữ liệu đã phân tích.</span>
                  </div>
                  
                  <div className="overflow-x-auto visible-scrollbar-x pb-2">
                    <table className="w-full min-w-[1250px] text-left border-collapse">
                      <thead>
                        <tr className="bg-zinc-100/40 border-b border-zinc-200 text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                          <th className="px-6 py-4 text-center w-12">
                            <input 
                              type="checkbox"
                              checked={selectedEmployeesForBulk.length === filteredPayrollRecords.length}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedEmployeesForBulk(filteredPayrollRecords.map(r => r.employeeId));
                                } else {
                                  setSelectedEmployeesForBulk([]);
                                }
                              }}
                              className="rounded text-zinc-900 focus:ring-zinc-900 w-3.5 h-3.5"
                            />
                          </th>
                          <th className="px-4 py-4 font-sans font-bold text-zinc-600">Nhân viên</th>
                          <th className="px-6 py-4 font-sans font-bold text-zinc-600">Khoa/Phòng</th>
                          <th className="px-4 py-4 text-center font-sans font-bold text-zinc-600">Ngày công</th>
                          <th className="px-6 py-4 text-right bg-zinc-50/80 text-zinc-700 border-l border-zinc-200 font-sans font-black">Tổng Thu nhập (B)</th>
                          <th className="px-6 py-4 text-right bg-rose-50/40 text-rose-700 border-l border-rose-100 font-sans font-black">Tổng Khấu trừ (C)</th>
                          <th className="px-6 py-4 text-right bg-emerald-50/60 text-emerald-800 border-l border-emerald-100 border-r border-emerald-100 font-sans font-black">Thực nhận (D)</th>
                          <th className="px-6 py-4 font-sans font-bold text-zinc-600">Mật khẩu PDF</th>
                          <th className="px-6 py-4 text-center font-sans font-bold text-zinc-600">Thao tác gửi & PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 text-xs">
                        {filteredPayrollRecords.map(rec => {
                          const isSelected = selectedEmployeesForBulk.includes(rec.employeeId);

                          return (
                            <tr key={rec.id} className="hover:bg-zinc-50/30 transition-colors">
                              <td className="px-6 py-4 text-center">
                                <input 
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedEmployeesForBulk(prev => [...prev, rec.employeeId]);
                                    } else {
                                      setSelectedEmployeesForBulk(prev => prev.filter(id => id !== rec.employeeId));
                                    }
                                  }}
                                  className="rounded text-zinc-900 focus:ring-zinc-900 w-3.5 h-3.5"
                                />
                              </td>
                              <td className="px-4 py-4">
                                <p className="font-bold text-zinc-900">{rec.name}</p>
                                <p className="text-zinc-400 font-mono text-[9px]">{rec.employeeId} • {rec.email}</p>
                              </td>
                              <td className="px-6 py-4">
                                <p className="font-semibold text-zinc-700">{rec.departmentName}</p>
                                <p className="text-zinc-400 text-[10px]">{rec.position}</p>
                              </td>
                              <td className="px-4 py-4 text-center font-mono text-zinc-600 font-medium">
                                {rec.workDays}
                              </td>
                              <td className="px-6 py-4 text-right font-mono text-zinc-950 font-bold bg-zinc-50/30 border-l border-zinc-200/50">
                                {formatCurrency(rec.total_B)}
                              </td>
                              <td className="px-6 py-4 text-right font-mono text-rose-600 font-bold bg-rose-50/10 border-l border-rose-100/50">
                                -{formatCurrency(rec.total_C)}
                              </td>
                              <td className="px-6 py-4 text-right font-mono font-black bg-emerald-50/30 text-emerald-800 text-xs border-l border-emerald-100/50 border-r border-emerald-100/50">
                                {formatCurrency(rec.total_D)}
                              </td>
                              <td className="px-6 py-4">
                                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-zinc-100 border border-zinc-200 text-zinc-600 font-mono text-[10px]" title="Dùng CCCD làm mật khẩu">
                                  <Lock className="w-3 h-3 text-zinc-400" />
                                  {rec.cccd || '123456'}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <div className="flex items-center justify-center gap-2">
                                  
                                  <button 
                                    onClick={() => {
                                      setDetailedRecordToView(rec);
                                      setIsDetailModalOpen(true);
                                    }}
                                    className="p-1.5 text-zinc-400 hover:text-zinc-950 hover:bg-zinc-100 rounded-none transition-all"
                                    title="Xem chi tiết 38 cột"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  
                                  <button 
                                    onClick={() => handleDownloadPdf(rec, true)}
                                    disabled={isGeneratingPdfId === rec.id}
                                    className="p-1.5 text-zinc-400 hover:text-zinc-950 hover:bg-zinc-100 rounded-none transition-all"
                                    title="Tải PDF mật mã"
                                  >
                                    {isGeneratingPdfId === rec.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Download className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  
                                  <button 
                                    onClick={() => handleSendSingleEmail(rec, true)}
                                    disabled={isGeneratingPdfId === rec.id}
                                    className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-none transition-all"
                                    title="Gửi email mật mã"
                                  >
                                    {isGeneratingPdfId === rec.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
                                    ) : (
                                      <Mail className="w-3.5 h-3.5" />
                                    )}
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
              </div>
            )}
          </div>
        )}

        {/* ======================= TAB 3: SMTP CONFIGURATION ======================= */}
        {activeSubTab === 'smtp' && (
          <div className="max-w-3xl mx-auto w-full">
            <Card className="p-8 border-zinc-200/80 bg-white shadow-sm rounded-none">
              <div className="flex items-center gap-3 border-b border-zinc-100 pb-4 mb-6">
                <SettingsIcon className="w-6 h-6 text-zinc-800" />
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-wider">Cấu hình kết nối SMTP</h3>
                  <p className="text-zinc-400 text-xs font-semibold">Cài đặt thông tin gửi email thật qua máy chủ SMTP của bệnh viện (hoặc Gmail, Outlook).</p>
                </div>
              </div>

              <form onSubmit={handleSaveSMTP} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Máy chủ SMTP Host</label>
                    <Input 
                      placeholder="Ví dụ: smtp.gmail.com"
                      value={smtpConfig.host}
                      onChange={(e) => setSmtpConfig(prev => ({ ...prev, host: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Cổng Port</label>
                    <Input 
                      placeholder="587 hoặc 465"
                      value={smtpConfig.port}
                      onChange={(e) => setSmtpConfig(prev => ({ ...prev, port: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 py-1">
                  <input 
                    type="checkbox"
                    id="secure"
                    checked={smtpConfig.secure}
                    onChange={(e) => setSmtpConfig(prev => ({ ...prev, secure: e.target.checked }))}
                    className="rounded text-zinc-900 focus:ring-zinc-900 w-4 h-4"
                  />
                  <label htmlFor="secure" className="text-xs font-semibold text-zinc-700 select-none">Sử dụng giao thức mã hóa Secure SSL/TLS (Cổng 465)</label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Tài khoản SMTP Username</label>
                    <Input 
                      type="text"
                      placeholder="email@domain.com"
                      value={smtpConfig.user}
                      onChange={(e) => setSmtpConfig(prev => ({ ...prev, user: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Mật khẩu SMTP Password</label>
                    <Input 
                      type="password"
                      placeholder="Mật khẩu ứng dụng (App Password)"
                      value={smtpConfig.pass}
                      onChange={(e) => setSmtpConfig(prev => ({ ...prev, pass: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-zinc-100 pt-4 mt-2">
                  <div>
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Tên Người Gửi (From Name)</label>
                    <Input 
                      placeholder="Phòng Nhân sự TTSG"
                      value={smtpConfig.fromName}
                      onChange={(e) => setSmtpConfig(prev => ({ ...prev, fromName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Email Người Gửi (From Email - Để trống nếu trùng user)</label>
                    <Input 
                      placeholder="hr@bvtamtrisaigon.com.vn"
                      value={smtpConfig.fromEmail}
                      onChange={(e) => setSmtpConfig(prev => ({ ...prev, fromEmail: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="border-t border-zinc-100 pt-6 mt-4 space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-zinc-500" />
                      Mẫu thư gửi bảng lương (Email Template)
                    </h4>
                    <p className="text-zinc-400 text-[11px] font-semibold mb-4">
                      Bạn có thể tự cấu hình Tiêu đề và Nội dung email gửi cho nhân viên. Hãy sử dụng các thẻ động bên dưới để hệ thống tự điền thông tin:
                    </p>
                    <div className="flex flex-wrap gap-1.5 mb-4 p-3 bg-zinc-50 border border-zinc-200/50 rounded-none">
                      <span className="px-2 py-1 bg-white border border-zinc-200 rounded text-[10px] font-mono text-zinc-600 font-bold" title="Họ và tên nhân viên">{"{name}"}</span>
                      <span className="px-2 py-1 bg-white border border-zinc-200 rounded text-[10px] font-mono text-zinc-600 font-bold" title="Mã nhân viên">{"{employeeId}"}</span>
                      <span className="px-2 py-1 bg-white border border-zinc-200 rounded text-[10px] font-mono text-zinc-600 font-bold" title="Tháng thanh toán">{"{month}"}</span>
                      <span className="px-2 py-1 bg-white border border-zinc-200 rounded text-[10px] font-mono text-zinc-600 font-bold" title="Năm thanh toán">{"{year}"}</span>
                      <span className="px-2 py-1 bg-white border border-zinc-200 rounded text-[10px] font-mono text-zinc-600 font-bold" title="Mật khẩu mở tệp PDF">{"{pdfPassword}"}</span>
                      <span className="px-2 py-1 bg-white border border-zinc-200 rounded text-[10px] font-mono text-zinc-600 font-bold" title="Số tiền thực nhận">{"{netSalary}"}</span>
                      <span className="px-2 py-1 bg-white border border-zinc-200 rounded text-[10px] font-mono text-zinc-600 font-bold" title="Email nhận">{"{email}"}</span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Mẫu Tiêu đề Email (Email Subject Template)</label>
                      <Input 
                        placeholder="Ví dụ: [TTSG Hospital] Phiếu lương tháng {month}/{year} - Mã NV: {employeeId}"
                        value={smtpConfig.emailSubjectTemplate || ''}
                        onChange={(e) => setSmtpConfig(prev => ({ ...prev, emailSubjectTemplate: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Mẫu Nội dung Email (Email Body Template)</label>
                      <textarea 
                        className="w-full h-48 px-3 py-2 text-xs font-semibold bg-white border border-zinc-200 rounded-none focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-950 font-sans"
                        placeholder={`Xin chào {name},\n\nPhòng Nhân sự và Hành chính Bệnh viện Đa khoa Tâm Trí Sài Gòn gửi bạn phiếu lương chi tiết tháng {month}/{year}.\n\n* Lưu ý quan trọng về bảo mật:\n- File đính kèm PDF đã được MÃ HÓA bằng mật khẩu cá nhân của bạn để bảo vệ thông tin thu nhập.\n- Mật khẩu mở file PDF của bạn là SỐ CCCD của bạn (Ví dụ: {pdfPassword}).\n- Vui lòng KHÔNG chia sẻ mật khẩu hoặc nội dung phiếu lương này cho người khác.\n\nTrân trọng,\nPhòng Nhân sự & Hành chính\nBệnh viện Đa khoa Tâm Trí Sài Gòn`}
                        value={smtpConfig.emailBodyTemplate || ''}
                        onChange={(e) => setSmtpConfig(prev => ({ ...prev, emailBodyTemplate: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>

                {/* Info block */}
                <div className="bg-zinc-50 border border-zinc-200/60 rounded-none p-4 flex gap-3 text-xs text-zinc-600">
                  <AlertTriangle className="w-5 h-5 text-zinc-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-zinc-800">Cơ chế tự động phòng vệ thông minh:</p>
                    <p>Nếu thông số SMTP trống hoặc lỗi kết nối, hệ thống sẽ **tự động chuyển sang chế độ Hộp thư mô phỏng (Sandbox)**.</p>
                    <p>Mọi email vẫn sẽ được lưu trữ thật vào cơ sở dữ liệu cùng đính kèm PDF đã được mã hóa mật khẩu, giúp bạn kiểm thử, xem trước và tải xuống trọn vẹn tại tab Sandbox bên cạnh!</p>
                  </div>
                </div>

                {/* Form Buttons */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
                  <Button 
                    type="button"
                    variant="outline"
                    onClick={handleTestSMTP}
                    disabled={isTestingSmtp || !smtpConfig.host || !smtpConfig.user || !smtpConfig.pass}
                    className="h-10 px-4 text-xs font-bold gap-2"
                  >
                    {isTestingSmtp ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
                        Đang thử gửi mail...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Gửi thử & Kiểm tra SMTP
                      </>
                    )}
                  </Button>
                  <Button 
                    type="submit"
                    disabled={isSavingSmtp}
                    className="h-10 px-5 text-xs font-bold gap-2 bg-zinc-900 text-white border-zinc-950"
                  >
                    {isSavingSmtp ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Đang lưu...
                      </>
                    ) : (
                      'Lưu cấu hình'
                    )}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* ======================= TAB 4: SIMULATED MAILBOX ======================= */}
        {activeSubTab === 'mailbox' && (
          <div className="bg-white border border-zinc-200/80 rounded-none overflow-hidden shadow-sm flex flex-col md:flex-row h-[600px]">
            
            {/* Email List Panel */}
            <div className="w-full md:w-80 border-r border-zinc-200 flex flex-col shrink-0 h-1/2 md:h-full">
              <div className="p-4 border-b border-zinc-200 bg-zinc-50/50 shrink-0 flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-zinc-800 uppercase tracking-widest flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-zinc-500" />
                    Hộp thư mô phỏng
                  </h4>
                  <p className="text-[10px] text-zinc-400 mt-1 font-semibold">Danh sách thư điện tử phát đi.</p>
                </div>
                {sentEmails.length > 0 && canDeleteSandbox && (
                  <Button
                    onClick={() => setIsDeleteAllEmailsConfirmOpen(true)}
                    variant="ghost"
                    className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 p-2 h-8 rounded-none shrink-0 flex items-center gap-1 text-[10px] font-bold"
                    title="Xóa toàn bộ thư"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa hết
                  </Button>
                )}
              </div>

              {/* Search Bar */}
              <div className="p-3 border-b border-zinc-100 bg-white shrink-0 relative">
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-zinc-400 w-3.5 h-3.5" />
                <input
                  type="text"
                  placeholder="Tìm kiếm thư mô phỏng..."
                  value={mailboxSearchQuery}
                  onChange={(e) => setMailboxSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-1.5 bg-zinc-50 border border-zinc-200 rounded-none text-xs outline-none focus:border-zinc-300 focus:bg-white transition-all font-semibold"
                />
                {mailboxSearchQuery && (
                  <button
                    onClick={() => setMailboxSearchQuery('')}
                    className="absolute right-6 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 text-sm font-bold"
                  >
                    ×
                  </button>
                )}
              </div>

              {isLoadingMailbox ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-zinc-400 mb-2" />
                  <p className="text-[10px] font-bold text-zinc-500">Đang đồng bộ hộp thư...</p>
                </div>
              ) : filteredEmails.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <Inbox className="w-10 h-10 text-zinc-200 mb-3" />
                  <p className="text-[10px] font-bold text-zinc-500">
                    {sentEmails.length === 0 ? 'Hộp thư rỗng' : 'Không tìm thấy kết quả'}
                  </p>
                  <p className="text-[9px] text-zinc-400 mt-0.5">
                    {sentEmails.length === 0
                      ? 'Tiến hành "Gửi lương" để lưu truyền dữ liệu thư đính kèm.'
                      : 'Thử tìm kiếm bằng họ tên, email, tiêu đề thư...'}
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 scrollbar-thin">
                  {filteredEmails.map(mail => {
                    const isSelected = selectedEmail?.id === mail.id;
                    const dateObj = new Date(mail.sentAt);
                    const formattedDate = dateObj.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + dateObj.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

                    return (
                      <button 
                        key={mail.id}
                        onClick={() => {
                          setSelectedEmail(mail);
                          setIsDecrypted(false);
                        }}
                        className={cn(
                          "w-full p-4 text-left flex flex-col gap-1 hover:bg-zinc-50/50 transition-all border-l-2 text-xs",
                          isSelected ? "bg-zinc-50 border-zinc-900" : "border-transparent"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-zinc-800 truncate">{mail.employeeName}</span>
                          <span className="text-[9px] font-bold text-zinc-400 whitespace-nowrap">{formattedDate}</span>
                        </div>
                        <p className="text-zinc-500 font-semibold truncate text-[11px]">{mail.recipientEmail}</p>
                        <p className="text-zinc-400 text-[10px] truncate">{mail.subject}</p>
                        <div className="flex items-center justify-between mt-1 pt-1 border-t border-zinc-100/30">
                          <Badge variant={mail.status === 'sent' ? 'success' : mail.status === 'failed' ? 'error' : 'info'} className="text-[8px] py-0">
                            {mail.status === 'sent' ? 'SMTP THẬT' : mail.status === 'failed' ? 'SMTP LỖI' : 'MÔ PHỎNG'}
                          </Badge>
                          <span className="text-[9px] font-mono text-teal-600 font-semibold flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" /> PDF: {mail.pdfPasswordUsed}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Email Details Panel */}
            <div className="flex-1 flex flex-col min-w-0 bg-zinc-50/10 h-1/2 md:h-full">
              {selectedEmail ? (
                <div className="flex-1 flex flex-col min-h-0">
                  {/* Header */}
                  <div className="p-6 bg-white border-b border-zinc-200 shrink-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-bold text-zinc-900">{selectedEmail.subject}</h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-zinc-500">
                          <p>Từ: <span className="font-bold text-zinc-700">Phòng Nhân sự TTSG &lt;hr@bvtamtrisaigon.com.vn&gt;</span></p>
                          <p>Đến: <span className="font-bold text-zinc-700">{selectedEmail.employeeName} &lt;{selectedEmail.recipientEmail}&gt;</span></p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="text-xs text-zinc-400 font-semibold whitespace-nowrap">
                          {new Date(selectedEmail.sentAt).toLocaleString('vi-VN')}
                        </span>
                        <Button
                          onClick={() => triggerDeleteEmail(selectedEmail.id)}
                          variant="ghost"
                          className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 h-8 px-2 flex items-center gap-1.5 text-[11px] font-bold"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Xóa thư
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Body & Attachment */}
                  <div className="flex-1 p-6 overflow-y-auto space-y-6 scrollbar-thin">
                    
                    {/* Message Body */}
                    <div className="bg-white border border-zinc-200/80 rounded-none p-6 shadow-sm text-xs text-zinc-700 whitespace-pre-line leading-relaxed">
                      {selectedEmail.body}
                    </div>

                    {/* Attachment Section */}
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Tệp đính kèm bảo mật (1 File)</p>
                      
                      <div className="bg-white border-2 border-dashed border-zinc-200 hover:border-zinc-300 rounded-none p-4 transition-all">
                        <div className="flex items-center justify-between flex-wrap gap-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-rose-50 border border-rose-100 rounded-none flex items-center justify-center text-rose-500 shrink-0">
                              <Lock className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-zinc-800">PhieuLuong_{selectedEmail.employeeId}_T{selectedEmail.month}_{selectedEmail.year}.pdf</p>
                              <p className="text-[10px] text-zinc-400 font-mono">Bảo vệ bằng mật khẩu PDF: {selectedEmail.pdfPasswordUsed}</p>
                            </div>
                          </div>

                          <Button 
                            onClick={() => {
                              setIsPasswordModalOpen(true);
                              setPasswordError('');
                              setEnteredPassword('');
                            }}
                            className="h-8 px-3 text-[10px] font-black uppercase tracking-wider bg-zinc-900 text-white border-zinc-950"
                          >
                            Mở / Tải file PDF mật mã
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-zinc-400">
                  <Mail className="w-12 h-12 text-zinc-200 mb-4" />
                  <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Không có thư nào được chọn</p>
                  <p className="text-[11px] text-zinc-400 mt-1 max-w-sm">Chọn một email ở bảng danh sách bên trái để đọc nội dung thư chi tiết và giải mã tệp đính kèm bảo vệ.</p>
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* ========================================================================= */}
      {/* ======================= MODAL: ADD / EDIT EMPLOYEE ======================= */}
      {/* ========================================================================= */}
      {isEmployeeModalOpen && (
        <Modal 
          isOpen={isEmployeeModalOpen} 
          onClose={() => setIsEmployeeModalOpen(false)}
          title={editingEmployee ? "CẬP NHẬT HỒ SƠ NHÂN SỰ" : "THÊM HỒ SƠ NHÂN SỰ MỚI"}
          className="max-w-2xl"
        >
          <form onSubmit={handleSaveEmployee} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Mã Nhân viên <span className="text-rose-500">*</span></label>
                <Input 
                  placeholder="Ví dụ: NV-001, NV-002"
                  value={employeeForm.employeeId}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, employeeId: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Họ và Tên <span className="text-rose-500">*</span></label>
                <Input 
                  placeholder="Nhập đầy đủ họ và tên"
                  value={employeeForm.name}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Email <span className="text-rose-500">*</span></label>
                <Input 
                  type="email"
                  placeholder="email@example.com"
                  value={employeeForm.email}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Số điện thoại</label>
                <Input 
                  placeholder="Số điện thoại di động"
                  value={employeeForm.phone}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, phone: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Khoa phòng / Bộ phận</label>
                <select 
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-none text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-zinc-900"
                  value={employeeForm.departmentId}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, departmentId: e.target.value }))}
                >
                  {departments.map(dept => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Chức vụ</label>
                <Input 
                  placeholder="Ví dụ: Bác sĩ, Điều dưỡng, v.v."
                  value={employeeForm.position}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, position: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-zinc-100 pt-4 mt-2">
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Lương Cơ bản (VNĐ)</label>
                <Input 
                  type="number"
                  placeholder="Lương chính thức"
                  value={employeeForm.basicSalary}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, basicSalary: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Phụ cấp (VNĐ)</label>
                <Input 
                  type="number"
                  placeholder="Các phụ cấp thường trực"
                  value={employeeForm.allowance}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, allowance: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Khấu trừ thường trực (VNĐ)</label>
                <Input 
                  type="number"
                  placeholder="BHXH, Thuế TNCN, v.v."
                  value={employeeForm.deduction}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, deduction: Number(e.target.value) }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 border-t border-zinc-100 pt-4 mt-2">
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Ngày vào làm</label>
                <Input 
                  placeholder="Ví dụ: 16/09/2024"
                  value={employeeForm.hireDate}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, hireDate: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Người phụ thuộc</label>
                <Input 
                  type="number"
                  placeholder="Số lượng"
                  value={employeeForm.noDependents}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, noDependents: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Công chuẩn</label>
                <Input 
                  type="number"
                  placeholder="Ví dụ: 26"
                  value={employeeForm.standardWorkDays}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, standardWorkDays: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Công thực tế</label>
                <Input 
                  type="number"
                  placeholder="Ví dụ: 26"
                  value={employeeForm.actualPaidDays}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, actualPaidDays: Number(e.target.value) }))}
                />
              </div>
            </div>

            <div className="border-t border-zinc-100 pt-4 mt-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Mật khẩu mã hóa File PDF cá nhân</label>
              <Input 
                placeholder="Để trống sẽ tự động lấy Số điện thoại làm mật khẩu mở file PDF"
                value={employeeForm.pdfPassword}
                onChange={(e) => setEmployeeForm(prev => ({ ...prev, pdfPassword: e.target.value }))}
              />
              <p className="text-[9px] text-zinc-400 mt-1 font-semibold">Theo quy định an ninh bệnh viện, tệp bảng lương PDF gửi qua email bắt buộc phải mã hóa bằng Số CCCD hoặc Số điện thoại để bảo vệ thu nhập cá nhân.</p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
              <Button 
                type="button"
                variant="outline"
                onClick={() => setIsEmployeeModalOpen(false)}
                className="h-10 px-4 text-xs font-bold"
              >
                Hủy bỏ
              </Button>
              <Button 
                type="submit"
                className="h-10 px-5 text-xs font-bold bg-zinc-900 text-white border-zinc-950"
              >
                {editingEmployee ? 'Cập nhật' : 'Thêm mới'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {isDeletePayrollConfirmOpen && (
        <ConfirmModal
          isOpen={isDeletePayrollConfirmOpen}
          onClose={() => setIsDeletePayrollConfirmOpen(false)}
          onConfirm={handleClearMonthlyPayroll}
          title="XÁC NHẬN XÓA BẢNG LƯƠNG"
          message={`Bạn có chắc chắn muốn xóa toàn bộ bảng lương tháng ${selectedMonth}/${selectedYear} không? Thao tác này sẽ xóa vĩnh viễn dữ liệu khỏi hệ thống và không thể khôi phục lại.`}
          confirmText="Có, xóa bảng lương"
          cancelText="Hủy bỏ"
          variant="danger"
        />
      )}

      {isDeleteEmailConfirmOpen && (
        <ConfirmModal
          isOpen={isDeleteEmailConfirmOpen}
          onClose={() => {
            setIsDeleteEmailConfirmOpen(false);
            setEmailToDeleteId(null);
          }}
          onConfirm={confirmDeleteEmail}
          title="XÁC NHẬN XÓA THƯ"
          message="Bạn có chắc chắn muốn xóa thư điện tử này khỏi hộp thư mô phỏng không? Thao tác này sẽ xóa vĩnh viễn và không thể khôi phục."
          confirmText="Có, xóa thư"
          cancelText="Hủy bỏ"
          variant="danger"
        />
      )}

      {isDeleteAllEmailsConfirmOpen && (
        <ConfirmModal
          isOpen={isDeleteAllEmailsConfirmOpen}
          onClose={() => setIsDeleteAllEmailsConfirmOpen(false)}
          onConfirm={confirmDeleteAllEmails}
          title="XÁC NHẬN XÓA TOÀN BỘ THƯ"
          message="Bạn có chắc chắn muốn xóa TOÀN BỘ thư điện tử trong hộp thư mô phỏng không? Thao tác này sẽ dọn sạch dữ liệu và không thể khôi phục."
          confirmText="Có, xóa toàn bộ"
          cancelText="Hủy bỏ"
          variant="danger"
        />
      )}

      {/* ========================================================================= */}
      {/* ======================= MODAL: CONFIRM BULK EMAIL ======================= */}
      {/* ========================================================================= */}
      {isBulkModalOpen && (
        <Modal 
          isOpen={isBulkModalOpen} 
          onClose={() => setIsBulkModalOpen(false)}
          title="XÁC NHẬN GỬI BẢNG LƯƠNG HÀNG LOẠT"
          className="max-w-md"
        >
          <div className="space-y-4 pt-2">
            <div className="w-12 h-12 bg-rose-50 border border-rose-100 rounded-none flex items-center justify-center text-rose-500 mx-auto">
              <Send className="w-6 h-6" />
            </div>
            
            <div className="text-center space-y-2">
              <h4 className="font-bold text-zinc-900 text-sm">Gửi đi bảng lương tháng {selectedMonth}/{selectedYear}</h4>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Bạn đã chọn <span className="font-bold text-zinc-800">{selectedEmployeesForBulk.length} / {employees.length}</span> nhân sự để chi trả lương và gửi báo cáo bảo mật tháng này.
              </p>
              <p className="text-[11px] text-zinc-400 bg-zinc-50 rounded-none p-3 text-left border border-zinc-200/50 leading-relaxed">
                ✓ Hệ thống sẽ tạo phiếu lương định dạng **PDF mật mã cá nhân** tương ứng cho từng người.<br />
                ✓ Đính kèm PDF được mã hóa bằng **Mật khẩu riêng tư** của mỗi nhân viên.<br />
                ✓ Gửi email trực tiếp tới từng hòm thư cá nhân an toàn.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
              <Button 
                type="button"
                variant="outline"
                onClick={() => setIsBulkModalOpen(false)}
                className="h-10 px-4 text-xs font-bold"
              >
                Hủy bỏ
              </Button>
              <Button 
                type="button"
                onClick={handleBulkSendEmails}
                className="h-10 px-5 text-xs font-bold bg-rose-600 text-white border-rose-700 hover:bg-rose-700"
              >
                Bắt đầu gửi hàng loạt
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* ======================= MODAL: PAYSLIP HTML PREVIEW ===================== */}
      {/* ========================================================================= */}
      {isPreviewModalOpen && previewEmployee && (
        <Modal 
          isOpen={isPreviewModalOpen} 
          onClose={() => setIsPreviewModalOpen(false)}
          title="XEM TRƯỚC PHIẾU LƯƠNG ĐIỆN TỬ"
          className="max-w-2xl"
        >
          {(() => {
            const { employeeData, payslip } = getPayloadForDirectoryEmployee(previewEmployee, selectedMonth, selectedYear);

            return (
              <div className="space-y-6 pt-2">
                
                {/* Print Layout Mock */}
                <div className="border border-zinc-200 rounded-none p-6 md:p-8 bg-white text-xs text-zinc-800 space-y-5 relative overflow-hidden font-sans">
                  
                  {/* Header info */}
                  <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
                    <img 
                      src="/logo.png" 
                      alt="Bệnh viện Tâm Trí Sài Gòn" 
                      className="h-14 w-auto object-contain"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = LOGO_BASE64;
                      }}
                    />
                    <div className="text-center">
                      <h2 className="text-sm font-extrabold text-zinc-900 tracking-wider">PAYSLIP / PHIẾU LƯƠNG</h2>
                      <p className="text-xs font-semibold text-zinc-600 mt-0.5">Payroll Month/Tháng lương: <span className="font-bold">{String(selectedMonth).padStart(2, '0')}/{selectedYear}</span></p>
                    </div>
                    <div className="w-14"></div>
                  </div>

                  {/* Personnel Info Grid */}
                  <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-[11px] py-1 border-b border-zinc-200 pb-3">
                    <div className="space-y-1.5">
                      <p className="flex justify-between"><span className="text-zinc-600">Employee ID/Mã nhân viên:</span> <span className="font-bold font-mono">{employeeData.employeeId}</span></p>
                      <p className="flex justify-between"><span className="text-zinc-600">Employee Name/Họ và tên:</span> <span className="font-bold">{employeeData.name}</span></p>
                      <p className="flex justify-between"><span className="text-zinc-600">Job Title/Chức danh:</span> <span className="font-semibold">{employeeData.position || 'Nhân viên'}</span></p>
                      <p className="flex justify-between"><span className="text-zinc-600">Hire Date/Ngày vào làm:</span> <span className="font-semibold">{payslip.hireDate}</span></p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="flex justify-between"><span className="text-zinc-600">No. of dependants/Số người phụ thuộc:</span> <span className="font-bold">{payslip.noDependents}</span></p>
                      <p className="flex justify-between"><span className="text-zinc-600">Standard working days/Ngày công chuẩn:</span> <span className="font-bold">{payslip.standardWorkDays}</span></p>
                      <p className="flex justify-between"><span className="text-zinc-600">Paid Working Days/Ngày công tính lương:</span> <span className="font-bold">{payslip.actualPaidDays}</span></p>
                    </div>
                  </div>

                  {/* Title */}
                  <div className="text-center pt-1">
                    <h3 className="text-xs font-black text-zinc-900 uppercase tracking-wide">SALARY DESCRIPTION/DIỄN GIẢI</h3>
                  </div>

                  {/* Earnings and Deductions Table */}
                  <div className="border border-zinc-900 rounded overflow-hidden text-[11px]">
                    <table className="w-full text-left border-collapse">
                      <tbody className="divide-y divide-zinc-900">
                        {/* Group 1 */}
                        <tr className="bg-zinc-600 text-white font-bold">
                          <td className="px-3 py-1.5 border-r border-zinc-900">Gross Salary/Tổng thu nhập</td>
                          <td className="px-3 py-1.5 text-right w-36"></td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">Basic Salary/Lương cơ bản</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.basicSalary)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">Responsibility Allowance/Phụ cấp trách nhiệm</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.responsibilityAllowance || 0)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">Hazard Allowance/Phụ cấp độc hại</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.harmfulAllowance || 0)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">Housing, Transportation & Phone Allowance/Hỗ trợ nhà ở, xăng xe, điện thoại</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.housingAllowance || payslip.allowance || 0)}</td>
                        </tr>

                        {/* Group 2 */}
                        <tr className="bg-zinc-600 text-white font-bold">
                          <td className="px-3 py-1.5 border-r border-zinc-900">Gross Salary Based on Attendance/Thu nhập theo ngày công</td>
                          <td className="px-3 py-1.5 text-right w-36"></td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">Actual salary/Lương thực tế</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.actualSalary)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">On-call & Overtime Pay/Tiền trực và làm thêm giờ</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.overtimePay || 0)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">Bonus (Holiday, Tet & Unused Leave)/Thưởng lễ, Tết, phép tồn</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.holidayBonus || 0)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">ABR/Sản phẩm</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.abrProduct || 0)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">Other Allowances (Health Check-up, Medical Orders.)/Phụ cấp khác (KSK, chỉ định...)</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.otherAllowances || 0)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">Other Adjustments/Điều chỉnh khác</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.otherAdjustments || 0)}</td>
                        </tr>

                        {/* Group 3 */}
                        <tr className="bg-zinc-600 text-white font-bold">
                          <td className="px-3 py-1.5 border-r border-zinc-900">Pre-tax Deductions/Các khoản giảm trừ trước thuế</td>
                          <td className="px-3 py-1.5 text-right w-36"></td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">1. Personal deduction/Giảm trừ bản thân</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.personalDeduction || 15500000)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">2. Dependants deduction/Giảm trừ cho người phụ thuộc</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.dependantsDeduction || 0)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">3. Social, Health and Unemployment/BHXH, BHYT, BHTN (10.5%)</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.mandatoryInsurance || 0)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1 pl-6 text-zinc-800 border-r border-zinc-900">4. Insurance Adjustment/Điều chỉnh BHXH, BHYT, BHTN</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.insuranceAdjustment || 0)}</td>
                        </tr>

                        {/* Summary totals */}
                        <tr className="font-bold">
                          <td className="px-3 py-1 border-r border-zinc-900">Taxable Income / Thu nhập tính thuế</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.taxableIncome || 0)}</td>
                        </tr>
                        <tr className="font-bold">
                          <td className="px-3 py-1 border-r border-zinc-900">PIT/Thuế thu nhập cá nhân</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.pitMonthly || 0)}</td>
                        </tr>
                        <tr className="font-bold">
                          <td className="px-3 py-1 border-r border-zinc-900">Post-tax Adjustments/Điều chỉnh sau thuế</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.otherAfterTax || 0)}</td>
                        </tr>
                        <tr className="font-bold">
                          <td className="px-3 py-1 border-r border-zinc-900">Trade Union Fee/Đoàn phí công đoàn</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.unionFee || 0)}</td>
                        </tr>
                        <tr className="font-bold">
                          <td className="px-3 py-1 border-r border-zinc-900">Deductions/Các khoản trừ</td>
                          <td className="px-3 py-1 text-right font-mono text-zinc-900">{formatCurrency(payslip.total_C || 0)}</td>
                        </tr>
                        <tr className="font-black bg-zinc-50 border-t-2 border-zinc-900 text-xs">
                          <td className="px-3 py-2 border-r border-zinc-900 uppercase tracking-wider">Net Salary/Thực lĩnh</td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-700 text-sm">{formatCurrency(payslip.netTakeHome || payslip.total_D || 0)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Confidential Warning Footer */}
                  <div className="pt-2 text-center text-red-600 font-bold text-[10px] space-y-0.5">
                    <p>This payroll is confidential. Absolutely do not share with anyone.</p>
                    <p className="uppercase">PHIẾU LƯƠNG NÀY LÀ BẢO MẬT. TUYỆT ĐỐI KHÔNG CHIA SẺ DƯỚI BẤT KỲ HÌNH THỨC NÀO.</p>
                  </div>

                </div>

                <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-100">
                  <Button 
                    type="button"
                    variant="outline"
                    onClick={() => setIsPreviewModalOpen(false)}
                    className="h-10 px-4 text-xs font-bold"
                  >
                    Đóng lại
                  </Button>
                  <Button 
                    type="button"
                    onClick={() => {
                      setIsPreviewModalOpen(false);
                      handleDownloadPdf(previewEmployee);
                    }}
                    className="h-10 px-5 text-xs font-bold gap-2 bg-zinc-900 text-white border-zinc-950"
                  >
                    <Download className="w-4 h-4" />
                    Tải PDF mã hóa
                  </Button>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* ======================= MODAL: CONFIRM DELETE EMPLOYEE ================== */}
      {/* ========================================================================= */}
      {deletingEmployeeId && (
        <ConfirmModal 
          isOpen={!!deletingEmployeeId}
          onClose={() => setDeletingEmployeeId(null)}
          onConfirm={handleDeleteEmployee}
          title="XÓA NHÂN SỰ KHỎI HỆ THỐNG"
          message="Bạn có chắc chắn muốn xóa nhân sự này khỏi hệ thống quản lý? Mọi hồ sơ liên quan sẽ bị loại bỏ vĩnh viễn và không thể phục hồi."
        />
      )}

      {/* ========================================================================= */}
      {/* ======================= MODAL: DECRYPTION PASSWORD PROMPT =============== */}
      {/* ========================================================================= */}
      {isPasswordModalOpen && selectedEmail && (
        <Modal 
          isOpen={isPasswordModalOpen} 
          onClose={() => setIsPasswordModalOpen(false)}
          title="YÊU CẦU GIẢI MÃ TẬP TIN PDF"
          className="max-w-sm"
        >
          <div className="space-y-4 pt-2">
            <div className="w-12 h-12 bg-zinc-50 border border-zinc-200 rounded-none flex items-center justify-center text-zinc-700 mx-auto">
              <Lock className="w-6 h-6" />
            </div>

            <div className="space-y-2 text-center">
              <h4 className="font-bold text-zinc-900 text-sm">Nhập mật khẩu mở phiếu lương</h4>
              <p className="text-xs text-zinc-400">File PDF được mã hóa an toàn nhằm bảo vệ thông tin cá nhân của {selectedEmail.employeeName}.</p>
            </div>

            <div className="space-y-2">
              <Input 
                type="password"
                placeholder="Nhập mật khẩu giải mã..."
                value={enteredPassword}
                onChange={(e) => {
                  setEnteredPassword(e.target.value);
                  setPasswordError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleOpenEncryptedAttachment();
                }}
              />
              
              <div className="flex justify-between items-center text-[10px] font-semibold">
                <span className="text-zinc-400 font-mono">Gợi ý mật khẩu: {selectedEmail.pdfPasswordUsed}</span>
                {passwordError && <span className="text-rose-500 text-right">{passwordError}</span>}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
              <Button 
                type="button"
                variant="outline"
                onClick={() => setIsPasswordModalOpen(false)}
                className="h-10 px-4 text-xs font-bold"
              >
                Hủy bỏ
              </Button>
              <Button 
                type="button"
                onClick={handleOpenEncryptedAttachment}
                className="h-10 px-5 text-xs font-bold bg-zinc-900 text-white border-zinc-950"
              >
                Giải mã & Tải xuống
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* ======================= MODAL: EXCEL RECORD DETAILS ===================== */}
      {/* ========================================================================= */}
      {isDetailModalOpen && detailedRecordToView && (
        <Modal 
          isOpen={isDetailModalOpen} 
          onClose={() => setIsDetailModalOpen(false)}
          title="CHI TIẾT 38 CỘT BẢNG LƯƠNG PHÂN TÍCH"
          className="max-w-4xl"
        >
          <div className="space-y-6 pt-2">
            <div className="flex items-center gap-4 border-b border-zinc-100 pb-4">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-none">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-zinc-900 text-sm">{detailedRecordToView.name}</h4>
                <p className="text-[10px] text-zinc-400 font-semibold font-mono">Mã NV: {detailedRecordToView.employeeId} • CCCD: {detailedRecordToView.cccd || 'N/A'} • Email: {detailedRecordToView.email}</p>
              </div>
            </div>

            <div className="max-h-[50vh] overflow-y-auto pr-2 space-y-6 scrollbar-thin">
              {/* Personnel metadata */}
              <div>
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block mb-2">Thông Tin Hành Chánh</span>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-zinc-50 border border-zinc-200/50 p-4 rounded-none text-xs font-semibold">
                  <div>
                    <span className="text-[10px] text-zinc-400 block mb-0.5">Khoa/Phòng:</span>
                    <span className="text-zinc-800">{detailedRecordToView.departmentName}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 block mb-0.5">Chức danh:</span>
                    <span className="text-zinc-800">{detailedRecordToView.position}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 block mb-0.5">Số điện thoại:</span>
                    <span className="text-zinc-800">{detailedRecordToView.phone || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 block mb-0.5">Ngày công thực tế:</span>
                    <span className="text-zinc-800">{detailedRecordToView.workDays} ngày</span>
                  </div>
                </div>
              </div>

              {/* Items grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* B. Earned components */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-1.5">
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-wider">Khoản mục Thu Nhập (B)</span>
                    <span className="text-xs font-black text-emerald-600 font-mono">{formatCurrency(detailedRecordToView.total_B)}</span>
                  </div>
                  <div className="space-y-2 text-[11px]">
                    {[
                      { label: "1.1. Thu nhập", val: detailedRecordToView.item_1_1 },
                      { label: "2. Trong đó: Lương cơ bản", val: detailedRecordToView.item_2 },
                      { label: "1.2. Trợ cấp dự án / Vị trí", val: detailedRecordToView.item_1_2 },
                      { label: "3. Thu nhập ngày công trước điều chỉnh", val: detailedRecordToView.item_3 },
                      { label: "4. Thù lao giảng dạy/Nghiên cứu", val: detailedRecordToView.item_4 },
                      { label: "5. Lương ngoài giờ", val: detailedRecordToView.item_5 },
                      { label: "6. Phụ cấp trực", val: detailedRecordToView.item_6 },
                      { label: "7. Phụ cấp PTTT", val: detailedRecordToView.item_7 },
                      { label: "8. KPIs", val: detailedRecordToView.item_8 },
                      { label: "9. Bổ sung/Điều chỉnh tháng trước", val: detailedRecordToView.item_9 },
                      { label: "10. Phụ cấp khác", val: detailedRecordToView.item_10 },
                      { label: "11. Lương hoàn phép nghỉ việc", val: detailedRecordToView.item_11 },
                      { label: "12. Ca đêm/Giao mẫu/Tăng cường", val: detailedRecordToView.item_12 },
                      { label: "13. Thu nhập ngày công sau điều chỉnh", val: detailedRecordToView.item_13 },
                      { label: "14. Lương hoàn ngày bù", val: detailedRecordToView.item_14 },
                      { label: "15. Thưởng Quốc tế Thiếu nhi 1/6", val: detailedRecordToView.item_15 },
                      { label: "16. Chế độ - Phúc lợi", val: detailedRecordToView.item_16 },
                      { label: "17. Phụ cấp ăn ca", val: detailedRecordToView.item_17 },
                      { label: "18. Sinh nhật", val: detailedRecordToView.item_18 },
                      { label: "19. Khen thưởng", val: detailedRecordToView.item_19 },
                    ].map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center py-1 border-b border-zinc-100/60">
                        <span className="text-zinc-500 font-semibold">{item.label}</span>
                        <span className="font-mono font-bold text-zinc-800">{formatCurrency(item.val || 0)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* C. Deductions components */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-1.5">
                    <span className="text-[10px] font-black text-rose-500 uppercase tracking-wider">Khoản mục Khấu Trừ (C)</span>
                    <span className="text-xs font-black text-rose-500 font-mono">-{formatCurrency(detailedRecordToView.total_C)}</span>
                  </div>
                  <div className="space-y-2 text-[11px]">
                    {[
                      { label: "20. Bảo hiểm xã hội/y tế/thất nghiệp (10.5%)", val: detailedRecordToView.item_20 },
                      { label: "21. Truy thu BHXH", val: detailedRecordToView.item_21 },
                      { label: "22. Truy thu BHYT", val: detailedRecordToView.item_22 },
                      { label: "23. Đoàn phí công đoàn (0.5%)", val: detailedRecordToView.item_23 },
                      { label: "24. Thuế TNCN", val: detailedRecordToView.item_24 },
                      { label: "25. Trừ khác (gửi oto, đền bù...)", val: detailedRecordToView.item_25 },
                      { label: "26. Số người phụ thuộc giảm trừ gia cảnh", val: detailedRecordToView.item_26, isRaw: true },
                      { label: "27. Trừ lỗi HSBA, lỗi quy chế", val: detailedRecordToView.item_27 },
                      { label: "28. Điều chỉnh thuế TNCN tháng trước", val: detailedRecordToView.item_28 },
                      { label: "29. Truy thu/Hoàn trả thuế TNCN năm 2025", val: detailedRecordToView.item_29 },
                      { label: "30. Đã thanh toán chuyển khoản / Tiền mặt", val: detailedRecordToView.item_30 },
                    ].map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center py-1 border-b border-zinc-100/60">
                        <span className="text-zinc-500 font-semibold">{item.label}</span>
                        <span className="font-mono font-bold text-zinc-800">
                          {item.isRaw ? (item.val || 0) : formatCurrency(item.val || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </div>

            {/* Total Highlight bar */}
            <div className="bg-emerald-50 border border-emerald-100 rounded-none p-4 flex justify-between items-center">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Thực nhận (D = B - C)</span>
              <span className="text-lg font-black text-emerald-700 font-mono">{formatCurrency(detailedRecordToView.total_D)}</span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-100">
              <Button 
                type="button"
                variant="outline"
                onClick={() => setIsDetailModalOpen(false)}
                className="h-10 px-4 text-xs font-bold"
              >
                Đóng lại
              </Button>
              <Button 
                type="button"
                onClick={() => {
                  setIsDetailModalOpen(false);
                  handleDownloadPdf(detailedRecordToView, true);
                }}
                className="h-10 px-5 text-xs font-bold gap-2 bg-zinc-900 text-white border-zinc-950"
              >
                <Download className="w-4 h-4" />
                Tải PDF phiếu lương mật mã
              </Button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
};
