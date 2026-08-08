import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  setDoc,
  getDoc,
  serverTimestamp, 
  increment, 
  Timestamp 
} from 'firebase/firestore';
import { db, handleFirestoreError } from '../lib/firebase';
import { 
  Task, 
  TaskStatus, 
  TaskPriority, 
  UserProfile, 
  Department, 
  OperationType,
  TaskComment
} from '../types';
import { 
  Modal, 
  Button, 
  Input, 
  Textarea, 
  SearchableSelect, 
  Badge, 
  Card 
} from './UI';
import { useToast } from './Toast';
import { 
  cn, 
  getTreeSortedDepartments, 
  generateSystemCode 
} from '../lib/utils';
import { format, differenceInDays, addDays, startOfMonth, endOfMonth, eachDayOfInterval } from 'date-fns';
import { vi } from 'date-fns/locale';
import { 
  Folder, 
  Plus, 
  Trash2, 
  Edit2, 
  Users, 
  Settings, 
  Calendar, 
  MessageSquare, 
  Clock, 
  FileText, 
  Play, 
  CheckCircle2, 
  AlertCircle, 
  Search, 
  Filter, 
  ChevronRight, 
  ChevronLeft, 
  User, 
  Sliders, 
  Wrench, 
  Eye, 
  BookOpen, 
  Briefcase, 
  Activity, 
  Grid, 
  TrendingUp, 
  BarChart4, 
  ChevronDown, 
  ShieldAlert, 
  FileEdit, 
  Share2, 
  CheckSquare, 
  ClipboardList,
  Mail
} from 'lucide-react';

// Interfaces for Redmine Features
export interface Project {
  id: string;
  name: string;
  description: string;
  memberIds: string[];
  memberRoles: { [userId: string]: string }; // e.g. "Quản trị viên", "Nhân viên thực hiện", "Người báo cáo"
  createdAt: any;
  creatorId: string;
}

export interface WikiPage {
  id: string;
  projectId: string;
  title: string;
  content: string;
  updatedAt: any;
  updatedBy: string;
}

interface RedmineManagementProps {
  tasks: Task[];
  users: UserProfile[];
  departments: Department[];
  currentUser: UserProfile;
}

type RedmineTab = 'overview' | 'issues' | 'kanban' | 'gantt' | 'calendar' | 'activity' | 'wiki' | 'members' | 'settings';

