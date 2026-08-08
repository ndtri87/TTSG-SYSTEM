import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { 
  onAuthStateChanged, 
  User, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile
} from 'firebase/auth'; // Chú thích: Import trực tiếp từ Gói định danh Mock-up liên kết MongoDB của hệ thống tại '/src/lib/mongoAuthClient.ts'
import {
  changeUserPassword,
  touchSession,
  isSessionExpired,
  getSessionInfo,
  SessionInfo
} from '../lib/mongoAuthClient';
import { doc, getDoc, setDoc, onSnapshot, collection, query, where, getDocs } from 'firebase/firestore'; // Chú thích: Thao tác NoSQL ảo chuyển trực tiếp sang MongoDB
import { auth, db, handleDbError } from '../lib/db';
import { UserProfile, UserRole, OperationType } from '../types';
import { ensureEmail } from '../lib/utils';
import { DEFAULT_ROLE_PERMISSIONS, RolePermissions, checkUserPermission } from '../lib/permissions';

/**
 * Interface cấu hình kiểu dữ liệu của phiên đăng nhập và định dạng cơ sở dữ liệu (Database / Auth Context Type)
 */
interface DatabaseContextType {
  user: User | null;                          // Thông tin tài khoản thô đăng nhập vào hệ thống
  profile: UserProfile | null;                // Hồ sơ dữ liệu chi tiết cấu hình trên danh mục người dùng (Role, Phòng ban...)
  loading: boolean;                            // Trạng thái chờ khởi tạo/ xác thực từ Database
  signIn: () => Promise<void>;                // Đăng nhập nhanh bằng Google SSO (đã cấu hình giả lập an toàn)
  signInWithEmail: (email: string, pass: string) => Promise<void>; // Đăng nhập chuẩn bằng tài khoản nội bộ và mật khẩu
  signUpWithEmail: (email: string, pass: string, name: string, role: UserRole, departmentId?: string) => Promise<void>; // Đăng ký tài khoản nội bộ cho CBNV mới
  changePassword: (oldPass: string, newPass: string) => Promise<void>; // Đổi mật khẩu tài khoản hiện tại
  logOut: () => Promise<void>;                // Đốc xuất và hủy token phiên hiện tại
  rolePermissions: Record<string, RolePermissions>; // Bảng phân quyền chi tiết của từng Nhóm vai trò
  hasPermission: (permissionKey: keyof Omit<RolePermissions, 'id' | 'name'>) => boolean; // Kiểm tra nhanh quyền truy cập màn hình/chức năng
  sessionInfo: SessionInfo | null;
}

// Khởi tạo Context chứa phiên làm việc chung toàn bộ Ứng dựng (Database Auth Context)
const AuthContext = createContext<DatabaseContextType | undefined>(undefined);

/**
 * =================================================================================
 * BỘ PHÂN PHỐI DỮ LIỆU & PHIÊN ĐĂNG NHẬP (DATABASE & AUTHENTICATION PROVIDER)
 * =================================================================================
 * 
 * 📌 CHỨC NĂNG CHÍNH:
 * 1. Theo dõi trạng thái đăng nhập thời gian thực và quản lý hồ sơ người dùng (User Profiles) từ cơ sở dữ liệu MongoDB.
 * 2. Tự động liên thông phân quyền hệ thống thời gian thực dựa vào bảng dữ liệu cấu hình tại 'role_permissions'.
 * 3. Bảo vệ ứng dụng, tự động chuyển luồng giao diện đối với các tài khoản có vai trò cốt lõi (Admin, Kỹ sư, Lãnh đạo, Owner).
 */
