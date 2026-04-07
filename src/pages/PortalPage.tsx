import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TopBar } from '../components/TopBar';
import { demoCredentials, portalApi } from '../lib/api';
import type {
  ActivityParticipant,
  ActivityRecord,
  AdminSnapshot,
  AttendanceRecord,
  AuthUser,
  CmsContent,
  Exam,
  FeeSummary,
  FeeStructure,
  Homework,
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
} from '../lib/types';

interface PortalPageProps {
  role: RoleKey;
}

type SectionKey =
  | 'overview'
  | 'academic'
  | 'content'
  | 'operations'
  | 'classroom'
  | 'records'
  | 'progress'
  | 'schedule';

const roleLabel: Record<RoleKey, string> = {
  admin: 'Admin Portal',
  teacher: 'Teacher Portal',
  parent: 'Parent Portal',
};

const roleSummary: Record<RoleKey, string> = {
  admin: 'Manage school operations, content, transport, staff and academic setup from one control room.',
  teacher: 'Handle day-to-day teaching workflows with timetable, mappings and homework visibility.',
  parent: 'Track child attendance, marks, fees, homework and activities without student login access.',
};

const contentTypes = ['NOTICE', 'ACHIEVEMENT', 'UPDATE', 'ANNOUNCEMENT'];
const termTypes = ['QUARTERLY', 'HALF_YEARLY', 'ANNUAL'];
const staffTypes = ['TEACHER', 'DRIVER', 'CONDUCTOR', 'CLEANING_STAFF', 'OFFICE_STAFF', 'SECURITY'];
const weekDays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const paymentStatuses = ['PAID', 'PARTIAL', 'PENDING'];
const roleSections: Record<RoleKey, Array<{ key: SectionKey; label: string; description: string }>> = {
  admin: [
    { key: 'overview', label: 'Overview', description: 'Snapshot and school metrics' },
    { key: 'academic', label: 'Academic', description: 'Terms, classes and exams' },
    { key: 'content', label: 'Content', description: 'CMS and announcements' },
    { key: 'operations', label: 'Operations', description: 'Staff, transport, fees and activities' },
  ],
  teacher: [
    { key: 'overview', label: 'Overview', description: 'Load and schedule' },
    { key: 'classroom', label: 'Classroom', description: 'Attendance and homework' },
    { key: 'records', label: 'Records', description: 'Marks and attendance history' },
  ],
  parent: [
    { key: 'overview', label: 'Overview', description: 'Child snapshot' },
    { key: 'progress', label: 'Progress', description: 'Marks, fees and activities' },
    { key: 'schedule', label: 'Schedule', description: 'Homework, attendance and timetable' },
  ],
};

const sectionGuidance: Record<RoleKey, Record<SectionKey, { title: string; detail: string }>> = {
  admin: {
    overview: {
      title: 'Track the school at a glance',
      detail: 'Use this area to monitor term activation, student volume, teacher count and the current attendance mix before taking action.',
    },
    academic: {
      title: 'Set up the academic foundation',
      detail: 'Create terms, classes and subjects here so downstream modules like timetable, marks and attendance stay aligned.',
    },
    content: {
      title: 'Publish website updates',
      detail: 'Manage notices, achievements and announcements here. Published items are designed to appear immediately in the UI.',
    },
    operations: {
      title: 'Handle day-to-day administration',
      detail: 'This section groups staff, transport, fees, exams, mappings and activities so operational updates stay in one place.',
    },
    classroom: { title: '', detail: '' },
    records: { title: '', detail: '' },
    progress: { title: '', detail: '' },
    schedule: { title: '', detail: '' },
  },
  teacher: {
    overview: {
      title: 'Start from your active teaching load',
      detail: 'Review mapped classes, term context and your timetable before moving into attendance, homework or marks.',
    },
    classroom: {
      title: 'Run the daily classroom workflow',
      detail: 'Mark attendance and publish homework from this section for the currently selected class and working date.',
    },
    records: {
      title: 'Maintain academic records',
      detail: 'Use this area for marks entry, timetable review and saved attendance history for the selected class.',
    },
    academic: { title: '', detail: '' },
    content: { title: '', detail: '' },
    operations: { title: '', detail: '' },
    progress: { title: '', detail: '' },
    schedule: { title: '', detail: '' },
  },
  parent: {
    overview: {
      title: 'See the child snapshot quickly',
      detail: 'This view highlights the selected child, attendance summary and parent dashboard metrics in a concise layout.',
    },
    progress: {
      title: 'Review progress with clarity',
      detail: 'Marks, fee position and activities are grouped here so academic progress is easier to scan without overflow.',
    },
    schedule: {
      title: 'Follow the daily plan',
      detail: 'Homework, recent attendance and class timetable are grouped here for quick day-to-day reference.',
    },
    academic: { title: '', detail: '' },
    content: { title: '', detail: '' },
    operations: { title: '', detail: '' },
    classroom: { title: '', detail: '' },
    records: { title: '', detail: '' },
  },
};

function getDefaultSection(role: RoleKey): SectionKey {
  return roleSections[role][0].key;
}

function EmptyState({ label }: { label: string }) {
  return <p className="empty-state">{label}</p>;
}

function FormNote({ children }: { children: React.ReactNode }) {
  return <p className="form-note">{children}</p>;
}

function ValidationNote({ children }: { children: React.ReactNode }) {
  return <p className="validation-note">{children}</p>;
}

function formatClassroom(item?: { grade?: string; section?: string } | null) {
  if (!item?.grade || !item?.section) return 'Class details unavailable';
  return `Class ${item.grade}-${item.section}`;
}