export const RedmineManagement: React.FC<RedmineManagementProps> = ({
  tasks: rawTasksFromApp,
  users,
  departments,
  currentUser
}) => {
  const { showToast } = useToast();
  const isAdmin = currentUser.role === 'owner' || currentUser.role === 'it_staff' || currentUser.email === 'nguyendinhtri1987@gmail.com';

  // Automatically calculate overdue status on the fly based on current date vs. due date
  const allTasksFromApp = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return rawTasksFromApp.map(task => {
      if (task.status === 'completed') return task;
      if (task.dueDate) {
        const dueDateObj = task.dueDate.toDate ? task.dueDate.toDate() : new Date(task.dueDate);
        const dueDateMidnight = new Date(dueDateObj);
        dueDateMidnight.setHours(0, 0, 0, 0);
        if (today.getTime() > dueDateMidnight.getTime()) {
          return {
            ...task,
            status: 'overdue' as TaskStatus
          };
        }
      }
      return task;
    });
  }, [rawTasksFromApp]);

  // State Management
  const [projects, setProjects] = useState<Project[]>([]);
  const [activities, setActivities] = useState<any[]>([]);

  // Fetch Redmine Activities
  useEffect(() => {
    const q = query(collection(db, 'redmine_activities'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setActivities(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      console.error("Lỗi khi tải nhật ký hoạt động:", error);
    });
    return unsubscribe;
  }, []);

  const uniqueProjects = useMemo(() => {
    const seen = new Set<string>();
    return projects.filter(p => {
      const nameKey = p.name.trim().toLowerCase();
      if (seen.has(nameKey)) return false;
      seen.add(nameKey);
      return true;
    });
  }, [projects]);

  const sortedProjectsAsc = useMemo(() => {
    return [...uniqueProjects].sort((a, b) => {
      const timeA = a.createdAt?.seconds || a.createdAt?.toMillis?.() || 0;
      const timeB = b.createdAt?.seconds || b.createdAt?.toMillis?.() || 0;
      if (timeA !== timeB) return timeA - timeB;
      return a.name.localeCompare(b.name);
    });
  }, [uniqueProjects]);

  const getProject3DigitCode = (projId: string) => {
    const index = sortedProjectsAsc.findIndex(p => p.id === projId);
    if (index === -1) {
      return String(sortedProjectsAsc.length + 1).padStart(3, '0');
    }
    return String(index + 1).padStart(3, '0');
  };

  const generateNextIncidentId = (projId: string) => {
    const projCode = getProject3DigitCode(projId);
    const projTasks = allTasksFromApp.filter(t => t.projectId === projId);
    
    let maxSeq = 0;
    projTasks.forEach(task => {
      if (task.incidentId && task.incidentId.includes('-')) {
        const parts = task.incidentId.split('-');
        const seqStr = parts[parts.length - 1];
        if (/^\d{6}$/.test(seqStr)) {
          const seqNum = parseInt(seqStr, 10);
          if (seqNum > maxSeq) {
            maxSeq = seqNum;
          }
        }
      }
    });
    
    const nextSeq = maxSeq + 1;
    const seqCode = String(nextSeq).padStart(6, '0');
    return `${projCode}-${seqCode}`;
  };

  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<RedmineTab>('overview');

  const filteredActivities = useMemo(() => {
    return activities.filter(act => {
      if (selectedProjectId === 'all') return true;
      return act.projectId === selectedProjectId;
    });
  }, [activities, selectedProjectId]);

  // Redmine-specific Roles & Permissions
  const activeProject = useMemo(() => {
    return uniqueProjects.find(p => p.id === selectedProjectId) || null;
  }, [uniqueProjects, selectedProjectId]);

  const projectRole = useMemo(() => {
    if (selectedProjectId === 'all') return 'Người báo cáo';
    if (!activeProject) return 'Người báo cáo';
    
    // Global system admins or IT staff are always administrators in every project
    if (isAdmin) {
      return 'Quản trị viên';
    }
    
    return activeProject.memberRoles?.[currentUser.uid] || 'Người báo cáo';
  }, [selectedProjectId, activeProject, isAdmin, currentUser]);

  const canManageProject = useMemo(() => {
    if (selectedProjectId === 'all' || !activeProject) return false;
    const isSuperAdmin = currentUser.role === 'owner' || currentUser.email === 'nguyendinhtri1987@gmail.com';
    return activeProject.creatorId === currentUser.uid || isSuperAdmin;
  }, [selectedProjectId, activeProject, currentUser]);

  // Redirect to overview if user doesn't have access to active members or settings tab
  useEffect(() => {
    if (selectedProjectId !== 'all' && activeProject) {
      if ((activeTab === 'members' || activeTab === 'settings') && !canManageProject) {
        setActiveTab('overview');
      }
    }
  }, [activeTab, selectedProjectId, activeProject, canManageProject]);

  // Email Notification Logs
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [selectedEmailPreview, setSelectedEmailPreview] = useState<any | null>(null);

  // SMTP configuration state
  const [smtpConfig, setSmtpConfig] = useState<{
    host: string;
    port: string;
    secure: boolean;
    user: string;
    pass: string;
    fromName: string;
    fromEmail: string;
  }>({
    host: '',
    port: '',
    secure: false,
    user: '',
    pass: '',
    fromName: '',
    fromEmail: '',
  });
  const [isSavingSmtp, setIsSavingSmtp] = useState(false);
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);

  // Fetch SMTP config
  useEffect(() => {
    const fetchSMTPConfig = async () => {
      try {
        const docRef = doc(db, 'settings', 'smtp');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setSmtpConfig({
            host: data.host || '',
            port: data.port || '',
            secure: data.secure === true,
            user: data.user || '',
            pass: data.pass || '',
            fromName: data.fromName || '',
            fromEmail: data.fromEmail || '',
          });
        }
      } catch (err) {
        console.error('Error fetching SMTP settings in Redmine:', err);
      }
    };
    fetchSMTPConfig();
  }, []);

  const handleSaveSMTP = async () => {
    setIsSavingSmtp(true);
    try {
      const docRef = doc(db, 'settings', 'smtp');
      await setDoc(docRef, smtpConfig);
      showToast('Đã lưu cấu hình máy chủ SMTP thành công!', 'success');
    } catch (err: any) {
      console.error('Error saving SMTP settings:', err);
      showToast(`Lỗi khi lưu cấu hình SMTP: ${err.message}`, 'error');
    } finally {
      setIsSavingSmtp(false);
    }
  };

  const handleTestSMTP = async () => {
    setIsTestingSmtp(true);
    try {
      // Save first to ensure backend uses latest settings
      const docRef = doc(db, 'settings', 'smtp');
      await setDoc(docRef, smtpConfig);

      const response = await fetch('/api/redmine/test-smtp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: currentUser.email }),
      });

      const result = await response.json();
      if (response.ok && result.success) {
        showToast(`Kiểm tra thành công! Thư thực tế đã được gửi qua SMTP tới ${currentUser.email}`, 'success');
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

  // Fetch Email Logs for audit trails
  useEffect(() => {
    const q = query(collection(db, 'email_logs'), orderBy('sentAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setEmailLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      console.error("Error reading email logs:", error);
    });
    return unsubscribe;
  }, []);

  // Outbound Email Trigger & Notification Center sync helper
  const notifyTaskChange = async (taskId: string, type: 'assign' | 'complete', assigneeId: string, triggerUserUid: string) => {
    try {
      const assignee = users.find(u => u.uid === assigneeId);
      if (!assignee) return;

      // 1. In-app notification via Firestore
      const title = type === 'assign' ? '🎯 Bạn được giao một công việc mới' : '⛳ Công việc đã hoàn thành';
      const message = type === 'assign' 
        ? `Bạn vừa được giao một công việc mới trong Hệ thống Quản lý TTSG. Vui lòng kiểm tra email hoặc nhấn vào đây để xem chi tiết.`
        : `Nhân viên đã báo cáo hoàn thành công việc được giao.`;

      await addDoc(collection(db, 'notifications'), {
        userId: assigneeId,
        title,
        message,
        type: 'task',
        relatedId: taskId,
        read: false,
        createdAt: serverTimestamp()
      });

      // 2. Email notification via our backend route
      fetch('/api/redmine/notify-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          type,
          assigneeId,
          triggerUser: triggerUserUid
        })
      }).catch(err => console.error("Email notification endpoint error:", err));

    } catch (err) {
      console.error("Error triggering notifications:", err);
    }
  };

  // Related Resources State
  const [medicalEquipments, setMedicalEquipments] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [wikiPages, setWikiPages] = useState<WikiPage[]>([]);

  // Modals
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [isNewIssueModalOpen, setIsNewIssueModalOpen] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<Task | null>(null);
  const [isDeleteProjectConfirmOpen, setIsDeleteProjectConfirmOpen] = useState(false);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  // Project Edit/Delete States
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editProjectForm, setEditProjectForm] = useState({ name: '', description: '', members: [] as string[] });
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  useEffect(() => {
    if (editingProject) {
      setEditProjectForm({
        name: editingProject.name || '',
        description: editingProject.description || '',
        members: editingProject.memberIds || []
      });
    }
  }, [editingProject]);

  // Task/Issue Edit/Delete States
  const [editingIssue, setEditingIssue] = useState<Task | null>(null);
  const [editIssueForm, setEditIssueForm] = useState({
    title: '',
    description: '',
    tracker: 'feature',
    priority: 'medium' as TaskPriority,
    status: 'todo' as TaskStatus,
    projectId: '',
    assigneeId: '',
    departmentId: '',
    dueDate: '',
    startDate: '',
    estimatedHours: 8,
    doneRatio: 0,
    deviceId: '',
    assetId: '',
  });
  const [issueToDelete, setIssueToDelete] = useState<Task | null>(null);
  const [isDeleteIssueConfirmOpen, setIsDeleteIssueConfirmOpen] = useState(false);

  useEffect(() => {
    if (editingIssue) {
      const sDate = editingIssue.startDate 
        ? (editingIssue.startDate.toDate ? format(editingIssue.startDate.toDate(), 'yyyy-MM-dd') : editingIssue.startDate) 
        : format(new Date(), 'yyyy-MM-dd');
      const dDate = editingIssue.dueDate 
        ? (editingIssue.dueDate.toDate ? format(editingIssue.dueDate.toDate(), 'yyyy-MM-dd') : editingIssue.dueDate) 
        : '';

      setEditIssueForm({
        title: editingIssue.title || '',
        description: editingIssue.description || '',
        tracker: editingIssue.tracker || 'feature',
        priority: editingIssue.priority || 'medium',
        status: editingIssue.status || 'todo',
        projectId: editingIssue.projectId || '',
        assigneeId: editingIssue.assigneeId || '',
        departmentId: editingIssue.departmentId || '',
        startDate: sDate,
        dueDate: dDate,
        estimatedHours: editingIssue.estimatedHours || 0,
        doneRatio: editingIssue.doneRatio || 0,
        deviceId: editingIssue.deviceId || '',
        assetId: editingIssue.assetId || '',
      });
    }
  }, [editingIssue]);

  // Employee Email Directory Management States
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [selectedEmployeeForEdit, setSelectedEmployeeForEdit] = useState<UserProfile | null>(null);
  const [employeeForm, setEmployeeForm] = useState({
    displayName: '',
    email: '',
    role: 'member' as any,
    departmentId: ''
  });
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');

  // Issues Filters
  const [issueSearch, setIssueSearch] = useState('');
  const [filterTracker, setFilterTracker] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [filterDepartment, setFilterDepartment] = useState<string>('all');

  // Forms
  const [projectForm, setProjectForm] = useState({ name: '', description: '', members: [currentUser.uid] });
  const [issueForm, setIssueForm] = useState({
    title: '',
    description: '',
    tracker: 'feature', // 'bug' | 'feature' | 'support' | 'maintenance' | 'repair'
    priority: 'medium' as TaskPriority,
    status: 'todo' as TaskStatus,
    projectId: '',
    assigneeId: '',
    departmentId: currentUser.departmentId || '',
    dueDate: '',
    startDate: format(new Date(), 'yyyy-MM-dd'),
    estimatedHours: 8,
    doneRatio: 0,
    deviceId: '',
    assetId: '',
  });

  // Wiki Edit Form
  const [isEditingWiki, setIsEditingWiki] = useState(false);
  const [wikiContent, setWikiContent] = useState('');
  const [wikiTitle, setWikiTitle] = useState('Hướng dẫn sử dụng hệ thống');

  // Fetch Projects from Firestore
  useEffect(() => {
    const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const projs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
      setProjects(projs);

      // Auto-create a default project if none exist (To seed the database first time)
      if (projs.length === 0) {
        handleCreateDefaultProject();
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'projects');
    });

    return unsubscribe;
  }, []);

  // Fetch Medical Equipments and Assets to link them
  useEffect(() => {
    const unsubscribeDevices = onSnapshot(query(collection(db, 'medical_equipments')), (snapshot) => {
      setMedicalEquipments(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubscribeAssets = onSnapshot(query(collection(db, 'assets')), (snapshot) => {
      setAssets(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubscribeDevices();
      unsubscribeAssets();
    };
  }, []);

  // Fetch Wiki Pages for selected project
  useEffect(() => {
    if (selectedProjectId === 'all') return;
    const q = query(collection(db, 'projects', selectedProjectId, 'wikis'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const wikis = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WikiPage));
      setWikiPages(wikis);
      if (wikis.length > 0) {
        setWikiTitle(wikis[0].title);
        setWikiContent(wikis[0].content);
      } else {
        setWikiTitle('Wiki Dự án');
        setWikiContent('Chào mừng đến với trang thông tin Wiki của dự án! Hãy nhấn vào nút chỉnh sửa ở góc trên bên phải để bắt đầu soạn thảo nội dung tài liệu hướng dẫn, quy trình vận hành hoặc ghi chú công việc.');
      }
    });

    return unsubscribe;
  }, [selectedProjectId]);

  // Seed default project
  const handleCreateDefaultProject = async () => {
    try {
      const newProjRef = await addDoc(collection(db, 'projects'), {
        name: 'Dự án Trung tâm Thiết bị & Tài sản SG',
        description: 'Phân hệ quản lý toàn bộ công việc, sự cố, bảo dưỡng định kỳ và các yêu cầu sửa chữa thiết bị y tế, tài sản tại Trung tâm Thiết bị Sài Gòn (TTSG).',
        memberIds: users.map(u => u.uid),
        memberRoles: users.reduce((acc, u) => {
          acc[u.uid] = u.role === 'owner' ? 'Quản trị viên' : 'Nhân viên thực hiện';
          return acc;
        }, {} as { [key: string]: string }),
        createdAt: serverTimestamp(),
        creatorId: currentUser.uid
      });
      setSelectedProjectId(newProjRef.id);
    } catch (err) {
      console.error('Lỗi khi tạo dự án mặc định:', err);
    }
  };

  // Create Employee & Register Email manually
  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeForm.displayName.trim() || !employeeForm.email.trim()) {
      showToast('Vui lòng nhập đầy đủ Họ tên và Email!', 'error');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(employeeForm.email.trim())) {
      showToast('Định dạng Email không hợp lệ!', 'error');
      return;
    }

    try {
      const newUid = `manual_emp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      
      await setDoc(doc(db, 'users', newUid), {
        uid: newUid,
        displayName: employeeForm.displayName.trim(),
        email: employeeForm.email.trim().toLowerCase(),
        role: employeeForm.role,
        roles: [employeeForm.role],
        departmentId: employeeForm.departmentId || '',
        createdAt: serverTimestamp()
      });

      showToast('Đã thêm nhân viên và đăng ký Email mới thành công!', 'success');
      setIsEmployeeModalOpen(false);
      setEmployeeForm({
        displayName: '',
        email: '',
        role: 'member',
        departmentId: ''
      });
    } catch (err: any) {
      console.error("Error creating employee:", err);
      showToast(`Lỗi khi tạo nhân viên: ${err.message}`, 'error');
    }
  };

  // Update Employee Name / Email
  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployeeForEdit) return;
    if (!employeeForm.displayName.trim() || !employeeForm.email.trim()) {
      showToast('Vui lòng nhập đầy đủ Họ tên và Email!', 'error');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(employeeForm.email.trim())) {
      showToast('Định dạng Email không hợp lệ!', 'error');
      return;
    }

    try {
      await updateDoc(doc(db, 'users', selectedEmployeeForEdit.uid), {
        displayName: employeeForm.displayName.trim(),
        email: employeeForm.email.trim().toLowerCase(),
        role: employeeForm.role,
        roles: [employeeForm.role],
        departmentId: employeeForm.departmentId || ''
      });

      showToast('Đã cập nhật thông tin và Email nhân viên thành công!', 'success');
      setSelectedEmployeeForEdit(null);
      setEmployeeForm({
        displayName: '',
        email: '',
        role: 'member',
        departmentId: ''
      });
    } catch (err: any) {
      console.error("Error updating employee:", err);
      showToast(`Lỗi khi cập nhật thông tin: ${err.message}`, 'error');
    }
  };

  // Create Project Action
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectForm.name.trim()) return;

    // Check for duplicate names
    const isDuplicate = projects.some(p => p.name.trim().toLowerCase() === projectForm.name.trim().toLowerCase());
    if (isDuplicate) {
      showToast('Tên dự án đã tồn tại! Vui lòng chọn tên khác để tránh trùng lặp.', 'error');
      return;
    }

    try {
      const roles: { [userId: string]: string } = {};
      projectForm.members.forEach(id => {
        roles[id] = id === currentUser.uid ? 'Quản trị viên' : 'Nhân viên thực hiện';
      });

      const docRef = await addDoc(collection(db, 'projects'), {
        name: projectForm.name.trim(),
        description: projectForm.description.trim(),
        memberIds: projectForm.members,
        memberRoles: roles,
        createdAt: serverTimestamp(),
        creatorId: currentUser.uid
      });

      showToast('Đã tạo dự án mới thành công!', 'success');
      setSelectedProjectId(docRef.id);
      setIsNewProjectModalOpen(false);
      setProjectForm({ name: '', description: '', members: [currentUser.uid] });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'projects');
    }
  };

  // Update Project Action
  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject || !editProjectForm.name.trim()) return;

    // Check for duplicate names (excluding itself)
    const isDuplicate = projects.some(p => p.id !== editingProject.id && p.name.trim().toLowerCase() === editProjectForm.name.trim().toLowerCase());
    if (isDuplicate) {
      showToast('Tên dự án đã tồn tại! Vui lòng chọn tên khác để tránh trùng lặp.', 'error');
      return;
    }

    try {
      const roles: { [userId: string]: string } = {};
      editProjectForm.members.forEach(id => {
        roles[id] = editingProject.memberRoles?.[id] || (id === currentUser.uid ? 'Quản trị viên' : 'Nhân viên thực hiện');
      });

      await updateDoc(doc(db, 'projects', editingProject.id), {
        name: editProjectForm.name.trim(),
        description: editProjectForm.description.trim(),
        memberIds: editProjectForm.members,
        memberRoles: roles
      });

      showToast('Đã cập nhật dự án thành công!', 'success');
      setEditingProject(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${editingProject.id}`);
    }
  };

  // Delete Project Action
  const handleDeleteProject = async () => {
    const idToDelete = projectToDelete ? projectToDelete.id : selectedProjectId;
    if (!idToDelete || idToDelete === 'all') return;
    try {
      await deleteDoc(doc(db, 'projects', idToDelete));
      showToast('Đã xóa dự án thành công!', 'success');
      if (selectedProjectId === idToDelete) {
        setSelectedProjectId('all');
      }
      setIsDeleteProjectConfirmOpen(false);
      setProjectToDelete(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `projects/${idToDelete}`);
    }
  };

  // Update Task/Issue Action
  const handleUpdateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIssue || !editIssueForm.title.trim()) return;

    // Check permissions: only creator or superadmin can edit
    const isCreator = editingIssue.creatorId === currentUser.uid;
    const isSuperAdmin = currentUser.role === 'owner' || currentUser.email === 'nguyendinhtri1987@gmail.com';
    if (!isCreator && !isSuperAdmin) {
      showToast('Bạn không có quyền chỉnh sửa công việc này! Chỉ người tạo mới được chỉnh sửa.', 'error');
      return;
    }

    try {
      const device = medicalEquipments.find(d => d.id === editIssueForm.deviceId);
      const asset = assets.find(a => a.id === editIssueForm.assetId);

      // Construct detailed change logs
      const changeLogs: string[] = [];
      if (editIssueForm.title.trim() !== editingIssue.title) {
        changeLogs.push(`- Tiêu đề: **${editingIssue.title}** ➔ **${editIssueForm.title.trim()}**`);
      }
      if (editIssueForm.description.trim() !== (editingIssue.description || '')) {
        changeLogs.push(`- Mô tả chi tiết: **${editingIssue.description || '(Trống)'}** ➔ **${editIssueForm.description.trim() || '(Trống)'}**`);
      }
      if (editIssueForm.priority !== editingIssue.priority) {
        const priorityLabels: any = { low: 'Thấp', medium: 'Trung bình', high: 'Cao' };
        changeLogs.push(`- Mức độ ưu tiên: **${priorityLabels[editingIssue.priority] || editingIssue.priority}** ➔ **${priorityLabels[editIssueForm.priority] || editIssueForm.priority}**`);
      }
      if (editIssueForm.status !== editingIssue.status) {
        changeLogs.push(`- Trạng thái: **${getVietnameseStatus(editingIssue.status)}** ➔ **${getVietnameseStatus(editIssueForm.status)}**`);
      }
      if (editIssueForm.tracker !== editingIssue.tracker) {
        changeLogs.push(`- Loại sự vụ: **${getTrackerLabel(editingIssue.tracker)}** ➔ **${getTrackerLabel(editIssueForm.tracker)}**`);
      }
      if (editIssueForm.departmentId !== editingIssue.departmentId) {
        const oldDept = departments.find(d => d.id === editingIssue.departmentId)?.name || 'Chưa phân';
        const newDept = departments.find(d => d.id === editIssueForm.departmentId)?.name || 'Chưa phân';
        changeLogs.push(`- Khoa phòng: **${oldDept}** ➔ **${newDept}**`);
      }
      if (editIssueForm.assigneeId !== editingIssue.assigneeId) {
        const oldAssignee = users.find(u => u.uid === editingIssue.assigneeId)?.displayName || 'Chưa giao';
        const newAssignee = users.find(u => u.uid === editIssueForm.assigneeId)?.displayName || 'Chưa giao';
        changeLogs.push(`- Người được giao việc: **${oldAssignee}** ➔ **${newAssignee}**`);
      }
      const oldDueDateStr = editingIssue.dueDate ? (editingIssue.dueDate.toDate ? format(editingIssue.dueDate.toDate(), 'yyyy-MM-dd') : editingIssue.dueDate) : '';
      if (editIssueForm.dueDate !== oldDueDateStr) {
        const oldDisplay = oldDueDateStr ? format(new Date(oldDueDateStr), 'dd/MM/yyyy') : 'Chưa thiết lập';
        const newDisplay = editIssueForm.dueDate ? format(new Date(editIssueForm.dueDate), 'dd/MM/yyyy') : 'Xóa hạn hoàn thành';
        changeLogs.push(`- Hạn hoàn thành: **${oldDisplay}** ➔ **${newDisplay}**`);
      }

      const logText = changeLogs.length > 0 
        ? `🔧 **Sự vụ được chỉnh sửa bởi ${currentUser.displayName}:**\n${changeLogs.join('\n')}`
        : `🔧 **Thông tin sự vụ đã được cập nhật bởi ${currentUser.displayName}**`;

      const updates: any = {
        title: editIssueForm.title.trim(),
        description: editIssueForm.description.trim(),
        priority: editIssueForm.priority,
        status: editIssueForm.status,
        tracker: editIssueForm.tracker,
        departmentId: editIssueForm.departmentId || 'unassigned',
        assigneeId: editIssueForm.assigneeId || null,
        startDate: Timestamp.fromDate(new Date(editIssueForm.startDate)),
        dueDate: editIssueForm.dueDate ? Timestamp.fromDate(new Date(editIssueForm.dueDate)) : null,
        estimatedHours: Number(editIssueForm.estimatedHours) || 0,
        doneRatio: Number(editIssueForm.doneRatio) || 0,
        deviceId: editIssueForm.deviceId || null,
        deviceName: device?.name || null,
        deviceCode: device?.code || null,
        assetId: editIssueForm.assetId || null,
        assetName: asset?.name || null,
        assetCode: asset?.code || null,
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, 'tasks', editingIssue.id), updates);

      // Add system log comment about task edited
      await addDoc(collection(db, 'tasks', editingIssue.id, 'comments'), {
        taskId: editingIssue.id,
        userId: currentUser.uid,
        userDisplayName: currentUser.displayName,
        content: logText,
        createdAt: serverTimestamp(),
        isSystemLog: true
      });

      // Ghi nhật ký vào redmine_activities
      await addDoc(collection(db, 'redmine_activities'), {
        projectId: editingIssue.projectId,
        taskId: editingIssue.id,
        taskTitle: editingIssue.title,
        taskIncidentId: editingIssue.incidentId || '',
        userId: currentUser.uid,
        userDisplayName: currentUser.displayName,
        type: 'update',
        content: logText,
        createdAt: serverTimestamp()
      });

      if (editIssueForm.assigneeId && editIssueForm.assigneeId !== editingIssue.assigneeId) {
        notifyTaskChange(editingIssue.id, 'assign', editIssueForm.assigneeId, currentUser.uid);
      }

      showToast('Đã cập nhật công việc thành công!', 'success');
      setEditingIssue(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${editingIssue.id}`);
    }
  };

  // Delete Task/Issue Action
  const handleDeleteIssue = async () => {
    if (!issueToDelete) return;

    // Check permissions: only creator or superadmin can delete
    const isCreator = issueToDelete.creatorId === currentUser.uid;
    const isSuperAdmin = currentUser.role === 'owner' || currentUser.email === 'nguyendinhtri1987@gmail.com';
    if (!isCreator && !isSuperAdmin) {
      showToast('Bạn không có quyền xóa công việc này! Chỉ người tạo mới được quyền xóa.', 'error');
      return;
    }

    try {
      // Ghi nhật ký xóa công việc vào hệ thống chung trước khi xóa
      await addDoc(collection(db, 'redmine_activities'), {
        projectId: issueToDelete.projectId,
        taskId: issueToDelete.id,
        taskTitle: issueToDelete.title,
        taskIncidentId: issueToDelete.incidentId || '',
        userId: currentUser.uid,
        userDisplayName: currentUser.displayName,
        type: 'delete',
        content: `❌ **Đã xóa sự vụ:** #${issueToDelete.incidentId || issueToDelete.id.slice(0, 6).toUpperCase()} - **${issueToDelete.title}** (Xóa bởi ${currentUser.displayName})`,
        createdAt: serverTimestamp()
      });

      await deleteDoc(doc(db, 'tasks', issueToDelete.id));
      showToast('Đã xóa công việc thành công!', 'success');
      setIsDeleteIssueConfirmOpen(false);
      setIssueToDelete(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tasks/${issueToDelete.id}`);
    }
  };

  // Wiki Update Action
  const handleSaveWiki = async () => {
    if (selectedProjectId === 'all') return;
    try {
      if (wikiPages.length > 0) {
        await updateDoc(doc(db, 'projects', selectedProjectId, 'wikis', wikiPages[0].id), {
          title: wikiTitle,
          content: wikiContent,
          updatedAt: serverTimestamp(),
          updatedBy: currentUser.displayName
        });
      } else {
        await addDoc(collection(db, 'projects', selectedProjectId, 'wikis'), {
          projectId: selectedProjectId,
          title: wikiTitle,
          content: wikiContent,
          updatedAt: serverTimestamp(),
          updatedBy: currentUser.displayName
        });
      }
      showToast('Đã lưu tài liệu Wiki thành công!', 'success');
      setIsEditingWiki(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `projects/${selectedProjectId}/wikis`);
    }
  };

  // Create Issue/Task Action
  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueForm.title.trim()) return;

    const activeProjId = issueForm.projectId || selectedProjectId;
    if (activeProjId === 'all') {
      showToast('Vui lòng chọn hoặc tạo một dự án cụ thể trước khi tạo công việc!', 'error');
      return;
    }

    try {
      // Find device / asset details to embed
      const device = medicalEquipments.find(d => d.id === issueForm.deviceId);
      const asset = assets.find(a => a.id === issueForm.assetId);
      const nextIncidentId = generateNextIncidentId(activeProjId);

      const docRef = await addDoc(collection(db, 'tasks'), {
        title: issueForm.title.trim(),
        description: issueForm.description.trim(),
        priority: issueForm.priority,
        status: issueForm.status,
        projectId: activeProjId,
        tracker: issueForm.tracker,
        departmentId: issueForm.departmentId || 'unassigned',
        assigneeId: issueForm.assigneeId || null,
        startDate: Timestamp.fromDate(new Date(issueForm.startDate)),
        dueDate: issueForm.dueDate ? Timestamp.fromDate(new Date(issueForm.dueDate)) : null,
        estimatedHours: Number(issueForm.estimatedHours) || 0,
        spentHours: 0,
        doneRatio: Number(issueForm.doneRatio) || 0,
        deviceId: issueForm.deviceId || null,
        deviceName: device?.name || null,
        deviceCode: device?.code || null,
        assetId: issueForm.assetId || null,
        assetName: asset?.name || null,
        assetCode: asset?.code || null,
        creatorId: currentUser.uid,
        category: issueForm.tracker === 'bug' ? 'Phần mềm' : 'Nghiệp vụ',
        commentsCount: 0,
        incidentId: nextIncidentId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Ghi nhật ký hoạt động tạo mới
      await addDoc(collection(db, 'redmine_activities'), {
        projectId: activeProjId,
        taskId: docRef.id,
        taskTitle: issueForm.title.trim(),
        taskIncidentId: nextIncidentId,
        userId: currentUser.uid,
        userDisplayName: currentUser.displayName,
        type: 'create',
        content: `🆕 **Đã tạo vấn đề mới:** #${nextIncidentId} - **${issueForm.title.trim()}**`,
        createdAt: serverTimestamp()
      });

      if (issueForm.assigneeId) {
        notifyTaskChange(docRef.id, 'assign', issueForm.assigneeId, currentUser.uid);
      }

      showToast('Đã tạo vấn đề mới thành công!', 'success');
      setIsNewIssueModalOpen(false);
      setIssueForm({
        title: '',
        description: '',
        tracker: 'feature',
        priority: 'medium' as TaskPriority,
        status: 'todo' as TaskStatus,
        projectId: '',
        assigneeId: '',
        departmentId: currentUser.departmentId || '',
        dueDate: '',
        startDate: format(new Date(), 'yyyy-MM-dd'),
        estimatedHours: 8,
        doneRatio: 0,
        deviceId: '',
        assetId: '',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'tasks');
    }
  };

  // Filter Tasks by Selected Project and user permissions
  const filteredTasksByProject = useMemo(() => {
    return allTasksFromApp.filter(task => {
      if (selectedProjectId === 'all') return true;
      return task.projectId === selectedProjectId;
    });
  }, [allTasksFromApp, selectedProjectId]);

  // Advanced Filters for Issues list
  const filteredIssues = useMemo(() => {
    return filteredTasksByProject.filter(task => {
      const matchesSearch = task.title.toLowerCase().includes(issueSearch.toLowerCase()) || 
                            task.description.toLowerCase().includes(issueSearch.toLowerCase()) ||
                            (task.incidentId && task.incidentId.toLowerCase().includes(issueSearch.toLowerCase()));
      
      const matchesTracker = filterTracker === 'all' || task.tracker === filterTracker;
      const matchesStatus = filterStatus === 'all' || task.status === filterStatus;
      const matchesPriority = filterPriority === 'all' || task.priority === filterPriority;
      const matchesAssignee = filterAssignee === 'all' || task.assigneeId === filterAssignee;
      const matchesDepartment = filterDepartment === 'all' || task.departmentId === filterDepartment;

      return matchesSearch && matchesTracker && matchesStatus && matchesPriority && matchesAssignee && matchesDepartment;
    });
  }, [filteredTasksByProject, issueSearch, filterTracker, filterStatus, filterPriority, filterAssignee, filterDepartment]);

  // Project Summary Statistics
  const stats = useMemo(() => {
    const total = filteredTasksByProject.length;
    const open = filteredTasksByProject.filter(t => t.status !== 'completed').length;
    const closed = filteredTasksByProject.filter(t => t.status === 'completed').length;
    
    // Tracker stats
    const bugs = filteredTasksByProject.filter(t => t.tracker === 'bug').length;
    const features = filteredTasksByProject.filter(t => t.tracker === 'feature' || !t.tracker).length;
    const support = filteredTasksByProject.filter(t => t.tracker === 'support').length;
    const maintenance = filteredTasksByProject.filter(t => t.tracker === 'maintenance').length;
    const repair = filteredTasksByProject.filter(t => t.tracker === 'repair').length;

    // Priority stats
    const high = filteredTasksByProject.filter(t => t.priority === 'high').length;
    const medium = filteredTasksByProject.filter(t => t.priority === 'medium').length;
    const low = filteredTasksByProject.filter(t => t.priority === 'low').length;

    return { total, open, closed, bugs, features, support, maintenance, repair, high, medium, low };
  }, [filteredTasksByProject]);

  // Drag and Drop Status Change
  const handleUpdateIssueStatus = async (taskId: string, newStatus: TaskStatus) => {
    try {
      const issue = allTasksFromApp.find(t => t.id === taskId);
      if (!issue) return;

      // Check permissions: only creator, assignee, or admin can change status
      const isCreator = issue.creatorId === currentUser.uid;
      const isAssignee = issue.assigneeId === currentUser.uid;
      if (!isCreator && !isAssignee && !isAdmin) {
        showToast('Bạn không có quyền thay đổi trạng thái của công việc này! Chỉ người giao hoặc người thực hiện được gán mới có quyền.', 'error');
        return;
      }

      // If they are only the assignee, restrict statuses they can drag to: 'doing' or 'completed'
      if (isAssignee && !isCreator && !isAdmin) {
        if (newStatus !== 'doing' && newStatus !== 'completed') {
          showToast('Người được giao việc chỉ có thể chuyển trạng thái sang "Đang làm" hoặc "Hoàn thành"!', 'error');
          return;
        }
      }

      // We cannot drag to 'overdue' manually
      if (newStatus === 'overdue') {
        showToast('Trạng thái "Trễ hạn" được tính toán tự động, không thể chọn thủ công!', 'error');
        return;
      }

      const systemLogMessage = `Đã chuyển trạng thái từ **${getVietnameseStatus(issue.status)}** sang **${getVietnameseStatus(newStatus)}**`;

      await updateDoc(doc(db, 'tasks', taskId), {
        status: newStatus,
        updatedAt: serverTimestamp()
      });

      // Write changes as a system message in the comments sub-collection to log history
      await addDoc(collection(db, 'tasks', taskId, 'comments'), {
        taskId,
        userId: currentUser.uid,
        userDisplayName: currentUser.displayName,
        content: systemLogMessage,
        isSystemLog: true,
        createdAt: serverTimestamp()
      });

      // Ghi nhật ký hoạt động kéo thả Kanban
      await addDoc(collection(db, 'redmine_activities'), {
        projectId: issue.projectId,
        taskId: issue.id,
        taskTitle: issue.title,
        taskIncidentId: issue.incidentId || '',
        userId: currentUser.uid,
        userDisplayName: currentUser.displayName,
        type: 'update',
        content: `🗂️ **Cập nhật trạng thái qua Kanban bởi ${currentUser.displayName}:**\n${systemLogMessage}`,
        createdAt: serverTimestamp()
      });

      showToast('Đã cập nhật trạng thái vấn đề!', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${taskId}`);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#F5F7FA] text-zinc-800 font-sans" id="redmine-management-root">
      
      {/* REDMINE CONTROL BAR */}
      <div className="bg-white border-b border-zinc-200 shadow-xs px-4 py-3 shrink-0 flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-tmmc-dark/10 text-tmmc-dark rounded-none">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xs font-black tracking-wider text-zinc-950 flex items-center gap-1.5 uppercase">
              Hệ thống Quản lý Dự án
            </h1>
            <div className="flex items-center gap-2 mt-0.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Chọn dự án:</label>
              <div className="relative">
                <select 
                  value={selectedProjectId}
                  onChange={(e) => {
                    setSelectedProjectId(e.target.value);
                    setActiveTab('overview');
                  }}
                  className="bg-zinc-50 border border-zinc-200 rounded-none py-1 pl-2.5 pr-8 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-tmmc-dark text-zinc-800 cursor-pointer"
                >
                  <option value="all">📁 Tất cả dự án</option>
                  {uniqueProjects.map(p => (
                    <option key={p.id} value={p.id}>📁 [{getProject3DigitCode(p.id)}] {p.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button 
              variant="outline"
              onClick={() => setIsNewProjectModalOpen(true)}
              className="h-8 px-3 border-zinc-200 text-zinc-700 hover:bg-zinc-50 text-xs font-semibold"
            >
              <Folder className="w-3.5 h-3.5 mr-1.5 text-zinc-500" />
              Tạo dự án
            </Button>
          )}
          <Button 
            onClick={() => {
              setIssueForm(prev => ({ ...prev, projectId: selectedProjectId === 'all' ? '' : selectedProjectId }));
              setIsNewIssueModalOpen(true);
            }}
            className="h-8 px-3.5 bg-tmmc-dark hover:bg-tmmc-dark/90 text-white border-0 text-xs font-semibold shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            Vấn đề mới
          </Button>
        </div>
      </div>

      {/* PROJECT DETAILED NAVBAR (IF A PROJECT IS SELECTED) */}
      {selectedProjectId !== 'all' && activeProject && (
        <div className="bg-[#1E293B] text-slate-300 px-4 shrink-0 shadow-sm flex items-center justify-between overflow-x-auto hide-scrollbar">
          <div className="flex items-center">
            {(['overview', 'issues', 'kanban', 'gantt', 'calendar', 'activity', 'wiki', 'members', 'settings'] as RedmineTab[]).map(tab => {
              if ((tab === 'members' || tab === 'settings') && !canManageProject) return null;
              return (
                <button
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    setIsEditingWiki(false);
                  }}
                  className={cn(
                    "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all whitespace-nowrap",
                    activeTab === tab 
                      ? "border-tmmc-light text-white bg-slate-800/50" 
                      : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20"
                  )}
                >
                  {getTabLabel(tab)}
                </button>
              );
            })}
          </div>
          <div className="text-[10px] font-mono text-slate-400 hidden md:block px-2">
            Mã dự án: #{activeProject.id.slice(0, 6).toUpperCase()}
          </div>
        </div>
      )}

      {/* MAIN CONTAINER */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 min-h-0">
        
        {/* IF ALL PROJECTS IS SELECTED */}
        {selectedProjectId === 'all' ? (
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="bg-white border border-zinc-200 rounded-none p-6 shadow-xs">
              <h2 className="text-lg font-black text-zinc-900 tracking-tight mb-2 uppercase text-sm">Chào mừng đến với Hệ thống Quản lý Dự Án</h2>
              <p className="text-zinc-500 text-xs leading-relaxed max-w-3xl">
                Hệ thống giúp theo dõi chi tiết từng sự vụ (Công việc, Lỗi kỹ thuật, Yêu cầu hỗ trợ, Bảo dưỡng định kỳ, Sửa chữa thiết bị) liên kết trực tiếp tới tài nguyên của bệnh viện như Khoa phòng, Thiết bị y tế, và Tài sản.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {uniqueProjects.map(proj => {
                const projTasks = allTasksFromApp.filter(t => t.projectId === proj.id);
                const openCount = projTasks.filter(t => t.status !== 'completed').length;
                const canUserManage = isAdmin || proj.creatorId === currentUser.uid || proj.memberRoles?.[currentUser.uid] === 'Quản trị viên';

                return (
                  <div 
                    key={proj.id} 
                    className="bg-white border border-zinc-200 rounded-none hover:border-tmmc-light hover:shadow-md transition-all duration-300 flex flex-col justify-between h-[215px] p-5 relative group"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-extrabold text-zinc-900 text-sm tracking-tight line-clamp-1">📁 {proj.name}</h3>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {canUserManage && (
                            <div className="flex items-center gap-0.5 bg-zinc-100/60 border border-zinc-200/50 rounded-none p-0.5">
                              <button
                                onClick={() => setEditingProject(proj)}
                                className="p-1 text-zinc-500 hover:text-tmmc-light hover:bg-white rounded transition-all cursor-pointer"
                                title="Sửa dự án"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => {
                                  setProjectToDelete(proj);
                                  setIsDeleteProjectConfirmOpen(true);
                                }}
                                className="p-1 text-zinc-500 hover:text-rose-600 hover:bg-white rounded transition-all cursor-pointer"
                                title="Xóa dự án"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          <Badge variant="default" className="text-[9px] uppercase px-2 py-0.5 shrink-0 bg-tmmc-light/10 text-tmmc-light border-tmmc-light/20">
                            {projTasks.length} Vấn đề
                          </Badge>
                        </div>
                      </div>
                      <p className="text-zinc-500 text-xs mt-3 line-clamp-3 leading-relaxed">{proj.description || 'Không có mô tả chi tiết.'}</p>
                    </div>

                    <div className="flex items-center justify-between border-t border-zinc-100 pt-3 mt-4">
                      <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse"></span>
                        {openCount} đang mở
                      </span>
                      <button 
                        onClick={() => {
                          setSelectedProjectId(proj.id);
                          setActiveTab('overview');
                        }}
                        className="h-8 text-xs font-bold shrink-0 bg-tmmc-dark hover:bg-tmmc-dark/90 text-white rounded-none px-4 flex items-center justify-center gap-1 shadow-sm shadow-tmmc-dark/10 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 whitespace-nowrap cursor-pointer select-none"
                      >
                        Truy cập dự án
                        <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {uniqueProjects.length === 0 && (
                <div className="col-span-full py-20 text-center flex flex-col items-center">
                  <div className="w-16 h-16 bg-zinc-100 rounded-none flex items-center justify-center mb-4">
                    <Folder className="w-8 h-8 text-zinc-400" />
                  </div>
                  <p className="text-zinc-500 font-bold uppercase text-xs tracking-wider">Chưa có dự án nào được tạo</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ACTIVE PROJECT LAYOUT */
          <div className="max-w-7xl mx-auto h-full">
            
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* LEFT: Project Details & Tracker Status */}
                <div className="lg:col-span-8 space-y-6">
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4">
                    <div>
                      <span className="text-[10px] font-extrabold text-tmmc-light uppercase tracking-widest">Tổng quan dự án</span>
                      <h2 className="text-xl font-black text-zinc-900 tracking-tight mt-1">{activeProject?.name}</h2>
                      <p className="text-zinc-500 text-xs leading-relaxed mt-2.5 whitespace-pre-line bg-zinc-50 p-3 rounded-none border border-zinc-100">
                        {activeProject?.description || 'Chưa có mô tả chi tiết.'}
                      </p>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                      <div className="bg-[#F8FAFC] border border-zinc-200/60 rounded-none p-3 text-center">
                        <span className="text-2xl font-black text-zinc-950 block">{stats.total}</span>
                        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Tổng vấn đề</span>
                      </div>
                      <div className="bg-amber-50/50 border border-amber-100 rounded-none p-3 text-center">
                        <span className="text-2xl font-black text-amber-600 block">{stats.open}</span>
                        <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider">Đang mở</span>
                      </div>
                      <div className="bg-emerald-50/50 border border-emerald-100 rounded-none p-3 text-center">
                        <span className="text-2xl font-black text-emerald-600 block">{stats.closed}</span>
                        <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">Đã đóng</span>
                      </div>
                      <div className="bg-rose-50/50 border border-rose-100 rounded-none p-3 text-center">
                        <span className="text-2xl font-black text-rose-600 block">{stats.high}</span>
                        <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider">Ưu tiên cao</span>
                      </div>
                    </div>
                  </div>

                  {/* Redmine Tracker Summary Table */}
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs">
                    <h3 className="text-xs font-black uppercase text-zinc-400 tracking-widest mb-4 border-b border-zinc-100 pb-2.5">
                      Theo dõi vấn đề (Issue Tracking)
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b border-zinc-200 text-zinc-400 uppercase tracking-wider font-extrabold">
                            <th className="py-2.5">Loại vấn đề</th>
                            <th className="py-2.5 text-center">Đang mở</th>
                            <th className="py-2.5 text-center">Đã đóng</th>
                            <th className="py-2.5 text-center">Tổng số</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 font-medium">
                          {(['feature', 'bug', 'support', 'maintenance', 'repair'] as const).map(tracker => {
                            const trTasks = filteredTasksByProject.filter(t => t.tracker === tracker || (tracker === 'feature' && !t.tracker));
                            const trOpen = trTasks.filter(t => t.status !== 'completed').length;
                            const trClosed = trTasks.filter(t => t.status === 'completed').length;
                            return (
                              <tr key={tracker} className="hover:bg-zinc-50/50">
                                <td className="py-2.5 font-bold flex items-center gap-2">
                                  <span className={cn("w-2 h-2 rounded-full", getTrackerColor(tracker))} />
                                  {getTrackerLabel(tracker)}
                                </td>
                                <td className="py-2.5 text-center text-amber-600 font-bold">{trOpen}</td>
                                <td className="py-2.5 text-center text-emerald-600 font-bold">{trClosed}</td>
                                <td className="py-2.5 text-center font-black text-zinc-950">{trTasks.length}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* RIGHT: Project Members list */}
                <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
                    <h3 className="text-xs font-black uppercase text-zinc-400 tracking-widest"> Thành viên ({activeProject?.memberIds.length || 0})</h3>
                    {canManageProject && (
                      <button 
                        onClick={() => setActiveTab('members')}
                        className="text-[10px] font-extrabold text-tmmc-light uppercase tracking-wider hover:underline"
                      >
                        Thiết lập
                      </button>
                    )}
                  </div>
                  
                  <div className="space-y-3.5">
                    {activeProject?.memberIds.map(memId => {
                      const user = users.find(u => u.uid === memId);
                      const role = activeProject.memberRoles[memId] || 'Nhân viên thực hiện';
                      if (!user) return null;
                      return (
                        <div key={memId} className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center font-bold text-xs text-zinc-600 uppercase">
                              {user.photoURL ? (
                                <img src={user.photoURL} alt={user.displayName} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                              ) : (
                                user.displayName.slice(0, 2)
                              )}
                            </div>
                            <div>
                              <span className="text-xs font-bold text-zinc-900 block">{user.displayName}</span>
                              <span className="text-[10px] text-zinc-400 font-medium block truncate max-w-[150px]">{user.email}</span>
                            </div>
                          </div>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 bg-zinc-100 text-zinc-500 rounded-full tracking-wide">
                            {role}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            )}

            {/* ISSUES TAB */}
            {activeTab === 'issues' && (
              <div className="space-y-4">
                
                {/* FILTERS */}
                <div className="bg-white border border-zinc-200 rounded-none p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                    <div className="flex items-center gap-1.5 text-zinc-500 font-black text-xs uppercase tracking-wider">
                      <Filter className="w-4 h-4" />
                      Bộ lọc tìm kiếm nâng cao
                    </div>
                    {(filterTracker !== 'all' || filterStatus !== 'all' || filterPriority !== 'all' || filterAssignee !== 'all' || filterDepartment !== 'all' || issueSearch !== '') && (
                      <button 
                        onClick={() => {
                          setIssueSearch('');
                          setFilterTracker('all');
                          setFilterStatus('all');
                          setFilterPriority('all');
                          setFilterAssignee('all');
                          setFilterDepartment('all');
                        }}
                        className="text-[10px] font-bold text-rose-500 uppercase hover:underline"
                      >
                        Xóa tất cả bộ lọc
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
                    
                    {/* Search bar */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
                      <input 
                        type="text" 
                        placeholder="Tìm tiêu đề, nội dung, mã..." 
                        value={issueSearch}
                        onChange={e => setIssueSearch(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800"
                      />
                    </div>

                    {/* Tracker Filter */}
                    <div>
                      <select 
                        value={filterTracker}
                        onChange={e => setFilterTracker(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800"
                      >
                        <option value="all">🔍 Loại vấn đề: Tất cả</option>
                        <option value="feature">✨ Công việc</option>
                        <option value="bug">🐛 Lỗi kỹ thuật</option>
                        <option value="support">📞 Hỗ trợ</option>
                        <option value="maintenance">🔧 Bảo trì định kỳ</option>
                        <option value="repair">🛠️ Sửa chữa</option>
                      </select>
                    </div>

                    {/* Status Filter */}
                    <div>
                      <select 
                        value={filterStatus}
                        onChange={e => setFilterStatus(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800"
                      >
                        <option value="all">🔍 Trạng thái: Tất cả</option>
                        <option value="todo">🟡 Cần làm (Mới)</option>
                        <option value="doing">🔵 Đang làm</option>
                        <option value="completed">🟢 Hoàn thành</option>
                        <option value="overdue">🔴 Quá hạn</option>
                      </select>
                    </div>

                    {/* Priority Filter */}
                    <div>
                      <select 
                        value={filterPriority}
                        onChange={e => setFilterPriority(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800"
                      >
                        <option value="all">🔍 Ưu tiên: Tất cả</option>
                        <option value="low">Thấp</option>
                        <option value="medium">Trung bình</option>
                        <option value="high">Cao</option>
                      </select>
                    </div>

                    {/* Assignee Filter */}
                    <div>
                      <select 
                        value={filterAssignee}
                        onChange={e => setFilterAssignee(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800"
                      >
                        <option value="all">🔍 Người thực hiện: Tất cả</option>
                        {users.map(u => (
                          <option key={u.uid} value={u.uid}>{u.displayName}</option>
                        ))}
                      </select>
                    </div>

                    {/* Department Filter */}
                    <div>
                      <select 
                        value={filterDepartment}
                        onChange={e => setFilterDepartment(e.target.value)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-none px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800"
                      >
                        <option value="all">🔍 Khoa phòng: Tất cả</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>

                  </div>
                </div>

                {/* ISSUES TABLE LIST */}
                <div className="bg-white border border-zinc-200 rounded-none overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse table-auto">
                      <thead>
                        <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-400 uppercase tracking-wider font-extrabold text-[10px]">
                          <th className="py-2.5 px-3 w-40 whitespace-nowrap">#ID</th>
                          <th className="py-2.5 px-3 w-32 whitespace-nowrap">Loại sự vụ</th>
                          <th className="py-2.5 px-3 w-28 whitespace-nowrap">Trạng thái</th>
                          <th className="py-2.5 px-3 w-24 whitespace-nowrap">Độ ưu tiên</th>
                          <th className="py-2.5 px-3 min-w-[250px]">Tiêu đề / Tóm tắt</th>
                          <th className="py-2.5 px-3 w-36 whitespace-nowrap">Người làm</th>
                          <th className="py-2.5 px-3 w-40 whitespace-nowrap">Khoa phòng</th>
                          <th className="py-2.5 px-3 w-52 whitespace-nowrap">TBYT & Tài sản liên kết</th>
                          <th className="py-2.5 px-3 w-20 text-center whitespace-nowrap">% Xong</th>
                          <th className="py-2.5 px-3 w-28 whitespace-nowrap">Hạn chót</th>
                          <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredIssues.map(issue => {
                          const assigneeUser = users.find(u => u.uid === issue.assigneeId);
                          const dept = departments.find(d => d.id === issue.departmentId);
                          return (
                            <tr 
                              key={issue.id} 
                              onClick={() => setSelectedIssue(issue)}
                              className="hover:bg-[#F8FAFC] cursor-pointer transition-colors group"
                            >
                              <td className="py-2 px-3 font-mono font-bold text-zinc-400 group-hover:text-tmmc-light whitespace-nowrap">
                                {issue.incidentId || `#${issue.id.slice(0,4)}`}
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <span className="flex items-center gap-1.5 font-bold text-zinc-700">
                                  <span className={cn("w-1.5 h-1.5 rounded-full", getTrackerColor(issue.tracker))} />
                                  {getTrackerLabel(issue.tracker)}
                                </span>
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <Badge variant={issue.status === 'completed' ? 'success' : issue.status === 'doing' ? 'info' : issue.status === 'overdue' ? 'error' : 'default'} className="text-[9px] px-1.5 py-0">
                                  {getVietnameseStatus(issue.status)}
                                </Badge>
                              </td>
                              <td className="py-2 px-3 font-bold whitespace-nowrap">
                                <span className={cn(
                                  issue.priority === 'high' ? 'text-rose-500' :
                                  issue.priority === 'medium' ? 'text-amber-500' : 'text-zinc-500'
                                )}>
                                  {issue.priority === 'high' ? 'Cao' : issue.priority === 'medium' ? 'T.Bình' : 'Thấp'}
                                </span>
                              </td>
                              <td className="py-2 px-3 font-extrabold text-zinc-900 group-hover:text-tmmc-light transition-colors leading-relaxed">
                                {issue.title}
                                {issue.commentsCount ? (
                                  <span className="inline-flex items-center gap-0.5 text-zinc-400 text-[10px] ml-2 font-normal">
                                    <MessageSquare className="w-3 h-3" />
                                    {issue.commentsCount}
                                  </span>
                                ) : null}
                              </td>
                              <td className="py-2 px-3 text-zinc-600 font-bold whitespace-nowrap">
                                {assigneeUser ? assigneeUser.displayName : <span className="text-zinc-300 italic font-medium">Chưa giao</span>}
                              </td>
                              <td className="py-2 px-3 text-zinc-500 font-medium truncate max-w-[180px] whitespace-nowrap" title={dept ? dept.name : ''}>
                                {dept ? dept.name : <span className="text-zinc-300">-</span>}
                              </td>
                              <td className="py-2 px-3">
                                <div className="space-y-0.5 text-[10px] font-bold">
                                  {issue.deviceName && (
                                    <div className="text-tmmc-light flex items-center gap-1 truncate max-w-[220px] whitespace-nowrap" title={issue.deviceName}>
                                      <Wrench className="w-2.5 h-2.5 shrink-0" />
                                      TBYT: {issue.deviceName}
                                    </div>
                                  )}
                                  {issue.assetName && (
                                    <div className="text-amber-600 flex items-center gap-1 truncate max-w-[220px] whitespace-nowrap" title={issue.assetName}>
                                      <Briefcase className="w-2.5 h-2.5 shrink-0" />
                                      TS: {issue.assetName}
                                    </div>
                                  )}
                                  {!issue.deviceName && !issue.assetName && (
                                    <span className="text-zinc-300 italic font-medium whitespace-nowrap">Không liên kết</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-3 text-center whitespace-nowrap">
                                <div className="w-full bg-zinc-100 rounded-full h-1.5 max-w-[60px] mx-auto overflow-hidden">
                                  <div 
                                    className="bg-tmmc-dark h-1.5 rounded-full" 
                                    style={{ width: `${issue.doneRatio || 0}%` }}
                                  />
                                </div>
                                <span className="text-[9px] font-mono font-extrabold text-zinc-500 mt-0.5 block">
                                  {issue.doneRatio || 0}%
                                </span>
                              </td>
                              <td className="py-2 px-3 font-bold text-zinc-500 whitespace-nowrap">
                                {issue.dueDate ? format(issue.dueDate.toDate(), 'dd/MM/yyyy') : '-'}
                              </td>
                              <td className="py-2 px-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-center gap-1.5">
                                  {issue.creatorId === currentUser.uid || currentUser.role === 'owner' || currentUser.email === 'nguyendinhtri1987@gmail.com' ? (
                                    <>
                                      <button
                                        onClick={() => setEditingIssue(issue)}
                                        className="p-1 text-zinc-400 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded transition-all cursor-pointer"
                                        title="Sửa công việc"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => {
                                          setIssueToDelete(issue);
                                          setIsDeleteIssueConfirmOpen(true);
                                        }}
                                        className="p-1 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-all cursor-pointer"
                                        title="Xóa công việc"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-[10px] font-bold text-zinc-300 italic">Không có quyền</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}

                        {filteredIssues.length === 0 && (
                          <tr>
                            <td colSpan={11} className="py-16 text-center">
                              <div className="flex flex-col items-center justify-center">
                                <Search className="w-8 h-8 text-zinc-300 mb-2.5" />
                                <p className="text-zinc-400 font-black uppercase tracking-widest text-[10px]">Không tìm thấy vấn đề nào phù hợp bộ lọc</p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* KANBAN TAB */}
            {activeTab === 'kanban' && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 h-full items-start">
                {(['todo', 'doing', 'completed', 'overdue'] as TaskStatus[]).map(status => {
                  const statusTasks = filteredTasksByProject.filter(t => t.status === status);
                  return (
                    <div 
                      key={status} 
                      className={cn(
                        "bg-[#EDF2F7] border border-zinc-200 rounded-none p-3 flex flex-col max-h-[700px] transition-all duration-200",
                        dragOverStatus === status && "bg-tmmc-light/10 border-tmmc-light ring-2 ring-tmmc-light/20"
                      )}
                      onDragOver={(e) => {
                        e.preventDefault();
                      }}
                      onDragEnter={(e) => {
                        e.preventDefault();
                        setDragOverStatus(status);
                      }}
                      onDragLeave={() => {
                        if (dragOverStatus === status) {
                          setDragOverStatus(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverStatus(null);
                        const taskId = e.dataTransfer.getData("text/plain");
                        if (taskId) {
                          handleUpdateIssueStatus(taskId, status);
                        }
                      }}
                    >
                      <div className="flex items-center justify-between mb-3 px-1">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "w-2.5 h-2.5 rounded-full",
                            status === 'todo' ? 'bg-zinc-400' :
                            status === 'doing' ? 'bg-tmmc-light' :
                            status === 'completed' ? 'bg-emerald-500' : 'bg-rose-500'
                          )} />
                          <h3 className="font-extrabold text-xs text-zinc-900 uppercase tracking-wider">{getVietnameseStatus(status)}</h3>
                        </div>
                        <Badge className="bg-zinc-200 text-zinc-700 font-extrabold text-[10px]">
                          {statusTasks.length}
                        </Badge>
                      </div>

                      <div className="space-y-3 overflow-y-auto max-h-[600px] pr-1 scrollbar-thin">
                        {statusTasks.map(task => {
                          const assigneeUser = users.find(u => u.uid === task.assigneeId);
                          return (
                            <Card 
                              key={task.id}
                              onClick={() => setSelectedIssue(task)}
                              className="p-3.5 border-zinc-200 hover:border-tmmc-light shadow-xs cursor-pointer hover:shadow-sm transition-all relative group"
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData("text/plain", task.id);
                                e.dataTransfer.effectAllowed = "move";
                              }}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className={cn("text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full tracking-wider border", 
                                  task.tracker === 'bug' ? 'bg-red-50 text-red-600 border-red-100' :
                                  task.tracker === 'support' ? 'bg-purple-50 text-purple-600 border-purple-100' :
                                  task.tracker === 'maintenance' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                  task.tracker === 'repair' ? 'bg-tmmc-light/10 text-tmmc-light border-tmmc-light/20' :
                                  'bg-tmmc-light/10 text-tmmc-light border-tmmc-light/20'
                                )}>
                                  {getTrackerLabel(task.tracker)}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  {(task.creatorId === currentUser.uid || currentUser.role === 'owner' || currentUser.email === 'nguyendinhtri1987@gmail.com') && (
                                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 bg-zinc-100/60 border border-zinc-200/50 rounded-none p-0.5 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        onClick={() => setEditingIssue(task)}
                                        className="p-0.5 text-zinc-500 hover:text-tmmc-light hover:bg-white rounded transition-all cursor-pointer"
                                        title="Sửa công việc"
                                      >
                                        <Edit2 className="w-2.5 h-2.5" />
                                      </button>
                                      <button
                                        onClick={() => {
                                          setIssueToDelete(task);
                                          setIsDeleteIssueConfirmOpen(true);
                                        }}
                                        className="p-0.5 text-zinc-500 hover:text-rose-600 hover:bg-white rounded transition-all cursor-pointer"
                                        title="Xóa công việc"
                                      >
                                        <Trash2 className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  )}
                                  <Badge variant={task.priority === 'high' ? 'error' : 'default'} className="text-[8px] py-0 scale-90">
                                    {task.priority === 'high' ? 'CAO' : task.priority === 'medium' ? 'TB' : 'THẤP'}
                                  </Badge>
                                </div>
                              </div>

                              <h4 className="font-black text-zinc-900 text-xs mt-2 line-clamp-2 leading-relaxed tracking-tight group-hover:text-tmmc-light transition-colors">
                                {task.title}
                              </h4>

                              <div className="flex items-center justify-between mt-3.5 pt-2.5 border-t border-zinc-100 text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5">
                                  <User className="w-3 h-3 text-zinc-300 shrink-0" />
                                  <span className="truncate max-w-[80px]">
                                    {assigneeUser ? assigneeUser.displayName : 'Chưa giao'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-zinc-300 shrink-0" />
                                  <span>{task.dueDate ? format(task.dueDate.toDate(), 'dd/MM') : '-'}</span>
                                </div>
                              </div>
                            </Card>
                          );
                        })}

                        {statusTasks.length === 0 && (
                          <div className="border-2 border-dashed border-zinc-200 rounded-none py-8 text-center text-[10px] font-bold text-zinc-400 uppercase tracking-wider bg-zinc-50/50">
                            Kéo thả vào đây
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* GANTT TAB */}
            {activeTab === 'gantt' && (
              <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4 overflow-hidden">
                <div className="border-b border-zinc-100 pb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase text-zinc-400 tracking-widest">Biểu đồ tiến độ Gantt (Gantt Chart)</h3>
                  <div className="flex items-center gap-4 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                    <div className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 bg-tmmc-dark rounded-xs" />
                      Công việc chung
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 bg-rose-600 rounded-xs" />
                      Lỗi kỹ thuật
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 bg-amber-500 rounded-xs" />
                      Bảo trì / Sửa chữa
                    </div>
                  </div>
                </div>

                {filteredTasksByProject.length === 0 ? (
                  <div className="py-20 text-center text-zinc-400 uppercase font-black tracking-widest text-xs">
                    Chưa có công việc nào để vẽ biểu đồ Gantt
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <div className="min-w-[800px] divide-y divide-zinc-200 border border-zinc-200 rounded-none">
                      
                      {/* Header row */}
                      <div className="flex bg-zinc-50 text-[10px] font-extrabold uppercase tracking-widest text-zinc-500 font-mono">
                        <div className="w-1/3 py-2.5 px-4 border-r border-zinc-200">Nhiệm vụ & Người thực hiện</div>
                        <div className="w-2/3 py-2.5 px-4 flex justify-between relative">
                          <span>Tuần 1</span>
                          <span>Tuần 2</span>
                          <span>Tuần 3</span>
                          <span>Tuần 4</span>
                        </div>
                      </div>

                      {/* Content rows */}
                      <div className="divide-y divide-zinc-100 bg-white">
                        {filteredTasksByProject.map(task => {
                          const start = task.startDate ? task.startDate.toDate() : task.createdAt.toDate();
                          const due = task.dueDate ? task.dueDate.toDate() : addDays(start, 7);
                          const totalDays = Math.max(differenceInDays(due, start), 1);
                          const assigneeUser = users.find(u => u.uid === task.assigneeId);

                          // Generate random/pseudo-static visual bars within weeks for Gantt representation
                          const startPercent = Math.min(Math.max((start.getDate() % 15) * 4, 2), 40);
                          const widthPercent = Math.min(Math.max(totalDays * 3.5, 10), 100 - startPercent);

                          return (
                            <div key={task.id} className="flex hover:bg-zinc-50/50 items-center font-semibold text-xs">
                              {/* Left sidebar: issue details */}
                              <div className="w-1/3 py-3 px-4 border-r border-zinc-200 flex flex-col justify-center gap-1">
                                <span 
                                  onClick={() => setSelectedIssue(task)}
                                  className="font-extrabold text-zinc-950 hover:text-tmmc-light cursor-pointer line-clamp-1"
                                >
                                  {task.title}
                                </span>
                                <div className="flex items-center justify-between text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                                  <span>{assigneeUser ? assigneeUser.displayName : 'Chưa giao'}</span>
                                  <span>{task.doneRatio || 0}% Xong</span>
                                </div>
                              </div>

                              {/* Right column: Timeline bar */}
                              <div className="w-2/3 py-3 px-4 relative h-12 flex items-center">
                                {/* Dotted grid lines */}
                                <div className="absolute inset-0 flex justify-between pointer-events-none opacity-25 px-4">
                                  <div className="border-l border-dashed border-zinc-400 h-full" />
                                  <div className="border-l border-dashed border-zinc-400 h-full" />
                                  <div className="border-l border-dashed border-zinc-400 h-full" />
                                  <div className="border-l border-dashed border-zinc-400 h-full" />
                                </div>

                                {/* Horizontal Gantt Bar */}
                                <div 
                                  className="absolute h-6 rounded-none shadow-xs overflow-hidden flex items-center bg-zinc-100 border border-zinc-200"
                                  style={{ left: `${startPercent}%`, width: `${widthPercent}%` }}
                                >
                                  {/* Progress fill */}
                                  <div 
                                    className={cn(
                                      "h-full opacity-90 transition-all",
                                      task.tracker === 'bug' ? 'bg-rose-500' :
                                      task.tracker === 'maintenance' || task.tracker === 'repair' ? 'bg-amber-500' :
                                      'bg-tmmc-dark'
                                    )}
                                    style={{ width: `${task.doneRatio || 0}%` }}
                                  />
                                  {/* Text overlay if bar is wide enough */}
                                  {widthPercent > 20 && (
                                    <span className="absolute left-2.5 right-2.5 font-black uppercase text-[8px] tracking-widest text-zinc-900 pointer-events-none truncate text-center mix-blend-difference">
                                      {format(start, 'dd/MM')} - {format(due, 'dd/MM')}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CALENDAR TAB */}
            {activeTab === 'calendar' && (
              <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <h3 className="text-xs font-black uppercase text-zinc-400 tracking-widest">Lịch hạn chót công việc</h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 bg-zinc-100 text-zinc-500 rounded-full">
                    Tháng {format(new Date(), 'MM/yyyy')}
                  </span>
                </div>

                {/* Calendar Grid representation of current month */}
                {(() => {
                  const today = new Date();
                  const startOfCurrentMonth = startOfMonth(today);
                  const endOfCurrentMonth = endOfMonth(today);
                  const daysInMonth = eachDayOfInterval({ start: startOfCurrentMonth, end: endOfCurrentMonth });

                  return (
                    <div className="grid grid-cols-7 gap-2.5 text-center">
                      {/* Weekday headers */}
                      {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(day => (
                        <div key={day} className="text-[10px] font-black text-zinc-400 uppercase tracking-wider py-1">{day}</div>
                      ))}

                      {/* Day cells */}
                      {daysInMonth.map((day, idx) => {
                        const dayTasks = filteredTasksByProject.filter(t => {
                          if (!t.dueDate) return false;
                          const dDate = t.dueDate.toDate();
                          return dDate.getDate() === day.getDate() && dDate.getMonth() === day.getMonth() && dDate.getFullYear() === day.getFullYear();
                        });

                        return (
                          <div 
                            key={idx} 
                            className={cn(
                              "min-h-[85px] border border-zinc-200/80 rounded-none p-1.5 flex flex-col justify-between text-left",
                              day.getDate() === today.getDate() && day.getMonth() === today.getMonth() ? 'bg-tmmc-light/5 border-tmmc-light/40 shadow-sm' : 'bg-zinc-50/20'
                            )}
                          >
                            <span className={cn(
                              "text-[11px] font-mono font-extrabold text-zinc-500",
                              day.getDate() === today.getDate() && day.getMonth() === today.getMonth() ? 'text-tmmc-light bg-tmmc-light/10 px-1.5 py-0.5 rounded-full inline-block text-center w-7 h-5' : ''
                            )}>
                              {day.getDate()}
                            </span>
                            
                            <div className="space-y-1 mt-1.5">
                              {dayTasks.map(t => (
                                <div 
                                  key={t.id}
                                  onClick={() => setSelectedIssue(t)}
                                  className={cn(
                                    "text-[9px] font-bold p-1 rounded-none cursor-pointer truncate max-w-full leading-tight border transition-colors",
                                    t.tracker === 'bug' ? 'bg-rose-50 text-rose-600 border-rose-100 hover:bg-rose-100' :
                                    t.tracker === 'maintenance' || t.tracker === 'repair' ? 'bg-amber-50 text-amber-600 border-amber-100 hover:bg-amber-100' :
                                    'bg-tmmc-light/10 text-tmmc-light border-tmmc-light/20 hover:bg-tmmc-light/20'
                                  )}
                                  title={t.title}
                                >
                                  {t.title}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ACTIVITY TAB */}
            {activeTab === 'activity' && (
              <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4 max-w-3xl mx-auto">
                <div className="border-b border-zinc-100 pb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase text-zinc-400 tracking-widest">Nhật ký hoạt động hệ thống</h3>
                  <span className="text-[10px] font-bold text-zinc-400 bg-zinc-100 px-2 py-0.5 rounded-full">
                    {filteredActivities.length} thao tác
                  </span>
                </div>

                {filteredActivities.length === 0 ? (
                  <div className="py-20 text-center text-zinc-400 uppercase font-black tracking-widest text-xs">
                    Chưa có nhật ký hoạt động nào được ghi nhận cho dự án này
                  </div>
                ) : (
                  <div className="relative border-l-2 border-zinc-100 pl-6 space-y-6">
                    {filteredActivities.map((act) => {
                      const activityDate = act.createdAt?.toDate ? act.createdAt.toDate() : (act.createdAt ? new Date(act.createdAt) : new Date());
                      const relatedTask = allTasksFromApp.find(t => t.id === act.taskId);
                      
                      // Assign color accents depending on action type
                      const isCreate = act.type === 'create';
                      const isDelete = act.type === 'delete';
                      const isUpdate = act.type === 'update';

                      return (
                        <div key={act.id} className="relative group">
                          {/* Timeline dot */}
                          <div className={cn(
                            "absolute -left-[31px] top-1 w-2.5 h-2.5 rounded-full border-4 border-white outline-2 transition-transform group-hover:scale-125",
                            isCreate ? "bg-emerald-500 outline-emerald-100" :
                            isDelete ? "bg-rose-500 outline-rose-100" :
                            "bg-tmmc-light outline-tmmc-light/20"
                          )} />
                          
                          <div className="bg-zinc-50/50 hover:bg-zinc-50 border border-zinc-100 rounded-none p-3 transition-colors">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-zinc-800">
                                  {act.userDisplayName || 'Thành viên'}
                                </span>
                                <span className="text-[10px] text-zinc-400 font-bold">
                                  ({act.userId === currentUser.uid ? 'Bạn' : 'Nhân viên'})
                                </span>
                              </div>
                              <span className="text-[9px] text-zinc-400 font-mono font-bold tracking-tight">
                                {format(activityDate, 'dd/MM/yyyy HH:mm:ss')}
                              </span>
                            </div>

                            <div className="text-xs text-zinc-700 mt-2 whitespace-pre-wrap leading-relaxed font-medium">
                              {/* If task is clickable (exists) and not deleted, make it a link */}
                              {relatedTask ? (
                                <div>
                                  <span 
                                    onClick={() => setSelectedIssue(relatedTask)}
                                    className="text-tmmc-light hover:underline cursor-pointer font-extrabold mr-1.5 inline-block"
                                  >
                                    #{act.taskIncidentId || relatedTask.incidentId}
                                  </span>
                                  {act.content ? (
                                    // Strip leading tags if any, or render text cleanly
                                    <span>{act.content.replace(/🆕|🔧|❌/g, '').trim()}</span>
                                  ) : (
                                    <span>thao tác trên công việc</span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-zinc-600">{act.content}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* WIKI TAB */}
            {activeTab === 'wiki' && (
              <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4 max-w-4xl mx-auto">
                <div className="border-b border-zinc-100 pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-tmmc-light" />
                    {isEditingWiki ? (
                      <input 
                        type="text" 
                        value={wikiTitle}
                        onChange={e => setWikiTitle(e.target.value)}
                        className="font-black text-zinc-900 border-b border-zinc-300 focus:outline-none focus:border-tmmc-light text-sm"
                      />
                    ) : (
                      <h2 className="text-sm font-black uppercase text-zinc-900 tracking-wider">{wikiTitle}</h2>
                    )}
                  </div>

                  <div>
                    {isEditingWiki ? (
                      <div className="flex items-center gap-2">
                        <Button 
                          size="xs" 
                          variant="secondary"
                          onClick={() => {
                            setIsEditingWiki(false);
                            if (wikiPages.length > 0) {
                              setWikiTitle(wikiPages[0].title);
                              setWikiContent(wikiPages[0].content);
                            }
                          }}
                          className="h-7 text-[10px] font-bold"
                        >
                          Hủy
                        </Button>
                        <Button 
                          size="xs"
                          onClick={handleSaveWiki}
                          className="h-7 text-[10px] font-bold bg-tmmc-dark text-white"
                        >
                          Lưu Wiki
                        </Button>
                      </div>
                    ) : (
                      <Button 
                        size="xs" 
                        variant="outline"
                        onClick={() => {
                          setIsEditingWiki(true);
                        }}
                        className="h-7 text-[10px] font-bold"
                      >
                        <Edit2 className="w-3 h-3 mr-1" />
                        Chỉnh sửa Wiki
                      </Button>
                    )}
                  </div>
                </div>

                {isEditingWiki ? (
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Nội dung tài liệu (Markdown hỗ trợ):</label>
                    <textarea 
                      value={wikiContent}
                      onChange={e => setWikiContent(e.target.value)}
                      rows={12}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-none p-4 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800"
                      placeholder="Viết nội dung tài liệu hướng dẫn ở đây..."
                    />
                  </div>
                ) : (
                  <div className="prose max-w-none text-zinc-600 text-xs leading-relaxed whitespace-pre-line bg-[#FAFAFC] border border-zinc-100 rounded-none p-5">
                    {wikiContent}
                  </div>
                )}
              </div>
            )}

            {/* MEMBERS TAB */}
            {activeTab === 'members' && (
              <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4 max-w-4xl mx-auto">
                <div className="border-b border-zinc-100 pb-3">
                  <h3 className="text-xs font-black uppercase text-zinc-400 tracking-widest">Cấu hình thành viên dự án</h3>
                </div>

                <div className="space-y-6">
                  {/* List of active members and roles */}
                  <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-none overflow-hidden">
                    {activeProject?.memberIds.map(memId => {
                      const user = users.find(u => u.uid === memId);
                      const currentRole = activeProject.memberRoles[memId] || 'Nhân viên thực hiện';
                      if (!user) return null;

                      return (
                        <div key={memId} className="flex items-center justify-between p-3.5 hover:bg-zinc-50/30">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center font-bold text-xs text-zinc-600 uppercase">
                              {user.displayName.slice(0, 2)}
                            </div>
                            <div>
                              <span className="text-xs font-black text-zinc-900 block">{user.displayName}</span>
                              <span className="text-[10px] text-zinc-400 font-bold block">{user.email}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <select 
                              value={currentRole}
                              onChange={async (e) => {
                                if (!canManageProject) return;
                                try {
                                  const updatedRoles = { ...activeProject.memberRoles, [memId]: e.target.value };
                                  await updateDoc(doc(db, 'projects', selectedProjectId), {
                                    memberRoles: updatedRoles
                                  });
                                  showToast('Đã cập nhật vai trò thành viên!', 'success');
                                } catch (err) {
                                  showToast('Không có quyền thay đổi!', 'error');
                                }
                              }}
                              disabled={!canManageProject}
                              className="bg-zinc-50 border border-zinc-200 rounded-none py-1 px-2 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-700 disabled:opacity-60 cursor-pointer"
                            >
                              <option value="Quản trị viên">Quản trị viên</option>
                              <option value="Nhân viên thực hiện">Nhân viên thực hiện</option>
                              <option value="Người báo cáo">Người báo cáo</option>
                            </select>

                            {canManageProject && memId !== activeProject.creatorId && (
                              <button 
                                onClick={async () => {
                                  try {
                                    const updatedMembers = activeProject.memberIds.filter(id => id !== memId);
                                    const updatedRoles = { ...activeProject.memberRoles };
                                    delete updatedRoles[memId];

                                    await updateDoc(doc(db, 'projects', selectedProjectId), {
                                      memberIds: updatedMembers,
                                      memberRoles: updatedRoles
                                    });
                                    showToast('Đã xóa thành viên khỏi dự án!', 'success');
                                  } catch (err) {
                                    showToast('Lỗi khi xóa thành viên!', 'error');
                                  }
                                }}
                                className="p-1.5 text-zinc-400 hover:text-rose-500 hover:bg-rose-50 rounded-none transition-all"
                                title="Xóa khỏi dự án"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Member block */}
                  {canManageProject && (
                    <div className="bg-[#F8FAFC] border border-zinc-200 rounded-none p-4 space-y-3.5">
                      <h4 className="text-xs font-black uppercase text-zinc-800 tracking-wider">Thêm thành viên mới vào dự án</h4>
                      <div className="flex flex-wrap items-center gap-3">
                        <select 
                          id="add-member-select"
                          className="bg-white border border-zinc-200 rounded-none py-1.5 px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer flex-1 min-w-[200px]"
                        >
                          <option value="">-- Chọn thành viên muốn thêm --</option>
                          {users.filter(u => !activeProject?.memberIds.includes(u.uid)).map(u => (
                            <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>
                          ))}
                        </select>
                        <Button 
                          onClick={async () => {
                            const selectEl = document.getElementById('add-member-select') as HTMLSelectElement;
                            const userId = selectEl?.value;
                            if (!userId) {
                              showToast('Vui lòng chọn một thành viên!', 'error');
                              return;
                            }

                            try {
                              const updatedMembers = [...activeProject.memberIds, userId];
                              const updatedRoles = { ...activeProject.memberRoles, [userId]: 'Nhân viên thực hiện' };

                              await updateDoc(doc(db, 'projects', selectedProjectId), {
                                memberIds: updatedMembers,
                                memberRoles: updatedRoles
                              });
                              showToast('Đã thêm thành viên vào dự án!', 'success');
                              if (selectEl) selectEl.value = '';
                            } catch (err) {
                              showToast('Lỗi khi thêm thành viên!', 'error');
                            }
                          }}
                          className="h-9 px-4 text-xs font-bold bg-tmmc-dark text-white"
                        >
                          Thêm vào dự án
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* SYSTEM EMPLOYEE DIRECTORY & EMAIL MANAGER */}
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4">
                    <div className="border-b border-zinc-100 pb-3 flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h3 className="text-xs font-black uppercase text-zinc-800 tracking-widest flex items-center gap-2">
                          <Users className="w-4 h-4 text-tmmc-dark" />
                          Danh bạ & Quản lý Email Nhân viên Hệ thống ({users.length})
                        </h3>
                        <p className="text-[10px] text-zinc-400 font-bold block mt-0.5">
                          Giải pháp tự quản lý danh sách email và hồ sơ nhân viên khi hệ thống TTSG bị loại bỏ.
                        </p>
                      </div>

                      {canManageProject && (
                        <Button
                          size="xs"
                          onClick={() => {
                            setEmployeeForm({
                              displayName: '',
                              email: '',
                              role: 'member',
                              departmentId: ''
                            });
                            setIsEmployeeModalOpen(true);
                          }}
                          className="h-8 text-[11px] font-bold bg-tmmc-dark text-white"
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" />
                          Thêm Nhân viên & Email
                        </Button>
                      )}
                    </div>

                    {/* Search bar */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                      <Input
                        placeholder="Tìm kiếm nhân viên theo Tên hoặc Email..."
                        value={employeeSearchQuery}
                        onChange={e => setEmployeeSearchQuery(e.target.value)}
                        className="pl-9 text-xs"
                      />
                    </div>

                    {/* Employee Directory List */}
                    <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-none overflow-hidden max-h-[400px] overflow-y-auto scrollbar-thin">
                      {users
                        .filter(u => {
                          const queryStr = employeeSearchQuery.trim().toLowerCase();
                          if (!queryStr) return true;
                          return u.displayName.toLowerCase().includes(queryStr) || u.email.toLowerCase().includes(queryStr);
                        })
                        .map(u => {
                          const isProjectMember = activeProject?.memberIds.includes(u.uid);
                          const deptName = departments.find(d => d.id === u.departmentId)?.name || 'Chưa phân Khoa/Phòng';
                          
                          return (
                            <div key={u.uid} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 hover:bg-zinc-50/50 gap-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center font-bold text-xs text-zinc-600 uppercase">
                                  {u.displayName.slice(0, 2)}
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-black text-zinc-900 block">{u.displayName}</span>
                                    {isProjectMember && (
                                      <span className="text-[9px] font-bold bg-tmmc-light/10 text-tmmc-light border border-tmmc-light/20 px-1.5 py-0.2 rounded-full">
                                        Thành viên Dự án
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-zinc-500 font-bold block">{u.email || 'Chưa thiết lập email'}</span>
                                  <span className="text-[9px] text-zinc-400 font-semibold block uppercase mt-0.5">{deptName}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-auto">
                                {canManageProject && (
                                  <Button
                                    variant="secondary"
                                    size="xs"
                                    onClick={() => {
                                      setSelectedEmployeeForEdit(u);
                                      setEmployeeForm({
                                        displayName: u.displayName,
                                        email: u.email || '',
                                        role: u.role || 'member',
                                        departmentId: u.departmentId || ''
                                      });
                                    }}
                                    className="h-7 text-[10px] font-bold border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                                  >
                                    <Edit2 className="w-3 h-3 mr-1 text-zinc-500" />
                                    Sửa Email
                                  </Button>
                                )}

                                {!isProjectMember && canManageProject && (
                                  <Button
                                    size="xs"
                                    onClick={async () => {
                                      try {
                                        const updatedMembers = [...(activeProject?.memberIds || []), u.uid];
                                        const updatedRoles = { ...(activeProject?.memberRoles || {}), [u.uid]: 'Nhân viên thực hiện' };

                                        await updateDoc(doc(db, 'projects', selectedProjectId), {
                                          memberIds: updatedMembers,
                                          memberRoles: updatedRoles
                                        });
                                        showToast(`Đã thêm ${u.displayName} vào dự án!`, 'success');
                                      } catch (err) {
                                        showToast('Lỗi khi thêm thành viên!', 'error');
                                      }
                                    }}
                                    className="h-7 text-[10px] font-bold bg-zinc-800 text-white"
                                  >
                                    Thêm vào Dự án
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}

                      {users.length === 0 && (
                        <div className="p-8 text-center text-zinc-400 text-xs font-bold uppercase tracking-wider">
                          Không tìm thấy nhân viên nào trong hệ thống
                        </div>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            )}

            {/* SETTINGS TAB */}
            {activeTab === 'settings' && canManageProject && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-7xl mx-auto items-start">
                
                {/* LEFT COLUMN: PROJECT SETTINGS & SMTP */}
                <div className="space-y-6">
                  {/* Basic settings */}
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-5">
                    <div className="border-b border-zinc-100 pb-3 flex items-center gap-2 text-zinc-800">
                      <Folder className="w-4 h-4 text-zinc-500" />
                      <h3 className="text-xs font-black uppercase tracking-widest">Cấu hình thông tin dự án</h3>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Cập nhật tên dự án:</label>
                        <Input 
                          value={activeProject?.name || ''}
                          onChange={async (e) => {
                            await updateDoc(doc(db, 'projects', selectedProjectId), { name: e.target.value });
                          }}
                          className="text-xs font-bold"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Cập nhật mô tả chi tiết:</label>
                        <Textarea 
                          value={activeProject?.description || ''}
                          onChange={async (e) => {
                            await updateDoc(doc(db, 'projects', selectedProjectId), { description: e.target.value });
                          }}
                          className="text-xs leading-relaxed"
                          rows={4}
                        />
                      </div>
                    </div>
                  </div>

                  {/* SMTP Notification Configuration */}
                  <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4">
                    <div className="border-b border-zinc-100 pb-3 flex items-center gap-2 text-tmmc-light">
                      <Mail className="w-4 h-4" />
                      <h3 className="text-xs font-black uppercase tracking-widest">Cấu hình kết nối SMTP</h3>
                    </div>

                    <p className="text-zinc-500 text-[11px] leading-relaxed">
                      Cài đặt thông tin gửi email thật qua máy chủ SMTP của bệnh viện (hoặc Gmail, Outlook).
                    </p>

                    <div className="space-y-4 pt-1">
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="col-span-2">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Máy chủ SMTP Host</label>
                          <Input 
                            placeholder="Ví dụ: pro46.emailserver.vn" 
                            value={smtpConfig.host}
                            onChange={(e) => setSmtpConfig(prev => ({ ...prev, host: e.target.value }))}
                            className="text-xs font-bold" 
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Cổng Port</label>
                          <Input 
                            placeholder="465" 
                            value={smtpConfig.port}
                            onChange={(e) => setSmtpConfig(prev => ({ ...prev, port: e.target.value }))}
                            className="text-xs font-bold font-mono" 
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 py-1">
                        <input 
                          type="checkbox"
                          id="smtp_secure_checkbox"
                          checked={smtpConfig.secure}
                          onChange={(e) => {
                            const isChecked = e.target.checked;
                            setSmtpConfig(prev => ({ 
                              ...prev, 
                              secure: isChecked,
                              port: isChecked ? '465' : prev.port === '465' ? '587' : prev.port
                            }));
                          }}
                          className="w-4 h-4 rounded border-zinc-300 text-tmmc-light focus:ring-tmmc-light cursor-pointer"
                        />
                        <label htmlFor="smtp_secure_checkbox" className="text-xs font-semibold text-zinc-700 cursor-pointer select-none">
                          Sử dụng giao thức mã hóa Secure SSL/TLS (Cổng 465)
                        </label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Tài khoản SMTP Username</label>
                          <Input 
                            placeholder="user@tmmchealthcare.com" 
                            value={smtpConfig.user}
                            onChange={(e) => setSmtpConfig(prev => ({ ...prev, user: e.target.value }))}
                            className="text-xs font-bold" 
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Mật khẩu SMTP Password</label>
                          <Input 
                            type="password" 
                            placeholder="••••••••••••" 
                            value={smtpConfig.pass}
                            onChange={(e) => setSmtpConfig(prev => ({ ...prev, pass: e.target.value }))}
                            className="text-xs font-bold font-mono" 
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Tên người gửi (From Name)</label>
                          <Input 
                            placeholder="Phòng Nhân sự TTSG" 
                            value={smtpConfig.fromName}
                            onChange={(e) => setSmtpConfig(prev => ({ ...prev, fromName: e.target.value }))}
                            className="text-xs font-bold" 
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Email người gửi (From Email - để trống nếu trùng user)</label>
                          <Input 
                            placeholder="user@tmmchealthcare.com" 
                            value={smtpConfig.fromEmail}
                            onChange={(e) => setSmtpConfig(prev => ({ ...prev, fromEmail: e.target.value }))}
                            className="text-xs font-bold" 
                          />
                        </div>
                      </div>

                      <div className="bg-tmmc-light/5 border border-tmmc-light/20 rounded-none p-2.5 text-[10px] text-tmmc-dark leading-relaxed font-semibold">
                        ℹ️ <strong>Nguyên tắc bảo mật:</strong> Nếu thông số SMTP trống hoặc lỗi kết nối, hệ thống sẽ tự động sử dụng máy chủ mô phỏng an toàn (Sandbox) để tránh làm gián đoạn trải nghiệm người dùng.
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <Button 
                          type="button"
                          variant="outline"
                          onClick={handleTestSMTP}
                          disabled={isTestingSmtp || !smtpConfig.host || !smtpConfig.user || !smtpConfig.pass}
                          className="h-9 text-xs font-bold flex-1 border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                        >
                          {isTestingSmtp ? 'Đang gửi thử...' : 'Gửi thử & Kiểm tra SMTP'}
                        </Button>
                        <Button 
                          type="button"
                          onClick={handleSaveSMTP}
                          disabled={isSavingSmtp}
                          className="h-9 text-xs font-bold flex-1 bg-tmmc-dark hover:bg-tmmc-dark/90 text-white"
                        >
                          {isSavingSmtp ? 'Đang lưu...' : 'Lưu cấu hình SMTP'}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Danger Zone */}
                  <div className="bg-rose-50/20 border border-rose-100 rounded-none p-5 space-y-3">
                    <div className="flex items-center gap-2 text-rose-600">
                      <ShieldAlert className="w-4 h-4" />
                      <h4 className="text-xs font-black uppercase tracking-wider">Hành động nguy hại</h4>
                    </div>
                    <p className="text-zinc-500 text-[11px] leading-relaxed">
                      Xóa hoàn toàn dự án này sẽ gỡ bỏ liên kết của tất cả các công việc bên trong. Hành động này không thể hoàn tác, vui lòng xác nhận kỹ lưỡng.
                    </p>
                    <Button 
                      variant="outline"
                      onClick={() => setIsDeleteProjectConfirmOpen(true)}
                      className="h-8 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold w-full md:w-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                      Xóa dự án vĩnh viễn
                    </Button>
                  </div>
                </div>

                {/* RIGHT COLUMN: EMAIL SENDING LOGS AUDIT TRAIL */}
                <div className="bg-white border border-zinc-200 rounded-none p-5 shadow-xs space-y-4">
                  <div className="border-b border-zinc-100 pb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-zinc-800">
                      <FileText className="w-4 h-4 text-zinc-500" />
                      <h3 className="text-xs font-black uppercase tracking-widest">Nhật ký gửi Email tự động ({emailLogs.length})</h3>
                    </div>
                    <span className="text-[9px] font-mono font-black text-tmmc-light uppercase tracking-widest bg-tmmc-light/10 px-2 py-0.5 rounded-full border border-tmmc-light/20">Cổng Outbound</span>
                  </div>

                  <p className="text-zinc-500 text-[11px] leading-relaxed">
                    Dưới đây là các email tự động đã được kích hoạt từ hệ thống. Bạn có thể bấm vào <strong>"Xem Email"</strong> để kiểm tra mẫu thiết kế gửi cho nhân viên.
                  </p>

                  <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-none overflow-hidden max-h-[480px] overflow-y-auto scrollbar-thin">
                    {emailLogs.filter(log => log.taskId && allTasksFromApp.some(t => t.id === log.taskId)).map(log => {
                      const isSimulated = log.status === 'simulated_success';
                      return (
                        <div key={log.id} className="p-3.5 hover:bg-zinc-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-extrabold text-zinc-900 truncate block max-w-[150px]">{log.recipientName}</span>
                              <span className="text-[10px] text-zinc-400 font-bold">({log.recipientEmail})</span>
                            </div>
                            <span className="text-zinc-600 font-semibold block truncate" title={log.subject}>{log.subject}</span>
                            <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                              <span>Mã: {log.incidentId || 'TBYT-INC'}</span>
                              <span>•</span>
                              <span>
                                {(() => {
                                  if (!log.sentAt) return '-';
                                  try {
                                    if (typeof log.sentAt.toDate === 'function') {
                                      return format(log.sentAt.toDate(), 'dd/MM/yyyy HH:mm:ss');
                                    }
                                    const d = new Date(log.sentAt);
                                    if (!isNaN(d.getTime())) {
                                      return format(d, 'dd/MM/yyyy HH:mm:ss');
                                    }
                                    return '-';
                                  } catch (e) {
                                    return '-';
                                  }
                                })()}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isSimulated ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-100 px-1.5 py-0.5 rounded-none">
                                <span className="w-1 h-1 rounded-full bg-amber-500" />
                                Đã mô phỏng
                              </span>
                            ) : log.status === 'sent' ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100 px-1.5 py-0.5 rounded-none">
                                <span className="w-1 h-1 rounded-full bg-emerald-500" />
                                Đã gửi (SMTP)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-100 px-1.5 py-0.5 rounded-none">
                                <span className="w-1 h-1 rounded-full bg-rose-500" />
                                Lỗi kết nối
                              </span>
                            )}

                            <Button 
                              variant="secondary" 
                              size="xs" 
                              onClick={() => setSelectedEmailPreview(log)}
                              className="h-7.5 text-[10px] font-bold border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                            >
                              Xem Email
                            </Button>
                          </div>
                        </div>
                      );
                    })}

                    {emailLogs.length === 0 && (
                      <div className="p-8 text-center text-zinc-400 text-[10px] font-black uppercase tracking-wider">
                        Không có lịch sử email nào được lưu nhận
                      </div>
                    )}
                  </div>
                </div>

              </div>
            )}

          </div>
        )}

      </div>

      {/* MODAL: CREATE PROJECT */}
      <Modal isOpen={isNewProjectModalOpen} onClose={() => setIsNewProjectModalOpen(false)} title="Tạo dự án mới">
        <form onSubmit={handleCreateProject} className="space-y-4">
          <Input 
            label="Tên dự án"
            placeholder="Nhập tên dự án (ví dụ: Bảo trì TBYT khoa Cấp cứu)..."
            value={projectForm.name}
            onChange={e => setProjectForm({ ...projectForm, name: e.target.value })}
            required
            className="text-xs font-bold"
          />
          <Textarea 
            label="Mô tả mục tiêu dự án"
            placeholder="Nêu chi tiết phạm vi và mục tiêu hoạt động của dự án..."
            value={projectForm.description}
            onChange={e => setProjectForm({ ...projectForm, description: e.target.value })}
            rows={4}
            required
            className="text-xs leading-relaxed"
          />

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Chọn các thành viên tham gia:</label>
            <div className="max-h-40 overflow-y-auto border border-zinc-200 rounded-none p-3.5 space-y-2 bg-zinc-50">
              {users.map(u => (
                <label key={u.uid} className="flex items-center gap-2.5 text-xs font-bold text-zinc-700 cursor-pointer">
                  <input 
                    type="checkbox"
                    checked={projectForm.members.includes(u.uid)}
                    onChange={(e) => {
                      const updated = e.target.checked 
                        ? [...projectForm.members, u.uid]
                        : projectForm.members.filter(id => id !== u.uid);
                      setProjectForm({ ...projectForm, members: updated });
                    }}
                    className="rounded border-zinc-300 text-tmmc-dark focus:ring-tmmc-dark"
                  />
                  {u.displayName} ({u.role === 'owner' ? 'Owner' : 'Nhân viên'})
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-zinc-100">
            <Button variant="secondary" className="flex-1 text-xs font-bold" type="button" onClick={() => setIsNewProjectModalOpen(false)}>Hủy</Button>
            <Button className="flex-1 px-8 text-xs font-bold bg-tmmc-dark hover:bg-tmmc-dark/90 text-white" type="submit">Tạo dự án</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: EDIT PROJECT */}
      <Modal isOpen={editingProject !== null} onClose={() => setEditingProject(null)} title="Chỉnh sửa dự án">
        <form onSubmit={handleUpdateProject} className="space-y-4">
          <Input 
            label="Tên dự án"
            placeholder="Nhập tên dự án (ví dụ: Bảo trì TBYT khoa Cấp cứu)..."
            value={editProjectForm.name}
            onChange={e => setEditProjectForm({ ...editProjectForm, name: e.target.value })}
            required
            className="text-xs font-bold"
          />
          <Textarea 
            label="Mô tả mục tiêu dự án"
            placeholder="Nêu chi tiết phạm vi và mục tiêu hoạt động của dự án..."
            value={editProjectForm.description}
            onChange={e => setEditProjectForm({ ...editProjectForm, description: e.target.value })}
            rows={4}
            required
            className="text-xs leading-relaxed"
          />

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Chọn các thành viên tham gia:</label>
            <div className="max-h-40 overflow-y-auto border border-zinc-200 rounded-none p-3.5 space-y-2 bg-zinc-50">
              {users.map(u => (
                <label key={u.uid} className="flex items-center gap-2.5 text-xs font-bold text-zinc-700 cursor-pointer">
                  <input 
                    type="checkbox"
                    checked={editProjectForm.members.includes(u.uid)}
                    onChange={(e) => {
                      const updated = e.target.checked 
                        ? [...editProjectForm.members, u.uid]
                        : editProjectForm.members.filter(id => id !== u.uid);
                      setEditProjectForm({ ...editProjectForm, members: updated });
                    }}
                    className="rounded border-zinc-300 text-tmmc-dark focus:ring-tmmc-dark"
                  />
                  {u.displayName} ({u.role === 'owner' ? 'Owner' : 'Nhân viên'})
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-zinc-100">
            <Button variant="secondary" className="flex-1 text-xs font-bold" type="button" onClick={() => setEditingProject(null)}>Hủy</Button>
            <Button className="flex-1 px-8 text-xs font-bold bg-tmmc-dark hover:bg-tmmc-dark/90 text-white" type="submit">Lưu thay đổi</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CREATE ISSUE */}
      <Modal isOpen={isNewIssueModalOpen} onClose={() => setIsNewIssueModalOpen(false)} title="Báo cáo vấn đề mới">
        <form onSubmit={handleCreateIssue} className="space-y-4">
          
          <div className="grid grid-cols-2 gap-4">
            <SearchableSelect 
              label="Chọn dự án lưu trữ"
              placeholder="Chọn dự án..."
              options={uniqueProjects.map(p => ({ label: `[${getProject3DigitCode(p.id)}] ${p.name}`, value: p.id }))}
              value={issueForm.projectId}
              onChange={val => setIssueForm({ ...issueForm, projectId: val })}
              required
            />

            <SearchableSelect 
              label="Phân loại sự vụ"
              options={[
                { label: '✨ Công việc', value: 'feature' },
                { label: '🐛 Lỗi kỹ thuật', value: 'bug' },
                { label: '📞 Yêu cầu hỗ trợ', value: 'support' },
                { label: '🔧 Bảo trì định kỳ', value: 'maintenance' },
                { label: '🛠️ Sửa chữa khẩn cấp', value: 'repair' },
              ]}
              value={issueForm.tracker}
              onChange={val => setIssueForm({ ...issueForm, tracker: val })}
            />
          </div>

          <Input 
            label="Tiêu đề sự vụ"
            placeholder="Nêu tóm tắt ngắn gọn nội dung sự cố hoặc việc cần làm..."
            value={issueForm.title}
            onChange={e => setIssueForm({ ...issueForm, title: e.target.value })}
            required
            className="text-xs font-bold"
          />

          <div className="grid grid-cols-2 gap-4">
            <SearchableSelect 
              label="Mức độ ưu tiên"
              options={[
                { label: 'Thấp', value: 'low' },
                { label: 'Trung bình', value: 'medium' },
                { label: 'Cao (Quan trọng)', value: 'high' },
              ]}
              value={issueForm.priority}
              onChange={val => setIssueForm({ ...issueForm, priority: val as TaskPriority })}
            />

            <SearchableSelect 
              label="Trạng thái khởi tạo"
              options={[
                { label: 'Cần làm (Mới)', value: 'todo' },
                { label: 'Đang làm', value: 'doing' },
              ]}
              value={issueForm.status}
              onChange={val => setIssueForm({ ...issueForm, status: val as TaskStatus })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <SearchableSelect 
              label="Người được giao việc"
              placeholder="Chưa giao..."
              options={[
                { label: 'Chưa giao cho ai', value: '' },
                ...users.map(u => ({ label: u.displayName, value: u.uid }))
              ]}
              value={issueForm.assigneeId}
              onChange={val => setIssueForm({ ...issueForm, assigneeId: val })}
            />

            <SearchableSelect 
              label="Khoa phòng thụ lý"
              placeholder="Chọn khoa phòng..."
              options={getTreeSortedDepartments(departments)}
              value={issueForm.departmentId}
              onChange={val => setIssueForm({ ...issueForm, departmentId: val })}
            />
          </div>

          {/* LINKING CLINICAL EQUIPMENTS & ASSETS */}
          <div className="grid grid-cols-2 gap-4 bg-tmmc-light/5 p-3 rounded-none border border-tmmc-light/10">
            <SearchableSelect 
              label="Liên kết Thiết bị Y tế (TTSG)"
              placeholder="Không liên kết..."
              options={[
                { label: 'Không liên kết', value: '' },
                ...medicalEquipments.map(d => ({ label: `[${d.code || 'TBYT'}] ${d.name}`, value: d.id }))
              ]}
              value={issueForm.deviceId}
              onChange={val => setIssueForm({ ...issueForm, deviceId: val })}
            />

            <SearchableSelect 
              label="Liên kết Tài sản (Assets)"
              placeholder="Không liên kết..."
              options={[
                { label: 'Không liên kết', value: '' },
                ...assets.map(a => ({ label: `[${a.code || 'TS'}] ${a.name}`, value: a.id }))
              ]}
              value={issueForm.assetId}
              onChange={val => setIssueForm({ ...issueForm, assetId: val })}
            />
          </div>

          <div className="grid grid-cols-4 gap-4">
            <div className="col-span-2">
              <Input 
                label="Ngày bắt đầu"
                type="date"
                value={issueForm.startDate}
                onChange={e => setIssueForm({ ...issueForm, startDate: e.target.value })}
                required
              />
            </div>
            <div className="col-span-2">
              <Input 
                label="Hạn chót hoàn thành"
                type="date"
                value={issueForm.dueDate}
                onChange={e => setIssueForm({ ...issueForm, dueDate: e.target.value })}
                helperText="Để trống nếu người được gán tự tính toán sau"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input 
              label="Thời gian ước tính (Giờ)"
              type="number"
              value={issueForm.estimatedHours}
              onChange={e => setIssueForm({ ...issueForm, estimatedHours: Number(e.target.value) })}
              min={1}
            />
            <div className="space-y-1">
              <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Phần trăm hoàn thành (%):</label>
              <select 
                value={issueForm.doneRatio}
                onChange={e => setIssueForm({ ...issueForm, doneRatio: Number(e.target.value) })}
                className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer"
              >
                {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(val => (
                  <option key={val} value={val}>{val}%</option>
                ))}
              </select>
            </div>
          </div>

          <Textarea 
            label="Nội dung mô tả chi tiết sự vụ"
            placeholder="Nêu chi tiết biểu hiện sự cố, các bước tái hiện, hoặc chỉ dẫn công việc chi tiết..."
            value={issueForm.description}
            onChange={e => setIssueForm({ ...issueForm, description: e.target.value })}
            rows={4}
            required
            className="text-xs leading-relaxed"
          />

          <div className="flex gap-3 pt-4 border-t border-zinc-100">
            <Button variant="secondary" className="flex-1 text-xs font-bold" type="button" onClick={() => setIsNewIssueModalOpen(false)}>Hủy</Button>
            <Button className="flex-1 px-8 text-xs font-bold bg-tmmc-dark hover:bg-tmmc-dark/90 text-white" type="submit">Báo cáo vấn đề</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: EDIT ISSUE */}
      <Modal isOpen={editingIssue !== null} onClose={() => setEditingIssue(null)} title="Chỉnh sửa công việc / sự vụ">
        <form onSubmit={handleUpdateIssue} className="space-y-4">
          
          <div className="grid grid-cols-2 gap-4">
            <SearchableSelect 
              label="Chọn dự án lưu trữ"
              placeholder="Chọn dự án..."
              options={uniqueProjects.map(p => ({ label: `[${getProject3DigitCode(p.id)}] ${p.name}`, value: p.id }))}
              value={editIssueForm.projectId}
              onChange={val => setEditIssueForm({ ...editIssueForm, projectId: val })}
              required
              disabled
            />

            <SearchableSelect 
              label="Phân loại sự vụ"
              options={[
                { label: '✨ Công việc', value: 'feature' },
                { label: '🐛 Lỗi kỹ thuật', value: 'bug' },
                { label: '📞 Yêu cầu hỗ trợ', value: 'support' },
                { label: '🔧 Bảo trì định kỳ', value: 'maintenance' },
                { label: '🛠️ Sửa chữa khẩn cấp', value: 'repair' },
              ]}
              value={editIssueForm.tracker}
              onChange={val => setEditIssueForm({ ...editIssueForm, tracker: val })}
            />
          </div>

          <Input 
            label="Tiêu đề sự vụ"
            placeholder="Nêu tóm tắt ngắn gọn nội dung sự cố hoặc việc cần làm..."
            value={editIssueForm.title}
            onChange={e => setEditIssueForm({ ...editIssueForm, title: e.target.value })}
            required
            className="text-xs font-bold"
          />

          <div className="grid grid-cols-2 gap-4">
            <SearchableSelect 
              label="Mức độ ưu tiên"
              options={[
                { label: 'Thấp', value: 'low' },
                { label: 'Trung bình', value: 'medium' },
                { label: 'Cao (Quan trọng)', value: 'high' },
              ]}
              value={editIssueForm.priority}
              onChange={val => setEditIssueForm({ ...editIssueForm, priority: val as TaskPriority })}
            />

            <SearchableSelect 
              label="Trạng thái"
              options={[
                { label: 'Cần làm (Mới)', value: 'todo' },
                { label: 'Đang làm', value: 'doing' },
                { label: 'Đã hoàn thành', value: 'completed' },
                { label: 'Trễ hạn', value: 'overdue' },
              ]}
              value={editIssueForm.status}
              onChange={val => setEditIssueForm({ ...editIssueForm, status: val as TaskStatus })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <SearchableSelect 
              label="Người được giao việc"
              placeholder="Chưa giao..."
              options={[
                { label: 'Chưa giao cho ai', value: '' },
                ...users.map(u => ({ label: u.displayName, value: u.uid }))
              ]}
              value={editIssueForm.assigneeId}
              onChange={val => setEditIssueForm({ ...editIssueForm, assigneeId: val })}
            />

            <SearchableSelect 
              label="Khoa phòng thụ lý"
              placeholder="Chọn khoa phòng..."
              options={getTreeSortedDepartments(departments)}
              value={editIssueForm.departmentId}
              onChange={val => setEditIssueForm({ ...editIssueForm, departmentId: val })}
            />
          </div>

          {/* LINKING CLINICAL EQUIPMENTS & ASSETS */}
          <div className="grid grid-cols-2 gap-4 bg-tmmc-light/5 p-3 rounded-none border border-tmmc-light/10">
            <SearchableSelect 
              label="Liên kết Thiết bị Y tế (TTSG)"
              placeholder="Không liên kết..."
              options={[
                { label: 'Không liên kết', value: '' },
                ...medicalEquipments.map(d => ({ label: `[${d.code || 'TBYT'}] ${d.name}`, value: d.id }))
              ]}
              value={editIssueForm.deviceId}
              onChange={val => setEditIssueForm({ ...editIssueForm, deviceId: val })}
            />

            <SearchableSelect 
              label="Liên kết Tài sản (Assets)"
              placeholder="Không liên kết..."
              options={[
                { label: 'Không liên kết', value: '' },
                ...assets.map(a => ({ label: `[${a.code || 'TS'}] ${a.name}`, value: a.id }))
              ]}
              value={editIssueForm.assetId}
              onChange={val => setEditIssueForm({ ...editIssueForm, assetId: val })}
            />
          </div>

          <div className="grid grid-cols-4 gap-4">
            <div className="col-span-2">
              <Input 
                label="Ngày bắt đầu"
                type="date"
                value={editIssueForm.startDate}
                onChange={e => setEditIssueForm({ ...editIssueForm, startDate: e.target.value })}
                required
              />
            </div>
            <div className="col-span-2">
              <Input 
                label="Hạn chót hoàn thành"
                type="date"
                value={editIssueForm.dueDate}
                onChange={e => setEditIssueForm({ ...editIssueForm, dueDate: e.target.value })}
                helperText="Để trống nếu người được gán tự tính toán sau"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input 
              label="Thời gian ước tính (Giờ)"
              type="number"
              value={editIssueForm.estimatedHours}
              onChange={e => setEditIssueForm({ ...editIssueForm, estimatedHours: Number(e.target.value) })}
              min={1}
            />
            <div className="space-y-1">
              <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">Phần trăm hoàn thành (%):</label>
              <select 
                value={editIssueForm.doneRatio}
                onChange={e => setEditIssueForm({ ...editIssueForm, doneRatio: Number(e.target.value) })}
                className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer"
              >
                {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(val => (
                  <option key={val} value={val}>{val}%</option>
                ))}
              </select>
            </div>
          </div>

          <Textarea 
            label="Nội dung mô tả chi tiết sự vụ"
            placeholder="Nêu chi tiết biểu hiện sự cố, các bước tái hiện, hoặc chỉ dẫn công việc chi tiết..."
            value={editIssueForm.description}
            onChange={e => setEditIssueForm({ ...editIssueForm, description: e.target.value })}
            rows={4}
            required
            className="text-xs leading-relaxed"
          />

          <div className="flex gap-3 pt-4 border-t border-zinc-100">
            <Button variant="secondary" className="flex-1 text-xs font-bold" type="button" onClick={() => setEditingIssue(null)}>Hủy</Button>
            <Button className="flex-1 px-8 text-xs font-bold bg-tmmc-dark hover:bg-tmmc-dark/90 text-white" type="submit">Lưu thay đổi</Button>
          </div>
        </form>
      </Modal>

      {/* CONFIRMATION MODAL FOR DELETING ISSUE */}
      <Modal isOpen={isDeleteIssueConfirmOpen} onClose={() => setIsDeleteIssueConfirmOpen(false)} title="Xác nhận xóa công việc / sự vụ">
        <div className="space-y-4">
          <p className="text-xs text-zinc-600 leading-relaxed">
            Bạn có thực sự chắc chắn muốn xóa vĩnh viễn công việc / sự vụ này không? Hành động này sẽ loại bỏ toàn bộ dữ liệu, lịch sử bình luận và các email liên quan khỏi hệ thống và không thể hoàn tác.
          </p>
          <div className="flex gap-3 pt-3 border-t border-zinc-100">
            <Button variant="secondary" className="flex-1 text-xs font-bold" onClick={() => setIsDeleteIssueConfirmOpen(false)}>Hủy bỏ</Button>
            <Button className="flex-1 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white" onClick={handleDeleteIssue}>Đồng ý xóa</Button>
          </div>
        </div>
      </Modal>

      {/* DETAIL DRAWER FOR ACTIVE ISSUE (REDMINE STYLE) */}
      {selectedIssue && (
        <IssueDetailModal 
          isOpen={!!selectedIssue}
          onClose={() => setSelectedIssue(null)}
          issue={selectedIssue}
          users={users}
          departments={departments}
          medicalEquipments={medicalEquipments}
          assets={assets}
          currentUser={currentUser}
          isAdmin={isAdmin}
          projectRole={projectRole}
          onUpdateStatus={handleUpdateIssueStatus}
          onNotifyTaskChange={notifyTaskChange}
        />
      )}

      {/* CONFIRMATION MODALS */}
      <Modal isOpen={isDeleteProjectConfirmOpen} onClose={() => setIsDeleteProjectConfirmOpen(false)} title="Xác nhận xóa dự án">
        <div className="space-y-4">
          <p className="text-xs text-zinc-600 leading-relaxed">
            Bạn có thực sự chắc chắn muốn xóa vĩnh viễn dự án này không? Tất cả các nội dung wiki, thiết lập thành viên sẽ bị loại bỏ hoàn toàn.
          </p>
          <div className="flex gap-3 pt-3 border-t border-zinc-100">
            <Button variant="secondary" className="flex-1 text-xs font-bold" onClick={() => setIsDeleteProjectConfirmOpen(false)}>Hủy bỏ</Button>
            <Button className="flex-1 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white" onClick={handleDeleteProject}>Đồng ý xóa</Button>
          </div>
        </div>
      </Modal>

      {/* ADD EMPLOYEE MODAL */}
      <Modal isOpen={isEmployeeModalOpen} onClose={() => setIsEmployeeModalOpen(false)} title="Đăng ký thêm Nhân viên & Email Hệ thống">
        <form onSubmit={handleCreateEmployee} className="space-y-4">
          <p className="text-[11px] text-zinc-500 leading-relaxed font-semibold">
            Tạo mới hồ sơ nhân sự vào cơ sở dữ liệu hệ thống. Sau khi tạo, nhân viên này có thể được gán dự án, nhận nhiệm vụ và nhận email thông báo tự động từ hệ thống.
          </p>

          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Họ và tên nhân viên:</label>
              <Input
                placeholder="VD: Nguyễn Văn A"
                value={employeeForm.displayName}
                onChange={e => setEmployeeForm({ ...employeeForm, displayName: e.target.value })}
                className="text-xs font-bold"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Địa chỉ Email:</label>
              <Input
                type="email"
                placeholder="VD: nguyenvana@gmail.com"
                value={employeeForm.email}
                onChange={e => setEmployeeForm({ ...employeeForm, email: e.target.value })}
                className="text-xs font-bold"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Vai trò hệ thống:</label>
              <select
                value={employeeForm.role}
                onChange={e => setEmployeeForm({ ...employeeForm, role: e.target.value as any })}
                className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer"
              >
                <option value="member">Thành viên thường (Nhân viên thực hiện)</option>
                <option value="leader">Quản lý dự án (Leader)</option>
                <option value="it_staff">Chuyên viên CNTT (IT Staff)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Khoa / Phòng ban:</label>
              <select
                value={employeeForm.departmentId}
                onChange={e => setEmployeeForm({ ...employeeForm, departmentId: e.target.value })}
                className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer"
              >
                <option value="">-- Chọn Khoa / Phòng --</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-3 pt-3 border-t border-zinc-100">
            <Button
              type="button"
              variant="secondary"
              className="flex-1 text-xs font-bold h-9"
              onClick={() => setIsEmployeeModalOpen(false)}
            >
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              className="flex-1 text-xs font-bold bg-tmmc-dark hover:bg-tmmc-dark/90 text-white h-9"
            >
              Đăng ký Nhân viên
            </Button>
          </div>
        </form>
      </Modal>

      {/* EDIT EMPLOYEE MODAL */}
      <Modal isOpen={!!selectedEmployeeForEdit} onClose={() => setSelectedEmployeeForEdit(null)} title="Cập nhật thông tin & Email nhân viên">
        <form onSubmit={handleUpdateEmployee} className="space-y-4">
          <p className="text-[11px] text-zinc-500 leading-relaxed font-semibold">
            Chỉnh sửa tên và địa chỉ Email nhận thông báo của nhân viên trong cơ sở dữ liệu hệ thống.
          </p>

          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Họ và tên nhân viên:</label>
              <Input
                placeholder="VD: Nguyễn Văn A"
                value={employeeForm.displayName}
                onChange={e => setEmployeeForm({ ...employeeForm, displayName: e.target.value })}
                className="text-xs font-bold"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Địa chỉ Email:</label>
              <Input
                type="email"
                placeholder="VD: nguyenvana@gmail.com"
                value={employeeForm.email}
                onChange={e => setEmployeeForm({ ...employeeForm, email: e.target.value })}
                className="text-xs font-bold"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Vai trò hệ thống:</label>
              <select
                value={employeeForm.role}
                onChange={e => setEmployeeForm({ ...employeeForm, role: e.target.value as any })}
                className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer"
              >
                <option value="member">Thành viên thường (Nhân viên thực hiện)</option>
                <option value="leader">Quản lý dự án (Leader)</option>
                <option value="it_staff">Chuyên viên CNTT (IT Staff)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Khoa / Phòng ban:</label>
              <select
                value={employeeForm.departmentId}
                onChange={e => setEmployeeForm({ ...employeeForm, departmentId: e.target.value })}
                className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer"
              >
                <option value="">-- Chọn Khoa / Phòng --</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-3 pt-3 border-t border-zinc-100">
            <Button
              type="button"
              variant="secondary"
              className="flex-1 text-xs font-bold h-9"
              onClick={() => setSelectedEmployeeForEdit(null)}
            >
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              className="flex-1 text-xs font-bold bg-tmmc-dark hover:bg-tmmc-dark/90 text-white h-9"
            >
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>

      {/* EMAIL PREVIEW MODAL */}
      <Modal isOpen={!!selectedEmailPreview} onClose={() => setSelectedEmailPreview(null)} title="Xem trước mẫu thiết kế Email" size="lg">
        <div className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          <div className="bg-zinc-50 border border-zinc-200 p-3.5 rounded-none space-y-1.5 text-xs text-zinc-600 font-semibold">
            <div>
              <span className="text-zinc-400 font-medium">Người nhận:</span> <strong className="text-zinc-900">{selectedEmailPreview?.recipientName}</strong> &lt;{selectedEmailPreview?.recipientEmail}&gt;
            </div>
            <div>
              <span className="text-zinc-400 font-medium">Tiêu đề:</span> <strong className="text-zinc-900">{(selectedEmailPreview?.subject || '').replace(/\[TTSG Redmine\]/g, '[TTSG]')}</strong>
            </div>
            <div>
              <span className="text-zinc-400 font-medium">Phương thức:</span> <span className="bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded text-[10px] uppercase font-black tracking-wider">Hệ thống gửi tự động</span>
            </div>
          </div>
          <div className="border border-zinc-200 rounded-none overflow-hidden shadow-xs bg-white">
            <div className="bg-zinc-100 px-4 py-2 border-b border-zinc-200 flex items-center justify-between text-[11px] font-bold text-zinc-500">
              <span>Mẫu thư HTML render trực quan</span>
              <span className="font-mono text-[10px]">HTML Rendered Canvas</span>
            </div>
            <div className="p-4 bg-zinc-100 flex justify-center">
              <div className="w-full max-w-[600px] bg-white border border-zinc-200/50 rounded-none shadow-xs overflow-hidden" dangerouslySetInnerHTML={{ __html: (selectedEmailPreview?.html || '').replace(/HỆ THỐNG QUẢN LÝ DỰ ÁN REDMINE - TTSG/g, 'HỆ THỐNG QUẢN LÝ TTSG').replace(/phân hệ bảo mật TTSG Redmine/gi, 'phân hệ bảo mật Hệ thống Quản lý TTSG') }} />
            </div>
          </div>
          <div className="flex justify-end pt-2 border-t border-zinc-100">
            <Button size="xs" onClick={() => setSelectedEmailPreview(null)} className="h-8 px-5 bg-zinc-800 text-white font-bold text-xs">Đóng xem trước</Button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

// COMPONENT: ISSUE DETAIL MODAL (REDMINE 2-COLUMN STRUCTURE)
interface IssueDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  issue: Task;
  users: UserProfile[];
  departments: Department[];
  medicalEquipments: any[];
  assets: any[];
  currentUser: UserProfile;
  isAdmin: boolean;
  projectRole: string;
  onUpdateStatus: (id: string, s: TaskStatus) => void;
  onNotifyTaskChange: (taskId: string, type: 'assign' | 'complete', assigneeId: string, triggerUserUid: string) => void;
}

const IssueDetailModal: React.FC<IssueDetailModalProps> = ({
  isOpen,
  onClose,
  issue,
  users,
  departments,
  medicalEquipments,
  assets,
  currentUser,
  isAdmin,
  projectRole,
  onUpdateStatus,
  onNotifyTaskChange
}) => {
  const { showToast } = useToast();
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Edit fields state
  const [editStatus, setEditStatus] = useState<TaskStatus>(issue.status);
  const [editAssignee, setEditAssignee] = useState(issue.assigneeId || '');
  const [editDoneRatio, setEditDoneRatio] = useState(issue.doneRatio || 0);
  const [editSpentHours, setEditSpentHours] = useState(issue.spentHours || 0);
  const [addSpentHours, setAddSpentHours] = useState(0);
  const [editDueDate, setEditDueDate] = useState(issue.dueDate ? (issue.dueDate.toDate ? format(issue.dueDate.toDate(), 'yyyy-MM-dd') : issue.dueDate) : '');

  useEffect(() => {
    // Reset edit states when issue changes
    setEditStatus(issue.status);
    setEditAssignee(issue.assigneeId || '');
    setEditDoneRatio(issue.doneRatio || 0);
    setEditSpentHours(issue.spentHours || 0);
    setAddSpentHours(0);
    setEditDueDate(issue.dueDate ? (issue.dueDate.toDate ? format(issue.dueDate.toDate(), 'yyyy-MM-dd') : issue.dueDate) : '');

    // Fetch comments & logs
    const q = query(collection(db, 'tasks', issue.id, 'comments'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TaskComment)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `tasks/${issue.id}/comments`);
    });

    return unsubscribe;
  }, [issue]);

  const handlePostUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingComment) return;

    // Check permissions
    const isCreator = issue.creatorId === currentUser.uid;
    const isAssignee = issue.assigneeId === currentUser.uid;
    if (!isCreator && !isAssignee && !isAdmin) {
      showToast('Bạn không có quyền cập nhật tiến độ công việc này! Chỉ người giao hoặc người thực hiện được gán mới có quyền.', 'error');
      return;
    }

    // Assignee constraints (only allow "Đang làm", "Hoàn thành" status changes, and cannot change Assignee)
    if (isAssignee && !isCreator && !isAdmin) {
      if (editStatus !== issue.status) {
        if (editStatus !== 'doing' && editStatus !== 'completed') {
          showToast('Người được giao việc chỉ được thay đổi trạng thái sang "Đang làm" hoặc "Hoàn thành"!', 'error');
          return;
        }
      }
      if (editAssignee !== (issue.assigneeId || '')) {
        showToast('Bạn không có quyền thay đổi người thực hiện!', 'error');
        return;
      }
    }

    setIsSubmittingComment(true);
    try {
      const logs: string[] = [];
      const updates: any = { updatedAt: serverTimestamp() };

      if (editStatus !== issue.status) {
        updates.status = editStatus;
        logs.push(`Trạng thái: **${getVietnameseStatus(issue.status)}** ➔ **${getVietnameseStatus(editStatus)}**`);
      }

      if (editAssignee !== (issue.assigneeId || '')) {
        updates.assigneeId = editAssignee || null;
        const oldName = users.find(u => u.uid === issue.assigneeId)?.displayName || 'Chưa giao';
        const newName = users.find(u => u.uid === editAssignee)?.displayName || 'Chưa giao';
        logs.push(`Người thực hiện: **${oldName}** ➔ **${newName}**`);
      }

      if (editDoneRatio !== (issue.doneRatio || 0)) {
        updates.doneRatio = Number(editDoneRatio);
        logs.push(`% Hoàn thành: **${issue.doneRatio || 0}%** ➔ **${editDoneRatio}%**`);
      }

      const oldDueDateStr = issue.dueDate ? (issue.dueDate.toDate ? format(issue.dueDate.toDate(), 'yyyy-MM-dd') : issue.dueDate) : '';
      if (editDueDate !== oldDueDateStr) {
        updates.dueDate = editDueDate ? Timestamp.fromDate(new Date(editDueDate)) : null;
        const oldDisplay = oldDueDateStr ? format(new Date(oldDueDateStr), 'dd/MM/yyyy') : 'Chưa thiết lập';
        const newDisplay = editDueDate ? format(new Date(editDueDate), 'dd/MM/yyyy') : 'Xóa hạn hoàn thành';
        logs.push(`Hạn chót hoàn thành: **${oldDisplay}** ➔ **${newDisplay}**`);
      }

      if (addSpentHours > 0) {
        const currentSpent = issue.spentHours || 0;
        const finalSpent = currentSpent + Number(addSpentHours);
        updates.spentHours = finalSpent;
        logs.push(`Đã ghi thêm **${addSpentHours} giờ** làm việc (Tổng chi: **${finalSpent} giờ**)`);
      }

      // If any updates happened
      if (Object.keys(updates).length > 1) {
        await updateDoc(doc(db, 'tasks', issue.id), updates);

        // Notify if assignee changed
        if (editAssignee && editAssignee !== (issue.assigneeId || '')) {
          onNotifyTaskChange(issue.id, 'assign', editAssignee, currentUser.uid);
        }

        // Notify if completed
        if (editStatus === 'completed' && issue.status !== 'completed') {
          onNotifyTaskChange(issue.id, 'complete', issue.creatorId || currentUser.uid, currentUser.uid);
        }
      }

      // Add text comment or logs to sub-collection
      const hasTextComment = newComment.trim().length > 0;
      if (hasTextComment || logs.length > 0) {
        const combinedContent = [
          ...logs,
          hasTextComment ? `💬 **Nội dung trao đổi:**\n${newComment.trim()}` : ''
        ].filter(Boolean).join('\n\n');

        await addDoc(collection(db, 'tasks', issue.id, 'comments'), {
          taskId: issue.id,
          userId: currentUser.uid,
          userDisplayName: currentUser.displayName,
          content: combinedContent,
          createdAt: serverTimestamp(),
          isSystemLog: logs.length > 0 && !hasTextComment
        });

        // Ghi nhật ký vào redmine_activities
        await addDoc(collection(db, 'redmine_activities'), {
          projectId: issue.projectId,
          taskId: issue.id,
          taskTitle: issue.title,
          taskIncidentId: issue.incidentId || '',
          userId: currentUser.uid,
          userDisplayName: currentUser.displayName,
          type: 'update',
          content: `📝 **Cập nhật tiến độ bởi ${currentUser.displayName}:**\n${combinedContent}`,
          createdAt: serverTimestamp()
        });

        // Increment comments count on task
        await updateDoc(doc(db, 'tasks', issue.id), {
          commentsCount: increment(1)
        });
      }

      showToast('Đã ghi nhận cập nhật và phản hồi!', 'success');
      setNewComment('');
      setAddSpentHours(0);
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tasks/${issue.id}/comments`);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const assigneeUser = users.find(u => u.uid === issue.assigneeId);
  const creatorUser = users.find(u => u.uid === issue.creatorId);
  const dept = departments.find(d => d.id === issue.departmentId);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Chi tiết vấn đề ${issue.incidentId || `#${issue.id.slice(0, 6).toUpperCase()}`}`} size="lg">
      <div className="space-y-6 max-h-[80vh] overflow-y-auto pr-1 scrollbar-thin text-xs text-zinc-700">
        
        {/* Tracker, Priority, Subject, Creator */}
        <div className="bg-zinc-50 border border-zinc-200 rounded-none p-4 space-y-2">
          <div className="flex items-center gap-2">
            <span className={cn("text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full border", 
              issue.tracker === 'bug' ? 'bg-red-50 text-red-600 border-red-100' :
              issue.tracker === 'support' ? 'bg-purple-50 text-purple-600 border-purple-100' :
              issue.tracker === 'maintenance' ? 'bg-amber-50 text-amber-600 border-amber-100' :
              issue.tracker === 'repair' ? 'bg-tmmc-light/10 text-tmmc-light border-tmmc-light/20' :
              'bg-tmmc-light/10 text-tmmc-light border-tmmc-light/20'
            )}>
              {getTrackerLabel(issue.tracker)}
            </span>
            <Badge variant={issue.status === 'completed' ? 'success' : issue.status === 'doing' ? 'info' : issue.status === 'overdue' ? 'error' : 'default'} className="text-[9px] px-1.5 py-0.5">
              {getVietnameseStatus(issue.status)}
            </Badge>
          </div>
          <h2 className="text-base font-black text-zinc-950 tracking-tight leading-snug">{issue.title}</h2>
          <div className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider flex items-center gap-1">
            <span>Báo cáo bởi: {creatorUser ? creatorUser.displayName : 'Hệ thống'}</span>
            <span>•</span>
            <span>Tạo ngày: {issue.createdAt ? format(issue.createdAt.toDate(), 'dd/MM/yyyy HH:mm') : '-'}</span>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block">Mô tả sự vụ chi tiết</h4>
          <div className="bg-[#FAFBFD] border border-zinc-200/80 rounded-none p-4 leading-relaxed whitespace-pre-line text-zinc-800 text-xs">
            {issue.description || <span className="text-zinc-300 italic">Không có mô tả chi tiết.</span>}
          </div>
        </div>

        {/* REDMINE 2-COLUMN ATTRIBUTE MATRIX TABLE */}
        <div className="space-y-1.5">
          <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block">Thuộc tính chi tiết (Metadata Grid)</h4>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 bg-zinc-50/50 border border-zinc-200 rounded-none p-4 font-semibold text-xs">
            
            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Người thực hiện:</span>
              <span className="text-zinc-900 font-bold">{assigneeUser ? assigneeUser.displayName : 'Chưa giao'}</span>
            </div>
            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Độ ưu tiên:</span>
              <span className={cn("font-bold", issue.priority === 'high' ? 'text-rose-600' : 'text-zinc-700')}>
                {issue.priority === 'high' ? 'Cao (Quan trọng)' : issue.priority === 'medium' ? 'Trung bình' : 'Thấp'}
              </span>
            </div>

            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">% Hoàn thành:</span>
              <span className="text-zinc-900 font-black">{issue.doneRatio || 0}%</span>
            </div>
            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Khoa phòng:</span>
              <span className="text-zinc-900 truncate max-w-[300px]" title={dept?.name}>{dept ? dept.name : '-'}</span>
            </div>

            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Thời gian ước lượng:</span>
              <span className="text-zinc-900 font-bold">{issue.estimatedHours || 0} giờ</span>
            </div>
            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Thời gian đã chi:</span>
              <span className="text-tmmc-light font-black">{issue.spentHours || 0} giờ</span>
            </div>

            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Thiết bị liên kết:</span>
              <span className="text-tmmc-light font-bold">{issue.deviceName ? `[TBYT] ${issue.deviceName}` : '-'}</span>
            </div>
            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Tài sản liên kết:</span>
              <span className="text-amber-600 font-bold">{issue.assetName ? `[TS] ${issue.assetName}` : '-'}</span>
            </div>

            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Ngày bắt đầu:</span>
              <span className="text-zinc-900">{issue.startDate ? format((issue.startDate as any).toDate(), 'dd/MM/yyyy') : '-'}</span>
            </div>
            <div className="flex justify-between border-b border-zinc-100 pb-1.5">
              <span className="text-zinc-400 font-medium">Hạn hoàn thành:</span>
              <span className="text-zinc-900">{issue.dueDate ? format(issue.dueDate.toDate(), 'dd/MM/yyyy') : '-'}</span>
            </div>

          </div>
        </div>

        {/* UPDATE FORM (REDMINE EDIT WORKFLOW) */}
        <div className="space-y-3 bg-tmmc-light/5 border border-tmmc-light/20 rounded-none p-4">
          <h3 className="text-[10px] font-black text-tmmc-light uppercase tracking-widest block">Ghi nhận tiến độ & Cập nhật</h3>
          
          {!issue.dueDate && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-none p-3 text-xs flex items-start gap-2.5 animate-pulse">
              <span className="text-sm">⚠️</span>
              <div className="space-y-0.5">
                <p className="font-extrabold uppercase text-[10px] tracking-wide">Yêu cầu phân tích và thiết lập Hạn hoàn thành</p>
                <p className="text-amber-700 leading-relaxed font-semibold text-[10px]">
                  {issue.assigneeId === currentUser.uid ? (
                    "Bạn đã được gán thực hiện công việc này. Vui lòng khảo sát nghiệp vụ, tự tính toán khối lượng và nhập Hạn hoàn thành bên dưới."
                  ) : (
                    "Công việc này chưa được thiết lập Hạn hoàn thành. Người thực hiện được gán sẽ phân tích và cập nhật thời hạn hoàn thành sau."
                  )}
                </p>
              </div>
            </div>
          )}

          {!(issue.creatorId === currentUser.uid || issue.assigneeId === currentUser.uid || isAdmin) ? (
            <div className="bg-zinc-100 border border-zinc-200 text-zinc-600 rounded-none p-3 text-xs flex items-center gap-2">
              <span>🔒</span>
              <p className="font-semibold leading-relaxed">
                Bạn đang ở chế độ <strong>Chỉ đọc</strong>. Chỉ có người giao việc (Người tạo) và người được giao thực hiện mới có quyền cập nhật tiến độ công việc này.
              </p>
            </div>
          ) : (
            <form onSubmit={handlePostUpdate} className="space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 md:gap-3.5">
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Cột trạng thái:</label>
                  <select 
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value as TaskStatus)}
                    className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 pr-8 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer"
                  >
                    {/* Restrict assignee options */}
                    {issue.assigneeId === currentUser.uid && issue.creatorId !== currentUser.uid && !isAdmin ? (
                      <>
                        {editStatus === 'todo' && <option value="todo">🟡 Cần làm (Mới)</option>}
                        <option value="doing">🔵 Đang làm</option>
                        <option value="completed">🟢 Hoàn thành</option>
                        {editStatus === 'overdue' && <option value="overdue">🔴 Quá hạn</option>}
                      </>
                    ) : (
                      <>
                        <option value="todo">🟡 Cần làm (Mới)</option>
                        <option value="doing">🔵 Đang làm</option>
                        <option value="completed">🟢 Hoàn thành</option>
                        <option value="overdue">🔴 Quá hạn</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Phân công cho:</label>
                  <select 
                    value={editAssignee}
                    onChange={e => setEditAssignee(e.target.value)}
                    disabled={issue.assigneeId === currentUser.uid && issue.creatorId !== currentUser.uid && !isAdmin}
                    className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 pr-8 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer disabled:bg-zinc-50 disabled:text-zinc-400 disabled:cursor-not-allowed"
                  >
                    <option value="">-- Chưa giao ai --</option>
                    {users.map(u => (
                      <option key={u.uid} value={u.uid}>{u.displayName}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Hạn hoàn thành:</label>
                  <Input 
                    type="date"
                    value={editDueDate}
                    onChange={e => setEditDueDate(e.target.value)}
                    className="py-1 px-2.5 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">% Tiến độ:</label>
                  <select 
                    value={editDoneRatio}
                    onChange={e => setEditDoneRatio(Number(e.target.value))}
                    className="w-full bg-white border border-zinc-200 rounded-none py-1.5 px-3 pr-8 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-tmmc-light text-zinc-800 cursor-pointer"
                  >
                    {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(p => (
                      <option key={p} value={p}>{p}%</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Ghi nhận giờ làm:</label>
                  <Input 
                    type="number"
                    value={addSpentHours}
                    onChange={e => setAddSpentHours(Number(e.target.value))}
                    min={0}
                    className="py-1 px-2.5 text-xs font-bold"
                    placeholder="+ Giờ thực hiện..."
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1">Nội dung trao đổi / Nhật ký chỉnh sửa:</label>
                <Textarea 
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  placeholder="Nhập ghi chú xử lý, báo cáo công việc hoặc đính kèm ý kiến..."
                  rows={3}
                  className="text-xs bg-white border border-zinc-200 leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2.5">
                <Button variant="secondary" size="xs" type="button" onClick={onClose} className="h-7.5 text-[10px] font-bold">Hủy</Button>
                <Button size="xs" type="submit" className="h-7.5 text-[10px] font-bold bg-tmmc-dark hover:bg-tmmc-dark/90 text-white" disabled={isSubmittingComment}>
                  Lưu cập nhật
                </Button>
              </div>

            </form>
          )}
        </div>

        {/* HISTORY TIMELINE LOGS (REDMINE STYLE) */}
        <div className="space-y-3">
          <h3 className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block">Lịch sử cập nhật & Phản hồi ({comments.length})</h3>
          <div className="border border-zinc-200 rounded-none overflow-hidden divide-y divide-zinc-100 bg-white">
            {comments.map((cmt, index) => (
              <div key={cmt.id} className={cn("p-4 space-y-1.5 text-xs", cmt.isSystemLog ? 'bg-[#FAFBFD]/80' : 'bg-white')}>
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-zinc-950 flex items-center gap-1.5">
                    {cmt.isSystemLog ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-tmmc-light" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    )}
                    {cmt.userDisplayName}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-wider">
                    #{index + 1} - {cmt.createdAt ? format((cmt.createdAt as any).toDate(), 'dd/MM/yyyy HH:mm') : '-'}
                  </span>
                </div>
                
                <div className="text-zinc-600 text-[11px] leading-relaxed whitespace-pre-line pl-3 border-l border-zinc-200">
                  {cmt.content}
                </div>
              </div>
            ))}

            {comments.length === 0 && (
              <div className="p-8 text-center text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                Chưa có trao đổi nào dưới vấn đề này
              </div>
            )}
          </div>
        </div>

      </div>
    </Modal>
  );
};

// HELPER TRANSLATOR FUNCTIONS
function getVietnameseStatus(s: TaskStatus) {
  switch (s) {
    case 'todo': return 'Cần làm (Mới)';
    case 'doing': return 'Đang thực hiện';
    case 'completed': return 'Đã hoàn thành';
    case 'overdue': return 'Trễ hạn';
    default: return s;
  }
}

function getTrackerLabel(t: string | undefined) {
  switch (t) {
    case 'bug': return '🐛 Lỗi kỹ thuật';
    case 'support': return '📞 Yêu cầu hỗ trợ';
    case 'maintenance': return '🔧 Bảo dưỡng';
    case 'repair': return '🛠️ Sửa chữa';
    case 'feature':
    default:
      return '✨ Công việc';
  }
}

function getTrackerColor(t: string | undefined) {
  switch (t) {
    case 'bug': return 'bg-rose-500';
    case 'support': return 'bg-purple-500';
    case 'maintenance': return 'bg-amber-500';
    case 'repair': return 'bg-tmmc-dark';
    case 'feature':
    default:
      return 'bg-tmmc-dark';
  }
}

function getTabLabel(tab: RedmineTab) {
  switch (tab) {
    case 'overview': return 'Tổng quan';
    case 'issues': return 'Vấn đề';
    case 'kanban': return 'Bảng Kanban';
    case 'gantt': return 'Biểu đồ Gantt';
    case 'calendar': return 'Lịch hạn';
    case 'activity': return 'Nhật ký';
    case 'wiki': return 'Tài liệu Wiki';
    case 'members': return 'Thành viên';
    case 'settings': return 'Cấu hình';
    default: return tab;
  }
}
