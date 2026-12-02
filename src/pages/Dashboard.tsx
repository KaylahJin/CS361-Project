import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, ArrowUpRight, Award, Ban, BarChart3, CheckCircle2, Clock, FileEdit, Layers, Loader2, type LucideIcon, MinusCircle, RefreshCw, RotateCcw, Send, ShieldCheck, UserCheck, XCircle } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { canViewCoopPlans, canViewDashboard } from '../auth/roles';
import { CoopPlanApiError, getDashboardSummary } from '../data/coopPlanApi';
import type { CoopPlanStatus, DashboardSummary } from '../types/coopPlan';
import { formatDeadlineDate } from '../utils/deadline';

type Meta = [CoopPlanStatus, string, string, LucideIcon];
const STATUS_META: Meta[] = [
  ['PREPARING', 'กำลังเตรียม', 'border-slate-200 bg-white text-slate-700 [&_.ico]:bg-slate-100 [&_.bar]:bg-slate-400', FileEdit],
  ['RETURNED', 'ส่งกลับแก้ไข', 'border-amber-200 bg-white text-amber-700 [&_.ico]:bg-amber-50 [&_.bar]:bg-amber-500', RotateCcw],
  ['SUBMITTED', 'รอตรวจ', 'border-blue-200 bg-white text-blue-700 [&_.ico]:bg-blue-50 [&_.bar]:bg-blue-500', Send],
  ['ENDORSED', 'อาจารย์รับรองแล้ว', 'border-indigo-200 bg-white text-indigo-700 [&_.ico]:bg-indigo-50 [&_.bar]:bg-indigo-500', UserCheck],
  ['ELIGIBLE', 'ผ่านเกณฑ์ รอคัดเลือก', 'border-teal-200 bg-white text-teal-700 [&_.ico]:bg-teal-50 [&_.bar]:bg-teal-500', ShieldCheck],
  ['NOT_ELIGIBLE', 'ไม่ผ่านเกณฑ์', 'border-red-200 bg-white text-red-700 [&_.ico]:bg-red-50 [&_.bar]:bg-red-500', Ban],
  ['SELECTED', 'ได้รับคัดเลือก', 'border-violet-200 bg-white text-violet-700 [&_.ico]:bg-violet-50 [&_.bar]:bg-violet-500', Award],
  ['NOT_SELECTED', 'ไม่ได้รับคัดเลือก', 'border-slate-200 bg-white text-slate-600 [&_.ico]:bg-slate-100 [&_.bar]:bg-slate-400', MinusCircle],
  ['APPROVED', 'อนุมัติแล้ว', 'border-emerald-200 bg-white text-emerald-700 [&_.ico]:bg-emerald-50 [&_.bar]:bg-emerald-500', CheckCircle2],
  ['REJECTED', 'ไม่อนุมัติ', 'border-rose-200 bg-white text-rose-700 [&_.ico]:bg-rose-50 [&_.bar]:bg-rose-500', XCircle],
];
const STATUS_LABEL = Object.fromEntries(STATUS_META.map(([s, l]) => [s, l])) as Record<CoopPlanStatus, string>;
const NOT_SUBMITTED = new Set<CoopPlanStatus>(['PREPARING', 'RETURNED']);
const deadlineNote = (s: CoopPlanStatus, d: number) => NOT_SUBMITTED.has(s) ? `ยังไม่ส่ง (เลยกำหนด ${d} วัน)` : `รอตรวจ/ค้าง (${d} วันหลังปิดรับ)`;

