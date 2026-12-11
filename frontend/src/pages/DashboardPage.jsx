import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ListChecks, ListTodo, LoaderCircle, Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import TextField from '../components/common/TextField.jsx'
import useAuth from '../hooks/useAuth.js'
import listService from '../services/listService.js'

const summaryCards = [
  { label: 'Total tasks', valueKey: 'total_tasks', icon: ListChecks },
  { label: 'Completed', valueKey: 'completed_tasks', icon: Check },
  { label: 'Still open', valueKey: 'open_tasks', icon: ListTodo },
]

function DashboardPage() {
  const { csrfToken } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [status, setStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [listName, setListName] = useState('')
  const [nameError, setNameError] = useState('')
  const [createError, setCreateError] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [renamingList, setRenamingList] = useState(null)
  const [renameName, setRenameName] = useState('')
  const [renameError, setRenameError] = useState('')
  const [renameFieldError, setRenameFieldError] = useState('')
  const [isRenaming, setIsRenaming] = useState(false)
  const [deletingList, setDeletingList] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const requestRef = useRef(null)
  const dialogRef = useRef(null)
  const renameDialogRef = useRef(null)
  const deleteDialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isDialogOpen && !dialog.open) dialog.showModal()
    if (!isDialogOpen && dialog.open) dialog.close()
  }, [isDialogOpen])

  useEffect(() => {
    const dialog = renameDialogRef.current
    if (!dialog) return

    if (renamingList && !dialog.open) dialog.showModal()
    if (!renamingList && dialog.open) dialog.close()
  }, [renamingList])

  useEffect(() => {
    const dialog = deleteDialogRef.current
    if (!dialog) return

    if (deletingList && !dialog.open) dialog.showModal()
    if (!deletingList && dialog.open) dialog.close()
  }, [deletingList])

  const fetchDashboard = useCallback(async () => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller

    try {
      const data = await listService.getDashboard({ signal: controller.signal })
      if (controller.signal.aborted) return
      setDashboard(data)
      setStatus('success')
      setErrorMessage('')
    } catch (error) {
      if (controller.signal.aborted) return
      setDashboard(null)
      setErrorMessage(error.message || 'Could not load your dashboard. Please try again.')
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchDashboard()
    }, 0)

    return () => {
      window.clearTimeout(timer)
      requestRef.current?.abort()
    }
  }, [fetchDashboard])

  function handleRetry() {
    setStatus('loading')
    setErrorMessage('')
    fetchDashboard()
  }

  async function refreshDashboard() {
    setStatus('loading')
    setErrorMessage('')
    await fetchDashboard()
  }

  function openCreateDialog() {
    setListName('')
    setNameError('')
    setCreateError('')
    setIsDialogOpen(true)
  }

  function closeCreateDialog() {
    if (isCreating) return
    setIsDialogOpen(false)
  }

  function handleDialogCancel(event) {
    event.preventDefault()
    closeCreateDialog()
  }

  function handleDialogBackdropClick(event) {
    if (event.target === event.currentTarget) closeCreateDialog()
  }

  function openRenameDialog(list) {
    setRenamingList(list)
    setRenameName(list.name)
    setRenameError('')
    setRenameFieldError('')
  }

  function closeRenameDialog() {
    if (!isRenaming) setRenamingList(null)
  }

  function handleRenameCancel(event) {
    event.preventDefault()
    closeRenameDialog()
  }

  function handleRenameBackdropClick(event) {
    if (event.target === event.currentTarget) closeRenameDialog()
  }

  async function handleRenameList(event) {
    event.preventDefault()
    if (isRenaming || !renamingList) return

    const trimmedName = renameName.trim()
    if (!trimmedName) {
      setRenameFieldError('Enter a list name.')
      setRenameError('List names cannot be blank.')
      return
    }
    if (trimmedName.length > 100) {
      setRenameFieldError('List names must be 100 characters or fewer.')
      setRenameError('Please use a shorter list name.')
      return
    }

    setRenameFieldError('')
    setRenameError('')
    setIsRenaming(true)
    try {
      await listService.renameList(renamingList.id, trimmedName, csrfToken)
      setRenamingList(null)
      await refreshDashboard()
    } catch (error) {
      setRenameFieldError(error.fieldErrors?.name ?? '')
      setRenameError(
        error.fieldErrors?.name
          ? 'Please check the list name.'
          : error.message || 'Could not rename the list. Please try again.',
      )
    } finally {
      setIsRenaming(false)
    }
  }

  function openDeleteDialog(list) {
    setDeletingList(list)
    setDeleteError('')
  }

  function closeDeleteDialog() {
    if (!isDeleting) setDeletingList(null)
  }

  function handleDeleteCancel(event) {
    event.preventDefault()
    closeDeleteDialog()
  }

  function handleDeleteBackdropClick(event) {
    if (event.target === event.currentTarget) closeDeleteDialog()
  }

  async function handleDeleteList() {
    if (isDeleting || !deletingList) return

    setDeleteError('')
    setIsDeleting(true)
    try {
      await listService.deleteList(deletingList.id, csrfToken)
      setDeletingList(null)
      await refreshDashboard()
    } catch (error) {
      setDeleteError(error.message || 'Could not delete the list. Please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  async function handleCreateList(event) {
    event.preventDefault()
    if (isCreating) return

    const trimmedName = listName.trim()
    if (!trimmedName) {
      setNameError('Enter a list name.')
      setCreateError('List names cannot be blank.')
      return
    }
    if (trimmedName.length > 100) {
      setNameError('List names must be 100 characters or fewer.')
      setCreateError('Please use a shorter list name.')
      return
    }

    setNameError('')
    setCreateError('')
    setIsCreating(true)
    try {
      await listService.createList(trimmedName, csrfToken)
      setIsDialogOpen(false)
      setListName('')
      await refreshDashboard()
    } catch (error) {
      setNameError(error.fieldErrors?.name ?? '')
      setCreateError(
        error.fieldErrors?.name
          ? 'Please check the list name.'
          : error.message || 'Could not create the list. Please try again.',
      )
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        description="A clear view of what you want to get done."
        eyebrow="Your workspace"
        title="A good day starts here."
        action={<Button onClick={openCreateDialog} type="button"><span>New list</span><ArrowUpRight size={16} aria-hidden="true" /></Button>}
      />

      {status === 'loading' && (
        <section className="dashboard-loading" role="status" aria-live="polite">
          <LoaderCircle className="dashboard-loading__icon" size={20} aria-hidden="true" />
          <span>Loading your dashboard…</span>
        </section>
      )}

      {status === 'error' && (
        <section className="dashboard-error" role="alert" aria-labelledby="dashboard-error-title">
          <div>
            <h2 className="dashboard-error__title" id="dashboard-error-title">Your dashboard couldn’t load</h2>
            <p className="dashboard-error__message">{errorMessage}</p>
          </div>
          <Button onClick={handleRetry} type="button" variant="secondary">Try again</Button>
        </section>
      )}

      {status === 'success' && dashboard && (
        <>
          <section className="summary-grid" aria-label="Task summary">
            {summaryCards.map(({ label, valueKey, icon: Icon }) => (
              <article className="summary-card" key={valueKey}>
                <span className="summary-card__icon" aria-hidden="true"><Icon size={18} /></span>
                <p className="summary-card__label">{label}</p>
                <p className="summary-card__value">{dashboard[valueKey]}</p>
              </article>
            ))}
          </section>

          <section className="content-section" aria-labelledby="lists-heading">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Keep things in their place</p>
                <h2 id="lists-heading">Your lists</h2>
              </div>
              <span className="section-heading__meta">
                {dashboard.lists.length} {dashboard.lists.length === 1 ? 'list' : 'lists'}
              </span>
            </div>

            {dashboard.lists.length === 0 ? (
              <EmptyState icon={ListTodo} title="No lists yet">
                Create a list to start organizing your tasks.
              </EmptyState>
            ) : (
              <ul className="list-grid" aria-label="Your personal lists">
                {dashboard.lists.map((list) => (
                  <li key={list.id}>
                    <article className="list-card">
                      <Link className="list-card__open" to={`/lists/${list.id}`}>
                        <span className="list-card__icon" aria-hidden="true"><ListTodo size={19} /></span>
                        <span className="list-card__details">
                          <span className="list-card__name">{list.name}</span>
                          <span className="list-card__count">
                            {list.open_tasks} {list.open_tasks === 1 ? 'task' : 'tasks'} left
                          </span>
                        </span>
                        <ArrowUpRight className="list-card__arrow" size={18} aria-hidden="true" />
                      </Link>
                      <div className="list-card__actions" role="group" aria-label={`Actions for ${list.name}`}>
                        <Button
                          aria-label={`Rename ${list.name}`}
                          className="list-card__action"
                          onClick={() => openRenameDialog(list)}
                          title={`Rename ${list.name}`}
                          type="button"
                          variant="quiet"
                        >
                          <Pencil size={17} aria-hidden="true" />
                        </Button>
                        <Button
                          aria-label={`Delete ${list.name}`}
                          className="list-card__action list-card__action--danger"
                          onClick={() => openDeleteDialog(list)}
                          title={`Delete ${list.name}`}
                          type="button"
                          variant="quiet"
                        >
                          <Trash2 size={17} aria-hidden="true" />
                        </Button>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <dialog
        aria-modal="true"
        aria-describedby="create-list-description"
        aria-labelledby="create-list-title"
        className="list-dialog"
        onCancel={handleDialogCancel}
        onClick={handleDialogBackdropClick}
        ref={dialogRef}
      >
        <div className="list-dialog__surface">
          <div className="list-dialog__heading">
            <p className="eyebrow">Your workspace</p>
            <h2 className="list-dialog__title" id="create-list-title">Create a list</h2>
            <p className="list-dialog__description" id="create-list-description">
              Give this list a name so you can find it easily.
            </p>
          </div>

          <form className="list-dialog__form" noValidate onSubmit={handleCreateList}>
            {createError && <p className="notice notice--error" role="alert">{createError}</p>}
            <TextField
              autoComplete="off"
              autoFocus
              disabled={isCreating}
              error={nameError}
              id="new-list-name"
              label="List name"
              maxLength={100}
              onChange={(event) => {
                setListName(event.target.value)
                setNameError('')
                setCreateError('')
              }}
              placeholder="For example, Work"
              value={listName}
            />
            <div className="list-dialog__actions">
              <Button disabled={isCreating} onClick={closeCreateDialog} type="button" variant="secondary">
                Cancel
              </Button>
              <Button disabled={isCreating} type="submit">
                {isCreating ? 'Creating…' : 'Create list'}
              </Button>
            </div>
          </form>
        </div>
      </dialog>

      <dialog
        aria-modal="true"
        aria-describedby="rename-list-description"
        aria-labelledby="rename-list-title"
        className="list-dialog"
        onCancel={handleRenameCancel}
        onClick={handleRenameBackdropClick}
        ref={renameDialogRef}
      >
        <div className="list-dialog__surface">
          <div className="list-dialog__heading">
            <p className="eyebrow">Your workspace</p>
            <h2 className="list-dialog__title" id="rename-list-title">Rename list</h2>
            <p className="list-dialog__description" id="rename-list-description">
              Update the name of this personal list.
            </p>
          </div>

          <form className="list-dialog__form" noValidate onSubmit={handleRenameList}>
            {renameError && <p className="notice notice--error" role="alert">{renameError}</p>}
            <TextField
              autoComplete="off"
              autoFocus
              disabled={isRenaming}
              error={renameFieldError}
              id="rename-list-name"
              label="List name"
              maxLength={100}
              onChange={(event) => {
                setRenameName(event.target.value)
                setRenameFieldError('')
                setRenameError('')
              }}
              value={renameName}
            />
            <div className="list-dialog__actions">
              <Button disabled={isRenaming} onClick={closeRenameDialog} type="button" variant="secondary">
                Cancel
              </Button>
              <Button disabled={isRenaming} type="submit">
                {isRenaming ? 'Saving…' : 'Save name'}
              </Button>
            </div>
          </form>
        </div>
      </dialog>

      <dialog
        aria-modal="true"
        aria-describedby="delete-list-description"
        aria-labelledby="delete-list-title"
        className="list-dialog"
        onCancel={handleDeleteCancel}
        onClick={handleDeleteBackdropClick}
        ref={deleteDialogRef}
      >
        <div className="list-dialog__surface">
          <div className="list-dialog__heading">
            <p className="eyebrow">Permanent change</p>
            <h2 className="list-dialog__title" id="delete-list-title">Delete this list?</h2>
            <p className="list-dialog__description" id="delete-list-description">
              {deletingList && (
                <>“{deletingList.name}” and all of its tasks will be permanently deleted. This cannot be undone.</>
              )}
            </p>
          </div>

          {deleteError && <p className="notice notice--error list-dialog__delete-error" role="alert">{deleteError}</p>}
          <div className="list-dialog__actions list-dialog__delete-actions">
            <Button disabled={isDeleting} onClick={closeDeleteDialog} type="button" variant="secondary">
              Cancel
            </Button>
            <Button
              className="button--danger"
              disabled={isDeleting}
              onClick={handleDeleteList}
              type="button"
              variant="danger"
            >
              {isDeleting ? 'Deleting…' : 'Delete list'}
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  )
}

export default DashboardPage
