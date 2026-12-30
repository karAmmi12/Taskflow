import { useTasks } from '../api/queries';
import Loaded from '../ui/Loaded';
import Page from '../ui/Page';
import TaskForm from './TaskForm';
import TaskList from './TaskList';

const TasksPage = () => (
  <Page title="Tâches">
    <div className="mb-10 mt-8"><TaskForm /></div>
    <Loaded query={useTasks()}>{(tasks) => <TaskList tasks={tasks} empty="Aucune tâche à faire." showApplication />}</Loaded>
  </Page>
);

export default TasksPage;
