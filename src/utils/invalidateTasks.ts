import { QueryClient } from '@tanstack/react-query';

/**
 * Centrally invalidates all task, project, and stage caches across the application
 * so that when a task's progress, status, or details are updated from any view
 * (modal, task details page, subtask view, etc.), returning to the project task
 * list/table or dashboard immediately reflects the updated state without a manual page refresh.
 */
export function invalidateAllTaskQueries(
  queryClient: QueryClient,
  options?: { projectId?: string; taskId?: string; subtaskId?: string }
) {
  // Project-specific and stage task caches
  queryClient.invalidateQueries({ queryKey: ['project_stage_tasks'] });
  queryClient.invalidateQueries({ queryKey: ['project_tasks'] });
  queryClient.invalidateQueries({ queryKey: ['project_subtasks'] });
  queryClient.invalidateQueries({ queryKey: ['project_task_stats'] });
  queryClient.invalidateQueries({ queryKey: ['project_subtask_stats'] });
  // Force active KPI widgets on Project Details to refetch immediately
  void queryClient.refetchQueries({ queryKey: ['project_task_stats'], type: 'active' });
  void queryClient.refetchQueries({ queryKey: ['project_subtask_stats'], type: 'active' });
  queryClient.invalidateQueries({ queryKey: ['project_task_progress_preview'] });
  queryClient.invalidateQueries({ queryKey: ['project_upcoming_deadlines'] });
  queryClient.invalidateQueries({ queryKey: ['project_activity_overview'] });
  queryClient.invalidateQueries({ queryKey: ['project_activity'] });
  queryClient.invalidateQueries({ queryKey: ['project_tasks_search_count'] });
  queryClient.invalidateQueries({ queryKey: ['project'] });
  queryClient.invalidateQueries({ queryKey: ['projects'] });

  // Global task and subtask caches
  queryClient.invalidateQueries({ queryKey: ['tasks'] });
  queryClient.invalidateQueries({ queryKey: ['subtasks'] });

  // Dashboard caches
  queryClient.invalidateQueries({ queryKey: ['dashboard_all_tasks'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard_my_tasks'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard_my_subtasks'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard_summary'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard_projects'] });
  queryClient.invalidateQueries({ queryKey: ['employee_perf_summary'] });
  queryClient.invalidateQueries({ queryKey: ['time-logs'] });
  queryClient.invalidateQueries({ queryKey: ['mgr_time_today'] });
  queryClient.invalidateQueries({ queryKey: ['employee_time_summary'] });
  queryClient.invalidateQueries({ queryKey: ['project_time_overview'] });

  if (options?.taskId) {
    queryClient.invalidateQueries({ queryKey: ['task', options.taskId] });
  }
  if (options?.subtaskId) {
    queryClient.invalidateQueries({ queryKey: ['subtask', options.subtaskId] });
  }
  if (options?.projectId) {
    queryClient.invalidateQueries({ queryKey: ['project', options.projectId] });
  }
}