export default function Dashboard({ onOpenPlan }: { onOpenPlan: (planId: number) => void }) {
  const { role, getIdToken } = useAuth();
  const allowed = canViewDashboard(role);
  const canOpenPlan = canViewCoopPlans(role);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(allowed);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);

  const loadSummary = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    setError(null);
    try { setSummary(await getDashboardSummary(await getIdToken())); } catch (err) {
      const denied = err instanceof CoopPlanApiError && (err.status === 401 || err.status === 403);
      setError({ message: err instanceof CoopPlanApiError && err.status === 403 ? 'ไม่มีสิทธิ์เข้าถึงหน้า Dashboard (เฉพาะ STAFF และ ADMIN)' : 'โหลดข้อมูลภาพรวมไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', retryable: !denied });
    } finally { setLoading(false); }
  }, [allowed, getIdToken]);
  useEffect(() => { void loadSummary(); }, [loadSummary]);
  if (!allowed) return <main className="mx-auto max-w-4xl px-4 py-12 text-center"><p className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-700">ไม่มีสิทธิ์เข้าถึงหน้า Dashboard (เฉพาะ STAFF และ ADMIN เท่านั้น)</p></main>;
  const c = summary?.statusCounts;
  const kpis: Array<[string, number, string, LucideIcon]> = c ? [['แผนทั้งหมด', summary.totalPlans, 'border-blue-200 bg-blue-50/60 text-blue-700', Layers], ['กำลังพิจารณา', (c.SUBMITTED ?? 0) + (c.ENDORSED ?? 0) + (c.ELIGIBLE ?? 0), 'border-amber-200 bg-amber-50/60 text-amber-700', Clock], ['คัดเลือก/อนุมัติ', (c.SELECTED ?? 0) + (c.APPROVED ?? 0), 'border-emerald-200 bg-emerald-50/60 text-emerald-700', CheckCircle2], ['ค้าง / เกินกำหนด', summary.overdueCount, 'border-rose-200 bg-rose-50/60 text-rose-700', AlertTriangle]] : [];
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><BarChart3 className="h-6 w-6 text-blue-600" aria-hidden="true" />ภาพรวมแผนสหกิจศึกษา</h1>
          <p className="mt-1 text-sm text-slate-600">สรุปจำนวนนักศึกษาตามสถานะและรายการค้างหรือเกินกำหนดจากข้อมูลล่าสุด</p>
        </div>
        <button type="button" onClick={() => void loadSummary()} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />รีเฟรช</button>
      </div>
      {loading && <div className="flex items-center justify-center py-12 text-slate-500"><Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />กำลังคำนวณภาพรวม...</div>}
      {!loading && error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"><span>{error.message}</span>{error.retryable && <button type="button" onClick={() => void loadSummary()} className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100">ลองอีกครั้ง</button>}</div>}
      {!loading && !error && summary && (
        <div className="space-y-8">
          <section aria-label="สรุปภาพรวม" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map(([label, val, tone, Icon]) => (
              <div key={label} className={`flex items-center justify-between rounded-2xl border p-4 shadow-2xs ${tone}`}>
                <div><div className="text-xs font-medium opacity-85">{label}</div><div className="mt-1 text-2xl font-bold tabular-nums">{val}</div></div>
                <div className="rounded-xl bg-white/80 p-2.5 shadow-2xs"><Icon className="h-5 w-5" aria-hidden="true" /></div>
              </div>
            ))}
          </section>
          <section aria-label="จำนวนตามสถานะ">
            <div className="mb-3 flex items-baseline justify-between"><h2 className="text-base font-semibold text-slate-800">จำนวนแผนแยกตามสถานะ</h2><span className="text-sm text-slate-600">ทั้งหมด {summary.totalPlans} แผน</span></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {STATUS_META.map(([status, label, tone, Icon]) => {
                const count = summary.statusCounts[status] ?? 0;
                const pct = summary.totalPlans > 0 ? Math.round((count / summary.totalPlans) * 100) : 0;
                return (
                  <div key={status} className={`rounded-2xl border p-4 shadow-2xs ${tone}`}>
                    <div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-slate-600">{label}</span><span className="ico rounded-lg p-1.5"><Icon className="h-4 w-4" aria-hidden="true" /></span></div>
                    <div className="mt-2 flex items-baseline justify-between"><span className="text-2xl font-bold tabular-nums">{count}</span><span className="text-xs text-slate-400">{pct}%</span></div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"><div className="bar h-full rounded-full transition-all" style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </section>
          <section aria-label="รายการแผนเกินกำหนด">
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-base font-semibold text-slate-800"><AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden="true" />รายการค้างหรือเกินกำหนด</h2><span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">{summary.overdueCount} รายการ</span></div>
            {summary.overduePlans.length === 0 ? <p className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">ไม่มีรายการแผนที่เกินกำหนดในขณะนี้</p> : (
              <>
                <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs md:block">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600"><tr><th className="px-4 py-3">นักศึกษา</th><th className="px-4 py-3">สถานะ</th><th className="px-4 py-3">สถานประกอบการ / รอบ</th><th className="px-4 py-3">กำหนดส่ง / ความคืบหน้า</th><th className="px-4 py-3 text-right">ดูรายละเอียด</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.overduePlans.map((p) => { const late = NOT_SUBMITTED.has(p.status); return (
                        <tr key={p.plan_id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">{p.student_id} {p.first_name} {p.last_name}</td>
                          <td className="px-4 py-3 text-slate-700">{STATUS_LABEL[p.status] ?? p.status}</td>
                          <td className="px-4 py-3 text-slate-600">{p.company_short_name || p.company_name || '-'} ({p.period_name || '-'})</td>
                          <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${late ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>{late ? <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" /> : <Clock className="h-3.5 w-3.5" aria-hidden="true" />}{formatDeadlineDate(p.submission_deadline)} · {deadlineNote(p.status, p.days_overdue)}</span></td>
                          <td className="px-4 py-3 text-right">{canOpenPlan ? <button type="button" onClick={() => onOpenPlan(p.plan_id)} className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline">เปิดดูแผน #{p.plan_id}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></button> : <span className="text-xs text-slate-400">เฉพาะ STAFF</span>}</td>
                        </tr>
                      ); })}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-3 md:hidden">
                  {summary.overduePlans.map((p) => { const late = NOT_SUBMITTED.has(p.status); return (
                    <div key={p.plan_id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                      <div className="flex items-start justify-between gap-2"><div className="font-medium text-slate-900">{p.student_id} {p.first_name} {p.last_name}</div><span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${late ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>{late ? <AlertCircle className="h-3 w-3" aria-hidden="true" /> : <Clock className="h-3 w-3" aria-hidden="true" />}{deadlineNote(p.status, p.days_overdue)}</span></div>
                      <div className="mt-1 text-xs text-slate-600">{STATUS_LABEL[p.status] ?? p.status} · {p.company_short_name || p.company_name || '-'} ({p.period_name || '-'})</div>
                      <div className="mt-1 text-xs text-slate-500">กำหนดส่ง: {formatDeadlineDate(p.submission_deadline)}</div>
                      {canOpenPlan && <button type="button" onClick={() => onOpenPlan(p.plan_id)} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">เปิดดูแผน #{p.plan_id}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></button>}
                    </div>
                  ); })}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
