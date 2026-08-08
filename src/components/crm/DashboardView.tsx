import React, { useState, useMemo } from 'react';
import {
  Building2,
  Users,
  UserCheck,
  DollarSign,
  Briefcase,
  Calendar as CalendarIcon,
  Phone,
  CheckSquare,
  Plus,
  ChevronLeft,
  ChevronRight,
  Eye,
  CheckCircle2,
  Clock,
  MessageSquare,
  ArrowUpRight,
  Filter,
  Sparkles,
  Search,
  Activity,
  X,
  FileText,
  MapPin,
  Edit2,
  Trash2,
  TrendingUp,
  PieChart as PieIcon,
  RotateCcw,
  Mail,
  FolderKanban,
  Check,
  AlertCircle,
  HelpCircle,
  FolderOpen
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as ChartTooltip,
  Legend,
  Cell,
  PieChart,
  Pie,
  LineChart,
  Line,
  AreaChart,
  Area
} from 'recharts';
import {
  CRMAccount,
  CRMContact,
  CRMLead,
  CRMOpportunity,
  CRMEmail,
  CRMMeeting,
  CRMCall,
  CRMTask,
  CRMFeedback,
  UserProfile
} from '../../types';
import { CalendarEvent } from '../EspoCalendar';
import { cn } from '../../lib/utils';
import { Button } from '../UI';

