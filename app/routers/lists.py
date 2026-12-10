from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_owned_list
from app.models import Task, TaskList, User
from app.schemas import DashboardOut, ListIn, ListOut, TaskIn, TaskOut

router = APIRouter(prefix="/api/lists", tags=["lists"])


def _lists_with_counts(db: Session, user: User, list_id: int | None = None) -> list[ListOut]:
    completed = func.coalesce(func.sum(case((Task.is_completed.is_(True), 1), else_=0)), 0)
    q = (
        db.query(TaskList, func.count(Task.id), completed)
        .outerjoin(Task, Task.list_id == TaskList.id)
        .filter(TaskList.user_id == user.id)
        .group_by(TaskList.id)
        .order_by(TaskList.created_at.asc(), TaskList.id.asc())
    )
    if list_id is not None:
        q = q.filter(TaskList.id == list_id)
    out = []
    for tl, total, done in q.all():
        total, done = int(total), int(done)
        out.append(
            ListOut(
                id=tl.id, name=tl.name,
                total_tasks=total, completed_tasks=done, open_tasks=total - done,
                created_at=tl.created_at, updated_at=tl.updated_at,
            )
        )
    return out


@router.get("", response_model=DashboardOut)
def get_lists(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Everything the dashboard needs in one call: the lists with their counts, plus totals."""
    lists = _lists_with_counts(db, user)
    total = sum(l.total_tasks for l in lists)
    done = sum(l.completed_tasks for l in lists)
    return DashboardOut(lists=lists, total_tasks=total, completed_tasks=done, open_tasks=total - done)


@router.post("", response_model=ListOut, status_code=status.HTTP_201_CREATED)
def create_list(body: ListIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    tl = TaskList(user_id=user.id, name=body.name)
    db.add(tl)
    db.commit()
    return _lists_with_counts(db, user, tl.id)[0]


@router.get("/{list_id}", response_model=ListOut)
def get_list(list_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_list(list_id, db, user)
    return _lists_with_counts(db, user, list_id)[0]


@router.patch("/{list_id}", response_model=ListOut)
def rename_list(list_id: int, body: ListIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    tl = get_owned_list(list_id, db, user)
    tl.name = body.name
    db.commit()
    return _lists_with_counts(db, user, list_id)[0]


@router.delete("/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_list(list_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    tl = get_owned_list(list_id, db, user)
    db.delete(tl)  # tasks go with it (ON DELETE CASCADE)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ----- tasks inside a list -----
@router.get("/{list_id}/tasks", response_model=list[TaskOut])
def get_tasks(list_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_list(list_id, db, user)
    return (
        db.query(Task).filter(Task.list_id == list_id)
        .order_by(Task.is_completed.asc(), Task.created_at.asc(), Task.id.asc()).all()
    )


@router.post("/{list_id}/tasks", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(list_id: int, body: TaskIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_list(list_id, db, user)
    task = Task(list_id=list_id, title=body.title)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task