export const DatabaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [rolePermissions, setRolePermissions] = useState<Record<string, RolePermissions>>(DEFAULT_ROLE_PERMISSIONS);
  const [loading, setLoading] = useState(true);
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);

  // 🔄 HIỆU ỨNG: Quản lý phiên làm việc & Tự động theo dõi tương tác (Session Management)
  useEffect(() => {
    if (!user) {
      setSessionInfo(null);
      return;
    }

    setSessionInfo(getSessionInfo());

    const handleUserActivity = () => {
      touchSession();
      setSessionInfo(getSessionInfo());
    };

    window.addEventListener('click', handleUserActivity);
    window.addEventListener('keydown', handleUserActivity);

    // Kiểm tra thời hạn phiên định kỳ mỗi phút
    const interval = setInterval(async () => {
      const { expired, reason } = isSessionExpired();
      if (expired) {
        alert(`Phiên làm việc đã hết hạn: ${reason}. Vui lòng đăng nhập lại.`);
        await signOut(auth);
      } else {
        setSessionInfo(getSessionInfo());
      }
    }, 60000);

    return () => {
      window.removeEventListener('click', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      clearInterval(interval);
    };
  }, [user]);

  // 🔄 HIỆU ỨNG 1: Đọc và đồng bộ hóa thời gian thực (Real-time Sync) Bảng phân quyền từ cơ sở dữ liệu
  useEffect(() => {
    // collection(db, 'role_permissions') liên kết trực tiếp một bộ lắng nghe dữ liệu đến MongoDB
    const q = collection(db, 'role_permissions');
    const unsubscribePerms = onSnapshot(q, (snapshot) => {
      const loaded: Record<string, RolePermissions> = {};
      snapshot.forEach((docSnap) => {
        loaded[docSnap.id] = { id: docSnap.id, ...docSnap.data() } as RolePermissions;
      });
      
      // Ghép nối cấu hình cứng mặc định (fallback) với dữ liệu đã lưu trữ trên MongoDB
      const merged: Record<string, RolePermissions> = {};
      Object.keys(DEFAULT_ROLE_PERMISSIONS).forEach((key) => {
        merged[key] = {
          ...DEFAULT_ROLE_PERMISSIONS[key],
          ...(loaded[key] || {}),
        };
      });
      
      // Bổ sung các nhóm vai trò tùy biến được người dùng tạo thêm trong CSDL
      Object.keys(loaded).forEach((key) => {
        if (!merged[key]) {
          merged[key] = loaded[key];
        }
      });
      
      setRolePermissions(merged);
    }, (error) => {
      console.error("Lỗi khi tải chi tiết phần quyền từ MongoDB:", error);
    });
    return () => unsubscribePerms();
  }, []);

  // 🔄 HIỆU ỨNG 2: Giám sát toàn vẹn vòng đời đăng nhập tài khoản (Auth State Listener)
  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      // Hủy bộ lắng nghe profile cũ nếu có để tránh rò rỉ bộ nhớ (Memory leak)
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = undefined;
      }
      setUser(user);
      
      if (user) {
        const profileRef = doc(db, 'users', user.uid);
        
        // Theo dõi thời gian thực hồ sơ người dùng (Như khi có người thay đổi phân quyền hay chuyển khoa phòng)
        unsubscribeProfile = onSnapshot(profileRef, async (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            const userEmailLower = user.email?.toLowerCase() || '';
            
            // XỬ LÝ PHÂN QUYỀN ĐẶC BIỆT: Quyền tối cao (Owner) dành cho Admin chính thức và các tài khoản sáng lập
            const role = (
              user.email === 'nguyendinhtri1987@gmail.com' || 
              userEmailLower === 'trind@bvtamtrisaigon.com.vn' || 
              userEmailLower === '123456@bvtamtrisaigon.com.vn' ||
              userEmailLower === 'trind' ||
              userEmailLower === '123456' ||
              user.uid === 'owner-uid-tri' || 
              user.uid === '074e408f-8137-42e7-80b9-f18464987406'
            ) ? 'owner' : (data.role || 'member');
            
            const email = user.uid === 'owner-uid-tri' ? 'nguyendinhtri1987@gmail.com' : (data.email || user.email || '');
            setProfile({ uid: docSnap.id, ...data, role, email } as UserProfile);
          } else {
            // Trường hợp tài khoản mới đăng nhập lần đầu mà chưa có Profile lưu trong CSDL
            const usersRef = collection(db, 'users');
            const q = query(usersRef, where('email', '==', user.email));
            const querySnap = await getDocs(q);
            
            if (!querySnap.empty) {
               // Nếu trùng khớp với một bản ghi người dùng đã được Admin khởi tạo hoặc nhập khẩu (Import) trước đó
               const existingData = querySnap.docs[0].data() as UserProfile;
               const userEmailLower = user.email?.toLowerCase() || '';
               const role = (
                 user.email === 'nguyendinhtri1987@gmail.com' || 
                 userEmailLower === 'trind@bvtamtrisaigon.com.vn' || 
                 userEmailLower === '123456@bvtamtrisaigon.com.vn' ||
                 userEmailLower === 'trind' ||
                 userEmailLower === '123456' ||
                 user.uid === 'owner-uid-tri' || 
                 user.uid === '074e408f-8137-42e7-80b9-f18464987406'
               ) ? 'owner' : (existingData.role || 'member');
               const email = user.uid === 'owner-uid-tri' ? 'nguyendinhtri1987@gmail.com' : (existingData.email || user.email || '');
               
               // Cập nhật UID mới từ Firebase Auth vào bản ghi thông tin người dùng có sẵn
               const updatedProfile = { ...existingData, uid: user.uid, role, email };
               await setDoc(profileRef, updatedProfile);
               setProfile(updatedProfile);
            } else {
               // CHẶN HOÀN TOÀN: Tài khoản tự ý đăng ký hoặc đăng nhập mà không được Admin tạo trước
               const userEmailLower = user.email?.toLowerCase() || '';
               const isHardcodedOwner = (
                 user.email === 'nguyendinhtri1987@gmail.com' || 
                 userEmailLower === 'trind@bvtamtrisaigon.com.vn' || 
                 userEmailLower === '123456@bvtamtrisaigon.com.vn' ||
                 userEmailLower === 'trind' ||
                 userEmailLower === '123456' ||
                 user.uid === 'owner-uid-tri' || 
                 user.uid === '074e408f-8137-42e7-80b9-f18464987406'
               );

               if (isHardcodedOwner) {
                 // Cho phép khởi tạo tự động duy nhất với các tài khoản Owner cứng sáng lập
                 const newProfile: UserProfile = {
                   uid: user.uid,
                   displayName: user.displayName || 'Quản trị viên',
                   email: user.uid === 'owner-uid-tri' ? 'nguyendinhtri1987@gmail.com' : (user.email || ''),
                   role: 'owner',
                   photoURL: user.photoURL || null
                 };
                 await setDoc(profileRef, newProfile);
                 setProfile(newProfile);
               } else {
                 console.warn('Tài khoản chưa được khởi tạo bởi Quản trị viên:', user.email);
                 setProfile(null);
                 await signOut(auth);
                 alert('Tài khoản này chưa được khởi tạo hoặc kích hoạt bởi Quản trị viên. Vui lòng liên hệ Admin để nhận thông tin tài khoản.');
               }
            }
          }
          setLoading(false);
        }, (error) => {
          handleDbError(error, OperationType.GET, `users/${user.uid}`);
          setLoading(false);
        });
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = undefined;
      }
    };
  }, []);

  /**
   * Đăng nhập nhanh SSO Google (Mocked)
   */
  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  /**
   * Đăng nhập bằng Email/Tài khoản nội bộ
   */
  const signInWithEmail = async (emailOrUsername: string, pass: string) => {
    const formattedEmail = ensureEmail(emailOrUsername);
    const emailLower = formattedEmail.toLowerCase();
    
    // Check if it's one of the hardcoded owners/admin emails:
    const isHardcodedOwner = 
      emailLower === 'nguyendinhtri1987@gmail.com' ||
      emailLower === 'trind@bvtamtrisaigon.com.vn' ||
      emailLower === '123456@bvtamtrisaigon.com.vn' ||
      emailLower === 'trind' ||
      emailLower === '123456';

    if (!isHardcodedOwner) {
      // Query the 'users' collection to check if the user has been pre-created
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('email', '==', formattedEmail));
      const querySnap = await getDocs(q);
      
      if (querySnap.empty) {
        throw {
          code: 'auth/user-not-found',
          message: 'Tài khoản không tồn tại trên hệ thống. Toàn bộ tài khoản phải do Quản trị viên khởi tạo và cấp phát.'
        };
      }
    }
    
    await signInWithEmailAndPassword(auth, formattedEmail, pass);
  };

  /**
   * Đăng ký tài khoản nhân viên nội bộ
   */
  const signUpWithEmail = async (emailOrUsername: string, pass: string, name: string, role: UserRole, departmentId?: string) => {
    const formattedEmail = ensureEmail(emailOrUsername);
    const userCredential = await createUserWithEmailAndPassword(auth, formattedEmail, pass, name, role, departmentId);
    const newUser = userCredential.user;
    
    const newProfile: UserProfile = {
      uid: newUser.uid,
      displayName: name,
      email: formattedEmail,
      role: role,
      departmentId: departmentId || '',
      photoURL: null
    };
    setProfile(newProfile);
  };

  /**
   * Kiểm tra nhanh phân quyền của tài khoản hiện tại đối với từng thao tác trong ứng dụng
   */
  const hasPermission = useCallback((permissionKey: keyof Omit<RolePermissions, 'id' | 'name'>): boolean => {
    return checkUserPermission(profile, permissionKey, Object.values(rolePermissions));
  }, [profile, rolePermissions]);

  /**
   * Đổi mật khẩu tài khoản hiện tại
   */
  const changePassword = async (oldPass: string, newPass: string) => {
    if (!user) {
      throw new Error('Bạn chưa đăng nhập hệ thống.');
    }
    await changeUserPassword(user.uid, oldPass, newPass, user.email || profile?.email || undefined);
  };

  /**
   * Đăng xuất hệ thống
   */
  const logOut = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signInWithEmail, signUpWithEmail, changePassword, logOut, rolePermissions, hasPermission, sessionInfo }}>
      {children}
    </AuthContext.Provider>
  );
};

/**
 * Hook sử dụng Cơ sở dữ liệu và Cơ chế Định danh tập trung (Database Auth Hook)
 */
export const useDatabase = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useDatabase phải được sử dụng trong phạm vi thẻ DatabaseProvider');
  }
  return context;
};

// =================================================================================
// CÁC KHAI BÁO TƯƠNG THÍCH NGƯỢC (BACKWARD COMPATIBILITIES - ALIASES)
// Nhằm đảm bảo toàn bộ tệp tin hiện hữu chạy bình thường mà không gây lỗi biên dịch.
// =================================================================================
export { DatabaseProvider as FirebaseProvider };
export const useFirebase = useDatabase;
