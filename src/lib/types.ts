export type RoleKey = 'admin' | 'teacher' | 'parent';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: string;
}

export interface UserSummary {
  id?: string;
  name: string;
  phone?: string;
  email?: string;
  isActive?: boolean;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export interface Term {
  id: string;
  name: string;
  type: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  active: boolean;
}

export interface SchoolClass {
  id: string;
  grade: string;
  section: string;
  academicTermId: string;
  roomNo?: string;
  academicTerm?: { name: string; active: boolean };
}

export interface Subject {
  id: string;
  name: string;
  code: string;
}

export interface TeacherMapping {
  id: string;
  classId: string;
  subjectId: string;
  isClassTeacher: boolean;
  teacher?: UserSummary;
  schoolClass?: { grade: string; section: string };
  subject?: { name: string; code: string };
}

export interface TimetableSlot {
  id: string;
  day: string;
  periodNo: number;
  startTime: string;
  endTime: string;
  schoolClass?: { grade: string; section: string };
  subject?: { name: string; code: string };
  teacher?: UserSummary;
}

export interface Student {
  id: string;
  name: string;
  admissionNo: string;
  classId: string;
  parentUserId: string;
  rollNo?: string;
  schoolClass?: { grade: string; section: string };
}

export interface AttendanceRecord {
  id: string;
  studentId?: string;
  classId?: string;
  date: string;
  status: string;
  remarks?: string;
  student?: { id: string; name: string; admissionNo: string };
  markedBy?: { name: string };
}

export interface StudentAttendance {
  records: AttendanceRecord[];
  summary: {
    total: number;
    present: number;
    absent: number;
    late: number;
    percentage: number;
  };
}

export interface Mark {
  id: string;
  marksObtained: number;
  maxMarks: number;
  grade?: string;
  subject?: { name: string; code: string };
  exam?: { name: string; examDate: string; marksLocked: boolean };
}

export interface StudentMarks {
  marks: Mark[];
  grouped: Record<string, Mark[]>;
}

export interface Homework {
  id: string;
  homeworkDate: string;
  description: string;
  smsSent: boolean;
  createdAt?: string;
  subject?: { name: string; code: string };
  schoolClass?: { grade: string; section: string };
}

export interface FeeSummary {
  student: { name: string; admissionNo: string };
  summary: Array<{ feeType: string; amount: number; paidAmount: number; status: string; dueDate?: string }>;
  totals: { totalAmount: number; totalPaid: number; totalPending: number };
}

export interface ActivityParticipant {
  id: string;
  achievement?: string;
  position?: string;
  certificate: boolean;
  activity: { title: string; category: string; activityDate?: string };
}

export interface ParentDashboard {
  student: { name: string; admissionNo: string };
  attendanceThisMonth: { present: number; total: number; percentage: number };
  recentMarks: Mark[];
  pendingFees: Array<{ id: string; status: string; paidAmount: number; feeStructure: { feeType: string; amount: number } }>;
  todaysHomework: Homework[];
}

export interface AdminSnapshot {
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;
  pendingFeeCount: number;
  todayAttendance: Record<string, number>;
}

export interface CmsContent {
  id: string;
  contentType: string;
  title: string;
  body: string;
  isPublished: boolean;
  publishedAt?: string;
  expiresAt?: string;
}

export interface StaffRecord {
  id: string;
  userId?: string;
  staffType: string;
  employeeId: string;
  designation?: string;
  department?: string;
  joinDate?: string;
  user: UserSummary;
}

export interface VanRecord {
  id: string;
  vehicleNo: string;
  model?: string;
  routeName: string;
  routeDetails?: string;
  capacity: number;
  driverStaffId?: string;
  isActive?: boolean;
  driver?: UserSummary;
}

export interface Exam {
  id: string;
  name: string;
  academicTermId: string;
  examDate: string;
  marksLocked: boolean;
  totalMarks: number;
  academicTerm?: { name: string };
}

export interface FeeStructure {
  id: string;
  classId: string;
  academicTermId: string;
  feeType: string;
  amount: number;
  dueDate?: string;
  schoolClass?: { grade: string; section: string };
}

export interface ActivityRecord {
  id: string;
  academicTermId?: string;
  category: string;
  title: string;
  description?: string;
  activityDate?: string;
  participantCount: number;
}
