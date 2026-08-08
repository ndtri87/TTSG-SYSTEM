import {
  CRMAccount,
  CRMContact,
  CRMLead,
  CRMOpportunity,
  CRMEmail,
  CRMMeeting,
  CRMCall,
  CRMTask,
  CRMKnowledgeBase
} from '../types';

export const INITIAL_ACCOUNTS: Omit<CRMAccount, 'id'>[] = [
  {
    name: 'sad',
    code: 'ACC-001',
    type: 'Bệnh nhân' as any,
    industry: 'Thời trang và phụ kiện',
    country: '',
    phone: '0901 234 567',
    email: 'sad@example.com',
    address: 'Hà Nội',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động',
    notes: 'Tài khoản mẫu thử nghiệm'
  },
  {
    name: 'AFP Supply',
    code: 'ACC-002',
    type: 'Khách hàng' as any,
    industry: 'Nhà phân phối',
    country: 'Germany',
    phone: '+491771234567',
    email: 'contact@afp-supply.com',
    address: 'Berlin, Germany',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động',
    notes: 'Nhà phân phối thiết bị y tế Đức'
  },
  {
    name: "Irving's Sport Goods Branch",
    code: 'ACC-003',
    type: 'Khách hàng' as any,
    industry: 'Thời trang và phụ kiện',
    country: 'United States',
    phone: '+12565978332',
    email: 'branch@irving-sports.com',
    address: 'New York, USA',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động',
    notes: 'Chi nhánh thể thao'
  },
  {
    name: 'Janeville',
    code: 'ACC-004',
    type: 'Khách hàng' as any,
    industry: 'Điện máy',
    country: 'France',
    phone: '+12453749230',
    email: 'info@janeville.fr',
    address: 'Paris, France',
    assignedStaff: 'Ben Smith',
    status: 'Hoạt động'
  },
  {
    name: 'Intelacard',
    code: 'ACC-005',
    type: 'Đối tác' as any,
    industry: 'Viễn thông',
    country: 'Germany',
    phone: '+16861260022',
    email: 'support@intelacard.de',
    address: 'Munich, Germany',
    assignedStaff: 'Adam Powers',
    status: 'Hoạt động'
  },
  {
    name: 'Stop & Shop',
    code: 'ACC-006',
    type: 'Đại lý' as any,
    industry: 'Bán lẻ',
    country: 'United Kingdom',
    phone: '+17883364272',
    email: 'sales@stopandshop.co.uk',
    address: 'London, UK',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động'
  },
  {
    name: 'MoneyIntro',
    code: 'ACC-007',
    type: 'Nhà đầu tư' as any,
    industry: 'Tín dụng',
    country: 'United Kingdom',
    phone: '+17719341924',
    email: 'invest@moneyintro.com',
    address: 'London, UK',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động'
  },
  {
    name: 'EasyReservations',
    code: 'ACC-008',
    type: 'Khách hàng' as any,
    industry: 'Giải trí',
    country: 'Poland',
    phone: '+18870717424',
    email: 'booking@easyres.pl',
    address: 'Warsaw, Poland',
    assignedStaff: 'Ben Smith',
    status: 'Hoạt động'
  },
  {
    name: 'Stratabiz',
    code: 'ACC-009',
    type: 'Đại lý' as any,
    industry: 'Điện máy',
    country: 'Italy',
    phone: '+13229886836',
    email: 'contact@stratabiz.it',
    address: 'Rome, Italy',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động'
  },
  {
    name: 'Prospa-Palnes Bank',
    code: 'ACC-010',
    type: 'Khách hàng' as any,
    industry: 'Ngân hàng',
    country: 'Germany',
    phone: '+16543910570',
    email: 'corporate@prospa-bank.de',
    address: 'Frankfurt, Germany',
    assignedStaff: 'Adam Powers',
    status: 'Hoạt động'
  },
  {
    name: 'National Lumber',
    code: 'ACC-011',
    type: 'Đối tác' as any,
    industry: 'Chế tạo',
    country: 'United States',
    phone: '+15138043344',
    email: 'orders@nationallumber.com',
    address: 'Boston, USA',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động'
  },
  {
    name: "Win's Private Hospital",
    code: 'ACC-012',
    type: 'Khách hàng' as any,
    industry: 'Chăm sóc sức khỏe',
    country: 'France',
    phone: '+13542993493',
    email: 'contact@winshospital.fr',
    address: 'Lyon, France',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động'
  },
  {
    name: "Irving's Sport Goods",
    code: 'ACC-013',
    type: 'Khách hàng' as any,
    industry: 'Thể thao',
    country: 'United States',
    phone: '+12565978332',
    email: 'headquarters@irving-sports.com',
    address: 'Chicago, USA',
    assignedStaff: 'Jack Adams',
    status: 'Hoạt động'
  }
];

