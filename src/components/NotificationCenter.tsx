import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, CheckCircle2, MessageSquare, AlertCircle, X } from 'lucide-react';
import { AppNotification, OperationType } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { cn } from '../lib/utils';
import { Badge } from './UI';
import { doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError } from '../lib/firebase';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onNotificationClick: (notification: AppNotification) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications,
  onNotificationClick
}) => {
  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllRead = async () => {
    try {
      const batch = writeBatch(db);
      notifications.filter(n => !n.read).forEach(n => {
        batch.update(doc(db, 'notifications', n.id), { read: true });
      });
      await batch.commit();
    } catch (err) {
      console.error("Error marking all as read", err);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute right-0 mt-2 w-80 max-h-[480px] bg-white rounded-none shadow-2xl border border-gray-100 z-50 overflow-hidden flex flex-col"
          >
            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div className="flex items-center gap-2">
                    <h3 className="font-bold text-gray-900">Thông báo</h3>
                    {unreadCount > 0 && <Badge variant="error">{unreadCount}</Badge>}
                </div>
                <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                        <button 
                            onClick={markAllRead}
                            className="text-[10px] font-black uppercase text-tmmc-light hover:text-tmmc-dark tracking-wider"
                        >
                            Đọc tất cả
                        </button>
                    )}
                    <button onClick={onClose} className="p-1 hover:bg-gray-200 rounded-none text-gray-400">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {notifications.length === 0 ? (
                  <div className="py-12 text-center flex flex-col items-center px-6">
                      <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mb-3">
                          <Bell className="w-6 h-6 text-gray-200" />
                      </div>
                      <p className="text-sm font-medium text-gray-400">Bạn chưa có thông báo nào mới</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => onNotificationClick(n)}
                        className={cn(
                          "w-full text-left p-4 hover:bg-gray-50 transition-colors flex gap-4 items-start relative group",
                          !n.read && "bg-tmmc-light/5"
                        )}
                      >
                        <div className={cn(
                          "w-8 h-8 rounded-none flex items-center justify-center flex-shrink-0",
                          n.type === 'task' ? 'bg-tmmc-light/15 text-tmmc-light' :
                          n.type === 'comment' ? 'bg-purple-100 text-purple-600' :
                          'bg-orange-100 text-orange-600'
                        )}>
                            {n.type === 'task' ? <CheckCircle2 className="w-4 h-4" /> :
                             n.type === 'comment' ? <MessageSquare className="w-4 h-4" /> :
                             <AlertCircle className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                            <h4 className={cn("text-xs font-bold text-gray-900 break-words", !n.read && "pr-3")}>{n.title}</h4>
                            <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-2 leading-relaxed">{n.message}</p>
                            <span className="text-[9px] text-gray-400 mt-2 block font-medium">
                                {n.createdAt ? formatDistanceToNow(n.createdAt.toDate(), { addSuffix: true, locale: vi }) : 'Vừa xong'}
                            </span>
                        </div>
                        {!n.read && (
                          <div className="absolute right-4 top-4 w-2 h-2 bg-tmmc-dark rounded-full" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
            </div>

            {notifications.length > 0 && (
                <div className="p-3 bg-gray-50/50 border-t border-gray-100 text-center">
                    <button className="text-[10px] font-bold text-gray-400 uppercase tracking-widest hover:text-gray-600 transition-colors">
                        Xem tất cả lịch sử
                    </button>
                </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
