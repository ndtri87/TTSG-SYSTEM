import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  UserCheck,
  DollarSign,
  Mail,
  Calendar as CalendarIcon,
  CalendarDays,
  PhoneCall,
  CheckSquare,
  Briefcase,
  BookOpen,
  Search,
  Plus,
  Edit3,
  Trash2,
  Eye,
  X,
  Phone,
  User,
  Tag,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageSquare,
  Activity,
  FileText,
  ChevronRight,
  ChevronDown,
  PieChart,
  BarChart3,
  Filter,
  Download,
  Upload,
  RefreshCw,
  SlidersHorizontal,
  Layers,
  Sparkles,
  ShieldAlert,
  Send,
  AlertCircle,
  ArrowUpRight,
  Check,
  List,
  Flame,
  FileSpreadsheet,
  Columns,
  Database
} from 'lucide-react';
import { OpportunityKanbanView } from './crm/OpportunityKanbanView';
import { MailboxView } from './crm/MailboxView';
import { GenericCRMCrudModal, GenericModalType } from './crm/GenericCRMCrudModal';
import { DashboardView } from './crm/DashboardView';
import { CRMPermissionsView } from './crm/CRMPermissionsView';
import { DataManagementView } from './crm/DataManagementView';
import { checkUserPermission, RolePermissions } from '../lib/permissions';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
  query,
  orderBy,
  serverTimestamp
} from 'firebase/firestore';
import { db, handleDbError } from '../lib/db';
import {
  CRMFeedback,
  CRMPatientType,
  CRMPriority,
  CRMStatus,
  UserProfile,
  Department,
  CRMAccount,
  CRMContact,
  CRMLead,
  CRMOpportunity,
  CRMEmail,
  CRMMeeting,
  CRMCall,
  CRMTask,
  CRMKnowledgeBase,
  OperationType
} from '../types';
import { useToast } from './Toast';
import { Button, Badge } from './UI';
import { cn } from '../lib/utils';
import { INITIAL_CRM_DATA } from '../data/initialCrmData';
import { EspoCalendar, CalendarEvent, INITIAL_CALENDAR_EVENTS } from './EspoCalendar';
import { CSFeedbackCRUD } from './CSFeedbackCRUD';
import { CatalogManagementView } from './CatalogManagementView';
import {
  INITIAL_ACCOUNTS,
  INITIAL_CONTACTS,
  INITIAL_LEADS,
  INITIAL_OPPORTUNITIES,
  INITIAL_EMAILS,
  INITIAL_MEETINGS,
  INITIAL_CALLS,
  INITIAL_TASKS,
  INITIAL_KNOWLEDGE_BASE
} from '../data/espoCrmInitialData';

interface CRMManagementProps {
  currentUser: UserProfile | null;
  departments: Department[];
}

type EspoCRMModule =
  | 'home'
  | 'catalogs'
  | 'accounts'
  | 'contacts'
  | 'leads'
  | 'opportunities'
  | 'emails'
  | 'calendar'
  | 'meetings'
  | 'calls'
  | 'tasks'
  | 'cases'
  | 'knowledge_base'
  | 'data_management'
  | 'permissions';

const CRM_CHANNELS = [
  'Google review',
  'Hộp thư góp ý',
  'Nhân viên Bệnh viện',
  'Tại Bệnh viện',
  'Khảo sát',
  'Điện thoại CS',
  'Tổng đài',
  'Zalo',
  'Facebook'
];

const CRM_DEPARTMENTS = [
  '1. Khoa VIP',
  '2. Khoa Nhi',
  '3. Khoa khám bệnh',
  '4. Khoa Sản',
  '5. Khoa Xét nghiệm',
  '6. Khoa CĐHA',
  '7. Khoa Cấp cứu',
  '9. Khoa Nội',
  '10. Khoa Ngoại',
  '11. Khoa lọc thận',
  '12. Khoa YHCT',
  '13. Khoa Dược',
  '15. Phòng Hành chính',
  '16. Phòng Kế toán - thu ngân',
  '17. Bảo vệ',
  '18. Vệ sinh',
  '19. Đơn vị nội soi tiêu hóa'
];

const PRIORITIES: CRMPriority[] = [
  '1 - Cần phản hồi ngay',
  '2 - Giải quyết trong ngày',
  '3 - Hẹn giải quyết (chưa xác nhận thời gian)',
  '4 - Ghi nhận'
];

const STATUSES: CRMStatus[] = [
  '1 - Đã giải quyết',
  '2 - Chưa giải quyết (Bệnh viện)',
  '3 - Chưa giải quyết (Khách hàng)',
  '4 - Thông tin sai',
  '5 - Khách hàng kết thúc',
  '6 - Ghi nhận'
];

