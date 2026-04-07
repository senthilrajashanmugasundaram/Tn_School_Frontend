import axios from 'axios';
import type {
  ActivityParticipant,
  ActivityRecord,
  AdminSnapshot,
  ApiEnvelope,
  AuthUser,
  CmsContent,
  FeeSummary,
  Homework,
  LoginResponse,
  ParentDashboard,
  RoleKey,
  SchoolClass,
  StaffRecord,
  Student,
  StudentAttendance,
  StudentMarks,
  Subject,
  TeacherMapping,
  Term,
  TimetableSlot,
  VanRecord,
  Exam,
  FeeStructure,
  AttendanceRecord,
} from './types';

const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080/api';
const TOKEN_KEY = 'tn_school_access_token';

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function setAccessToken(token: string | null) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    delete api.defaults.headers.common.Authorization;
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearAccessToken() {
  setAccessToken(null);
}

async function getEnvelopeData<T>(path: string) {
  const response = await api.get<ApiEnvelope<T>>(path);
  return response.data.data;
}

async function postEnvelopeData<T>(path: string, body: unknown) {
  const response = await api.post<ApiEnvelope<T>>(path, body);
  return response.data.data;
}

async function patchEnvelopeData<T>(path: string, body: unknown) {
  const response = await api.patch<ApiEnvelope<T>>(path, body);
  return response.data.data;
}

export async function loginWithPhone(phone: string, password: string) {
  const response = await api.post<ApiEnvelope<LoginResponse>>('/auth/login', { phone, password });
  const login = response.data.data;
  setAccessToken(login.accessToken);
  return login;
}

export async function getCurrentUser() {
  return getEnvelopeData<AuthUser>('/auth/me');
}

export async function logout() {
  try {
    await api.post('/auth/logout');
  } finally {
    clearAccessToken();
  }
}

export async function loadAdminPortalData() {
  const [snapshot, terms, classes, subjects, students, cmsItems, staff, vans, exams, feeStructures, activities] = await Promise.all([
    getEnvelopeData<AdminSnapshot>('/reports/admin/snapshot'),
    getEnvelopeData<Term[]>('/academic/terms'),
    getEnvelopeData<SchoolClass[]>('/academic/classes'),
    getEnvelopeData<Subject[]>('/academic/subjects'),
    getEnvelopeData<Student[]>('/students'),
    getEnvelopeData<CmsContent[]>('/cms/admin/all'),
    getEnvelopeData<StaffRecord[]>('/staff'),
    getEnvelopeData<VanRecord[]>('/transport/vans'),
    getEnvelopeData<Exam[]>('/marks/exams'),
    getEnvelopeData<FeeStructure[]>('/fees/structures'),
    getEnvelopeData<ActivityRecord[]>('/activities'),
  ]);

  return { snapshot, terms, classes, subjects, students, cmsItems, staff, vans, exams, feeStructures, activities };
}

export async function loadTeacherPortalData(teacherId: string) {
  const [mappings, timetable, homework, terms, exams] = await Promise.all([
    getEnvelopeData<TeacherMapping[]>(`/academic/mappings/teacher/${teacherId}`),
    getEnvelopeData<TimetableSlot[]>(`/academic/timetable/teacher/${teacherId}`),
    getEnvelopeData<Homework[]>('/homework/my'),
    getEnvelopeData<Term[]>('/academic/terms'),
    getEnvelopeData<Exam[]>('/marks/exams'),
  ]);

  return { mappings, timetable, homework, terms, exams };
}

export async function loadParentPortalData(studentId?: string) {
  const children = await getEnvelopeData<Student[]>('/students/my/children');

  if (!studentId) {
    studentId = children[0]?.id;
  }

  if (!studentId) {
    return {
      children,
      attendance: null,
      marks: null,
      fees: null,
      activities: [],
      dashboard: null,
    };
  }

  const [attendance, marks, fees, activities, dashboard] = await Promise.all([
    getEnvelopeData<StudentAttendance>(`/attendance/student/${studentId}`),
    getEnvelopeData<StudentMarks>(`/marks/student/${studentId}`),
    getEnvelopeData<FeeSummary>(`/fees/student/${studentId}`),
    getEnvelopeData<ActivityParticipant[]>(`/activities/student/${studentId}`),
    getEnvelopeData<ParentDashboard>(`/reports/parent/child/${studentId}`),
  ]);

  return { children, attendance, marks, fees, activities, dashboard };
}

