import React, { useState } from 'react';
import {
  FileText, Filter, FileSpreadsheet, BarChart2, Users, Clock,
  TrendingUp, AlertTriangle, RefreshCw, X, XCircle, Eye,
  CheckCircle, Calendar, Activity, ChevronRight, ExternalLink
} from 'lucide-react';
import { api } from '../lib/api';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useUsersQuery } from '../hooks/useUsersQuery';
import { useOrgFormatters } from '../hooks/useOrgFormatters';
import { formatCurrency as formatCurrencyUtil } from '../utils/orgFormat';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
interface ReportConfig {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  endpoint: string;
  category: string;
  adminOnly?: boolean;
  color: string;
  columns: { key: string; label: string }[];
}

interface FilterState {
  preset: string;
  date_from: string;
  date_to: string;
  project: string;
  employee: string;
  department: string;
}

// â”€â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const PRESET_RANGES = [
  { value: '', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'custom', label: 'Custom Range' },
];

const REPORT_CATEGORIES = ['All', 'Projects', 'Tasks', 'Time', 'Team', 'Stages', 'Quality', 'Follow-ups', 'Audit'];

const REPORTS: ReportConfig[] = [
  {
    id: 'project-health',
    title: 'Project Health Summary',
    description: 'Overview of all active projects, completion percentages, health status, and days variance. Click any project to view single project summary.',
    icon: <BarChart2 size={22} />,
    endpoint: '/reports/v1/reports/project-health/',
    category: 'Projects',
    color: '#10B981',
    columns: [
      { key: 'name', label: 'Project' },
      { key: 'code', label: 'Code' },
      { key: 'client', label: 'Client' },
      { key: 'status', label: 'Status' },
      { key: 'owner', label: 'Owner' },
      { key: 'completion_percentage', label: 'Completion %' },
      { key: 'planned_end', label: 'Planned End' },
      { key: 'days_variance', label: 'Days Variance' },
      { key: 'total_tasks', label: 'Total Tasks' },
      { key: 'overdue_tasks', label: 'Overdue' },
      { key: 'health', label: 'Health' },
    ],
  },
  {
    id: 'revenue-projection',
    title: 'Revenue Projection',
    description: 'Financial summary — project value vs actual time invested. Admin & Manager only.',
    icon: <TrendingUp size={22} />,
    endpoint: '/reports/v1/reports/revenue-projection/',
    category: 'Projects',
    adminOnly: true,
    color: '#8B5CF6',
    columns: [
      { key: 'name', label: 'Project' },
      { key: 'code', label: 'Code' },
      { key: 'client', label: 'Client' },
      { key: 'status', label: 'Status' },
      { key: 'estimated_revenue', label: 'Est. Revenue' },
      { key: 'total_actual_hours', label: 'Actual Hours' },
      { key: 'estimated_hours', label: 'Est. Hours' },
      { key: 'completion_percentage', label: 'Completion %' },
      { key: 'planned_end', label: 'Planned End' },
    ],
  },
  {
    id: 'overdue-tasks',
    title: 'Overdue Tasks Report',
    description: 'All tasks past their deadline grouped by project with assignee and days overdue.',
    icon: <AlertTriangle size={22} />,
    endpoint: '/reports/v1/reports/overdue-tasks/',
    category: 'Tasks',
    color: '#EF4444',
    columns: [
      { key: 'task_code', label: 'Code' },
      { key: 'title', label: 'Task' },
      { key: 'project', label: 'Project' },
      { key: 'stage', label: 'Stage' },
      { key: 'assignee', label: 'Assignee' },
      { key: 'department', label: 'Department' },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status' },
      { key: 'due_date', label: 'Due Date' },
      { key: 'days_overdue', label: 'Days Overdue' },
      { key: 'reschedule_count', label: 'Reschedules' },
    ],
  },
  {
    id: 'task-completion',
    title: 'Task Completion Report',
    description: 'Tasks completed in date range — filterable by project, department, employee, and priority.',
    icon: <CheckCircle size={22} />,
    endpoint: '/reports/v1/reports/task-completion/',
    category: 'Tasks',
    color: '#10B981',
    columns: [
      { key: 'task_code', label: 'Code' },
      { key: 'title', label: 'Task' },
      { key: 'project', label: 'Project' },
      { key: 'assignee', label: 'Assignee' },
      { key: 'priority', label: 'Priority' },
      { key: 'due_date', label: 'Due Date' },
      { key: 'completion_date', label: 'Completed On' },
      { key: 'duration_days', label: 'Duration (Days)' },
      { key: 'on_time', label: 'On Time?' },
      { key: 'revision_count', label: 'Revisions' },
      { key: 'total_actual_hours', label: 'Hours Spent' },
    ],
  },
  {
    id: 'rescheduled-tasks',
    title: 'Rescheduled Tasks Report',
    description: 'Tasks where due date was changed — reschedule count, original vs new date, and reasons.',
    icon: <RefreshCw size={22} />,
    endpoint: '/reports/v1/reports/rescheduled-tasks/',
    category: 'Tasks',
    color: '#F59E0B',
    columns: [
      { key: 'task_code', label: 'Code' },
      { key: 'title', label: 'Task' },
      { key: 'project', label: 'Project' },
      { key: 'assignee', label: 'Assignee' },
      { key: 'original_due_date', label: 'Original Due' },
      { key: 'rescheduled_to', label: 'Rescheduled To' },
      { key: 'reschedule_count', label: '# Reschedules' },
      { key: 'reschedule_comment', label: 'Last Reason' },
      { key: 'status', label: 'Status' },
    ],
  },
  {
    id: 'time-tracking',
    title: 'Time Tracking Export',
    description: 'Aggregated time logs across all projects broken into Task Time, Revision Time, and Follow-up Time.',
    icon: <Clock size={22} />,
    endpoint: '/reports/v1/reports/time-tracking/',
    category: 'Time',
    color: '#3B82F6',
    columns: [
      { key: 'date_of_work', label: 'Date' },
      { key: 'employee', label: 'Employee' },
      { key: 'department', label: 'Department' },
      { key: 'project', label: 'Project' },
      { key: 'stage', label: 'Stage' },
      { key: 'hours_spent', label: 'Hours' },
      { key: 'category', label: 'Category' },
      { key: 'task_status_at_log', label: 'Task Status' },
      { key: 'notes', label: 'Notes' },
    ],
  },
  {
    id: 'team-workload',
    title: 'Team Workload & Capacity',
    description: 'Detailed breakdown of task counts and hours per team member with completion rates.',
    icon: <Users size={22} />,
    endpoint: '/reports/v1/reports/team-workload/',
    category: 'Team',
    color: '#06B6D4',
    columns: [
      { key: 'name', label: 'Employee' },
      { key: 'department', label: 'Department' },
      { key: 'role', label: 'Role' },
      { key: 'total_assigned', label: 'Assigned' },
      { key: 'completed', label: 'Completed' },
      { key: 'in_progress', label: 'In Progress' },
      { key: 'overdue', label: 'Overdue' },
      { key: 'on_hold', label: 'On Hold' },
      { key: 'total_actual_hours', label: 'Actual Hours' },
      { key: 'completion_rate', label: 'Completion %' },
    ],
  },
  {
    id: 'employee-productivity',
    title: 'Employee Productivity Report',
    description: 'Tasks completed vs assigned per employee — on-time rate, revision frequency, and hours logged.',
    icon: <Activity size={22} />,
    endpoint: '/reports/v1/reports/employee-productivity/',
    category: 'Team',
    color: '#EC4899',
    columns: [
      { key: 'name', label: 'Employee' },
      { key: 'department', label: 'Department' },
      { key: 'total_assigned', label: 'Assigned' },
      { key: 'completed', label: 'Completed' },
      { key: 'on_time', label: 'On Time' },
      { key: 'productivity_rate', label: 'Productivity %' },
      { key: 'on_time_rate', label: 'On Time %' },
      { key: 'avg_revisions', label: 'Avg Revisions' },
      { key: 'total_actual_hours', label: 'Hours' },
    ],
  },
  {
    id: 'stage-performance',
    title: 'Stage Performance Report',
    description: 'Average time per stage across projects — identifies bottleneck stages and workflow efficiency.',
    icon: <FileText size={22} />,
    endpoint: '/reports/v1/reports/stage-performance/',
    category: 'Stages',
    color: '#F97316',
    columns: [
      { key: 'stage_name', label: 'Stage' },
      { key: 'project', label: 'Project' },
      { key: 'status', label: 'Status' },
      { key: 'planned_duration_days', label: 'Planned Days' },
      { key: 'actual_duration_days', label: 'Actual Days' },
      { key: 'variance_days', label: 'Variance' },
      { key: 'completion_percentage', label: 'Completion %' },
      { key: 'total_tasks', label: 'Total Tasks' },
      { key: 'completed_tasks', label: 'Completed' },
      { key: 'total_actual_hours', label: 'Actual Hours' },
    ],
  },
  {
    id: 'followup-summary',
    title: 'Follow-up Summary Report',
    description: 'All follow-ups grouped by status, linked object, assignee, priority, and total logged hours.',
    icon: <Clock size={22} />,
    endpoint: '/reports/v1/reports/followup-summary/',
    category: 'Follow-ups',
    color: '#8B5CF6',
    columns: [
      { key: 'follow_up_code', label: 'Code' },
      { key: 'title', label: 'Follow-up Title' },
      { key: 'linked_object_type', label: 'Linked Object' },
      { key: 'assignee', label: 'Assignee' },
      { key: 'department', label: 'Department' },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status' },
      { key: 'due_date', label: 'Due Date' },
      { key: 'reschedule_count', label: 'Reschedules' },
      { key: 'total_actual_hours', label: 'Actual Hours' },
    ],
  },
  {
    id: 'review-turnaround',
    title: 'Review Turnaround & Quality Report',
    description: 'Review turnaround times, outcome breakdown (approved/rejected), quality scores, and round counts.',
    icon: <CheckCircle size={22} />,
    endpoint: '/reports/v1/reports/review-turnaround/',
    category: 'Quality',
    color: '#10B981',
    columns: [
      { key: 'review_code', label: 'Review Code' },
      { key: 'task_code', label: 'Task Code' },
      { key: 'task_title', label: 'Task' },
      { key: 'reviewer', label: 'Reviewer' },
      { key: 'submitted_by', label: 'Submitted By' },
      { key: 'status', label: 'Status' },
      { key: 'outcome', label: 'Outcome' },
      { key: 'round_number', label: 'Round #' },
      { key: 'turnaround_hours', label: 'Turnaround (Hrs)' },
      { key: 'quality_score', label: 'Quality Score' },
    ],
  },
  {
    id: 'audit-trail',
    title: 'System Audit Trail Report',
    description: 'Complete immutable record of all user actions, system modifications, and IP logs. Admin & Manager only.',
    icon: <Activity size={22} />,
    endpoint: '/reports/v1/reports/audit-trail/',
    category: 'Audit',
    adminOnly: true,
    color: '#64748B',
    columns: [
      { key: 'actor_name', label: 'User' },
      { key: 'action', label: 'Action' },
      { key: 'object_type', label: 'Object Type' },
      { key: 'object_repr', label: 'Object Description' },
      { key: 'field_changed', label: 'Field Changed' },
      { key: 'ip_address', label: 'IP Address' },
      { key: 'created_at', label: 'Timestamp' },
    ],
  },
];