export const INITIAL_CONTACTS: Omit<CRMContact, 'id'>[] = [
  {
    name: 'Frederick Devine',
    accountName: 'AFP Supply',
    title: 'Giám đốc Mua hàng',
    phone: '+491771234567',
    email: 'f.devine@afp-supply.com',
    isPrimary: true
  },
  {
    name: 'Stanley Evans',
    accountName: "Irving's Sport Goods",
    title: 'Quản lý Chi nhánh',
    phone: '+12565978332',
    email: 'stanley.evans@mail.com',
    isPrimary: true
  },
  {
    name: 'Laura Mason',
    accountName: 'National Lumber',
    title: 'Trưởng phòng Vật tư',
    phone: '+15138043344',
    email: 'laura-mason@mail.us',
    isPrimary: false
  },
  {
    name: 'Scott Campbell',
    accountName: 'Stop & Shop',
    title: 'Đại diện Thương mại',
    phone: '+17883364272',
    email: 'scottcampbell@demo.com',
    isPrimary: true
  },
  {
    name: 'Bradley Wyatt',
    accountName: 'MoneyIntro',
    title: 'Cố vấn Tín dụng',
    phone: '+17719341924',
    email: 'bradley.wyatt@mail.com',
    isPrimary: true
  },
  {
    name: 'Aubert Loiselle',
    accountName: "Win's Private Hospital",
    title: 'Quản trị Bệnh viện',
    phone: '+13542993493',
    email: 'aubertloiselle@demo.com',
    isPrimary: true
  },
  {
    name: 'Roxanne Beaulieu',
    accountName: 'Janeville',
    title: 'Trưởng phòng Kỹ thuật',
    phone: '+12453749230',
    email: 'roxa.beaulieu@example.com',
    isPrimary: false
  },
  {
    name: 'Ines Dietrich',
    accountName: 'Prospa-Palnes Bank',
    title: 'Chuyên viên Ngân hàng',
    phone: '+16543910570',
    email: 'ines.dietrich@demo.com',
    isPrimary: true
  },
  {
    name: 'Patrick Schroeder',
    accountName: 'Intelacard',
    title: 'Chuyên gia Viễn thông',
    phone: '+16861260022',
    email: 'patrick.schroeder@intelacard.de',
    isPrimary: true
  },
  {
    name: 'Amadei Olszewski',
    accountName: "Win's Private Hospital",
    title: 'Bác sĩ Trưởng khoa',
    phone: '+16030758099',
    email: 'amadei.olszewski@mail.com',
    isPrimary: false
  },
  {
    name: 'Sara Johnson',
    accountName: 'Stop & Shop',
    title: 'Phụ trách Chăm sóc Khách hàng',
    phone: '+10655578645',
    email: 'sara.johnson@example.com',
    isPrimary: false
  },
  {
    name: 'Rosemarie Fortier',
    accountName: 'Janeville',
    title: 'Điều phối viên Dự án',
    phone: '+12494548393',
    email: 'rosemarie.fortier@teleworm.us',
    isPrimary: false
  },
  {
    name: 'Alexander Beike',
    accountName: 'Intelacard',
    title: 'Giám đốc Công nghệ',
    phone: '+10342497585',
    email: 'alexander.beike@mail.com',
    isPrimary: false
  },
  {
    name: 'Amelia Cooper',
    accountName: 'Stop & Shop',
    title: 'Quản lý Đơn hàng',
    phone: '+17959849880',
    email: 'ameliacooper@example.com',
    isPrimary: false
  },
  {
    name: 'Toby Bowen',
    accountName: 'MoneyIntro',
    title: 'Phân tích Tài chính',
    phone: '+17701348151',
    email: 'tobias.bowen@demo.com',
    isPrimary: false
  },
  {
    name: 'Hanna Woźniak',
    accountName: 'EasyReservations',
    title: 'Điều phối Đặt chỗ',
    phone: '+18870717424',
    email: 'hanna23wozniak@mail.com',
    isPrimary: true
  },
  {
    name: 'Diego Beneventi',
    accountName: 'Stratabiz',
    title: 'Đại diện Kinh doanh',
    phone: '+13229886836',
    email: 'diego.beneventi@example.com',
    isPrimary: true
  },
  {
    name: 'Jessika Kuefer',
    accountName: 'Prospa-Palnes Bank',
    title: 'Giao dịch viên Cao cấp',
    phone: '+15371681070',
    email: 'jessika.kuefer@example.com',
    isPrimary: false
  }
];

