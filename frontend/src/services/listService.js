import apiRequest from './apiClient.js'

export function getDashboard({ signal } = {}) {
  return apiRequest('/api/lists', { signal })
}

export function getList(listId, { signal } = {}) {
  return apiRequest(`/api/lists/${listId}`, { signal })
}

export function createList(name, csrfToken) {
  return apiRequest('/api/lists', {
    method: 'POST',
    body: { name },
    csrfToken,
  })
}

export function renameList(listId, name, csrfToken) {
  return apiRequest(`/api/lists/${listId}`, {
    method: 'PATCH',
    body: { name },
    csrfToken,
  })
}

export function deleteList(listId, csrfToken) {
  return apiRequest(`/api/lists/${listId}`, {
    method: 'DELETE',
    csrfToken,
  })
}

export function getTasks(listId, { signal } = {}) {
  return apiRequest(`/api/lists/${listId}/tasks`, { signal })
}

export function createTask(listId, title, csrfToken) {
  return apiRequest(`/api/lists/${listId}/tasks`, {
    method: 'POST',
    body: { title },
    csrfToken,
  })
}

export function updateTask(taskId, updates, csrfToken) {
  return apiRequest(`/api/tasks/${taskId}`, {
    method: 'PATCH',
    body: updates,
    csrfToken,
  })
}

export function deleteTask(taskId, csrfToken) {
  return apiRequest(`/api/tasks/${taskId}`, {
    method: 'DELETE',
    csrfToken,
  })
}

const listService = { getDashboard, getList, createList, renameList, deleteList, getTasks, createTask, updateTask, deleteTask }

export default listService