// â”€â”€â”€ PDF Export Helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const exportToPDF = (
  reportTitle: string,
  columns: { key: string; label: string }[],
  data: any[],
  formatCurrencyFn: (amount: unknown) => string = formatCurrencyUtil,
) => {
  try {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

    // Header bar
    doc.setFillColor(16, 185, 129);
    doc.rect(0, 0, doc.internal.pageSize.width, 45, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text('Zitr Task — Business Intelligence Report', 30, 28);

    // Title & Subtitle
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(reportTitle, 30, 68);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Generated on: ${new Date().toLocaleString()}   |   Total Records: ${data.length}`, 30, 84);

    const head = [columns.map(c => c.label)];
    const body = data.map(row =>
      columns.map(c => {
        const val = row[c.key];
        if (val === null || val === undefined || val === '') return '—';
        if (typeof val === 'boolean') return val ? 'Yes' : 'No';
        if (c.key === 'estimated_revenue') return formatCurrencyFn(val);
        if (['completion_percentage', 'productivity_rate', 'on_time_rate'].includes(c.key))
          return `${Number(val).toFixed(1)}%`;
        return String(val);
      })
    );

    autoTable(doc, {
      startY: 95,
      head: head,
      body: body,
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      margin: { left: 30, right: 30 },
    });

    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(140);
      doc.text(`Page ${i} of ${pageCount}`, doc.internal.pageSize.width - 70, doc.internal.pageSize.height - 15);
    }

    doc.save(`${reportTitle.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().substring(0, 10)}.pdf`);
    toast.success('PDF report exported successfully!');
  } catch (err) {
    console.error('PDF export error:', err);
    toast.error('Failed to export PDF');
  }
};

const exportProjectSummaryPDF = (data: any) => {
  try {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const p = data.project;
    const m = data.metrics;

    doc.setFillColor(16, 185, 129);
    doc.rect(0, 0, doc.internal.pageSize.width, 45, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text('Zitr Task — Single Project Health Summary', 30, 28);

    doc.setFontSize(15);
    doc.setTextColor(15, 23, 42);
    doc.text(`${p.name} (${p.code})`, 30, 72);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Client: ${p.client || 'N/A'}   |   Owner: ${p.owner || 'N/A'}   |   Status: ${p.status}   |   Health: ${p.health}`, 30, 88);

    autoTable(doc, {
      startY: 100,
      head: [['Total Tasks', 'Completed', 'In Progress', 'Overdue', 'Hours Logged', 'Completion %']],
      body: [[
        String(m.total_tasks),
        String(m.completed_tasks),
        String(m.in_progress_tasks),
        String(m.overdue_tasks),
        `${m.total_actual_hours.toFixed(1)}h / ${m.estimated_hours.toFixed(1)}h`,
        `${p.completion_percentage.toFixed(1)}%`
      ]],
      styles: { fontSize: 8.5, halign: 'center', cellPadding: 6 },
      headStyles: { fillColor: [243, 244, 246], textColor: [15, 23, 42], fontStyle: 'bold' }
    });

    let currentY = (doc as any).lastAutoTable.finalY + 20;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Stage Breakdown', 30, currentY);

    const stageCols = ['#', 'Stage Name', 'Status', 'Completion %', 'Planned Days', 'Actual Days', 'Tasks'];
    const stageRows = (data.stages || []).map((s: any) => [
      String(s.order),
      s.name,
      s.status,
      `${s.completion_percentage.toFixed(1)}%`,
      s.planned_duration_days !== null ? `${s.planned_duration_days}d` : '—',
      s.actual_duration_days !== null ? `${s.actual_duration_days}d` : '—',
      `${s.completed_tasks}/${s.total_tasks}`
    ]);

    autoTable(doc, {
      startY: currentY + 8,
      head: [stageCols],
      body: stageRows,
      styles: { fontSize: 8, cellPadding: 5 },
      headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontStyle: 'bold' }
    });

    currentY = (doc as any).lastAutoTable.finalY + 20;
    if (data.tasks?.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('Recent Project Tasks', 30, currentY);

      const taskCols = ['Code', 'Task Title', 'Stage', 'Assignee', 'Status', 'Due Date'];
      const taskRows = data.tasks.map((t: any) => [
        t.task_code,
        t.title,
        t.stage,
        t.assignee,
        t.status,
        t.due_date || '—'
      ]);

      autoTable(doc, {
        startY: currentY + 8,
        head: [taskCols],
        body: taskRows,
        styles: { fontSize: 8, cellPadding: 5 },
        headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontStyle: 'bold' }
      });
    }

    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(140);
      doc.text(`Page ${i} of ${pageCount}`, doc.internal.pageSize.width - 70, doc.internal.pageSize.height - 15);
    }

    doc.save(`project_summary_${p.code}_${new Date().toISOString().substring(0, 10)}.pdf`);
    toast.success(`Exported PDF for ${p.name}`);
  } catch (err) {
    console.error('Project PDF export error:', err);
    toast.error('Failed to export Project Summary PDF');
  }
};

