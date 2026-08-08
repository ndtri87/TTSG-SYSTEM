import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export interface CreateNotificationParams {
  userId: string;
  title: string;
  message: string;
  type: 'task' | 'comment' | 'system';
  relatedId?: string;
}

export const createNotification = async ({
  userId,
  title,
  message,
  type,
  relatedId
}: CreateNotificationParams) => {
  try {
    await addDoc(collection(db, 'notifications'), {
      userId,
      title,
      message,
      type,
      relatedId: relatedId || null,
      read: false,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.error("Error creating notification:", err);
  }
};