export const INITIAL_LEADS: Omit<CRMLead, 'id'>[] = [
  {
    name: 'sd sad',
    source: 'Google Review',
    serviceInterest: 'Khảo sát nhu cầu',
    phone: '0901 000 111',
    email: 'sdsad@example.com',
    status: 'Đã chuyển đổi' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Andrew Peterson',
    source: 'Website Bệnh viện',
    serviceInterest: 'Gói khám VIP',
    phone: '+12197664114',
    email: 'andrew.peterson@example.com',
    status: 'Đang tiến hành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Antonio Ricci',
    source: 'Zalo OA',
    serviceInterest: 'Tư vấn Bảo hiểm',
    phone: '+13285250667',
    email: 'antonio.ricci@example.com',
    status: 'Mới' as any,
    assignedStaff: 'Adam Powers'
  },
  {
    name: 'Charles Patry',
    source: 'Hotline CSKH',
    serviceInterest: 'Tầm soát ung thư',
    phone: '+12393953979',
    email: 'charles.patry@demo.com',
    status: 'Thùng rác' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Nina Thomson',
    source: 'Khảo sát tại viện',
    serviceInterest: 'Gói sinh Trọn gói',
    phone: '+10794476017',
    email: 'ninathomson@example.com',
    status: 'Mới' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Amadei Nowak',
    source: 'Giới thiệu',
    serviceInterest: 'Lọc thận nhân tạo',
    phone: '+18891707045',
    email: 'amadei.nowak@example.com',
    status: 'Đang tiến hành' as any,
    assignedStaff: 'Ben Smith'
  },
  {
    name: 'George Barrios',
    source: 'Facebook Ads',
    serviceInterest: 'Khám Nhi tổng quát',
    phone: '+16330617624',
    email: 'george.barrios@demo.com',
    status: 'Chỉ định' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Timothy Harris',
    source: 'Tổng đài',
    serviceInterest: 'Hỗ trợ cấp cứu',
    phone: '+16609528448',
    email: 'timothy.harris@example.com',
    status: 'Chết' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Felix Hirsch',
    source: 'Chăm sóc khách hàng',
    serviceInterest: 'Tái khám nội trú',
    phone: '+10402485076',
    email: 'felix.hirsch@demo.com',
    status: 'Đã chuyển đổi' as any,
    assignedStaff: 'Adam Powers'
  },
  {
    name: 'Mirella Bruno',
    source: 'Website',
    serviceInterest: 'Khám mắt & Tai mũi họng',
    phone: '+13100696080',
    email: 'mira.bruno@demo.com',
    status: 'Mới' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Basilio Rizzo',
    source: 'Sự kiện y tế',
    serviceInterest: 'Khám sức khỏe doanh nghiệp',
    phone: '+13887302786',
    email: 'basiliorizzo@mail.com',
    status: 'Đang tiến hành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Alexander Schmidt',
    source: 'Google Ads',
    serviceInterest: 'Chụp chiếu MRI',
    phone: '+12841986001',
    email: 'alex.schmidt@example.com',
    status: 'Chỉ định' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Nadine Fried',
    source: 'Kênh đối tác',
    serviceInterest: 'Xét nghiệm sinh hóa',
    phone: '+16725124757',
    email: 'nadine.fried@demo.com',
    status: 'Thùng rác' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Gertruda Wysocka',
    source: 'Khảo sát',
    serviceInterest: 'Tư vấn dinh dưỡng',
    phone: '+48947629804',
    email: 'gertruda.wysocka@example.com',
    status: 'Đã chuyển đổi' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Karolina Olszewska',
    source: 'Google Search',
    serviceInterest: 'Tiêm chủng vắc xin',
    phone: '+16044431515',
    email: 'karolinaolszewska@spy.com',
    status: 'Mới' as any,
    assignedStaff: 'Jack Adams'
  }
];

