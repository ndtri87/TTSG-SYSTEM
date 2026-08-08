import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  MoreHorizontal,
  Check,
  RotateCw,
  Edit2,
  Calendar as CalendarIcon,
  Clock,
  Phone,
  Users,
  CheckSquare,
  Building,
  User,
  MapPin,
  FileText,
  AlertCircle
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './UI';

export interface CalendarEvent {
  id: string;
  type: 'meeting' | 'call' | 'task';
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm e.g. "10:30"
  endTime?: string; // HH:mm e.g. "11:30"
  isAllDay?: boolean;
  status?: string;
  location?: string;
  assignedStaff?: string;
  relatedTo?: string;
  phone?: string;
  notes?: string;
  priority?: string;
}

export const INITIAL_CALENDAR_EVENTS: CalendarEvent[] = [
  // Ngày 15 tháng 7
  { id: 'cal-1', type: 'meeting', title: 'Thảo luận cơ hội bán hàng & CSKH', date: '2026-07-15', startTime: '10:00', endTime: '11:00', status: 'Lên lịch', assignedStaff: 'Jack Adams', location: 'Phòng Họp A', relatedTo: 'National Lumber', notes: 'Thảo luận về cơ hội kinh doanh thiết bị y tế & văn phòng' },
  
  // Ngày 18 tháng 7
  { id: 'cal-2', type: 'call', title: 'Đàm phán giá với nhà cung cấp', date: '2026-07-18', startTime: '08:15', endTime: '09:00', status: 'Lên lịch', assignedStaff: 'Jack Adams', phone: '+12565978332', relatedTo: 'AFP Supply', notes: 'Đàm phán bảng giá cung ứng thiết bị y tế' },
  { id: 'cal-3', type: 'call', title: 'Điều chỉnh giá & lịch giao hàng', date: '2026-07-18', startTime: '10:30', endTime: '11:15', status: 'Lên lịch', assignedStaff: 'Jack Adams', phone: '+13542993493', relatedTo: 'Stop & Shop', notes: 'Điều chỉnh lịch giao hàng và chính sách chiết khấu' },

  // Ngày 19 tháng 7
  { id: 'cal-4', type: 'task', title: 'Bàn giao đơn hàng cho bên vận chuyển', date: '2026-07-19', isAllDay: true, status: 'Đang thực hiện', assignedStaff: 'Jack Adams', priority: 'Gấp', notes: 'Bàn giao đơn hàng vật tư cho đơn vị vận chuyển' },
  { id: 'cal-5', type: 'call', title: 'Gọi điện chăm sóc lại Lead cũ', date: '2026-07-19', startTime: '16:15', endTime: '17:00', status: 'Lên lịch', assignedStaff: 'Jack Adams', relatedTo: 'Danh sách Lead tiềm năng', notes: 'Gọi chăm sóc lại tệp khách hàng chưa chốt' },

  // Ngày 21 tháng 7
  { id: 'cal-6', type: 'task', title: 'Phân tích số liệu bán hàng & CSKH', date: '2026-07-21', isAllDay: true, status: 'Đã hoàn thành', assignedStaff: 'Jack Adams', notes: 'Phân tích số liệu doanh thu tuần 3' },
  { id: 'cal-7', type: 'meeting', title: 'Ăn trưa làm việc với đối tác kinh doanh', date: '2026-07-21', startTime: '10:30', endTime: '12:00', status: 'Đã diễn ra', assignedStaff: 'Jack Adams', location: 'Nhà hàng VIP', relatedTo: 'Stratabiz', notes: 'Gặp gỡ ăn trưa đối tác chiến lược' },
  { id: 'cal-8', type: 'call', title: 'Thảo luận chính sách giá mới', date: '2026-07-21', startTime: '16:30', endTime: '17:00', status: 'Đã diễn ra', assignedStaff: 'Jack Adams', relatedTo: 'Stratabiz' },

  // Ngày 22 tháng 7
  { id: 'cal-9', type: 'task', title: 'Gửi báo cáo phân tích tuần cho Ban Giám đốc', date: '2026-07-22', isAllDay: true, status: 'Đã hoàn thành', assignedStaff: 'Jack Adams' },
  { id: 'cal-10', type: 'call', title: 'Yêu cầu chiết khấu cho đơn hàng lớn', date: '2026-07-22', startTime: '11:30', endTime: '12:15', status: 'Đã diễn ra', assignedStaff: 'Jack Adams', relatedTo: 'MoneyIntro' },
  { id: 'cal-11', type: 'meeting', title: 'Họp với nhà cung cấp sản phẩm y tế', date: '2026-07-22', startTime: '14:00', endTime: '15:30', status: 'Đã diễn ra', assignedStaff: 'Jack Adams', location: 'Phòng Họp 2' },

  // Ngày 23 tháng 7
  { id: 'cal-12', type: 'call', title: 'Gọi chăm sóc lại khách hàng tiềm năng', date: '2026-07-23', startTime: '09:00', endTime: '09:45', status: 'Đã diễn ra', assignedStaff: 'Jack Adams' },
  { id: 'cal-13', type: 'call', title: 'Xử lý sự cố giao hàng chậm', date: '2026-07-23', startTime: '09:15', endTime: '10:00', status: 'Đã diễn ra', assignedStaff: 'Adam Powers', relatedTo: "Irving's Sport Goods" },
  { id: 'cal-14', type: 'meeting', title: 'Gặp đối tác đơn vị vận chuyển', date: '2026-07-23', startTime: '14:00', endTime: '15:00', status: 'Đã diễn ra', assignedStaff: 'Jack Adams', location: 'Văn phòng Vận chuyển' },

  // Ngày 24 tháng 7
  { id: 'cal-15', type: 'task', title: 'Chuẩn bị bài thuyết trình sản phẩm', date: '2026-07-24', isAllDay: true, status: 'Đã hoàn thành', assignedStaff: 'Jack Adams' },
  { id: 'cal-16', type: 'call', title: 'Đính chính địa chỉ giao hàng', date: '2026-07-24', startTime: '10:00', endTime: '10:30', status: 'Đã diễn ra', assignedStaff: 'Jack Adams' },
  { id: 'cal-17', type: 'call', title: 'Họp trực tuyến với nhà đầu tư', date: '2026-07-24', startTime: '11:00', endTime: '12:00', status: 'Đã diễn ra', assignedStaff: 'Jack Adams' },
  { id: 'cal-18', type: 'call', title: 'Giải quyết khiếu nại giao hàng', date: '2026-07-24', startTime: '13:30', endTime: '14:15', status: 'Đã diễn ra', assignedStaff: 'Jack Adams' },

  // Ngày 25 tháng 7
  { id: 'cal-19', type: 'call', title: 'Thảo luận phương án giao hàng', date: '2026-07-25', startTime: '10:00', endTime: '10:45', status: 'Đã diễn ra', assignedStaff: 'Jack Adams' },
  { id: 'cal-20', type: 'meeting', title: 'Ăn trưa làm việc cùng Ban Giám đốc', date: '2026-07-25', startTime: '11:00', endTime: '12:30', status: 'Đã diễn ra', assignedStaff: 'Jack Adams', location: 'Sảnh Trung tâm' },

  // Ngày 27 tháng 7
  { id: 'cal-21', type: 'task', title: 'Hoàn thiện tài liệu giới thiệu dịch vụ', date: '2026-07-27', isAllDay: true, status: 'Đã hoàn thành', assignedStaff: 'Jack Adams' },
  { id: 'cal-22', type: 'meeting', title: 'Demo thiết bị y tế Smart Laser', date: '2026-07-27', startTime: '12:00', endTime: '13:00', status: 'Đã diễn ra', assignedStaff: 'Jack Adams', location: 'Phòng Demo Kỹ thuật' },

  // Ngày 28 tháng 7
  { id: 'cal-23', type: 'task', title: 'Tổ chức triển lãm thiết bị y tế', date: '2026-07-28', isAllDay: true, status: 'Đã hoàn thành', assignedStaff: 'Jack Adams' },
  { id: 'cal-24', type: 'call', title: 'Xác nhận đơn hàng của Mr. Thompson', date: '2026-07-28', startTime: '13:30', endTime: '14:00', status: 'Đã diễn ra', assignedStaff: 'Jack Adams' },

  // Ngày 29 tháng 7
  { id: 'cal-25', type: 'task', title: 'Rà soát báo cáo gửi Ban Giám đốc', date: '2026-07-29', isAllDay: true, status: 'Đang thực hiện', assignedStaff: 'Jack Adams' },
  { id: 'cal-26', type: 'task', title: 'Lập kế hoạch doanh số CSKH tháng 8', date: '2026-07-29', isAllDay: true, status: 'Đang thực hiện', assignedStaff: 'Jack Adams' },
  { id: 'cal-27', type: 'meeting', title: 'Họp giao ban đội ngũ CSKH', date: '2026-07-29', startTime: '09:00', endTime: '11:00', status: 'Đã diễn ra', assignedStaff: 'Jack Adams', location: 'Phòng Họp 1' },

  // Ngày 30 tháng 7 (Hôm nay)
  { id: 'cal-28', type: 'task', title: 'Đóng gói đơn hàng thiết bị 30 bộ', date: '2026-07-30', isAllDay: true, status: 'Đang thực hiện', assignedStaff: 'Jack Adams' },
  { id: 'cal-29', type: 'task', title: 'Chuẩn bị báo cáo doanh thu hàng năm', date: '2026-07-30', isAllDay: true, status: 'Đang thực hiện', assignedStaff: 'Jack Adams' },
  { id: 'cal-30', type: 'task', title: 'Gửi dự thảo đơn hàng cho đối tác A.Beike', date: '2026-07-30', isAllDay: true, status: 'Đang thực hiện', assignedStaff: 'Jack Adams' },
  { id: 'cal-31', type: 'meeting', title: 'Họp với các bên liên quan', date: '2026-07-30', startTime: '11:00', endTime: '12:00', status: 'Lên lịch', assignedStaff: 'Jack Adams', location: 'Phòng Họp Ban Giám đốc' },
  { id: 'cal-32', type: 'call', title: 'Thảo luận bài thuyết trình sản phẩm', date: '2026-07-30', startTime: '12:00', endTime: '13:00', status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-33', type: 'call', title: 'Xử lý khiếu nại thời gian giao hàng', date: '2026-07-30', startTime: '13:30', endTime: '14:15', status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-34', type: 'call', title: 'Thảo luận chính sách chiết khấu', date: '2026-07-30', startTime: '14:00', endTime: '14:45', status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-35', type: 'call', title: 'Họp trực tuyến với đối tác chiến lược', date: '2026-07-30', startTime: '14:30', endTime: '15:00', status: 'Lên lịch', assignedStaff: 'Jack Adams' },

  // Ngày 31 tháng 7
  { id: 'cal-36', type: 'task', title: 'Duyệt ngân sách Marketing & CSKH', date: '2026-07-31', isAllDay: true, status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-37', type: 'task', title: 'Gửi email cho các nhà cung cấp tiềm năng', date: '2026-07-31', isAllDay: true, status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-38', type: 'call', title: 'Đàm phán chiết khấu với Mr. Thompson', date: '2026-07-31', startTime: '10:30', endTime: '11:15', status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-39', type: 'meeting', title: 'Thảo luận kế hoạch triển khai', date: '2026-07-31', startTime: '11:00', endTime: '13:00', status: 'Lên lịch', assignedStaff: 'Jack Adams', location: 'Phòng Họp 2' },
  { id: 'cal-40', type: 'meeting', title: 'Đánh giá nghiệm thu công việc', date: '2026-07-31', startTime: '14:00', endTime: '16:00', status: 'Lên lịch', assignedStaff: 'Jack Adams', location: 'Phòng Họp 1' },

  // Ngày 1 tháng 8
  { id: 'cal-41', type: 'meeting', title: 'Họp giao ban đầu ngày', date: '2026-08-01', startTime: '10:00', endTime: '10:30', status: 'Lên lịch', assignedStaff: 'Jack Adams', location: 'Phòng Họp 1' },
  { id: 'cal-42', type: 'call', title: 'Chăm sóc khách hàng thân thiết tái khám', date: '2026-08-01', startTime: '11:30', endTime: '13:30', status: 'Lên lịch', assignedStaff: 'Jack Adams' },

  // Ngày 2 tháng 8
  { id: 'cal-43', type: 'task', title: 'Tạo lệnh giao hàng SO-00014', date: '2026-08-02', isAllDay: true, status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-44', type: 'task', title: 'Nghiệm thu bản thảo giao diện cổng CSKH', date: '2026-08-02', isAllDay: true, status: 'Lên lịch', assignedStaff: 'Jack Adams' },

  // Ngày 3 tháng 8
  { id: 'cal-45', type: 'task', title: 'Kiểm tra sự cố cổng thanh toán', date: '2026-08-03', isAllDay: true, status: 'Lên lịch', assignedStaff: 'Jack Adams' },

  // Ngày 4 tháng 8
  { id: 'cal-46', type: 'task', title: 'Gửi email thông báo cho đối tác', date: '2026-08-04', isAllDay: true, status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-47', type: 'call', title: 'Thảo luận giao diện cổng thông tin', date: '2026-08-04', startTime: '13:30', endTime: '14:15', status: 'Lên lịch', assignedStaff: 'Jack Adams' },

  // Ngày 8 tháng 8
  { id: 'cal-48', type: 'call', title: 'Tư vấn về chính sách bảo hành thiết bị', date: '2026-08-08', startTime: '10:00', endTime: '10:45', status: 'Lên lịch', assignedStaff: 'Jack Adams' },
  { id: 'cal-49', type: 'call', title: 'Thương lượng chiết khấu đặc biệt 20%', date: '2026-08-08', startTime: '16:30', endTime: '17:15', status: 'Lên lịch', assignedStaff: 'Jack Adams' }
];

interface EspoCalendarProps {
  events?: CalendarEvent[];
  onAddEvent?: (newEvent: Omit<CalendarEvent, 'id'>) => void;
  onUpdateEvent?: (updatedEvent: CalendarEvent) => void;
  onDeleteEvent?: (id: string) => void;
}

export const EspoCalendar: React.FC<EspoCalendarProps> = ({
  events = [],
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent
}) => {
  // Calendar view mode: 'month' | 'week' | 'timeline' | 'day'
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'timeline' | 'day'>('month');

  // Currently focused date - set default to July 30, 2026
  const [currentDate, setCurrentDate] = useState<Date>(new Date(2026, 6, 30));

  // Overflow dropdown menu
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Filters
  const [showMeetings, setShowMeetings] = useState(true);
  const [showCalls, setShowCalls] = useState(true);
  const [showTasks, setShowTasks] = useState(true);

  // Detail Modal State
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  // Edit Event Modal State
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  // Add Event Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedDateForAdd, setSelectedDateForAdd] = useState<string>('2026-07-30');
  const [addForm, setAddForm] = useState<Omit<CalendarEvent, 'id'>>({
    type: 'meeting',
    title: '',
    date: '2026-07-30',
    startTime: '09:00',
    endTime: '10:00',
    isAllDay: false,
    status: 'Lên lịch',
    location: '',
    assignedStaff: 'Jack Adams',
    relatedTo: '',
    phone: '',
    notes: ''
  });

  // Filter events by type
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (ev.type === 'meeting' && !showMeetings) return false;
      if (ev.type === 'call' && !showCalls) return false;
      if (ev.type === 'task' && !showTasks) return false;
      return true;
    });
  }, [events, showMeetings, showCalls, showTasks]);

  // Navigate dates
  const handlePrev = () => {
    const newDate = new Date(currentDate);
    if (viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else if (viewMode === 'week') {
      newDate.setDate(newDate.getDate() - 7);
    } else if (viewMode === 'day' || viewMode === 'timeline') {
      newDate.setDate(newDate.getDate() - 1);
    }
    setCurrentDate(newDate);
  };

  const handleNext = () => {
    const newDate = new Date(currentDate);
    if (viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() + 1);
    } else if (viewMode === 'week') {
      newDate.setDate(newDate.getDate() + 7);
    } else if (viewMode === 'day' || viewMode === 'timeline') {
      newDate.setDate(newDate.getDate() + 1);
    }
    setCurrentDate(newDate);
  };

  const handleToday = () => {
    setCurrentDate(new Date(2026, 6, 30));
  };

  // Header Title Text in Vietnamese
  const headerTitle = useMemo(() => {
    const monthNamesVi = [
      'Tháng Một', 'Tháng Hai', 'Tháng Ba', 'Tháng Tư', 'Tháng Năm', 'Tháng Sáu',
      'Tháng Bảy', 'Tháng Tám', 'Tháng Chín', 'Tháng Mười', 'Tháng Mười Một', 'Tháng Mười Hai'
    ];
    if (viewMode === 'month') {
      return `${monthNamesVi[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
    } else if (viewMode === 'week') {
      const endOfWeek = new Date(currentDate);
      endOfWeek.setDate(currentDate.getDate() + 6);
      if (currentDate.getMonth() === endOfWeek.getMonth()) {
        return `${monthNamesVi[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
      } else {
        return `${monthNamesVi[currentDate.getMonth()]} ${currentDate.getFullYear()} – ${monthNamesVi[endOfWeek.getMonth()]} ${endOfWeek.getFullYear()}`;
      }
    } else if (viewMode === 'timeline') {
      const dayNamesVi = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
      return `${dayNamesVi[currentDate.getDay()]}, ${currentDate.getDate()} ${monthNamesVi[currentDate.getMonth()]}`;
    } else {
      const dayNamesVi = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
      return `${dayNamesVi[currentDate.getDay()]}, ngày ${currentDate.getDate()} ${monthNamesVi[currentDate.getMonth()]} năm ${currentDate.getFullYear()}`;
    }
  }, [currentDate, viewMode]);

  // Calendar Grid calculation for Month View (7 columns strictly)
  const monthGridDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sun, 1 = Mon ...
    const daysInMonth = lastDayOfMonth.getDate();

    const grid = [];

    // Previous month padding
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const pDay = prevMonthLastDay - i;
      const pDate = new Date(year, month - 1, pDay);
      const dateStr = `${pDate.getFullYear()}-${String(pDate.getMonth() + 1).padStart(2, '0')}-${String(pDate.getDate()).padStart(2, '0')}`;
      grid.push({
        dateNumber: pDay,
        dateStr,
        isCurrentMonth: false
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const cDate = new Date(year, month, d);
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      grid.push({
        dateNumber: d,
        dateStr,
        isCurrentMonth: true
      });
    }

    // Next month padding to fill 35 or 42 cells
    const remaining = 35 - grid.length;
    for (let n = 1; n <= (remaining < 0 ? 42 - grid.length : remaining); n++) {
      const nDate = new Date(year, month + 1, n);
      const dateStr = `${nDate.getFullYear()}-${String(nDate.getMonth() + 1).padStart(2, '0')}-${String(nDate.getDate()).padStart(2, '0')}`;
      grid.push({
        dateNumber: n,
        dateStr,
        isCurrentMonth: false
      });
    }

    return grid;
  }, [currentDate]);

  // Week View Days calculation
  const weekDays = useMemo(() => {
    const startOfWeek = new Date(currentDate);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - day); // Start on Sunday

    const days = [];
    const dayNamesVi = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({
        dayName: dayNamesVi[i],
        dayNumber: d.getDate(),
        monthNumber: d.getMonth() + 1,
        dateStr,
        dateObj: d
      });
    }
    return days;
  }, [currentDate]);

  // Get color styles based on event type
  const getEventBadgeClass = (type: CalendarEvent['type']) => {
    switch (type) {
      case 'task':
        return 'bg-[#70b166] hover:bg-[#629f59] text-white border-[#5ea254]';
      case 'call':
        return 'bg-[#d87575] hover:bg-[#c66565] text-white border-[#c36363]';
      case 'meeting':
        return 'bg-[#6292d6] hover:bg-[#5282c6] text-white border-[#5280c4]';
      default:
        return 'bg-zinc-600 text-white';
    }
  };

  const getEventLabel = (type: CalendarEvent['type']) => {
    switch (type) {
      case 'task':
        return 'Nhiệm vụ';
      case 'call':
        return 'Cuộc gọi';
      case 'meeting':
        return 'Cuộc họp';
    }
  };

  // Submit Add Event
  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.title) return;
    if (onAddEvent) {
      onAddEvent(addForm);
    }
    setShowAddModal(false);
    setAddForm({
      type: 'meeting',
      title: '',
      date: '2026-07-30',
      startTime: '09:00',
      endTime: '10:00',
      isAllDay: false,
      status: 'Lên lịch',
      location: '',
      assignedStaff: 'Jack Adams',
      relatedTo: '',
      phone: '',
      notes: ''
    });
  };

  // Submit Edit Event
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editingEvent.title) return;
    if (onUpdateEvent) {
      onUpdateEvent(editingEvent);
    }
    setSelectedEvent(editingEvent);
    setEditingEvent(null);
  };

  return (
    <div className="bg-zinc-100 rounded-none border border-zinc-200 shadow-xs flex flex-col font-sans select-none overflow-hidden">
      {/* 🧭 TOP HEADER NAVIGATION BAR */}
      <div className="bg-white border-b border-zinc-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          {viewMode === 'timeline' ? (
            <>
              <button
                onClick={() => setCurrentDate(new Date(currentDate))}
                className="p-1.5 hover:bg-zinc-100 text-zinc-600 rounded transition cursor-pointer"
                title="Làm mới lịch"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                onClick={handleToday}
                className="px-3 py-1 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 text-zinc-800 font-bold text-xs rounded transition cursor-pointer"
              >
                Hôm nay
              </button>
              <button className="px-3 py-1 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 text-zinc-700 text-xs rounded transition flex items-center gap-1 cursor-pointer">
                Dùng chung <span className="text-[10px]">▼</span>
              </button>
              <button className="p-1.5 hover:bg-zinc-100 text-zinc-500 rounded cursor-pointer" title="Chỉnh sửa góc nhìn">
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handlePrev}
                className="p-1 hover:bg-zinc-100 border border-zinc-200 rounded text-zinc-600 transition cursor-pointer"
                title="Trở về trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNext}
                className="p-1 hover:bg-zinc-100 border border-zinc-200 rounded text-zinc-600 transition cursor-pointer"
                title="Tiếp theo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={handleToday}
                className="px-3 py-1 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 font-bold text-xs rounded shadow-2xs transition cursor-pointer"
              >
                Hôm nay
              </button>
            </>
          )}
        </div>

        {/* CENTER TITLE */}
        <div className="text-base font-extrabold text-zinc-800 tracking-tight">
          {headerTitle}
        </div>

        {/* RIGHT TABS & OVERFLOW MENU */}
        <div className="flex items-center gap-1.5 relative">
          <div className="bg-zinc-100 p-0.5 rounded border border-zinc-200 flex items-center text-xs">
            <button
              onClick={() => setViewMode('month')}
              className={cn(
                "px-3 py-1 rounded font-bold transition cursor-pointer",
                viewMode === 'month'
                  ? "bg-white text-zinc-900 shadow-2xs border border-zinc-200"
                  : "text-zinc-600 hover:text-zinc-900"
              )}
            >
              Tháng
            </button>
            <button
              onClick={() => setViewMode('week')}
              className={cn(
                "px-3 py-1 rounded font-bold transition cursor-pointer",
                viewMode === 'week'
                  ? "bg-white text-zinc-900 shadow-2xs border border-zinc-200"
                  : "text-zinc-600 hover:text-zinc-900"
              )}
            >
              Tuần
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              className={cn(
                "px-3 py-1 rounded font-bold transition cursor-pointer",
                viewMode === 'timeline'
                  ? "bg-white text-zinc-900 shadow-2xs border border-zinc-200"
                  : "text-zinc-600 hover:text-zinc-900"
              )}
            >
              Dòng thời gian
            </button>
          </div>

          {/* OVERFLOW MENU BUTTON (...) */}
          <div className="relative">
            <button
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="p-1.5 hover:bg-zinc-100 text-zinc-600 border border-zinc-200 rounded transition cursor-pointer"
              title="Tùy chọn hiển thị"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {/* OVERFLOW DROPDOWN MENU */}
            {showMoreMenu && (
              <div className="absolute right-0 mt-1 w-56 bg-white rounded-none border border-zinc-200 shadow-xl z-50 py-1.5 text-xs">
                <button
                  onClick={() => {
                    setViewMode('day');
                    setShowMoreMenu(false);
                  }}
                  className={cn(
                    "w-full text-left px-3 py-1.5 hover:bg-zinc-50 flex items-center justify-between font-medium cursor-pointer",
                    viewMode === 'day' ? "font-bold text-zinc-900 bg-zinc-50" : "text-zinc-700"
                  )}
                >
                  <span>Chế độ xem Ngày</span>
                  {viewMode === 'day' && <Check className="w-3.5 h-3.5 text-zinc-700" />}
                </button>

                <div className="my-1 border-t border-zinc-100"></div>

                <button
                  onClick={() => setShowMeetings(!showMeetings)}
                  className="w-full text-left px-3 py-1.5 hover:bg-zinc-50 flex items-center justify-between text-zinc-700 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#6292d6]"></span>
                    Cuộc họp
                  </span>
                  {showMeetings && <Check className="w-3.5 h-3.5 text-zinc-700" />}
                </button>

                <button
                  onClick={() => setShowCalls(!showCalls)}
                  className="w-full text-left px-3 py-1.5 hover:bg-zinc-50 flex items-center justify-between text-zinc-700 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#d87575]"></span>
                    Cuộc gọi
                  </span>
                  {showCalls && <Check className="w-3.5 h-3.5 text-zinc-700" />}
                </button>

                <button
                  onClick={() => setShowTasks(!showTasks)}
                  className="w-full text-left px-3 py-1.5 hover:bg-zinc-50 flex items-center justify-between text-zinc-700 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#70b166]"></span>
                    Nhiệm vụ
                  </span>
                  {showTasks && <Check className="w-3.5 h-3.5 text-zinc-700" />}
                </button>

                <div className="my-1 border-t border-zinc-100"></div>

                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowAddModal(true);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-zinc-50 text-zinc-700 font-semibold cursor-pointer"
                >
                  Tạo góc nhìn chia sẻ
                </button>
                <button
                  onClick={() => setShowMoreMenu(false)}
                  className="w-full text-left px-3 py-1.5 hover:bg-zinc-50 text-zinc-700 font-semibold cursor-pointer"
                >
                  Lịch giờ làm việc
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setSelectedDateForAdd('2026-07-30');
              setShowAddModal(true);
            }}
            className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded transition flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tạo sự kiện
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 📅 1. MONTH VIEW (7 EQUAL COLUMNS - NO LEFT WEEK-NUM COLUMN) */}
      {/* ------------------------------------------------------------- */}
      {viewMode === 'month' && (
        <div className="bg-white overflow-x-auto">
          <div className="min-w-[850px] border-collapse">
            {/* DAY HEADERS - STRICT 7 COLUMNS EQUAL WIDTH */}
            <div className="grid grid-cols-7 bg-zinc-50 border-b border-zinc-200 text-zinc-700 font-bold text-xs text-center py-2">
              <div className="border-r border-zinc-200">Chủ nhật</div>
              <div className="border-r border-zinc-200">Thứ 2</div>
              <div className="border-r border-zinc-200">Thứ 3</div>
              <div className="border-r border-zinc-200">Thứ 4</div>
              <div className="border-r border-zinc-200">Thứ 5</div>
              <div className="border-r border-zinc-200">Thứ 6</div>
              <div>Thứ 7</div>
            </div>

            {/* MONTH GRID CELLS - 7 EQUAL COLUMNS */}
            <div className="divide-y divide-zinc-200">
              {Array.from({ length: Math.ceil(monthGridDays.length / 7) }).map((_, weekIdx) => {
                const weekDaysSlice = monthGridDays.slice(weekIdx * 7, weekIdx * 7 + 7);

                return (
                  <div key={weekIdx} className="grid grid-cols-7 h-[125px]">
                    {/* 7 DAYS IN WEEK */}
                    {weekDaysSlice.map((day, dIdx) => {
                      const dayEvents = filteredEvents.filter((e) => e.date === day.dateStr);
                      const isToday = day.dateStr === '2026-07-30';

                      return (
                        <div
                          key={dIdx}
                          className={cn(
                            "border-r border-zinc-200 p-1 flex flex-col justify-between group transition relative overflow-hidden",
                            dIdx === 6 && "border-r-0",
                            day.isCurrentMonth ? "bg-white" : "bg-zinc-50/60 text-zinc-400",
                            isToday && "bg-amber-50/40"
                          )}
                        >
                          {/* DAY NUMBER HEADER */}
                          <div className="flex items-center justify-between pb-1 shrink-0">
                            <span
                              className={cn(
                                "text-[11px] font-bold px-1 rounded",
                                isToday ? "bg-amber-500 text-white font-extrabold" : day.isCurrentMonth ? "text-zinc-700" : "text-zinc-400"
                              )}
                            >
                              {day.dateNumber}
                            </span>
                            <button
                              onClick={() => {
                                setSelectedDateForAdd(day.dateStr);
                                setAddForm((prev) => ({ ...prev, date: day.dateStr }));
                                setShowAddModal(true);
                              }}
                              className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-zinc-700 p-0.5 rounded cursor-pointer transition"
                              title="Thêm sự kiện"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          {/* EVENT PILLS LIST */}
                          <div className="space-y-1 overflow-y-auto max-h-[92px] custom-scrollbar pr-0.5 flex-1">
                            {dayEvents.map((ev) => (
                              <button
                                key={ev.id}
                                onClick={() => setSelectedEvent(ev)}
                                className={cn(
                                  "w-full text-left px-1.5 py-0.5 rounded text-[11px] font-medium leading-snug truncate shadow-2xs transition flex items-center gap-1 cursor-pointer border",
                                  getEventBadgeClass(ev.type)
                                )}
                              >
                                {ev.startTime && (
                                  <span className="font-mono text-[10px] opacity-90 font-bold shrink-0">
                                    {ev.startTime}
                                  </span>
                                )}
                                <span className="truncate">{ev.title}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 📅 2. WEEK VIEW */}
      {/* ------------------------------------------------------------- */}
      {viewMode === 'week' && (
        <div className="bg-white overflow-x-auto">
          <div className="min-w-[950px] border-collapse">
            {/* WEEK HEADER */}
            <div className="grid grid-cols-[60px_repeat(7,1fr)] bg-zinc-50 border-b border-zinc-200 text-zinc-700 font-bold text-xs text-center py-2">
              <div className="border-r border-zinc-200 text-[11px] text-zinc-500 flex items-center justify-center font-bold">
                Giờ
              </div>
              {weekDays.map((wd, i) => (
                <div key={i} className="border-r border-zinc-200 py-0.5">
                  <span className="text-zinc-500 font-medium mr-1">{wd.dayName}</span>
                  <span className={cn(
                    "px-1.5 py-0.5 rounded font-extrabold",
                    wd.dateStr === '2026-07-30' ? "bg-amber-500 text-white" : "text-zinc-900"
                  )}>
                    {String(wd.dayNumber).padStart(2, '0')}
                  </span>
                </div>
              ))}
            </div>

            {/* ALL-DAY TOP BANNER SECTION */}
            <div className="grid grid-cols-[60px_repeat(7,1fr)] bg-zinc-50/50 border-b border-zinc-200 min-h-[50px]">
              <div className="border-r border-zinc-200 text-[10px] text-zinc-500 p-1 flex items-center justify-center font-bold">
                Cả ngày
              </div>
              {weekDays.map((wd, i) => {
                const allDayEvents = filteredEvents.filter((e) => e.date === wd.dateStr && e.isAllDay);
                return (
                  <div key={i} className="border-r border-zinc-200 p-1 space-y-1">
                    {allDayEvents.map((ev) => (
                      <button
                        key={ev.id}
                        onClick={() => setSelectedEvent(ev)}
                        className={cn(
                          "w-full text-left px-1.5 py-0.5 rounded text-[10px] font-semibold truncate leading-tight border shadow-2xs cursor-pointer",
                          getEventBadgeClass(ev.type)
                        )}
                      >
                        {ev.title}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* TIME SLOTS GRID */}
            <div className="max-h-[550px] overflow-y-auto custom-scrollbar">
              {[
                '06:00', '07:00', '08:00', '09:00', '10:00', '11:00',
                '12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
                '18:00', '19:00', '20:00', '21:00'
              ].map((timeSlot) => (
                <div key={timeSlot} className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-zinc-100 min-h-[52px]">
                  {/* TIME LABEL */}
                  <div className="border-r border-zinc-200 p-1 text-[11px] text-zinc-500 font-mono text-center bg-zinc-50/30">
                    {timeSlot}
                  </div>

                  {/* 7 DAYS TIME SLOTS */}
                  {weekDays.map((wd, i) => {
                    const hourEvents = filteredEvents.filter((e) => {
                      if (e.date !== wd.dateStr || e.isAllDay) return false;
                      if (!e.startTime) return false;
                      const startHour = e.startTime.split(':')[0];
                      return startHour === timeSlot.split(':')[0];
                    });

                    return (
                      <div key={i} className="border-r border-zinc-200 p-1 relative hover:bg-zinc-50/50 transition">
                        {hourEvents.map((ev) => (
                          <button
                            key={ev.id}
                            onClick={() => setSelectedEvent(ev)}
                            className={cn(
                              "w-full text-left p-1.5 rounded text-[11px] font-semibold space-y-0.5 border shadow-2xs transition cursor-pointer mb-1",
                              getEventBadgeClass(ev.type)
                            )}
                          >
                            <div className="text-[10px] font-mono opacity-90">
                              {ev.startTime} {ev.endTime ? `- ${ev.endTime}` : ''}
                            </div>
                            <div className="line-clamp-2 leading-snug">{ev.title}</div>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 📅 3. TIMELINE VIEW */}
      {/* ------------------------------------------------------------- */}
      {viewMode === 'timeline' && (
        <div className="bg-white overflow-x-auto p-4 space-y-4">
          <div className="min-w-[850px] border border-zinc-200 rounded-none overflow-hidden">
            {/* TIME HEADER AXIS */}
            <div className="grid grid-cols-[160px_1fr] bg-zinc-50 border-b border-zinc-200">
              <div className="p-2.5 border-r border-zinc-200 font-bold text-xs text-zinc-700 flex items-center justify-between">
                <span>Thứ 5, 30 Tháng 7</span>
              </div>
              <div className="grid grid-cols-6 text-xs text-zinc-500 font-mono py-2 text-center border-b border-zinc-200 bg-zinc-50/50">
                <div>00:00</div>
                <div>04:00</div>
                <div>08:00</div>
                <div>12:00</div>
                <div>16:00</div>
                <div>20:00</div>
              </div>
            </div>

            {/* STAFF ROW */}
            <div className="grid grid-cols-[160px_1fr] border-b border-zinc-200 min-h-[90px] items-center relative">
              <div className="p-3 border-r border-zinc-200 flex items-center gap-2 bg-zinc-50/30">
                <span className="w-7 h-7 rounded-full bg-zinc-800 text-white flex items-center justify-center font-bold text-xs">
                  JA
                </span>
                <div>
                  <div className="font-extrabold text-xs text-zinc-800">Jack Adams</div>
                  <div className="text-[10px] text-zinc-400">Chuyên viên CSKH</div>
                </div>
              </div>

              {/* TIMELINE TRACK */}
              <div className="p-2 relative min-h-[80px] flex items-center">
                {/* CURRENT TIME RED LINE INDICATOR */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-rose-500 z-10"
                  style={{ left: '52%' }}
                  title="Thời gian hiện tại: 12:30"
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500 absolute -top-1 -left-0.75"></span>
                </div>

                {/* EVENTS ALONG TIMELINE */}
                <div className="flex flex-wrap gap-2 items-center w-full">
                  {filteredEvents
                    .filter((e) => e.date === '2026-07-30')
                    .map((ev) => (
                      <button
                        key={ev.id}
                        onClick={() => setSelectedEvent(ev)}
                        className={cn(
                          "px-2.5 py-1 rounded text-xs font-semibold shadow-2xs border transition cursor-pointer flex items-center gap-1.5",
                          getEventBadgeClass(ev.type)
                        )}
                      >
                        {ev.startTime && <span className="font-mono text-[10px] opacity-90">{ev.startTime}</span>}
                        <span>{ev.title}</span>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 📅 4. DAY VIEW */}
      {/* ------------------------------------------------------------- */}
      {viewMode === 'day' && (
        <div className="bg-white p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b">
            <span className="font-extrabold text-sm text-zinc-900">
              Chi tiết công việc ngày {currentDate.toLocaleDateString('vi-VN')}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedDateForAdd('2026-07-30');
                setShowAddModal(true);
              }}
              className="gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm sự kiện ngày này
            </Button>
          </div>

          <div className="space-y-2">
            {filteredEvents
              .filter((e) => e.date === '2026-07-30')
              .map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => setSelectedEvent(ev)}
                  className="p-3 bg-zinc-50 hover:bg-zinc-100 rounded-none border border-zinc-200 transition cursor-pointer flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold text-white", getEventBadgeClass(ev.type))}>
                      {getEventLabel(ev.type)}
                    </span>
                    <div>
                      <p className="font-extrabold text-xs text-zinc-900">{ev.title}</p>
                      <p className="text-[11px] text-zinc-500 font-medium">
                        ⏰ {ev.startTime || 'Cả ngày'} {ev.endTime ? `- ${ev.endTime}` : ''} | 📍 {ev.location || 'N/A'}
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm">Chi tiết ➔</Button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 👁️ EVENT DETAIL MODAL */}
      {/* ------------------------------------------------------------- */}
      {selectedEvent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-none max-w-lg w-full p-5 shadow-2xl space-y-4 border border-zinc-200">
            {/* MODAL HEADER */}
            <div className="flex items-start justify-between border-b pb-3">
              <div className="space-y-1">
                <span
                  className={cn(
                    "px-2 py-0.5 rounded text-[10px] font-extrabold uppercase text-white inline-block shadow-2xs",
                    getEventBadgeClass(selectedEvent.type)
                  )}
                >
                  {getEventLabel(selectedEvent.type)}
                </span>
                <h3 className="text-base font-extrabold text-zinc-900 leading-tight">
                  {selectedEvent.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="p-1 hover:bg-zinc-100 rounded text-zinc-400 hover:text-zinc-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* MODAL BODY DETAILS GRID */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                <span className="text-[10px] font-bold text-zinc-400 uppercase flex items-center gap-1">
                  <Clock className="w-3 h-3 text-zinc-500" /> Ngày & Giờ:
                </span>
                <p className="font-extrabold text-zinc-800">
                  {selectedEvent.date} ({selectedEvent.startTime || 'Cả ngày'}{' '}
                  {selectedEvent.endTime ? `- ${selectedEvent.endTime}` : ''})
                </p>
              </div>

              <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                <span className="text-[10px] font-bold text-zinc-400 uppercase flex items-center gap-1">
                  <CheckSquare className="w-3 h-3 text-zinc-500" /> Trạng thái:
                </span>
                <p className="font-extrabold text-zinc-800">
                  <span className="px-2 py-0.5 rounded bg-zinc-200 text-zinc-800 font-bold text-[10px]">
                    {selectedEvent.status || 'Lên lịch'}
                  </span>
                </p>
              </div>

              <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                <span className="text-[10px] font-bold text-zinc-400 uppercase flex items-center gap-1">
                  <User className="w-3 h-3 text-zinc-500" /> Người phụ trách:
                </span>
                <p className="font-extrabold text-zinc-800 flex items-center gap-1">
                  <span className="w-4 h-4 rounded-full bg-zinc-800 text-white flex items-center justify-center text-[8px] font-bold">JA</span>
                  {selectedEvent.assignedStaff || 'Jack Adams'}
                </p>
              </div>

              <div className="p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                <span className="text-[10px] font-bold text-zinc-400 uppercase flex items-center gap-1">
                  <Building className="w-3 h-3 text-zinc-500" /> Liên quan đến:
                </span>
                <p className="font-extrabold text-zinc-800 truncate">
                  {selectedEvent.relatedTo || 'Hệ thống EspoCRM'}
                </p>
              </div>

              {selectedEvent.location && (
                <div className="col-span-2 p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-zinc-500" /> Địa điểm:
                  </span>
                  <p className="font-extrabold text-zinc-800">{selectedEvent.location}</p>
                </div>
              )}

              {selectedEvent.notes && (
                <div className="col-span-2 p-2.5 bg-zinc-50 rounded border border-zinc-200 space-y-1">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase flex items-center gap-1">
                    <FileText className="w-3 h-3 text-zinc-500" /> Ghi chú nội dung:
                  </span>
                  <p className="text-zinc-700 leading-relaxed font-medium">{selectedEvent.notes}</p>
                </div>
              )}
            </div>

            {/* MODAL FOOTER ACTIONS */}
            <div className="pt-3 flex items-center justify-between border-t border-zinc-200">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingEvent({ ...selectedEvent });
                    setSelectedEvent(null);
                  }}
                  className="bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 gap-1 cursor-pointer font-bold"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Chỉnh sửa
                </Button>
                {onDeleteEvent && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onDeleteEvent(selectedEvent.id);
                      setSelectedEvent(null);
                    }}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer"
                  >
                    Xóa sự kiện
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <Button variant="outline" size="sm" onClick={() => setSelectedEvent(null)} className="cursor-pointer">
                  Đóng
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* ✏️ EDIT EVENT MODAL */}
      {/* ------------------------------------------------------------- */}
      {editingEvent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <form onSubmit={handleEditSubmit} className="bg-white rounded-none max-w-md w-full p-5 shadow-2xl space-y-3 border border-zinc-200 text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-sm text-zinc-900 flex items-center gap-1.5">
                <Edit2 className="w-4 h-4 text-amber-600" /> Chỉnh sửa sự kiện
              </h3>
              <button type="button" onClick={() => setEditingEvent(null)} className="p-1 hover:bg-zinc-100 rounded text-zinc-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Loại sự kiện</label>
                <select
                  value={editingEvent.type}
                  onChange={(e) => setEditingEvent({ ...editingEvent, type: e.target.value as any })}
                  className="w-full p-2 border border-zinc-200 rounded font-bold"
                >
                  <option value="meeting">Cuộc họp (Meeting)</option>
                  <option value="call">Cuộc gọi (Call)</option>
                  <option value="task">Nhiệm vụ (Task)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tên sự kiện / Tiêu đề</label>
                <input
                  type="text"
                  required
                  value={editingEvent.title}
                  onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })}
                  className="w-full p-2 border border-zinc-200 rounded font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Ngày diễn ra</label>
                  <input
                    type="date"
                    value={editingEvent.date}
                    onChange={(e) => setEditingEvent({ ...editingEvent, date: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Trạng thái</label>
                  <select
                    value={editingEvent.status || 'Lên lịch'}
                    onChange={(e) => setEditingEvent({ ...editingEvent, status: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded font-medium"
                  >
                    <option value="Lên lịch">Lên lịch</option>
                    <option value="Đang thực hiện">Đang thực hiện</option>
                    <option value="Đã diễn ra">Đã diễn ra</option>
                    <option value="Đã hoàn thành">Đã hoàn thành</option>
                    <option value="Hủy">Hủy</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Giờ bắt đầu</label>
                  <input
                    type="time"
                    value={editingEvent.startTime || ''}
                    onChange={(e) => setEditingEvent({ ...editingEvent, startTime: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Giờ kết thúc</label>
                  <input
                    type="time"
                    value={editingEvent.endTime || ''}
                    onChange={(e) => setEditingEvent({ ...editingEvent, endTime: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Người phụ trách</label>
                  <input
                    type="text"
                    value={editingEvent.assignedStaff || ''}
                    onChange={(e) => setEditingEvent({ ...editingEvent, assignedStaff: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Địa điểm</label>
                  <input
                    type="text"
                    placeholder="VD: Phòng họp A"
                    value={editingEvent.location || ''}
                    onChange={(e) => setEditingEvent({ ...editingEvent, location: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Liên quan đến (Khách hàng / Đối tác)</label>
                <input
                  type="text"
                  placeholder="VD: Irving's Sport Goods"
                  value={editingEvent.relatedTo || ''}
                  onChange={(e) => setEditingEvent({ ...editingEvent, relatedTo: e.target.value })}
                  className="w-full p-2 border border-zinc-200 rounded"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Ghi chú nội dung</label>
                <textarea
                  rows={2}
                  placeholder="Nội dung chi tiết..."
                  value={editingEvent.notes || ''}
                  onChange={(e) => setEditingEvent({ ...editingEvent, notes: e.target.value })}
                  className="w-full p-2 border border-zinc-200 rounded"
                ></textarea>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t">
              <Button type="button" variant="outline" onClick={() => setEditingEvent(null)} className="cursor-pointer">
                Hủy
              </Button>
              <Button type="submit" className="bg-amber-600 text-white hover:bg-amber-700 font-bold cursor-pointer">
                Lưu thay đổi
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* ➕ ADD EVENT MODAL */}
      {/* ------------------------------------------------------------- */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddSubmit} className="bg-white rounded-none max-w-md w-full p-5 shadow-2xl space-y-3 border border-zinc-200 text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-sm text-zinc-900">Tạo sự kiện mới</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="p-1 hover:bg-zinc-100 rounded text-zinc-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div>
                <label className="block font-bold text-zinc-700 mb-1">Loại sự kiện</label>
                <select
                  value={addForm.type}
                  onChange={(e) => setAddForm({ ...addForm, type: e.target.value as any })}
                  className="w-full p-2 border border-zinc-200 rounded font-bold"
                >
                  <option value="meeting">Cuộc họp (Meeting)</option>
                  <option value="call">Cuộc gọi (Call)</option>
                  <option value="task">Nhiệm vụ (Task)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Tên sự kiện / Tiêu đề</label>
                <input
                  type="text"
                  required
                  placeholder="Nhập tiêu đề sự kiện..."
                  value={addForm.title}
                  onChange={(e) => setAddForm({ ...addForm, title: e.target.value })}
                  className="w-full p-2 border border-zinc-200 rounded"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Ngày diễn ra</label>
                  <input
                    type="date"
                    value={addForm.date}
                    onChange={(e) => setAddForm({ ...addForm, date: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-zinc-700 mb-1">Giờ bắt đầu</label>
                  <input
                    type="time"
                    value={addForm.startTime}
                    onChange={(e) => setAddForm({ ...addForm, startTime: e.target.value })}
                    className="w-full p-2 border border-zinc-200 rounded font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Liên quan đến (Khách hàng / Đối tác)</label>
                <input
                  type="text"
                  placeholder="VD: Irving's Sport Goods"
                  value={addForm.relatedTo}
                  onChange={(e) => setAddForm({ ...addForm, relatedTo: e.target.value })}
                  className="w-full p-2 border border-zinc-200 rounded"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-700 mb-1">Ghi chú nội dung</label>
                <textarea
                  rows={2}
                  placeholder="Nội dung chi tiết sự kiện..."
                  value={addForm.notes}
                  onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
                  className="w-full p-2 border border-zinc-200 rounded"
                ></textarea>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t">
              <Button type="button" variant="outline" onClick={() => setShowAddModal(false)} className="cursor-pointer">
                Hủy
              </Button>
              <Button type="submit" className="bg-zinc-900 text-white hover:bg-zinc-800 cursor-pointer">
                Lưu sự kiện
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
