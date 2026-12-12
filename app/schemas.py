from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _clean(v: str) -> str:
    v = v.strip()
    if not v:
        raise ValueError("cannot be empty")
    return v


# ---------- auth ----------
class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def lower_email(cls, v: str) -> str:
        return v.strip().lower()


class RegisterIn(Credentials):
    password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    created_at: datetime


class AuthOut(BaseModel):
    user: UserOut
    csrf_token: str


class RegistrationOut(BaseModel):
    message: str


# ---------- lists ----------
class ListIn(BaseModel):
    name: str = Field(max_length=100)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        return _clean(v)


class ListOut(BaseModel):
    id: int
    name: str
    total_tasks: int
    completed_tasks: int
    open_tasks: int
    created_at: datetime
    updated_at: datetime


class DashboardOut(BaseModel):
    lists: list[ListOut]
    total_tasks: int
    completed_tasks: int
    open_tasks: int


# ---------- tasks ----------
class TaskIn(BaseModel):
    title: str = Field(max_length=500)

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str) -> str:
        return _clean(v)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=500)
    is_completed: bool | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, v):
        return None if v is None else _clean(v)


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    list_id: int
    title: str
    is_completed: bool
    created_at: datetime
    updated_at: datetime