export const INITIAL_OPPORTUNITIES: Omit<CRMOpportunity, 'id'>[] = [
  {
    name: 'Laptop Bulk Purchase & Installation',
    accountName: 'National Lumber',
    stage: 'Khảo sát',
    amount: 61250,
    closeDate: 'Hôm nay',
    assignedStaff: 'Jack Adams',
    contacts: [{ name: 'Bradley Wyatt', role: 'Tạo quyết định', isPrimary: true }],
    notes: 'Khảo sát nhu cầu mua sắm laptop số lượng lớn'
  },
  {
    name: 'Monitors+Laptops Bulk Order',
    accountName: "Win's Private Hospital",
    stage: 'Khảo sát',
    amount: 36675,
    closeDate: 'Th7 27',
    assignedStaff: 'Jack Adams',
    contacts: [{ name: 'Amadei Olszewski', role: 'Bác sĩ Trưởng khoa', isPrimary: true }]
  },
  {
    name: 'Office Equipment Purchase & Installation',
    accountName: 'MoneyIntro',
    stage: 'Khảo sát',
    amount: 3045,
    closeDate: 'Th7 27',
    assignedStaff: 'Jack Adams',
    team: 'Phòng Bán hàng',
    contacts: [
      { name: 'Bradley Wyatt', role: 'Tạo quyết định', isPrimary: true },
      { name: 'Toby Bowen', role: 'Phụ thuộc', isPrimary: false }
    ],
    description: 'Trọn gói thiết bị văn phòng và lắp đặt phòng IT'
  },
  {
    name: 'Bulk Order #519',
    accountName: 'National Lumber',
    stage: 'Khảo sát',
    amount: 23900,
    closeDate: 'Th5 21',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Bulk Order #23',
    accountName: 'Stop & Shop',
    stage: 'Khảo sát',
    amount: 5600,
    closeDate: 'Th5 22',
    assignedStaff: 'Jack Adams'
  },

  // Column 2: Trình độ chuyên môn
  {
    name: '25 Laptops for Stop&Shop',
    accountName: 'Stop & Shop',
    stage: 'Trình độ chuyên môn',
    amount: 55030,
    closeDate: 'Th7 16',
    assignedStaff: 'Jack Adams',
    contacts: [{ name: 'Sara Johnson', role: 'Phụ trách Chăm sóc Khách hàng', isPrimary: true }]
  },
  {
    name: '15 Tablets Purchase',
    accountName: 'Janeville',
    stage: 'Trình độ chuyên môn',
    amount: 2250,
    closeDate: 'Th7 28',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Call Center Equipment Order',
    accountName: 'Stratabiz',
    stage: 'Trình độ chuyên môn',
    amount: 8200,
    closeDate: 'Th7 28',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Bulk Order #24',
    accountName: 'National Lumber',
    stage: 'Trình độ chuyên môn',
    amount: 13490,
    closeDate: 'Th5 21',
    assignedStaff: 'Jack Adams'
  },

  // Column 3: Giá đưa ra
  {
    name: 'Speaker Bulk Order #1235',
    accountName: 'National Lumber',
    stage: 'Giá đưa ra',
    amount: 4900,
    closeDate: 'Th4 23',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Tablets & Laptops + Installation',
    accountName: 'MoneyIntro',
    stage: 'Giá đưa ra',
    amount: 8900,
    closeDate: 'Th7 28',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Phone Purchase & Services',
    accountName: 'Stratabiz',
    stage: 'Giá đưa ra',
    amount: 6350,
    closeDate: 'Th7 18',
    assignedStaff: 'Jack Adams'
  },
  {
    name: '16 Items Order & Maintenance',
    accountName: 'National Lumber',
    stage: 'Giá đưa ra',
    amount: 3650,
    closeDate: 'Th7 25',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Office Electronics & Services',
    accountName: 'EasyReservations',
    stage: 'Giá đưa ra',
    amount: 3510,
    closeDate: 'Th7 26',
    assignedStaff: 'Ben Smith'
  },

  // Column 4: Đàm phán
  {
    name: 'Office Equipment Repairs',
    accountName: 'Stop & Shop',
    stage: 'Đàm phán',
    amount: 4000,
    closeDate: 'Th7 17',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Office Equipment Renovation',
    accountName: 'Intelacard',
    stage: 'Đàm phán',
    amount: 1730,
    closeDate: 'Th7 23',
    assignedStaff: 'Adam Powers'
  },
  {
    name: 'Laptop Maintenance & Repairs',
    accountName: "Irving's Sport Goods",
    stage: 'Đàm phán',
    amount: 5000,
    closeDate: 'Th7 23',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Bulk Order #456',
    accountName: 'MoneyIntro',
    stage: 'Đàm phán',
    amount: 10000,
    closeDate: 'Th7 25',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Accessories Bulk Order',
    accountName: 'Janeville',
    stage: 'Đàm phán',
    amount: 6450,
    closeDate: 'Th7 16',
    assignedStaff: 'Jack Adams'
  },

  // Column 5: Chốt đơn
  {
    name: 'Accessories for sports trainers',
    accountName: "Irving's Sport Goods",
    stage: 'Chốt đơn',
    amount: 8130,
    closeDate: 'Hôm qua',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Laptops for employees',
    accountName: 'AFP Supply',
    stage: 'Chốt đơn',
    amount: 11000,
    closeDate: 'Hôm nay',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'New devices & installation',
    accountName: 'Stop & Shop',
    stage: 'Chốt đơn',
    amount: 4150,
    closeDate: 'Th7 26',
    assignedStaff: 'Jack Adams'
  },
  {
    name: 'Tablets Repair',
    accountName: 'EasyReservations',
    stage: 'Chốt đơn',
    amount: 4000,
    closeDate: 'Th6 08',
    assignedStaff: 'Ben Smith'
  },
  {
    name: 'Bulk Order #568',
    accountName: 'Janeville',
    stage: 'Chốt đơn',
    amount: 6500,
    closeDate: 'Hôm nay',
    assignedStaff: 'Jack Adams'
  }
];