function formatDate(value?: string) {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function normalizeRole(value?: string) {
  return value?.toLowerCase() ?? '';
}

function createDefaultLogin(role: RoleKey) {
  return demoCredentials[role];
}

export function PortalPage({ role }: PortalPageProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<SectionKey>(getDefaultSection(role));

  const [loginForm, setLoginForm] = useState(createDefaultLogin(role));

  const [adminSnapshot, setAdminSnapshot] = useState<AdminSnapshot | null>(null);
  const [terms, setTerms] = useState<Term[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [teacherMappings, setTeacherMappings] = useState<TeacherMapping[]>([]);
  const [teacherTimetable, setTeacherTimetable] = useState<TimetableSlot[]>([]);
  const [teacherHomework, setTeacherHomework] = useState<Homework[]>([]);
  const [teacherStudents, setTeacherStudents] = useState<Student[]>([]);
  const [teacherAttendanceRecords, setTeacherAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [teacherSelectedClassId, setTeacherSelectedClassId] = useState('');
  const [teacherExams, setTeacherExams] = useState<Exam[]>([]);

  const [children, setChildren] = useState<Student[]>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [attendance, setAttendance] = useState<StudentAttendance | null>(null);
  const [marks, setMarks] = useState<StudentMarks | null>(null);
  const [fees, setFees] = useState<FeeSummary | null>(null);
  const [activities, setActivities] = useState<ActivityParticipant[]>([]);
  const [parentDashboard, setParentDashboard] = useState<ParentDashboard | null>(null);
  const [parentTimetable, setParentTimetable] = useState<Record<string, TimetableSlot[]>>({});

  const [cmsItems, setCmsItems] = useState<CmsContent[]>([]);
  const [staff, setStaff] = useState<StaffRecord[]>([]);
  const [vans, setVans] = useState<VanRecord[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [activityCatalog, setActivityCatalog] = useState<ActivityRecord[]>([]);

  const [termForm, setTermForm] = useState({
    name: '',
    type: 'QUARTERLY',
    academicYear: '2026-2027',
    startDate: '',
    endDate: '',
  });
  const [classForm, setClassForm] = useState({
    grade: '',
    section: '',
    academicTermId: '',
    roomNo: '',
  });
  const [subjectForm, setSubjectForm] = useState({
    name: '',
    code: '',
  });
  const [mappingForm, setMappingForm] = useState({
    teacherUserId: '',
    classId: '',
    subjectId: '',
    academicTermId: '',
    isClassTeacher: false,
  });
  const [timetableForm, setTimetableForm] = useState({
    classId: '',
    subjectId: '',
    teacherId: '',
    day: 'MONDAY',
    periodNo: '1',
    startTime: '09:00',
    endTime: '09:45',
  });
  const [cmsForm, setCmsForm] = useState({
    id: '',
    contentType: 'NOTICE',
    title: '',
    body: '',
    isPublished: true,
    expiresAt: '',
  });
  const [staffForm, setStaffForm] = useState({
    id: '',
    userId: '',
    staffType: 'TEACHER',
    employeeId: '',
    designation: '',
    department: '',
    joinDate: '',
  });
  const [vanForm, setVanForm] = useState({
    id: '',
    vehicleNo: '',
    model: '',
    capacity: '30',
    routeName: '',
    routeDetails: '',
    driverStaffId: '',
    isActive: true,
  });
  const [examForm, setExamForm] = useState({
    name: '',
    academicTermId: '',
    examDate: '',
    totalMarks: '100',
  });
  const [feeStructureForm, setFeeStructureForm] = useState({
    classId: '',
    academicTermId: '',
    feeType: '',
    amount: '',
    dueDate: '',
  });
  const [feePaymentForm, setFeePaymentForm] = useState({
    studentId: '',
    feeStructureId: '',
    paidAmount: '',
    paidDate: '',
    status: 'PAID',
    receiptNo: '',
    paymentMode: '',
    remarks: '',
  });
  const [activityForm, setActivityForm] = useState({
    academicTermId: '',
    category: '',
    title: '',
    description: '',
    activityDate: '',
  });
  const [activityParticipantForm, setActivityParticipantForm] = useState({
    activityId: '',
    studentId: '',
    achievement: '',
    position: '',
    certificate: false,
    notes: '',
  });
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().slice(0, 10));
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, { status: string; remarks: string }>>({});
  const [teacherHomeworkForm, setTeacherHomeworkForm] = useState({
    subjectId: '',
    homeworkDate: new Date().toISOString().slice(0, 10),
    description: '',
  });
  const [teacherMarksForm, setTeacherMarksForm] = useState({
    examId: '',
    subjectId: '',
    maxMarks: '100',
  });
  const [teacherMarksDraft, setTeacherMarksDraft] = useState<Record<string, string>>({});

  const selectedChild = useMemo(
    () => children.find((child) => child.id === selectedChildId) ?? children[0] ?? null,
    [children, selectedChildId],
  );
  const activeTerm = terms.find((term) => term.active) ?? null;
  const activeSectionMeta = roleSections[role].find((section) => section.key === activeSection) ?? roleSections[role][0];
  const activeGuidance = sectionGuidance[role][activeSection];
  const teacherClasses = Array.from(new Set(teacherMappings.map((item) => formatClassroom(item.schoolClass))));
  const teacherClassMappings = teacherMappings.filter((item) => item.classId === teacherSelectedClassId);
  const parentTimetableDays = Object.entries(parentTimetable);
  const termFormInvalid =
    !termForm.name.trim() ||
    !termForm.type ||
    !termForm.academicYear.trim() ||
    !termForm.startDate ||
    !termForm.endDate ||
    termForm.startDate > termForm.endDate;
  const classFormInvalid = !classForm.grade.trim() || !classForm.section.trim() || !classForm.academicTermId;
  const subjectFormInvalid = !subjectForm.name.trim() || !subjectForm.code.trim();
  const cmsFormInvalid = !cmsForm.contentType || !cmsForm.title.trim() || !cmsForm.body.trim();
  const staffFormInvalid =
    !staffForm.userId.trim() || !staffForm.staffType || !staffForm.employeeId.trim() || !staffForm.joinDate;
  const vanFormInvalid = !vanForm.vehicleNo.trim() || !vanForm.routeName.trim() || Number(vanForm.capacity) <= 0;
  const mappingFormInvalid =
    !mappingForm.teacherUserId || !mappingForm.classId || !mappingForm.subjectId || !mappingForm.academicTermId;
  const timetableFormInvalid =
    !timetableForm.classId ||
    !timetableForm.subjectId ||
    !timetableForm.teacherId ||
    !timetableForm.day ||
    Number(timetableForm.periodNo) <= 0 ||
    !timetableForm.startTime ||
    !timetableForm.endTime;
  const examFormInvalid =
    !examForm.name.trim() || !examForm.academicTermId || !examForm.examDate || Number(examForm.totalMarks) <= 0;
  const feeStructureFormInvalid =
    !feeStructureForm.classId ||
    !feeStructureForm.academicTermId ||
    !feeStructureForm.feeType.trim() ||
    Number(feeStructureForm.amount) <= 0;
  const feePaymentFormInvalid =
    !feePaymentForm.studentId ||
    !feePaymentForm.feeStructureId ||
    Number(feePaymentForm.paidAmount) <= 0 ||
    !feePaymentForm.status;
  const activityFormInvalid = !activityForm.category.trim() || !activityForm.title.trim();
  const activityParticipantFormInvalid = !activityParticipantForm.activityId || !activityParticipantForm.studentId;
  const teacherHomeworkFormInvalid =
    !teacherSelectedClassId ||
    !teacherHomeworkForm.subjectId ||
    !teacherHomeworkForm.homeworkDate ||
    !teacherHomeworkForm.description.trim();
  const teacherMarksFormInvalid =
    !teacherMarksForm.examId ||
    !teacherMarksForm.subjectId ||
    Number(teacherMarksForm.maxMarks) <= 0 ||
    teacherStudents.length === 0;

  function resetRoleData() {
    setAdminSnapshot(null);
    setTerms([]);
    setClasses([]);
    setSubjects([]);
    setStudents([]);
    setTeacherMappings([]);
    setTeacherTimetable([]);
    setTeacherHomework([]);
    setTeacherStudents([]);
    setTeacherAttendanceRecords([]);
    setTeacherSelectedClassId('');
    setTeacherExams([]);
    setChildren([]);
    setSelectedChildId('');
    setAttendance(null);
    setMarks(null);
    setFees(null);
    setActivities([]);
    setParentDashboard(null);
    setParentTimetable({});
    setCmsItems([]);
    setStaff([]);
    setVans([]);
    setExams([]);
    setFeeStructures([]);
    setActivityCatalog([]);
    setAttendanceDraft({});
    setTeacherMarksDraft({});
  }

  function clearMessages() {
    setError(null);
    setSuccess(null);
  }

  function resetAdminForms(nextTerms: Term[] = []) {
    const defaultTermId = nextTerms.find((term) => term.active)?.id ?? nextTerms[0]?.id ?? '';
    setTermForm({
      name: '',
      type: 'QUARTERLY',
      academicYear: '2026-2027',
      startDate: '',
      endDate: '',
    });
    setClassForm({
      grade: '',
      section: '',
      academicTermId: defaultTermId,
      roomNo: '',
    });
    setSubjectForm({ name: '', code: '' });
    setMappingForm({
      teacherUserId: '',
      classId: '',
      subjectId: '',
      academicTermId: defaultTermId,
      isClassTeacher: false,
    });
    setTimetableForm({
      classId: '',
      subjectId: '',
      teacherId: '',
      day: 'MONDAY',
      periodNo: '1',
      startTime: '09:00',
      endTime: '09:45',
    });
    setExamForm({
      name: '',
      academicTermId: defaultTermId,
      examDate: '',
      totalMarks: '100',
    });
    setFeeStructureForm({
      classId: '',
      academicTermId: defaultTermId,
      feeType: '',
      amount: '',
      dueDate: '',
    });
    setFeePaymentForm({
      studentId: '',
      feeStructureId: '',
      paidAmount: '',
      paidDate: '',
      status: 'PAID',
      receiptNo: '',
      paymentMode: '',
      remarks: '',
    });
    setActivityForm({
      academicTermId: defaultTermId,
      category: '',
      title: '',
      description: '',
      activityDate: '',
    });
    setActivityParticipantForm({
      activityId: '',
      studentId: '',
      achievement: '',
      position: '',
      certificate: false,
      notes: '',
    });
  }

  useEffect(() => {
    setUser(null);
    setActiveSection(getDefaultSection(role));
    setLoginForm(createDefaultLogin(role));
    clearMessages();
    resetRoleData();
    resetAdminForms();
    setCmsForm({
      id: '',
      contentType: 'NOTICE',
      title: '',
      body: '',
      isPublished: true,
      expiresAt: '',
    });
    setStaffForm({
      id: '',
      userId: '',
      staffType: 'TEACHER',
      employeeId: '',
      designation: '',
      department: '',
      joinDate: '',
    });
    setVanForm({
      id: '',
      vehicleNo: '',
      model: '',
      capacity: '30',
      routeName: '',
      routeDetails: '',
      driverStaffId: '',
      isActive: true,
    });
    setAttendanceDate(new Date().toISOString().slice(0, 10));
    setTeacherHomeworkForm({
      subjectId: '',
      homeworkDate: new Date().toISOString().slice(0, 10),
      description: '',
    });
    setTeacherMarksForm({
      examId: '',
      subjectId: '',
      maxMarks: '100',
    });
  }, [role]);

  useEffect(() => {
    if (!success && !error) return;
    const timeoutId = window.setTimeout(() => {
      setSuccess(null);
      setError(null);
    }, 3200);
    return () => window.clearTimeout(timeoutId);
  }, [success, error]);

  async function loadTeacherClassWorkspace(classId: string, date = attendanceDate) {
    if (!classId) {
      setTeacherStudents([]);
      setTeacherAttendanceRecords([]);
      setAttendanceDraft({});
      return;
    }

    const [studentList, attendanceList] = await Promise.all([
      portalApi.getStudentsByClass(classId),
      portalApi.getClassAttendance(classId, date),
    ]);

    setTeacherStudents(studentList);
    setTeacherAttendanceRecords(attendanceList);
    setAttendanceDraft(
      Object.fromEntries(
        studentList.map((student) => {
          const existing = attendanceList.find((record) => record.studentId === student.id);
          return [
            student.id,
            {
              status: existing?.status ?? 'PRESENT',
              remarks: existing?.remarks ?? '',
            },
          ];
        }),
      ),
    );
  }

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const currentUser = await portalApi.getCurrentUser();
        if (!active) return;
        if (normalizeRole(currentUser.role) !== role) {
          await portalApi.logout();
          return;
        }
        setUser(currentUser);
        await loadPortalData(currentUser, false);
      } catch {
        // Ignore missing/expired sessions on first load.
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, [role]);

  async function loadPortalData(authUser: AuthUser, announce = false) {
    if (role === 'admin') {
      const data = await portalApi.loadAdminPortalData();
      setAdminSnapshot(data.snapshot);
      setTerms(data.terms);
      setClasses(data.classes);
      setSubjects(data.subjects);
      setStudents(data.students);
      setCmsItems(data.cmsItems);
      setStaff(data.staff);
      setVans(data.vans);
      setExams(data.exams);
      setFeeStructures(data.feeStructures);
      setActivityCatalog(data.activities);
      resetAdminForms(data.terms);
      if (announce) setSuccess('Admin portal loaded with live data and management actions.');
      return;
    }

    if (role === 'teacher') {
      const data = await portalApi.loadTeacherPortalData(authUser.id);
      setTeacherMappings(data.mappings);
      setTeacherTimetable(data.timetable);
      setTeacherHomework(data.homework);
      setTerms(data.terms);
      setTeacherExams(data.exams);
      const defaultClassId = data.mappings[0]?.classId ?? '';
      setTeacherSelectedClassId(defaultClassId);
      setTeacherHomeworkForm((current) => ({
        ...current,
        subjectId: data.mappings[0]?.subjectId ?? '',
        homeworkDate: current.homeworkDate || new Date().toISOString().slice(0, 10),
      }));
      setTeacherMarksForm((current) => ({
        ...current,
        examId: data.exams[0]?.id ?? '',
        subjectId: data.mappings[0]?.subjectId ?? '',
      }));
      await loadTeacherClassWorkspace(defaultClassId, attendanceDate);
      if (announce) setSuccess('Teacher portal loaded successfully.');
      return;
    }

    const data = await portalApi.loadParentPortalData();
    setChildren(data.children);
    setSelectedChildId(data.children[0]?.id ?? '');
    setAttendance(data.attendance);
    setMarks(data.marks);
    setFees(data.fees);
    setActivities(data.activities);
    setParentDashboard(data.dashboard);
    if (data.children[0]?.classId) {
      const timetable = await portalApi.getClassTimetable(data.children[0].classId);
      setParentTimetable(timetable);
    } else {
      setParentTimetable({});
    }
    if (announce) setSuccess('Parent portal loaded successfully.');
  }

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();

    try {
      const login = await portalApi.loginWithPhone(loginForm.phone, loginForm.password);
      if (normalizeRole(login.user.role) !== role) {
        await portalApi.logout();
        throw new Error(`This account belongs to ${login.user.role}. Please use the correct portal route.`);
      }

      setUser(login.user);
      await loadPortalData(login.user, true);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed. Check the phone, password and backend availability.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setLoading(true);
    clearMessages();
    try {
      await portalApi.logout();
      setUser(null);
      resetRoleData();
      resetAdminForms();
      setLoginForm(createDefaultLogin(role));
      setSuccess('Signed out successfully.');
    } catch {
      setError('Unable to sign out cleanly, but the local session was cleared.');
    } finally {
      setLoading(false);
    }
  }

  async function loadParentChild(childId: string) {
    setLoading(true);
    clearMessages();
    try {
      const data = await portalApi.loadParentPortalData(childId);
      setChildren(data.children);
      setSelectedChildId(childId);
      setAttendance(data.attendance);
      setMarks(data.marks);
      setFees(data.fees);
      setActivities(data.activities);
      setParentDashboard(data.dashboard);
      const selectedStudent = data.children.find((child) => child.id === childId);
      if (selectedStudent?.classId) {
        const timetable = await portalApi.getClassTimetable(selectedStudent.classId);
        setParentTimetable(timetable);
      } else {
        setParentTimetable({});
      }
    } catch {
      setError('Unable to load the selected child right now.');
    } finally {
      setLoading(false);
    }
  }

  async function handleTeacherClassChange(classId: string) {
    setTeacherSelectedClassId(classId);
    setTeacherHomeworkForm((current) => ({
      ...current,
      subjectId: teacherMappings.find((item) => item.classId === classId)?.subjectId ?? '',
    }));
    setTeacherMarksForm((current) => ({
      ...current,
      subjectId: teacherMappings.find((item) => item.classId === classId)?.subjectId ?? '',
    }));
    setLoading(true);
    clearMessages();
    try {
      await loadTeacherClassWorkspace(classId, attendanceDate);
    } catch {
      setError('Unable to load the selected class workspace.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAttendanceDateChange(date: string) {
    setAttendanceDate(date);
    if (!teacherSelectedClassId) return;
    setLoading(true);
    clearMessages();
    try {
      await loadTeacherClassWorkspace(teacherSelectedClassId, date);
    } catch {
      setError('Unable to load attendance for the selected date.');
    } finally {
      setLoading(false);
    }
  }

  async function submitAttendance(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teacherSelectedClassId) return;
    setLoading(true);
    clearMessages();
    try {
      await portalApi.markAttendance({
        classId: teacherSelectedClassId,
        date: attendanceDate,
        records: teacherStudents.map((student) => ({
          studentId: student.id,
          status: attendanceDraft[student.id]?.status ?? 'PRESENT',
          remarks: attendanceDraft[student.id]?.remarks || undefined,
        })),
      });
      await loadTeacherClassWorkspace(teacherSelectedClassId, attendanceDate);
      setSuccess('Attendance marked successfully.');
    } catch {
      setError('Unable to save attendance right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitTeacherHomework(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!teacherSelectedClassId) return;
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createHomework({
        classId: teacherSelectedClassId,
        subjectId: teacherHomeworkForm.subjectId,
        homeworkDate: teacherHomeworkForm.homeworkDate,
        description: teacherHomeworkForm.description,
      });
      if (user) {
        const data = await portalApi.loadTeacherPortalData(user.id);
        setTeacherHomework(data.homework);
      }
      setTeacherHomeworkForm((current) => ({
        ...current,
        description: '',
      }));
      setSuccess('Homework created successfully.');
    } catch {
      setError('Unable to create homework. Make sure the subject belongs to your mapping.');
    } finally {
      setLoading(false);
    }
  }

  async function submitTeacherMarks(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.enterMarks({
        examId: teacherMarksForm.examId,
        subjectId: teacherMarksForm.subjectId,
        records: teacherStudents.map((student) => ({
          studentId: student.id,
          marksObtained: Number(teacherMarksDraft[student.id] ?? '0'),
          maxMarks: Number(teacherMarksForm.maxMarks),
        })),
      });
      setTeacherMarksDraft({});
      setSuccess('Marks saved successfully.');
    } catch {
      setError('Unable to save marks. The exam may be locked or the subject may not belong to your mapping.');
    } finally {
      setLoading(false);
    }
  }

  async function refreshAdminData(message?: string) {
    if (!user) return;
    const data = await portalApi.loadAdminPortalData();
    setAdminSnapshot(data.snapshot);
    setTerms(data.terms);
    setClasses(data.classes);
    setSubjects(data.subjects);
    setStudents(data.students);
    setCmsItems(data.cmsItems);
    setStaff(data.staff);
    setVans(data.vans);
    setExams(data.exams);
    setFeeStructures(data.feeStructures);
    setActivityCatalog(data.activities);
    if (message) setSuccess(message);
  }

  async function submitCreateTerm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createTerm(termForm);
      await refreshAdminData('Academic term created.');
      resetAdminForms(terms);
    } catch {
      setError('Unable to create the term. Please check the dates and try again.');
    } finally {
      setLoading(false);
    }
  }

  async function activateTerm(id: string) {
    setLoading(true);
    clearMessages();
    try {
      await portalApi.activateTerm(id);
      await refreshAdminData('Academic term activated.');
    } catch {
      setError('Unable to activate that term right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitCreateClass(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createClass(classForm);
      await refreshAdminData('Class created.');
      setClassForm((current) => ({ ...current, grade: '', section: '', roomNo: '' }));
    } catch {
      setError('Unable to create the class. Make sure an academic term is selected.');
    } finally {
      setLoading(false);
    }
  }

  async function submitCreateSubject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createSubject(subjectForm);
      setSuccess('Subject created.');
      setSubjectForm({ name: '', code: '' });
    } catch {
      setError('Unable to create the subject. Subject codes must be unique.');
    } finally {
      setLoading(false);
    }
  }

  async function submitCreateMapping(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createMapping(mappingForm);
      await refreshAdminData('Teacher mapping created.');
      setMappingForm((current) => ({
        ...current,
        teacherUserId: '',
        classId: '',
        subjectId: '',
        isClassTeacher: false,
      }));
    } catch {
      setError('Unable to create the teacher mapping. Please verify the teacher, class, subject and term.');
    } finally {
      setLoading(false);
    }
  }

  async function submitCreateTimetable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createTimetableSlot({
        classId: timetableForm.classId,
        subjectId: timetableForm.subjectId,
        teacherId: timetableForm.teacherId,
        day: timetableForm.day,
        periodNo: Number(timetableForm.periodNo),
        startTime: timetableForm.startTime,
        endTime: timetableForm.endTime,
      });
      await refreshAdminData('Timetable slot created.');
      setTimetableForm((current) => ({
        ...current,
        classId: '',
        subjectId: '',
        teacherId: '',
        day: 'MONDAY',
        periodNo: '1',
      }));
    } catch {
      setError('Unable to create the timetable slot right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitCms(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      const payload = {
        contentType: cmsForm.contentType,
        title: cmsForm.title,
        body: cmsForm.body,
        isPublished: cmsForm.isPublished,
        expiresAt: cmsForm.expiresAt || null,
      };
      if (cmsForm.id) {
        await portalApi.updateCms(cmsForm.id, payload);
        await refreshAdminData('CMS content updated.');
      } else {
        await portalApi.createCms(payload);
        await refreshAdminData('CMS content created.');
      }
      setCmsForm({
        id: '',
        contentType: 'NOTICE',
        title: '',
        body: '',
        isPublished: true,
        expiresAt: '',
      });
    } catch {
      setError('Unable to save CMS content right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitStaff(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      const payload = {
        userId: staffForm.userId,
        staffType: staffForm.staffType,
        employeeId: staffForm.employeeId,
        designation: staffForm.designation || undefined,
        department: staffForm.department || undefined,
        joinDate: staffForm.joinDate,
      };
      if (staffForm.id) {
        await portalApi.updateStaff(staffForm.id, payload);
        await refreshAdminData('Staff record updated.');
      } else {
        await portalApi.createStaff(payload);
        await refreshAdminData('Staff record created.');
      }
      setStaffForm({
        id: '',
        userId: '',
        staffType: 'TEACHER',
        employeeId: '',
        designation: '',
        department: '',
        joinDate: '',
      });
    } catch {
      setError('Unable to save the staff record. The user id must already exist in the backend.');
    } finally {
      setLoading(false);
    }
  }

  async function submitVan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      const payload = {
        vehicleNo: vanForm.vehicleNo,
        model: vanForm.model || undefined,
        capacity: Number(vanForm.capacity),
        routeName: vanForm.routeName,
        routeDetails: vanForm.routeDetails || undefined,
        driverStaffId: vanForm.driverStaffId || undefined,
        isActive: vanForm.isActive,
      };
      if (vanForm.id) {
        await portalApi.updateVan(vanForm.id, payload);
        await refreshAdminData('Transport van updated.');
      } else {
        await portalApi.createVan(payload);
        await refreshAdminData('Transport van created.');
      }
      setVanForm({
        id: '',
        vehicleNo: '',
        model: '',
        capacity: '30',
        routeName: '',
        routeDetails: '',
        driverStaffId: '',
        isActive: true,
      });
    } catch {
      setError('Unable to save the transport van right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitExam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createExam({
        name: examForm.name,
        academicTermId: examForm.academicTermId,
        examDate: examForm.examDate,
        totalMarks: Number(examForm.totalMarks),
      });
      await refreshAdminData('Exam created.');
      setExamForm((current) => ({ ...current, name: '', examDate: '', totalMarks: '100' }));
    } catch {
      setError('Unable to create the exam. Please check the term and date.');
    } finally {
      setLoading(false);
    }
  }

  async function toggleExamLock(id: string) {
    setLoading(true);
    clearMessages();
    try {
      await portalApi.toggleExamLock(id);
      await refreshAdminData('Exam lock status updated.');
    } catch {
      setError('Unable to update the exam lock state right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitFeeStructure(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createFeeStructure({
        classId: feeStructureForm.classId,
        academicTermId: feeStructureForm.academicTermId,
        feeType: feeStructureForm.feeType,
        amount: Number(feeStructureForm.amount),
        dueDate: feeStructureForm.dueDate || undefined,
      });
      await refreshAdminData('Fee structure created.');
      setFeeStructureForm((current) => ({ ...current, classId: '', feeType: '', amount: '', dueDate: '' }));
    } catch {
      setError('Unable to create the fee structure right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitFeePayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.recordFeePayment({
        studentId: feePaymentForm.studentId,
        feeStructureId: feePaymentForm.feeStructureId,
        paidAmount: Number(feePaymentForm.paidAmount),
        paidDate: feePaymentForm.paidDate || undefined,
        status: feePaymentForm.status,
        receiptNo: feePaymentForm.receiptNo || undefined,
        paymentMode: feePaymentForm.paymentMode || undefined,
        remarks: feePaymentForm.remarks || undefined,
      });
      setSuccess('Fee payment recorded.');
      setFeePaymentForm((current) => ({
        ...current,
        studentId: '',
        feeStructureId: '',
        paidAmount: '',
        paidDate: '',
        receiptNo: '',
        paymentMode: '',
        remarks: '',
      }));
    } catch {
      setError('Unable to record the fee payment right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitActivity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.createActivity({
        academicTermId: activityForm.academicTermId || undefined,
        category: activityForm.category,
        title: activityForm.title,
        description: activityForm.description || undefined,
        activityDate: activityForm.activityDate || undefined,
      });
      await refreshAdminData('Activity created.');
      setActivityForm((current) => ({ ...current, category: '', title: '', description: '', activityDate: '' }));
    } catch {
      setError('Unable to create the activity right now.');
    } finally {
      setLoading(false);
    }
  }

  async function submitActivityParticipant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    clearMessages();
    try {
      await portalApi.addActivityParticipant({
        activityId: activityParticipantForm.activityId,
        studentId: activityParticipantForm.studentId,
        achievement: activityParticipantForm.achievement || undefined,
        position: activityParticipantForm.position || undefined,
        certificate: activityParticipantForm.certificate,
        notes: activityParticipantForm.notes || undefined,
      });
      setSuccess('Activity participant added.');
      setActivityParticipantForm((current) => ({
        ...current,
        activityId: '',
        studentId: '',
        achievement: '',
        position: '',
        certificate: false,
        notes: '',
      }));
    } catch {
      setError('Unable to add the activity participant right now.');
    } finally {
      setLoading(false);
    }
  }

  function applyCmsSelection(itemId: string) {
    const selected = cmsItems.find((item) => item.id === itemId);
    if (!selected) {
      setCmsForm({
        id: '',
        contentType: 'NOTICE',
        title: '',
        body: '',
        isPublished: true,
        expiresAt: '',
      });
      return;
    }
    setCmsForm({
      id: selected.id,
      contentType: selected.contentType,
      title: selected.title,
      body: selected.body,
      isPublished: selected.isPublished,
      expiresAt: selected.expiresAt ?? '',
    });
  }

  function applyStaffSelection(itemId: string) {
    const selected = staff.find((item) => item.id === itemId);
    if (!selected) {
      setStaffForm({
        id: '',
        userId: '',
        staffType: 'TEACHER',
        employeeId: '',
        designation: '',
        department: '',
        joinDate: '',
      });
      return;
    }
    setStaffForm({
      id: selected.id,
      userId: selected.userId ?? selected.user.id ?? '',
      staffType: selected.staffType,
      employeeId: selected.employeeId,
      designation: selected.designation ?? '',
      department: selected.department ?? '',
      joinDate: selected.joinDate ?? '',
    });
  }

  function applyVanSelection(itemId: string) {
    const selected = vans.find((item) => item.id === itemId);
    if (!selected) {
      setVanForm({
        id: '',
        vehicleNo: '',
        model: '',
        capacity: '30',
        routeName: '',
        routeDetails: '',
        driverStaffId: '',
        isActive: true,
      });
      return;
    }
    setVanForm({
      id: selected.id,
      vehicleNo: selected.vehicleNo,
      model: selected.model ?? '',
      capacity: String(selected.capacity),
      routeName: selected.routeName,
      routeDetails: selected.routeDetails ?? '',
      driverStaffId: selected.driverStaffId ?? '',
      isActive: selected.isActive ?? true,
    });
  }

  return (
    <div className="page-shell">
      <TopBar />
      <main className="portal-layout">
        <section className="portal-header">
          <div className="portal-header-top">
            <div>
              <p className="eyebrow">Secure role workspace</p>
              <h1>{roleLabel[role]}</h1>
              <p>{roleSummary[role]}</p>
            </div>
            <div className="portal-aside">
              <div className="pill-row">
                <span className="role-pill">{role.toUpperCase()}</span>
                <span className="role-pill neutral">{activeTerm ? `${activeTerm.name} active` : 'Login required'}</span>
              </div>
              <p className="hero-copy">
                Each portal now supports real login with phone and password. The admin route also exposes add and update actions for supported modules.
              </p>
            </div>
          </div>

          {!user ? (
            <form className="auth-form" onSubmit={handleLogin}>
              <div className="form-grid compact-form-grid">
                <label className="field">
                  <span>Phone</span>
                  <input
                    value={loginForm.phone}
                    onChange={(event) => setLoginForm((current) => ({ ...current, phone: event.target.value }))}
                    placeholder="Enter phone number"
                  />
                </label>
                <label className="field">
                  <span>Password</span>
                  <input
                    type="password"
                    value={loginForm.password}
                    onChange={(event) => setLoginForm((current) => ({ ...current, password: event.target.value }))}
                    placeholder="Enter password"
                  />
                </label>
              </div>
              <div className="cta-row">
                <button className="primary-btn button-reset" type="submit" disabled={loading}>
                  {loading ? 'Signing in...' : `Login to ${roleLabel[role]}`}
                </button>
                <button
                  className="secondary-btn button-reset"
                  type="button"
                  onClick={() => setLoginForm(createDefaultLogin(role))}
                  disabled={loading}
                >
                  Use Demo Credentials
                </button>
                <Link className="secondary-btn" to="/">
                  Back to overview
                </Link>
              </div>
            </form>
          ) : (
            <div className="session-bar">
              <p className="status-line">
                Signed in as {user.name} ({user.role}) using {user.phone}
              </p>
              <div className="cta-row session-actions">
                <button className="secondary-btn button-reset" type="button" onClick={handleLogout} disabled={loading}>
                  Logout
                </button>
              </div>
            </div>
          )}

          {success ? <p className="success-line">{success}</p> : null}
          {error ? <p className="error-line">{error}</p> : null}
        </section>

        {success || error ? (
          <div className={`message-toast ${error ? 'error' : 'success'}`} aria-live="polite">
            <strong>{error ? 'Action failed' : 'Saved successfully'}</strong>
            <span>{error ?? success}</span>
          </div>
        ) : null}

        {!user ? null : (
          <div className="workspace-shell">
            <aside className="workspace-sidebar">
              <p className="workspace-title">Sections</p>
              <div className="workspace-nav">
                {roleSections[role].map((section) => (
                  <button
                    key={section.key}
                    type="button"
                    className={`workspace-link button-reset ${activeSection === section.key ? 'active' : ''}`}
                    onClick={() => setActiveSection(section.key)}
                  >
                    <strong>{section.label}</strong>
                    <span>{section.description}</span>
                  </button>
                ))}
              </div>
            </aside>

            <div className="workspace-main">
              <section className={`workspace-intro-card role-${role}-intro`}>
                <div>
                  <p className="eyebrow">Current section</p>
                  <h2>{activeSectionMeta.label}</h2>
                  <p>{activeSectionMeta.description}</p>
                </div>
                <div className="workspace-intro-meta">
                  <span className="role-pill">{roleLabel[role]}</span>
                  <span className="role-pill neutral">{user.name}</span>
                </div>
              </section>
              <section className="workspace-utility-grid">
                <article className="module-card utility-card">
                  <p className="eyebrow">Section guidance</p>
                  <h3>{activeGuidance.title}</h3>
                  <p>{activeGuidance.detail}</p>
                </article>
                <article className={`module-card utility-card status-card ${error ? 'error' : success ? 'success' : ''}`}>
                  <p className="eyebrow">Action status</p>
                  <h3>{loading ? 'Working on your request' : error ? 'Something needs attention' : success ? 'Latest action completed' : 'Ready for the next update'}</h3>
                  <p>
                    {loading
                      ? 'Please wait while the portal saves or refreshes data from the backend.'
                      : error ?? success ?? 'Changes you make in this workspace will show feedback here and in the response banner.'}
                  </p>
                </article>
              </section>
        {role === 'admin' ? (
          <>
            {activeSection === 'overview' ? (
            <section id={`${role}-overview`} className="module-grid dashboard-grid workspace-section">
              <article className="module-card emphasis-card">
                <h2>School Snapshot</h2>
                <div className="stat-grid">
                  <div>
                    <strong>{adminSnapshot?.totalStudents ?? '-'}</strong>
                    <span>Students</span>
                  </div>
                  <div>
                    <strong>{adminSnapshot?.totalTeachers ?? '-'}</strong>
                    <span>Teachers</span>
                  </div>
                  <div>
                    <strong>{adminSnapshot?.totalClasses ?? '-'}</strong>
                    <span>Classes</span>
                  </div>
                  <div>
                    <strong>{adminSnapshot?.pendingFeeCount ?? '-'}</strong>
                    <span>Pending Fees</span>
                  </div>
                </div>
              </article>

              <article className="module-card">
                <h2>Term Activation</h2>
                {terms.length > 0 ? (
                  <div className="stack-list">
                    {terms.map((term) => (
                      <div key={term.id} className="list-row with-action">
                        <div>
                          <strong>{term.name}</strong>
                          <span>{term.type}</span>
                          <span>{term.active ? 'Active term' : `${formatDate(term.startDate)} to ${formatDate(term.endDate)}`}</span>
                        </div>
                        {!term.active ? (
                          <button className="secondary-btn button-reset small-btn" type="button" onClick={() => activateTerm(term.id)} disabled={loading}>
                            Activate
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="No academic term data loaded yet." />
                )}
              </article>

              <article className="module-card">
                <h2>Today&apos;s Attendance Mix</h2>
                {adminSnapshot ? (
                  <div className="inline-metrics">
                    {Object.entries(adminSnapshot.todayAttendance).map(([status, count]) => (
                      <div key={status} className="metric-chip">
                        <strong>{count}</strong>
                        <span>{status}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Attendance analytics will appear here." />
                )}
              </article>
            </section>
            ) : null}

            {activeSection === 'academic' ? (
            <section id={`${role}-academic`} className="module-grid dashboard-grid secondary-grid workspace-section">
              <article className="module-card">
                <h2>Create Academic Term</h2>
                <form className="stack-form" onSubmit={submitCreateTerm}>
                  <FormNote>Required: term name, type, academic year and date range.</FormNote>
                  <label className={`field ${!termForm.name.trim() ? 'field-error' : ''}`}>
                    <span>Name</span>
                    <input value={termForm.name} onChange={(event) => setTermForm((current) => ({ ...current, name: event.target.value }))} />
                    <small className="field-hint">Use a school-facing label like Quarterly Term 1 or Half-Yearly.</small>
                  </label>
                  <label className="field">
                    <span>Type</span>
                    <select value={termForm.type} onChange={(event) => setTermForm((current) => ({ ...current, type: event.target.value }))}>
                      {termTypes.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!termForm.academicYear.trim() ? 'field-error' : ''}`}>
                    <span>Academic Year</span>
                    <input value={termForm.academicYear} onChange={(event) => setTermForm((current) => ({ ...current, academicYear: event.target.value }))} />
                    <small className="field-hint">Example: 2026-2027.</small>
                  </label>
                  <div className="form-grid compact-form-grid">
                    <label className={`field ${!termForm.startDate || termForm.startDate > termForm.endDate ? 'field-error' : ''}`}>
                      <span>Start Date</span>
                      <input type="date" value={termForm.startDate} onChange={(event) => setTermForm((current) => ({ ...current, startDate: event.target.value }))} />
                    </label>
                    <label className={`field ${!termForm.endDate || termForm.startDate > termForm.endDate ? 'field-error' : ''}`}>
                      <span>End Date</span>
                      <input type="date" value={termForm.endDate} onChange={(event) => setTermForm((current) => ({ ...current, endDate: event.target.value }))} />
                    </label>
                  </div>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || termFormInvalid}>
                    Add Term
                  </button>
                  {termFormInvalid ? <ValidationNote>Complete the term name, academic year and valid date range to continue.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Create Class</h2>
                <form className="stack-form" onSubmit={submitCreateClass}>
                  <FormNote>Set the grade, section and linked term before timetable or attendance setup.</FormNote>
                  <div className="form-grid compact-form-grid">
                    <label className={`field ${!classForm.grade.trim() ? 'field-error' : ''}`}>
                      <span>Grade</span>
                      <input value={classForm.grade} onChange={(event) => setClassForm((current) => ({ ...current, grade: event.target.value }))} />
                    </label>
                    <label className={`field ${!classForm.section.trim() ? 'field-error' : ''}`}>
                      <span>Section</span>
                      <input value={classForm.section} onChange={(event) => setClassForm((current) => ({ ...current, section: event.target.value }))} />
                    </label>
                  </div>
                  <label className={`field ${!classForm.academicTermId ? 'field-error' : ''}`}>
                    <span>Academic Term</span>
                    <select value={classForm.academicTermId} onChange={(event) => setClassForm((current) => ({ ...current, academicTermId: event.target.value }))}>
                      <option value="">Select term</option>
                      {terms.map((term) => (
                        <option key={term.id} value={term.id}>
                          {term.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Room Number</span>
                    <input value={classForm.roomNo} onChange={(event) => setClassForm((current) => ({ ...current, roomNo: event.target.value }))} />
                    <small className="field-hint">Optional, but useful for timetable clarity.</small>
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || classFormInvalid}>
                    Add Class
                  </button>
                  {classFormInvalid ? <ValidationNote>Grade, section and academic term are required before creating a class.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Create Subject</h2>
                <form className="stack-form" onSubmit={submitCreateSubject}>
                  <FormNote>Create subjects once and reuse them across mappings, exams and timetable slots.</FormNote>
                  <label className={`field ${!subjectForm.name.trim() ? 'field-error' : ''}`}>
                    <span>Subject Name</span>
                    <input value={subjectForm.name} onChange={(event) => setSubjectForm((current) => ({ ...current, name: event.target.value }))} />
                  </label>
                  <label className={`field ${!subjectForm.code.trim() ? 'field-error' : ''}`}>
                    <span>Subject Code</span>
                    <input value={subjectForm.code} onChange={(event) => setSubjectForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} />
                    <small className="field-hint">Keep codes short and unique, for example MATH or SCI.</small>
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || subjectFormInvalid}>
                    Add Subject
                  </button>
                  {subjectFormInvalid ? <ValidationNote>Enter both a subject name and a unique subject code.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Classes</h2>
                {classes.length > 0 ? (
                  <div className="stack-list">
                    {classes.map((item) => (
                      <div key={item.id} className="list-row">
                        <strong>{formatClassroom(item)}</strong>
                        <span>{item.roomNo ? `Room ${item.roomNo}` : 'Room not assigned'}</span>
                        <span>{item.academicTerm?.name ?? 'Term unavailable'}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Class setup will appear here." />
                )}
              </article>
            </section>
            ) : null}

            {activeSection === 'content' ? (
            <section className="module-grid dashboard-grid workspace-section">
              <article id={`${role}-content`} className="module-card">
                <h2>CMS Manager</h2>
                <label className="field">
                  <span>Edit Existing Item</span>
                  <select value={cmsForm.id} onChange={(event) => applyCmsSelection(event.target.value)}>
                    <option value="">Create new content</option>
                    {cmsItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                </label>
                <form className="stack-form" onSubmit={submitCms}>
                  <FormNote>Published content should be school-ready because it can surface immediately in the website UI.</FormNote>
                  <label className="field">
                    <span>Content Type</span>
                    <select value={cmsForm.contentType} onChange={(event) => setCmsForm((current) => ({ ...current, contentType: event.target.value }))}>
                      {contentTypes.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!cmsForm.title.trim() ? 'field-error' : ''}`}>
                    <span>Title</span>
                    <input value={cmsForm.title} onChange={(event) => setCmsForm((current) => ({ ...current, title: event.target.value }))} />
                  </label>
                  <label className={`field ${!cmsForm.body.trim() ? 'field-error' : ''}`}>
                    <span>Body</span>
                    <textarea value={cmsForm.body} onChange={(event) => setCmsForm((current) => ({ ...current, body: event.target.value }))} rows={5} />
                  </label>
                  <label className="field">
                    <span>Expires At</span>
                    <input value={cmsForm.expiresAt} onChange={(event) => setCmsForm((current) => ({ ...current, expiresAt: event.target.value }))} placeholder="2026-12-31T18:30:00+05:30" />
                    <small className="field-hint">Optional ISO datetime. Leave blank for content that stays visible.</small>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={cmsForm.isPublished}
                      onChange={(event) => setCmsForm((current) => ({ ...current, isPublished: event.target.checked }))}
                    />
                    <span>Publish immediately</span>
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || cmsFormInvalid}>
                    {cmsForm.id ? 'Update CMS Item' : 'Create CMS Item'}
                  </button>
                  {cmsFormInvalid ? <ValidationNote>Content type, title and body are required before publishing or saving.</ValidationNote> : null}
                </form>
              </article>
            </section>
            ) : null}

            {activeSection === 'operations' ? (
            <section id={`${role}-operations`} className="module-grid dashboard-grid secondary-grid workspace-section">
              <article className="module-card emphasis-card">
                <h2>Operations Summary</h2>
                <div className="stat-grid compact">
                  <div>
                    <strong>{staff.length}</strong>
                    <span>Staff records</span>
                  </div>
                  <div>
                    <strong>{vans.length}</strong>
                    <span>Transport vans</span>
                  </div>
                  <div>
                    <strong>{feeStructures.length}</strong>
                    <span>Fee structures</span>
                  </div>
                  <div>
                    <strong>{activityCatalog.length}</strong>
                    <span>Activities</span>
                  </div>
                </div>
              </article>

              <article className="module-card">
                <h2>Staff Manager</h2>
                <label className="field">
                  <span>Edit Existing Staff</span>
                  <select value={staffForm.id} onChange={(event) => applyStaffSelection(event.target.value)}>
                    <option value="">Create new staff record</option>
                    {staff.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.user.name} · {item.employeeId}
                      </option>
                    ))}
                  </select>
                </label>
                <form className="stack-form" onSubmit={submitStaff}>
                  <FormNote>The user id must already exist in the backend auth system before creating the staff record.</FormNote>
                  <label className={`field ${!staffForm.userId.trim() ? 'field-error' : ''}`}>
                    <span>User Id</span>
                    <input value={staffForm.userId} onChange={(event) => setStaffForm((current) => ({ ...current, userId: event.target.value }))} placeholder="teacher-1" />
                    <small className="field-hint">Link the staff profile to an existing login account.</small>
                  </label>
                  <div className="form-grid compact-form-grid">
                    <label className="field">
                      <span>Staff Type</span>
                      <select value={staffForm.staffType} onChange={(event) => setStaffForm((current) => ({ ...current, staffType: event.target.value }))}>
                        {staffTypes.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={`field ${!staffForm.employeeId.trim() ? 'field-error' : ''}`}>
                      <span>Employee Id</span>
                      <input value={staffForm.employeeId} onChange={(event) => setStaffForm((current) => ({ ...current, employeeId: event.target.value }))} />
                    </label>
                  </div>
                  <div className="form-grid compact-form-grid">
                    <label className="field">
                      <span>Designation</span>
                      <input value={staffForm.designation} onChange={(event) => setStaffForm((current) => ({ ...current, designation: event.target.value }))} />
                    </label>
                    <label className="field">
                      <span>Department</span>
                      <input value={staffForm.department} onChange={(event) => setStaffForm((current) => ({ ...current, department: event.target.value }))} />
                    </label>
                  </div>
                  <label className={`field ${!staffForm.joinDate ? 'field-error' : ''}`}>
                    <span>Join Date</span>
                    <input type="date" value={staffForm.joinDate} onChange={(event) => setStaffForm((current) => ({ ...current, joinDate: event.target.value }))} />
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || staffFormInvalid}>
                    {staffForm.id ? 'Update Staff Record' : 'Create Staff Record'}
                  </button>
                  {staffFormInvalid ? <ValidationNote>User id, staff type, employee id and join date are required.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Transport Manager</h2>
                <label className="field">
                  <span>Edit Existing Van</span>
                  <select value={vanForm.id} onChange={(event) => applyVanSelection(event.target.value)}>
                    <option value="">Create new van</option>
                    {vans.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.vehicleNo} · {item.routeName}
                      </option>
                    ))}
                  </select>
                </label>
                <form className="stack-form" onSubmit={submitVan}>
                  <FormNote>Use this form to keep route, vehicle and driver assignment details consistent for parent communication later.</FormNote>
                  <div className="form-grid compact-form-grid">
                    <label className={`field ${!vanForm.vehicleNo.trim() ? 'field-error' : ''}`}>
                      <span>Vehicle Number</span>
                      <input value={vanForm.vehicleNo} onChange={(event) => setVanForm((current) => ({ ...current, vehicleNo: event.target.value }))} />
                    </label>
                    <label className="field">
                      <span>Model</span>
                      <input value={vanForm.model} onChange={(event) => setVanForm((current) => ({ ...current, model: event.target.value }))} />
                    </label>
                  </div>
                  <div className="form-grid compact-form-grid">
                    <label className={`field ${Number(vanForm.capacity) <= 0 ? 'field-error' : ''}`}>
                      <span>Capacity</span>
                      <input type="number" value={vanForm.capacity} onChange={(event) => setVanForm((current) => ({ ...current, capacity: event.target.value }))} />
                    </label>
                  <label className="field">
                    <span>Driver Staff Id</span>
                    <input value={vanForm.driverStaffId} onChange={(event) => setVanForm((current) => ({ ...current, driverStaffId: event.target.value }))} placeholder="staff-driver-1" />
                    <small className="field-hint">Optional. Assign only after the driver exists as a staff record.</small>
                  </label>
                  </div>
                  <label className={`field ${!vanForm.routeName.trim() ? 'field-error' : ''}`}>
                    <span>Route Name</span>
                    <input value={vanForm.routeName} onChange={(event) => setVanForm((current) => ({ ...current, routeName: event.target.value }))} />
                  </label>
                  <label className="field">
                    <span>Route Details</span>
                    <textarea value={vanForm.routeDetails} onChange={(event) => setVanForm((current) => ({ ...current, routeDetails: event.target.value }))} rows={4} />
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={vanForm.isActive}
                      onChange={(event) => setVanForm((current) => ({ ...current, isActive: event.target.checked }))}
                    />
                    <span>Van is active</span>
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || vanFormInvalid}>
                    {vanForm.id ? 'Update Van' : 'Create Van'}
                  </button>
                  {vanFormInvalid ? <ValidationNote>Vehicle number, route name and a valid capacity are required.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Teacher Mapping</h2>
                <form className="stack-form" onSubmit={submitCreateMapping}>
                  <FormNote>Mappings decide which teacher can mark attendance, publish homework and enter marks for a class.</FormNote>
                  <label className={`field ${!mappingForm.teacherUserId ? 'field-error' : ''}`}>
                    <span>Teacher</span>
                    <select value={mappingForm.teacherUserId} onChange={(event) => setMappingForm((current) => ({ ...current, teacherUserId: event.target.value }))}>
                      <option value="">Select teacher</option>
                      {staff
                        .filter((item) => item.staffType === 'TEACHER')
                        .map((item) => (
                          <option key={item.id} value={item.userId ?? item.user.id ?? ''}>
                            {item.user.name} · {item.employeeId}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className={`field ${!mappingForm.classId ? 'field-error' : ''}`}>
                    <span>Class</span>
                    <select value={mappingForm.classId} onChange={(event) => setMappingForm((current) => ({ ...current, classId: event.target.value }))}>
                      <option value="">Select class</option>
                      {classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {formatClassroom(item)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!mappingForm.subjectId ? 'field-error' : ''}`}>
                    <span>Subject</span>
                    <select value={mappingForm.subjectId} onChange={(event) => setMappingForm((current) => ({ ...current, subjectId: event.target.value }))}>
                      <option value="">Select subject</option>
                      {subjects.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!mappingForm.academicTermId ? 'field-error' : ''}`}>
                    <span>Academic Term</span>
                    <select value={mappingForm.academicTermId} onChange={(event) => setMappingForm((current) => ({ ...current, academicTermId: event.target.value }))}>
                      <option value="">Select term</option>
                      {terms.map((term) => (
                        <option key={term.id} value={term.id}>
                          {term.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={mappingForm.isClassTeacher}
                      onChange={(event) => setMappingForm((current) => ({ ...current, isClassTeacher: event.target.checked }))}
                    />
                    <span>Set as class teacher</span>
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || mappingFormInvalid}>
                    Create Mapping
                  </button>
                  {mappingFormInvalid ? <ValidationNote>Select the teacher, class, subject and academic term to create a mapping.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Timetable Slot</h2>
                <form className="stack-form" onSubmit={submitCreateTimetable}>
                  <FormNote>Create one slot per class period. Start and end times should match the real school bell schedule.</FormNote>
                  <label className={`field ${!timetableForm.classId ? 'field-error' : ''}`}>
                    <span>Class</span>
                    <select value={timetableForm.classId} onChange={(event) => setTimetableForm((current) => ({ ...current, classId: event.target.value }))}>
                      <option value="">Select class</option>
                      {classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {formatClassroom(item)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!timetableForm.subjectId ? 'field-error' : ''}`}>
                    <span>Subject</span>
                    <select value={timetableForm.subjectId} onChange={(event) => setTimetableForm((current) => ({ ...current, subjectId: event.target.value }))}>
                      <option value="">Select subject</option>
                      {subjects.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!timetableForm.teacherId ? 'field-error' : ''}`}>
                    <span>Teacher User Id</span>
                    <select value={timetableForm.teacherId} onChange={(event) => setTimetableForm((current) => ({ ...current, teacherId: event.target.value }))}>
                      <option value="">Select teacher</option>
                      {staff
                        .filter((item) => item.staffType === 'TEACHER')
                        .map((item) => (
                          <option key={item.id} value={item.userId ?? item.user.id ?? ''}>
                            {item.user.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="form-grid compact-form-grid">
                    <label className="field">
                      <span>Day</span>
                      <select value={timetableForm.day} onChange={(event) => setTimetableForm((current) => ({ ...current, day: event.target.value }))}>
                        {weekDays.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={`field ${Number(timetableForm.periodNo) <= 0 ? 'field-error' : ''}`}>
                      <span>Period</span>
                      <input type="number" min="1" max="12" value={timetableForm.periodNo} onChange={(event) => setTimetableForm((current) => ({ ...current, periodNo: event.target.value }))} />
                    </label>
                  </div>
                  <div className="form-grid compact-form-grid">
                    <label className="field">
                      <span>Start</span>
                      <input type="time" value={timetableForm.startTime} onChange={(event) => setTimetableForm((current) => ({ ...current, startTime: event.target.value }))} />
                    </label>
                    <label className="field">
                      <span>End</span>
                      <input type="time" value={timetableForm.endTime} onChange={(event) => setTimetableForm((current) => ({ ...current, endTime: event.target.value }))} />
                    </label>
                  </div>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || timetableFormInvalid}>
                    Add Timetable Slot
                  </button>
                  {timetableFormInvalid ? <ValidationNote>Choose class, subject, teacher, day, period and timing before saving the slot.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Exam Manager</h2>
                <form className="stack-form" onSubmit={submitExam}>
                  <FormNote>Create exams under the active term, then lock them later after results are finalized.</FormNote>
                  <label className={`field ${!examForm.name.trim() ? 'field-error' : ''}`}>
                    <span>Exam Name</span>
                    <input value={examForm.name} onChange={(event) => setExamForm((current) => ({ ...current, name: event.target.value }))} />
                  </label>
                  <label className={`field ${!examForm.academicTermId ? 'field-error' : ''}`}>
                    <span>Academic Term</span>
                    <select value={examForm.academicTermId} onChange={(event) => setExamForm((current) => ({ ...current, academicTermId: event.target.value }))}>
                      <option value="">Select term</option>
                      {terms.map((term) => (
                        <option key={term.id} value={term.id}>
                          {term.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="form-grid compact-form-grid">
                    <label className="field">
                      <span>Exam Date</span>
                      <input type="date" value={examForm.examDate} onChange={(event) => setExamForm((current) => ({ ...current, examDate: event.target.value }))} />
                    </label>
                    <label className={`field ${Number(examForm.totalMarks) <= 0 ? 'field-error' : ''}`}>
                      <span>Total Marks</span>
                      <input type="number" min="1" value={examForm.totalMarks} onChange={(event) => setExamForm((current) => ({ ...current, totalMarks: event.target.value }))} />
                    </label>
                  </div>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || examFormInvalid}>
                    Create Exam
                  </button>
                  {examFormInvalid ? <ValidationNote>Exam name, term, date and total marks are required.</ValidationNote> : null}
                </form>
                {exams.length > 0 ? (
                  <div className="stack-list">
                    {exams.slice(0, 4).map((item) => (
                      <div key={item.id} className="list-row with-action">
                        <div>
                          <strong>{item.name}</strong>
                          <span>{formatDate(item.examDate)}</span>
                          <span>{item.marksLocked ? 'Locked' : 'Unlocked'}</span>
                        </div>
                        <button className="secondary-btn button-reset small-btn" type="button" onClick={() => toggleExamLock(item.id)} disabled={loading}>
                          {item.marksLocked ? 'Unlock' : 'Lock'}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>

              <article className="module-card">
                <h2>Fee Structure</h2>
                <form className="stack-form" onSubmit={submitFeeStructure}>
                  <FormNote>Define the expected amount here before recording any student fee payments.</FormNote>
                  <label className={`field ${!feeStructureForm.classId ? 'field-error' : ''}`}>
                    <span>Class</span>
                    <select value={feeStructureForm.classId} onChange={(event) => setFeeStructureForm((current) => ({ ...current, classId: event.target.value }))}>
                      <option value="">Select class</option>
                      {classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {formatClassroom(item)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Academic Term</span>
                    <select value={feeStructureForm.academicTermId} onChange={(event) => setFeeStructureForm((current) => ({ ...current, academicTermId: event.target.value }))}>
                      <option value="">Select term</option>
                      {terms.map((term) => (
                        <option key={term.id} value={term.id}>
                          {term.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="form-grid compact-form-grid">
                  <label className={`field ${!feeStructureForm.feeType.trim() ? 'field-error' : ''}`}>
                    <span>Fee Type</span>
                    <input value={feeStructureForm.feeType} onChange={(event) => setFeeStructureForm((current) => ({ ...current, feeType: event.target.value }))} />
                  </label>
                    <label className={`field ${Number(feeStructureForm.amount) <= 0 ? 'field-error' : ''}`}>
                      <span>Amount</span>
                      <input type="number" min="1" step="0.01" value={feeStructureForm.amount} onChange={(event) => setFeeStructureForm((current) => ({ ...current, amount: event.target.value }))} />
                    </label>
                  </div>
                  <label className="field">
                    <span>Due Date</span>
                    <input type="date" value={feeStructureForm.dueDate} onChange={(event) => setFeeStructureForm((current) => ({ ...current, dueDate: event.target.value }))} />
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || feeStructureFormInvalid}>
                    Create Fee Structure
                  </button>
                  {feeStructureFormInvalid ? <ValidationNote>Select class and term, then enter fee type and amount.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Fee Payment</h2>
                <form className="stack-form" onSubmit={submitFeePayment}>
                  <FormNote>Record the collected amount and status exactly as reflected in the school receipt.</FormNote>
                  <label className={`field ${!feePaymentForm.studentId ? 'field-error' : ''}`}>
                    <span>Student</span>
                    <select value={feePaymentForm.studentId} onChange={(event) => setFeePaymentForm((current) => ({ ...current, studentId: event.target.value }))}>
                      <option value="">Select student</option>
                      {students.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} · {item.admissionNo}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!feePaymentForm.feeStructureId ? 'field-error' : ''}`}>
                    <span>Fee Structure</span>
                    <select value={feePaymentForm.feeStructureId} onChange={(event) => setFeePaymentForm((current) => ({ ...current, feeStructureId: event.target.value }))}>
                      <option value="">Select fee structure</option>
                      {feeStructures.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.feeType} · {item.amount}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="form-grid compact-form-grid">
                    <label className={`field ${Number(feePaymentForm.paidAmount) <= 0 ? 'field-error' : ''}`}>
                      <span>Paid Amount</span>
                      <input type="number" min="1" step="0.01" value={feePaymentForm.paidAmount} onChange={(event) => setFeePaymentForm((current) => ({ ...current, paidAmount: event.target.value }))} />
                    </label>
                    <label className="field">
                      <span>Status</span>
                      <select value={feePaymentForm.status} onChange={(event) => setFeePaymentForm((current) => ({ ...current, status: event.target.value }))}>
                        {paymentStatuses.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="form-grid compact-form-grid">
                    <label className="field">
                      <span>Paid Date</span>
                      <input type="date" value={feePaymentForm.paidDate} onChange={(event) => setFeePaymentForm((current) => ({ ...current, paidDate: event.target.value }))} />
                    </label>
                    <label className="field">
                      <span>Receipt No</span>
                      <input value={feePaymentForm.receiptNo} onChange={(event) => setFeePaymentForm((current) => ({ ...current, receiptNo: event.target.value }))} />
                    </label>
                  </div>
                  <label className="field">
                    <span>Payment Mode</span>
                    <input value={feePaymentForm.paymentMode} onChange={(event) => setFeePaymentForm((current) => ({ ...current, paymentMode: event.target.value }))} />
                    <small className="field-hint">Examples: Cash, UPI, Bank Transfer.</small>
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || feePaymentFormInvalid}>
                    Record Payment
                  </button>
                  {feePaymentFormInvalid ? <ValidationNote>Choose a student, fee structure, status and a paid amount above zero.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Activity Manager</h2>
                <form className="stack-form" onSubmit={submitActivity}>
                  <FormNote>Create a school activity first, then assign student participants with achievements or certificates.</FormNote>
                  <label className="field">
                    <span>Academic Term</span>
                    <select value={activityForm.academicTermId} onChange={(event) => setActivityForm((current) => ({ ...current, academicTermId: event.target.value }))}>
                      <option value="">Select term</option>
                      {terms.map((term) => (
                        <option key={term.id} value={term.id}>
                          {term.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!activityForm.category.trim() ? 'field-error' : ''}`}>
                    <span>Category</span>
                    <input value={activityForm.category} onChange={(event) => setActivityForm((current) => ({ ...current, category: event.target.value }))} placeholder="Sports / Music / Dance" />
                  </label>
                  <label className={`field ${!activityForm.title.trim() ? 'field-error' : ''}`}>
                    <span>Title</span>
                    <input value={activityForm.title} onChange={(event) => setActivityForm((current) => ({ ...current, title: event.target.value }))} />
                  </label>
                  <label className="field">
                    <span>Description</span>
                    <textarea value={activityForm.description} onChange={(event) => setActivityForm((current) => ({ ...current, description: event.target.value }))} rows={4} />
                  </label>
                  <label className="field">
                    <span>Activity Date</span>
                    <input type="date" value={activityForm.activityDate} onChange={(event) => setActivityForm((current) => ({ ...current, activityDate: event.target.value }))} />
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || activityFormInvalid}>
                    Create Activity
                  </button>
                  {activityFormInvalid ? <ValidationNote>Category and title are required before creating an activity.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Activity Participant</h2>
                <form className="stack-form" onSubmit={submitActivityParticipant}>
                  <FormNote>Use this when a student takes part in an event or earns a position, certificate or recognition.</FormNote>
                  <label className={`field ${!activityParticipantForm.activityId ? 'field-error' : ''}`}>
                    <span>Activity</span>
                    <select value={activityParticipantForm.activityId} onChange={(event) => setActivityParticipantForm((current) => ({ ...current, activityId: event.target.value }))}>
                      <option value="">Select activity</option>
                      {activityCatalog.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`field ${!activityParticipantForm.studentId ? 'field-error' : ''}`}>
                    <span>Student</span>
                    <select value={activityParticipantForm.studentId} onChange={(event) => setActivityParticipantForm((current) => ({ ...current, studentId: event.target.value }))}>
                      <option value="">Select student</option>
                      {students.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="form-grid compact-form-grid">
                    <label className="field">
                      <span>Achievement</span>
                      <input value={activityParticipantForm.achievement} onChange={(event) => setActivityParticipantForm((current) => ({ ...current, achievement: event.target.value }))} />
                    </label>
                    <label className="field">
                      <span>Position</span>
                      <input value={activityParticipantForm.position} onChange={(event) => setActivityParticipantForm((current) => ({ ...current, position: event.target.value }))} />
                    </label>
                  </div>
                  <label className="field">
                    <span>Notes</span>
                    <textarea value={activityParticipantForm.notes} onChange={(event) => setActivityParticipantForm((current) => ({ ...current, notes: event.target.value }))} rows={3} />
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={activityParticipantForm.certificate}
                      onChange={(event) => setActivityParticipantForm((current) => ({ ...current, certificate: event.target.checked }))}
                    />
                    <span>Certificate awarded</span>
                  </label>
                  <button className="primary-btn button-reset" type="submit" disabled={loading || activityParticipantFormInvalid}>
                    Add Participant
                  </button>
                  {activityParticipantFormInvalid ? <ValidationNote>Select both an activity and a student to record participation.</ValidationNote> : null}
                </form>
              </article>

              <article className="module-card">
                <h2>Current Admin Data</h2>
                <div className="stack-list">
                  <div className="list-row">
                    <strong>CMS Items</strong>
                    <span>{cmsItems.length} loaded</span>
                  </div>
                  <div className="list-row">
                    <strong>Staff Records</strong>
                    <span>{staff.length} loaded</span>
                  </div>
                  <div className="list-row">
                    <strong>Transport Vans</strong>
                    <span>{vans.length} loaded</span>
                  </div>
                  <div className="list-row">
                    <strong>Subjects</strong>
                    <span>{subjects.length} loaded</span>
                  </div>
                  <div className="list-row">
                    <strong>Students</strong>
                    <span>{students.length} loaded</span>
                  </div>
                  <div className="list-row">
                    <strong>Exams</strong>
                    <span>{exams.length} loaded</span>
                  </div>
                  <div className="list-row">
                    <strong>Fee Structures</strong>
                    <span>{feeStructures.length} loaded</span>
                  </div>
                  <div className="list-row">
                    <strong>Activities</strong>
                    <span>{activityCatalog.length} loaded</span>
                  </div>
                </div>
              </article>
            </section>
            ) : null}
          </>
        ) : role === 'teacher' ? (
          <>
            {activeSection === 'overview' ? (
            <section id={`${role}-overview`} className="module-grid dashboard-grid workspace-section">
              <article className="module-card emphasis-card">
                <h2>Teaching Load</h2>
                <div className="stat-grid compact">
                  <div>
                    <strong>{teacherMappings.length || '-'}</strong>
                    <span>Mappings</span>
                  </div>
                  <div>
                    <strong>{teacherTimetable.length || '-'}</strong>
                    <span>Timetable Slots</span>
                  </div>
                  <div>
                    <strong>{teacherHomework.length || '-'}</strong>
                    <span>Homework Items</span>
                  </div>
                  <div>
                    <strong>{teacherClasses.length || '-'}</strong>
                    <span>Classes Handled</span>
                  </div>
                </div>
              </article>

              <article className="module-card">
                <h2>Class Workspace</h2>
                {teacherMappings.length > 0 ? (
                  <div className="stack-form">
                    <label className={`field ${!teacherSelectedClassId ? 'field-error' : ''}`}>
                      <span>Working Class</span>
                      <select value={teacherSelectedClassId} onChange={(event) => handleTeacherClassChange(event.target.value)}>
                        <option value="">Select class</option>
                        {Array.from(new Map(teacherMappings.map((item) => [item.classId, item])).values()).map((item) => (
                          <option key={item.classId} value={item.classId}>
                            {formatClassroom(item.schoolClass)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={`field ${!attendanceDate ? 'field-error' : ''}`}>
                      <span>Attendance Date</span>
                      <input type="date" value={attendanceDate} onChange={(event) => handleAttendanceDateChange(event.target.value)} />
                    </label>
                    {!teacherSelectedClassId ? <ValidationNote>Select a working class to load attendance, homework and marks data.</ValidationNote> : null}
                  </div>
                ) : (
                  <EmptyState label="Teacher mappings will appear here after login." />
                )}
              </article>

              <article className="module-card">
                <h2>Active Terms</h2>
                {terms.length > 0 ? (
                  <div className="stack-list">
                    {terms.map((term) => (
                      <div key={term.id} className="list-row">
                        <strong>{term.name}</strong>
                        <span>{term.type}</span>
                        <span>{term.active ? 'Active term' : 'Inactive'}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Academic term details are not loaded yet." />
                )}
              </article>

              <article className="module-card">
                <h2>Today&apos;s Timetable</h2>
                {teacherTimetable.length > 0 ? (
                  <div className="stack-list">
                    {teacherTimetable.slice(0, 5).map((slot) => (
                      <div key={slot.id} className="list-row">
                        <strong>
                          {slot.day} P{slot.periodNo}
                        </strong>
                        <span>{slot.subject?.name ?? 'Subject pending'}</span>
                        <span>
                          {formatClassroom(slot.schoolClass)} · {slot.startTime} to {slot.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="No timetable slots returned for this teacher yet." />
                )}
              </article>
            </section>
            ) : null}

            {activeSection === 'classroom' ? (
            <section id={`${role}-classroom`} className="module-grid dashboard-grid secondary-grid workspace-section">
              <article className="module-card">
                <h2>Attendance</h2>
                {teacherStudents.length > 0 ? (
                  <form className="stack-form" onSubmit={submitAttendance}>
                    <FormNote>Review each student before saving. The selected date and working class control where this attendance is recorded.</FormNote>
                    <div className="stack-list">
                      {teacherStudents.map((student) => (
                        <div key={student.id} className="list-row">
                          <strong>{student.name}</strong>
                          <span>{student.admissionNo}</span>
                          <div className="form-grid compact-form-grid">
                            <label className="field">
                              <span>Status</span>
                              <select
                                value={attendanceDraft[student.id]?.status ?? 'PRESENT'}
                                onChange={(event) =>
                                  setAttendanceDraft((current) => ({
                                    ...current,
                                    [student.id]: {
                                      status: event.target.value,
                                      remarks: current[student.id]?.remarks ?? '',
                                    },
                                  }))
                                }
                              >
                                <option value="PRESENT">PRESENT</option>
                                <option value="ABSENT">ABSENT</option>
                                <option value="LATE">LATE</option>
                              </select>
                            </label>
                            <label className="field">
                              <span>Remarks</span>
                              <input
                                value={attendanceDraft[student.id]?.remarks ?? ''}
                                onChange={(event) =>
                                  setAttendanceDraft((current) => ({
                                    ...current,
                                    [student.id]: {
                                      status: current[student.id]?.status ?? 'PRESENT',
                                      remarks: event.target.value,
                                    },
                                  }))
                                }
                              />
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                    <button className="primary-btn button-reset" type="submit" disabled={loading || !teacherSelectedClassId}>
                      Save Attendance
                    </button>
                    {!teacherSelectedClassId ? <ValidationNote>Choose a working class before saving attendance.</ValidationNote> : null}
                  </form>
                ) : (
                  <EmptyState label="Select a mapped class to mark attendance." />
                )}
              </article>

              <article className="module-card">
                <h2>Assign Homework</h2>
                {teacherClassMappings.length > 0 ? (
                  <form className="stack-form" onSubmit={submitTeacherHomework}>
                    <FormNote>Only mapped subjects are shown here. The saved homework will be included in the parent consolidation flow.</FormNote>
                    <label className={`field ${!teacherHomeworkForm.subjectId ? 'field-error' : ''}`}>
                      <span>Subject</span>
                      <select
                        value={teacherHomeworkForm.subjectId}
                        onChange={(event) => setTeacherHomeworkForm((current) => ({ ...current, subjectId: event.target.value }))}
                      >
                        <option value="">Select subject</option>
                        {teacherClassMappings.map((item) => (
                          <option key={item.id} value={item.subjectId}>
                            {item.subject?.name ?? item.subjectId}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={`field ${!teacherHomeworkForm.homeworkDate ? 'field-error' : ''}`}>
                      <span>Homework Date</span>
                      <input
                        type="date"
                        value={teacherHomeworkForm.homeworkDate}
                        onChange={(event) => setTeacherHomeworkForm((current) => ({ ...current, homeworkDate: event.target.value }))}
                      />
                    </label>
                    <label className={`field ${!teacherHomeworkForm.description.trim() ? 'field-error' : ''}`}>
                      <span>Description</span>
                      <textarea
                        rows={4}
                        value={teacherHomeworkForm.description}
                        onChange={(event) => setTeacherHomeworkForm((current) => ({ ...current, description: event.target.value }))}
                      />
                      <small className="field-hint">Keep the instruction short enough for SMS-style parent communication.</small>
                    </label>
                    <button className="primary-btn button-reset" type="submit" disabled={loading || teacherHomeworkFormInvalid}>
                      Publish Homework
                    </button>
                    {teacherHomeworkFormInvalid ? <ValidationNote>Select subject and date, then enter homework details.</ValidationNote> : null}
                  </form>
                ) : (
                  <EmptyState label="Select a mapped class to post homework." />
                )}
              </article>
            </section>
            ) : null}

            {activeSection === 'records' ? (
            <section id={`${role}-records`} className="module-grid dashboard-grid secondary-grid workspace-section">
              <article className="module-card">
                <h2>Enter Marks</h2>
                {teacherStudents.length > 0 && teacherClassMappings.length > 0 ? (
                  <form className="stack-form" onSubmit={submitTeacherMarks}>
                    <FormNote>Marks can only be saved for your mapped subject. If the exam is locked, entry will be blocked.</FormNote>
                    <div className="form-grid compact-form-grid">
                      <label className={`field ${!teacherMarksForm.examId ? 'field-error' : ''}`}>
                        <span>Exam</span>
                        <select value={teacherMarksForm.examId} onChange={(event) => setTeacherMarksForm((current) => ({ ...current, examId: event.target.value }))}>
                          <option value="">Select exam</option>
                          {teacherExams.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className={`field ${!teacherMarksForm.subjectId ? 'field-error' : ''}`}>
                        <span>Subject</span>
                        <select value={teacherMarksForm.subjectId} onChange={(event) => setTeacherMarksForm((current) => ({ ...current, subjectId: event.target.value }))}>
                          <option value="">Select subject</option>
                          {teacherClassMappings.map((item) => (
                            <option key={item.id} value={item.subjectId}>
                              {item.subject?.name ?? item.subjectId}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className={`field ${Number(teacherMarksForm.maxMarks) <= 0 ? 'field-error' : ''}`}>
                      <span>Max Marks</span>
                      <input
                        type="number"
                        min="1"
                        value={teacherMarksForm.maxMarks}
                        onChange={(event) => setTeacherMarksForm((current) => ({ ...current, maxMarks: event.target.value }))}
                      />
                      <small className="field-hint">Use the same maximum for every student in this marks sheet.</small>
                    </label>
                    <div className="stack-list">
                      {teacherStudents.map((student) => (
                        <div key={student.id} className="list-row">
                          <strong>{student.name}</strong>
                          <span>{student.admissionNo}</span>
                          <label className="field">
                            <span>Marks Obtained</span>
                            <input
                              type="number"
                              min="0"
                              value={teacherMarksDraft[student.id] ?? ''}
                              onChange={(event) =>
                                setTeacherMarksDraft((current) => ({
                                  ...current,
                                  [student.id]: event.target.value,
                                }))
                              }
                            />
                          </label>
                        </div>
                      ))}
                    </div>
                    <button className="primary-btn button-reset" type="submit" disabled={loading || teacherMarksFormInvalid}>
                      Save Marks
                    </button>
                    {teacherMarksFormInvalid ? <ValidationNote>Choose the exam, subject and valid max marks before saving marks.</ValidationNote> : null}
                  </form>
                ) : (
                  <EmptyState label="Select a mapped class to enter marks." />
                )}
              </article>

              <article className="module-card">
                <h2>Timetable</h2>
                {teacherTimetable.length > 0 ? (
                  <div className="stack-list">
                    {teacherTimetable.map((slot) => (
                      <div key={slot.id} className="list-row">
                        <strong>
                          {slot.day} P{slot.periodNo}
                        </strong>
                        <span>{slot.subject?.name ?? 'Subject pending'}</span>
                        <span>
                          {formatClassroom(slot.schoolClass)} · {slot.startTime} to {slot.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="No timetable slots returned for this teacher yet." />
                )}
              </article>

              <article className="module-card">
                <h2>Homework Feed</h2>
                {teacherHomework.length > 0 ? (
                  <div className="stack-list">
                    {teacherHomework.map((item) => (
                      <div key={item.id} className="list-row">
                        <strong>{item.subject?.name ?? 'Subject'}</strong>
                        <span>{formatClassroom(item.schoolClass)}</span>
                        <span>{item.description}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Homework entries will appear after the teacher publishes or loads them." />
                )}
              </article>

              <article className="module-card">
                <h2>Attendance Log</h2>
                {teacherAttendanceRecords.length > 0 ? (
                  <div className="stack-list">
                    {teacherAttendanceRecords.map((item) => (
                      <div key={item.id} className="list-row">
                        <strong>{item.student?.name ?? item.studentId}</strong>
                        <span>{item.status}</span>
                        <span>{item.remarks || 'No remarks'}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Attendance saved for the selected date will appear here." />
                )}
              </article>
            </section>
            ) : null}
          </>
        ) : (
          <>
            {activeSection === 'overview' ? (
            <section id={`${role}-overview`} className="module-grid dashboard-grid workspace-section parent-section-grid">
              <article className="module-card emphasis-card parent-hero-card">
                <h2>Linked Children</h2>
                {children.length > 0 ? (
                  <div className={`student-picker parent-student-picker ${!selectedChild ? 'picker-error' : ''}`}>
                    {children.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        className={`student-chip parent-student-chip button-reset ${selectedChild?.id === child.id ? 'selected' : ''}`}
                        onClick={() => loadParentChild(child.id)}
                        disabled={loading}
                      >
                        <strong>{child.name}</strong>
                        <span>{formatClassroom(child.schoolClass)}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="No linked children were returned for this parent account." />
                )}
                {!selectedChild && children.length > 0 ? <ValidationNote>Select a child to load progress, fees and timetable details.</ValidationNote> : null}
              </article>

              <article className="module-card">
                <h2>Child Snapshot</h2>
                {selectedChild ? (
                  <div className="stack-list">
                    <div className="list-row parent-profile-card">
                      <strong>{selectedChild.name}</strong>
                      <span>{selectedChild.admissionNo}</span>
                      <span>{formatClassroom(selectedChild.schoolClass)}</span>
                    </div>
                    <div className="stat-grid compact parent-stat-grid">
                      <div>
                        <strong>{attendance?.summary.present ?? '-'}</strong>
                        <span>Present</span>
                      </div>
                      <div>
                        <strong>{attendance?.summary.absent ?? '-'}</strong>
                        <span>Absent</span>
                      </div>
                      <div>
                        <strong>{attendance?.summary.late ?? '-'}</strong>
                        <span>Late</span>
                      </div>
                      <div>
                        <strong>{attendance?.summary.percentage ?? '-'}%</strong>
                        <span>Attendance</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <EmptyState label="Child snapshot will appear for the selected child." />
                )}
              </article>

              <article className="module-card">
                <h2>Parent Dashboard</h2>
                {parentDashboard && selectedChild ? (
                  <div className="stack-list">
                    <div className="list-row parent-highlight-card">
                      <strong>{selectedChild.name}</strong>
                      <span>{formatClassroom(selectedChild.schoolClass)}</span>
                      <span>{parentDashboard.attendanceThisMonth.percentage}% this month</span>
                    </div>
                    <div className="list-row">
                      <strong>Homework today</strong>
                      <span>{parentDashboard.todaysHomework.length} items</span>
                    </div>
                    <div className="list-row">
                      <strong>Pending fees</strong>
                      <span>{parentDashboard.pendingFees.length} items</span>
                    </div>
                    <div className="list-row">
                      <strong>Fee pending total</strong>
                      <span>{fees ? fees.totals.totalPending : '-'} remaining</span>
                    </div>
                  </div>
                ) : (
                  <EmptyState label="The parent dashboard snapshot will appear after selecting a child." />
                )}
              </article>
            </section>
            ) : null}

            {activeSection === 'progress' ? (
            <section id={`${role}-progress`} className="module-grid dashboard-grid workspace-section parent-section-grid">
              <article className="module-card">
                <h2>Recent Marks</h2>
                {marks?.marks.length ? (
                  <div className="stack-list">
                    {marks.marks.slice(0, 6).map((item) => (
                      <div key={item.id} className="list-row">
                        <strong>{item.subject?.name ?? 'Subject'}</strong>
                        <span>
                          {item.marksObtained}/{item.maxMarks}
                        </span>
                        <span>{item.exam?.name ?? 'Exam pending'} · {item.grade ?? 'Grade pending'}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="No marks returned yet for the selected child." />
                )}
              </article>

              <article className="module-card">
                <h2>Fee Status</h2>
                {fees ? (
                  <div className="stack-list">
                    <div className="stat-grid fee-totals-grid parent-fee-grid">
                      <div>
                        <strong>{fees.totals.totalAmount}</strong>
                        <span>Total Fees</span>
                      </div>
                      <div>
                        <strong>{fees.totals.totalPaid}</strong>
                        <span>Paid</span>
                      </div>
                      <div>
                        <strong>{fees.totals.totalPending}</strong>
                        <span>Pending</span>
                      </div>
                      <div>
                        <strong>{fees.summary.length}</strong>
                        <span>Fee Heads</span>
                      </div>
                    </div>
                    {fees.summary.map((item) => (
                      <div key={`${item.feeType}-${item.amount}`} className="list-row parent-fee-row">
                        <strong>{item.feeType}</strong>
                        <span>
                          Paid {item.paidAmount} / {item.amount}
                        </span>
                        <span>{item.status}{item.dueDate ? ` · Due ${formatDate(item.dueDate)}` : ''}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Fee breakdown will appear here once the backend returns summary data." />
                )}
              </article>

              <article className="module-card">
                <h2>Activities</h2>
                {activities.length > 0 ? (
                  <div className="stack-list">
                    {activities.map((item) => (
                      <div key={item.id} className="list-row">
                        <strong>{item.activity.title}</strong>
                        <span>{item.activity.category}</span>
                        <span>{item.achievement ?? item.position ?? 'Participation recorded'}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Activity participation and achievements will appear here." />
                )}
              </article>
            </section>
            ) : null}

            {activeSection === 'schedule' ? (
            <section id={`${role}-schedule`} className="module-grid dashboard-grid workspace-section parent-section-grid">
              <article className="module-card">
                <h2>Today&apos;s Homework</h2>
                {parentDashboard?.todaysHomework.length ? (
                  <div className="stack-list">
                    {parentDashboard.todaysHomework.map((item) => (
                      <div key={item.id} className="list-row">
                        <strong>{item.subject?.name ?? 'Subject'}</strong>
                        <span>{item.description}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Consolidated homework entries will show here for the selected child." />
                )}
              </article>

              <article className="module-card">
                <h2>Recent Attendance</h2>
                {attendance?.records.length ? (
                  <div className="stack-list">
                    {attendance.records.slice(0, 6).map((item) => (
                      <div key={item.id} className="list-row">
                        <strong>{formatDate(item.date)}</strong>
                        <span>{item.status}</span>
                        <span>{item.remarks || 'No remarks'}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Recent attendance entries will appear here." />
                )}
              </article>

              <article className="module-card">
                <h2>Class Timetable</h2>
                {parentTimetableDays.length ? (
                  <div className="stack-list">
                    {parentTimetableDays.map(([day, slots]) => (
                      <div key={day} className="list-row">
                        <strong>{day}</strong>
                        <span>{slots.map((slot) => `${slot.subject?.name ?? 'Subject'} P${slot.periodNo}`).join(' · ')}</span>
                        <span>{slots.map((slot) => `${slot.startTime}-${slot.endTime}`).join(' | ')}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState label="Class timetable will appear here for the selected child." />
                )}
              </article>
            </section>
            ) : null}
          </>
        )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