export const CRMManagement: React.FC<CRMManagementProps> = ({ currentUser, departments }) => {
  const { showToast } = useToast();

  // Navigation module state
  const [activeModule, setActiveModule] = useState<EspoCRMModule>('home');

  // Simulated role for permissions testing
  const [simulatedRole, setSimulatedRole] = useState<string>(() => {
    return localStorage.getItem('crm_simulated_role') || 'owner';
  });

  const handleSimulateRoleChange = (roleId: string) => {
    setSimulatedRole(roleId);
    localStorage.setItem('crm_simulated_role', roleId);
  };

  // Real-time system permissions list
  const [rolePermsList, setRolePermsList] = useState<any[]>([]);

  // Role Permission Checker Helper mapping modules to system-wide permissions
  const checkCRMPermission = (moduleId: string, action: 'view' | 'create' | 'edit' | 'delete' | 'export'): boolean => {
    if (moduleId === 'data_management') {
      return true; // Cho phép tất cả người dùng truy cập Quản lý dữ liệu
    }
    // If simulating, respect simulation rules first
    if (simulatedRole && simulatedRole !== 'owner') {
      try {
        const saved = localStorage.getItem('crm_role_permission_matrix');
        const roleConfigs = saved ? JSON.parse(saved) : null;
        if (roleConfigs) {
          const config = roleConfigs.find((r: any) => r.roleId === simulatedRole);
          if (config && config.modulePermissions && config.modulePermissions[moduleId]) {
            return !!config.modulePermissions[moduleId][action];
          }
        }
      } catch (e) {
        console.error('Error reading simulated permissions:', e);
      }
    }

    const isOwner = currentUser?.email === 'nguyendinhtri1987@gmail.com' ||
                    currentUser?.email === 'trind@bvtamtrisaigon.com.vn' ||
                    currentUser?.email === '123456@bvtamtrisaigon.com.vn' ||
                    currentUser?.role === 'owner' ||
                    (currentUser?.roles && currentUser?.roles.includes('owner')) ||
                    currentUser?.uid === 'owner-uid-tri' ||
                    currentUser?.uid === '074e408f-8137-42e7-80b9-f18464987406';
    if (isOwner) return true;

    let permKey: any = '';
    const actionSuffix = action === 'view' ? 'view' : action === 'delete' ? 'delete' : 'edit';
    
    if (moduleId === 'home') {
      permKey = `crm_home_${actionSuffix}`;
    } else if (moduleId === 'accounts') {
      permKey = `crm_accounts_${actionSuffix}`;
    } else if (moduleId === 'contacts') {
      permKey = `crm_contacts_${actionSuffix}`;
    } else if (moduleId === 'leads') {
      permKey = `crm_leads_${actionSuffix}`;
    } else if (moduleId === 'opportunities') {
      permKey = `crm_opportunities_${actionSuffix}`;
    } else if (moduleId === 'emails') {
      permKey = `crm_emails_${actionSuffix}`;
    } else if (moduleId === 'calendar') {
      permKey = `crm_calendar_${actionSuffix}`;
    } else if (moduleId === 'meetings') {
      permKey = `crm_meetings_${actionSuffix}`;
    } else if (moduleId === 'calls') {
      permKey = `crm_calls_${actionSuffix}`;
    } else if (moduleId === 'tasks') {
      permKey = `crm_tasks_${actionSuffix}`;
    } else if (moduleId === 'cases') {
      permKey = `crm_cases_${actionSuffix}`;
    } else if (moduleId === 'feedback') {
      permKey = `crm_feedback_${actionSuffix}`;
    } else if (moduleId === 'catalogs') {
      permKey = `crm_catalogs_${actionSuffix}`;
    } else if (moduleId === 'knowledge_base') {
      permKey = `crm_kb_${actionSuffix}`;
    } else if (moduleId === 'data_management') {
      return true; // Cho phép tất cả người dùng truy cập Quản lý dữ liệu
    } else if (moduleId === 'permissions') {
      permKey = `crm_permissions_${actionSuffix}`;
    } else {
      permKey = `crm_cases_${actionSuffix}`;
    }

    return checkUserPermission(currentUser, permKey, rolePermsList);
  };

  // Firebase state collections
  const [feedbacks, setFeedbacks] = useState<CRMFeedback[]>([]);
  const [accounts, setAccounts] = useState<CRMAccount[]>([]);
  const [contacts, setContacts] = useState<CRMContact[]>([]);
  const [leads, setLeads] = useState<CRMLead[]>([]);
  const [opportunities, setOpportunities] = useState<CRMOpportunity[]>([]);
  const [emails, setEmails] = useState<CRMEmail[]>([]);
  const [meetings, setMeetings] = useState<CRMMeeting[]>([]);
  const [calls, setCalls] = useState<CRMCall[]>([]);
  const [tasks, setTasks] = useState<CRMTask[]>([]);
  const [kbList, setKbList] = useState<CRMKnowledgeBase[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);

  // Parse any date string formats dynamically into YYYY-MM-DD
  const parseToYYYYMMDD = (dateStr: string): string => {
    if (!dateStr) return '2026-07-30';
    
    // Format YYYY-MM-DD e.g. 2026-07-30
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return dateStr;
    }
    
    // Format DD-MM-YYYY or DD/MM/YYYY
    const dmYRegex = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;
    const matchDmY = dateStr.match(dmYRegex);
    if (matchDmY) {
      return `${matchDmY[3]}-${matchDmY[2].padStart(2, '0')}-${matchDmY[1].padStart(2, '0')}`;
    }

    // Format "Th9 07 07:30" or "Th09 07"
    const matchTh = dateStr.match(/Th(\d{1,2})\s+(\d{1,2})/i);
    if (matchTh) {
      const month = matchTh[1].padStart(2, '0');
      const day = matchTh[2].padStart(2, '0');
      return `2026-${month}-${day}`;
    }

    // If there's an existing ISO string or date
    try {
      const parsed = new Date(dateStr);
      if (!isNaN(parsed.getTime())) {
        return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
      }
    } catch (e) {}

    return '2026-07-30'; // default fallback
  };

  // Convert real-time meetings (now named "Task") into CalendarEvent items
  const mappedMeetingEvents = useMemo(() => {
    return meetings.map((m) => {
      let startTime = m.time || '09:00';
      let endTime = '';
      try {
        const [sh, sm] = startTime.split(':').map(Number);
        if (!isNaN(sh)) {
          const durMatch = m.duration?.match(/(\d+)\s*phút/i);
          const mins = durMatch ? parseInt(durMatch[1], 10) : 60;
          const totalMins = sh * 60 + sm + mins;
          const eh = Math.floor(totalMins / 60) % 24;
          const em = totalMins % 60;
          endTime = `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
        }
      } catch (e) {
        endTime = startTime;
      }

      return {
        id: m.id,
        type: 'meeting' as const,
        title: m.title,
        date: parseToYYYYMMDD(m.date),
        startTime,
        endTime,
        status: m.status || 'Lên lịch',
        location: m.location || '',
        assignedStaff: m.attendees || 'Jack Adams',
        notes: m.notes || ''
      };
    });
  }, [meetings]);

  // Convert real-time tasks into CalendarEvent items
  const mappedTaskEvents = useMemo(() => {
    return tasks.map((t) => {
      return {
        id: t.id,
        type: 'task' as const,
        title: t.title,
        date: parseToYYYYMMDD(t.dueDate),
        isAllDay: true,
        status: t.status || 'Chưa bắt đầu',
        assignedStaff: t.assignedTo || 'Jack Adams',
        notes: t.description || '',
        priority: t.priority || 'Trung bình'
      };
    });
  }, [tasks]);

  // Robust, standard real-time merged calendar events list
  const combinedCalendarEvents = useMemo(() => {
    const ids = new Set<string>();
    const list: CalendarEvent[] = [];

    // Prioritize real-time meetings (now renamed to Task)
    mappedMeetingEvents.forEach((e) => {
      ids.add(e.id);
      list.push(e);
    });

    // Add real-time tasks
    mappedTaskEvents.forEach((e) => {
      ids.add(e.id);
      list.push(e);
    });

    // Add standard calendar events
    calendarEvents.forEach((e) => {
      if (!ids.has(e.id)) {
        list.push(e);
      }
    });

    return list;
  }, [calendarEvents, mappedMeetingEvents, mappedTaskEvents]);

  const handleAddCalendarEvent = (newEvent: Omit<CalendarEvent, 'id'>) => {
    const item: CalendarEvent = {
      ...newEvent,
      id: `cal-${Date.now()}`
    };
    setCalendarEvents((prev) => [item, ...prev]);
    showToast('Đã thêm sự kiện lịch mới thành công', 'success');
  };

  const handleUpdateCalendarEvent = async (updatedEvent: CalendarEvent) => {
    if (updatedEvent.id.startsWith('cal-')) {
      setCalendarEvents((prev) => prev.map((e) => (e.id === updatedEvent.id ? updatedEvent : e)));
      showToast('Đã cập nhật sự kiện thành công', 'success');
    } else {
      try {
        const colName = updatedEvent.type === 'meeting' ? 'crm_meetings' : updatedEvent.type === 'task' ? 'crm_tasks' : 'crm_calls';
        if (updatedEvent.type === 'meeting') {
          await updateDoc(doc(db, colName, updatedEvent.id), {
            title: updatedEvent.title,
            date: updatedEvent.date,
            time: updatedEvent.startTime || '09:00',
            notes: updatedEvent.notes || '',
            updatedAt: serverTimestamp()
          });
        } else if (updatedEvent.type === 'task') {
          await updateDoc(doc(db, colName, updatedEvent.id), {
            title: updatedEvent.title,
            dueDate: updatedEvent.date,
            description: updatedEvent.notes || '',
            updatedAt: serverTimestamp()
          });
        }
        showToast('Đã cập nhật sự kiện thành công lên cơ sở dữ liệu!', 'success');
      } catch (err) {
        console.error(err);
        showToast('Lỗi khi cập nhật sự kiện lên cơ sở dữ liệu', 'error');
      }
    }
  };

  const handleDeleteCalendarEvent = async (id: string) => {
    if (id.startsWith('cal-')) {
      setCalendarEvents((prev) => prev.filter((e) => e.id !== id));
      showToast('Đã xóa sự kiện lịch', 'info');
    } else {
      const evt = combinedCalendarEvents.find(e => e.id === id);
      if (evt) {
        try {
          const colName = evt.type === 'meeting' ? 'crm_meetings' : evt.type === 'task' ? 'crm_tasks' : 'crm_calls';
          await deleteDoc(doc(db, colName, id));
          showToast('Đã xóa sự kiện thành công từ cơ sở dữ liệu!', 'success');
        } catch (err) {
          console.error(err);
          showToast('Không thể xóa sự kiện từ cơ sở dữ liệu', 'error');
        }
      } else {
        setCalendarEvents((prev) => prev.filter((e) => e.id !== id));
        showToast('Đã xóa sự kiện lịch', 'info');
      }
    }
  };

  const [loading, setLoading] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);

  // Common Search & Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatientType, setSelectedPatientType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [selectedChannel, setSelectedChannel] = useState<string>('all');

  // Cases sub-tab (List / Kanban / Analytics)
  const [casesSubTab, setCasesSubTab] = useState<'list' | 'kanban' | 'analytics'>('list');

  // Modals state for Cases
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingItem, setEditingItem] = useState<CRMFeedback | null>(null);
  const [viewingItem, setViewingItem] = useState<CRMFeedback | null>(null);

  // Generic Create Modals
  const [showGenericModal, setShowGenericModal] = useState(false);
  const [genericModalType, setGenericModalType] = useState<
    'account' | 'contact' | 'lead' | 'opportunity' | 'email' | 'meeting' | 'call' | 'task' | 'kb'
  >('account');

  // Generic form fields
  const [genericForm, setGenericForm] = useState<any>({});

  // Form State for Cases (CRMFeedback)
  const [formData, setFormData] = useState<Omit<CRMFeedback, 'id'>>({
    codeNumber: 0,
    receiveDate: new Date().toLocaleDateString('vi-VN'),
    patientType: 'Ngoại trú',
    customerName: '',
    patientCode: '',
    channel: 'Tại Bệnh viện',
    phone: '',
    content: '',
    mainTopic: '2. Chất lượng - Chung',
    department: '3. Khoa khám bệnh',
    relatedStaff: '',
    priority: '2 - Giải quyết trong ngày',
    initialHandler: currentUser?.displayName || '',
    resolutionDetail: '',
    resolverName: currentUser?.displayName || '',
    transferDate: '',
    status: '2 - Chưa giải quyết (Bệnh viện)',
    notes: ''
  });

  // 🔄 Realtime Firestore Subscriptions
  useEffect(() => {
    setLoading(true);

    // 1. Cases (Feedbacks)
    const unsubFeedbacks = onSnapshot(
      query(collection(db, 'crm_feedbacks'), orderBy('codeNumber', 'desc')),
      (snapshot) => {
        const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMFeedback[];
        setFeedbacks(docs);
        setLoading(false);
      },
      (error) => {
        handleDbError(error, OperationType.LIST, 'crm_feedbacks');
        setLoading(false);
      }
    );

    // 2. Accounts
    const unsubAccounts = onSnapshot(collection(db, 'crm_accounts'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMAccount[];
      setAccounts(docs);
    });

    // 3. Contacts
    const unsubContacts = onSnapshot(collection(db, 'crm_contacts'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMContact[];
      setContacts(docs);
    });

    // 4. Leads
    const unsubLeads = onSnapshot(collection(db, 'crm_leads'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMLead[];
      setLeads(docs);
    });

    // 5. Opportunities
    const unsubOpps = onSnapshot(collection(db, 'crm_opportunities'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMOpportunity[];
      setOpportunities(docs);
    });

    // 6. Emails
    const unsubEmails = onSnapshot(collection(db, 'crm_emails'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMEmail[];
      setEmails(docs);
    });

    // 7. Meetings
    const unsubMeetings = onSnapshot(collection(db, 'crm_meetings'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMMeeting[];
      setMeetings(docs);
    });

    // 8. Calls
    const unsubCalls = onSnapshot(collection(db, 'crm_calls'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMCall[];
      setCalls(docs);
    });

    // 9. Tasks
    const unsubTasks = onSnapshot(collection(db, 'crm_tasks'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMTask[];
      setTasks(docs);
    });

    // 10. Knowledge Base
    const unsubKb = onSnapshot(collection(db, 'crm_kb'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as CRMKnowledgeBase[];
      setKbList(docs);
    });

    // 11. Role Permissions (for dynamic system-wide permissions)
    const unsubRolePerms = onSnapshot(collection(db, 'role_permissions'), (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setRolePermsList(docs);
    });

    return () => {
      unsubFeedbacks();
      unsubAccounts();
      unsubContacts();
      unsubLeads();
      unsubOpps();
      unsubEmails();
      unsubMeetings();
      unsubCalls();
      unsubTasks();
      unsubKb();
      unsubRolePerms();
    };
  }, []);

  // Seed sample data if empty
  const handleSeedAllData = async () => {
    setIsSeeding(true);
    try {
      const batch = writeBatch(db);

      // Seed Feedbacks if empty
      if (feedbacks.length === 0) {
        INITIAL_CRM_DATA.forEach((item) => {
          const docRef = doc(
            db,
            'crm_feedbacks',
            `fb_${item.codeNumber || Math.random().toString(36).substring(2, 9)}`
          );
          batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        });
      }

      // Seed Accounts
      if (accounts.length === 0) {
        INITIAL_ACCOUNTS.forEach((item, idx) => {
          const docRef = doc(db, 'crm_accounts', `acc_${idx + 1}`);
          batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        });
      }

      // Seed Contacts
      if (contacts.length === 0) {
        INITIAL_CONTACTS.forEach((item, idx) => {
          const docRef = doc(db, 'crm_contacts', `ct_${idx + 1}`);
          batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        });
      }

      // Seed Leads
      if (leads.length === 0) {
        INITIAL_LEADS.forEach((item, idx) => {
          const docRef = doc(db, 'crm_leads', `lead_${idx + 1}`);
          batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        });
      }

      // Seed Opportunities
      if (opportunities.length === 0) {
        INITIAL_OPPORTUNITIES.forEach((item, idx) => {
          const docRef = doc(db, 'crm_opportunities', `opp_${idx + 1}`);
          batch.set(docRef, { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        });
      }

      // Seed Emails
      if (emails.length === 0) {
        INITIAL_EMAILS.forEach((item, idx) => {
          const docRef = doc(db, 'crm_emails', `em_${idx + 1}`);
          batch.set(docRef, { ...item, createdAt: serverTimestamp() });
        });
      }

      // Seed Meetings
      if (meetings.length === 0) {
        INITIAL_MEETINGS.forEach((item, idx) => {
          const docRef = doc(db, 'crm_meetings', `mt_${idx + 1}`);
          batch.set(docRef, { ...item, createdAt: serverTimestamp() });
        });
      }

      // Seed Calls
      if (calls.length === 0) {
        INITIAL_CALLS.forEach((item, idx) => {
          const docRef = doc(db, 'crm_calls', `cl_${idx + 1}`);
          batch.set(docRef, { ...item, createdAt: serverTimestamp() });
        });
      }

      // Seed Tasks
      if (tasks.length === 0) {
        INITIAL_TASKS.forEach((item, idx) => {
          const docRef = doc(db, 'crm_tasks', `tk_${idx + 1}`);
          batch.set(docRef, { ...item, createdAt: serverTimestamp() });
        });
      }

      // Seed KB
      if (kbList.length === 0) {
        INITIAL_KNOWLEDGE_BASE.forEach((item, idx) => {
          const docRef = doc(db, 'crm_kb', `kb_${idx + 1}`);
          batch.set(docRef, { ...item });
        });
      }

      await batch.commit();
      showToast('Khởi tạo thành công toàn bộ dữ liệu mẫu EspoCRM!', 'success');
    } catch (error) {
      handleDbError(error, OperationType.WRITE, 'crm_seed');
      showToast('Lỗi khi nạp dữ liệu mẫu EspoCRM', 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  // Filtered Cases
  const filteredFeedbacks = useMemo(() => {
    return feedbacks.filter((item) => {
      const matchSearch =
        searchTerm === '' ||
        item.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.patientCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.phone?.includes(searchTerm) ||
        item.content?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        String(item.codeNumber).includes(searchTerm);

      const matchPatientType = selectedPatientType === 'all' || item.patientType === selectedPatientType;
      const matchStatus = selectedStatus === 'all' || item.status === selectedStatus;
      const matchPriority = selectedPriority === 'all' || item.priority === selectedPriority;
      const matchDepartment = selectedDepartment === 'all' || item.department === selectedDepartment;
      const matchChannel = selectedChannel === 'all' || item.channel === selectedChannel;

      return matchSearch && matchPatientType && matchStatus && matchPriority && matchDepartment && matchChannel;
    });
  }, [
    feedbacks,
    searchTerm,
    selectedPatientType,
    selectedStatus,
    selectedPriority,
    selectedDepartment,
    selectedChannel
  ]);

  // Handle Add/Edit Case
  const handleOpenAddModal = () => {
    const nextCodeNumber = feedbacks.length > 0 ? Math.max(...feedbacks.map((f) => f.codeNumber || 0)) + 1 : 1;
    setEditingItem(null);
    setFormData({
      codeNumber: nextCodeNumber,
      receiveDate: new Date().toLocaleDateString('vi-VN'),
      patientType: 'Ngoại trú',
      customerName: '',
      patientCode: '',
      channel: 'Tại Bệnh viện',
      phone: '',
      content: '',
      mainTopic: '2. Chất lượng - Chung',
      department: '3. Khoa khám bệnh',
      relatedStaff: '',
      priority: '2 - Giải quyết trong ngày',
      initialHandler: currentUser?.displayName || '',
      resolutionDetail: '',
      resolverName: currentUser?.displayName || '',
      transferDate: '',
      status: '2 - Chưa giải quyết (Bệnh viện)',
      notes: ''
    });
    setShowAddEditModal(true);
  };

  const handleOpenEditModal = (item: CRMFeedback) => {
    setEditingItem(item);
    setFormData({
      codeNumber: item.codeNumber || 0,
      receiveDate: item.receiveDate || new Date().toLocaleDateString('vi-VN'),
      patientType: item.patientType || 'Ngoại trú',
      customerName: item.customerName || '',
      patientCode: item.patientCode || '',
      channel: item.channel || 'Tại Bệnh viện',
      phone: item.phone || '',
      content: item.content || '',
      mainTopic: item.mainTopic || '2. Chất lượng - Chung',
      department: item.department || '3. Khoa khám bệnh',
      relatedStaff: item.relatedStaff || '',
      priority: item.priority || '2 - Giải quyết trong ngày',
      initialHandler: item.initialHandler || currentUser?.displayName || '',
      resolutionDetail: item.resolutionDetail || '',
      resolverName: item.resolverName || currentUser?.displayName || '',
      transferDate: item.transferDate || '',
      status: item.status || '2 - Chưa giải quyết (Bệnh viện)',
      notes: item.notes || ''
    });
    setShowAddEditModal(true);
  };

  const handleSaveCase = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await updateDoc(doc(db, 'crm_feedbacks', editingItem.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });
        showToast('Đã cập nhật hồ sơ trường hợp phản ánh!', 'success');
      } else {
        await addDoc(collection(db, 'crm_feedbacks'), {
          ...formData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        showToast('Đã tạo mới hồ sơ trường hợp phản ánh!', 'success');
      }
      setShowAddEditModal(false);
    } catch (err) {
      handleDbError(err, OperationType.WRITE, 'crm_feedbacks');
      showToast('Lỗi khi lưu thông tin', 'error');
    }
  };

  const handleDeleteCase = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa hồ sơ phản ánh này?')) return;
    try {
      await deleteDoc(doc(db, 'crm_feedbacks', id));
      showToast('Đã xóa hồ sơ phản ánh!', 'success');
    } catch (err) {
      handleDbError(err, OperationType.DELETE, 'crm_feedbacks');
    }
  };

  const [selectedGenericData, setSelectedGenericData] = useState<any>(null);

  // Open Generic Modals
  const handleOpenGenericAdd = (
    type: GenericModalType | 'opportunity' | 'email',
    editItem?: any
  ) => {
    setGenericModalType(type as GenericModalType);
    setSelectedGenericData(editItem || null);
    setShowGenericModal(true);
  };

  const handleDeleteGenericEntity = async (id: string, collectionName: string, titleName: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${titleName}"?`)) return;
    try {
      await deleteDoc(doc(db, collectionName, id));
      showToast(`Đã xóa thành công "${titleName}"`, 'success');
    } catch (err) {
      console.error('Error deleting document:', err);
      showToast('Xóa dữ liệu thất bại', 'error');
    }
  };

  // Status Badge Helper
  const renderPriorityBadge = (p: CRMPriority) => {
    if (p.includes('1'))
      return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 animate-pulse border border-rose-200">🔴 {p}</span>;
    if (p.includes('2'))
      return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">🟠 {p}</span>;
    if (p.includes('3'))
      return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">🔵 {p}</span>;
    return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-zinc-100 text-zinc-700 border border-zinc-200">⚪ {p}</span>;
  };

  const renderStatusBadge = (s: CRMStatus) => {
    if (s.includes('1'))
      return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">✅ {s}</span>;
    if (s.includes('2'))
      return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">⏳ {s}</span>;
    if (s.includes('3'))
      return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">🕒 {s}</span>;
    return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-zinc-100 text-zinc-700 border border-zinc-200">📁 {s}</span>;
  };

  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  const menuGroups = [
    {
      id: 'home',
      label: 'Trang chính',
      icon: LayoutDashboard,
      directModule: 'home' as EspoCRMModule,
    },
    {
      id: 'catalogs_group',
      label: 'Danh mục',
      icon: FileSpreadsheet,
      directModule: 'catalogs' as EspoCRMModule,
    },
    {
      id: 'data_management_group',
      label: 'Quản lý dữ liệu',
      icon: Database,
      directModule: 'data_management' as EspoCRMModule,
    },
    {
      id: 'sales',
      label: 'Khách hàng & Bán hàng',
      icon: Building2,
      items: [
        { id: 'accounts' as EspoCRMModule, label: 'Tài khoản (Enterprise)', icon: Building2, badge: accounts.length },
        { id: 'contacts' as EspoCRMModule, label: 'Sổ liên lạc (Contacts)', icon: Users, badge: contacts.length },
        { id: 'leads' as EspoCRMModule, label: 'Leads tiềm năng', icon: UserCheck, badge: leads.length },
        { id: 'opportunities' as EspoCRMModule, label: 'Cơ hội & Hợp đồng KSK', icon: DollarSign, badge: opportunities.length },
      ],
    },
    {
      id: 'activities',
      label: 'Hoạt động CSKH',
      icon: PhoneCall,
      items: [
        { id: 'emails' as EspoCRMModule, label: 'Hộp thư & Email CSKH', icon: Mail, badge: emails.length },
        { id: 'calendar' as EspoCRMModule, label: 'Lịch', icon: CalendarDays },
        { id: 'meetings' as EspoCRMModule, label: 'Task', icon: CalendarIcon, badge: meetings.length },
        { id: 'calls' as EspoCRMModule, label: 'Nhật ký Cuộc gọi CSKH', icon: PhoneCall, badge: calls.length },
        { id: 'tasks' as EspoCRMModule, label: 'Nhiệm vụ & Sự cố', icon: CheckSquare, badge: tasks.length },
      ],
    },
    {
      id: 'support',
      label: 'Hỗ trợ & Hướng dẫn',
      icon: Briefcase,
      items: [
        { id: 'cases' as EspoCRMModule, label: 'Tiếp nhận Phản ánh (Cases)', icon: Briefcase, badge: feedbacks.length },
        { id: 'knowledge_base' as EspoCRMModule, label: 'Quy trình & Hướng dẫn KB', icon: BookOpen, badge: kbList.length },
      ],
    },
  ];

  const getModuleTitle = (modId: string) => {
    for (const group of menuGroups) {
      if (group.directModule === modId) return group.label;
      if (group.items) {
        const found = group.items.find(i => i.id === modId);
        if (found) return found.label;
      }
    }
    if (modId === 'permissions') return 'Phân quyền CRM';
    return 'Trang chính';
  };

  return (
    <div className="flex flex-col h-full bg-zinc-50/50 space-y-3 font-sans text-zinc-900">
      {/* MENU CHỨC NĂNG PHÂN HỆ CRM (CLEAN LIGHT UI STYLE) */}
      <div className="bg-white border border-zinc-200 p-3 shadow-xs rounded-none space-y-2 shrink-0">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-zinc-800 inline-block"></span>
            <span className="text-xs font-black uppercase text-zinc-800 tracking-wider">
              Hệ thống CRM
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-zinc-600 font-medium hidden sm:inline-block">
              Đang mở: <strong className="text-zinc-900 uppercase font-black">{getModuleTitle(activeModule)}</strong>
            </span>
          </div>
        </div>

        {/* GROUPS & DROPDOWNS BAR */}
        <div className="flex items-center gap-2 pb-1 relative z-30 flex-wrap">
          {menuGroups.map(group => {
            const Icon = group.icon;

            if (group.directModule) {
              if (!checkCRMPermission(group.directModule, 'view')) return null;
              const isActive = activeModule === group.directModule;
              return (
                <button
                  key={group.id}
                  onClick={() => {
                    setActiveModule(group.directModule!);
                    setActiveDropdown(null);
                  }}
                  className={cn(
                    'px-3.5 py-2 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border rounded-none shrink-0',
                    isActive
                      ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs font-black'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300'
                  )}
                >
                  <Icon className={cn("w-4 h-4", isActive ? "text-white" : "text-zinc-600")} />
                  <span>{group.label}</span>
                </button>
              );
            }

            const isGroupActive = group.items?.some(item => item.id === activeModule);
            const isDropdownOpen = activeDropdown === group.id;
            const totalBadge = group.items?.reduce((acc, curr) => acc + (curr.badge || 0), 0) || 0;

            return (
              <div key={group.id} className="relative">
                <button
                  onClick={() => setActiveDropdown(isDropdownOpen ? null : group.id)}
                  className={cn(
                    'px-3.5 py-2 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border rounded-none shrink-0',
                    isGroupActive
                      ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs font-black'
                      : isDropdownOpen
                      ? 'bg-zinc-200 text-zinc-900 border-zinc-400'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-300'
                  )}
                >
                  <Icon className={cn("w-4 h-4", isGroupActive ? "text-white" : "text-zinc-600")} />
                  <span>{group.label}</span>
                  {totalBadge > 0 && (
                    <span className={cn(
                      "text-[10px] px-1.5 py-0.2 font-bold ml-0.5 border",
                      isGroupActive ? "bg-zinc-800 text-zinc-100 border-zinc-700" : "bg-white text-zinc-700 border-zinc-300"
                    )}>
                      {totalBadge}
                    </span>
                  )}
                  <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200 ml-0.5", isDropdownOpen && "rotate-180")} />
                </button>

                {/* DROPDOWN MENU PANEL (CLEAN LIGHT UI, NO SUBHEADER, FULL TEXT DISPLAY) */}
                {isDropdownOpen && (
                  <>
                    <div 
                      className="fixed inset-0 z-40 bg-transparent" 
                      onClick={() => setActiveDropdown(null)} 
                    />
                    <div className="absolute top-full left-0 mt-1 min-w-[280px] w-max max-w-[420px] bg-white border border-zinc-400 shadow-lg z-50 rounded-none py-1 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="p-1 space-y-0.5">
                        {group.items?.filter(subItem => checkCRMPermission(subItem.id, 'view')).map(subItem => {
                          const SubIcon = subItem.icon;
                          const isSubActive = activeModule === subItem.id;
                          return (
                            <button
                              key={subItem.id}
                              onClick={() => {
                                setActiveModule(subItem.id);
                                setActiveDropdown(null);
                              }}
                              className={cn(
                                'w-full px-3 py-2 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer rounded-none text-left whitespace-nowrap gap-4',
                                isSubActive
                                  ? 'bg-zinc-900 text-white font-bold'
                                  : 'hover:bg-zinc-100 text-zinc-800'
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <SubIcon className={cn("w-4 h-4 shrink-0", isSubActive ? "text-white" : "text-zinc-500")} />
                                <span>{subItem.label}</span>
                              </div>
                              {subItem.badge !== undefined && (
                                <span className={cn(
                                  "text-[10px] px-1.5 py-0.2 font-bold shrink-0 ml-2 border",
                                  isSubActive ? "bg-zinc-800 text-zinc-100 border-zinc-700" : "bg-zinc-100 text-zinc-700 border-zinc-300"
                                )}>
                                  {subItem.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* TOP HEADER & ACTION BAR (CLEAN LIGHT THEME WITH ESPOCRM STYLING) */}
      {activeModule !== 'home' && activeModule !== 'catalogs' && activeModule !== 'cases' && activeModule !== 'permissions' && activeModule !== 'data_management' && (
        <div className="bg-white border border-zinc-200 px-4 py-2 flex items-center justify-between shadow-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-amber-500 inline-block rounded-xs"></span>
            <h1 className="font-extrabold text-sm text-zinc-900 tracking-tight flex items-center gap-1.5">
              {activeModule === 'home' && 'Trang chính'}
              {activeModule === 'accounts' && 'Tài khoản'}
              {activeModule === 'contacts' && 'Sổ liên lạc'}
              {activeModule === 'leads' && 'Trường nhóm'}
              {activeModule === 'opportunities' && 'Cơ hội'}
              {activeModule === 'emails' && 'Địa chỉ email'}
              {activeModule === 'calendar' && 'Lịch'}
              {activeModule === 'meetings' && 'Task'}
              {activeModule === 'calls' && 'Cuộc gọi'}
              {activeModule === 'tasks' && 'Nhiệm vụ'}
              {activeModule === 'cases' && 'Trường hợp'}
              {activeModule === 'knowledge_base' && 'Hướng dẫn'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {activeModule === 'accounts' && (
              <Button
                onClick={() => handleOpenGenericAdd('account')}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo tài khoản
              </Button>
            )}
            {activeModule === 'contacts' && (
              <Button
                onClick={() => handleOpenGenericAdd('contact')}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo liên hệ
              </Button>
            )}
            {activeModule === 'leads' && (
              <Button
                onClick={() => handleOpenGenericAdd('lead')}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo chỉ dẫn
              </Button>
            )}
            {activeModule === 'opportunities' && (
              <Button
                onClick={() => handleOpenGenericAdd('opportunity')}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo cơ hội
              </Button>
            )}
            {activeModule === 'emails' && (
              <div className="flex items-center gap-1.5">
                <Button
                  onClick={() => handleOpenGenericAdd('email')}
                  className="h-7 px-3 bg-[#d85c76] hover:bg-[#c04b64] text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
                >
                  Soạn
                </Button>
                <button className="p-1 text-zinc-600 hover:bg-zinc-100 rounded border border-zinc-200">...</button>
              </div>
            )}

            {activeModule === 'meetings' && (
              <Button
                onClick={() => handleOpenGenericAdd('meeting')}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo buổi hẹn
              </Button>
            )}
            {activeModule === 'calls' && (
              <Button
                onClick={() => handleOpenGenericAdd('call')}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo cuộc gọi
              </Button>
            )}
            {activeModule === 'tasks' && (
              <Button
                onClick={() => handleOpenGenericAdd('task')}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo nhiệm vụ
              </Button>
            )}
            {activeModule === 'cases' && (
              <Button
                onClick={handleOpenAddModal}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo trường hợp
              </Button>
            )}
            {activeModule === 'knowledge_base' && (
              <Button
                onClick={() => handleOpenGenericAdd('kb')}
                className="h-7 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xs gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tạo bài viết
              </Button>
            )}
          </div>
        </div>
      )}

      {/* CONTENT BODY */}
      <div className="flex-1 overflow-y-auto p-3 md:p-4 bg-zinc-100 custom-scrollbar space-y-3">
          {/* COMMON FILTER & SEARCH TOOLBAR FOR LIST MODULES */}
          {activeModule !== 'home' && activeModule !== 'calendar' && activeModule !== 'catalogs' && activeModule !== 'permissions' && activeModule !== 'data_management' && (
            <div className="bg-white p-2.5 rounded-none border border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 flex-1 max-w-lg">
                <select className="px-2 py-1 bg-zinc-50 border border-zinc-200 rounded font-semibold text-zinc-700 outline-none">
                  <option value="all">Tất cả</option>
                  <option value="active">Đang hoạt động</option>
                  <option value="mine">Của tôi</option>
                </select>

                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Tìm kiếm..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-3 pr-8 py-1 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none focus:bg-white"
                  />
                  <button className="absolute right-2 top-1.5 text-zinc-400 hover:text-zinc-600">
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button className="p-1 text-zinc-500 hover:bg-zinc-100 rounded border border-zinc-200" title="Tùy chọn lọc">
                  <Filter className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-3 text-zinc-500 font-semibold text-[11px]">
                <span>1-20 / {accounts.length + contacts.length + leads.length + 15}</span>
                <div className="flex items-center gap-1">
                  <button className="p-1 hover:bg-zinc-100 rounded border border-zinc-200">&lt;</button>
                  <button className="p-1 hover:bg-zinc-100 rounded border border-zinc-200">&gt;</button>
                </div>
              </div>
            </div>
          )}

          {/* 1. 🏠 TRANG CHÍNH (ESPOCRM DASHBOARD) */}
          {activeModule === 'home' && (
            <DashboardView
              accounts={accounts}
              contacts={contacts}
              leads={leads}
              opportunities={opportunities}
              meetings={meetings}
              calls={calls}
              tasks={tasks}
              feedbacks={feedbacks}
              calendarEvents={combinedCalendarEvents}
              currentUser={currentUser}
              onNavigateModule={(mod) => setActiveModule(mod)}
              onOpenGenericModal={(type, data) => handleOpenGenericAdd(type, data)}
              onOpenCaseDetail={(item) => {
                setViewingItem(item);
                setShowDetailModal(true);
              }}
              onOpenCaseAdd={handleOpenAddModal}
              onAddCalendarEvent={handleAddCalendarEvent}
              onUpdateCalendarEvent={handleUpdateCalendarEvent}
              onDeleteCalendarEvent={handleDeleteCalendarEvent}
              onShowToast={showToast}
            />
          )}

          {/* 2. 🏢 TÀI KHOẢN (ACCOUNTS) */}
          {activeModule === 'accounts' && (
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-semibold text-[11px]">
                    <th className="p-2.5 w-8 text-center"><input type="checkbox" className="rounded" /></th>
                    <th className="p-2.5">Tên</th>
                    <th className="p-2.5">Lĩnh vực</th>
                    <th className="p-2.5">Kiểu</th>
                    <th className="p-2.5">Quốc gia</th>
                    <th className="p-2.5 text-right w-12">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {accounts
                    .filter((a) => a.name.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((acc) => (
                      <tr key={acc.id} className="hover:bg-zinc-50/80 transition group">
                        <td className="p-2.5 text-center"><input type="checkbox" className="rounded" /></td>
                        <td className="p-2.5">
                          <span className="font-extrabold text-zinc-900 hover:underline cursor-pointer flex items-center gap-1.5">
                            <span className="w-2 h-2 bg-amber-500 inline-block rounded-xs"></span>
                            {acc.name}
                          </span>
                        </td>
                        <td className="p-2.5 text-zinc-600">{acc.industry || 'Chưa chọn'}</td>
                        <td className="p-2.5">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {acc.type}
                          </span>
                        </td>
                        <td className="p-2.5 text-zinc-600">{acc.country || 'N/A'}</td>
                        <td className="p-2.5 text-right relative">
                          <button
                            onClick={() => setActiveDropdown(activeDropdown === acc.id ? null : acc.id)}
                            className="p-1 hover:bg-zinc-200 rounded text-zinc-500"
                          >
                            ▾
                          </button>
                          {activeDropdown === acc.id && (
                            <div className="absolute right-2 top-8 z-30 bg-white border border-zinc-200 rounded shadow-lg py-1 w-28 text-left text-xs font-semibold">
                              <button onClick={() => { setActiveDropdown(null); showToast(`Tên: ${acc.name} | SĐT: ${acc.phone}`, 'info'); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-zinc-700">🔍 Xem</button>
                              <button onClick={() => { setActiveDropdown(null); handleOpenGenericAdd('account', acc); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-amber-700">✏️ Sửa</button>
                              <button onClick={() => { setActiveDropdown(null); handleDeleteGenericEntity(acc.id, 'crm_accounts', acc.name); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-rose-700">❌ Xóa</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 3. 👥 SỔ LIÊN LẠC (CONTACTS) */}
          {activeModule === 'contacts' && (
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-semibold text-[11px]">
                    <th className="p-2.5 w-8 text-center"><input type="checkbox" className="rounded" /></th>
                    <th className="p-2.5">Tên</th>
                    <th className="p-2.5">Tài khoản</th>
                    <th className="p-2.5">Email</th>
                    <th className="p-2.5">Điện thoại</th>
                    <th className="p-2.5 text-right w-12">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {contacts
                    .filter((c) => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((ct) => (
                      <tr key={ct.id} className="hover:bg-zinc-50/80 transition group">
                        <td className="p-2.5 text-center"><input type="checkbox" className="rounded" /></td>
                        <td className="p-2.5 font-bold text-zinc-900">{ct.name}</td>
                        <td className="p-2.5 text-zinc-700 font-medium">
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 bg-amber-500 inline-block rounded-xs"></span>
                            {ct.accountName || 'Khách lẻ'}
                          </span>
                        </td>
                        <td className="p-2.5 text-zinc-500">{ct.email || 'N/A'}</td>
                        <td className="p-2.5 font-semibold text-zinc-800">{ct.phone}</td>
                        <td className="p-2.5 text-right relative">
                          <button
                            onClick={() => setActiveDropdown(activeDropdown === ct.id ? null : ct.id)}
                            className="p-1 hover:bg-zinc-200 rounded text-zinc-500"
                          >
                            ▾
                          </button>
                          {activeDropdown === ct.id && (
                            <div className="absolute right-2 top-8 z-30 bg-white border border-zinc-200 rounded shadow-lg py-1 w-28 text-left text-xs font-semibold">
                              <button onClick={() => { setActiveDropdown(null); showToast(`Liên hệ: ${ct.name} | SĐT: ${ct.phone}`, 'info'); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-zinc-700">🔍 Xem</button>
                              <button onClick={() => { setActiveDropdown(null); handleOpenGenericAdd('contact', ct); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-amber-700">✏️ Sửa</button>
                              <button onClick={() => { setActiveDropdown(null); handleDeleteGenericEntity(ct.id, 'crm_contacts', ct.name); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-rose-700">❌ Xóa</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 4. 🎯 TRƯỜNG NHÓM (LEADS) */}
          {activeModule === 'leads' && (
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-semibold text-[11px]">
                    <th className="p-2.5 w-8 text-center"><input type="checkbox" className="rounded" /></th>
                    <th className="p-2.5">Tên</th>
                    <th className="p-2.5">Trạng thái</th>
                    <th className="p-2.5">Email</th>
                    <th className="p-2.5">Điện thoại</th>
                    <th className="p-2.5">Người phụ trách</th>
                    <th className="p-2.5 text-right w-12">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {leads
                    .filter((l) => l.name.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((ld) => (
                      <tr key={ld.id} className="hover:bg-zinc-50/80 transition group">
                        <td className="p-2.5 text-center"><input type="checkbox" className="rounded" /></td>
                        <td className="p-2.5 font-bold text-zinc-900">{ld.name}</td>
                        <td className="p-2.5">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded text-[10px] font-bold",
                              ld.status === 'Đã chuyển đổi' ? "bg-emerald-100 text-emerald-800" :
                              ld.status === 'Đang tiến hành' ? "bg-amber-100 text-amber-800" :
                              ld.status === 'Mới' ? "bg-zinc-100 text-zinc-800" :
                              ld.status === 'Thùng rác' ? "bg-purple-100 text-purple-800" :
                              ld.status === 'Chỉ định' ? "bg-blue-100 text-blue-800" : "bg-purple-200 text-purple-900"
                            )}
                          >
                            {ld.status}
                          </span>
                        </td>
                        <td className="p-2.5 text-zinc-500">{ld.email || 'N/A'}</td>
                        <td className="p-2.5 font-semibold text-zinc-800">{ld.phone}</td>
                        <td className="p-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-zinc-800 text-white flex items-center justify-center text-[9px] font-bold">
                              {ld.assignedStaff ? ld.assignedStaff.substring(0, 2).toUpperCase() : 'JA'}
                            </span>
                            <span className="text-zinc-700">{ld.assignedStaff || 'Jack Adams'}</span>
                          </div>
                        </td>
                        <td className="p-2.5 text-right relative">
                          <button
                            onClick={() => setActiveDropdown(activeDropdown === ld.id ? null : ld.id)}
                            className="p-1 hover:bg-zinc-200 rounded text-zinc-500"
                          >
                            ▾
                          </button>
                          {activeDropdown === ld.id && (
                            <div className="absolute right-2 top-8 z-30 bg-white border border-zinc-200 rounded shadow-lg py-1 w-28 text-left text-xs font-semibold">
                              <button onClick={() => { setActiveDropdown(null); showToast(`Lead: ${ld.name}`, 'info'); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-zinc-700">🔍 Xem</button>
                              <button onClick={() => { setActiveDropdown(null); handleOpenGenericAdd('lead', ld); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-amber-700">✏️ Sửa</button>
                              <button onClick={() => { setActiveDropdown(null); handleDeleteGenericEntity(ld.id, 'crm_leads', ld.name); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-rose-700">❌ Xóa</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 5. 💰 CƠ HỘI (OPPORTUNITIES KANBAN BOARD) */}
          {activeModule === 'opportunities' && (
            <OpportunityKanbanView
              opportunities={opportunities}
              accounts={accounts}
              onShowToast={showToast}
              currentUserName={currentUser?.displayName}
            />
          )}

          {/* 6. 📧 ĐỊA CHỈ EMAIL (EMAILS & SMTP CONFIG) */}
          {activeModule === 'emails' && (
            <MailboxView
              emails={emails}
              onShowToast={showToast}
              currentUserName={currentUser?.displayName}
              currentUserEmail={currentUser?.email}
            />
          )}

          {/* 7. 📅 LỊCH (CALENDAR - ESPO STYLE) */}
          {activeModule === 'calendar' && (
            <EspoCalendar
              events={combinedCalendarEvents}
              onAddEvent={handleAddCalendarEvent}
              onUpdateEvent={handleUpdateCalendarEvent}
              onDeleteEvent={handleDeleteCalendarEvent}
            />
          )}

          {/* 8. 📅 TASK (MEETINGS) */}
          {activeModule === 'meetings' && (
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-semibold text-[11px]">
                    <th className="p-2.5 w-8 text-center"><input type="checkbox" className="rounded" /></th>
                    <th className="p-2.5">Tên cuộc hẹn</th>
                    <th className="p-2.5">Trạng thái</th>
                    <th className="p-2.5">Liên kết</th>
                    <th className="p-2.5">Thời gian bắt đầu</th>
                    <th className="p-2.5">Người phụ trách</th>
                    <th className="p-2.5 text-right w-12">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {meetings
                    .filter((m) => m.title.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((m) => (
                    <tr key={m.id} className="hover:bg-zinc-50/80 transition">
                      <td className="p-2.5 text-center"><input type="checkbox" className="rounded" /></td>
                      <td className="p-2.5 font-extrabold text-zinc-900">{m.title}</td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-100 text-zinc-700">
                          {m.status || 'Planned'}
                        </span>
                      </td>
                      <td className="p-2.5 text-zinc-700 font-medium">
                        <span className="flex items-center gap-1">
                          <span className="w-2 h-2 bg-amber-500 inline-block rounded-xs"></span>
                          {m.location || 'Irving\'s Sport Goods Branch'}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono text-zinc-600">{m.date} {m.time}</td>
                      <td className="p-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-zinc-800 text-white flex items-center justify-center text-[9px] font-bold">JA</span>
                          <span className="text-zinc-700">Jack Adams</span>
                        </div>
                      </td>
                      <td className="p-2.5 text-right relative">
                        <button
                          onClick={() => setActiveDropdown(activeDropdown === m.id ? null : m.id)}
                          className="p-1 hover:bg-zinc-200 rounded text-zinc-500"
                        >
                          ▾
                        </button>
                        {activeDropdown === m.id && (
                          <div className="absolute right-2 top-8 z-30 bg-white border border-zinc-200 rounded shadow-lg py-1 w-28 text-left text-xs font-semibold">
                            <button onClick={() => { setActiveDropdown(null); showToast(`Cuộc hẹn: ${m.title}`, 'info'); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-zinc-700">🔍 Xem</button>
                            <button onClick={() => { setActiveDropdown(null); handleOpenGenericAdd('meeting', m); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-amber-700">✏️ Sửa</button>
                            <button onClick={() => { setActiveDropdown(null); handleDeleteGenericEntity(m.id, 'crm_meetings', m.title); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-rose-700">❌ Xóa</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 9. 📞 CUỘC GỌI (CALLS) */}
          {activeModule === 'calls' && (
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-semibold text-[11px]">
                    <th className="p-2.5 w-8 text-center"><input type="checkbox" className="rounded" /></th>
                    <th className="p-2.5">Tên cuộc gọi</th>
                    <th className="p-2.5">Trạng thái</th>
                    <th className="p-2.5">Khách hàng</th>
                    <th className="p-2.5">Thời gian bắt đầu</th>
                    <th className="p-2.5">Người phụ trách</th>
                    <th className="p-2.5 text-right w-12">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {calls
                    .filter((c) => c.title.toLowerCase().includes(searchTerm.toLowerCase()) || (c.customerName && c.customerName.toLowerCase().includes(searchTerm.toLowerCase())))
                    .map((c) => (
                    <tr key={c.id} className="hover:bg-zinc-50/80 transition">
                      <td className="p-2.5 text-center"><input type="checkbox" className="rounded" /></td>
                      <td className="p-2.5 font-extrabold text-zinc-900">{c.title}</td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                          {c.status || 'Planned'}
                        </span>
                      </td>
                      <td className="p-2.5 text-zinc-700 font-medium">{c.customerName || 'N/A'}</td>
                      <td className="p-2.5 font-mono text-zinc-600">{c.date}</td>
                      <td className="p-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-zinc-800 text-white flex items-center justify-center text-[9px] font-bold">JA</span>
                          <span className="text-zinc-700">{c.assignedStaff || 'Jack Adams'}</span>
                        </div>
                      </td>
                      <td className="p-2.5 text-right relative">
                        <button
                          onClick={() => setActiveDropdown(activeDropdown === c.id ? null : c.id)}
                          className="p-1 hover:bg-zinc-200 rounded text-zinc-500"
                        >
                          ▾
                        </button>
                        {activeDropdown === c.id && (
                          <div className="absolute right-2 top-8 z-30 bg-white border border-zinc-200 rounded shadow-lg py-1 w-28 text-left text-xs font-semibold">
                            <button onClick={() => { setActiveDropdown(null); showToast(`Cuộc gọi: ${c.title}`, 'info'); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-zinc-700">🔍 Xem</button>
                            <button onClick={() => { setActiveDropdown(null); handleOpenGenericAdd('call', c); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-amber-700">✏️ Sửa</button>
                            <button onClick={() => { setActiveDropdown(null); handleDeleteGenericEntity(c.id, 'crm_calls', c.title); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-rose-700">❌ Xóa</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 10. 📝 NHIỆM VỤ (TASKS) */}
          {activeModule === 'tasks' && (
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-semibold text-[11px]">
                    <th className="p-2.5 w-8 text-center"><input type="checkbox" className="rounded" /></th>
                    <th className="p-2.5">Tên</th>
                    <th className="p-2.5">Trạng thái</th>
                    <th className="p-2.5">Ưu tiên</th>
                    <th className="p-2.5">Hạn</th>
                    <th className="p-2.5">Người phụ trách</th>
                    <th className="p-2.5 text-right w-12">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {tasks
                    .filter((t) => t.title.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((t) => (
                    <tr key={t.id} className="hover:bg-zinc-50/80 transition">
                      <td className="p-2.5 text-center"><input type="checkbox" className="rounded" /></td>
                      <td className="p-2.5 font-extrabold text-zinc-900">{t.title}</td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-100 text-zinc-700">
                          {t.status}
                        </span>
                      </td>
                      <td className="p-2.5">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-bold text-white",
                            t.priority === 'Gấp' ? "bg-red-500" :
                            t.priority === 'Cao' ? "bg-amber-500" : "bg-zinc-400"
                          )}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono text-zinc-600">{t.dueDate}</td>
                      <td className="p-2.5 font-bold text-zinc-800">{t.assignedTo || 'Jack Adams'}</td>
                      <td className="p-2.5 text-right relative">
                        <button
                          onClick={() => setActiveDropdown(activeDropdown === t.id ? null : t.id)}
                          className="p-1 hover:bg-zinc-200 rounded text-zinc-500"
                        >
                          ▾
                        </button>
                        {activeDropdown === t.id && (
                          <div className="absolute right-2 top-8 z-30 bg-white border border-zinc-200 rounded shadow-lg py-1 w-28 text-left text-xs font-semibold">
                            <button onClick={() => { setActiveDropdown(null); showToast(`Nhiệm vụ: ${t.title}`, 'info'); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-zinc-700">🔍 Xem</button>
                            <button onClick={() => { setActiveDropdown(null); handleOpenGenericAdd('task', t); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-amber-700">✏️ Sửa</button>
                            <button onClick={() => { setActiveDropdown(null); handleDeleteGenericEntity(t.id, 'crm_tasks', t.title); }} className="w-full px-3 py-1 hover:bg-zinc-100 flex items-center gap-1 text-rose-700">❌ Xóa</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 11. 💼 TRƯỜNG HỢP / TIẾP NHẬN PHẢN ÁNH (FULL CRUD 17 TRƯỜNG) */}
          {activeModule === 'cases' && (
            <CSFeedbackCRUD feedbacks={feedbacks} currentUserName={currentUser?.displayName || 'CSKH'} />
          )}

          {/* 12. 📊 DANH MỤC CÁC BẢNG (MASTER CATALOGS) */}
          {activeModule === 'catalogs' && <CatalogManagementView />}

          {/* 12.5. 🗄️ QUẢN LÝ DỮ LIỆU (SEED / CLEAN / IMPORT CSV) */}
          {activeModule === 'data_management' && <DataManagementView />}

          {/* 13. 🛡️ PHÂN QUYỀN VAI TRÒ CRM */}
          {activeModule === 'permissions' && (
            <CRMPermissionsView
              currentRole={simulatedRole}
              onSimulateRoleChange={handleSimulateRoleChange}
              onShowToast={showToast}
            />
          )}

          {/* 12. 📚 HƯỚNG DẪN SỬ DỤNG (KNOWLEDGE BASE) */}
          {activeModule === 'knowledge_base' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {kbList
                .filter((kb) => kb.title.toLowerCase().includes(searchTerm.toLowerCase()) || (kb.category && kb.category.toLowerCase().includes(searchTerm.toLowerCase())))
                .map((kb) => (
                <div key={kb.id} className="bg-white p-4 rounded-none border border-zinc-200 shadow-2xs space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 font-bold text-[10px]">
                      {kb.category}
                    </span>
                    <span className="text-[10px] text-zinc-400">📅 {kb.updatedAt}</span>
                  </div>
                  <h3 className="font-black text-sm text-zinc-900">{kb.title}</h3>
                  <p className="text-zinc-700 whitespace-pre-wrap leading-relaxed line-clamp-3">{kb.content}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-[11px]">
                    <span className="text-zinc-500 font-medium">Tác giả: {kb.author || 'CSKH'}</span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleOpenGenericAdd('kb', kb)} className="px-2 py-1 hover:bg-amber-50 text-amber-700 font-bold rounded">
                        ✏️ Sửa
                      </button>
                      <button onClick={() => handleDeleteGenericEntity(kb.id, 'crm_kb', kb.title)} className="px-2 py-1 hover:bg-rose-50 text-rose-700 font-bold rounded">
                        ❌ Xóa
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
      </div>

      {/* ➕ GENERIC ADD/EDIT MODAL */}
      {showGenericModal && (
        <GenericCRMCrudModal
          type={genericModalType}
          initialData={selectedGenericData}
          onClose={() => {
            setShowGenericModal(false);
            setSelectedGenericData(null);
          }}
          onShowToast={showToast}
          currentUserName={currentUser?.displayName || 'CSKH'}
          accountsList={accounts}
        />
      )}



      {/* ➕ CASE ADD/EDIT MODAL */}
      {showAddEditModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-none max-w-xl w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-xs text-zinc-900 uppercase">
                {editingItem ? 'Sửa Trường hợp' : 'Tạo Trường hợp Mới'}
              </h3>
              <button onClick={() => setShowAddEditModal(false)} className="p-1 hover:bg-zinc-100 rounded">
                <X className="w-4 h-4 text-zinc-400" />
              </button>
            </div>

            <form onSubmit={handleSaveCase} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-zinc-700">Tên Khách hàng / Bệnh nhân *</label>
                  <input
                    type="text"
                    required
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-zinc-700">Số Điện thoại *</label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2 bg-zinc-50 border rounded outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-zinc-700">Nội dung Phản ánh / Trường hợp *</label>
                <textarea
                  rows={3}
                  required
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full p-2 bg-zinc-50 border rounded outline-none"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t">
                <Button type="button" variant="outline" onClick={() => setShowAddEditModal(false)}>
                  Hủy
                </Button>
                <Button type="submit" className="bg-zinc-900 text-white font-bold">
                  Lưu
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 👁️ DETAIL CASE MODAL */}
      {showDetailModal && viewingItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-none max-w-lg w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="font-mono text-xs text-zinc-400">Phiếu #{viewingItem.codeNumber}</span>
                <h3 className="font-extrabold text-base text-zinc-900">{viewingItem.customerName}</h3>
              </div>
              <button onClick={() => setShowDetailModal(false)} className="p-1 hover:bg-zinc-100 rounded">
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-zinc-50 rounded-none space-y-1">
                <span className="font-bold text-zinc-500 uppercase text-[10px]">Nội dung phản ánh:</span>
                <p className="font-medium text-zinc-800 whitespace-pre-wrap">{viewingItem.content}</p>
              </div>

              <div className="p-3 bg-emerald-50 rounded-none border border-emerald-100 space-y-1">
                <span className="font-bold text-emerald-800 uppercase text-[10px]">Kết quả xử lý CSKH:</span>
                <p className="font-medium text-emerald-900 whitespace-pre-wrap">
                  {viewingItem.resolutionDetail || 'Chưa cập nhật chi tiết xử lý.'}
                </p>
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2 border-t">
              <Button variant="outline" onClick={() => setShowDetailModal(false)}>
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
