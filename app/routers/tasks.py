from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import Task, TaskList, User
from app.schemas import TaskOut, TaskUpdate

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


def _owned_task(task_id: int, db: Session, user: User) -> Task:
    task = (
        db.query(Task).join(TaskList, Task.list_id == TaskList.id)
        .filter(Task.id == task_id, TaskList.user_id == user.id).first()
    )
    if task is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Task not found")
    return task


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(task_id: int, body: TaskUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Edit the title, complete ({"is_completed": true}) or reopen ({"is_completed": false})."""
    task = _owned_task(task_id, db, user)
    if body.title is None and body.is_completed is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Nothing to update")
    if body.title is not None:
        task.title = body.title
    if body.is_completed is not None:
        task.is_completed = body.is_completed
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = _owned_task(task_id, db, user)
    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
