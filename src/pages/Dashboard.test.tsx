import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const useAuthMock = vi.fn();
const getDashboardSummaryMock = vi.fn();
vi.mock('../auth/AuthContext', () => ({ useAuth: useAuthMock }));
vi.mock('../data/coopPlanApi', async () => {
  const actual = await vi.importActual<typeof import('../data/coopPlanApi')>('../data/coopPlanApi');
  return { ...actual, getDashboardSummary: getDashboardSummaryMock };
});

const { default: Dashboard } = await import('./Dashboard');
const EMPTY = { PREPARING: 0, SUBMITTED: 0, RETURNED: 0, ENDORSED: 0, ELIGIBLE: 0, NOT_ELIGIBLE: 0, SELECTED: 0, NOT_SELECTED: 0, APPROVED: 0, REJECTED: 0 };
const PLAN_1 = { plan_id: 21, student_id: '6609610001', status: 'PREPARING' as const, first_name: 'สมชาย', last_name: 'ใจดี', company_name: 'บ.ตัวอย่าง', company_short_name: 'EX', period_name: '1/2569', submission_deadline: '2026-11-20', days_overdue: 6 };

describe('Dashboard (#266)', () => {
  beforeEach(() => {
    useAuthMock.mockReset(); getDashboardSummaryMock.mockReset();
    useAuthMock.mockReturnValue({ status: 'authenticated', role: 'STAFF', getIdToken: async () => 'tok' });
  });
  it('renders status counts and navigates to plan detail when clicking an overdue plan', async () => {
    getDashboardSummaryMock.mockResolvedValue({ totalPlans: 4, statusCounts: { ...EMPTY, SUBMITTED: 2, PREPARING: 1, APPROVED: 1 }, overdueCount: 2, overduePlans: [PLAN_1, { plan_id: 22, student_id: '6609610002', status: 'SUBMITTED', first_name: 'สมหญิง', last_name: 'ตั้งใจ', company_name: 'บ.สอง', company_short_name: 'S2', period_name: '1/2569', submission_deadline: '2026-11-20', days_overdue: 3 }] });
    const onOpenPlan = vi.fn();
    render(<Dashboard onOpenPlan={onOpenPlan} />);
    expect(await screen.findByText('ทั้งหมด 4 แผน')).toBeInTheDocument();
    expect(screen.getAllByText(/6609610001 สมชาย ใจดี/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/ยังไม่ส่ง \(เลยกำหนด 6 วัน\)/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/รอตรวจ\/ค้าง \(3 วันหลังปิดรับ\)/).length).toBeGreaterThan(0);
    await userEvent.click(screen.getAllByRole('button', { name: /เปิดดูแผน #21/ })[0]);
    expect(onOpenPlan).toHaveBeenCalledWith(21);
  });
  it('shows empty state and hides plan-open button for ADMIN', async () => {
    useAuthMock.mockReturnValue({ status: 'authenticated', role: 'ADMIN', getIdToken: async () => 'tok' });
    getDashboardSummaryMock.mockResolvedValue({ totalPlans: 1, statusCounts: { ...EMPTY, PREPARING: 1 }, overdueCount: 1, overduePlans: [PLAN_1] });
    render(<Dashboard onOpenPlan={vi.fn()} />);
    expect(await screen.findByText('เฉพาะ STAFF')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /เปิดดูแผน/ })).not.toBeInTheDocument();
    getDashboardSummaryMock.mockResolvedValueOnce({ totalPlans: 0, statusCounts: EMPTY, overdueCount: 0, overduePlans: [] });
    await userEvent.click(screen.getByRole('button', { name: /รีเฟรช/ }));
    expect(await screen.findByText(/ไม่มีรายการแผนที่เกินกำหนดในขณะนี้/)).toBeInTheDocument();
  });
  it('shows error alert with retry button when loading fails', async () => {
    getDashboardSummaryMock.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ totalPlans: 0, statusCounts: EMPTY, overdueCount: 0, overduePlans: [] });
    render(<Dashboard onOpenPlan={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/โหลดข้อมูลภาพรวมไม่สำเร็จ/);
    await userEvent.click(screen.getByRole('button', { name: 'ลองอีกครั้ง' }));
    expect(await screen.findByText(/ไม่มีรายการแผนที่เกินกำหนดในขณะนี้/)).toBeInTheDocument();
  });
  it.each(['STUDENT', 'ADVISOR', 'COMMITTEE', null])('blocks %s from viewing Dashboard', (role) => {
    useAuthMock.mockReturnValue({ status: 'authenticated', role, getIdToken: async () => 'tok' });
    render(<Dashboard onOpenPlan={vi.fn()} />);
    expect(screen.getByText(/ไม่มีสิทธิ์เข้าถึงหน้า Dashboard/)).toBeInTheDocument();
    expect(getDashboardSummaryMock).not.toHaveBeenCalled();
  });
});