export const INITIAL_EMAILS: Omit<CRMEmail, 'id'>[] = [
  {
    subject: 'Kết quả Khám sức khỏe định kỳ Doanh nghiệp - Công ty May Tây Hồ',
    from: 'cskh@benhvienttsg.vn',
    to: 'hanhchinh@maytayho.com',
    cc: 'banggiamdoc@benhvienttsg.vn',
    date: '28/07/2026 14:30',
    status: 'Đã nhận',
    folder: 'inbox',
    isRead: false,
    isStarred: true,
    body: 'Kính gửi Ban Lãnh đạo và Phòng Nhân sự Công ty May Tây Hồ,\n\nBệnh viện hân hạnh gửi kết quả khám sức khỏe tổng quát quý II/2026 cho 120 nhân viên. Vui lòng xem tệp đính kèm bên dưới.\n\nTrân trọng,\nPhòng CSKH Bệnh viện',
    relatedTo: 'May Tây Hồ',
    attachments: [{ name: 'KetQua_MayTayHo_Q2.pdf', size: '2.4 MB' }]
  },
  {
    subject: 'Báo giá hợp đồng cung cấp thiết bị y tế y khoa VIP 2026',
    from: 'sales@afp-supply.com',
    to: 'cskh@benhvienttsg.vn',
    date: '27/07/2026 09:15',
    status: 'Đã nhận',
    folder: 'inbox',
    isRead: true,
    isStarred: false,
    body: 'Kính gửi Phòng Vật tư Bệnh viện,\nChúng tôi xin gửi bảng chào giá ưu đãi cho các dòng máy xét nghiệm tự động hóa mới nhất từ CHLB Đức.',
    relatedTo: 'AFP Supply'
  },
  {
    subject: 'Xác nhận lịch tư vấn dịch vụ Lọc thận nhân tạo',
    from: 'cskh@benhvienttsg.vn',
    to: 'khang.du@gmail.com',
    date: '26/07/2026 16:20',
    status: 'Đã gửi',
    folder: 'sent',
    isRead: true,
    body: 'Chào anh Khang, Bệnh viện đã tiếp nhận yêu cầu đặt lịch tư vấn chuyên khoa Lọc thận vào 09:00 sáng mai tại Tầng 2 Khoa Lọc Thận.',
    relatedTo: 'Dư Mạnh Khang'
  },
  {
    subject: 'Dự thảo Hợp đồng Khám Sức khỏe Doanh nghiệp 2026 - Bản nháp #2',
    from: 'cskh@benhvienttsg.vn',
    to: 'phaply@nationallumber.com',
    date: '25/07/2026 11:00',
    status: 'Bản nháp',
    folder: 'drafts',
    isRead: true,
    body: 'Dự thảo hợp đồng cần bổ sung điều khoản ưu đãi chiết khấu 5% khi chốt đơn trước 30/08.',
    relatedTo: 'National Lumber'
  },
  {
    subject: 'Báo cáo tổng hợp ý kiến phản ánh dịch vụ CSKH tháng 7/2026',
    from: 'jack.adams@benhvienttsg.vn',
    to: 'cskh@benhvienttsg.vn',
    date: '24/07/2026 18:00',
    status: 'Đã nhận',
    folder: 'important',
    isStarred: true,
    isRead: true,
    body: 'Báo cáo tổng hợp 42 lượt phản ánh khách hàng trong tháng 7. Tỷ lệ hài lòng đạt 96.8%.',
    relatedTo: 'Báo cáo CSKH'
  },
  {
    subject: 'Cảm ơn Quý khách đã tham gia Khảo sát chất lượng dịch vụ',
    from: 'cskh@benhvienttsg.vn',
    to: 'customer@irving-sports.com',
    date: '23/07/2026 10:00',
    status: 'Đã gửi',
    folder: 'sales',
    isRead: true,
    body: 'Xin chân thành cảm ơn ý kiến đóng góp quý báu của anh/chị dành cho đội ngũ Y Bác sĩ Bệnh viện.',
    relatedTo: "Irving's Sport Goods"
  }
];

