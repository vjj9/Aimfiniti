import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Compass,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { TodoItem, TodoPriority } from '../types/goals';
import { PILLAR_COLOR_PALETTE } from '../data/seedData';
import { getPriorityLabel, useGoalStore } from '../store/useGoalStore';
import { formatShortDate, formatTime12h, getRecurrenceLabel, getTodayKey } from '../utils/dates';

interface TasksViewProps {
  onOpenNewTodo: (presetDate?: string, presetListId?: string) => void;
  onEditTodo: (todo: TodoItem) => void;
  onPromoteTodoToGoal: (todo: TodoItem) => void;
}

type SmartFilter = 'all' | 'today' | 'scheduled' | 'completed';

export const TasksView: React.FC<TasksViewProps> = ({
  onOpenNewTodo,
  onEditTodo,
  onPromoteTodoToGoal,
}) => {
  const {
    data,
    addTodo,
    toggleTodoCompletion,
    deleteTodo,
    addTodoList,
    deleteTodoList,
  } = useGoalStore();

  const todayKey = getTodayKey();

  const [selectedListFilter, setSelectedListFilter] = useState<string>('all'); // SmartFilter or listId
  const [priorityFilter, setPriorityFilter] = useState<'all' | TodoPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick inline add state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<TodoPriority>('normal');
  const [quickDueDate, setQuickDueDate] = useState<string>(todayKey);

  // New list creation inline state
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListColor, setNewListColor] = useState(PILLAR_COLOR_PALETTE[0].hex);

  const listMap = useMemo(
    () => new Map(data.todoLists.map((l) => [l.id, l])),
    [data.todoLists]
  );

  const smartCounts = useMemo(() => {
    const open = data.todos.filter((t) => !t.isCompleted);
    return {
      all: open.length,
      today: open.filter((t) => t.dueDate === todayKey).length,
      scheduled: open.filter((t) => Boolean(t.dueDate)).length,
      completed: data.todos.filter((t) => t.isCompleted).length,
    };
  }, [data.todos, todayKey]);

  const filteredTodos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const priorityRank = { high: 0, normal: 1, low: 2 };

    return data.todos
      .filter((t) => {
        if (selectedListFilter === 'all') {
          if (t.isCompleted) return false;
        } else if (selectedListFilter === 'today') {
          if (t.isCompleted || t.dueDate !== todayKey) return false;
        } else if (selectedListFilter === 'scheduled') {
          if (t.isCompleted || !t.dueDate) return false;
        } else if (selectedListFilter === 'completed') {
          if (!t.isCompleted) return false;
        } else {
          if (t.listId !== selectedListFilter) return false;
        }

        if (priorityFilter !== 'all' && t.priority !== priorityFilter) {
          return false;
        }

        if (q && !t.title.toLowerCase().includes(q) && !(t.notes || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
        if (priorityRank[a.priority] !== priorityRank[b.priority]) {
          return priorityRank[a.priority] - priorityRank[b.priority];
        }
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      });
  }, [data.todos, selectedListFilter, priorityFilter, searchQuery, todayKey]);

  const activeCustomList = data.todoLists.find((l) => l.id === selectedListFilter) || null;

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    addTodo({
      title: quickTitle.trim(),
      listId: activeCustomList?.id || data.todoLists[0]?.id,
      dueDate: quickDueDate || undefined,
      priority: quickPriority,
    });
    setQuickTitle('');
  };

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const created = addTodoList({ name: newListName.trim(), colorHex: newListColor });
    setNewListName('');
    setAddingList(false);
    setSelectedListFilter(created.id);
  };

  const currentHeading = (() => {
    if (selectedListFilter === 'all') return 'All open to-dos';
    if (selectedListFilter === 'today') return 'Due today';
    if (selectedListFilter === 'scheduled') return 'Scheduled to-dos';
    if (selectedListFilter === 'completed') return 'Completed to-dos';
    return activeCustomList?.name || 'Tasks';
  })();

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E8EE]">
        <div>
          <p className="text-xs font-medium text-[#5B6775] mb-1">
            Independent To-Do Lists · Kept separate from strategic goal roll-ups
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#17212B]">
            Tasks & Errands
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onOpenNewTodo(todayKey, activeCustomList?.id)}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#18222F] text-white text-sm font-medium hover:bg-[#243245] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus size={16} />
          <span>New To-Do</span>
        </button>
      </div>

      {/* 2-Column Layout: Lists Sidebar + Task Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
        {/* Left List Navigator */}
        <aside className="lg:col-span-3 space-y-5">
          {/* Smart Views */}
          <div className="rounded-2xl bg-white border border-[#E4E8EE] p-2.5 space-y-0.5">
            {(
              [
                { id: 'all', label: 'All open', count: smartCounts.all },
                { id: 'today', label: 'Due today', count: smartCounts.today },
                { id: 'scheduled', label: 'Scheduled', count: smartCounts.scheduled },
                { id: 'completed', label: 'Completed', count: smartCounts.completed },
              ] as Array<{ id: SmartFilter; label: string; count: number }>
            ).map((item) => {
              const isActive = selectedListFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedListFilter(item.id)}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-sm flex items-center justify-between transition-colors ${
                    isActive
                      ? 'bg-[#EEF3F7] text-[#17212B] font-medium'
                      : 'text-[#52606F] hover:bg-[#F6F8FA]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="text-xs font-mono tabular-nums text-[#73808E]">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Custom Lists */}
          <div className="rounded-2xl bg-white border border-[#E4E8EE] p-3">
            <div className="flex items-center justify-between px-1.5 pb-2">
              <h2 className="text-xs font-semibold text-[#5B6775]">Lists</h2>
              <button
                type="button"
                onClick={() => setAddingList((v) => !v)}
                aria-label="Create new list"
                className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-[#5B6775] hover:text-[#17212B] hover:bg-[#F2F5F8]"
              >
                {addingList ? <X size={14} /> : <Plus size={14} />}
              </button>
            </div>

            {addingList && (
              <form onSubmit={handleCreateList} className="mb-3 p-2.5 rounded-xl bg-[#F7F9FB] space-y-2">
                <input
                  type="text"
                  autoFocus
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="List name (e.g., Travel)"
                  className="w-full min-h-[36px] rounded-lg border border-[#D8DFE8] bg-white px-2.5 py-1.5 text-xs text-[#17212B] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {PILLAR_COLOR_PALETTE.slice(0, 5).map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        aria-label={swatch.name}
                        onClick={() => setNewListColor(swatch.hex)}
                        className={`w-5 h-5 rounded-full transition-transform ${
                          newListColor === swatch.hex ? 'ring-2 ring-offset-1 ring-[#18222F] scale-110' : ''
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={!newListName.trim()}
                    className="px-2.5 py-1 rounded-lg bg-[#18222F] text-white text-xs font-medium disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            <ul className="space-y-0.5">
              {data.todoLists.map((list) => {
                const isActive = selectedListFilter === list.id;
                const openCount = data.todos.filter(
                  (t) => t.listId === list.id && !t.isCompleted
                ).length;

                return (
                  <li key={list.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedListFilter(list.id)}
                      className={`flex-1 min-h-[40px] px-2.5 py-2 rounded-xl text-sm flex items-center justify-between gap-2 transition-colors ${
                        isActive
                          ? 'bg-[#EEF3F7] text-[#17212B] font-medium'
                          : 'text-[#52606F] hover:bg-[#F6F8FA]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: list.colorHex }}
                        />
                        <span className="truncate">{list.name}</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#73808E] shrink-0">
                        {openCount}
                      </span>
                    </button>
                    {data.todoLists.length > 1 && isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteTodoList(list.id);
                          setSelectedListFilter('all');
                        }}
                        aria-label={`Delete ${list.name} list`}
                        title="Delete list (moves tasks to Personal)"
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#B4434E]"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Right Main Task List */}
        <section className="lg:col-span-9 space-y-4">
          {/* Search & Priority Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A96A4]"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search errands and to-dos…"
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl bg-white border border-[#E4E8EE] text-sm text-[#17212B] placeholder:text-[#94A0AD] focus:outline-none focus:ring-2 focus:ring-[#2F5E7A]/30"
              />
            </div>

            <div
              className="inline-flex items-center p-1 bg-[#ECEFF3] rounded-xl self-start sm:self-auto shrink-0"
              role="group"
              aria-label="Filter by priority"
            >
              {(['all', 'high', 'normal', 'low'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriorityFilter(p)}
                  className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    priorityFilter === p
                      ? 'bg-white text-[#17212B] shadow-2xs'
                      : 'text-[#5B6775] hover:text-[#17212B]'
                  }`}
                >
                  {p === 'all' ? 'All' : p === 'high' ? 'High' : p === 'normal' ? 'Normal' : 'Low'}
                </button>
              ))}
            </div>
          </div>

          {/* Inline Quick-Add Bar */}
          {selectedListFilter !== 'completed' && (
            <form
              onSubmit={handleQuickAdd}
              className="rounded-2xl bg-white border border-[#E4E8EE] p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5"
            >
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={`Add a task to ${activeCustomList?.name || 'Personal'}…`}
                className="flex-1 min-h-[40px] px-2 text-sm text-[#17212B] placeholder:text-[#94A0AD] focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  type="date"
                  aria-label="Due date"
                  value={quickDueDate}
                  onChange={(e) => setQuickDueDate(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[#DCE2EA] px-2.5 py-1 text-xs font-mono tabular-nums text-[#354250]"
                />
                <select
                  aria-label="Priority"
                  value={quickPriority}
                  onChange={(e) => setQuickPriority(e.target.value as TodoPriority)}
                  className="min-h-[38px] rounded-lg border border-[#DCE2EA] px-2.5 py-1 text-xs text-[#354250] bg-white"
                >
                  <option value="high">High priority</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low priority</option>
                </select>
                <button
                  type="submit"
                  disabled={!quickTitle.trim()}
                  className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#18222F] text-white text-xs font-medium hover:bg-[#253447] disabled:opacity-40 whitespace-nowrap"
                >
                  Add Task
                </button>
              </div>
            </form>
          )}

          {/* Task List Container */}
          <div className="rounded-2xl bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EFF2F6] flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#17212B]">{currentHeading}</h2>
              <span className="text-xs font-mono tabular-nums text-[#6B7785]">
                {filteredTodos.length} item{filteredTodos.length === 1 ? '' : 's'}
              </span>
            </div>

            {filteredTodos.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#17212B]">No tasks match this view</p>
                <p className="text-xs text-[#647281] mt-1">
                  Use Tasks for everyday errands that don&apos;t need to attach to a long-term
                  goal.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F1F4F8]">
                {filteredTodos.map((todo) => {
                  const list = listMap.get(todo.listId);
                  return (
                    <li
                      key={todo.id}
                      className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-[#FAFBFD] transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        {/* Square Checkbox */}
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={todo.isCompleted}
                          aria-label={`Toggle "${todo.title}"`}
                          onClick={() => toggleTodoCompletion(todo.id)}
                          className="min-w-[40px] min-h-[40px] -ml-2 -mt-1.5 flex items-center justify-center rounded-lg shrink-0"
                        >
                          <span
                            className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center transition-colors ${
                              todo.isCompleted
                                ? 'bg-[#18222F] border-[#18222F] text-white'
                                : 'border-[#8A96A4] bg-white hover:border-[#18222F]'
                            }`}
                          >
                            {todo.isCompleted && <Check size={12} strokeWidth={2.75} />}
                          </span>
                        </button>

                        <div className="min-w-0 flex-1 pt-0.5">
                          <p
                            className={`text-[15px] leading-snug ${
                              todo.isCompleted
                                ? 'line-through text-[#8D99A6]'
                                : 'text-[#17212B] font-medium'
                            }`}
                          >
                            {todo.title}
                          </p>
                          <p className="text-xs text-[#6B7785] mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span
                              className="font-medium"
                              style={{ color: list?.colorHex || '#52606F' }}
                            >
                              {list?.name || 'Personal'}
                            </span>
                            {todo.dueDate && (
                              <>
                                <span aria-hidden="true" className="text-[#BCC5D0]">
                                  ·
                                </span>
                                <span className="font-mono tabular-nums">
                                  {todo.dueDate === todayKey
                                    ? 'Today'
                                    : formatShortDate(todo.dueDate)}
                                </span>
                              </>
                            )}
                            {todo.scheduledTime && (
                              <>
                                <span aria-hidden="true" className="text-[#BCC5D0]">
                                  ·
                                </span>
                                <span className="font-mono tabular-nums">
                                  {formatTime12h(todo.scheduledTime)}
                                </span>
                              </>
                            )}
                            {todo.priority !== 'normal' && (
                              <>
                                <span aria-hidden="true" className="text-[#BCC5D0]">
                                  ·
                                </span>
                                <span
                                  className={
                                    todo.priority === 'high' ? 'text-[#A65338] font-medium' : ''
                                  }
                                >
                                  {getPriorityLabel(todo.priority)}
                                </span>
                              </>
                            )}
                            {todo.recurrence && todo.recurrence !== 'none' && (
                              <>
                                <span aria-hidden="true" className="text-[#BCC5D0]">
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#2F5E7A]">
                                  <Repeat size={11} />
                                  <span>{getRecurrenceLabel(todo.recurrence)}</span>
                                </span>
                              </>
                            )}
                            {todo.reminderMinutesBefore !== undefined && (
                              <>
                                <span aria-hidden="true" className="text-[#BCC5D0]">
                                  ·
                                </span>
                                <Bell size={11} className="inline text-[#647281]" />
                              </>
                            )}
                          </p>
                          {todo.notes && (
                            <p className="text-xs text-[#6D7A88] mt-1 line-clamp-2">{todo.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {!todo.isCompleted && (
                          <button
                            type="button"
                            onClick={() => onPromoteTodoToGoal(todo)}
                            title="Link to a Weekly Goal instead"
                            aria-label={`Promote "${todo.title}" to aligned goal`}
                            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#2F5E7A] hover:bg-[#EDF3F7]"
                          >
                            <Compass size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditTodo(todo)}
                          aria-label={`Edit "${todo.title}"`}
                          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#17212B] hover:bg-[#EFF2F6]"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTodo(todo.id)}
                          aria-label={`Delete "${todo.title}"`}
                          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#94A0AD] hover:text-[#B4434E] hover:bg-[#FBF1F2]"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
