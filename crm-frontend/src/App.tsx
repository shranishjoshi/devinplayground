import { useState, useEffect, useCallback } from 'react'
import './App.css'
import {
  Users,
  DollarSign,
  Activity,
  LayoutDashboard,
  Plus,
  Trash2,
  Search,
  Phone,
  Mail,
  Building2,
  X,
  TrendingUp,
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

type Tab = 'dashboard' | 'contacts' | 'deals' | 'activities'

interface Contact {
  id: number
  name: string
  email: string | null
  phone: string | null
  company: string | null
  status: string
  created_at: string
  updated_at: string
}

interface Deal {
  id: number
  title: string
  value: number
  stage: string
  contact_id: number | null
  contact_name: string | null
  description: string | null
  created_at: string
  updated_at: string
}

interface ActivityItem {
  id: number
  type: string
  description: string
  contact_id: number | null
  deal_id: number | null
  contact_name: string | null
  deal_title: string | null
  created_at: string
}

interface DashboardData {
  contacts_count: number
  deals_count: number
  total_pipeline: number
  activities_count: number
  deals_by_stage: { stage: string; count: number; total_value: number }[]
  recent_activities: ActivityItem[]
}

const STAGE_COLORS: Record<string, string> = {
  prospect: 'bg-blue-100 text-blue-800',
  qualified: 'bg-purple-100 text-purple-800',
  proposal: 'bg-yellow-100 text-yellow-800',
  negotiation: 'bg-orange-100 text-orange-800',
  closed_won: 'bg-green-100 text-green-800',
  closed_lost: 'bg-red-100 text-red-800',
}

const STATUS_COLORS: Record<string, string> = {
  lead: 'bg-blue-100 text-blue-800',
  customer: 'bg-green-100 text-green-800',
  churned: 'bg-red-100 text-red-800',
  prospect: 'bg-yellow-100 text-yellow-800',
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
}

function formatDate(dateStr: string) {
  return new Date(dateStr + 'Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

// --- Modal Component ---
function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

// --- Dashboard ---
function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)

  useEffect(() => {
    fetch(`${API_URL}/api/dashboard`)
      .then((r) => r.json())
      .then(setData)
  }, [])

  if (!data) return <div className="p-8 text-gray-500">Loading dashboard...</div>

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<Users size={24} />} label="Contacts" value={data.contacts_count} color="blue" />
        <StatCard icon={<DollarSign size={24} />} label="Deals" value={data.deals_count} color="green" />
        <StatCard
          icon={<TrendingUp size={24} />}
          label="Pipeline Value"
          value={formatCurrency(data.total_pipeline)}
          color="purple"
        />
        <StatCard icon={<Activity size={24} />} label="Activities" value={data.activities_count} color="orange" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Deals by Stage</h3>
          {data.deals_by_stage.length === 0 ? (
            <p className="text-sm text-gray-500">No deals yet. Create one to get started!</p>
          ) : (
            <div className="space-y-3">
              {data.deals_by_stage.map((s) => (
                <div key={s.stage} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${STAGE_COLORS[s.stage] || 'bg-gray-100 text-gray-800'}`}>
                      {s.stage.replace('_', ' ')}
                    </span>
                    <span className="text-sm text-gray-600">{s.count} deals</span>
                  </div>
                  <span className="text-sm font-medium text-gray-900">{formatCurrency(s.total_value)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Recent Activities</h3>
          {data.recent_activities.length === 0 ? (
            <p className="text-sm text-gray-500">No activities yet.</p>
          ) : (
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {data.recent_activities.map((a) => (
                <div key={a.id} className="flex items-start gap-3 text-sm">
                  <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                  <div>
                    <p className="text-gray-900">{a.description}</p>
                    <p className="text-gray-500 text-xs">
                      {a.contact_name && `${a.contact_name}`}
                      {a.deal_title && ` - ${a.deal_title}`}
                      {' - '}
                      {formatDate(a.created_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode
  label: string
  value: string | number
  color: string
}) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${colorClasses[color]}`}>{icon}</div>
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-xl font-bold text-gray-900">{value}</p>
        </div>
      </div>
    </div>
  )
}

// --- Contacts View ---
function ContactsView() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', status: 'lead' })

  const loadContacts = useCallback(() => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    fetch(`${API_URL}/api/contacts?${params}`)
      .then((r) => r.json())
      .then(setContacts)
  }, [search])

  useEffect(() => {
    loadContacts()
  }, [loadContacts])

  const handleCreate = () => {
    fetch(`${API_URL}/api/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    }).then(() => {
      setShowModal(false)
      setForm({ name: '', email: '', phone: '', company: '', status: 'lead' })
      loadContacts()
    })
  }

  const handleDelete = (id: number) => {
    if (!confirm('Delete this contact?')) return
    fetch(`${API_URL}/api/contacts/${id}`, { method: 'DELETE' }).then(loadContacts)
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          <Plus size={16} /> Add Contact
        </button>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search contacts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {contacts.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No contacts found. Add your first contact!</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Phone</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Company</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Created</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {contacts.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{c.name}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {c.email && (
                      <span className="flex items-center gap-1">
                        <Mail size={14} className="text-gray-400" /> {c.email}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {c.phone && (
                      <span className="flex items-center gap-1">
                        <Phone size={14} className="text-gray-400" /> {c.phone}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {c.company && (
                      <span className="flex items-center gap-1">
                        <Building2 size={14} className="text-gray-400" /> {c.company}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[c.status] || 'bg-gray-100 text-gray-800'}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(c.created_at)}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => handleDelete(c.id)} className="text-red-400 hover:text-red-600">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add Contact">
        <div className="space-y-3">
          <input
            placeholder="Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <input
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <input
            placeholder="Company"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="lead">Lead</option>
            <option value="prospect">Prospect</option>
            <option value="customer">Customer</option>
            <option value="churned">Churned</option>
          </select>
          <button
            onClick={handleCreate}
            disabled={!form.name}
            className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50"
          >
            Create Contact
          </button>
        </div>
      </Modal>
    </div>
  )
}

// --- Deals View ---
function DealsView() {
  const [deals, setDeals] = useState<Deal[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ title: '', value: '0', stage: 'prospect', contact_id: '', description: '' })

  const loadDeals = useCallback(() => {
    fetch(`${API_URL}/api/deals`)
      .then((r) => r.json())
      .then(setDeals)
  }, [])

  useEffect(() => {
    loadDeals()
    fetch(`${API_URL}/api/contacts`)
      .then((r) => r.json())
      .then(setContacts)
  }, [loadDeals])

  const handleCreate = () => {
    fetch(`${API_URL}/api/deals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        value: parseFloat(form.value) || 0,
        contact_id: form.contact_id ? parseInt(form.contact_id) : null,
      }),
    }).then(() => {
      setShowModal(false)
      setForm({ title: '', value: '0', stage: 'prospect', contact_id: '', description: '' })
      loadDeals()
    })
  }

  const handleDelete = (id: number) => {
    if (!confirm('Delete this deal?')) return
    fetch(`${API_URL}/api/deals/${id}`, { method: 'DELETE' }).then(loadDeals)
  }

  const stages = ['prospect', 'qualified', 'proposal', 'negotiation', 'closed_won', 'closed_lost']

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Deals</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          <Plus size={16} /> Add Deal
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stages.map((stage) => {
          const stageDeals = deals.filter((d) => d.stage === stage)
          return (
            <div key={stage} className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${STAGE_COLORS[stage] || 'bg-gray-100 text-gray-800'}`}>
                  {stage.replace('_', ' ')}
                </span>
                <span className="text-xs text-gray-500">{stageDeals.length}</span>
              </div>
              <div className="space-y-2">
                {stageDeals.map((d) => (
                  <div key={d.id} className="bg-gray-50 rounded-lg p-3 group relative">
                    <button
                      onClick={() => handleDelete(d.id)}
                      className="absolute top-2 right-2 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={14} />
                    </button>
                    <p className="text-sm font-medium text-gray-900 pr-6">{d.title}</p>
                    <p className="text-sm font-semibold text-green-600 mt-1">{formatCurrency(d.value)}</p>
                    {d.contact_name && <p className="text-xs text-gray-500 mt-1">{d.contact_name}</p>}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add Deal">
        <div className="space-y-3">
          <input
            placeholder="Deal title *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <input
            type="number"
            placeholder="Value ($)"
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <select
            value={form.stage}
            onChange={(e) => setForm({ ...form, stage: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            {stages.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
          <select
            value={form.contact_id}
            onChange={(e) => setForm({ ...form, contact_id: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="">No contact</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            rows={3}
          />
          <button
            onClick={handleCreate}
            disabled={!form.title}
            className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50"
          >
            Create Deal
          </button>
        </div>
      </Modal>
    </div>
  )
}

// --- Activities View ---
function ActivitiesView() {
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [deals, setDeals] = useState<Deal[]>([])
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ type: 'call', description: '', contact_id: '', deal_id: '' })

  const loadActivities = useCallback(() => {
    fetch(`${API_URL}/api/activities`)
      .then((r) => r.json())
      .then(setActivities)
  }, [])

  useEffect(() => {
    loadActivities()
    fetch(`${API_URL}/api/contacts`)
      .then((r) => r.json())
      .then(setContacts)
    fetch(`${API_URL}/api/deals`)
      .then((r) => r.json())
      .then(setDeals)
  }, [loadActivities])

  const handleCreate = () => {
    fetch(`${API_URL}/api/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        contact_id: form.contact_id ? parseInt(form.contact_id) : null,
        deal_id: form.deal_id ? parseInt(form.deal_id) : null,
      }),
    }).then(() => {
      setShowModal(false)
      setForm({ type: 'call', description: '', contact_id: '', deal_id: '' })
      loadActivities()
    })
  }

  const handleDelete = (id: number) => {
    if (!confirm('Delete this activity?')) return
    fetch(`${API_URL}/api/activities/${id}`, { method: 'DELETE' }).then(loadActivities)
  }

  const typeIcons: Record<string, string> = {
    call: 'bg-blue-100 text-blue-600',
    email: 'bg-green-100 text-green-600',
    meeting: 'bg-purple-100 text-purple-600',
    note: 'bg-yellow-100 text-yellow-600',
    task: 'bg-orange-100 text-orange-600',
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Activities</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          <Plus size={16} /> Log Activity
        </button>
      </div>

      <div className="space-y-3">
        {activities.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500 text-sm">
            No activities yet. Log your first activity!
          </div>
        ) : (
          activities.map((a) => (
            <div key={a.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-start gap-4 group">
              <div className={`p-2 rounded-lg ${typeIcons[a.type] || 'bg-gray-100 text-gray-600'}`}>
                <Activity size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium text-gray-500 uppercase">{a.type}</span>
                  <span className="text-xs text-gray-400">{formatDate(a.created_at)}</span>
                </div>
                <p className="text-sm text-gray-900">{a.description}</p>
                <div className="flex items-center gap-3 mt-1">
                  {a.contact_name && (
                    <span className="text-xs text-gray-500 flex items-center gap-1">
                      <Users size={12} /> {a.contact_name}
                    </span>
                  )}
                  {a.deal_title && (
                    <span className="text-xs text-gray-500 flex items-center gap-1">
                      <DollarSign size={12} /> {a.deal_title}
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleDelete(a.id)}
                className="text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Log Activity">
        <div className="space-y-3">
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="call">Call</option>
            <option value="email">Email</option>
            <option value="meeting">Meeting</option>
            <option value="note">Note</option>
            <option value="task">Task</option>
          </select>
          <textarea
            placeholder="Description *"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            rows={3}
          />
          <select
            value={form.contact_id}
            onChange={(e) => setForm({ ...form, contact_id: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="">No contact</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={form.deal_id}
            onChange={(e) => setForm({ ...form, deal_id: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="">No deal</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <button
            onClick={handleCreate}
            disabled={!form.description}
            className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50"
          >
            Log Activity
          </button>
        </div>
      </Modal>
    </div>
  )
}

// --- App Shell ---
function App() {
  const [tab, setTab] = useState<Tab>('dashboard')

  const navItems: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
    { key: 'contacts', label: 'Contacts', icon: <Users size={20} /> },
    { key: 'deals', label: 'Deals', icon: <DollarSign size={20} /> },
    { key: 'activities', label: 'Activities', icon: <Activity size={20} /> },
  ]

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <h1 className="text-lg font-bold text-blue-600">CRM App</h1>
          <p className="text-xs text-gray-400">Sample Application</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                tab === item.key ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="flex-1 overflow-y-auto">
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'contacts' && <ContactsView />}
        {tab === 'deals' && <DealsView />}
        {tab === 'activities' && <ActivitiesView />}
      </main>
    </div>
  )
}

export default App