export const INITIAL_MEETINGS: Omit<CRMMeeting, 'id'>[] = [
  {
    title: 'Thảo luận cơ hội bán hàng & CSKH',
    date: 'Th7 15 10:00',
    time: '10:00',
    duration: '60 phút',
    location: 'Phòng Họp A',
    status: 'Lên lịch' as any,
    attendees: 'Jack Adams',
    notes: 'Thảo luận về cơ hội kinh doanh thiết bị y tế & văn phòng'
  },
  {
    title: 'Ăn trưa làm việc với đối tác kinh doanh',
    date: 'Th7 21 10:30',
    time: '10:30',
    duration: '90 phút',
    location: 'Nhà hàng VIP',
    status: 'Đã hoàn thành' as any,
    attendees: 'Jack Adams',
    notes: 'Gặp gỡ ăn trưa đối tác chiến lược'
  },
  {
    title: 'Họp với nhà cung cấp sản phẩm y tế',
    date: 'Th7 22 14:00',
    time: '14:00',
    duration: '90 phút',
    location: 'Phòng Họp 2',
    status: 'Đã hoàn thành' as any,
    attendees: 'Jack Adams'
  },
  {
    title: 'Gặp đối tác đơn vị vận chuyển',
    date: 'Th7 23 14:00',
    time: '14:00',
    duration: '60 phút',
    location: 'Văn phòng Vận chuyển',
    status: 'Đã hoàn thành' as any,
    attendees: 'Jack Adams'
  },
  {
    title: 'Ăn trưa làm việc cùng Ban Giám đốc',
    date: 'Th7 25 11:00',
    time: '11:00',
    duration: '90 phút',
    location: 'Sảnh Trung tâm',
    status: 'Đã hoàn thành' as any,
    attendees: 'Jack Adams'
  },
  {
    title: 'Demo thiết bị y tế Smart Laser',
    date: 'Th7 27 12:00',
    time: '12:00',
    duration: '60 phút',
    location: 'Phòng Demo Kỹ thuật',
    status: 'Đã hoàn thành' as any,
    attendees: 'Jack Adams'
  },
  {
    title: 'Họp giao ban đội ngũ CSKH',
    date: 'Th7 29 09:00',
    time: '09:00',
    duration: '120 phút',
    location: 'Phòng Họp 1',
    status: 'Đã hoàn thành' as any,
    attendees: 'Jack Adams'
  },
  {
    title: 'Họp với các bên liên quan',
    date: 'Th7 30 11:00',
    time: '11:00',
    duration: '60 phút',
    location: 'Phòng Họp Ban Giám đốc',
    status: 'Lên lịch' as any,
    attendees: 'Jack Adams'
  },
  {
    title: 'Thảo luận kế hoạch triển khai',
    date: 'Th7 31 11:00',
    time: '11:00',
    duration: '120 phút',
    location: 'Phòng Họp 2',
    status: 'Lên lịch' as any,
    attendees: 'Jack Adams'
  },
  {
    title: 'Đánh giá nghiệm thu công việc',
    date: 'Th7 31 14:00',
    time: '14:00',
    duration: '120 phút',
    location: 'Phòng Họp 1',
    status: 'Lên lịch' as any,
    attendees: 'Jack Adams'
  },
  {
    title: 'Họp giao ban đầu ngày',
    date: 'Th8 01 10:00',
    time: '10:00',
    duration: '30 phút',
    location: 'Phòng Họp 1',
    status: 'Lên lịch' as any,
    attendees: 'Jack Adams'
  }
];

