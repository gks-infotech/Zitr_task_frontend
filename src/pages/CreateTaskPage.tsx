import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TaskModal } from '../components/TaskModal';

/**
 * Full-page Create Task — same form as the former modal, shown in the main layout.
 */
const CreateTaskPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId') || undefined;
  const stageInstanceId = searchParams.get('stageInstanceId') || undefined;

  const goBackToTasks = () => {
    navigate('/tasks');
  };

  return (
    <div className="animate-fade-in" style={{ width: '100%', minWidth: 0 }}>
      <TaskModal
        isOpen
        asPage
        projectId={projectId}
        stageInstanceId={stageInstanceId}
        onClose={goBackToTasks}
        onSuccess={goBackToTasks}
      />
    </div>
  );
};

export default CreateTaskPage;