export const portalApi = {
  loginWithPhone,
  getCurrentUser,
  logout,
  loadAdminPortalData,
  loadTeacherPortalData,
  loadParentPortalData,
  createTerm: (payload: {
    name: string;
    type: string;
    academicYear: string;
    startDate: string;
    endDate: string;
  }) => postEnvelopeData<Term>('/academic/terms', payload),
  activateTerm: (id: string) => patchEnvelopeData(`/academic/terms/${id}/activate`, {}),
  createClass: (payload: {
    grade: string;
    section: string;
    academicTermId: string;
    roomNo?: string;
  }) => postEnvelopeData<SchoolClass>('/academic/classes', payload),
  createSubject: (payload: { name: string; code: string }) => postEnvelopeData('/academic/subjects', payload),
  createMapping: (payload: {
    teacherUserId: string;
    classId: string;
    subjectId: string;
    academicTermId: string;
    isClassTeacher: boolean;
  }) => postEnvelopeData('/academic/mappings', payload),
  createTimetableSlot: (payload: {
    classId: string;
    subjectId: string;
    teacherId: string;
    day: string;
    periodNo: number;
    startTime: string;
    endTime: string;
  }) => postEnvelopeData('/academic/timetable', payload),
  createCms: (payload: {
    contentType: string;
    title: string;
    body: string;
    isPublished: boolean;
    expiresAt?: string | null;
  }) => postEnvelopeData<CmsContent>('/cms', payload),
  updateCms: (
    id: string,
    payload: {
      contentType: string;
      title: string;
      body: string;
      isPublished: boolean;
      expiresAt?: string | null;
    },
  ) => patchEnvelopeData<CmsContent>(`/cms/${id}`, payload),
  createStaff: (payload: {
    userId: string;
    staffType: string;
    employeeId: string;
    designation?: string;
    department?: string;
    joinDate: string;
  }) => postEnvelopeData<StaffRecord>('/staff', payload),
  updateStaff: (
    id: string,
    payload: {
      userId: string;
      staffType: string;
      employeeId: string;
      designation?: string;
      department?: string;
      joinDate: string;
    },
  ) => patchEnvelopeData<StaffRecord>(`/staff/${id}`, payload),
  createVan: (payload: {
    vehicleNo: string;
    model?: string;
    capacity: number;
    routeName: string;
    routeDetails?: string;
    driverStaffId?: string;
    isActive: boolean;
  }) => postEnvelopeData<VanRecord>('/transport/vans', payload),
  updateVan: (
    id: string,
    payload: {
      vehicleNo: string;
      model?: string;
      capacity: number;
      routeName: string;
      routeDetails?: string;
      driverStaffId?: string;
      isActive: boolean;
    },
  ) => patchEnvelopeData<VanRecord>(`/transport/vans/${id}`, payload),
  createExam: (payload: {
    name: string;
    academicTermId: string;
    examDate: string;
    totalMarks: number;
  }) => postEnvelopeData<Exam>('/marks/exams', payload),
  toggleExamLock: (id: string) => patchEnvelopeData(`/marks/exams/${id}/lock`, {}),
  createFeeStructure: (payload: {
    classId: string;
    academicTermId: string;
    feeType: string;
    amount: number;
    dueDate?: string;
  }) => postEnvelopeData<FeeStructure>('/fees/structures', payload),
  recordFeePayment: (payload: {
    studentId: string;
    feeStructureId: string;
    paidAmount: number;
    paidDate?: string;
    status: string;
    receiptNo?: string;
    paymentMode?: string;
    remarks?: string;
  }) => postEnvelopeData('/fees/payments', payload),
  createActivity: (payload: {
    academicTermId?: string;
    category: string;
    title: string;
    description?: string;
    activityDate?: string;
  }) => postEnvelopeData<ActivityRecord>('/activities', payload),
  addActivityParticipant: (payload: {
    activityId: string;
    studentId: string;
    achievement?: string;
    position?: string;
    certificate: boolean;
    notes?: string;
  }) => postEnvelopeData('/activities/participants', payload),
  getClassTimetable: (classId: string) => getEnvelopeData<Record<string, TimetableSlot[]>>(`/academic/timetable/class/${classId}`),
  getStudentsByClass: (classId: string) => getEnvelopeData<Student[]>(`/students?classId=${encodeURIComponent(classId)}`),
  getClassAttendance: (classId: string, date: string) =>
    getEnvelopeData<AttendanceRecord[]>(`/attendance/class/${classId}?date=${encodeURIComponent(date)}`),
  markAttendance: (payload: {
    classId: string;
    date: string;
    records: Array<{ studentId: string; status: string; remarks?: string }>;
  }) => postEnvelopeData('/attendance/mark', payload),
  createHomework: (payload: {
    classId: string;
    subjectId: string;
    homeworkDate: string;
    description: string;
  }) => postEnvelopeData<Homework>('/homework', payload),
  enterMarks: (payload: {
    examId: string;
    subjectId: string;
    records: Array<{ studentId: string; marksObtained: number; maxMarks: number }>;
  }) => postEnvelopeData('/marks/enter', payload),
};

export const demoCredentials: Record<RoleKey, { phone: string; password: string }> = {
  admin: { phone: '9000000001', password: 'Admin@123456' },
  teacher: { phone: '9000000002', password: 'Teacher@123' },
  parent: { phone: '9111000001', password: 'Parent@123' },
};

const savedToken = localStorage.getItem(TOKEN_KEY);
if (savedToken) {
  setAccessToken(savedToken);
}