const exportToCSV = (reportTitle: string, columns: { key: string; label: string }[], data: any[]) => {
  try {
    if (!data || data.length === 0) {
      toast.error('No records available to export');
      return;
    }

    const headers = columns.map(c => `"${c.label.replace(/"/g, '""')}"`).join(',');
    const rows = data.map(row =>
      columns.map(c => {
        const val = row[c.key];
        if (val === null || val === undefined || val === '') return '""';
        if (typeof val === 'boolean') return val ? '"Yes"' : '"No"';
        const strVal = String(val).replace(/"/g, '""');
        return `"${strVal}"`;
      }).join(',')
    );

    const csvContent = [headers, ...rows].join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportTitle.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().substring(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('CSV exported successfully');
  } catch (err) {
    console.error('CSV export error:', err);
    toast.error('Failed to export CSV');
  }
};

// â”€â”€â”€ Helper UI Components â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const Badge = ({ value }: { value: any }) => {
  const colors: Record<string, { bg: string; color: string }> = {
    'On Track': { bg: '#ECFDF5', color: '#065F46' },
    'At Risk': { bg: '#FEF3C7', color: '#92400E' },
    'Delayed': { bg: '#FEF2F2', color: '#991B1B' },
    'Cancelled/Archived': { bg: '#F1F5F9', color: '#64748B' },
    true: { bg: '#ECFDF5', color: '#065F46' },
    false: { bg: '#FEF2F2', color: '#991B1B' },
  };
  const style = colors[String(value)] || { bg: '#F1F5F9', color: '#334155' };
  return (
    <span style={{
      display: 'inline-block', padding: '2px 10px', borderRadius: 20,
      fontSize: 12, fontWeight: 600, background: style.bg, color: style.color,
    }}>
      {value === true ? 'Yes' : value === false ? 'No' : value}
    </span>
  );
};

const fmtCell = (col: string, value: any, formatCurrencyFn: (amount: unknown) => string = formatCurrencyUtil) => {
  if (value === null || value === undefined || value === '') return <span style={{ color: '#94A3B8' }}>—</span>;
  if (col === 'on_time') return <Badge value={value} />;
  if (col === 'health') return <Badge value={value} />;
  if (['completion_percentage', 'productivity_rate', 'on_time_rate', 'completion_rate'].includes(col))
    return `${Number(value).toFixed(1)}%`;
  if (col === 'days_variance') {
    const n = Number(value);
    if (n === 0) return <Badge value="On Time" />;
    if (n > 0) return <span style={{ color: '#EF4444', fontWeight: 600 }}>+{n}d</span>;
    return <span style={{ color: '#10B981', fontWeight: 600 }}>{n}d</span>;
  }
  if (['estimated_revenue'].includes(col)) return formatCurrencyFn(value);
  if (typeof value === 'boolean') return <Badge value={value} />;
  return String(value);
};

// â”€â”€â”€ Filter Bar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FilterBar = ({
  filters, setFilters, projects, users, departments, onClose
}: {
  filters: FilterState;
  setFilters: (f: FilterState) => void;
  projects: any[];
  users: any[];
  departments: any[];
  onClose: () => void;
}) => {
  const [local, setLocal] = useState<FilterState>(filters);

  const apply = () => {
    setFilters(local);
    onClose();
  };
  const reset = () => {
    const empty: FilterState = { preset: '', date_from: '', date_to: '', project: '', employee: '', department: '' };
    setLocal(empty);
    setFilters(empty);
    onClose();
  };

  return (
    <div style={{
      background: 'var(--color-surface)', border: '1px solid #E2E8F0', borderRadius: 14,
      padding: 24, marginBottom: 20, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16
    }}>
      {/* Date Preset */}
      <div>
        <label style={{ fontSize: 12, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 6 }}>Date Range</label>
        <select
          value={local.preset}
          onChange={e => setLocal({ ...local, preset: e.target.value })}
          style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 13 }}
        >
          {PRESET_RANGES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>

      {/* Custom Dates */}
      {local.preset === 'custom' && (
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 6 }}>From</label>
          <input type="date" value={local.date_from}
            onChange={e => setLocal({ ...local, date_from: e.target.value })}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 13 }} />
        </div>
      )}
      {local.preset === 'custom' && (
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 6 }}>To</label>
          <input type="date" value={local.date_to}
            onChange={e => setLocal({ ...local, date_to: e.target.value })}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 13 }} />
        </div>
      )}

      {/* Project */}
      <div>
        <label style={{ fontSize: 12, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 6 }}>Project</label>
        <select value={local.project} onChange={e => setLocal({ ...local, project: e.target.value })}
          style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 13 }}>
          <option value="">All Projects</option>
          {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {/* Employee */}
      <div>
        <label style={{ fontSize: 12, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 6 }}>Employee</label>
        <select value={local.employee} onChange={e => setLocal({ ...local, employee: e.target.value })}
          style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 13 }}>
          <option value="">All Employees</option>
          {users.map((u: any) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
        </select>
      </div>

      {/* Department */}
      <div>
        <label style={{ fontSize: 12, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 6 }}>Department</label>
        <select value={local.department} onChange={e => setLocal({ ...local, department: e.target.value })}
          style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 13 }}>
          <option value="">All Departments</option>
          {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, gridColumn: '1 / -1' }}>
        <button className="btn btn-primary" onClick={apply} style={{ padding: '8px 20px', fontSize: 13 }}>Apply Filters</button>
        <button className="btn btn-outline" onClick={reset} style={{ padding: '8px 20px', fontSize: 13 }}>Reset</button>
        <button onClick={onClose} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}>
          <X size={18} />
        </button>
      </div>
    </div>
  );
};

