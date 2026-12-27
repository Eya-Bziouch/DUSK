import { BookOpen, ChartColumn, ListTodo, NotebookText, Repeat, Settings } from 'lucide-react';
import type { Page } from '../state/app';

/** In the order of the navigation. */
export const PAGES: { id: Page; label: string; icon: typeof BookOpen; keys: string }[] = [
  { id: 'study', label: 'Study', icon: BookOpen, keys: 'Ctrl+1' },
  { id: 'tasks', label: 'Tasks', icon: ListTodo, keys: 'Ctrl+2' },
  { id: 'notes', label: 'Notes', icon: NotebookText, keys: 'Ctrl+3' },
  { id: 'analytics', label: 'Analytics', icon: ChartColumn, keys: 'Ctrl+4' },
  { id: 'habits', label: 'Habits', icon: Repeat, keys: 'Ctrl+5' },
  { id: 'settings', label: 'Settings', icon: Settings, keys: 'Ctrl+,' },
];
