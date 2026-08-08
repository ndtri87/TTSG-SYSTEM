import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  getDocs,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { db } from '../lib/db';
import { UserProfile, ChatRoom, ChatMessage, Department } from '../types';
import { useToast } from './Toast';
import { 
  MessageSquare, 
  Send, 
  Image as ImageIcon, 
  Paperclip, 
  Smile, 
  Pin, 
  MoreVertical, 
  Search, 
  Plus, 
  Hash, 
  User, 
  Users, 
  CheckCheck, 
  Clock, 
  Trash2, 
  X, 
  Info, 
  Download,
  AlertCircle,
  FileText,
  Volume2,
  Bookmark,
  ChevronDown,
  Sparkles,
  PhoneCall,
  UserCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button, Input, Badge } from './UI';
import { useDatabase } from './FirebaseProvider';

interface ChatManagementProps {
  currentUser: any; // Auth user
  profile: UserProfile | null;
  users: UserProfile[];
  departments: Department[];
  activeRoomId?: string;
  setActiveRoomId?: (val: string) => void;
  lastReadRooms?: Record<string, number>;
  markRoomAsRead?: (roomId: string) => void;
}

export const ChatManagement: React.FC<ChatManagementProps> = ({
  currentUser,
  profile,
  users,
  departments,
  activeRoomId: propsActiveRoomId,
  setActiveRoomId: propsSetActiveRoomId,
  lastReadRooms: propsLastReadRooms,
  markRoomAsRead: propsMarkRoomAsRead
}) => {
  const { showToast } = useToast();
  const { rolePermissions, hasPermission } = useDatabase();
  const isTri = profile?.email === 'nguyendinhtri1987@gmail.com';
  const isAdmin = profile?.role === 'owner' || isTri || (profile?.roles && profile.roles.includes('owner'));
  const canEditChat = isAdmin || hasPermission('chat_edit');
  const canDeleteChat = isAdmin || hasPermission('chat_delete');
  
  // Local states as fallback
  const [localActiveRoomId, setLocalActiveRoomId] = useState<string>('');
  const activeRoomId = propsActiveRoomId !== undefined ? propsActiveRoomId : localActiveRoomId;
  const setActiveRoomId = propsSetActiveRoomId !== undefined ? propsSetActiveRoomId : setLocalActiveRoomId;

  const [localLastReadRooms, setLocalLastReadRooms] = useState<Record<string, number>>({});
  const lastReadRooms = propsLastReadRooms !== undefined ? propsLastReadRooms : localLastReadRooms;
  
  const fallbackMarkRoomAsRead = useCallback((roomId: string) => {
    setLocalLastReadRooms(prev => {
      const updated = { ...prev, [roomId]: Date.now() };
      localStorage.setItem(`chat_last_read_${currentUser?.uid}`, JSON.stringify(updated));
      return updated;
    });
  }, [currentUser?.uid]);

  const markRoomAsRead = propsMarkRoomAsRead !== undefined ? propsMarkRoomAsRead : fallbackMarkRoomAsRead;
  
  // States
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState<string>('');
  
  // Search and Filter states
  const [searchContactQuery, setSearchContactQuery] = useState<string>('');
  const [searchRoomQuery, setSearchRoomQuery] = useState<string>('');
  const [searchMessageQuery, setSearchMessageQuery] = useState<string>('');
  const [showSearchMsg, setShowSearchMsg] = useState<boolean>(false);
  const [leftTab, setLeftTab] = useState<'rooms' | 'users'>('rooms');
  
  // Attachment states
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    type: string;
    size: number;
    url: string; // Base64 or objectUrl
  } | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  
  // Custom channel creation modal state
  const [isNewChannelModalOpen, setIsNewChannelModalOpen] = useState<boolean>(false);
  const [newChannelName, setNewChannelName] = useState<string>('');
  const [newChannelDesc, setNewChannelDesc] = useState<string>('');
  const [selectedMembersForChannel, setSelectedMembersForChannel] = useState<string[]>([]);
  
  // Refs
  const messageEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Colors for placeholder avatars
  const avatarColors = [
    'bg-tmmc-dark text-white',
    'bg-emerald-500 text-white',
    'bg-purple-500 text-white',
    'bg-amber-500 text-white',
    'bg-rose-500 text-white',
    'bg-cyan-500 text-white',
    'bg-tmmc-dark text-white',
  ];

  // Helper code to get room avatar color/letters
  const getRoomAvatarMeta = (room: ChatRoom) => {
    if (room.isGroup) {
      const idx = room.name.length % avatarColors.length;
      return {
        className: avatarColors[idx],
        letters: room.name.substring(0, 2).toUpperCase()
      };
    } else {
      // DM
      const otherUserId = room.members.find(m => m !== currentUser?.uid) || '';
      const otherUser = users.find(u => u.uid === otherUserId);
      const name = otherUser?.displayName || 'Thành viên';
      const idx = name.length % avatarColors.length;
      return {
        className: avatarColors[idx],
        letters: name.substring(0, 2).toUpperCase(),
        photoURL: otherUser?.photoURL,
        displayName: name,
        role: otherUser?.role,
        departmentId: otherUser?.departmentId
      };
    }
  };

  // Sync / Listen to Rooms
  useEffect(() => {
    if (!currentUser) return;

    // Fetch all chatRooms where user is a member
    const q = query(
      collection(db, 'chatRooms'),
      orderBy('lastMessageAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allRooms = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as ChatRoom));
      
      // Filter client side to avoid manual indexing complexities
      const myRooms = allRooms.filter(r => isTri || r.members.includes(currentUser.uid));
      setRooms(myRooms);
    }, (error) => {
      console.error("Listening rooms error:", error);
    });

    return () => unsubscribe();
  }, [currentUser]);

  // Auto select general channel if exists and nothing is selected
  useEffect(() => {
    if (rooms.length > 0 && !activeRoomId) {
      // Try finding general Kênh chung
      const general = rooms.find(r => r.id === 'general' || r.name.toLowerCase().includes('chung'));
      if (general) {
        setActiveRoomId(general.id);
      } else {
        setActiveRoomId(rooms[0].id);
      }
    }
  }, [rooms, activeRoomId]);

  // Sync / Listen to Messages inside the active room
  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      return;
    }

    markRoomAsRead(activeRoomId);

    const q = query(
      collection(db, 'chatRooms', activeRoomId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as ChatMessage));
      setMessages(list);
      
      // Mark as read after receiving new messages in open channel
      markRoomAsRead(activeRoomId);
    }, (error) => {
      console.error("Listening messages error:", error);
    });

    return () => unsubscribe();
  }, [activeRoomId, markRoomAsRead]);

  // Scroll to bottom when messages list updates
  useEffect(() => {
    setTimeout(() => {
      messageEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }, [messages, activeRoomId]);

  // Handle auto-initializing default General Channel when rooms are first loaded
  useEffect(() => {
    if (rooms.length === 0 && currentUser && profile && users.length > 0) {
      createGeneralChannel();
    }
  }, [rooms, currentUser, users]);

  const createGeneralChannel = async () => {
    try {
      // Check if general channel actually exists
      const genRef = doc(db, 'chatRooms', 'general');
      const genSnap = await getDoc(genRef);
      if (!genSnap.exists()) {
        const uids = users.map(u => u.uid).filter(Boolean);
        // If owner/current user not in DB yet, add them
        if (currentUser && !uids.includes(currentUser.uid)) {
          uids.push(currentUser.uid);
        }
        await setDoc(genRef, {
          id: 'general',
          name: '📢 Kênh Chung Toàn Viện',
          description: 'Nơi giao lưu, trao đổi nghiệp vụ và thông báo quan trọng cho tất cả các khoa phòng của Bệnh viện Tâm Trí.',
          isGroup: true,
          members: uids,
          createdAt: serverTimestamp(),
          lastMessageAt: serverTimestamp(),
          lastMessageText: 'Chào mừng các đồng nghiệp đến với kênh chat toàn viện!',
          lastMessageSenderId: 'system',
          lastMessageSenderName: 'Hệ thống',
          avatarColor: 'bg-tmmc-dark'
        });
      }
    } catch (err) {
      console.error("Lỗi khi khởi tạo kênh chung:", err);
    }
  };

  // Send Message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newMessage.trim() && !attachedFile) return;

    if (!activeRoomId) {
      showToast('Chọn một cuộc hội thoại trước.', 'warning');
      return;
    }

    try {
      const msgData: Omit<ChatMessage, 'id'> = {
        roomId: activeRoomId,
        senderId: currentUser?.uid || '',
        senderName: profile?.displayName || currentUser?.displayName || 'Nhân viên',
        senderPhotoURL: profile?.photoURL || '',
        content: newMessage.trim(),
        createdAt: new Date(), // Local fallback or standard Timestamp
        type: attachedFile ? (attachedFile.type.startsWith('image/') ? 'image' : 'file') : 'text',
        fileUrl: attachedFile?.url || '',
        fileName: attachedFile?.name || '',
        reactions: {},
        isPinned: false
      };

      // Reset input & attachments instantly for fluid UX
      const textSent = newMessage.trim() || 'Đã gửi một tệp đính kèm';
      setNewMessage('');
      setAttachedFile(null);

      // Add to Firestore subcollection
      const msgRef = await addDoc(collection(db, 'chatRooms', activeRoomId, 'messages'), {
        ...msgData,
        createdAt: serverTimestamp()
      });

      // Update room last message info
      const roomRef = doc(db, 'chatRooms', activeRoomId);
      await updateDoc(roomRef, {
        lastMessageAt: serverTimestamp(),
        lastMessageText: textSent,
        lastMessageSenderId: currentUser.uid,
        lastMessageSenderName: profile?.displayName || currentUser?.displayName || 'Nhân viên'
      });

    } catch (err) {
      console.error("Lỗi gửi tin nhắn:", err);
      showToast('Gửi tin nhắn thất bại. Vui lòng thử lại.', 'error');
    }
  };

  // Direct Message setup
  const startDirectMessage = async (targetUser: UserProfile) => {
    if (!currentUser) return;
    if (targetUser.uid === currentUser.uid) {
      showToast('Bạn không thể tự nhắn tin cho chính mình.', 'info');
      return;
    }

    // Generate sorted ID for direct message space
    const sortedIds = [currentUser.uid, targetUser.uid].sort();
    const dmId = `dm_${sortedIds[0]}_${sortedIds[1]}`;

    try {
      const roomRef = doc(db, 'chatRooms', dmId);
      const roomSnap = await getDoc(roomRef);

      if (!roomSnap.exists()) {
        await setDoc(roomRef, {
          id: dmId,
          name: targetUser.displayName,
          isGroup: false,
          members: [currentUser.uid, targetUser.uid],
          createdAt: serverTimestamp(),
          lastMessageAt: serverTimestamp(),
          lastMessageText: 'Bắt đầu cuộc trò chuyện trực tiếp này.',
          lastMessageSenderId: 'system',
          lastMessageSenderName: 'Hệ thống'
        });
      }

      setActiveRoomId(dmId);
      setLeftTab('rooms');
      showToast(`Đã kết nối với ${targetUser.displayName}`, 'success');
    } catch (err) {
      console.error("Lỗi tạo DM:", err);
      showToast('Không thể bắt đầu chat cá nhân.', 'error');
    }
  };

  // Create custom group channel
  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditChat) {
      showToast('Bạn không có quyền tạo nhóm trò chuyện mới!', 'error');
      return;
    }
    if (!newChannelName.trim()) {
      showToast('Vui lòng nhập tên kênh nhóm', 'warning');
      return;
    }

    try {
      const memberList = [currentUser.uid, ...selectedMembersForChannel];
      const newRoomRef = await addDoc(collection(db, 'chatRooms'), {
        name: `👥 ${newChannelName.trim()}`,
        description: newChannelDesc.trim() || 'Nhóm trò chuyện nội bộ.',
        isGroup: true,
        members: memberList,
        createdAt: serverTimestamp(),
        lastMessageAt: serverTimestamp(),
        lastMessageText: `Kênh nhóm được tạo bởi ${profile?.displayName || 'Admin'}`,
        lastMessageSenderId: 'system',
        lastMessageSenderName: 'Hệ thống'
      });

      // Update room ID with its real ID
      await updateDoc(doc(db, 'chatRooms', newRoomRef.id), {
        id: newRoomRef.id
      });

      setActiveRoomId(newRoomRef.id);
      setIsNewChannelModalOpen(false);
      setNewChannelName('');
      setNewChannelDesc('');
      setSelectedMembersForChannel([]);
      showToast('Đã khởi tạo kênh nhóm thành công!', 'success');
    } catch (err) {
      console.error("Create channel error:", err);
      showToast('Tạo kênh nhóm thất bại.', 'error');
    }
  };

  // Toggle reactions
  const handleReaction = async (messageId: string, emoji: string) => {
    if (!currentUser) return;
    const msg = messages.find(m => m.id === messageId);
    if (!msg) return;

    const currentReactions = msg.reactions || {};
    const updatedReactions = { ...currentReactions };

    // If already has this reaction by this user, delete it. Otherwise set it.
    if (updatedReactions[currentUser.uid] === emoji) {
      delete updatedReactions[currentUser.uid];
    } else {
      updatedReactions[currentUser.uid] = emoji;
    }

    try {
      await updateDoc(doc(db, 'chatRooms', activeRoomId, 'messages', messageId), {
        reactions: updatedReactions
      });
    } catch (err) {
      console.error("Reaction fail:", err);
    }
  };

  // Pin Message
  const handleTogglePin = async (msg: ChatMessage) => {
    try {
      await updateDoc(doc(db, 'chatRooms', activeRoomId, 'messages', msg.id), {
        isPinned: !msg.isPinned
      });
      showToast(msg.isPinned ? 'Đã bỏ ghim tin nhắn' : 'Đã ghim tin nhắn lên đầu kênh', 'success');
    } catch (err) {
      console.error("Pin fail:", err);
    }
  };

  // Delete message
  const handleDeleteMessage = async (messageId: string) => {
    const msg = messages.find(m => m.id === messageId);
    const isMyMessage = msg && msg.senderId === currentUser?.uid;

    if (!isMyMessage && !canDeleteChat) {
      showToast('Bạn không có quyền xóa tin nhắn của người khác!', 'error');
      return;
    }

    if (!confirm('Bạn có chắc chắn muốn xóa tin nhắn này không?')) return;
    try {
      await deleteDoc(doc(db, 'chatRooms', activeRoomId, 'messages', messageId));
      showToast('Đã xóa tin nhắn', 'success');
    } catch (err) {
      console.error("Delete msg error:", err);
      showToast('Xóa tin nhắn thất bại.', 'error');
    }
  };

  // Attachment loading
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, isImageOnly: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setAttachedFile({
        name: file.name,
        type: file.type,
        size: file.size,
        url: reader.result as string
      });
      showToast(`Đã đính kèm tệp ${file.name}`, 'info');
    };
    reader.readAsDataURL(file);
  };

  // Drag & Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setAttachedFile({
        name: file.name,
        type: file.type,
        size: file.size,
        url: reader.result as string
      });
      showToast(`Thả đính kèm tệp ${file.name}`, 'info');
    };
    reader.readAsDataURL(file);
  };

  // Quick Emoji Click helpers
  const emojis = ['👍', '❤️', '😂', '🎉', '🚀', '😢', '🔥', '👀', '💡'];

  // Filter messages by search term
  const filteredMessages = useMemo(() => {
    if (!searchMessageQuery.trim()) return messages;
    return messages.filter(m => m.content.toLowerCase().includes(searchMessageQuery.toLowerCase()));
  }, [messages, searchMessageQuery]);

  // Active room details
  const currentRoom = useMemo(() => {
    return rooms.find(r => r.id === activeRoomId) || null;
  }, [rooms, activeRoomId]);

  // Pinned messages list
  const pinnedMessages = useMemo(() => {
    return messages.filter(m => m.isPinned);
  }, [messages]);

  // Sorted list of user contacts
  const filteredUsers = useMemo(() => {
    let list = users.filter(u => u.uid !== currentUser?.uid);
    if (searchContactQuery.trim()) {
      list = list.filter(u => u.displayName.toLowerCase().includes(searchContactQuery.toLowerCase()) || u.email?.toLowerCase().includes(searchContactQuery.toLowerCase()));
    }
    return list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'));
  }, [users, searchContactQuery, currentUser]);

  // Sorted list of rooms
  const filteredRooms = useMemo(() => {
    let list = rooms;
    if (searchRoomQuery.trim()) {
      list = list.filter(r => r.name.toLowerCase().includes(searchRoomQuery.toLowerCase()) || r.lastMessageText?.toLowerCase().includes(searchRoomQuery.toLowerCase()));
    }
    return list;
  }, [rooms, searchRoomQuery]);

  return (
    <div className="flex bg-white rounded-none border border-zinc-200/60 shadow-xl overflow-hidden h-[calc(100vh-140px)] select-none">
      
      {/* LEFT CHAT SIDEBAR (CONTACTS & CHANNELS) */}
      <div className="w-80 border-r border-zinc-100 flex flex-col h-full bg-zinc-50/20">
        
        {/* Navigation / Mode tab Switcher */}
        <div className="p-2 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex gap-4 px-2">
            <button 
              onClick={() => setLeftTab('rooms')}
              className={`py-2 text-[15px] font-medium transition-all relative ${leftTab === 'rooms' ? 'text-zinc-900 font-bold' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              Tin nhắn
              {leftTab === 'rooms' && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0068FF] rounded-t-full" />
              )}
            </button>
            <button 
              onClick={() => setLeftTab('users')}
              className={`py-2 text-[15px] font-medium transition-all relative ${leftTab === 'users' ? 'text-zinc-900 font-bold' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              Danh bạ
              {leftTab === 'users' && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0068FF] rounded-t-full" />
              )}
            </button>
          </div>
          {leftTab === 'rooms' && (
            <button 
              onClick={() => {
                if (!canEditChat) {
                  showToast('Bạn không có quyền tạo nhóm trò chuyện mới!', 'error');
                  return;
                }
                setIsNewChannelModalOpen(true);
              }}
              className="p-1.5 hover:bg-zinc-100 active:scale-95 text-zinc-600 rounded-full transition-transform flex items-center justify-center mr-1"
              title="Tạo nhóm chat mới"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Searching Inputs */}
        <div className="px-4 py-3 border-b border-zinc-100">
          {leftTab === 'rooms' ? (
            <div className="relative">
              <Search className="absolute left-3 top-2 w-4 h-4 text-zinc-500" />
              <input 
                type="text" 
                placeholder="Tìm kiếm" 
                value={searchRoomQuery}
                onChange={(e) => setSearchRoomQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 bg-zinc-100 rounded-none text-[13px] focus:outline-none focus:bg-white border border-transparent focus:border-[#0068FF] transition-all"
              />
            </div>
          ) : (
            <div className="relative">
              <Search className="absolute left-3 top-2 w-4 h-4 text-zinc-500" />
              <input 
                type="text" 
                placeholder="Tìm kiếm" 
                value={searchContactQuery}
                onChange={(e) => setSearchContactQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 bg-zinc-100 rounded-none text-[13px] focus:outline-none focus:bg-white border border-transparent focus:border-[#0068FF] transition-all"
              />
            </div>
          )}
        </div>

        {/* Scrollable list content */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {leftTab === 'rooms' ? (
            filteredRooms.length > 0 ? (
              filteredRooms.map((room) => {
                const isActive = room.id === activeRoomId;
                const meta = getRoomAvatarMeta(room);
                
                const roomLastTime = room.lastMessageAt?.toMillis 
                  ? room.lastMessageAt.toMillis() 
                  : (room.lastMessageAt?.seconds ? room.lastMessageAt.seconds * 1000 : (room.lastMessageAt ? new Date(room.lastMessageAt).getTime() : 0));
                const lastReadTime = lastReadRooms[room.id] || 0;
                const hasUnread = !isActive && 
                                  room.lastMessageAt && 
                                  room.lastMessageSenderId !== currentUser?.uid && 
                                  roomLastTime > lastReadTime;

                return (
                  <button
                    key={room.id}
                    onClick={() => setActiveRoomId(room.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-none text-left transition-all relative ${isActive ? 'bg-[#E5EFFF]' : 'hover:bg-zinc-50 bg-white'}`}
                  >
                    <div className="relative flex-shrink-0">
                      {meta.photoURL ? (
                        <img src={meta.photoURL} alt="Avatar" className="w-12 h-12 rounded-full object-cover" />
                      ) : (
                        <div className={`w-12 h-12 rounded-full font-bold text-sm flex items-center justify-center ${room.isGroup ? 'bg-tmmc-light/15 text-tmmc-dark font-extrabold' : 'bg-zinc-200 text-zinc-600'}`}>
                          {meta.letters}
                        </div>
                      )}
                      {!room.isGroup && (
                        <div className="absolute bottom-0 right-0 w-3 h-3 bg-[#01E053] border-2 border-white rounded-full" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <div className="flex items-center justify-between">
                        <p className={`text-[15px] font-medium truncate ${isActive ? 'text-zinc-900' : 'text-zinc-900'}`}>
                          {room.isGroup ? room.name : meta.displayName}
                        </p>
                        {room.lastMessageAt && (
                          <span className={`text-[11px] ${hasUnread ? 'text-[#0068FF] font-semibold' : 'text-zinc-500'}`}>
                            {(() => {
                              try {
                                const seconds = room.lastMessageAt?.seconds;
                                if (seconds) {
                                  const date = new Date(seconds * 1000);
                                  return date.toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' });
                                }
                                return 'Mới';
                              } catch {
                                return 'Mới';
                              }
                            })()}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-0.5">
                        <p className={`text-[13px] truncate ${hasUnread ? 'text-zinc-900 font-semibold' : 'text-zinc-500'}`}>
                          <span className="font-medium">{room.lastMessageSenderName === profile?.displayName ? 'Bạn: ' : `${room.lastMessageSenderName}: `}</span>
                          {room.lastMessageText || 'Không có tin nhắn.'}
                        </p>
                        {hasUnread && (
                          <div className="min-w-5 h-5 bg-[#EA3B3B] text-white rounded-full flex items-center justify-center text-[10px] font-bold px-1.5 ml-2 shadow-sm">
                            N
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-8 text-center text-zinc-400 space-y-2">
                <MessageSquare className="w-8 h-8 text-zinc-300 mx-auto" />
                <p className="text-[11px] font-medium font-bold">Chưa kết nối nhóm chat nào.</p>
              </div>
            )
          ) : (
            filteredUsers.length > 0 ? (
              filteredUsers.map((user) => {
                const uDept = departments.find(d => d.id === user.departmentId);
                const isIT = user.role === 'owner' || user.role === 'it_staff' || user.email === 'nguyendinhtri1987@gmail.com';

                return (
                  <button
                    key={user.uid}
                    onClick={() => startDirectMessage(user)}
                    className="w-full flex items-center gap-3 p-3 rounded-none text-left bg-white hover:bg-zinc-50 transition-all whitespace-nowrap"
                  >
                    <div className="relative flex-shrink-0">
                      {user.photoURL ? (
                        <img src={user.photoURL} alt={user.displayName} className="w-12 h-12 rounded-full object-cover" />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-tmmc-light/10 text-tmmc-light font-extrabold text-sm flex items-center justify-center uppercase">
                          {user.displayName.substring(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-[#01E053] border-2 border-white rounded-full" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[15px] font-medium text-zinc-900 truncate">{user.displayName}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[13px] text-zinc-500 truncate">
                          {uDept?.name || 'Vãng lai'}
                        </span>
                        <span>•</span>
                        <Badge 
                          variant={user.role === 'owner' ? 'error' : user.role === 'leader' ? 'warning' : 'default'} 
                          className="!py-0 !px-1.5 !text-[10px]"
                        >
                          {(() => {
                            const r = (user.roles && user.roles.length > 0) ? user.roles[0] : user.role;
                            return rolePermissions[r]?.name || r;
                          })()}
                        </Badge>
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-8 text-center text-zinc-400">
                <p className="text-[11px] font-bold">Không tìm thấy người dùng này.</p>
              </div>
            )
          )}
        </div>
      </div>

      {/* RIGHT SIDE MAIN SCREEN (ACTIVE STREAM CHAT & MESSAGE FORM) */}
      <div 
        className={`flex-1 flex flex-col h-full bg-white relative transition-all ${isDragOver ? 'bg-zinc-100/20 scale-[0.99] border-2 border-dashed border-tmmc-light' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        
        {currentRoom ? (
          <>
            {/* CHAT CONTAINER HEADER */}
            <header className="h-16 px-6 border-b border-zinc-200 flex items-center justify-between flex-shrink-0 bg-white shadow-sm z-10 relative">
              <div className="flex items-center gap-3">
                <div className="relative">
                  {currentRoom.isGroup ? (
                     <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold bg-tmmc-light/15 text-tmmc-light">
                       <Users className="w-5 h-5" />
                     </div>
                  ) : (
                     getRoomAvatarMeta(currentRoom).photoURL ? (
                        <img src={getRoomAvatarMeta(currentRoom).photoURL} alt="Avatar" className="w-10 h-10 rounded-full object-cover" />
                     ) : (
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold bg-zinc-200 text-zinc-600">
                           {getRoomAvatarMeta(currentRoom).letters}
                        </div>
                     )
                  )}
                  {!currentRoom.isGroup && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-[#01E053] border-2 border-white rounded-full" />
                  )}
                </div>
                <div>
                  <h3 className="text-[17px] font-semibold text-zinc-900 tracking-tight flex items-center gap-2">
                    {currentRoom.isGroup ? currentRoom.name : getRoomAvatarMeta(currentRoom).displayName}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {currentRoom.isGroup ? (
                      <span className="text-[13px] text-zinc-500">{currentRoom.members?.length || 0} thành viên</span>
                    ) : (
                      <span className="text-[13px] text-[#0068FF]">Vừa mới truy cập</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {/* Search message icon */}
                <button 
                  onClick={() => {
                    setShowSearchMsg(!showSearchMsg);
                    if (showSearchMsg) setSearchMessageQuery('');
                  }}
                  className={`p-2 rounded-full transition-all ${showSearchMsg ? 'bg-tmmc-light/10 text-[#0068FF]' : 'text-zinc-600 hover:bg-zinc-100'}`}
                  title="Tìm kiếm tin nhắn"
                >
                  <Search className="w-[18px] h-[18px]" />
                </button>
                <button className="p-2 rounded-full text-zinc-600 hover:bg-zinc-100 transition-all" title="Thông tin hội thoại">
                  <span className="w-6 h-6 flex items-center justify-center">
                    <div className="w-5 h-4 border-[1.5px] border-current rounded-none flex flex-col items-center justify-center gap-0.5">
                      <div className="w-2.5 h-[1.5px] bg-current rounded-full"></div>
                      <div className="w-2.5 h-[1.5px] bg-current rounded-full"></div>
                    </div>
                  </span>
                </button>
              </div>
            </header>

            {/* MESSAGE SEARCH EXPANDED BAR */}
            {showSearchMsg && (
              <div className="h-10 px-6 border-b border-zinc-100/80 bg-zinc-50 flex items-center gap-3 justify-between">
                <div className="flex items-center gap-2 flex-1">
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                  <input 
                    type="text" 
                    placeholder="Tìm kiếm nội dung tin nhắn trong kênh này..."
                    value={searchMessageQuery}
                    onChange={(e) => setSearchMessageQuery(e.target.value)}
                    className="bg-transparent border-none text-xs font-semibold focus:outline-none w-full"
                  />
                </div>
                {searchMessageQuery && (
                  <button 
                    onClick={() => setSearchMessageQuery('')}
                    className="text-[11px] font-black text-rose-500"
                  >
                    Xóa lọc ({filteredMessages.length})
                  </button>
                )}
              </div>
            )}

            {/* PINNED MESSAGES NOTIFICATION BANNER */}
            {pinnedMessages.length > 0 && (
              <div className="bg-amber-50/75 border-b border-amber-100 px-6 py-2 flex items-center justify-between text-xs font-medium text-amber-800">
                <div className="flex items-center gap-2 truncate">
                  <Pin className="w-3.5 h-3.5 text-amber-600 rotate-45 flex-shrink-0" />
                  <span className="font-bold">Tin nhắn ghim:</span>
                  <span className="truncate italic">"{pinnedMessages[pinnedMessages.length - 1].content}"</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-black uppercase text-amber-600 bg-amber-100 px-2 py-0.5 rounded-none">Tổng {pinnedMessages.length} tin ghim</span>
                </div>
              </div>
            )}

            {/* STREAM MESSAGE INNER CONTAINER LIST */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[calc(100vh-320px)] custom-scrollbar bg-[#E2E6EC]">
              
              {filteredMessages.length > 0 ? (
                filteredMessages.map((msg, index) => {
                  const isMe = msg.senderId === currentUser?.uid;
                  const date = msg.createdAt?.seconds ? new Date(msg.createdAt.seconds * 1000) : new Date();
                  const showSenderName = index === 0 || messages[index - 1]?.senderId !== msg.senderId;

                  return (
                    <div 
                      key={msg.id || index} 
                      className={`flex gap-3 group relative max-w-2xl ${isMe ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
                    >
                      {/* User profile picture */}
                      {!isMe && (
                        <div className="w-9 h-9 rounded-none flex-shrink-0 bg-zinc-200 text-zinc-700 overflow-hidden flex items-center justify-center font-bold text-xs select-none">
                          {msg.senderPhotoURL ? (
                            <img src={msg.senderPhotoURL} alt="Sender" className="w-full h-full object-cover" />
                          ) : (
                            msg.senderName.substring(0, 2).toUpperCase()
                          )}
                        </div>
                      )}

                      <div className={`space-y-1 ${isMe ? 'text-right' : 'text-left'}`}>
                        {/* Display Name and Time */}
                        {showSenderName && !isMe && (
                          <div className="flex items-center gap-2 justify-start">
                            <span className="text-xs font-black text-zinc-900">{msg.senderName}</span>
                            <span className="text-[9px] text-zinc-400 font-bold">
                              {date.toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        )}

                        {showSenderName && isMe && (
                          <div className="flex items-center gap-2 justify-end">
                            <span className="text-[9px] text-zinc-400 font-bold">
                              {date.toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        )}

                        {/* Text / Media Bubble Container */}
                        <div className="flex items-center gap-2 group-hover:opacity-100">
                          
                          {/* Left actions bar (shown on right messages) */}
                          {isMe && (
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1.5 transition-opacity text-zinc-400">
                              <button 
                                onClick={() => handleTogglePin(msg)}
                                className={`p-1 hover:bg-zinc-100 rounded-none transition-transform hover:text-zinc-600 ${msg.isPinned ? 'text-amber-500 hover:text-amber-600' : ''}`}
                                title="Ghim tin nhắn"
                              >
                                <Pin className="w-3.5 h-3.5 rotate-45" />
                              </button>
                              <button 
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="p-1 hover:bg-zinc-100 hover:text-rose-600 rounded-none transition-transform"
                                title="Xóa tin nhắn"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {/* Mess Bubble itself */}
                          <div className={`p-3 text-[15px] leading-relaxed relative max-w-[85%] sm:max-w-md lg:max-w-lg shadow-sm border ${
                            isMe 
                              ? 'bg-[#E5EFFF] text-zinc-900 rounded-none rounded-tr-none border-tmmc-light/20' 
                              : 'bg-white text-zinc-900 rounded-none rounded-tl-none border-zinc-200'
                          } ${msg.isPinned ? 'border-amber-300 shadow-sm bg-amber-50/20' : ''}`}>
                            
                            {/* Pinned label indicators */}
                            {msg.isPinned && (
                              <div className="flex items-center gap-1 text-[9px] text-amber-700/80 uppercase font-black tracking-widest mb-1 select-none">
                                <Pin className="w-2.5 h-2.5 rotate-45 fill-amber-500 text-amber-500" />
                                <span>Đã được ghim</span>
                              </div>
                            )}

                            {/* Message is image */}
                            {msg.type === 'image' && msg.fileUrl && (
                              <div className="space-y-1.5 max-w-sm overflow-hidden rounded-none border border-zinc-200 shadow-md">
                                <img src={msg.fileUrl} alt="Attachments" className="max-h-60 w-auto object-cover rounded-none" />
                                {msg.content && <p className="p-1 bg-white/70 text-zinc-800">{msg.content}</p>}
                              </div>
                            )}

                            {/* Message is document files */}
                            {msg.type === 'file' && msg.fileUrl && (
                              <div className="flex items-center gap-3 bg-zinc-900/10 dark:bg-white/10 p-2.5 rounded-none border border-zinc-200 max-w-sm">
                                <div className="p-2 bg-tmmc-dark/20 text-tmmc-light rounded-none">
                                  <FileText className="w-5 h-5" />
                                </div>
                                <div className="flex-1 min-w-0 pr-2">
                                  <p className="text-xs font-bold truncate">{msg.fileName}</p>
                                  <p className="text-[10px] text-zinc-400 font-bold">Tập tin đính kèm</p>
                                </div>
                                <a 
                                  href={msg.fileUrl} 
                                  download={msg.fileName}
                                  className="p-1.5 bg-zinc-200 hover:bg-zinc-300 hover:text-black rounded-none text-zinc-600"
                                  title="Tải tệp tin"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            )}

                            {/* Standard message text */}
                            {(!msg.type || msg.type === 'text') && (
                              <span className="whitespace-pre-wrap selection:bg-blue-200 break-words">{msg.content}</span>
                            )}

                            {/* Reactions display section directly attached under message bubble */}
                            {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2.5 select-none pt-1 border-t border-zinc-500/10">
                                {(() => {
                                  // Map reaction to counter lists
                                  const reacMap = (msg.reactions || {}) as Record<string, string>;
                                  const reactionStats: { [emoji: string]: number } = {};
                                  Object.values(reacMap).forEach((e: string) => {
                                    reactionStats[e] = (reactionStats[e] || 0) + 1;
                                  });
                                  
                                  return Object.entries(reactionStats).map(([em, cnt]) => (
                                    <button
                                      key={em}
                                      onClick={() => handleReaction(msg.id, em)}
                                      className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border transition-all ${
                                        reacMap[currentUser?.uid] === em 
                                          ? 'bg-tmmc-light/10 border-tmmc-light/20 text-tmmc-light font-black' 
                                          : 'bg-white border-zinc-100 text-zinc-600 hover:border-zinc-200'
                                      }`}
                                    >
                                      <span>{em}</span>
                                      <span>{cnt}</span>
                                    </button>
                                  ));
                                })()}
                              </div>
                            )}
                          </div>

                          {/* Right action bar (shown on incoming messages) */}
                          {!isMe && (
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1.5 transition-opacity text-zinc-400">
                              <button 
                                onClick={() => handleTogglePin(msg)}
                                className={`p-1 hover:bg-zinc-100 rounded-none transition-transform hover:text-zinc-600 ${msg.isPinned ? 'text-amber-500 hover:text-amber-600' : ''}`}
                                title="Ghim tin nhắn"
                              >
                                <Pin className="w-3.5 h-3.5 rotate-45" />
                              </button>
                              
                              {/* Quick reactions menu click for clinicians */}
                              <div className="relative group/reac">
                                <button className="p-1 hover:bg-zinc-100 rounded-none hover:text-zinc-600">
                                  <Smile className="w-3.5 h-3.5" />
                                </button>
                                <div className="absolute bottom-6 left-0 hidden group-hover/reac:flex items-center gap-1.5 bg-white border border-zinc-200 rounded-full shadow-xl px-2 py-1.5 z-40 animate-in fade-in slide-in-from-bottom-2 duration-100">
                                  {emojis.map((em) => (
                                    <button 
                                      key={em} 
                                      onClick={() => handleReaction(msg.id, em)}
                                      className="text-base hover:scale-130 active:scale-90 transition-transform p-0.5"
                                    >
                                      {em}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {canDeleteChat && (
                                <button 
                                  onClick={() => handleDeleteMessage(msg.id)}
                                  className="p-1 hover:bg-zinc-100 hover:text-rose-600 rounded-none transition-transform"
                                  title="Xóa tin nhắn (Quyền Admin)"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-zinc-400 p-8 py-20 space-y-3">
                  <div className="w-16 h-16 bg-zinc-50 rounded-none flex items-center justify-center border border-zinc-100 shadow-inner">
                    <MessageSquare className="w-8 h-8 text-zinc-300" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-zinc-900">Kênh sạch sẽ thảnh thơi!</p>
                    <p className="text-[11px] font-bold text-zinc-400 mt-1 max-w-sm">Gõ tin nhắn bên dưới, kéo thả tệp tin hoặc chia sẻ ảnh để bắt đầu trao đổi với bộ phận khoa phòng.</p>
                  </div>
                </div>
              )}

              <div ref={messageEndRef} />
            </div>

            {/* SENDING MESSAGE FOOTER PANEL */}
            <footer className="p-3 bg-white flex-shrink-0 z-10 border-t border-zinc-200 shadow-sm relative">
              
              {/* CURRENT LOADED ATTACHMENT DETAILS */}
              {attachedFile && (
                <div className="mb-3 p-3 bg-zinc-50 border border-zinc-200 rounded-none flex items-center justify-between mx-14">
                  <div className="flex items-center gap-2.5 truncate">
                    {attachedFile.type.startsWith('image/') ? (
                      <img src={attachedFile.url} alt="Attachment Thumbnail" className="w-10 h-10 object-cover rounded-none border border-zinc-200" />
                    ) : (
                      <div className="p-2 bg-tmmc-light/10 text-tmmc-light rounded-none">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{attachedFile.name}</p>
                      <p className="text-[9px] text-zinc-400 font-bold">{(attachedFile.size / 1024).toFixed(1)} KB • Sẵn sàng tải lên</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setAttachedFile(null)} 
                    className="p-1 text-zinc-400 hover:text-zinc-600 hover:bg-zinc-200 rounded-full transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* INPUT CONTAINER SYSTEM */}
              <div className="flex flex-col">
                <div className="flex items-center gap-1 px-2 pb-2">
                  <button 
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="p-2 text-zinc-600 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded-none transition-all"
                    title="Đính kèm Hình ảnh"
                  >
                    <ImageIcon className="w-[20px] h-[20px]" />
                  </button>
                  <button 
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 text-zinc-600 hover:text-tmmc-light hover:bg-tmmc-light/10 rounded-none transition-all"
                    title="Đính kèm Tài liệu"
                  >
                    <Paperclip className="w-[20px] h-[20px]" />
                  </button>
                </div>
                
                <form onSubmit={handleSendMessage} className="flex items-center gap-2 px-2">
                  
                  {/* File input attachment handlers */}
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={(e) => handleFileChange(e, false)} 
                    className="hidden" 
                  />
                  <input 
                    type="file" 
                    accept="image/*" 
                    ref={imageInputRef} 
                    onChange={(e) => handleFileChange(e, true)} 
                    className="hidden" 
                  />

                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Nhập tin nhắn..."
                    rows={1}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    className="flex-1 bg-transparent border-none text-[15px] focus:outline-none focus:ring-0 max-h-32 resize-none py-2 placeholder-zinc-400 leading-relaxed"
                  />

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <button 
                        type="button"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className={`p-2 rounded-full transition-all ${showEmojiPicker ? 'text-tmmc-light bg-tmmc-light/10' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'}`}
                        title="Chọn Biểu tượng cảm xúc"
                      >
                        <Smile className="w-[20px] h-[20px]" />
                      </button>
                      
                      {showEmojiPicker && (
                        <div className="absolute bottom-12 right-0 bg-white border border-zinc-200/80 rounded-none p-3 shadow-xl z-50 flex flex-wrap gap-2 w-56 animate-in fade-in slide-in-from-bottom-3 duration-150">
                          {emojis.map((em) => (
                            <button 
                              key={em}
                              type="button"
                              onClick={() => {
                                setNewMessage(prev => prev + em);
                                setShowEmojiPicker(false);
                              }}
                              className="text-lg hover:scale-125 transition-transform p-1.5"
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    
                    <button 
                      type="submit" 
                      disabled={!newMessage.trim() && !attachedFile}
                      className="text-[#0068FF] disabled:text-zinc-300 p-2 uppercase text-sm font-semibold tracking-wide hover:bg-tmmc-light/10 rounded-none transition-colors"
                    >
                      Gửi
                    </button>
                  </div>
                </form>
              </div>
            </footer>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-[#FAFAFA]">
            <img src="https://chat.zalo.me/assets/quick-message-onboard.3950179c175f636e91e3169b65d1b3e2.png" alt="Chào mừng" className="w-96 mb-6" onError={(e) => (e.currentTarget.style.display = 'none')} />
            <h3 className="text-xl text-[#0068FF] mb-2">Chào mừng đến với Cộng đồng TTSG</h3>
            <p className="text-[15px] text-zinc-600 max-w-md leading-relaxed">
              Khám phá những tiện ích hỗ trợ làm việc và trò chuyện cùng người thân, bạn bè được tối ưu hoá cho máy tính của bạn.
            </p>
          </div>
        )}
      </div>

      {/* NEW CHANNEL MODAL OVERLAY */}
      <AnimatePresence>
        {isNewChannelModalOpen && (
          <div className="fixed inset-0 bg-zinc-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-none p-8 max-w-md w-full shadow-2xl border border-zinc-100"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4 mb-6">
                <div>
                  <h3 className="text-base font-black text-zinc-950">Khởi tạo Kênh nhóm mới</h3>
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mt-1">Lập ban dự án hoặc chi viện khoa phòng</p>
                </div>
                <button 
                  onClick={() => setIsNewChannelModalOpen(false)}
                  className="p-1.5 hover:bg-zinc-100 rounded-full text-zinc-400 hover:text-zinc-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateChannel} className="space-y-4">
                <Input 
                  label="Tên kênh nhóm *" 
                  placeholder="VD: Dự án đấu thầu, Đào tạo hồi sức..."
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  required
                />

                <Input 
                  label="Mô tả mục tiêu của nhóm" 
                  placeholder="Trao đổi về lắp đặt thiết bị y tế kỹ thuật cao..."
                  value={newChannelDesc}
                  onChange={(e) => setNewChannelDesc(e.target.value)}
                />

                {/* Users checklist selector */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Mời thành viên join tham gia ({selectedMembersForChannel.length})</label>
                  <div className="border border-zinc-200 rounded-none p-3 max-h-40 overflow-y-auto space-y-2 bg-zinc-50/50">
                    {users.filter(u => u.uid !== currentUser?.uid).map((user) => (
                      <label key={user.uid} className="flex items-center gap-3 cursor-pointer p-1 rounded-none hover:bg-white select-none">
                        <input 
                          type="checkbox" 
                          checked={selectedMembersForChannel.includes(user.uid)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedMembersForChannel(prev => [...prev, user.uid]);
                            } else {
                              setSelectedMembersForChannel(prev => prev.filter(id => id !== user.uid));
                            }
                          }}
                          className="rounded border-zinc-300 text-tmmc-light focus:ring-tmmc-light w-4 h-4"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-800">{user.displayName}</p>
                          <p className="text-[10px] text-zinc-400 font-bold">
                            {departments.find(d => d.id === user.departmentId)?.name || 'Vãng lai'}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
                  <Button 
                    type="button" 
                    variant="ghost" 
                    onClick={() => setIsNewChannelModalOpen(false)}
                    className="text-xs font-bold"
                  >
                    Hủy bỏ
                  </Button>
                  <Button 
                    type="submit"
                    className="bg-zinc-900 text-white hover:bg-zinc-800 text-xs font-bold px-5"
                  >
                    Khởi tạo ngay
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
