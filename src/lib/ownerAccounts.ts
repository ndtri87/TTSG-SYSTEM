/**
 * Danh sách tài khoản "Owner cứng" (super admin) dùng chung cho cả Backend (server.ts)
 * và Frontend (FirebaseProvider.tsx, App.tsx, Sidebar.tsx).
 *
 * Trước đây danh sách này bị lặp lại độc lập ở nhiều file, dễ gây lệch logic khi
 * chỉnh sửa 1 nơi mà quên nơi khác. Mọi nơi cần kiểm tra "có phải owner cứng không"
 * phải import từ file này.
 */

export const HARDCODED_OWNER_EMAILS: string[] = [
  'nguyendinhtri1987@gmail.com',
  'trind@bvtamtrisaigon.com.vn',
  '123456@bvtamtrisaigon.com.vn',
  'trind',
  '123456',
];

export const HARDCODED_OWNER_UIDS: string[] = [
  'owner-uid-tri',
  '074e408f-8137-42e7-80b9-f18464987406',
];

export const PRIMARY_OWNER_EMAIL = 'nguyendinhtri1987@gmail.com';
export const PRIMARY_OWNER_DISPLAY_NAME = 'Nguyễn Đình Trí';

export function isHardcodedOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return HARDCODED_OWNER_EMAILS.includes(email.toLowerCase());
}

export function isHardcodedOwnerUid(uid: string | null | undefined): boolean {
  if (!uid) return false;
  return HARDCODED_OWNER_UIDS.includes(uid);
}

export function isHardcodedOwner(emailOrUid: { email?: string | null; uid?: string | null }): boolean {
  return isHardcodedOwnerEmail(emailOrUid.email) || isHardcodedOwnerUid(emailOrUid.uid);
}

/**
 * Chuẩn hoá email hiển thị: nếu tài khoản dùng UID owner cứng đặc biệt (không có email thật gắn kèm),
 * luôn hiển thị về email owner chính.
 */
export function resolveOwnerEmail(uid: string | null | undefined, fallbackEmail: string | null | undefined): string {
  if (uid && isHardcodedOwnerUid(uid)) return PRIMARY_OWNER_EMAIL;
  return fallbackEmail || '';
}