interface DashboardViewProps {
  accounts: CRMAccount[];
  contacts: CRMContact[];
  leads: CRMLead[];
  opportunities: CRMOpportunity[];
  meetings: CRMMeeting[];
  calls: CRMCall[];
  tasks: CRMTask[];
  feedbacks: CRMFeedback[];
  calendarEvents: CalendarEvent[];
  currentUser: UserProfile | null;
  onNavigateModule: (module: any) => void;
  onOpenGenericModal: (type: 'account' | 'contact' | 'lead' | 'opportunity' | 'email' | 'meeting' | 'call' | 'task' | 'kb', data?: any) => void;
  onOpenCaseDetail: (item: CRMFeedback) => void;
  onOpenCaseAdd: () => void;
  onAddCalendarEvent: (newEvent: Omit<CalendarEvent, 'id'>) => void;
  onUpdateCalendarEvent: (updatedEvent: CalendarEvent) => void;
  onDeleteCalendarEvent: (id: string) => void;
  onShowToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  accounts,
  contacts,
  leads,
  opportunities,
  meetings,
  calls,
  tasks,
  feedbacks,
  calendarEvents,
  currentUser,
  onNavigateModule,
  onOpenGenericModal,
  onOpenCaseDetail,
  onOpenCaseAdd,
  onAddCalendarEvent,
  onUpdateCalendarEvent,
  onDeleteCalendarEvent,
  onShowToast
}) => {
  // --- TABS STATE ---
  const [activeTab, setActiveTab] = useState<'homepage' | 'sales' | 'analytics' | 'sales_manager' | 'call_center' | 'projects'>('homepage');

  // --- CALENDAR DISPLAY STATE ---
  const [calendarViewMode, setCalendarViewMode] = useState<'grid' | 'compact'>('grid');
  const [currentWeekOffset, setCurrentWeekOffset] = useState<number>(0);

  // --- STREAM/ACTIVITY LOGS ---
  const [streamFilter, setStreamFilter] = useState<'all' | 'lead' | 'call' | 'case'>('all');
  const [newNoteInput, setNewNoteInput] = useState('');
  const [customStreamLogs, setCustomStreamLogs] = useState<Array<{ id: string; user: string; text: string; time: string; type: string }>>([
    {
      id: 'log-1',
      user: currentUser?.displayName || 'Jack Adams',
      text: 'Đã hoàn tất cuộc gọi tư vấn dịch vụ khám sức khỏe doanh nghiệp cho Bệnh viện VIP.',
      time: '00:00',
      type: 'call'
    }
  ]);

  const [selectedCalEvent, setSelectedCalEvent] = useState<CalendarEvent | null>(null);

  // --- LOCAL LIST FILTERS ---
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('pending');
  const [caseFilter, setCaseFilter] = useState<'all' | 'pending' | 'resolved'>('all');

  // Calculate Days for Weekly Grid (Strictly starting Sunday to match Lịch view)
  const weekDays = useMemo(() => {
    const baseDate = new Date(2026, 6, 30); // Thursday 30 July 2026
    baseDate.setDate(baseDate.getDate() + currentWeekOffset * 7);

    // Get Sunday of that week
    const day = baseDate.getDay();
    const sunday = new Date(baseDate);
    sunday.setDate(baseDate.getDate() - day);

    const days = [];
    const dayLabelsVi = ['CN 26', 'T2 27', 'T3 28', 'T4 29', 'T5 30', 'T6 31', 'T7 01'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({
        label: dayLabelsVi[i],
        dayNumber: d.getDate(),
        monthNumber: d.getMonth() + 1,
        dateStr,
        isToday: dateStr === '2026-07-30'
      });
    }
    return days;
  }, [currentWeekOffset]);

  const weekRangeText = `${weekDays[0].dayNumber}/${weekDays[0].monthNumber} - ${weekDays[6].dayNumber}/${weekDays[6].monthNumber}/${weekDays[6].dateStr.split('-')[0]}`;

  // Dynamic Activity Stream derived from actual CRM data
  const activityStream = useMemo(() => {
    const stream: any[] = [];

    feedbacks.forEach((f) => {
      stream.push({
        id: `stream-fb-${f.id}`,
        avatar: f.resolverName ? f.resolverName.substring(0, 2).toUpperCase() : 'CS',
        name: f.resolverName || 'Chuyên viên CS',
        action: 'đã tiếp nhận phản ánh',
        item: `#${f.codeNumber || ''}`,
        relation: 'liên kết với bệnh nhân',
        relationItem: f.customerName || 'N/A',
        time: f.receiveDate || 'Hôm nay',
        type: 'feedback'
      });
    });

    opportunities.forEach((o) => {
      stream.push({
        id: `stream-opp-${o.id}`,
        avatar: 'JA',
        name: o.assignedStaff || 'Jack Adams',
        action: 'đã tạo cơ hội',
        item: o.name,
        relation: 'liên kết với tài khoản',
        relationItem: o.accountName || 'N/A',
        time: o.closeDate || 'Hôm nay',
        type: 'opportunity'
      });
    });

    calls.forEach((c) => {
      stream.push({
        id: `stream-call-${c.id}`,
        avatar: 'CS',
        name: c.assignedStaff || 'Chuyên viên CSKH',
        action: 'đã tạo cuộc gọi',
        item: c.title,
        relation: 'với khách hàng',
        relationItem: c.customerName || 'N/A',
        time: c.date || 'Hôm nay',
        type: 'call'
      });
    });

    meetings.forEach((m) => {
      stream.push({
        id: `stream-meet-${m.id}`,
        avatar: 'CS',
        name: m.attendees || 'Chuyên viên CSKH',
        action: 'đã tạo cuộc hẹn',
        item: m.title,
        relation: 'tại',
        relationItem: m.location || 'Phòng họp',
        time: m.date || 'Hôm nay',
        type: 'meeting'
      });
    });

    // If still empty, add 1-2 realistic starters so it's not entirely blank
    if (stream.length === 0) {
      stream.push({
        id: 'stream-starter-1',
        avatar: 'CS',
        name: 'Chuyên viên CSKH',
        action: 'đang chờ tiếp nhận dữ liệu phản ánh',
        item: '',
        relation: '',
        relationItem: 'Hệ thống CRM',
        time: 'Bây giờ',
        type: 'system'
      });
    }

    return stream.slice(0, 10);
  }, [feedbacks, opportunities, calls, meetings]);

  // Dynamic myActivities derived from real tasks
  const myActivities = useMemo(() => {
    return tasks.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status || 'Chưa bắt đầu',
      date: t.dueDate || 'Hôm nay',
      link: t.department ? `Bộ phận: ${t.department}` : '',
      statusColor: t.status === 'Đã hoàn thành' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-zinc-100 text-zinc-700 border-zinc-200'
    }));
  }, [tasks]);

  // Dynamic myCases derived from real feedbacks (Cases)
  const myCases = useMemo(() => {
    return feedbacks.slice(0, 10).map((f) => ({
      id: f.id,
      index: String(f.codeNumber || ''),
      title: f.content ? (f.content.length > 50 ? f.content.substring(0, 50) + '...' : f.content) : 'Ý kiến phản ánh',
      type: f.patientType || 'Ngoại trú',
      status: f.status || 'Mới',
      priority: f.priority || 'Trung bình',
      customer: f.customerName || 'N/A',
      priorityColor: f.priority?.includes('1') ? 'bg-red-100 text-red-800' : f.priority?.includes('2') ? 'bg-amber-100 text-amber-800' : 'bg-zinc-100 text-zinc-700'
    }));
  }, [feedbacks]);

  // Dynamic opportunitiesList derived from real opportunities
  const opportunitiesList = useMemo(() => {
    return opportunities.map((opp) => ({
      id: opp.id,
      title: opp.name,
      stage: opp.stage || 'Khảo sát',
      amount: opp.amount || 0,
      date: opp.closeDate || 'Hôm nay',
      account: opp.accountName || 'N/A',
      stageColor: opp.stage?.includes('Chốt') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-blue-50 text-blue-700 border-blue-200'
    }));
  }, [opportunities]);

  // Dynamic leadsList derived from real leads
  const leadsList = useMemo(() => {
    return leads.map((ld) => ({
      id: ld.id,
      name: ld.name,
      status: ld.status || 'Mới',
      source: ld.source || 'Trang web',
      location: ld.email || 'N/A',
      statusColor: ld.status === 'Đã chuyển đổi' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-zinc-100 text-zinc-800 border-zinc-200'
    }));
  }, [leads]);

  // Dynamic callsList derived from real calls
  const callsList = useMemo(() => {
    return calls.map((c) => ({
      id: c.id,
      title: c.title,
      status: c.status || 'Planned',
      time: c.date || 'Hôm nay',
      account: c.customerName || 'N/A',
      agree: c.status === 'Đã hoàn thành' ? 'Đã đồng ý' : ''
    }));
  }, [calls]);

  // Dynamic projectsList derived from tasks departments
  const projectsList = useMemo(() => {
    const projectsSet = new Set<string>();
    tasks.forEach(t => {
      if (t.department) projectsSet.add(t.department);
    });
    opportunities.forEach(o => {
      if (o.accountName) projectsSet.add(o.accountName);
    });
    
    const list = Array.from(projectsSet);
    if (list.length === 0 && (tasks.length > 0 || opportunities.length > 0)) {
      list.push('Dự án Chăm sóc Khách hàng');
    }
    
    return list.map((title, idx) => ({
      id: `proj-${idx}`,
      title,
      status: 'Đang hoạt động'
    }));
  }, [tasks, opportunities]);

  // Dynamic triageTasks derived from important tasks
  const triageTasks = useMemo(() => {
    return tasks.filter(t => t.priority === 'Gấp' || t.priority === 'Cao').map(t => ({
      id: `triage-${t.id}`,
      title: t.title,
      project: t.department || 'Dự án chung'
    }));
  }, [tasks]);

  // Dynamic workTasks derived from tasks
  const workTasks = useMemo(() => {
    return tasks.map(t => ({
      id: `wt-${t.id}`,
      title: t.title,
      status: t.status || 'Chưa bắt đầu',
      timeline: t.dueDate ? `Hạn: ${t.dueDate}` : '',
      project: t.department || 'Chính'
    }));
  }, [tasks]);

  // RECHARTS CHART DATA BINDINGS & SYNCS
  const revenueChartData = useMemo(() => {
    const months = ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'];
    const currentYear = new Date().getFullYear();
    const dataMap: Record<string, number> = {};
    
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const label = `${months[d.getMonth()]} ${d.getFullYear()}`;
      dataMap[label] = 0;
    }

    opportunities.forEach(opp => {
      const amount = typeof opp.amount === 'number' ? opp.amount : parseFloat(String(opp.amount || '0')) || 0;
      let date = new Date();
      if (opp.createdAt) {
        date = opp.createdAt.toDate ? opp.createdAt.toDate() : new Date(opp.createdAt);
      } else if (opp.closeDate) {
        date = new Date(opp.closeDate);
      }
      
      if (!isNaN(date.getTime())) {
        const label = `${months[date.getMonth()]} ${date.getFullYear()}`;
        if (dataMap[label] !== undefined) {
          dataMap[label] += amount;
        } else {
          if (date.getFullYear() === currentYear) {
            dataMap[label] = (dataMap[label] || 0) + amount;
          }
        }
      }
    });

    return Object.keys(dataMap).map(key => ({
      name: key,
      value: dataMap[key]
    }));
  }, [opportunities]);

  const leadSourcePieData = useMemo(() => {
    const sourceMap: Record<string, number> = {};
    leads.forEach(l => {
      const src = l.source || 'Khác';
      sourceMap[src] = (sourceMap[src] || 0) + 1;
    });

    const colors = ['#70b166', '#6292d6', '#4485bf', '#325e8a', '#f3c159', '#d87575', '#a78bfa', '#ec4899'];
    const keys = Object.keys(sourceMap);
    if (keys.length === 0) {
      return [{ name: 'Không có dữ liệu', value: 1, color: '#e4e4e7' }];
    }
    return keys.map((key, idx) => ({
      name: key,
      value: sourceMap[key],
      color: colors[idx % colors.length]
    }));
  }, [leads]);

  const opportunitiesByUserChartData = useMemo(() => {
    const userMap: Record<string, { Amount: number; Count: number }> = {};
    opportunities.forEach(opp => {
      const user = opp.assignedStaff || '-Trống-';
      const amount = typeof opp.amount === 'number' ? opp.amount : parseFloat(String(opp.amount || '0')) || 0;
      if (!userMap[user]) {
        userMap[user] = { Amount: 0, Count: 0 };
      }
      userMap[user].Amount += amount;
      userMap[user].Count += 1;
    });

    const keys = Object.keys(userMap);
    if (keys.length === 0) {
      return [{ name: '-Trống-', Amount: 0, Count: 0 }];
    }
    return keys.map(key => ({
      name: key,
      Amount: userMap[key].Amount,
      Count: userMap[key].Count
    }));
  }, [opportunities]);

  const opportunitiesByStageChartData = useMemo(() => {
    const stageMap: Record<string, number> = {};
    opportunities.forEach(opp => {
      const stage = opp.stage || 'Khác';
      const amount = typeof opp.amount === 'number' ? opp.amount : parseFloat(String(opp.amount || '0')) || 0;
      stageMap[stage] = (stageMap[stage] || 0) + amount;
    });

    const keys = Object.keys(stageMap);
    if (keys.length === 0) {
      return [{ name: 'Chưa có cơ hội', value: 0 }];
    }
    return keys.map(key => ({
      name: key,
      value: stageMap[key]
    }));
  }, [opportunities]);

  const leadsConvertedChartData = useMemo(() => {
    const statusMap: Record<string, number> = {};
    leads.forEach(l => {
      const st = l.status || 'Mới';
      statusMap[st] = (statusMap[st] || 0) + 1;
    });

    const keys = Object.keys(statusMap);
    if (keys.length === 0) {
      return [{ name: 'Trống', value: 0 }];
    }
    return keys.map(key => ({
      name: key,
      value: statusMap[key]
    }));
  }, [leads]);

  const revenueByMonthUserChartData = useMemo(() => {
    const months = ['Th12 2025', 'Th1 2026', 'Th2 2026', 'Th3 2026', 'Th4 2026', 'Th5 2026', 'Th6 2026', 'Th7 2026'];
    const monthMap: Record<string, Record<string, number>> = {};
    
    months.forEach(m => {
      monthMap[m] = {};
    });

    opportunities.forEach(opp => {
      const user = opp.assignedStaff || 'Khác';
      const amount = typeof opp.amount === 'number' ? opp.amount : parseFloat(String(opp.amount || '0')) || 0;
      
      let date = new Date();
      if (opp.createdAt) {
        date = opp.createdAt.toDate ? opp.createdAt.toDate() : new Date(opp.createdAt);
      }
      
      if (!isNaN(date.getTime())) {
        const monthLabel = `Th${date.getMonth() + 1} ${date.getFullYear()}`;
        if (monthMap[monthLabel]) {
          monthMap[monthLabel][user] = (monthMap[monthLabel][user] || 0) + amount;
        } else {
          monthMap[monthLabel] = { [user]: amount };
        }
      }
    });

    return Object.keys(monthMap).map(m => {
      return {
        name: m,
        ...monthMap[m]
      };
    });
  }, [opportunities]);

  const callsByStatusChartData = useMemo(() => {
    const statusMap: Record<string, number> = {};
    calls.forEach(c => {
      const st = c.status || 'Lên lịch';
      statusMap[st] = (statusMap[st] || 0) + 1;
    });

    const keys = Object.keys(statusMap);
    if (keys.length === 0) {
      return [{ name: 'Trống', value: 0 }];
    }
    return keys.map(key => ({
      name: key,
      value: statusMap[key]
    }));
  }, [calls]);

  const callsByMonthChartData = useMemo(() => {
    const months = ['Th1 2026', 'Th2 2026', 'Th3 2026', 'Th4 2026', 'Th5 2026', 'Th6 2026', 'Th7 2026'];
    const dataMap: Record<string, number> = {};
    
    months.forEach(m => {
      dataMap[m] = 0;
    });

    calls.forEach(c => {
      let date = new Date();
      if (c.createdAt) {
        date = c.createdAt.toDate ? c.createdAt.toDate() : new Date(c.createdAt);
      } else if (c.date) {
        date = new Date(c.date);
      }
      
      if (!isNaN(date.getTime())) {
        const label = `Th${date.getMonth() + 1} ${date.getFullYear()}`;
        if (dataMap[label] !== undefined) {
          dataMap[label] += 1;
        } else {
          dataMap[label] = 1;
        }
      }
    });

    return Object.keys(dataMap).map(key => ({
      name: key,
      value: dataMap[key]
    }));
  }, [calls]);

  const callsByUserAccountChartData = useMemo(() => {
    const dataMap: Record<string, Record<string, number>> = {};
    
    calls.forEach(c => {
      const accountName = c.parentName || '-Trống-';
      const user = c.assignedStaff || 'Khác';
      
      if (!dataMap[accountName]) {
        dataMap[accountName] = {};
      }
      dataMap[accountName][user] = (dataMap[accountName][user] || 0) + 1;
    });

    const keys = Object.keys(dataMap);
    if (keys.length === 0) {
      return [{ name: '-Trống-', 'Không có': 0 }];
    }
    return keys.slice(0, 10).map(k => {
      return {
        name: k,
        ...dataMap[k]
      };
    });
  }, [calls]);

  const handleAddStreamNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteInput.trim()) return;
    const item = {
      id: `stream-${Date.now()}`,
      user: currentUser?.displayName || 'Jack Adams',
      text: newNoteInput,
      time: '00:00',
      type: 'note'
    };
    setCustomStreamLogs([item, ...customStreamLogs]);
    setNewNoteInput('');
    onShowToast('Đã đăng ghi chú vào Luồng hoạt động', 'success');
  };

  const getEventBadgeClass = (type: CalendarEvent['type']) => {
    switch (type) {
      case 'task':
        return 'bg-[#70b166] hover:bg-[#629f59] text-white border-[#5ea254]';
      case 'call':
        return 'bg-[#d87575] hover:bg-[#c66565] text-white border-[#c36363]';
      case 'meeting':
        return 'bg-[#6292d6] hover:bg-[#5282c6] text-white border-[#5280c4]';
      default:
        return 'bg-zinc-700 text-white border-zinc-800';
    }
  };

  const getEventBorderColor = (type: CalendarEvent['type']) => {
    switch (type) {
      case 'task':
        return 'border-[#5ea254]';
      case 'call':
        return 'border-[#c36363]';
      case 'meeting':
        return 'border-[#5280c4]';
      default:
        return 'border-zinc-800';
    }
  };

  const hourlySlots = [
    '00:00', '01:00', '02:00', '03:00', '04:00'
  ];

  return (
    <div className="space-y-4">
      {/* 🚀 TOP NAVIGATION TABS (EspoCRM Style) */}
      <div className="flex flex-wrap items-center justify-between bg-white border border-zinc-200 rounded-none p-2 gap-3 shadow-2xs">
        <div className="flex items-center gap-1.5 pl-1">
          <Activity className="w-5 h-5 text-amber-600 animate-pulse" />
          <span className="font-extrabold text-sm text-zinc-800">Dashboard</span>
        </div>

        {/* TABS SELECTOR */}
        <div className="flex items-center flex-wrap gap-1 text-xs">
          <button
            onClick={() => setActiveTab('homepage')}
            className={cn(
              "px-3 py-1.5 font-bold transition rounded cursor-pointer",
              activeTab === 'homepage'
                ? "bg-zinc-900 text-white shadow-3xs"
                : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            Trang chủ
          </button>
          <button
            onClick={() => setActiveTab('sales')}
            className={cn(
              "px-3 py-1.5 font-bold transition rounded cursor-pointer",
              activeTab === 'sales'
                ? "bg-zinc-900 text-white shadow-3xs"
                : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            Doanh số
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={cn(
              "px-3 py-1.5 font-bold transition rounded cursor-pointer",
              activeTab === 'analytics'
                ? "bg-zinc-900 text-white shadow-3xs"
                : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            Phân tích
          </button>
          <button
            onClick={() => setActiveTab('sales_manager')}
            className={cn(
              "px-3 py-1.5 font-bold transition rounded cursor-pointer",
              activeTab === 'sales_manager'
                ? "bg-zinc-900 text-white shadow-3xs"
                : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            Quản lý kinh doanh
          </button>
          <button
            onClick={() => setActiveTab('call_center')}
            className={cn(
              "px-3 py-1.5 font-bold transition rounded cursor-pointer",
              activeTab === 'call_center'
                ? "bg-zinc-900 text-white shadow-3xs"
                : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            Tổng đài
          </button>
          <button
            onClick={() => setActiveTab('projects')}
            className={cn(
              "px-3 py-1.5 font-bold transition rounded cursor-pointer",
              activeTab === 'projects'
                ? "bg-zinc-900 text-white shadow-3xs"
                : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            Dự án
          </button>
        </div>
      </div>

      {/* ========================================== */}
      {/* 🏠 TAB 1: HOMEPAGE                         */}
      {/* ========================================== */}
      {activeTab === 'homepage' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* LEFT COLUMN */}
          <div className="space-y-4">
            {/* Luồng (Activity Feed) */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-zinc-700" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Luồng</h3>
                </div>
                <div className="flex items-center gap-1 text-[11px] font-bold text-zinc-500">
                  <button onClick={() => setStreamFilter('all')} className={cn("px-2 py-0.5 rounded cursor-pointer", streamFilter === 'all' ? "bg-zinc-900 text-white" : "hover:bg-zinc-100")}>Tất cả</button>
                  <button onClick={() => setStreamFilter('lead')} className={cn("px-2 py-0.5 rounded cursor-pointer", streamFilter === 'lead' ? "bg-zinc-900 text-white" : "hover:bg-zinc-100")}>Chỉ dẫn</button>
                  <button onClick={() => setStreamFilter('call')} className={cn("px-2 py-0.5 rounded cursor-pointer", streamFilter === 'call' ? "bg-zinc-900 text-white" : "hover:bg-zinc-100")}>Cuộc gọi</button>
                </div>
              </div>

              {/* Note creator */}
              <form onSubmit={handleAddStreamNote} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ghi nhận lưu ý hoặc thảo luận nhanh..."
                  value={newNoteInput}
                  onChange={(e) => setNewNoteInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded text-xs outline-none focus:bg-white focus:border-zinc-400"
                />
                <Button type="submit" size="sm" className="bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold shrink-0">
                  Gửi
                </Button>
              </form>

              {/* Feed items */}
              <div className="space-y-2 max-h-[380px] overflow-y-auto custom-scrollbar pr-1">
                {/* User posted notes */}
                {customStreamLogs.map((log) => (
                  <div key={log.id} className="p-3 bg-amber-50/40 rounded border border-amber-200 space-y-1 text-xs">
                    <div className="flex items-center justify-between font-bold text-zinc-900">
                      <div className="flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-zinc-800 text-white flex items-center justify-center text-[9px] font-extrabold">JA</span>
                        <span>{log.user}</span>
                      </div>
                      <span className="text-[10px] text-zinc-400 font-mono font-normal">{log.time}</span>
                    </div>
                    <p className="text-zinc-700 pl-6.5 font-medium leading-relaxed">{log.text}</p>
                  </div>
                ))}

                {/* Simulated EspoCRM activity stream items */}
                {activityStream.map((act) => (
                  <div key={act.id} className="p-3 bg-zinc-50 hover:bg-zinc-100/50 rounded border border-zinc-200 text-xs flex items-start gap-2.5 transition">
                    <span className="w-5 h-5 shrink-0 rounded-full bg-zinc-400 text-white flex items-center justify-center text-[9px] font-extrabold">
                      {act.avatar}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-zinc-600 font-medium">
                        <span className="font-extrabold text-zinc-800">{act.name}</span> {act.action}{' '}
                        {act.item && <span className="font-black text-zinc-900">{act.item}</span>}{' '}
                        {act.relation && <span>{act.relation}</span>}{' '}
                        {act.relationItem && <span className="text-amber-600 font-bold">■ {act.relationItem}</span>}
                      </p>
                      <span className="text-[10px] text-zinc-400 font-mono font-medium block mt-1">{act.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
 
            {/* My Activities (Nhiệm vụ của tôi) */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-zinc-700" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Nhiệm vụ của tôi</h3>
                </div>
                <button
                  onClick={() => onOpenGenericModal('task')}
                  className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-[10px] rounded"
                >
                  + Thêm
                </button>
              </div>
 
              <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                {myActivities.map((act) => (
                  <div key={act.id} className="p-2.5 bg-zinc-50 hover:bg-zinc-100/60 rounded border border-zinc-200 flex items-start justify-between gap-2 text-xs transition">
                    <div className="space-y-1">
                      <p className="font-extrabold text-zinc-900">{act.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-zinc-500 font-bold">
                        <span className={cn("px-1.5 py-0.2 rounded border border-zinc-200", act.statusColor)}>{act.status}</span>
                        <span>{act.date}</span>
                        {act.link && <span className="text-amber-700 font-bold">■ {act.link}</span>}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 self-center" />
                  </div>
                ))}
              </div>
            </div>
          </div>
 
          {/* RIGHT COLUMN */}
          <div className="space-y-4">
            {/* Calendar Week Grid */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <CalendarIcon className="w-4 h-4 text-zinc-700" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Lịch tuần</h3>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <button onClick={() => setCurrentWeekOffset(prev => prev - 1)} className="p-1 border border-zinc-200 rounded hover:bg-zinc-50"><ChevronLeft className="w-3 h-3" /></button>
                  <span className="font-mono font-bold bg-zinc-100 px-2 py-0.5 rounded text-[10px] border border-zinc-200">{weekRangeText}</span>
                  <button onClick={() => setCurrentWeekOffset(prev => prev + 1)} className="p-1 border border-zinc-200 rounded hover:bg-zinc-50"><ChevronRight className="w-3 h-3" /></button>
                </div>
              </div>
 
              {/* Weekly Hourly Grid */}
              <div className="border border-zinc-200 rounded overflow-hidden text-xs bg-white">
                <div className="grid grid-cols-[50px_repeat(7,1fr)] bg-zinc-50 border-b border-zinc-200 text-center text-[8px] font-extrabold text-zinc-600 divide-x divide-zinc-200 py-1">
                  <div className="text-zinc-400 flex items-center justify-center font-mono">Giờ</div>
                  {weekDays.map((wd, i) => (
                    <div key={i} className={cn("flex flex-col items-center justify-center py-0.5", wd.isToday && "bg-amber-100/60 font-black")}>
                      <span>{wd.label.split(' ')[0]}</span>
                      <span className={cn("px-1 rounded text-[10px]", wd.isToday ? "bg-amber-500 text-white font-bold" : "text-zinc-800")}>{wd.dayNumber}</span>
                    </div>
                  ))}
                </div>
 
                <div className="max-h-[220px] overflow-y-auto custom-scrollbar divide-y divide-zinc-100">
                  {hourlySlots.map((timeSlot) => (
                    <div key={timeSlot} className="grid grid-cols-[50px_repeat(7,1fr)] min-h-[44px] divide-x divide-zinc-100 hover:bg-zinc-50/10">
                      <div className="p-1 font-mono text-[9px] text-zinc-400 bg-zinc-50/50 flex items-center justify-center font-bold">
                        {timeSlot}
                      </div>
 
                      {weekDays.map((wd, i) => {
                        // Filter matching dynamic calendar events for this date and hour
                        const dayEvents = calendarEvents.filter((e) => {
                          if (e.date !== wd.dateStr) return false;
                          if (e.isAllDay) {
                            return timeSlot === '00:00';
                          }
                          const hour = parseInt((e.startTime || '00:00').split(':')[0], 10) || 0;
                          const slotHour = parseInt(timeSlot.split(':')[0], 10);
                          if (hour === slotHour) return true;
                          // Fallback: if event hour is outside our slot range (i.e. > 4), put it in the 00:00 slot to ensure visibility
                          if (hour > 4 && slotHour === 0) return true;
                          return false;
                        });
 
                        return (
                           <div key={i} className={cn("p-0.5 space-y-0.5 relative group min-h-[44px]", wd.isToday && "bg-amber-50/10")}>
                            {dayEvents.map((e) => (
                              <div
                                key={e.id}
                                onClick={() => setSelectedCalEvent(e)}
                                className={cn(
                                  "w-full text-left p-1 rounded text-[8px] font-bold leading-none border truncate cursor-pointer transition-all hover:scale-102 hover:shadow-xs",
                                  e.type === 'meeting'
                                    ? "bg-purple-100 text-purple-800 border-purple-200"
                                    : e.type === 'call'
                                    ? "bg-blue-100 text-blue-800 border-blue-200"
                                    : "bg-teal-100 text-teal-800 border-teal-200"
                                )}
                                title={`${e.title} (${e.startTime || 'Cả ngày'})`}
                              >
                                {e.title}
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
 
            {/* My Cases (Danh sách phản ánh của tôi) */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-zinc-700" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Phản ánh của tôi</h3>
                </div>
                <button
                  onClick={onOpenCaseAdd}
                  className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-[10px] rounded"
                >
                  + Thêm phản ánh
                </button>
              </div>
 
              <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                {myCases.map((c) => (
                  <div key={c.id} className="p-2.5 bg-zinc-50 hover:bg-zinc-100/60 rounded border border-zinc-200 flex items-start justify-between gap-3 text-xs transition">
                    <div className="space-y-1">
                      <p className="font-extrabold text-zinc-900">
                        <span className="text-zinc-500 font-mono mr-1.5">{c.index}</span> {c.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-zinc-500">
                        <span className="px-1.5 py-0.2 bg-orange-50 text-amber-700 border border-amber-200 rounded">{c.status}</span>
                        <span className={cn("px-1.5 py-0.2 rounded border", c.priorityColor)}>{c.priority}</span>
                        <span className="text-amber-700 font-bold">■ {c.customer}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 self-center" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 📈 TAB 2: SALES                            */}
      {/* ========================================== */}
      {activeTab === 'sales' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* LEFT COLUMN */}
          <div className="space-y-4">
            {/* Revenue by month Bar Chart */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 flex flex-col justify-between min-h-[320px]">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2 mb-3">
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Doanh thu theo tháng</h3>
                </div>
                <span className="text-xl font-black text-emerald-600 font-mono">$72.9k</span>
              </div>

              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueChartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 9, fontWeight: 'bold', fill: '#4b5563' }} />
                    <YAxis tick={{ fontSize: 9, fill: '#4b5563' }} width={35} />
                    <ChartTooltip contentStyle={{ fontSize: 11, backgroundColor: '#ffffff', borderRadius: 4, border: '1px solid #e4e4e7' }} />
                    <Bar dataKey="value" fill="#70b166" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* My Opportunities list */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Cơ hội của tôi</h3>
                </div>
                <button
                  onClick={() => onOpenGenericModal('opportunity')}
                  className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-[10px] rounded"
                >
                  + Thêm cơ hội
                </button>
              </div>

              <div className="space-y-2 max-h-[350px] overflow-y-auto custom-scrollbar">
                {opportunitiesList.map((opp) => (
                  <div key={opp.id} className="p-2.5 bg-zinc-50 hover:bg-zinc-100/60 rounded border border-zinc-200 flex items-start justify-between gap-3 text-xs transition">
                    <div className="space-y-1">
                      <p className="font-extrabold text-zinc-900">{opp.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-zinc-500">
                        <span className={cn("px-1.5 py-0.2 rounded border", opp.stageColor)}>{opp.stage}</span>
                        <span className="text-zinc-800">${opp.amount.toLocaleString('en-US')}</span>
                        <span>{opp.date}</span>
                        <span className="text-amber-700 font-bold">■ {opp.account}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 self-center" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-4">
            {/* Opportunities by Lead Source Pie Chart */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 flex flex-col justify-between min-h-[320px]">
              <div className="border-b border-zinc-200 pb-2 mb-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <PieIcon className="w-4 h-4 text-zinc-700" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Cơ hội theo nguồn khách hàng</h3>
                </div>
              </div>

              <div className="grid grid-cols-5 items-center gap-2">
                <div className="col-span-3 h-52 relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={leadSourcePieData}
                        innerRadius={50}
                        outerRadius={75}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {leadSourcePieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <ChartTooltip contentStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] font-bold text-zinc-400">Tổng số</span>
                    <span className="text-base font-black text-zinc-800">100%</span>
                  </div>
                </div>

                <div className="col-span-2 space-y-1">
                  {leadSourcePieData.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[9px] font-bold text-zinc-600">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="truncate flex-1">{item.name}</span>
                      <span className="font-mono">{item.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* My Leads list */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-zinc-700" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Chỉ dẫn của tôi</h3>
                </div>
                <button
                  onClick={() => onOpenGenericModal('lead')}
                  className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-[10px] rounded"
                >
                  + Thêm chỉ dẫn
                </button>
              </div>

              <div className="space-y-2 max-h-[350px] overflow-y-auto custom-scrollbar">
                {leadsList.map((ld) => (
                  <div key={ld.id} className="p-2.5 bg-zinc-50 hover:bg-zinc-100/60 rounded border border-zinc-200 flex items-start justify-between gap-3 text-xs transition">
                    <div className="space-y-1">
                      <p className="font-extrabold text-zinc-900">{ld.name}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-zinc-500">
                        <span className={cn("px-1.5 py-0.2 rounded border", ld.statusColor)}>{ld.status}</span>
                        <span>Nguồn: {ld.source}</span>
                        <span>Địa điểm: {ld.location}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 self-center" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 📊 TAB 3: ANALYTICS                        */}
      {/* ========================================== */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Opportunities by User Bar Chart */}
          <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[300px]">
            <div className="border-b border-zinc-200 pb-2 mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Cơ hội theo nhân viên</h3>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={opportunitiesByUserChartData}>
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#4b5563', fontWeight: 'bold' }} />
                  <YAxis tick={{ fontSize: 9, fill: '#4b5563' }} width={35} />
                  <ChartTooltip contentStyle={{ fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 10, fontWeight: 'bold' }} />
                  <Bar dataKey="Amount" fill="#e4b150" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Count" fill="#588ab4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Sales Pipeline Funnel Design */}
          <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[300px] flex flex-col justify-between">
            <div className="border-b border-zinc-200 pb-2 mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Phễu kinh doanh</h3>
            </div>

            {/* Custom high fidelity trapezoid pipeline funnel to perfectly look like EspoCRM screenshot */}
            <div className="flex-1 flex flex-col justify-center items-center space-y-1.5 py-4 max-w-sm mx-auto w-full">
              {/* Funnel Stage 1 */}
              <div className="w-full h-8 bg-[#6292d6] text-white flex items-center justify-between px-3 text-[10px] font-black rounded-none shadow-3xs" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 93% 100%, 7% 100%)' }}>
                <span className="pl-6 font-bold uppercase">Khảo sát</span>
                <span className="pr-6 font-mono font-black">22%</span>
              </div>
              {/* Funnel Stage 2 */}
              <div className="w-[86%] h-8 bg-[#325e8a] text-white flex items-center justify-between px-3 text-[10px] font-black rounded-none shadow-3xs" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 92% 100%, 8% 100%)' }}>
                <span className="pl-5 font-bold uppercase">Trình độ chuyên môn</span>
                <span className="pr-5 font-mono font-black">20%</span>
              </div>
              {/* Funnel Stage 3 */}
              <div className="w-[72%] h-8 bg-[#f3c159] text-zinc-900 flex items-center justify-between px-3 text-[10px] font-black rounded-none shadow-3xs" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 91% 100%, 9% 100%)' }}>
                <span className="pl-4 font-black uppercase">Giá đưa ra</span>
                <span className="pr-4 font-mono font-black">16%</span>
              </div>
              {/* Funnel Stage 4 */}
              <div className="w-[58%] h-8 bg-[#d87575] text-white flex items-center justify-between px-3 text-[10px] font-black rounded-none shadow-3xs" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 90% 100%, 10% 100%)' }}>
                <span className="pl-3 font-bold uppercase">Đàm phán</span>
                <span className="pr-3 font-mono font-black">32%</span>
              </div>
              {/* Funnel Stage 5 */}
              <div className="w-[44%] h-8 bg-[#70b166] text-white flex items-center justify-between px-3 text-[10px] font-black rounded-none shadow-3xs" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' }}>
                <span className="pl-2 font-bold uppercase">Chốt đơn</span>
                <span className="pr-2 font-mono font-black">6%</span>
              </div>
            </div>

            {/* Custom legend */}
            <div className="flex justify-center gap-3 text-[9px] font-bold text-zinc-500 pt-2 flex-wrap">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-[#6292d6] rounded-xs" /> Khảo sát</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-[#325e8a] rounded-xs" /> Trình độ chuyên</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-[#f3c159] rounded-xs" /> Giá đưa ra</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-[#d87575] rounded-xs" /> Đàm phán</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-[#70b166] rounded-xs" /> Chốt đơn</span>
            </div>
          </div>

          {/* Opportunities by Stage Horizontal Bar Chart */}
          <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[300px]">
            <div className="border-b border-zinc-200 pb-2 mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Cơ hội theo giai đoạn</h3>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={opportunitiesByStageChartData} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 9 }} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 9, fill: '#4b5563', fontWeight: 'bold' }} width={80} />
                  <ChartTooltip contentStyle={{ fontSize: 11 }} />
                  <Bar dataKey="value" fill="#588ab4" radius={[0, 4, 4, 0]}>
                    {opportunitiesByStageChartData.map((entry, index) => {
                      const colors = ['#6292d6', '#325e8a', '#f3c159', '#d87575'];
                      return <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Opportunities by Lead Source Pie (Analytics page duplicates) */}
          <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[300px]">
            <div className="border-b border-zinc-200 pb-2 mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Cơ hội theo nguồn khách hàng</h3>
            </div>
            <div className="h-52 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={leadSourcePieData}
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {leadSourcePieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <ChartTooltip contentStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] font-bold text-zinc-400">Tổng số</span>
                <span className="text-base font-black text-zinc-800">100%</span>
              </div>
            </div>
            <div className="flex justify-center flex-wrap gap-2 text-[9px] font-bold pt-2 text-zinc-500">
              {leadSourcePieData.map((item, idx) => (
                <span key={idx} className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name} ({item.value}%)
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 👔 TAB 4: SALES MANAGER                    */}
      {/* ========================================== */}
      {activeTab === 'sales_manager' && (
        <div className="space-y-4">
          {/* TOP METRIC BLOCKS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-2xs text-center space-y-1">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Số cuộc gọi hôm nay</span>
              <span className="text-4xl font-black text-[#588ab4] font-mono block">4</span>
            </div>
            <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-2xs text-center space-y-1">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Email gửi trong 7 ngày</span>
              <span className="text-4xl font-black text-[#588ab4] font-mono block">8</span>
            </div>
            <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-2xs text-center space-y-1">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Nhiệm vụ đã hoàn thành</span>
              <span className="text-4xl font-black text-emerald-600 font-mono block">12</span>
            </div>
            <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-2xs text-center space-y-1">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Cơ hội đang hoạt động</span>
              <span className="text-4xl font-black text-amber-500 font-mono block">$72.9k</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Leads converted */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[300px]">
              <div className="border-b border-zinc-200 pb-2 mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Chỉ dẫn đã chuyển đổi</h3>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={leadsConvertedChartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#4b5563', fontWeight: 'bold' }} />
                    <YAxis tick={{ fontSize: 9 }} width={25} />
                    <ChartTooltip contentStyle={{ fontSize: 11 }} />
                    <Bar dataKey="value" fill="#70b166" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Revenue by month and user Multi-Line Chart */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[300px]">
              <div className="border-b border-zinc-200 pb-2 mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Doanh thu theo tháng và nhân viên</h3>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revenueByMonthUserChartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#4b5563', fontWeight: 'bold' }} />
                    <YAxis tick={{ fontSize: 9 }} width={35} />
                    <ChartTooltip contentStyle={{ fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 9, fontWeight: 'bold' }} />
                    <Line type="monotone" dataKey="Adam Powers" stroke="#5282c6" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Ben Smith" stroke="#e4b150" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Cathy Bush" stroke="#d87575" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Emily Shelter" stroke="#70b166" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Jack Adams" stroke="#325e8a" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* My Opportunities List */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide border-b pb-2">Cơ hội của tôi</h3>
              <div className="space-y-2 max-h-[250px] overflow-y-auto custom-scrollbar">
                {opportunitiesList.map((opp) => (
                  <div key={opp.id} className="p-2.5 bg-zinc-50 rounded border border-zinc-200 flex items-center justify-between text-xs hover:bg-zinc-100/50 transition">
                    <div>
                      <p className="font-extrabold text-zinc-900">{opp.title}</p>
                      <p className="text-[10px] text-zinc-500 font-bold font-mono mt-0.5">{opp.account} | Hạn: {opp.date}</p>
                    </div>
                    <span className="font-extrabold text-emerald-700">${opp.amount.toLocaleString('en-US')}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* My Leads with full email and phone fields */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide border-b pb-2">Chỉ dẫn của tôi</h3>
              <div className="space-y-2 max-h-[250px] overflow-y-auto custom-scrollbar text-xs">
                {leadsList.slice(0, 3).map((ld) => (
                  <div key={ld.id} className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-1 hover:bg-zinc-100/50 transition">
                    <div className="flex items-center justify-between font-extrabold text-zinc-900">
                      <span>{ld.name}</span>
                      <span className={cn("px-1.5 py-0.2 rounded border text-[10px] font-bold", ld.statusColor)}>{ld.status}</span>
                    </div>
                    <p className="text-[10px] text-zinc-500 font-mono font-bold">{ld.location}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* ☎️ TAB 5: CALL CENTER                       */}
      {/* ========================================== */}
      {activeTab === 'call_center' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* LEFT COLUMN */}
          <div className="space-y-4">
            {/* My Calls list */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-rose-500" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Cuộc gọi của tôi</h3>
                </div>
                <button
                  onClick={() => onOpenGenericModal('call')}
                  className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-[10px] rounded"
                >
                  + Lên lịch gọi
                </button>
              </div>

              <div className="space-y-2.5 max-h-[300px] overflow-y-auto custom-scrollbar pr-1">
                {callsList.map((call) => (
                  <div key={call.id} className="p-3 bg-zinc-50 hover:bg-zinc-100/60 rounded border border-zinc-200 flex items-start justify-between gap-3 text-xs transition">
                    <div className="space-y-1">
                      <p className="font-extrabold text-zinc-900">{call.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-zinc-500">
                        <span className="px-1.5 py-0.2 bg-zinc-100 text-zinc-700 border border-zinc-200 rounded">{call.status}</span>
                        <span>{call.time}</span>
                        {call.account && <span className="text-amber-700 font-bold">■ {call.account}</span>}
                        {call.agree && <span className="text-emerald-700 font-black">{call.agree}</span>}
                      </div>
                    </div>
                    <Phone className="w-4 h-4 text-zinc-400 self-center" />
                  </div>
                ))}
              </div>
            </div>

            {/* Luồng Activity (Duplicated standard stream for call center) */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide border-b pb-2">Luồng</h3>
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto custom-scrollbar">
                {activityStream.map((act) => (
                  <div key={act.id} className="p-2.5 bg-zinc-50 rounded border border-zinc-200 text-xs">
                    <p className="text-zinc-600 font-medium">
                      <span className="font-extrabold text-zinc-800">{act.name}</span> {act.action}{' '}
                      {act.item && <span className="font-black text-zinc-900">{act.item}</span>}{' '}
                      {act.relation && <span>{act.relation}</span>}{' '}
                      {act.relationItem && <span className="text-amber-600 font-bold">■ {act.relationItem}</span>}
                    </p>
                    <span className="text-[9px] text-zinc-400 font-mono font-bold block mt-1">{act.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-4">
            {/* Top Call center Metrics */}
            <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-2xs text-center space-y-1 min-h-[110px] flex flex-col justify-center">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Số cuộc gọi hôm nay</span>
              <span className="text-4xl font-black text-[#588ab4] font-mono block">4</span>
            </div>

            {/* Calls by status Horizontal Bar Chart */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[220px]">
              <div className="border-b border-zinc-200 pb-2 mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Cuộc gọi theo trạng thái</h3>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={callsByStatusChartData} layout="vertical">
                    <XAxis type="number" tick={{ fontSize: 9 }} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 9, fill: '#4b5563', fontWeight: 'bold' }} width={60} />
                    <ChartTooltip contentStyle={{ fontSize: 11 }} />
                    <Bar dataKey="value" fill="#b09ad1" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Calls by month Line Chart */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[220px]">
              <div className="border-b border-zinc-200 pb-2 mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Cuộc gọi theo tháng</h3>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={callsByMonthChartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#4b5563', fontWeight: 'bold' }} />
                    <YAxis tick={{ fontSize: 9 }} width={20} />
                    <ChartTooltip contentStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="value" stroke="#5282c6" fill="#bfdbfe" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Calls by account and user stacked bar chart */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 min-h-[260px]">
              <div className="border-b border-zinc-200 pb-2 mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-zinc-900">Cuộc gọi theo tài khoản và nhân viên</h3>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={callsByUserAccountChartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 8, fill: '#4b5563', fontWeight: 'bold' }} />
                    <YAxis tick={{ fontSize: 9 }} width={20} />
                    <ChartTooltip contentStyle={{ fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 9, fontWeight: 'bold' }} />
                    <Bar dataKey="Jack Adams" stackId="a" fill="#5282c6" />
                    <Bar dataKey="Ben Smith" stackId="a" fill="#e4b150" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 📂 TAB 6: PROJECTS                         */}
      {/* ========================================== */}
      {activeTab === 'projects' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* LEFT COLUMN */}
          <div className="space-y-4">
            {/* Projects list */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4 text-zinc-700" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Dự án</h3>
                </div>
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                {projectsList.map((p) => (
                  <div key={p.id} className="p-3 bg-zinc-50 hover:bg-zinc-100/60 rounded border border-zinc-200 flex items-start justify-between gap-3 text-xs transition">
                    <div className="space-y-1">
                      <p className="font-extrabold text-zinc-900">{p.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-zinc-500">
                        <span className="px-1.5 py-0.2 bg-teal-50 text-teal-800 border border-teal-200 rounded">{p.status}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 self-center" />
                  </div>
                ))}
              </div>
            </div>

            {/* My Triage Tasks */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-zinc-700" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Nhiệm vụ sàng lọc của tôi</h3>
                </div>
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                {triageTasks.map((t) => (
                  <div key={t.id} className="p-3 bg-zinc-50 hover:bg-zinc-100/60 rounded border border-zinc-200 flex items-start justify-between gap-3 text-xs transition">
                    <div className="space-y-1">
                      <p className="font-extrabold text-zinc-900">{t.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-zinc-500">
                        <span className="text-zinc-600 font-bold">■ {t.project}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 self-center" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-4">
            {/* My Work Tasks */}
            <div className="bg-white rounded-none border border-zinc-200 shadow-2xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                <div className="flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-zinc-700" />
                  <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wide">Nhiệm vụ công việc của tôi</h3>
                </div>
              </div>

              <div className="space-y-2.5 max-h-[450px] overflow-y-auto custom-scrollbar">
                {workTasks.map((wt) => (
                  <div key={wt.id} className="p-3 bg-zinc-50 hover:bg-zinc-100/60 rounded border border-zinc-200 flex items-start justify-between gap-3 text-xs transition">
                    <div className="space-y-1">
                      <p className="font-extrabold text-zinc-900">{wt.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-zinc-500">
                        <span className="px-1.5 py-0.2 bg-zinc-100 text-zinc-800 border border-zinc-200 rounded">{wt.status}</span>
                        {wt.timeline && <span>{wt.timeline}</span>}
                        <span className="text-teal-700 font-bold">■ {wt.project}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-400 self-center" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🔍 CALENDAR EVENT DETAIL MODAL */}
      {selectedCalEvent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-none max-w-md w-full p-5 shadow-2xl space-y-4 border border-zinc-200 text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <div className="flex items-center gap-2">
                <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold text-white", getEventBadgeClass(selectedCalEvent.type))}>
                  {selectedCalEvent.type === 'meeting' ? 'Cuộc họp' : selectedCalEvent.type === 'call' ? 'Cuộc gọi' : 'Nhiệm vụ'}
                </span>
                <h3 className="font-extrabold text-sm text-zinc-900">{selectedCalEvent.title}</h3>
              </div>
              <button onClick={() => setSelectedCalEvent(null)} className="p-1 hover:bg-zinc-100 rounded text-zinc-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-0.5">
                <span className="text-[10px] font-bold text-zinc-400 uppercase">Thời gian:</span>
                <p className="font-extrabold text-zinc-900">{selectedCalEvent.date} ({selectedCalEvent.startTime || 'Cả ngày'})</p>
              </div>
              <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-0.5">
                <span className="text-[10px] font-bold text-zinc-400 uppercase">Trạng thái:</span>
                <p className="font-extrabold text-emerald-700">{selectedCalEvent.status || 'Lên lịch'}</p>
              </div>
              <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-0.5">
                <span className="text-[10px] font-bold text-zinc-400 uppercase">Người phụ trách:</span>
                <p className="font-bold text-zinc-800">{selectedCalEvent.assignedStaff || 'Jack Adams'}</p>
              </div>
              {selectedCalEvent.location && (
                <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-0.5">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase">Địa điểm:</span>
                  <p className="font-bold text-zinc-800">{selectedCalEvent.location}</p>
                </div>
              )}
            </div>

            <div className="pt-3 flex items-center justify-between border-t border-zinc-200">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onDeleteCalendarEvent(selectedCalEvent.id);
                  setSelectedCalEvent(null);
                }}
                className="text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer"
              >
                Xóa
              </Button>
              <Button variant="outline" size="sm" onClick={() => setSelectedCalEvent(null)} className="cursor-pointer font-bold">
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