export const INITIAL_CALLS: Omit<CRMCall, 'id'>[] = [
  {
    title: 'Đàm phán giá với nhà cung cấp',
    direction: 'Gọi ra (Outbound)',
    phone: '+12565978332',
    customerName: 'AFP Supply',
    date: 'Th7 18 08:15',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams',
    notes: 'Đàm phán bảng giá cung ứng thiết bị y tế'
  },
  {
    title: 'Điều chỉnh giá & lịch giao hàng',
    direction: 'Gọi ra (Outbound)',
    phone: '+13542993493',
    customerName: 'Stop & Shop',
    date: 'Th7 18 10:30',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams',
    notes: 'Điều chỉnh lịch giao hàng và chính sách chiết khấu'
  },
  {
    title: 'Gọi điện chăm sóc lại Lead cũ',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'Danh sách Lead tiềm năng',
    date: 'Th7 19 16:15',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams',
    notes: 'Gọi chăm sóc lại tệp khách hàng chưa chốt'
  },
  {
    title: 'Thảo luận chính sách giá mới',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'Stratabiz',
    date: 'Th7 21 16:30',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Yêu cầu chiết khấu cho đơn hàng lớn',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'MoneyIntro',
    date: 'Th7 22 11:30',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Gọi chăm sóc lại khách hàng tiềm năng',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 23 09:00',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Xử lý sự cố giao hàng chậm',
    direction: 'Gọi vào (Inbound)',
    phone: '0901234567',
    customerName: "Irving's Sport Goods",
    date: 'Th7 23 09:15',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Adam Powers',
    notes: 'Giải quyết khiếu nại giao chậm'
  },
  {
    title: 'Đính chính địa chỉ giao hàng',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 24 10:00',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Họp trực tuyến với nhà đầu tư',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 24 11:00',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Giải quyết khiếu nại giao hàng',
    direction: 'Gọi vào (Inbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 24 13:30',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Thảo luận phương án giao hàng',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 25 10:00',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Xác nhận đơn hàng của Mr. Thompson',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 28 13:30',
    status: 'Đã hoàn thành' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Thảo luận bài thuyết trình sản phẩm',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 30 12:00',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Xử lý khiếu nại thời gian giao hàng',
    direction: 'Gọi vào (Inbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 30 13:30',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Thảo luận chính sách chiết khấu',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 30 14:00',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Họp trực tuyến với đối tác chiến lược',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 30 14:30',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Đàm phán chiết khấu với Mr. Thompson',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th7 31 10:30',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Chăm sóc khách hàng thân thiết tái khám',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th8 01 11:30',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Thảo luận giao diện cổng thông tin',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th8 04 13:30',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Tư vấn về chính sách bảo hành thiết bị',
    direction: 'Gọi vào (Inbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th8 08 10:00',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  },
  {
    title: 'Thương lượng chiết khấu đặc biệt 20%',
    direction: 'Gọi ra (Outbound)',
    phone: '0901234567',
    customerName: 'N/A',
    date: 'Th8 08 16:30',
    status: 'Lên lịch gọi lại' as any,
    assignedStaff: 'Jack Adams'
  }
];

