import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, ListTodo, LoaderCircle, Pencil, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import TextField from '../components/common/TextField.jsx'
import useAuth from '../hooks/useAuth.js'
import listService from '../services/listService.js'

function ListDetailsPage() {
  const { listId } = useParams()
  const navigate = useNavigate()
  const { csrfToken } = useAuth()
  const [listInfo, setListInfo] = useState(null)
  const [listInfoStatus, setListInfoStatus] = useState('loading')
  const [listInfoError, setListInfoError] = useState('')
  const [tasks, setTasks] = useState([])
  const [status, setStatus] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [title, setTitle] = useState('')
  const [titleError, setTitleError] = useState('')
  const [createError, setCreateError] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [pendingTasks, setPendingTasks] = useState({})
  const [taskErrors, setTaskErrors] = useState({})
  const [editingTask, setEditingTask] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [editTitleError, setEditTitleError] = useState('')
  const [editError, setEditError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [deletingTask, setDeletingTask] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [isRenameListOpen, setIsRenameListOpen] = useState(false)
  const [listName, setListName] = useState('')
  const [listNameError, setListNameError] = useState('')
  const [renameListError, setRenameListError] = useState('')
  const [isRenamingList, setIsRenamingList] = useState(false)
  const [isDeleteListOpen, setIsDeleteListOpen] = useState(false)
  const [deleteListError, setDeleteListError] = useState('')
  const [isDeletingList, setIsDeletingList] = useState(false)
  const requestRef = useRef(null)
  const listRequestRef = useRef(null)
  const pendingTaskIdsRef = useRef(new Set())
  const isRenamingListRef = useRef(false)
  const isDeletingListRef = useRef(false)
  const editDialogRef = useRef(null)
  const deleteDialogRef = useRef(null)
  const renameListDialogRef = useRef(null)
  const deleteListDialogRef = useRef(null)

  const fetchListInfo = useCallback(async ({ showLoading = true } = {}) => {
    listRequestRef.current?.abort()
    const controller = new AbortController()
    listRequestRef.current = controller
    if (showLoading) setListInfoStatus('loading')
    setListInfoError('')

    try {
      const data = await listService.getList(listId, { signal: controller.signal })
      if (controller.signal.aborted) return
      setListInfo(data)
      setListInfoStatus('success')
    } catch (error) {
      if (controller.signal.aborted) return
      setListInfoError(error.message || 'Could not load this list. Please try again.')
      setListInfoStatus('error')
    }
  }, [listId])

  const fetchTasks = useCallback(async () => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setStatus('loading')
    setLoadError('')

    try {
      const data = await listService.getTasks(listId, { signal: controller.signal })
      if (controller.signal.aborted) return
      setTasks(data)
      setStatus('success')
    } catch (error) {
      if (controller.signal.aborted) return
      setLoadError(error.message || 'Could not load tasks. Please try again.')
      setStatus('error')
    }
  }, [listId])

  useEffect(() => {
    const timer = window.setTimeout(fetchTasks, 0)
    return () => {
      window.clearTimeout(timer)
      requestRef.current?.abort()
    }
  }, [fetchTasks])

  useEffect(() => {
    setListInfo(null)
    setListInfoStatus('loading')
    setListInfoError('')
    const timer = window.setTimeout(() => fetchListInfo(), 0)
    return () => {
      window.clearTimeout(timer)
      listRequestRef.current?.abort()
    }
  }, [fetchListInfo])

  useEffect(() => {
    const dialog = editDialogRef.current
    if (!dialog) return
    if (editingTask && !dialog.open) dialog.showModal()
    if (!editingTask && dialog.open) dialog.close()
  }, [editingTask])

  useEffect(() => {
    const dialog = deleteDialogRef.current
    if (!dialog) return
    if (deletingTask && !dialog.open) dialog.showModal()
    if (!deletingTask && dialog.open) dialog.close()
  }, [deletingTask])

  useEffect(() => {
    const dialog = renameListDialogRef.current
    if (!dialog) return
    if (isRenameListOpen && !dialog.open) dialog.showModal()
    if (!isRenameListOpen && dialog.open) dialog.close()
  }, [isRenameListOpen])

  useEffect(() => {
    const dialog = deleteListDialogRef.current
    if (!dialog) return
    if (isDeleteListOpen && !dialog.open) dialog.showModal()
    if (!isDeleteListOpen && dialog.open) dialog.close()
  }, [isDeleteListOpen])

  async function handleCreateTask(event) {
    event.preventDefault()
    if (isCreating) return

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setTitleError('Enter a task title.')
      setCreateError('Task titles cannot be blank.')
      return
    }
    if (trimmedTitle.length > 500) {
      setTitleError('Task titles must be 500 characters or fewer.')
      setCreateError('Please use a shorter task title.')
      return
    }

    setTitleError('')
    setCreateError('')
    setIsCreating(true)
    try {
      await listService.createTask(listId, trimmedTitle, csrfToken)
      setTitle('')
      await Promise.all([fetchTasks(), fetchListInfo({ showLoading: false })])
    } catch (error) {
      setTitleError(error.fieldErrors?.title ?? '')
      setCreateError(
        error.fieldErrors?.title
          ? 'Please check the task title.'
          : error.message || 'Could not create the task. Please try again.',
      )
    } finally {
      setIsCreating(false)
    }
  }

  async function handleToggleTask(task) {
    if (pendingTaskIdsRef.current.has(task.id)) return

    const isCompleted = !task.is_completed
    pendingTaskIdsRef.current.add(task.id)
    setPendingTasks((current) => ({ ...current, [task.id]: true }))
    setTaskErrors((current) => ({ ...current, [task.id]: '' }))

    try {
      const updatedTask = await listService.updateTask(
        task.id,
        { is_completed: isCompleted },
        csrfToken,
      )
      setTasks((current) => current.map((item) => (
        item.id === task.id ? updatedTask : item
      )))
      await fetchListInfo({ showLoading: false })
    } catch (error) {
      setTaskErrors((current) => ({
        ...current,
        [task.id]: error.message || 'Could not update this task. Please try again.',
      }))
    } finally {
      pendingTaskIdsRef.current.delete(task.id)
      setPendingTasks((current) => ({ ...current, [task.id]: false }))
    }
  }

  function openEditDialog(task) {
    setEditingTask(task)
    setEditTitle(task.title)
    setEditTitleError('')
    setEditError('')
  }

  function closeEditDialog() {
    if (!isEditing) setEditingTask(null)
  }

  function handleEditDialogCancel(event) {
    event.preventDefault()
    closeEditDialog()
  }

  async function handleEditTask(event) {
    event.preventDefault()
    if (isEditing || !editingTask || pendingTaskIdsRef.current.has(editingTask.id)) return

    const trimmedTitle = editTitle.trim()
    if (!trimmedTitle) {
      setEditTitleError('Enter a task title.')
      setEditError('Task titles cannot be blank.')
      return
    }
    if (trimmedTitle.length > 500) {
      setEditTitleError('Task titles must be 500 characters or fewer.')
      setEditError('Please use a shorter task title.')
      return
    }

    const task = editingTask
    pendingTaskIdsRef.current.add(task.id)
    setPendingTasks((current) => ({ ...current, [task.id]: true }))
    setEditTitleError('')
    setEditError('')
    setIsEditing(true)
    try {
      const updatedTask = await listService.updateTask(task.id, { title: trimmedTitle }, csrfToken)
      setTasks((current) => current.map((item) => (
        item.id === task.id ? { ...updatedTask, is_completed: item.is_completed } : item
      )))
      await fetchListInfo({ showLoading: false })
      setEditingTask(null)
    } catch (error) {
      setEditTitleError(error.fieldErrors?.title ?? '')
      setEditError(
        error.fieldErrors?.title
          ? 'Please check the task title.'
          : error.message || 'Could not edit this task. Please try again.',
      )
    } finally {
      pendingTaskIdsRef.current.delete(task.id)
      setPendingTasks((current) => ({ ...current, [task.id]: false }))
      setIsEditing(false)
    }
  }

  function openDeleteDialog(task) {
    setDeletingTask(task)
    setDeleteError('')
  }

  function closeDeleteDialog() {
    if (!isDeleting) setDeletingTask(null)
  }

  function handleDeleteDialogCancel(event) {
    event.preventDefault()
    closeDeleteDialog()
  }

  async function handleDeleteTask() {
    if (isDeleting || !deletingTask || pendingTaskIdsRef.current.has(deletingTask.id)) return

    const task = deletingTask
    pendingTaskIdsRef.current.add(task.id)
    setPendingTasks((current) => ({ ...current, [task.id]: true }))
    setDeleteError('')
    setIsDeleting(true)
    try {
      await listService.deleteTask(task.id, csrfToken)
      setTasks((current) => current.filter((item) => item.id !== task.id))
      await fetchListInfo({ showLoading: false })
      setDeletingTask(null)
    } catch (error) {
      setDeleteError(error.message || 'Could not delete this task. Please try again.')
    } finally {
      pendingTaskIdsRef.current.delete(task.id)
      setPendingTasks((current) => ({ ...current, [task.id]: false }))
      setIsDeleting(false)
    }
  }

  function openRenameListDialog() {
    if (!listInfo) return
    setListName(listInfo.name)
    setListNameError('')
    setRenameListError('')
    setIsRenameListOpen(true)
  }

  function closeRenameListDialog() {
    if (!isRenamingListRef.current) setIsRenameListOpen(false)
  }

  function handleRenameListDialogCancel(event) {
    event.preventDefault()
    closeRenameListDialog()
  }

  async function handleRenameList(event) {
    event.preventDefault()
    if (isRenamingListRef.current || !listInfo) return

    const trimmedName = listName.trim()
    if (!trimmedName) {
      setListNameError('Enter a list name.')
      setRenameListError('List names cannot be blank.')
      return
    }
    if (trimmedName.length > 100) {
      setListNameError('List names must be 100 characters or fewer.')
      setRenameListError('Please use a shorter list name.')
      return
    }

    isRenamingListRef.current = true
    setListNameError('')
    setRenameListError('')
    setIsRenamingList(true)
    try {
      const updatedList = await listService.renameList(listId, trimmedName, csrfToken)
      setListInfo(updatedList)
      setIsRenameListOpen(false)
      await fetchListInfo({ showLoading: false })
    } catch (error) {
      setListNameError(error.fieldErrors?.name ?? '')
      setRenameListError(
        error.fieldErrors?.name
          ? 'Please check the list name.'
          : error.message || 'Could not rename this list. Please try again.',
      )
    } finally {
      isRenamingListRef.current = false
      setIsRenamingList(false)
    }
  }

  function openDeleteListDialog() {
    setDeleteListError('')
    setIsDeleteListOpen(true)
  }

  function closeDeleteListDialog() {
    if (!isDeletingListRef.current) setIsDeleteListOpen(false)
  }

  function handleDeleteListDialogCancel(event) {
    event.preventDefault()
    closeDeleteListDialog()
  }

  async function handleDeleteList() {
    if (isDeletingListRef.current) return

    isDeletingListRef.current = true
    setDeleteListError('')
    setIsDeletingList(true)
    try {
      await listService.deleteList(listId, csrfToken)
      setIsDeleteListOpen(false)
      navigate('/', { replace: true })
    } catch (error) {
      setDeleteListError(error.message || 'Could not delete this list. Please try again.')
    } finally {
      isDeletingListRef.current = false
      setIsDeletingList(false)
    }
  }

  const outstandingTasks = tasks.filter((task) => !task.is_completed)
  const completedTasks = tasks.filter((task) => task.is_completed)

  function renderTaskItems(taskItems) {
    return (
      <ul className="task-list" aria-label="Tasks in this section">
        {taskItems.map((task) => (
          <li className={`task-item${task.is_completed ? ' task-item--completed' : ''}`} key={task.id}>
            <label className="task-item__control">
              <input
                aria-label={`${task.is_completed ? 'Reopen' : 'Complete'} task: ${task.title}`}
                checked={task.is_completed}
                disabled={pendingTasks[task.id]}
                onChange={() => handleToggleTask(task)}
                type="checkbox"
              />
              <span className="task-item__title">{task.title}</span>
            </label>
            {pendingTasks[task.id] && <span className="task-item__status">Updating…</span>}
            <div className="task-item__actions" role="group" aria-label={`Actions for ${task.title}`}>
              <Button
                aria-label={`Edit task: ${task.title}`}
                className="task-item__action"
                disabled={pendingTasks[task.id]}
                onClick={() => openEditDialog(task)}
                title={`Edit task: ${task.title}`}
                type="button"
                variant="quiet"
              >
                <Pencil size={17} aria-hidden="true" />
              </Button>
              <Button
                aria-label={`Delete task: ${task.title}`}
                className="task-item__action task-item__action--danger"
                disabled={pendingTasks[task.id]}
                onClick={() => openDeleteDialog(task)}
                title={`Delete task: ${task.title}`}
                type="button"
                variant="quiet"
              >
                <Trash2 size={17} aria-hidden="true" />
              </Button>
            </div>
            {taskErrors[task.id] && (
              <p className="notice notice--error task-item__error" role="alert">
                {taskErrors[task.id]}
              </p>
            )}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="page-stack">
      <Link className="back-link" to="/">
        <ArrowLeft size={17} aria-hidden="true" />
        <span>Back to overview</span>
      </Link>
      <PageHeader
        description={listInfo
          ? `${listInfo.open_tasks} outstanding ${listInfo.open_tasks === 1 ? 'task' : 'tasks'} · Add a task and keep track of what needs to get done.`
          : 'Loading list information…'}
        eyebrow="List"
        title={listInfo?.name ?? 'List details'}
        action={listInfo && (
          <div className="list-details-actions" role="group" aria-label="List actions">
            <Button onClick={openRenameListDialog} type="button" variant="secondary">
              <Pencil size={16} aria-hidden="true" />
              <span>Rename list</span>
            </Button>
            <Button onClick={openDeleteListDialog} type="button" variant="danger">
              <Trash2 size={16} aria-hidden="true" />
              <span>Delete list</span>
            </Button>
          </div>
        )}
      />

      {listInfoStatus === 'loading' && !listInfo && (
        <section className="dashboard-loading" role="status" aria-live="polite">
          <LoaderCircle className="dashboard-loading__icon" size={20} aria-hidden="true" />
          <span>Loading list information…</span>
        </section>
      )}

      {listInfoStatus === 'error' && (
        <section className="dashboard-error" role="alert" aria-labelledby="list-info-error-title">
          <div>
            <h2 className="dashboard-error__title" id="list-info-error-title">List information couldn’t load</h2>
            <p className="dashboard-error__message">{listInfoError}</p>
          </div>
          <Button onClick={() => fetchListInfo()} type="button" variant="secondary">Try again</Button>
        </section>
      )}

      <section className="task-section" aria-labelledby="task-list-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">One step at a time</p>
            <h2 id="task-list-heading">Tasks</h2>
          </div>
          {status === 'success' && (
            <span className="section-heading__meta">
              {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
            </span>
          )}
        </div>

        <form className="task-create-form" noValidate onSubmit={handleCreateTask}>
          <TextField
            autoComplete="off"
            disabled={isCreating}
            error={titleError}
            id="new-task-title"
            label="Task title"
            maxLength={500}
            onChange={(event) => {
              setTitle(event.target.value)
              setTitleError('')
              setCreateError('')
            }}
            placeholder="What needs to get done?"
            required
            value={title}
          />
          <Button disabled={isCreating} type="submit">
            {isCreating ? 'Adding…' : 'Add Task'}
          </Button>
          {createError && <p className="notice notice--error task-create-form__error" role="alert">{createError}</p>}
        </form>

        {status === 'loading' && (
          <section className="dashboard-loading" role="status" aria-live="polite">
            <LoaderCircle className="dashboard-loading__icon" size={20} aria-hidden="true" />
            <span>Loading tasks…</span>
          </section>
        )}

        {status === 'error' && (
          <section className="dashboard-error" role="alert" aria-labelledby="tasks-error-title">
            <div>
              <h2 className="dashboard-error__title" id="tasks-error-title">Tasks couldn’t load</h2>
              <p className="dashboard-error__message">{loadError}</p>
            </div>
            <Button onClick={fetchTasks} type="button" variant="secondary">Try again</Button>
          </section>
        )}

        {status === 'success' && (
          <>
            <section className="task-group" aria-labelledby="outstanding-tasks-heading">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Keep moving forward</p>
                  <h3 id="outstanding-tasks-heading">Outstanding Tasks</h3>
                </div>
                <span className="section-heading__meta">
                  {outstandingTasks.length} {outstandingTasks.length === 1 ? 'task' : 'tasks'}
                </span>
              </div>
              {outstandingTasks.length > 0 ? renderTaskItems(outstandingTasks) : (
                <EmptyState
                  icon={ListTodo}
                  title={tasks.length === 0 ? 'No tasks yet' : 'All caught up'}
                >
                  {tasks.length === 0
                    ? 'Add a task above to get started with this list.'
                    : 'There are no outstanding tasks in this list.'}
                </EmptyState>
              )}
            </section>

            <details className="task-completed" open>
              <summary className="task-completed__summary">
                <span className="task-completed__heading">
                  <Check size={17} aria-hidden="true" />
                  <span>Completed Tasks</span>
                </span>
                <span className="task-completed__count">
                  {completedTasks.length} {completedTasks.length === 1 ? 'task' : 'tasks'}
                </span>
                <ChevronDown className="task-completed__chevron" size={18} aria-hidden="true" />
              </summary>
              <div className="task-completed__body">
                {completedTasks.length > 0
                  ? renderTaskItems(completedTasks)
                  : <p className="task-completed__empty">No completed tasks yet.</p>}
              </div>
            </details>
          </>
        )}
      </section>

      <dialog
        aria-modal="true"
        aria-describedby="edit-task-description"
        aria-labelledby="edit-task-title"
        className="list-dialog"
        onCancel={handleEditDialogCancel}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeEditDialog()
        }}
        ref={editDialogRef}
      >
        <div className="list-dialog__surface">
          <div className="list-dialog__heading">
            <p className="eyebrow">Your list</p>
            <h2 className="list-dialog__title" id="edit-task-title">Edit task</h2>
            <p className="list-dialog__description" id="edit-task-description">
              Update the title of this task.
            </p>
          </div>
          <form className="list-dialog__form" noValidate onSubmit={handleEditTask}>
            {editError && <p className="notice notice--error" role="alert">{editError}</p>}
            <TextField
              autoComplete="off"
              autoFocus
              disabled={isEditing}
              error={editTitleError}
              id="edit-task-title-input"
              label="Task title"
              maxLength={500}
              onChange={(event) => {
                setEditTitle(event.target.value)
                setEditTitleError('')
                setEditError('')
              }}
              required
              value={editTitle}
            />
            <div className="list-dialog__actions">
              <Button disabled={isEditing} onClick={closeEditDialog} type="button" variant="secondary">
                Cancel
              </Button>
              <Button disabled={isEditing} type="submit">
                {isEditing ? 'Saving…' : 'Save task'}
              </Button>
            </div>
          </form>
        </div>
      </dialog>

      <dialog
        aria-modal="true"
        aria-describedby="delete-task-description"
        aria-labelledby="delete-task-title"
        className="list-dialog"
        onCancel={handleDeleteDialogCancel}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDeleteDialog()
        }}
        ref={deleteDialogRef}
      >
        <div className="list-dialog__surface">
          <div className="list-dialog__heading">
            <p className="eyebrow">Permanent change</p>
            <h2 className="list-dialog__title" id="delete-task-title">Delete this task?</h2>
            <p className="list-dialog__description" id="delete-task-description">
              {deletingTask && <>“{deletingTask.title}” will be permanently deleted. This cannot be undone.</>}
            </p>
          </div>
          {deleteError && <p className="notice notice--error list-dialog__delete-error" role="alert">{deleteError}</p>}
          <div className="list-dialog__actions list-dialog__delete-actions">
            <Button disabled={isDeleting} onClick={closeDeleteDialog} type="button" variant="secondary">
              Cancel
            </Button>
            <Button
              disabled={isDeleting}
              onClick={handleDeleteTask}
              type="button"
              variant="danger"
            >
              {isDeleting ? 'Deleting…' : 'Delete task'}
            </Button>
          </div>
        </div>
      </dialog>

      <dialog
        aria-modal="true"
        aria-describedby="rename-list-description"
        aria-labelledby="rename-list-dialog-title"
        className="list-dialog"
        onCancel={handleRenameListDialogCancel}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeRenameListDialog()
        }}
        ref={renameListDialogRef}
      >
        <div className="list-dialog__surface">
          <div className="list-dialog__heading">
            <p className="eyebrow">Your workspace</p>
            <h2 className="list-dialog__title" id="rename-list-dialog-title">Rename list</h2>
            <p className="list-dialog__description" id="rename-list-description">
              Choose a name for this list.
            </p>
          </div>
          <form className="list-dialog__form" noValidate onSubmit={handleRenameList}>
            {renameListError && <p className="notice notice--error" role="alert">{renameListError}</p>}
            <TextField
              autoComplete="off"
              autoFocus
              disabled={isRenamingList}
              error={listNameError}
              id="rename-list-name"
              label="List name"
              maxLength={100}
              onChange={(event) => {
                setListName(event.target.value)
                setListNameError('')
                setRenameListError('')
              }}
              required
              value={listName}
            />
            <div className="list-dialog__actions">
              <Button disabled={isRenamingList} onClick={closeRenameListDialog} type="button" variant="secondary">
                Cancel
              </Button>
              <Button disabled={isRenamingList} type="submit">
                {isRenamingList ? 'Saving…' : 'Save name'}
              </Button>
            </div>
          </form>
        </div>
      </dialog>

      <dialog
        aria-modal="true"
        aria-describedby="delete-list-description"
        aria-labelledby="delete-list-dialog-title"
        className="list-dialog"
        onCancel={handleDeleteListDialogCancel}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDeleteListDialog()
        }}
        ref={deleteListDialogRef}
      >
        <div className="list-dialog__surface">
          <div className="list-dialog__heading">
            <p className="eyebrow">Permanent change</p>
            <h2 className="list-dialog__title" id="delete-list-dialog-title">Delete this list?</h2>
            <p className="list-dialog__description" id="delete-list-description">
              {listInfo && <>“{listInfo.name}” and all of its tasks will be permanently deleted. This cannot be undone.</>}
            </p>
          </div>
          {deleteListError && <p className="notice notice--error list-dialog__delete-error" role="alert">{deleteListError}</p>}
          <div className="list-dialog__actions list-dialog__delete-actions">
            <Button disabled={isDeletingList} onClick={closeDeleteListDialog} type="button" variant="secondary">
              Cancel
            </Button>
            <Button disabled={isDeletingList} onClick={handleDeleteList} type="button" variant="danger">
              {isDeletingList ? 'Deleting…' : 'Delete list'}
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  )
}

export default ListDetailsPage
