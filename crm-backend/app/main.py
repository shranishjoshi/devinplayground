from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import sqlite3
import os

app = FastAPI(title="CRM API", description="A sample CRM application")

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

DB_PATH = os.environ.get("DB_PATH", "crm.db")


def get_db():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT,
            phone TEXT,
            company TEXT,
            status TEXT DEFAULT 'lead',
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS deals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            value REAL DEFAULT 0,
            stage TEXT DEFAULT 'prospect',
            contact_id INTEGER,
            description TEXT,
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS activities (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type TEXT NOT NULL,
            description TEXT NOT NULL,
            contact_id INTEGER,
            deal_id INTEGER,
            created_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
            FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
        );
    """)
    conn.close()


init_db()


# --- Pydantic Models ---

class ContactCreate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    status: str = "lead"


class ContactUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    status: Optional[str] = None


class DealCreate(BaseModel):
    title: str
    value: float = 0
    stage: str = "prospect"
    contact_id: Optional[int] = None
    description: Optional[str] = None


class DealUpdate(BaseModel):
    title: Optional[str] = None
    value: Optional[float] = None
    stage: Optional[str] = None
    contact_id: Optional[int] = None
    description: Optional[str] = None


class ActivityCreate(BaseModel):
    type: str
    description: str
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None


# --- Health Check ---

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}


# --- Dashboard Stats ---

@app.get("/api/dashboard")
async def get_dashboard(db: sqlite3.Connection = Depends(get_db)):
    contacts_count = db.execute("SELECT COUNT(*) as count FROM contacts").fetchone()["count"]
    deals_count = db.execute("SELECT COUNT(*) as count FROM deals").fetchone()["count"]
    total_pipeline = db.execute("SELECT COALESCE(SUM(value), 0) as total FROM deals").fetchone()["total"]
    activities_count = db.execute("SELECT COUNT(*) as count FROM activities").fetchone()["count"]

    deals_by_stage = db.execute(
        "SELECT stage, COUNT(*) as count, COALESCE(SUM(value), 0) as total_value FROM deals GROUP BY stage"
    ).fetchall()

    recent_activities = db.execute(
        """SELECT a.*, c.name as contact_name, d.title as deal_title
           FROM activities a
           LEFT JOIN contacts c ON a.contact_id = c.id
           LEFT JOIN deals d ON a.deal_id = d.id
           ORDER BY a.created_at DESC LIMIT 10"""
    ).fetchall()

    return {
        "contacts_count": contacts_count,
        "deals_count": deals_count,
        "total_pipeline": total_pipeline,
        "activities_count": activities_count,
        "deals_by_stage": [dict(r) for r in deals_by_stage],
        "recent_activities": [dict(r) for r in recent_activities],
    }


# --- Contacts CRUD ---

@app.get("/api/contacts")
async def list_contacts(
    search: Optional[str] = None,
    status: Optional[str] = None,
    db: sqlite3.Connection = Depends(get_db),
):
    query = "SELECT * FROM contacts WHERE 1=1"
    params: list = []
    if search:
        query += " AND (name LIKE ? OR email LIKE ? OR company LIKE ?)"
        params.extend([f"%{search}%"] * 3)
    if status:
        query += " AND status = ?"
        params.append(status)
    query += " ORDER BY created_at DESC"
    rows = db.execute(query, params).fetchall()
    return [dict(r) for r in rows]


@app.get("/api/contacts/{contact_id}")
async def get_contact(contact_id: int, db: sqlite3.Connection = Depends(get_db)):
    row = db.execute("SELECT * FROM contacts WHERE id = ?", (contact_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Contact not found")
    return dict(row)


@app.post("/api/contacts", status_code=201)
async def create_contact(contact: ContactCreate, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.execute(
        "INSERT INTO contacts (name, email, phone, company, status) VALUES (?, ?, ?, ?, ?)",
        (contact.name, contact.email, contact.phone, contact.company, contact.status),
    )
    db.commit()
    row = db.execute("SELECT * FROM contacts WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return dict(row)


@app.put("/api/contacts/{contact_id}")
async def update_contact(contact_id: int, contact: ContactUpdate, db: sqlite3.Connection = Depends(get_db)):
    existing = db.execute("SELECT * FROM contacts WHERE id = ?", (contact_id,)).fetchone()
    if not existing:
        raise HTTPException(status_code=404, detail="Contact not found")
    updates = {k: v for k, v in contact.model_dump().items() if v is not None}
    if updates:
        set_clause = ", ".join(f"{k} = ?" for k in updates)
        set_clause += ", updated_at = datetime('now')"
        db.execute(f"UPDATE contacts SET {set_clause} WHERE id = ?", [*updates.values(), contact_id])
        db.commit()
    row = db.execute("SELECT * FROM contacts WHERE id = ?", (contact_id,)).fetchone()
    return dict(row)


@app.delete("/api/contacts/{contact_id}", status_code=204)
async def delete_contact(contact_id: int, db: sqlite3.Connection = Depends(get_db)):
    existing = db.execute("SELECT * FROM contacts WHERE id = ?", (contact_id,)).fetchone()
    if not existing:
        raise HTTPException(status_code=404, detail="Contact not found")
    db.execute("DELETE FROM contacts WHERE id = ?", (contact_id,))
    db.commit()


# --- Deals CRUD ---

@app.get("/api/deals")
async def list_deals(
    stage: Optional[str] = None,
    contact_id: Optional[int] = None,
    db: sqlite3.Connection = Depends(get_db),
):
    query = """SELECT d.*, c.name as contact_name
               FROM deals d LEFT JOIN contacts c ON d.contact_id = c.id WHERE 1=1"""
    params: list = []
    if stage:
        query += " AND d.stage = ?"
        params.append(stage)
    if contact_id:
        query += " AND d.contact_id = ?"
        params.append(contact_id)
    query += " ORDER BY d.created_at DESC"
    rows = db.execute(query, params).fetchall()
    return [dict(r) for r in rows]


@app.get("/api/deals/{deal_id}")
async def get_deal(deal_id: int, db: sqlite3.Connection = Depends(get_db)):
    row = db.execute(
        "SELECT d.*, c.name as contact_name FROM deals d LEFT JOIN contacts c ON d.contact_id = c.id WHERE d.id = ?",
        (deal_id,),
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Deal not found")
    return dict(row)


@app.post("/api/deals", status_code=201)
async def create_deal(deal: DealCreate, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.execute(
        "INSERT INTO deals (title, value, stage, contact_id, description) VALUES (?, ?, ?, ?, ?)",
        (deal.title, deal.value, deal.stage, deal.contact_id, deal.description),
    )
    db.commit()
    row = db.execute("SELECT * FROM deals WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return dict(row)


@app.put("/api/deals/{deal_id}")
async def update_deal(deal_id: int, deal: DealUpdate, db: sqlite3.Connection = Depends(get_db)):
    existing = db.execute("SELECT * FROM deals WHERE id = ?", (deal_id,)).fetchone()
    if not existing:
        raise HTTPException(status_code=404, detail="Deal not found")
    updates = {k: v for k, v in deal.model_dump().items() if v is not None}
    if updates:
        set_clause = ", ".join(f"{k} = ?" for k in updates)
        set_clause += ", updated_at = datetime('now')"
        db.execute(f"UPDATE deals SET {set_clause} WHERE id = ?", [*updates.values(), deal_id])
        db.commit()
    row = db.execute("SELECT * FROM deals WHERE id = ?", (deal_id,)).fetchone()
    return dict(row)


@app.delete("/api/deals/{deal_id}", status_code=204)
async def delete_deal(deal_id: int, db: sqlite3.Connection = Depends(get_db)):
    existing = db.execute("SELECT * FROM deals WHERE id = ?", (deal_id,)).fetchone()
    if not existing:
        raise HTTPException(status_code=404, detail="Deal not found")
    db.execute("DELETE FROM deals WHERE id = ?", (deal_id,))
    db.commit()


# --- Activities CRUD ---

@app.get("/api/activities")
async def list_activities(
    contact_id: Optional[int] = None,
    deal_id: Optional[int] = None,
    db: sqlite3.Connection = Depends(get_db),
):
    query = """SELECT a.*, c.name as contact_name, d.title as deal_title
               FROM activities a
               LEFT JOIN contacts c ON a.contact_id = c.id
               LEFT JOIN deals d ON a.deal_id = d.id WHERE 1=1"""
    params: list = []
    if contact_id:
        query += " AND a.contact_id = ?"
        params.append(contact_id)
    if deal_id:
        query += " AND a.deal_id = ?"
        params.append(deal_id)
    query += " ORDER BY a.created_at DESC"
    rows = db.execute(query, params).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/activities", status_code=201)
async def create_activity(activity: ActivityCreate, db: sqlite3.Connection = Depends(get_db)):
    cursor = db.execute(
        "INSERT INTO activities (type, description, contact_id, deal_id) VALUES (?, ?, ?, ?)",
        (activity.type, activity.description, activity.contact_id, activity.deal_id),
    )
    db.commit()
    row = db.execute("SELECT * FROM activities WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return dict(row)


@app.delete("/api/activities/{activity_id}", status_code=204)
async def delete_activity(activity_id: int, db: sqlite3.Connection = Depends(get_db)):
    existing = db.execute("SELECT * FROM activities WHERE id = ?", (activity_id,)).fetchone()
    if not existing:
        raise HTTPException(status_code=404, detail="Activity not found")
    db.execute("DELETE FROM activities WHERE id = ?", (activity_id,))
    db.commit()