// â”€â”€â”€ Single Project Summary Modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const SingleProjectModal = ({ projectId, onClose }: { projectId: string; onClose: () => void }) => {
  const { formatCurrency } = useOrgFormatters();
  const { data, isLoading, error } = useQuery({
    queryKey: ['single-project-report', projectId],
    queryFn: async () => {
      const res = await api.get(`/reports/v1/reports/project-summary/${projectId}/`);
      return res.data;
    },
    enabled: Boolean(projectId),
  });

  const proj = data?.project;
  const metrics = data?.metrics;
  const stages = data?.stages || [];
  const tasks = data?.tasks || [];

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(15,23,42,0.6)', zIndex: 2200,
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      padding: '20px', overflowY: 'auto'
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: 'var(--color-surface)', borderRadius: 16, width: '100%',
        maxWidth: 1000, boxShadow: '0 25px 70px rgba(0,0,0,0.3)',
        display: 'flex', flexDirection: 'column', maxHeight: '92vh', overflowY: 'auto',
        border: '1px solid #E2E8F0'
      }}>
        {/* Modal Header */}
        <div style={{
          padding: '20px 24px', borderBottom: '1px solid #E2E8F0',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: '#FAFAFA', borderTopLeftRadius: 16, borderTopRightRadius: 16
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0F172A' }}>
                {isLoading ? 'Loading Project Details...' : proj?.name}
              </h2>
              {proj?.code && (
                <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 6, background: '#E2E8F0', fontWeight: 600 }}>
                  {proj.code}
                </span>
              )}
              {proj?.health && <Badge value={proj.health} />}
            </div>
            <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>
              Client: <strong>{proj?.client || 'N/A'}</strong> &nbsp;|&nbsp; Owner: <strong>{proj?.owner || 'N/A'}</strong>
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            {data && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => exportProjectSummaryPDF(data)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
              >
                <FileText size={14} /> Export Project PDF
              </button>
            )}
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}>
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        {isLoading ? (
          <div style={{ padding: 60, textAlign: 'center', color: '#64748B' }}>Loading single project report...</div>
        ) : error || !data ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#EF4444' }}>Failed to load project details.</div>
        ) : (
          <div style={{ padding: 24 }}>
            {/* KPI Cards */}
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 24
            }}>
              <div style={{ padding: 16, background: '#F8FAFC', borderRadius: 12, border: '1px solid #E2E8F0' }}>
                <span style={{ fontSize: 12, color: '#64748B', display: 'block', marginBottom: 4 }}>Completion Rate</span>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#10B981' }}>{proj.completion_percentage.toFixed(1)}%</div>
                <div style={{ width: '100%', height: 6, background: '#E2E8F0', borderRadius: 3, marginTop: 8, overflow: 'hidden' }}>
                  <div style={{ width: `${proj.completion_percentage}%`, height: '100%', background: '#10B981' }} />
                </div>
              </div>

              <div style={{ padding: 16, background: '#F8FAFC', borderRadius: 12, border: '1px solid #E2E8F0' }}>
                <span style={{ fontSize: 12, color: '#64748B', display: 'block', marginBottom: 4 }}>Total Tasks</span>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#0F172A' }}>{metrics.total_tasks}</div>
                <span style={{ fontSize: 11, color: '#64748B' }}>{metrics.completed_tasks} completed</span>
              </div>

              <div style={{ padding: 16, background: '#F8FAFC', borderRadius: 12, border: '1px solid #E2E8F0' }}>
                <span style={{ fontSize: 12, color: '#64748B', display: 'block', marginBottom: 4 }}>Overdue Tasks</span>
                <div style={{ fontSize: 20, fontWeight: 700, color: metrics.overdue_tasks > 0 ? '#EF4444' : '#10B981' }}>
                  {metrics.overdue_tasks}
                </div>
                <span style={{ fontSize: 11, color: '#64748B' }}>{metrics.in_progress_tasks} in progress</span>
              </div>

              <div style={{ padding: 16, background: '#F8FAFC', borderRadius: 12, border: '1px solid #E2E8F0' }}>
                <span style={{ fontSize: 12, color: '#64748B', display: 'block', marginBottom: 4 }}>Hours Logged</span>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#3B82F6' }}>
                  {metrics.total_actual_hours.toFixed(1)}h
                </div>
                <span style={{ fontSize: 11, color: '#64748B' }}>Est: {metrics.estimated_hours.toFixed(1)}h</span>
              </div>

              {proj.estimated_revenue !== undefined && (
                <div style={{ padding: 16, background: '#F8FAFC', borderRadius: 12, border: '1px solid #E2E8F0' }}>
                  <span style={{ fontSize: 12, color: '#64748B', display: 'block', marginBottom: 4 }}>Est Revenue</span>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#8B5CF6' }}>
                    {formatCurrency(proj.estimated_revenue)}
                  </div>
                  <span style={{ fontSize: 11, color: '#64748B' }}>Project value</span>
                </div>
              )}
            </div>

            {/* Stage Performance Breakdown */}
            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12 }}>Stage Breakdown</h3>
            {stages.length === 0 ? (
              <p style={{ color: '#94A3B8', fontSize: 13 }}>No stages defined for this project.</p>
            ) : (
              <div style={{ overflowX: 'auto', marginBottom: 24 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>#</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Stage</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Status</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Completion %</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Planned Days</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Actual Days</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Variance</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Tasks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stages.map((s: any) => (
                      <tr
                        key={s.id}
                        style={{
                          borderBottom: '1px solid #F1F5F9',
                          transition: 'background 0.15s ease',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#E6F6F3')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      >
                        <td style={{ padding: '8px 12px', fontWeight: 600 }}>{s.order}</td>
                        <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0F172A' }}>{s.name}</td>
                        <td style={{ padding: '8px 12px' }}>{s.status}</td>
                        <td style={{ padding: '8px 12px' }}>{s.completion_percentage.toFixed(1)}%</td>
                        <td style={{ padding: '8px 12px' }}>{s.planned_duration_days !== null ? `${s.planned_duration_days}d` : '—'}</td>
                        <td style={{ padding: '8px 12px' }}>{s.actual_duration_days !== null ? `${s.actual_duration_days}d` : '—'}</td>
                        <td style={{ padding: '8px 12px' }}>
                          {s.variance_days !== null ? (
                            s.variance_days > 0 ? (
                              <span style={{ color: '#EF4444', fontWeight: 600 }}>+{s.variance_days}d</span>
                            ) : (
                              <span style={{ color: '#10B981', fontWeight: 600 }}>{s.variance_days}d</span>
                            )
                          ) : '—'}
                        </td>
                        <td style={{ padding: '8px 12px' }}>{s.completed_tasks}/{s.total_tasks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Recent Tasks */}
            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12 }}>Project Tasks</h3>
            {tasks.length === 0 ? (
              <p style={{ color: '#94A3B8', fontSize: 13 }}>No tasks recorded for this project.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left' }}>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Code</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Title</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Stage</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Assignee</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Status</th>
                      <th style={{ padding: '8px 12px', fontSize: 11, color: '#64748B' }}>Due Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((t: any) => (
                      <tr
                        key={t.id}
                        style={{
                          borderBottom: '1px solid #F1F5F9',
                          transition: 'background 0.15s ease',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#E6F6F3')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      >
                        <td style={{ padding: '8px 12px', fontWeight: 600 }}>{t.task_code}</td>
                        <td style={{ padding: '8px 12px', color: '#0F172A' }}>{t.title}</td>
                        <td style={{ padding: '8px 12px' }}>{t.stage || '—'}</td>
                        <td style={{ padding: '8px 12px' }}>{t.assignee}</td>
                        <td style={{ padding: '8px 12px' }}>{t.status}</td>
                        <td style={{ padding: '8px 12px' }}>{t.due_date || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// â”€â”€â”€ Report Viewer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const ReportViewer = ({
  report, filters, onClose, onSelectProject
}: {
  report: ReportConfig;
  filters: FilterState;
  onClose: () => void;
  onSelectProject: (projectId: string) => void;
}) => {
  const { formatCurrency } = useOrgFormatters();
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  const buildParams = () => {
    const p: Record<string, string> = {};
    if (filters.preset && filters.preset !== 'custom') p.preset = filters.preset;
    if (filters.preset === 'custom') {
      if (filters.date_from) p.date_from = filters.date_from;
      if (filters.date_to) p.date_to = filters.date_to;
    }
    if (filters.project) p.project = filters.project;
    if (filters.employee) p.employee = filters.employee;
    if (filters.department) p.department = filters.department;
    return new URLSearchParams(p).toString();
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ['report', report.id, filters],
    queryFn: async () => {
      const qs = buildParams();
      const res = await api.get(`${report.endpoint}${qs ? '?' + qs : ''}`);
      return res.data;
    },
  });

  const rows = data?.data || [];
  const totalRows = data?.count || rows.length;
  const pagedRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(rows.length / PAGE_SIZE);

  const handleExportCSV = () => {
    exportToCSV(report.title, report.columns, rows);
  };

  const handleExportPDF = () => {
    exportToPDF(report.title, report.columns, rows, formatCurrency);
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(15,23,42,0.5)', zIndex: 2000,
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      padding: '20px', overflowY: 'auto'
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        background: 'var(--color-surface)', borderRadius: 16, width: '100%',
        maxWidth: 1200, boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
        display: 'flex', flexDirection: 'column', minHeight: '80vh', maxHeight: '95vh',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '20px 24px', borderBottom: '1px solid #E2E8F0',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: `${report.color}15`, display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: report.color
            }}>
              {report.icon}
            </div>
            <div>
              <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: '#0F172A' }}>{report.title}</h2>
              <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>
                {isLoading ? 'Loading...' : `${totalRows} records`}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              className="btn btn-primary btn-sm"
              onClick={handleExportPDF}
              disabled={isLoading || rows.length === 0}
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
            >
              <FileText size={14} /> Export PDF
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={handleExportCSV}
              disabled={isLoading || rows.length === 0}
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
            >
              <FileSpreadsheet size={14} /> Export CSV
            </button>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}>
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Summary Panels */}
        {report.id === 'time-tracking' && data?.summary_by_employee?.length > 0 && (
          <div style={{ padding: '16px 24px', borderBottom: '1px solid #F1F5F9', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {data.summary_by_employee.slice(0, 5).map((s: any) => (
              <div key={s.employee} style={{ padding: '10px 16px', background: '#F8FAFC', borderRadius: 10, minWidth: 150 }}>
                <div style={{ fontSize: 12, color: '#64748B', marginBottom: 2 }}>{s.employee}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>{s.total.toFixed(1)} hrs total</div>
                <div style={{ fontSize: 11, color: '#94A3B8' }}>
                  Task: {s.task_time.toFixed(1)}h / Rev: {s.revision_time.toFixed(1)}h
                </div>
              </div>
            ))}
          </div>
        )}

        {report.id === 'revenue-projection' && data?.total_estimated_revenue !== undefined && (
          <div style={{ padding: '12px 24px', borderBottom: '1px solid #F1F5F9', display: 'flex', gap: 24 }}>
            <div>
              <span style={{ fontSize: 12, color: '#64748B' }}>Total Estimated Revenue: </span>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#8B5CF6' }}>
                {formatCurrency(data.total_estimated_revenue)}
              </span>
            </div>
            <div>
              <span style={{ fontSize: 12, color: '#64748B' }}>Total Actual Hours: </span>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>
                {Number(data.total_actual_hours).toFixed(1)}h
              </span>
            </div>
          </div>
        )}

        {/* Table */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '0 24px 16px' }}>
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 60, color: '#64748B' }}>
              Loading report data...
            </div>
          ) : error ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#EF4444', fontSize: 14 }}>
              Failed to load report. Please check your filters and try again.
            </div>
          ) : rows.length === 0 ? (
            <div style={{ padding: 60, textAlign: 'center', color: '#94A3B8', fontSize: 14 }}>
              No data found for the selected filters.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginTop: 16 }}>
                <thead>
                  <tr>
                    {report.columns.map(col => (
                      <th key={col.key} style={{
                        padding: '10px 12px', textAlign: 'left',
                        fontSize: 11, fontWeight: 700, color: '#64748B',
                        background: '#F8FAFC', borderBottom: '1px solid #E2E8F0',
                        whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: '0.5px',
                      }}>
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((row: any, i: number) => {
                    const isProjectReportRow = report.category === 'Projects' || Boolean(row.id && row.name && row.code);
                    return (
                      <tr
                        key={row.id || i}
                        style={{
                          borderBottom: '1px solid #F1F5F9',
                          background: i % 2 === 0 ? 'transparent' : '#FAFAFA',
                          cursor: isProjectReportRow ? 'pointer' : 'default',
                          transition: 'background 0.15s ease',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#E6F6F3')}
                        onMouseLeave={e => (e.currentTarget.style.background = i % 2 === 0 ? 'transparent' : '#FAFAFA')}
                        onClick={() => {
                          if (isProjectReportRow && row.id) {
                            onSelectProject(row.id);
                          }
                        }}
                      >
                        {report.columns.map(col => (
                          <td key={col.key} style={{ padding: '10px 12px', color: '#334155', verticalAlign: 'middle' }}>
                            {col.key === 'name' && isProjectReportRow ? (
                              <span style={{ color: '#10B981', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                {row[col.key]} <ExternalLink size={12} />
                              </span>
                            ) : (
                              fmtCell(col.key, row[col.key], formatCurrency)
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{
            padding: '12px 24px', borderTop: '1px solid #E2E8F0',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13
          }}>
            <span style={{ color: '#64748B' }}>
              Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, rows.length)} of {rows.length}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="btn btn-outline btn-sm"
                style={{ padding: '4px 12px', fontSize: 12 }}
              >
                Prev
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="btn btn-outline btn-sm"
                style={{ padding: '4px 12px', fontSize: 12 }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// â”€â”€â”€ Report Card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const ReportCard = ({
  report, filters, onView
}: {
  report: ReportConfig;
  filters: FilterState;
  onView: (r: ReportConfig) => void;
}) => {
  const { user } = useAuth();
  const isAdminOrManager = user?.role === 'admin' || user?.role === 'ceo' || user?.role === 'manager';

  if (report.adminOnly && !isAdminOrManager) return null;

  const buildParams = () => {
    const p: Record<string, string> = {};
    if (filters.preset && filters.preset !== 'custom') p.preset = filters.preset;
    if (filters.preset === 'custom') {
      if (filters.date_from) p.date_from = filters.date_from;
      if (filters.date_to) p.date_to = filters.date_to;
    }
    if (filters.project) p.project = filters.project;
    if (filters.employee) p.employee = filters.employee;
    if (filters.department) p.department = filters.department;
    return new URLSearchParams(p).toString();
  };

  const handleDirectExportPDF = async () => {
    try {
      const qs = buildParams();
      const res = await api.get(`${report.endpoint}${qs ? '?' + qs : ''}`);
      const rows = res.data?.data || [];
      exportToPDF(report.title, report.columns, rows);
    } catch {
      toast.error('Failed to export PDF report');
    }
  };

  const handleExportCSV = async () => {
    try {
      const qs = buildParams();
      const res = await api.get(`${report.endpoint}${qs ? '?' + qs : ''}`);
      const rows = res.data?.data || [];
      exportToCSV(report.title, report.columns, rows);
    } catch {
      toast.error('Failed to export CSV report');
    }
  };

  return (
    <div className="card" style={{
      display: 'flex', flexDirection: 'column', padding: 24,
      borderTop: `3px solid ${report.color}`, borderRadius: 14,
    }}>
      <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
        <div style={{
          width: 48, height: 48, borderRadius: 12,
          background: `${report.color}15`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: report.color, flexShrink: 0
        }}>
          {report.icon}
        </div>
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700, color: '#0F172A' }}>{report.title}</h3>
          <p style={{ margin: 0, fontSize: 12, color: '#64748B', lineHeight: 1.5 }}>{report.description}</p>
        </div>
        {report.adminOnly && (
          <span style={{
            fontSize: 10, fontWeight: 700, color: '#8B5CF6',
            background: '#F3E8FF', padding: '2px 8px', borderRadius: 10,
            height: 'fit-content', whiteSpace: 'nowrap'
          }}>
            Admin / Manager
          </span>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
        <button
          className="btn btn-primary btn-sm"
          style={{ flex: '1 1 120px', justifyContent: 'center', gap: 6, fontSize: 13 }}
          onClick={() => onView(report)}
        >
          <Eye size={14} /> View Report
        </button>
        <button
          className="btn btn-outline btn-sm"
          style={{ flex: '1 1 100px', justifyContent: 'center', gap: 6, fontSize: 13 }}
          onClick={handleDirectExportPDF}
        >
          <FileText size={14} /> Export PDF
        </button>
        <button
          className="btn btn-outline btn-sm"
          style={{ padding: '6px 10px', fontSize: 13 }}
          title="Export CSV"
          onClick={handleExportCSV}
        >
          <FileSpreadsheet size={14} />
        </button>
      </div>
    </div>
  );
};

// â”€â”€â”€ Main Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const ReportsPage: React.FC = () => {
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    preset: '', date_from: '', date_to: '', project: '', employee: '', department: ''
  });
  const [activeCategory, setActiveCategory] = useState('All');
  const [viewingReport, setViewingReport] = useState<ReportConfig | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const { data: projectsData } = useQuery({
    queryKey: ['projects-list-reports'],
    queryFn: async () => { const r = await api.get('/projects/v1/projects-options/'); return r.data; },
  });
  const { users: usersList } = useUsersQuery();
  const usersData = { results: usersList };
  const { data: deptsData } = useQuery({
    queryKey: ['depts-list-reports'],
    queryFn: async () => { const r = await api.get('/users/departments/'); return r.data; },
  });

  const projects = projectsData?.results || (Array.isArray(projectsData) ? projectsData : []);
  const users = usersData?.results || (Array.isArray(usersData) ? usersData : []);
  const departments = deptsData?.results || (Array.isArray(deptsData) ? deptsData : []);

  const filteredReports = REPORTS.filter(r =>
    activeCategory === 'All' || r.category === activeCategory
  );

  const activeFilterCount = [filters.preset, filters.project, filters.employee, filters.department]
    .filter(Boolean).length;

  const getProjectName = (id: string) => projects.find((p: any) => p.id === id)?.name || 'Selected Project';
  const getUserName = (id: string) => users.find((u: any) => u.id === id)?.full_name || 'Selected User';
  const getDeptName = (id: string) => departments.find((d: any) => d.id === id)?.name || 'Selected Department';

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Exports</h1>
          <p className="page-subtitle">Generate business intelligence reports and export data.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className={`btn ${showFilters ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setShowFilters(f => !f)}
            style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}
          >
            <Filter size={16} /> Filters
            {activeFilterCount > 0 && (
              <span style={{
                position: 'absolute', top: -6, right: -6,
                width: 18, height: 18, borderRadius: '50%',
                background: '#EF4444', color: '#fff',
                fontSize: 10, fontWeight: 700, display: 'flex',
                alignItems: 'center', justifyContent: 'center'
              }}>
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Active Filter Chips with instant removal */}
      {activeFilterCount > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
          {filters.preset && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              fontSize: 12, fontWeight: 600, color: '#3B82F6',
              background: '#EFF6FF', padding: '4px 10px', borderRadius: 20
            }}>
              <Calendar size={12} />
              {PRESET_RANGES.find(r => r.value === filters.preset)?.label || filters.preset}
              <button
                onClick={() => setFilters({ ...filters, preset: '', date_from: '', date_to: '' })}
                style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, color: '#3B82F6', display: 'flex' }}
                title="Remove date filter"
              >
                <X size={12} />
              </button>
            </span>
          )}

          {filters.project && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              fontSize: 12, fontWeight: 600, color: '#10B981',
              background: '#ECFDF5', padding: '4px 10px', borderRadius: 20
            }}>
              Project: {getProjectName(filters.project)}
              <button
                onClick={() => setFilters({ ...filters, project: '' })}
                style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, color: '#10B981', display: 'flex' }}
                title="Remove project filter"
              >
                <X size={12} />
              </button>
            </span>
          )}

          {filters.employee && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              fontSize: 12, fontWeight: 600, color: '#8B5CF6',
              background: '#F3E8FF', padding: '4px 10px', borderRadius: 20
            }}>
              Employee: {getUserName(filters.employee)}
              <button
                onClick={() => setFilters({ ...filters, employee: '' })}
                style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, color: '#8B5CF6', display: 'flex' }}
                title="Remove employee filter"
              >
                <X size={12} />
              </button>
            </span>
          )}

          {filters.department && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              fontSize: 12, fontWeight: 600, color: '#F59E0B',
              background: '#FFFBEB', padding: '4px 10px', borderRadius: 20
            }}>
              Department: {getDeptName(filters.department)}
              <button
                onClick={() => setFilters({ ...filters, department: '' })}
                style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, color: '#F59E0B', display: 'flex' }}
                title="Remove department filter"
              >
                <X size={12} />
              </button>
            </span>
          )}

          <button
            onClick={() => setFilters({ preset: '', date_from: '', date_to: '', project: '', employee: '', department: '' })}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600, color: '#dc2626', border: 'none', background: 'none', cursor: 'pointer', padding: '2px 6px', borderRadius: 6 }}
          >
            <XCircle size={14} /> Clear Filters
          </button>
        </div>
      )}

      {/* Filter Panel */}
      {showFilters && (
        <FilterBar
          filters={filters}
          setFilters={setFilters}
          projects={projects}
          users={users}
          departments={departments}
          onClose={() => setShowFilters(false)}
        />
      )}

      {/* Category Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {REPORT_CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            style={{
              padding: '6px 16px', borderRadius: 20, fontSize: 13, fontWeight: 600,
              border: '1px solid', cursor: 'pointer', transition: 'all 0.2s',
              background: activeCategory === cat ? '#10B981' : 'transparent',
              color: activeCategory === cat ? '#fff' : '#64748B',
              borderColor: activeCategory === cat ? '#10B981' : '#E2E8F0',
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Report Cards Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
        gap: 16
      }}>
        {filteredReports.map(report => (
          <ReportCard
            key={report.id}
            report={report}
            filters={filters}
            onView={setViewingReport}
          />
        ))}
      </div>

      {/* Report Viewer Modal */}
      {viewingReport && (
        <ReportViewer
          report={viewingReport}
          filters={filters}
          onClose={() => setViewingReport(null)}
          onSelectProject={(id) => setSelectedProjectId(id)}
        />
      )}

      {/* Single Project Detail Modal */}
      {selectedProjectId && (
        <SingleProjectModal
          projectId={selectedProjectId}
          onClose={() => setSelectedProjectId(null)}
        />
      )}
    </div>
  );
};

export default ReportsPage;