export const INITIAL_TASKS: Omit<CRMTask, 'id'>[] = [
  {
    title: 'Bàn giao đơn hàng cho bên vận chuyển',
    priority: 'Gấp' as any,
    status: 'Đang làm' as any,
    dueDate: 'Th7 19',
    department: 'Kho vận',
    assignedTo: 'Jack Adams',
    description: 'Bàn giao đơn hàng vật tư cho đơn vị vận chuyển'
  },
  {
    title: 'Phân tích số liệu bán hàng & CSKH',
    priority: 'Bình thường' as any,
    status: 'Đã hoàn thành' as any,
    dueDate: 'Th7 21',
    department: 'CSKH',
    assignedTo: 'Jack Adams',
    description: 'Phân tích số liệu doanh thu tuần 3'
  },
  {
    title: 'Gửi báo cáo phân tích tuần cho Ban Giám đốc',
    priority: 'Bình thường' as any,
    status: 'Đã hoàn thành' as any,
    dueDate: 'Th7 22',
    department: 'CSKH',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Chuẩn bị bài thuyết trình sản phẩm',
    priority: 'Bình thường' as any,
    status: 'Đã hoàn thành' as any,
    dueDate: 'Th7 24',
    department: 'Marketing',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Hoàn thiện tài liệu giới thiệu dịch vụ',
    priority: 'Bình thường' as any,
    status: 'Đã hoàn thành' as any,
    dueDate: 'Th7 27',
    department: 'Kinh doanh',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Tổ chức triển lãm thiết bị y tế',
    priority: 'Bình thường' as any,
    status: 'Đã hoàn thành' as any,
    dueDate: 'Th7 28',
    department: 'Kinh doanh',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Rà soát báo cáo gửi Ban Giám đốc',
    priority: 'Gấp' as any,
    status: 'Đang làm' as any,
    dueDate: 'Th7 29',
    department: 'Ban Giám đốc',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Lập kế hoạch doanh số CSKH tháng 8',
    priority: 'Bình thường' as any,
    status: 'Đang làm' as any,
    dueDate: 'Th7 29',
    department: 'CSKH',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Đóng gói đơn hàng thiết bị 30 bộ',
    priority: 'Gấp' as any,
    status: 'Đang làm' as any,
    dueDate: 'Th7 30',
    department: 'Kho vận',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Chuẩn bị báo cáo doanh thu hàng năm',
    priority: 'Bình thường' as any,
    status: 'Đang làm' as any,
    dueDate: 'Th7 30',
    department: 'Kế toán',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Gửi dự thảo đơn hàng cho đối tác A.Beike',
    priority: 'Bình thường' as any,
    status: 'Đang làm' as any,
    dueDate: 'Th7 30',
    department: 'Kinh doanh',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Duyệt ngân sách Marketing & CSKH',
    priority: 'Gấp' as any,
    status: 'Chưa bắt đầu' as any,
    dueDate: 'Th7 31',
    department: 'Tài chính',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Gửi email cho các nhà cung cấp tiềm năng',
    priority: 'Thấp' as any,
    status: 'Chưa bắt đầu' as any,
    dueDate: 'Th7 31',
    department: 'Mua hàng',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Tạo lệnh giao hàng SO-00014',
    priority: 'Bình thường' as any,
    status: 'Chưa bắt đầu' as any,
    dueDate: 'Th8 02',
    department: 'Kho vận',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Nghiệm thu bản thảo giao diện cổng CSKH',
    priority: 'Bình thường' as any,
    status: 'Chưa bắt đầu' as any,
    dueDate: 'Th8 02',
    department: 'IT',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Kiểm tra sự cố cổng thanh toán',
    priority: 'Bình thường' as any,
    status: 'Chưa bắt đầu' as any,
    dueDate: 'Th8 03',
    department: 'IT',
    assignedTo: 'Jack Adams'
  },
  {
    title: 'Gửi email thông báo cho đối tác',
    priority: 'Thấp' as any,
    status: 'Chưa bắt đầu' as any,
    dueDate: 'Th8 04',
    department: 'CSKH',
    assignedTo: 'Jack Adams'
  }
];

export const INITIAL_KNOWLEDGE_BASE: Omit<CRMKnowledgeBase, 'id'>[] = [
  {
    title: 'Quy trình Tiếp nhận & Xử lý Phản ánh Bệnh nhân (CRM Standard)',
    category: 'Quy trình CSKH',
    content: '1. Tiếp nhận thông tin từ các kênh.\n2. Phân loại mức độ ưu tiên.\n3. Chuyển thông tin khoa phòng liên quan.\n4. Xác minh và liên hệ xoa dịu.\n5. Báo cáo Ban Giám đốc.',
    author: 'Phòng CSKH',
    updatedAt: '2026-07-20'
  },
  {
    title: 'Hướng dẫn Bảo lãnh Viện phí & Giải quyết Vấn đề BHYT',
    category: 'Hướng dẫn BHYT',
    content: 'Quy trình chuyển tiếp thông tin Y vụ, cấp lại giấy nghỉ hưởng BHXH.',
    author: 'Phòng Y Vụ',
    updatedAt: '2026-07-15'
  }
];
