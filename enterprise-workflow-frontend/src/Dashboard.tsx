import { useCallback, useEffect, useMemo, useState } from 'react'
import { CKEditorBox, JQueryDataTable } from './Plugins'

const API_URL = import.meta.env.VITE_API_BASE_URL

type Department = {
  id: number
  name: string
  userCount?: number
}

type Ticket = {
  id: number
  title?: string
  subject?: string
  description?: string
  status?: string
  createdAt?: string
  createdDate?: string
  userId?: string
  createdByUserId?: string
  createdById?: string
  userName?: string
  createdByName?: string
  email?: string
  completionComment?: string | null
  completedAt?: string | null
}

type AppUser = {
  id: string
  firstName?: string
  lastName?: string
  email?: string
  phoneNumber?: string | null
  title?: string | null
  departmentId?: number | null
  departmentName?: string | null
  salary?: number | null
  remainingLeaveDays?: number
  workStartTime?: string | null
  hireDate?: string | null
  isActive?: boolean
  profilePictureUrl?: string | null
  about?: string | null
  roles?: string[]
}

type EmployeeTask = {
  id: number
  title: string
  description: string
  status: string
  priority: string
  assignedToUserId: string
  assignedToUserName?: string
  assignedToUserEmail?: string | null
  assignedToUserTitle?: string | null
  assignedToDepartment?: string | null
  assignedByUserId?: string | null
  dueDate?: string | null
  completionComment?: string | null
  completedAt?: string | null
  createdAt: string
}

type EmployeeMessage = {
  id: number
  senderId: string
  senderName: string
  senderEmail?: string | null
  senderTitle?: string | null
  senderDepartment?: string | null
  senderPhoto?: string | null
  receiverId: string
  receiverName: string
  receiverEmail?: string | null
  receiverTitle?: string | null
  receiverDepartment?: string | null
  receiverPhoto?: string | null
  subject?: string | null
  content: string
  isRead: boolean
  readAt?: string | null
  createdAt: string
  isIncoming: boolean
}

type Props = {
  onLogout: () => void
}

type Page =
  | 'overview'
  | 'about'
  | 'messages'
  | 'tasks'
  | 'tickets'
  | 'users'
  | 'departments'

const ticketStatuses = ['Açık', 'İşlemde', 'Çözüldü']
const taskStatuses = ['Bekliyor', 'Devam Ediyor', 'Tamamlandı']
const taskPriorities = ['Düşük', 'Normal', 'Yüksek', 'Acil']
const availableRoles = [
  { value: 'Employee', label: 'Personel (Employee)' },
  { value: 'Manager', label: 'Yönetici / Takım Lideri (Manager)' },
  { value: 'Admin', label: 'Sistem Yöneticisi (Admin)' },
]

function getErrorMessage(data: any, fallback: string) {
  if (typeof data?.message === 'string') return data.message
  if (Array.isArray(data?.errors)) return data.errors.join(' ')
  if (data?.errors && typeof data.errors === 'object') {
    return Object.values(data.errors).flat().join(' ')
  }
  return fallback
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function formatShortDate(value?: string | null) {
  if (!value) return 'Belirtilmedi'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'long',
  }).format(date)
}

function formatCurrency(value?: number | null) {
  if (value === null || value === undefined) return 'Belirlenmedi'
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 2,
  }).format(value)
}

function getInitials(user?: Partial<AppUser> | null) {
  if (!user) return 'K'
  const first = user.firstName?.trim().charAt(0) ?? ''
  const last = user.lastName?.trim().charAt(0) ?? ''
  return (first + last).toLocaleUpperCase('tr-TR') || 'K'
}

function getStatusClass(status?: string) {
  const normalized = (status ?? '').toLocaleLowerCase('tr-TR')
  if (
    normalized.includes('çöz') ||
    normalized.includes('coz') ||
    normalized.includes('tamam')
  ) {
    return 'resolved'
  }
  if (
    normalized.includes('işlem') ||
    normalized.includes('islem') ||
    normalized.includes('devam')
  ) {
    return 'progress'
  }
  return 'open'
}

function getPriorityClass(priority?: string) {
  const normalized = (priority ?? '').toLocaleLowerCase('tr-TR')
  if (normalized.includes('acil') || normalized.includes('yüksek')) return 'high'
  if (normalized.includes('düşük')) return 'low'
  return 'normal'
}

function getRoleLabel(roles?: string[]) {
  const list = roles ?? []
  if (list.some((r) => r.toLocaleLowerCase('tr-TR') === 'admin')) return 'Admin'
  if (list.some((r) => r.toLocaleLowerCase('tr-TR') === 'manager')) return 'Yönetici'
  return 'Personel'
}

function getPrimaryRole(roles?: string[]) {
  const list = roles ?? []
  if (list.some((r) => r.toLocaleLowerCase('tr-TR') === 'admin')) return 'Admin'
  if (list.some((r) => r.toLocaleLowerCase('tr-TR') === 'manager')) return 'Manager'
  return 'Employee'
}

function Dashboard({ onLogout }: Props) {
  const [page, setPage] = useState<Page>('overview')
  const [myProfile, setMyProfile] = useState<AppUser | null>(null)
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [tasks, setTasks] = useState<EmployeeTask[]>([])
  const [users, setUsers] = useState<AppUser[]>([])
  const [departments, setDepartments] = useState<Department[]>([])

  // Filters
  const [selectedDepartment, setSelectedDepartment] = useState('')
  const [userAccessFilter, setUserAccessFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [userSearch, setUserSearch] = useState('')
  const [ticketSearch, setTicketSearch] = useState('')
  const [ticketStatus, setTicketStatus] = useState('Tümü')
  const [taskSearch, setTaskSearch] = useState('')
  const [taskStatusFilter, setTaskStatusFilter] = useState('Tümü')

  // Ticket creation
  const [newTitle, setNewTitle] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [showCreateForm, setShowCreateForm] = useState(false)

  // Task assignment creation
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [taskAssignedUserId, setTaskAssignedUserId] = useState('')
  const [taskPriority, setTaskPriority] = useState('Normal')
  const [taskDueDate, setTaskDueDate] = useState('')

  // Department management
  const [newDepartmentName, setNewDepartmentName] = useState('')
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null)
  const [editDepartmentName, setEditDepartmentName] = useState('')

  // Admin Modals for Personnel Management
  const [editingUser, setEditingUser] = useState<AppUser | null>(null)
  const [editFirstName, setEditFirstName] = useState('')
  const [editLastName, setEditLastName] = useState('')
  const [editTitle, setEditTitle] = useState('')
  const [editDepartmentId, setEditDepartmentId] = useState('')
  const [editSalary, setEditSalary] = useState('')
  const [editLeaveDays, setEditLeaveDays] = useState('14')
  const [editWorkStartTime, setEditWorkStartTime] = useState('09:00')
  const [editHireDate, setEditHireDate] = useState('')
  const [editPhoneNumber, setEditPhoneNumber] = useState('')
  const [editAbout, setEditAbout] = useState('')
  const [editRole, setEditRole] = useState('Employee')
  const [editIsActive, setEditIsActive] = useState(true)

  // Promotion & Authorization modal
  const [promotingUser, setPromotingUser] = useState<AppUser | null>(null)
  const [promoteTitle, setPromoteTitle] = useState('')
  const [promoteRole, setPromoteRole] = useState('Employee')
  const [promoteDepartmentId, setPromoteDepartmentId] = useState('')
  const [promoteSalary, setPromoteSalary] = useState('')

  // Photo modal
  const [photoUser, setPhotoUser] = useState<AppUser | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string>('')

  // CKEditor Hizmet / İş Tamamlama Yorumu modal
  const [commentingTask, setCommentingTask] = useState<EmployeeTask | null>(null)
  const [commentingTicket, setCommentingTicket] = useState<Ticket | null>(null)
  const [commentHtml, setCommentHtml] = useState<string>('')
  const [markTaskCompleted, setMarkTaskCompleted] = useState<boolean>(true)

  // Personeller arası mesajlaşma state'leri
  const [messages, setMessages] = useState<EmployeeMessage[]>([])
  const [recipients, setRecipients] = useState<AppUser[]>([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sendingMessage, setSendingMessage] = useState(false)
  const [messageReceiverId, setMessageReceiverId] = useState('')
  const [messageSubject, setMessageSubject] = useState('')
  const [messageContent, setMessageContent] = useState('')
  const [messageTab, setMessageTab] = useState<'inbox' | 'sent' | 'all'>('inbox')
  const [messageDeptFilter, setMessageDeptFilter] = useState('')

  // Loading & feedback states
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [loadingTickets, setLoadingTickets] = useState(false)
  const [loadingTasks, setLoadingTasks] = useState(false)
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [creating, setCreating] = useState(false)
  const [savingAdminAction, setSavingAdminAction] = useState(false)
  const [busyTicketId, setBusyTicketId] = useState<number | null>(null)
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null)
  const [busyUserId, setBusyUserId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const token = localStorage.getItem('token') ?? ''
  const email = myProfile?.email ?? localStorage.getItem('email') ?? ''
  const firstName = myProfile?.firstName ?? localStorage.getItem('firstName') ?? ''
  const lastName = myProfile?.lastName ?? localStorage.getItem('lastName') ?? ''
  const title = myProfile?.title ?? localStorage.getItem('title') ?? ''
  const roles: string[] = useMemo(() => {
    if (myProfile?.roles && myProfile.roles.length > 0) {
      return myProfile.roles
    }
    try {
      return JSON.parse(localStorage.getItem('roles') ?? '[]')
    } catch {
      return []
    }
  }, [myProfile])

  const isAdmin = roles.some(
    (role) => role.toLocaleLowerCase('tr-TR') === 'admin',
  )
  const isManagerOrAdmin =
    isAdmin ||
    roles.some((role) => role.toLocaleLowerCase('tr-TR') === 'manager')

  const displayName =
    `${firstName} ${lastName}`.trim() || email || 'Kullanıcı'

  const request = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const response = await fetch(`${API_URL}${path}`, {
        ...init,
        headers: {
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          Authorization: `Bearer ${token}`,
          ...init.headers,
        },
      })

      const data = await response.json().catch(() => null)

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            'Oturum süresi dolmuş veya erişiminiz kapatılmış olabilir. Lütfen yeniden giriş yapın.',
          )
        }
        if (response.status === 403) {
          throw new Error('Bu işlem için yetkiniz bulunmuyor.')
        }
        throw new Error(
          getErrorMessage(data, `İstek başarısız oldu (${response.status}).`),
        )
      }

      return data
    },
    [token],
  )

  const loadMyProfile = useCallback(async () => {
    setLoadingProfile(true)
    try {
      const data: AppUser = await request('/Users/me')
      setMyProfile(data)
      if (data.firstName) localStorage.setItem('firstName', data.firstName)
      if (data.lastName) localStorage.setItem('lastName', data.lastName)
      if (data.title !== undefined) localStorage.setItem('title', data.title ?? '')
      if (data.roles) localStorage.setItem('roles', JSON.stringify(data.roles))
    } catch (err) {
      console.error('Profil bilgileri alınamadı:', err)
    } finally {
      setLoadingProfile(false)
    }
  }, [request])

  const loadTickets = useCallback(async () => {
    setLoadingTickets(true)
    try {
      const data = await request('/SupportTickets')
      setTickets(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Talepler yüklenemedi.')
    } finally {
      setLoadingTickets(false)
    }
  }, [request])

  const loadTasks = useCallback(async () => {
    setLoadingTasks(true)
    try {
      const data = await request('/EmployeeTasks')
      setTasks(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görevler yüklenemedi.')
    } finally {
      setLoadingTasks(false)
    }
  }, [request])

  const loadDepartments = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/Departments`)
      if (!response.ok) throw new Error('Bölümler yüklenemedi.')
      const data: Department[] = await response.json()
      setDepartments(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bölümler yüklenemedi.')
    }
  }, [])

  const loadMessages = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingMessages(true)
      try {
        const data = await request('/Messages')
        setMessages(Array.isArray(data) ? data : [])
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Mesajlar yüklenemedi.')
        }
      } finally {
        if (!silent) setLoadingMessages(false)
      }
    },
    [request],
  )

  const loadRecipients = useCallback(async () => {
    try {
      const data = await request('/Messages/recipients')
      setRecipients(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Alıcı personel listesi alınamadı:', err)
    }
  }, [request])

  const loadUsers = useCallback(
    async (departmentId = '') => {
      setLoadingUsers(true)
      try {
        const query = departmentId
          ? `?departmentId=${encodeURIComponent(departmentId)}`
          : ''
        const data = await request(`/Users${query}`)
        setUsers(Array.isArray(data) ? data : [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Personeller yüklenemedi.')
      } finally {
        setLoadingUsers(false)
      }
    },
    [request],
  )

  useEffect(() => {
    void loadMyProfile()
    void loadTickets()
    void loadTasks()
    void loadDepartments()
    void loadMessages()
    void loadRecipients()
  }, [
    loadMyProfile,
    loadTickets,
    loadTasks,
    loadDepartments,
    loadMessages,
    loadRecipients,
  ])

  // Yeni gelen mesajları periyodik kontrol et (mesaj kutusu üstündeki sayaç için)
  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadMessages(true)
    }, 8000)
    return () => window.clearInterval(timer)
  }, [loadMessages])

  useEffect(() => {
    if (isAdmin) {
      void loadUsers(selectedDepartment)
    }
  }, [isAdmin, loadUsers, selectedDepartment])

  const resolvedCount = tickets.filter(
    (ticket) => getStatusClass(ticket.status) === 'resolved',
  ).length

  const openCount = tickets.filter(
    (ticket) => getStatusClass(ticket.status) === 'open',
  ).length

  const progressCount = tickets.filter(
    (ticket) => getStatusClass(ticket.status) === 'progress',
  ).length

  const pendingTasksCount = tasks.filter(
    (t) => t.status !== 'Tamamlandı',
  ).length

  const unreadMessagesCount = messages.filter(
    (m) => m.isIncoming && !m.isRead,
  ).length
  const incomingMessagesCount = messages.filter((m) => m.isIncoming).length
  const sentMessagesCount = messages.filter((m) => !m.isIncoming).length

  const filteredRecipients = useMemo(() => {
    if (!messageDeptFilter) return recipients
    return recipients.filter(
      (r) => String(r.departmentId ?? '') === messageDeptFilter,
    )
  }, [recipients, messageDeptFilter])

  const displayedMessages = useMemo(() => {
    if (messageTab === 'inbox') return messages.filter((m) => m.isIncoming)
    if (messageTab === 'sent') return messages.filter((m) => !m.isIncoming)
    return messages
  }, [messages, messageTab])

  const activeUsersCount = users.filter((u) => u.isActive !== false).length
  const inactiveUsersCount = users.filter((u) => u.isActive === false).length

  const filteredTickets = useMemo(() => {
    const search = ticketSearch.trim().toLocaleLowerCase('tr-TR')

    return tickets.filter((ticket) => {
      const titleText = ticket.title ?? ticket.subject ?? ''
      const matchesSearch =
        !search ||
        titleText.toLocaleLowerCase('tr-TR').includes(search) ||
        (ticket.description ?? '').toLocaleLowerCase('tr-TR').includes(search) ||
        String(ticket.id).includes(search)

      const matchesStatus =
        ticketStatus === 'Tümü' ||
        getStatusClass(ticket.status) === getStatusClass(ticketStatus)

      return matchesSearch && matchesStatus
    })
  }, [tickets, ticketSearch, ticketStatus])

  const filteredTasks = useMemo(() => {
    const search = taskSearch.trim().toLocaleLowerCase('tr-TR')
    return tasks.filter((task) => {
      const matchesSearch =
        !search ||
        task.title.toLocaleLowerCase('tr-TR').includes(search) ||
        task.description.toLocaleLowerCase('tr-TR').includes(search) ||
        (task.assignedToUserName ?? '').toLocaleLowerCase('tr-TR').includes(search)

      const matchesStatus =
        taskStatusFilter === 'Tümü' || task.status === taskStatusFilter

      return matchesSearch && matchesStatus
    })
  }, [tasks, taskSearch, taskStatusFilter])

  const filteredUsers = useMemo(() => {
    const search = userSearch.trim().toLocaleLowerCase('tr-TR')

    return users.filter((user) => {
      const matchesAccess =
        userAccessFilter === 'all' ||
        (userAccessFilter === 'active' && user.isActive !== false) ||
        (userAccessFilter === 'inactive' && user.isActive === false)

      if (!matchesAccess) return false
      if (!search) return true

      const name = `${user.firstName ?? ''} ${user.lastName ?? ''}`
      return (
        name.toLocaleLowerCase('tr-TR').includes(search) ||
        (user.email ?? '').toLocaleLowerCase('tr-TR').includes(search) ||
        (user.title ?? '').toLocaleLowerCase('tr-TR').includes(search) ||
        (user.departmentName ?? '').toLocaleLowerCase('tr-TR').includes(search)
      )
    })
  }, [users, userSearch, userAccessFilter])

  // --- Ticket Handlers ---
  async function handleCreateTicket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreating(true)
    setError('')
    setNotice('')

    try {
      await request('/SupportTickets', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDescription.trim(),
        }),
      })

      setNewTitle('')
      setNewDescription('')
      setShowCreateForm(false)
      setNotice('Destek talebi oluşturuldu.')
      await loadTickets()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Talep oluşturulamadı.')
    } finally {
      setCreating(false)
    }
  }

  async function handleStatusChange(ticket: Ticket, status: string) {
    setBusyTicketId(ticket.id)
    setError('')
    setNotice('')

    try {
      await request(`/SupportTickets/${ticket.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      })

      setNotice(`Talep #${ticket.id} durumu güncellendi.`)
      await loadTickets()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Durum güncellenemedi.')
    } finally {
      setBusyTicketId(null)
    }
  }

  async function handleDeleteTicket(ticket: Ticket) {
    const confirmed = window.confirm(
      `#${ticket.id} numaralı destek talebini silmek istiyor musunuz?`,
    )
    if (!confirmed) return

    setBusyTicketId(ticket.id)
    setError('')
    setNotice('')

    try {
      await request(`/SupportTickets/${ticket.id}`, {
        method: 'DELETE',
      })

      setTickets((current) => current.filter((item) => item.id !== ticket.id))
      setNotice(`Talep #${ticket.id} silindi.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Talep silinemedi.')
    } finally {
      setBusyTicketId(null)
    }
  }

  // --- Task Handlers ---
  async function handleCreateTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!taskAssignedUserId) {
      setError('Lütfen görevin atanacağı personeli seçin.')
      return
    }
    setCreating(true)
    setError('')
    setNotice('')

    try {
      await request('/EmployeeTasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle.trim(),
          description: taskDescription.trim(),
          assignedToUserId: taskAssignedUserId,
          priority: taskPriority,
          dueDate: taskDueDate ? new Date(taskDueDate).toISOString() : null,
        }),
      })

      setTaskTitle('')
      setTaskDescription('')
      setTaskAssignedUserId('')
      setTaskPriority('Normal')
      setTaskDueDate('')
      setShowTaskForm(false)
      setNotice('Görev personele başarıyla atandı.')
      await loadTasks()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görev atanamadı.')
    } finally {
      setCreating(false)
    }
  }

  function openTaskCommentModal(task: EmployeeTask, markCompleted = true) {
    setCommentingTicket(null)
    setCommentingTask(task)
    setCommentHtml(task.completionComment ?? '')
    setMarkTaskCompleted(markCompleted)
  }

  function openTicketCommentModal(ticket: Ticket) {
    setCommentingTask(null)
    setCommentingTicket(ticket)
    setCommentHtml(ticket.completionComment ?? '')
  }

  async function handleSaveTaskComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!commentingTask) return
    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request(`/EmployeeTasks/${commentingTask.id}/comment`, {
        method: 'PUT',
        body: JSON.stringify({
          completionComment: commentHtml,
          markCompleted: markTaskCompleted,
        }),
      })
      setNotice(
        `"${commentingTask.title}" işi için tamamlama / hizmet yorumunuz kaydedildi.`,
      )
      setCommentingTask(null)
      setCommentHtml('')
      await loadTasks()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yorum kaydedilemedi.')
    } finally {
      setSavingAdminAction(false)
    }
  }

  async function handleSaveTicketComment(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()
    if (!commentingTicket) return
    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request(`/SupportTickets/${commentingTicket.id}/comment`, {
        method: 'PUT',
        body: JSON.stringify({
          completionComment: commentHtml,
          markCompleted: true,
        }),
      })
      setNotice(
        `Talep #${commentingTicket.id} için hizmet değerlendirme yorumunuz kaydedildi.`,
      )
      setCommentingTicket(null)
      setCommentHtml('')
      await loadTickets()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yorum kaydedilemedi.')
    } finally {
      setSavingAdminAction(false)
    }
  }

  async function handleTaskStatusChange(task: EmployeeTask, status: string) {
    setBusyTaskId(task.id)
    setError('')
    setNotice('')

    try {
      await request(`/EmployeeTasks/${task.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      })
      setNotice(`"${task.title}" görevinin durumu güncellendi.`)
      await loadTasks()
      if (status === 'Tamamlandı') {
        openTaskCommentModal({ ...task, status: 'Tamamlandı' }, true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görev durumu güncellenemedi.')
    } finally {
      setBusyTaskId(null)
    }
  }

  async function handleDeleteTask(task: EmployeeTask) {
    if (!window.confirm(`"${task.title}" görevini silmek istiyor musunuz?`)) return
    setBusyTaskId(task.id)
    setError('')
    setNotice('')

    try {
      await request(`/EmployeeTasks/${task.id}`, {
        method: 'DELETE',
      })
      setTasks((prev) => prev.filter((t) => t.id !== task.id))
      setNotice('Görev silindi.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görev silinemedi.')
    } finally {
      setBusyTaskId(null)
    }
  }

  function openAssignTaskForUser(user: AppUser) {
    setTaskAssignedUserId(user.id)
    setShowTaskForm(true)
    setPage('tasks')
  }

  // --- Mesajlaşma Handlers ---
  async function handleSendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!messageReceiverId) {
      setError('Lütfen mesajın gönderileceği personeli seçin.')
      return
    }
    if (!messageContent.trim()) {
      setError('Lütfen mesaj içeriğini yazın.')
      return
    }

    setSendingMessage(true)
    setError('')
    setNotice('')

    try {
      await request('/Messages', {
        method: 'POST',
        body: JSON.stringify({
          receiverId: messageReceiverId,
          subject: messageSubject.trim() || 'Kurum İçi Mesaj',
          content: messageContent.trim(),
        }),
      })
      setMessageSubject('')
      setMessageContent('')
      setNotice('Mesajınız seçilen personele başarıyla gönderildi.')
      await loadMessages()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mesaj gönderilemedi.')
    } finally {
      setSendingMessage(false)
    }
  }

  async function handleMarkMessageRead(msg: EmployeeMessage) {
    if (!msg.isIncoming || msg.isRead) return
    setError('')

    try {
      await request(`/Messages/${msg.id}/read`, {
        method: 'PUT',
      })
      await loadMessages(true)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Mesaj durumu güncellenemedi.',
      )
    }
  }

  async function handleMarkAllMessagesRead() {
    setError('')
    setNotice('')
    try {
      await request('/Messages/read-all', {
        method: 'PUT',
      })
      setNotice('Tüm gelen mesajlar okundu olarak işaretlendi.')
      await loadMessages()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Mesajlar güncellenemedi.',
      )
    }
  }

  async function handleDeleteMessage(msg: EmployeeMessage) {
    if (!window.confirm('Bu mesajı silmek istiyor musunuz?')) return
    setError('')
    setNotice('')

    try {
      await request(`/Messages/${msg.id}`, {
        method: 'DELETE',
      })
      setMessages((prev) => prev.filter((item) => item.id !== msg.id))
      setNotice('Mesaj silindi.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mesaj silinemedi.')
    }
  }

  function handleReplyToMessage(msg: EmployeeMessage) {
    const targetUserId = msg.isIncoming ? msg.senderId : msg.receiverId
    setMessageReceiverId(targetUserId)
    const cleanSubj = (msg.subject ?? 'Kurum İçi Mesaj').replace(
      /^Ynt:\s*/i,
      '',
    )
    setMessageSubject(`Ynt: ${cleanSubj}`)
    if (msg.isIncoming && !msg.isRead) {
      void handleMarkMessageRead(msg)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // --- Department Handlers ---
  async function handleCreateDepartment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!newDepartmentName.trim()) return
    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request('/Departments', {
        method: 'POST',
        body: JSON.stringify({ name: newDepartmentName.trim() }),
      })
      setNewDepartmentName('')
      setNotice('Yeni bölüm başarıyla eklendi.')
      await loadDepartments()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bölüm eklenemedi.')
    } finally {
      setSavingAdminAction(false)
    }
  }

  async function handleUpdateDepartment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingDepartment || !editDepartmentName.trim()) return
    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request(`/Departments/${editingDepartment.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: editDepartmentName.trim() }),
      })
      setEditingDepartment(null)
      setEditDepartmentName('')
      setNotice('Bölüm adı güncellendi.')
      await loadDepartments()
      await loadUsers(selectedDepartment)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bölüm güncellenemedi.')
    } finally {
      setSavingAdminAction(false)
    }
  }

  async function handleDeleteDepartment(dept: Department) {
    if (
      !window.confirm(
        `"${dept.name}" bölümünü silmek istediğinize emin misiniz? Bu bölümdeki personellerin bölüm ataması kaldırılacaktır.`,
      )
    ) {
      return
    }
    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request(`/Departments/${dept.id}`, {
        method: 'DELETE',
      })
      setNotice(`"${dept.name}" bölümü silindi.`)
      if (selectedDepartment === String(dept.id)) {
        setSelectedDepartment('')
      }
      await loadDepartments()
      await loadUsers('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bölüm silinemedi.')
    } finally {
      setSavingAdminAction(false)
    }
  }

  // --- Personnel Admin Handlers ---
  function openEditUserModal(user: AppUser) {
    setEditingUser(user)
    setEditFirstName(user.firstName ?? '')
    setEditLastName(user.lastName ?? '')
    setEditTitle(user.title ?? '')
    setEditDepartmentId(user.departmentId ? String(user.departmentId) : '')
    setEditSalary(
      user.salary !== null && user.salary !== undefined ? String(user.salary) : '',
    )
    setEditLeaveDays(String(user.remainingLeaveDays ?? 14))
    setEditWorkStartTime(user.workStartTime ?? '09:00')
    setEditHireDate(
      user.hireDate ? new Date(user.hireDate).toISOString().slice(0, 10) : '',
    )
    setEditPhoneNumber(user.phoneNumber ?? '')
    setEditAbout(user.about ?? '')
    setEditRole(getPrimaryRole(user.roles))
    setEditIsActive(user.isActive !== false)
  }

  async function handleSaveUserDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingUser) return
    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request(`/Users/${encodeURIComponent(editingUser.id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          firstName: editFirstName.trim(),
          lastName: editLastName.trim(),
          title: editTitle.trim() || null,
          departmentId: editDepartmentId ? Number(editDepartmentId) : null,
          salary: editSalary !== '' ? Number(editSalary) : null,
          remainingLeaveDays: Number(editLeaveDays) || 0,
          workStartTime: editWorkStartTime.trim() || '09:00',
          hireDate: editHireDate ? new Date(editHireDate).toISOString() : null,
          phoneNumber: editPhoneNumber.trim() || null,
          about: editAbout.trim() || null,
          role: editRole,
          isActive: editIsActive,
        }),
      })

      setNotice(
        `${editFirstName} ${editLastName} adlı personelin bilgileri güncellendi.`,
      )
      setEditingUser(null)
      await loadUsers(selectedDepartment)
      await loadDepartments()
      if (myProfile && editingUser.id === myProfile.id) {
        await loadMyProfile()
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Personel bilgileri güncellenemedi.',
      )
    } finally {
      setSavingAdminAction(false)
    }
  }

  function openPromoteModal(user: AppUser) {
    setPromotingUser(user)
    setPromoteTitle(user.title ?? '')
    setPromoteRole(getPrimaryRole(user.roles))
    setPromoteDepartmentId(user.departmentId ? String(user.departmentId) : '')
    setPromoteSalary(
      user.salary !== null && user.salary !== undefined ? String(user.salary) : '',
    )
  }

  async function handleSavePromotion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!promotingUser) return
    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request(`/Users/${encodeURIComponent(promotingUser.id)}/promote`, {
        method: 'PUT',
        body: JSON.stringify({
          title: promoteTitle.trim() || null,
          role: promoteRole,
          departmentId: promoteDepartmentId ? Number(promoteDepartmentId) : null,
          salary: promoteSalary !== '' ? Number(promoteSalary) : null,
        }),
      })

      setNotice(
        `${promotingUser.firstName ?? ''} ${promotingUser.lastName ?? ''} için terfi ve yetkilendirme kaydedildi.`,
      )
      setPromotingUser(null)
      await loadUsers(selectedDepartment)
      await loadDepartments()
      if (myProfile && promotingUser.id === myProfile.id) {
        await loadMyProfile()
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Terfi işlemi tamamlanamadı.',
      )
    } finally {
      setSavingAdminAction(false)
    }
  }

  async function handleToggleUserAccess(user: AppUser) {
    const currentlyActive = user.isActive !== false
    const fullName =
      `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() ||
      user.email ||
      'Personel'

    const confirmMsg = currentlyActive
      ? `${fullName} adlı personelin işten ayrılması/çıkarılması nedeniyle sistem erişimini kapatmak istiyor musunuz?`
      : `${fullName} adlı personelin sistem erişimini tekrar açmak istiyor musunuz?`

    if (!window.confirm(confirmMsg)) return

    setBusyUserId(user.id)
    setError('')
    setNotice('')

    try {
      await request(`/Users/${encodeURIComponent(user.id)}/access`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !currentlyActive }),
      })

      setNotice(
        !currentlyActive
          ? `${fullName} adlı personelin erişimi yeniden açıldı.`
          : `${fullName} adlı personelin erişimi kapatıldı.`,
      )
      await loadUsers(selectedDepartment)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erişim durumu değiştirilemedi.')
    } finally {
      setBusyUserId(null)
    }
  }

  function openPhotoModal(user: AppUser) {
    setPhotoUser(user)
    setPhotoPreview(user.profilePictureUrl ?? '')
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Lütfen geçerli bir resim dosyası (PNG, JPG, WEBP) seçin.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxSize = 320
        let width = img.width
        let height = img.height

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width)
          width = maxSize
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height)
          height = maxSize
        }

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height)
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
          setPhotoPreview(dataUrl)
        } else if (typeof reader.result === 'string') {
          setPhotoPreview(reader.result)
        }
      }
      if (typeof reader.result === 'string') {
        img.src = reader.result
      }
    }
    reader.readAsDataURL(file)
  }

  async function handleSavePhoto(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!photoUser || !photoPreview.trim()) return

    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request(`/Users/${encodeURIComponent(photoUser.id)}/photo`, {
        method: 'PUT',
        body: JSON.stringify({ profilePictureUrl: photoPreview.trim() }),
      })

      setNotice('Personel fotoğrafı başarıyla kaydedildi.')
      setPhotoUser(null)
      await loadUsers(selectedDepartment)
      if (myProfile && photoUser.id === myProfile.id) {
        await loadMyProfile()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fotoğraf güncellenemedi.')
    } finally {
      setSavingAdminAction(false)
    }
  }

  async function handleDeletePhoto(targetUser: AppUser) {
    if (
      !window.confirm(
        `${targetUser.firstName ?? ''} ${targetUser.lastName ?? ''} adlı personelin fotoğrafını silmek istiyor musunuz?`,
      )
    ) {
      return
    }

    setSavingAdminAction(true)
    setError('')
    setNotice('')

    try {
      await request(`/Users/${encodeURIComponent(targetUser.id)}/photo`, {
        method: 'DELETE',
      })

      setNotice('Personel fotoğrafı silindi.')
      setPhotoPreview('')
      setPhotoUser(null)
      await loadUsers(selectedDepartment)
      if (myProfile && targetUser.id === myProfile.id) {
        await loadMyProfile()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fotoğraf silinemedi.')
    } finally {
      setSavingAdminAction(false)
    }
  }

  function renderUserAvatar(user?: Partial<AppUser> | null, className = '') {
    if (user?.profilePictureUrl) {
      return (
        <img
          src={user.profilePictureUrl}
          alt={`${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Profil'}
          className={`avatar-img ${className}`}
        />
      )
    }
    return <div className={`avatar ${className}`}>{getInitials(user)}</div>
  }

  function renderTicketRows(items: Ticket[]) {
    if (loadingTickets) {
      return (
        <div className="table-message">
          <span className="spinner" /> Destek talepleri yükleniyor...
        </div>
      )
    }

    if (items.length === 0) {
      return (
        <div className="empty-state">
          <span className="empty-icon">▤</span>
          <strong>Destek talebi bulunamadı</strong>
          <p>Filtreleri değiştirebilir veya yeni bir talep oluşturabilirsiniz.</p>
        </div>
      )
    }

    const dtKey = items
      .map(
        (t) =>
          `${t.id}:${t.status ?? ''}:${t.completionComment ?? ''}:${busyTicketId === t.id}`,
      )
      .join('|')

    return (
      <JQueryDataTable dataKey={`tickets-${dtKey}`} pageLength={10}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Talep</th>
              <th>Açıklama & Hizmet Yorumu</th>
              <th>Durum</th>
              <th>Oluşturulma</th>
              <th>İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {items.map((ticket) => {
              const ticketTitle =
                ticket.title ?? ticket.subject ?? 'Başlıksız talep'
              const busy = busyTicketId === ticket.id

              return (
                <tr key={ticket.id}>
                  <td>
                    <div className="ticket-cell">
                      <span className="ticket-id">#{ticket.id}</span>
                      <strong>{ticketTitle}</strong>
                    </div>
                  </td>
                  <td className="description-cell">
                    <div>{ticket.description || 'Açıklama yok'}</div>
                    {ticket.completionComment && (
                      <div className="completion-comment-box">
                        <span className="comment-label">
                          ✓ Hizmet / Tamamlama Yorumu:
                        </span>
                        <div
                          className="comment-html"
                          dangerouslySetInnerHTML={{
                            __html: ticket.completionComment,
                          }}
                        />
                      </div>
                    )}
                  </td>
                  <td>
                    {isAdmin ? (
                      <select
                        className={`status-select ${getStatusClass(ticket.status)}`}
                        value={ticket.status ?? 'Açık'}
                        disabled={busy}
                        onChange={(e) =>
                          void handleStatusChange(ticket, e.target.value)
                        }
                        aria-label={`${ticketTitle} durumunu değiştir`}
                      >
                        {ticketStatuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`status-badge ${getStatusClass(ticket.status)}`}
                      >
                        <span className="status-dot" />
                        {ticket.status ?? 'Açık'}
                      </span>
                    )}
                  </td>
                  <td className="date-cell">
                    {formatDate(ticket.createdAt ?? ticket.createdDate)}
                  </td>
                  <td>
                    <div className="action-btn-group">
                      <button
                        type="button"
                        className="secondary-button btn-sm"
                        onClick={() => openTicketCommentModal(ticket)}
                        title="CKEditor ile hizmete yorum yap / değerlendir"
                      >
                        ✎ {ticket.completionComment ? 'Yorumu Düzenle' : 'Hizmete Yorum Yap'}
                      </button>
                      {isAdmin && (
                        <button
                          className="icon-button danger-button"
                          type="button"
                          title="Talebi sil"
                          aria-label={`Talep ${ticket.id} sil`}
                          disabled={busy}
                          onClick={() => void handleDeleteTicket(ticket)}
                        >
                          {busy ? '…' : '×'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </JQueryDataTable>
    )
  }

  const pageTitle =
    page === 'overview'
      ? 'Genel Bakış'
      : page === 'about'
        ? 'Hakkımda (Personel Bilgilerim)'
        : page === 'messages'
          ? 'Personeller Arası Mesajlaşma'
          : page === 'tasks'
            ? isManagerOrAdmin
              ? 'Görev Atama ve Takip'
              : 'Görevlerim'
            : page === 'tickets'
              ? 'Destek Talepleri'
              : page === 'departments'
                ? 'Bölüm (Departman) Yönetimi'
                : 'Admin Personel Yönetim Paneli'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">IT</div>
          <div className="brand-copy">
            <strong>IT Kurumsal</strong>
            <span>İş Akışı ve Yönetim</span>
          </div>
        </div>

        <div className="sidebar-section-label">Çalışma Alanı</div>
        <nav className="sidebar-nav">
          <button
            className={`nav-item ${page === 'overview' ? 'active' : ''}`}
            onClick={() => setPage('overview')}
          >
            <span className="nav-icon">▦</span>
            <span>Genel Bakış</span>
          </button>

          <button
            className={`nav-item ${page === 'about' ? 'active' : ''}`}
            onClick={() => setPage('about')}
          >
            <span className="nav-icon">◉</span>
            <span>Hakkımda</span>
          </button>

          <button
            className={`nav-item ${page === 'messages' ? 'active' : ''}`}
            onClick={() => setPage('messages')}
          >
            <span className="nav-icon">✉</span>
            <span>Mesaj Kutusu</span>
            {unreadMessagesCount > 0 && (
              <span className="nav-count nav-count-unread">
                {unreadMessagesCount}
              </span>
            )}
          </button>

          <button
            className={`nav-item ${page === 'tasks' ? 'active' : ''}`}
            onClick={() => setPage('tasks')}
          >
            <span className="nav-icon">✓</span>
            <span>{isManagerOrAdmin ? 'Görev Atama & Takip' : 'Görevlerim'}</span>
            {pendingTasksCount > 0 && (
              <span className="nav-count">{pendingTasksCount}</span>
            )}
          </button>

          <button
            className={`nav-item ${page === 'tickets' ? 'active' : ''}`}
            onClick={() => setPage('tickets')}
          >
            <span className="nav-icon">▤</span>
            <span>Destek Talepleri</span>
            {openCount > 0 && <span className="nav-count">{openCount}</span>}
          </button>

          {isAdmin && (
            <>
              <div className="sidebar-section-label admin-label">
                Admin Yönetim Paneli
              </div>
              <button
                className={`nav-item ${page === 'users' ? 'active' : ''}`}
                onClick={() => setPage('users')}
              >
                <span className="nav-icon">♙</span>
                <span>Personel & Yetki Yönetimi</span>
              </button>
              <button
                className={`nav-item ${page === 'departments' ? 'active' : ''}`}
                onClick={() => setPage('departments')}
              >
                <span className="nav-icon">⊞</span>
                <span>Bölüm Yönetimi</span>
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-profile">
            {renderUserAvatar(myProfile)}
            <div className="profile-info">
              <strong>{displayName}</strong>
              <span>{isAdmin ? 'Admin / Yönetici' : title || 'Personel'}</span>
            </div>
            <button
              className="logout-button"
              onClick={onLogout}
              title="Çıkış yap"
            >
              ↗
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>IT</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{pageTitle}</strong>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className={`messagebox-button ${page === 'messages' ? 'active' : ''}`}
              onClick={() => setPage('messages')}
              title="Mesaj Kutusunu Aç"
            >
              <span className="messagebox-icon">✉</span>
              <span className="messagebox-label">Mesaj Kutusu</span>
              <span
                className={`messagebox-badge ${unreadMessagesCount > 0 ? 'has-unread' : ''}`}
              >
                {unreadMessagesCount}
              </span>
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => setPage('about')}
            >
              Hakkımda
            </button>
            <span className="connection-indicator">
              <span /> Sistem aktif
            </span>
            {renderUserAvatar(myProfile, 'topbar-avatar')}
          </div>
        </header>

        <div className="page-content">
          {(error || notice) && (
            <div
              className={`alert page-alert ${error ? 'alert-error' : 'alert-success'}`}
              role={error ? 'alert' : 'status'}
            >
              <span>{error ? '!' : '✓'}</span>
              <div>{error || notice}</div>
              <button
                className="alert-dismiss"
                onClick={() => {
                  setError('')
                  setNotice('')
                }}
                aria-label="Mesajı kapat"
              >
                ×
              </button>
            </div>
          )}

          {/* ==================== GENEL BAKIŞ ==================== */}
          {page === 'overview' && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Genel Bakış</h1>
                  <p className="page-subtitle">
                    Merhaba {firstName || 'kullanıcı'}, çalışma alanınızın ve
                    kişisel bilgilerinizin özeti.
                  </p>
                </div>
                <div className="heading-actions">
                  {isAdmin && myProfile && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => openEditUserModal(myProfile)}
                    >
                      ✎ Bilgilerimi Düzenle
                    </button>
                  )}
                  <button
                    className="secondary-button"
                    onClick={() => setPage('about')}
                  >
                    ◉ Hakkımda Bilgilerim
                  </button>
                  <button
                    className="primary-button"
                    onClick={() => {
                      setPage('tickets')
                      setShowCreateForm(true)
                    }}
                  >
                    <span>＋</span> Yeni destek talebi
                  </button>
                </div>
              </div>

              {/* Kişisel Özet Bandı */}
              {myProfile && (
                <section className="personal-summary-banner">
                  <div className="personal-summary-user">
                    {renderUserAvatar(myProfile, 'avatar-lg')}
                    <div>
                      <strong>
                        {myProfile.firstName} {myProfile.lastName}
                      </strong>
                      <span>
                        {myProfile.title || 'Unvan belirtilmedi'} •{' '}
                        {myProfile.departmentName || 'Bölüm atanmadı'}
                      </span>
                    </div>
                  </div>
                  <div className="personal-summary-metrics">
                    <div className="summary-metric">
                      <span>İşe Başlama Saati</span>
                      <strong>{myProfile.workStartTime || '09:00'}</strong>
                    </div>
                    <div className="summary-metric">
                      <span>Kalan İzin Hakkı</span>
                      <strong>{myProfile.remainingLeaveDays ?? 14} Gün</strong>
                    </div>
                    <div className="summary-metric">
                      <span>Maaş Bilgisi</span>
                      <strong>{formatCurrency(myProfile.salary)}</strong>
                    </div>
                  </div>
                </section>
              )}

              <section className="stats-grid">
                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Aktif Görevler</span>
                    <span className="stat-icon blue">✓</span>
                  </div>
                  <strong className="stat-value">{pendingTasksCount}</strong>
                  <span className="stat-caption">Tamamlanmayı bekleyen görev</span>
                  <div className="stat-bottom-line blue-line" />
                </article>

                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Açık Talepler</span>
                    <span className="stat-icon orange">◷</span>
                  </div>
                  <strong className="stat-value">{openCount}</strong>
                  <span className="stat-caption">İşlem bekleyen talepler</span>
                  <div className="stat-bottom-line orange-line" />
                </article>

                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">İşlemde</span>
                    <span className="stat-icon purple">↻</span>
                  </div>
                  <strong className="stat-value">{progressCount}</strong>
                  <span className="stat-caption">Üzerinde çalışılan talepler</span>
                  <div className="stat-bottom-line purple-line" />
                </article>

                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Çözülen Talepler</span>
                    <span className="stat-icon green">✓</span>
                  </div>
                  <strong className="stat-value">{resolvedCount}</strong>
                  <span className="stat-caption">Tamamlanan destek talepleri</span>
                  <div className="stat-bottom-line green-line" />
                </article>
              </section>

              {isAdmin && (
                <section className="overview-secondary">
                  <div className="section-heading">
                    <div>
                      <h2>Admin Yönetim Özeti</h2>
                      <p>
                        Personel, bölüm, görev atama, terfi ve erişim yönetimi
                        kısayolları.
                      </p>
                    </div>
                    <div className="heading-actions">
                      <button
                        className="secondary-button"
                        onClick={() => setPage('departments')}
                      >
                        ⊞ Bölüm Ekle / Yönet
                      </button>
                      <button
                        className="primary-button"
                        onClick={() => setPage('users')}
                      >
                        ♙ Admin Yönetim Paneline Git
                      </button>
                    </div>
                  </div>
                  <div className="overview-mini-grid three-cols">
                    <div className="mini-stat" onClick={() => setPage('users')}>
                      <span className="mini-stat-icon">♙</span>
                      <div>
                        <span>Aktif Personel</span>
                        <strong>
                          {activeUsersCount} / {users.length}
                        </strong>
                      </div>
                    </div>
                    <div
                      className="mini-stat"
                      onClick={() => setPage('departments')}
                    >
                      <span className="mini-stat-icon">⊞</span>
                      <div>
                        <span>Bölüm (Departman) Sayısı</span>
                        <strong>{departments.length}</strong>
                      </div>
                    </div>
                    <div className="mini-stat" onClick={() => setPage('tasks')}>
                      <span className="mini-stat-icon">✓</span>
                      <div>
                        <span>Toplam Atanan Görev</span>
                        <strong>{tasks.length}</strong>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              <section className="content-card">
                <div className="section-heading">
                  <div>
                    <h2>Son destek talepleri</h2>
                    <p>En güncel destek taleplerinizin özeti.</p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => setPage('tickets')}
                  >
                    Tüm talepler
                  </button>
                </div>
                {renderTicketRows(
                  [...tickets]
                    .sort(
                      (a, b) =>
                        new Date(b.createdAt ?? b.createdDate ?? 0).getTime() -
                        new Date(a.createdAt ?? a.createdDate ?? 0).getTime(),
                    )
                    .slice(0, 5),
                )}
              </section>
            </>
          )}

          {/* ==================== HAKKIMDA (PERSONEL PROFİL SAYFASI) ==================== */}
          {page === 'about' && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Hakkımda</h1>
                  <p className="page-subtitle">
                    Kişisel özlük bilgileriniz, maaş, kalan izin hakkı, mesai
                    başlangıç saati ve görev bilgileriniz.
                  </p>
                </div>
                <div className="heading-actions">
                  {isAdmin && myProfile && (
                    <>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => openPhotoModal(myProfile)}
                      >
                        Fotoğrafımı Güncelle
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => openEditUserModal(myProfile)}
                      >
                        Bilgilerimi Güncelle
                      </button>
                    </>
                  )}
                  <button
                    className="secondary-button"
                    onClick={() => void loadMyProfile()}
                    disabled={loadingProfile}
                  >
                    ↻ Bilgileri Yenile
                  </button>
                </div>
              </div>

              {loadingProfile && !myProfile ? (
                <div className="content-card">
                  <div className="table-message">
                    <span className="spinner" /> Kişisel bilgileriniz
                    yükleniyor...
                  </div>
                </div>
              ) : (
                <>
                  <section className="content-card about-hero-card">
                    <div className="about-profile-header">
                      {renderUserAvatar(myProfile, 'avatar-xl')}
                      <div className="about-profile-meta">
                        <div className="about-name-row">
                          <h2>
                            {`${myProfile?.firstName ?? firstName} ${myProfile?.lastName ?? lastName}`.trim() ||
                              'Personel'}
                          </h2>
                          <span className="role-badge">
                            {getRoleLabel(myProfile?.roles ?? roles)}
                          </span>
                          <span
                            className={`access-badge ${myProfile?.isActive === false ? 'inactive' : 'active'}`}
                          >
                            {myProfile?.isActive === false
                              ? 'Erişim Kapalı'
                              : 'Aktif Çalışan'}
                          </span>
                        </div>
                        <p className="about-title-line">
                          <strong>{myProfile?.title || 'Unvan atanmamış'}</strong>
                          <span>•</span>
                          <span>
                            {myProfile?.departmentName || 'Bölüm atanmamış'}
                          </span>
                        </p>
                        {myProfile?.about && (
                          <p className="about-bio-text">{myProfile.about}</p>
                        )}
                      </div>
                    </div>
                  </section>

                  <section className="stats-grid">
                    <article className="stat-card">
                      <div className="stat-top">
                        <span className="stat-label">Güncel Maaş</span>
                        <span className="stat-icon green">₺</span>
                      </div>
                      <strong className="stat-value stat-value-md">
                        {formatCurrency(myProfile?.salary)}
                      </strong>
                      <span className="stat-caption">Aylık net/brüt maaş bilgisi</span>
                      <div className="stat-bottom-line green-line" />
                    </article>

                    <article className="stat-card">
                      <div className="stat-top">
                        <span className="stat-label">Kalan İzin Hakkı</span>
                        <span className="stat-icon blue">☀</span>
                      </div>
                      <strong className="stat-value">
                        {myProfile?.remainingLeaveDays ?? 14} Gün
                      </strong>
                      <span className="stat-caption">
                        Kullanılabilir yıllık izin bakiyesi
                      </span>
                      <div className="stat-bottom-line blue-line" />
                    </article>

                    <article className="stat-card">
                      <div className="stat-top">
                        <span className="stat-label">İşe Başlama Saati</span>
                        <span className="stat-icon orange">◷</span>
                      </div>
                      <strong className="stat-value stat-value-md">
                        {myProfile?.workStartTime || '09:00'}
                      </strong>
                      <span className="stat-caption">Günlük mesai başlangıç saati</span>
                      <div className="stat-bottom-line orange-line" />
                    </article>

                    <article className="stat-card">
                      <div className="stat-top">
                        <span className="stat-label">İşe Giriş Tarihi</span>
                        <span className="stat-icon purple">📅</span>
                      </div>
                      <strong className="stat-value stat-value-sm">
                        {formatShortDate(myProfile?.hireDate)}
                      </strong>
                      <span className="stat-caption">Kuruma katılış tarihi</span>
                      <div className="stat-bottom-line purple-line" />
                    </article>
                  </section>

                  <section className="content-card">
                    <div className="section-heading">
                      <div>
                        <h2>Detaylı Personel Bilgileri</h2>
                        <p>
                          Sistemde kayıtlı olan özlük, iletişim ve organizasyon
                          bilgileriniz.
                        </p>
                      </div>
                    </div>
                    <div className="info-detail-grid">
                      <div className="info-detail-item">
                        <span>Ad Soyad</span>
                        <strong>
                          {myProfile?.firstName} {myProfile?.lastName}
                        </strong>
                      </div>
                      <div className="info-detail-item">
                        <span>E-posta Adresi</span>
                        <strong>{myProfile?.email || email}</strong>
                      </div>
                      <div className="info-detail-item">
                        <span>Telefon Numarası</span>
                        <strong>{myProfile?.phoneNumber || 'Belirtilmedi'}</strong>
                      </div>
                      <div className="info-detail-item">
                        <span>Bölüm / Departman</span>
                        <strong>
                          {myProfile?.departmentName || 'Bölüm atanmamış'}
                        </strong>
                      </div>
                      <div className="info-detail-item">
                        <span>Unvan / Pozisyon</span>
                        <strong>{myProfile?.title || 'Belirtilmedi'}</strong>
                      </div>
                      <div className="info-detail-item">
                        <span>Sistem Yetkisi</span>
                        <strong>
                          {(myProfile?.roles ?? roles).join(', ') || 'Employee'}
                        </strong>
                      </div>
                      <div className="info-detail-item">
                        <span>İşe Başlama Saati</span>
                        <strong>{myProfile?.workStartTime || '09:00'}</strong>
                      </div>
                      <div className="info-detail-item">
                        <span>Kalan İzin Hakkı</span>
                        <strong>{myProfile?.remainingLeaveDays ?? 14} Gün</strong>
                      </div>
                      <div className="info-detail-item">
                        <span>Maaş</span>
                        <strong>{formatCurrency(myProfile?.salary)}</strong>
                      </div>
                    </div>
                  </section>

                  <section className="content-card">
                    <div className="section-heading">
                      <div>
                        <h2>Atanan Görevlerim</h2>
                        <p>Yöneticiniz tarafından size atanan güncel görevler.</p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => setPage('tasks')}
                      >
                        Tüm görevleri görüntüle
                      </button>
                    </div>
                    {tasks.length === 0 ? (
                      <div className="empty-state">
                        <span className="empty-icon">✓</span>
                        <strong>Henüz atanmış bir göreviniz bulunmuyor.</strong>
                      </div>
                    ) : (
                      <JQueryDataTable
                        dataKey={`about-tasks-${tasks.map((t) => `${t.id}:${t.status}:${t.completionComment ?? ''}`).join('|')}`}
                        pageLength={5}
                      >
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Görev & Tamamlama Yorumu</th>
                              <th>Öncelik</th>
                              <th>Teslim Tarihi</th>
                              <th>Durum</th>
                              <th>Hizmet Yorumu (CKEditor)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tasks.map((task) => (
                              <tr key={task.id}>
                                <td>
                                  <div className="ticket-cell">
                                    <strong>{task.title}</strong>
                                    <span className="muted-sub">
                                      {task.description}
                                    </span>
                                    {task.completionComment && (
                                      <div className="completion-comment-box">
                                        <span className="comment-label">
                                          ✓ İşçi Hizmet / Tamamlama Yorumu:
                                        </span>
                                        <div
                                          className="comment-html"
                                          dangerouslySetInnerHTML={{
                                            __html: task.completionComment,
                                          }}
                                        />
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className={`priority-badge ${getPriorityClass(task.priority)}`}
                                  >
                                    {task.priority}
                                  </span>
                                </td>
                                <td className="date-cell">
                                  {task.dueDate
                                    ? formatShortDate(task.dueDate)
                                    : 'Belirtilmedi'}
                                </td>
                                <td>
                                  <select
                                    className={`status-select ${getStatusClass(task.status)}`}
                                    value={task.status}
                                    disabled={busyTaskId === task.id}
                                    onChange={(e) =>
                                      void handleTaskStatusChange(
                                        task,
                                        e.target.value,
                                      )
                                    }
                                  >
                                    {taskStatuses.map((s) => (
                                      <option key={s} value={s}>
                                        {s}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="secondary-button btn-sm"
                                    onClick={() =>
                                      openTaskCommentModal(task, true)
                                    }
                                  >
                                    ✎{' '}
                                    {task.completionComment
                                      ? 'Yorumu Düzenle'
                                      : 'İşi Tamamla & Yorum Yap'}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </JQueryDataTable>
                    )}
                  </section>
                </>
              )}
            </>
          )}

          {/* ==================== MESAJ KUTUSU (PERSONELLER ARASI MESAJLAŞMA) ==================== */}
          {page === 'messages' && (
            <>
              <div className="overview-mini-grid three-cols">
                <article className="mini-card">
                  <span>Gelen Kutusu</span>
                  <strong>{incomingMessagesCount}</strong>
                </article>
                <article className="mini-card">
                  <span>Okunmamış Gelen Mesaj</span>
                  <strong>{unreadMessagesCount}</strong>
                </article>
                <article className="mini-card">
                  <span>Gönderilen Mesajlar</span>
                  <strong>{sentMessagesCount}</strong>
                </article>
              </div>

              <section className="content-card">
                <div className="section-heading">
                  <div>
                    <h2>Yeni Mesaj Gönder</h2>
                    <p>
                      Aşağıdaki listeden hangi personele mesaj göndermek istediğinizi
                      seçin ve mesajınızı iletin.
                    </p>
                  </div>
                </div>

                <form className="ticket-form" onSubmit={handleSendMessage}>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="message-dept-filter">
                        Bölüme Göre Personel Filtrele
                      </label>
                      <select
                        id="message-dept-filter"
                        value={messageDeptFilter}
                        onChange={(e) => setMessageDeptFilter(e.target.value)}
                      >
                        <option value="ALL">Tüm Bölümler ({recipients.length} Personel)</option>
                        {Array.from(
                          new Set(
                            recipients.map(
                              (r) => r.departmentName || 'Bölüm atanmamış',
                            ),
                          ),
                        ).map((deptName) => (
                          <option key={deptName} value={deptName}>
                            {deptName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="message-receiver">
                        Alıcı Personel Seçimi *
                      </label>
                      <select
                        id="message-receiver"
                        value={messageReceiverId}
                        onChange={(e) => setMessageReceiverId(e.target.value)}
                        required
                      >
                        <option value="">-- Mesaj Gönderilecek Personeli Seçin --</option>
                        {filteredRecipients.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.firstName} {person.lastName} —{' '}
                            {person.departmentName || 'Bölüm Yok'} (
                            {person.title || 'Personel'}) [{person.email}]
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {filteredRecipients.length > 0 && (
                    <div className="recipient-chips-box">
                      <span className="recipient-chips-label">
                        Hızlı Personel Seçimi:
                      </span>
                      <div className="recipient-chips">
                        {filteredRecipients.map((person) => {
                          const selected = messageReceiverId === person.id;
                          return (
                            <button
                              key={person.id}
                              type="button"
                              className={`recipient-chip ${selected ? 'active' : ''}`}
                              onClick={() => setMessageReceiverId(person.id)}
                            >
                              {person.profilePictureUrl ? (
                                <img
                                  src={person.profilePictureUrl}
                                  alt={person.firstName}
                                  className="recipient-chip-avatar"
                                />
                              ) : (
                                <span className="recipient-chip-initials">
                                  {getInitials(person)}
                                </span>
                              )}
                              <span className="recipient-chip-info">
                                <strong>
                                  {person.firstName} {person.lastName}
                                </strong>
                                <small>
                                  {person.departmentName || 'Bölüm Yok'} •{' '}
                                  {person.title || 'Personel'}
                                </small>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="field">
                    <label htmlFor="message-subject">Mesaj Konusu *</label>
                    <input
                      id="message-subject"
                      type="text"
                      value={messageSubject}
                      onChange={(e) => setMessageSubject(e.target.value)}
                      placeholder="Örn: Haftalık vardiya planı ve proje teslimi hakkında"
                      maxLength={200}
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="message-content">Mesaj İçeriği *</label>
                    <textarea
                      id="message-content"
                      rows={4}
                      value={messageContent}
                      onChange={(e) => setMessageContent(e.target.value)}
                      placeholder="Seçilen personele iletmek istediğiniz mesajı buraya yazın..."
                      maxLength={4000}
                      required
                    />
                  </div>

                  <div className="form-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        setMessageSubject('');
                        setMessageContent('');
                      }}
                    >
                      Temizle
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={sendingMessage || !messageReceiverId}
                    >
                      {sendingMessage ? 'Gönderiliyor...' : '✉ Mesajı Gönder'}
                    </button>
                  </div>
                </form>
              </section>

              <section className="content-card">
                <div className="section-heading">
                  <div>
                    <h2>Mesaj Kutusu</h2>
                    <p>
                      Gelen ve gönderilen mesajlarınızı buradan takip edebilir,
                      yanıtlayabilir veya okundu olarak işaretleyebilirsiniz.
                    </p>
                  </div>
                  <div className="action-btn-group">
                    {unreadMessagesCount > 0 && (
                      <button
                        type="button"
                        className="success-outline-button"
                        onClick={() => void handleMarkAllMessagesRead()}
                      >
                        ✓ Tümünü Okundu İşaretle ({unreadMessagesCount})
                      </button>
                    )}
                    <button
                      type="button"
                      className="secondary-button btn-sm"
                      onClick={() => void loadMessages()}
                    >
                      ↻ Yenile
                    </button>
                  </div>
                </div>

                <div className="table-toolbar">
                  <div className="filter-pills">
                    <button
                      type="button"
                      className={`filter-pill ${messageTab === 'inbox' ? 'active' : ''}`}
                      onClick={() => setMessageTab('inbox')}
                    >
                      Gelen Kutusu ({incomingMessagesCount}
                      {unreadMessagesCount > 0 ? ` • ${unreadMessagesCount} Yeni` : ''})
                    </button>
                    <button
                      type="button"
                      className={`filter-pill ${messageTab === 'sent' ? 'active' : ''}`}
                      onClick={() => setMessageTab('sent')}
                    >
                      Gönderilen Mesajlar ({sentMessagesCount})
                    </button>
                    <button
                      type="button"
                      className={`filter-pill ${messageTab === 'all' ? 'active' : ''}`}
                      onClick={() => setMessageTab('all')}
                    >
                      Tüm Mesajlar ({messages.length})
                    </button>
                  </div>
                </div>

                {loadingMessages ? (
                  <div className="table-message">
                    <div className="spinner" />
                    <span>Mesajlar yükleniyor...</span>
                  </div>
                ) : displayedMessages.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon">✉</span>
                    <strong>Bu görünümde henüz mesaj bulunmuyor.</strong>
                    <p>
                      Yukarıdaki formdan personel seçerek hemen yeni bir mesaj
                      gönderebilirsiniz.
                    </p>
                  </div>
                ) : (
                  <JQueryDataTable
                    dataKey={`messages-${messageTab}-${displayedMessages.map((m) => `${m.id}:${m.isRead}`).join('|')}`}
                    pageLength={10}
                  >
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Yön / Durum</th>
                          <th>Gönderen Personel</th>
                          <th>Alıcı Personel</th>
                          <th>Konu & Mesaj İçeriği</th>
                          <th>Tarih</th>
                          <th>İşlemler</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayedMessages.map((msg) => {
                          const isUnreadIncoming = msg.isIncoming && !msg.isRead;
                          return (
                            <tr
                              key={msg.id}
                              className={isUnreadIncoming ? 'message-unread-row' : ''}
                            >
                              <td>
                                <div className="action-btn-group">
                                  <span
                                    className={`status-badge ${msg.isIncoming ? 'status-inprogress' : 'status-completed'}`}
                                  >
                                    {msg.isIncoming ? '⬇ Gelen' : '⬆ Gönderilen'}
                                  </span>
                                  {msg.isIncoming ? (
                                    <span
                                      className={`priority-badge ${msg.isRead ? 'priority-low' : 'priority-high'}`}
                                    >
                                      {msg.isRead ? 'Okundu' : '● Yeni Mesaj'}
                                    </span>
                                  ) : (
                                    <span
                                      className={`priority-badge ${msg.isRead ? 'priority-low' : 'priority-medium'}`}
                                    >
                                      {msg.isRead ? '✓ Karşı Taraf Okudu' : 'İletildi'}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div className="user-cell">
                                  {msg.senderPhoto ? (
                                    <img
                                      src={msg.senderPhoto}
                                      alt={msg.senderName}
                                      className="table-avatar"
                                    />
                                  ) : (
                                    <div className="table-avatar-placeholder">
                                      {msg.senderName.slice(0, 2).toUpperCase()}
                                    </div>
                                  )}
                                  <div className="ticket-cell">
                                    <strong>{msg.senderName}</strong>
                                    <span className="muted-sub">
                                      {msg.senderDepartment || 'Bölüm Yok'} •{' '}
                                      {msg.senderTitle || 'Personel'}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <div className="user-cell">
                                  {msg.receiverPhoto ? (
                                    <img
                                      src={msg.receiverPhoto}
                                      alt={msg.receiverName}
                                      className="table-avatar"
                                    />
                                  ) : (
                                    <div className="table-avatar-placeholder">
                                      {msg.receiverName.slice(0, 2).toUpperCase()}
                                    </div>
                                  )}
                                  <div className="ticket-cell">
                                    <strong>{msg.receiverName}</strong>
                                    <span className="muted-sub">
                                      {msg.receiverDepartment || 'Bölüm Yok'} •{' '}
                                      {msg.receiverTitle || 'Personel'}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <div className="ticket-cell">
                                  <strong>{msg.subject}</strong>
                                  <span className="message-body-text">
                                    {msg.content}
                                  </span>
                                </div>
                              </td>
                              <td className="date-cell">
                                {formatDate(msg.createdAt)}
                              </td>
                              <td>
                                <div className="action-btn-group">
                                  {isUnreadIncoming && (
                                    <button
                                      type="button"
                                      className="success-outline-button"
                                      onClick={() =>
                                        void handleMarkMessageRead(msg)
                                      }
                                    >
                                      ✓ Okundu
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="secondary-button btn-sm"
                                    onClick={() => handleReplyToMessage(msg)}
                                  >
                                    ↩ Yanıtla
                                  </button>
                                  <button
                                    type="button"
                                    className="danger-outline-button"
                                    onClick={() =>
                                      void handleDeleteMessage(msg)
                                    }
                                  >
                                    Sil
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </JQueryDataTable>
                )}
              </section>
            </>
          )}

          {/* ==================== GÖREV ATAMA & GÖREVLERİM ==================== */}
          {page === 'tasks' && (
            <>
              <div className="page-heading">
                <div>
                  <h1>
                    {isManagerOrAdmin ? 'Görev Atama ve Takip' : 'Görevlerim'}
                  </h1>
                  <p className="page-subtitle">
                    {isManagerOrAdmin
                      ? 'Personellere yeni görevler atayın ve tamamlanma durumlarını takip edin.'
                      : 'Size atanan görevleri inceleyin ve durumlarını güncelleyin.'}
                  </p>
                </div>
                {isManagerOrAdmin && (
                  <button
                    className="primary-button"
                    onClick={() => setShowTaskForm((prev) => !prev)}
                  >
                    <span>{showTaskForm ? '×' : '＋'}</span>
                    {showTaskForm ? 'Formu kapat' : 'Personele Görev Ata'}
                  </button>
                )}
              </div>

              {isManagerOrAdmin && showTaskForm && (
                <section className="content-card create-card">
                  <div className="section-heading">
                    <div>
                      <h2>Personele Yeni Görev Ata</h2>
                      <p>
                        Görev atanacak personeli, öncelik düzeyini ve görev
                        detaylarını belirleyin.
                      </p>
                    </div>
                  </div>
                  <form className="ticket-form" onSubmit={handleCreateTask}>
                    <div className="form-grid">
                      <div className="field">
                        <label htmlFor="taskAssignee">Atanacak Personel</label>
                        <select
                          id="taskAssignee"
                          value={taskAssignedUserId}
                          onChange={(e) => setTaskAssignedUserId(e.target.value)}
                          required
                        >
                          <option value="">Personel seçiniz...</option>
                          {users
                            .filter((u) => u.isActive !== false)
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {`${u.firstName ?? ''} ${u.lastName ?? ''}`.trim()}{' '}
                                ({u.departmentName || 'Bölümsüz'} -{' '}
                                {u.title || 'Personel'})
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="field">
                        <label htmlFor="taskPriority">Öncelik</label>
                        <select
                          id="taskPriority"
                          value={taskPriority}
                          onChange={(e) => setTaskPriority(e.target.value)}
                        >
                          {taskPriorities.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="form-grid">
                      <div className="field">
                        <label htmlFor="taskTitle">Görev Başlığı</label>
                        <input
                          id="taskTitle"
                          value={taskTitle}
                          onChange={(e) => setTaskTitle(e.target.value)}
                          placeholder="Örn. Q4 Sunum Raporunun Hazırlanması"
                          maxLength={150}
                          required
                        />
                      </div>

                      <div className="field">
                        <label htmlFor="taskDueDate">
                          Son Teslim Tarihi (İsteğe bağlı)
                        </label>
                        <input
                          id="taskDueDate"
                          type="date"
                          value={taskDueDate}
                          onChange={(e) => setTaskDueDate(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="field">
                      <label htmlFor="taskDesc">Görev Açıklaması</label>
                      <textarea
                        id="taskDesc"
                        value={taskDescription}
                        onChange={(e) => setTaskDescription(e.target.value)}
                        placeholder="Görevin kapsamını ve beklentileri detaylıca yazın..."
                        rows={3}
                        maxLength={2000}
                        required
                      />
                    </div>

                    <div className="form-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setShowTaskForm(false)}
                      >
                        Vazgeç
                      </button>
                      <button className="primary-button" disabled={creating}>
                        {creating ? 'Atanıyor...' : 'Görevi Ata'}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="content-card">
                <div className="section-heading">
                  <div>
                    <h2>Görev Listesi</h2>
                    <p>{filteredTasks.length} görev listeleniyor.</p>
                  </div>
                  <button
                    className="secondary-button"
                    onClick={() => void loadTasks()}
                    disabled={loadingTasks}
                  >
                    ↻ Yenile
                  </button>
                </div>

                <div className="table-toolbar">
                  <div className="search-field">
                    <span>⌕</span>
                    <input
                      value={taskSearch}
                      onChange={(e) => setTaskSearch(e.target.value)}
                      placeholder="Görev başlığı, açıklama veya personel ara..."
                    />
                  </div>
                  <select
                    className="filter-select"
                    value={taskStatusFilter}
                    onChange={(e) => setTaskStatusFilter(e.target.value)}
                  >
                    <option value="Tümü">Tüm durumlar</option>
                    {taskStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                {loadingTasks ? (
                  <div className="table-message">
                    <span className="spinner" /> Görevler yükleniyor...
                  </div>
                ) : filteredTasks.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon">✓</span>
                    <strong>Görev bulunamadı</strong>
                    <p>Arama kriterlerine uygun görev kaydı yok.</p>
                  </div>
                ) : (
                  <JQueryDataTable
                    dataKey={`tasks-${filteredTasks.map((t) => `${t.id}:${t.status}:${t.completionComment ?? ''}:${busyTaskId === t.id}`).join('|')}`}
                    pageLength={10}
                  >
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Görev & Hizmet Yorumu</th>
                          {isManagerOrAdmin && <th>Atanan Personel</th>}
                          <th>Öncelik</th>
                          <th>Durum</th>
                          <th>Teslim Tarihi</th>
                          <th>İşlem & Yorum (CKEditor)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTasks.map((task) => (
                          <tr key={task.id}>
                            <td>
                              <div className="ticket-cell">
                                <strong>{task.title}</strong>
                                <span className="muted-sub">
                                  {task.description}
                                </span>
                                {task.completionComment && (
                                  <div className="completion-comment-box">
                                    <span className="comment-label">
                                      ✓ İşçi Hizmet / Tamamlama Yorumu
                                      {task.completedAt
                                        ? ` (${formatDate(task.completedAt)})`
                                        : ''}
                                      :
                                    </span>
                                    <div
                                      className="comment-html"
                                      dangerouslySetInnerHTML={{
                                        __html: task.completionComment,
                                      }}
                                    />
                                  </div>
                                )}
                              </div>
                            </td>
                            {isManagerOrAdmin && (
                              <td>
                                <div className="user-cell-copy">
                                  <strong>{task.assignedToUserName}</strong>
                                  <span>
                                    {task.assignedToDepartment || 'Bölüm yok'} •{' '}
                                    {task.assignedToUserTitle || 'Personel'}
                                  </span>
                                </div>
                              </td>
                            )}
                            <td>
                              <span
                                className={`priority-badge ${getPriorityClass(task.priority)}`}
                              >
                                {task.priority}
                              </span>
                            </td>
                            <td>
                              <select
                                className={`status-select ${getStatusClass(task.status)}`}
                                value={task.status}
                                disabled={busyTaskId === task.id}
                                onChange={(e) =>
                                  void handleTaskStatusChange(
                                    task,
                                    e.target.value,
                                  )
                                }
                              >
                                {taskStatuses.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="date-cell">
                              {task.dueDate
                                ? formatShortDate(task.dueDate)
                                : '—'}
                            </td>
                            <td>
                              <div className="action-btn-group">
                                <button
                                  type="button"
                                  className="secondary-button btn-sm"
                                  onClick={() =>
                                    openTaskCommentModal(task, true)
                                  }
                                  title="İş tamamlandığında CKEditor ile hizmete yorum yapın"
                                >
                                  ✎{' '}
                                  {task.completionComment
                                    ? 'Yorumu Düzenle'
                                    : 'Hizmete Yorum Yap'}
                                </button>
                                {isManagerOrAdmin && (
                                  <button
                                    type="button"
                                    className="icon-button danger-button"
                                    title="Görevi sil"
                                    disabled={busyTaskId === task.id}
                                    onClick={() => void handleDeleteTask(task)}
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </JQueryDataTable>
                )}
              </section>
            </>
          )}

          {/* ==================== DESTEK TALEPLERİ ==================== */}
          {page === 'tickets' && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Destek Talepleri</h1>
                  <p className="page-subtitle">
                    Taleplerinizi görüntüleyin ve durumlarını takip edin.
                  </p>
                </div>
                <button
                  className="primary-button"
                  onClick={() => setShowCreateForm((current) => !current)}
                >
                  <span>{showCreateForm ? '×' : '＋'}</span>
                  {showCreateForm ? 'Formu kapat' : 'Yeni talep'}
                </button>
              </div>

              {showCreateForm && (
                <section className="content-card create-card">
                  <div className="section-heading">
                    <div>
                      <h2>Yeni destek talebi</h2>
                      <p>Talebinizi açık ve anlaşılır şekilde açıklayın.</p>
                    </div>
                  </div>
                  <form className="ticket-form" onSubmit={handleCreateTicket}>
                    <div className="field">
                      <label htmlFor="ticketTitle">Talep başlığı</label>
                      <input
                        id="ticketTitle"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Örn. E-posta erişim sorunu"
                        maxLength={150}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="ticketDescription">Açıklama</label>
                      <textarea
                        id="ticketDescription"
                        value={newDescription}
                        onChange={(e) => setNewDescription(e.target.value)}
                        placeholder="Sorunu ve ilgili ayrıntıları yazın..."
                        rows={4}
                        maxLength={3000}
                        required
                      />
                    </div>
                    <div className="form-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setShowCreateForm(false)}
                      >
                        Vazgeç
                      </button>
                      <button className="primary-button" disabled={creating}>
                        {creating ? 'Gönderiliyor...' : 'Talebi gönder'}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="content-card">
                <div className="section-heading ticket-list-heading">
                  <div>
                    <h2>Tüm talepler</h2>
                    <p>{filteredTickets.length} talep listeleniyor.</p>
                  </div>
                  <button
                    className="secondary-button refresh-button"
                    onClick={() => void loadTickets()}
                    disabled={loadingTickets}
                  >
                    ↻ Yenile
                  </button>
                </div>

                <div className="table-toolbar">
                  <div className="search-field">
                    <span>⌕</span>
                    <input
                      value={ticketSearch}
                      onChange={(e) => setTicketSearch(e.target.value)}
                      placeholder="Talep başlığı veya numarası ara..."
                      aria-label="Destek talebi ara"
                    />
                  </div>
                  <select
                    className="filter-select"
                    value={ticketStatus}
                    onChange={(e) => setTicketStatus(e.target.value)}
                    aria-label="Duruma göre filtrele"
                  >
                    <option value="Tümü">Tüm durumlar</option>
                    {ticketStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                {renderTicketRows(filteredTickets)}
              </section>
            </>
          )}

          {/* ==================== BÖLÜM (DEPARTMAN) YÖNETİMİ ==================== */}
          {page === 'departments' && isAdmin && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Bölüm (Departman) Yönetimi</h1>
                  <p className="page-subtitle">
                    Şirkete yeni bölümler ekleyin, mevcut bölümleri düzenleyin
                    veya kaldırın.
                  </p>
                </div>
              </div>

              <section className="content-card create-card">
                <div className="section-heading">
                  <div>
                    <h2>Yeni Bölüm Ekle</h2>
                    <p>
                      Personel ataması yapabilmek için yeni bir departman/bölüm
                      oluşturun.
                    </p>
                  </div>
                </div>
                <form
                  className="inline-department-form"
                  onSubmit={handleCreateDepartment}
                >
                  <input
                    value={newDepartmentName}
                    onChange={(e) => setNewDepartmentName(e.target.value)}
                    placeholder="Örn. İnsan Kaynakları, Yazılım Geliştirme, Muhasebe..."
                    maxLength={100}
                    required
                  />
                  <button
                    className="primary-button"
                    disabled={savingAdminAction}
                  >
                    ＋ Bölüm Ekle
                  </button>
                </form>
              </section>

              <section className="content-card">
                <div className="section-heading">
                  <div>
                    <h2>Mevcut Bölümler ({departments.length})</h2>
                    <p>Kayıtlı bölümler ve çalışan personel sayıları.</p>
                  </div>
                </div>

                {departments.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon">⊞</span>
                    <strong>Henüz bölüm eklenmemiş</strong>
                    <p>Yukarıdaki alandan ilk bölümünüzü oluşturabilirsiniz.</p>
                  </div>
                ) : (
                  <JQueryDataTable
                    dataKey={`depts-${departments.map((d) => `${d.id}:${d.name}:${d.userCount ?? 0}`).join('|')}-${editingDepartment?.id ?? 'none'}`}
                    pageLength={10}
                  >
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Bölüm Adı</th>
                          <th>Personel Sayısı</th>
                          <th>İşlemler</th>
                        </tr>
                      </thead>
                      <tbody>
                        {departments.map((dept) => (
                          <tr key={dept.id}>
                            <td>
                              <span className="ticket-id">#{dept.id}</span>
                            </td>
                            <td>
                              {editingDepartment?.id === dept.id ? (
                                <form
                                  className="inline-edit-dept"
                                  onSubmit={handleUpdateDepartment}
                                >
                                  <input
                                    value={editDepartmentName}
                                    onChange={(e) =>
                                      setEditDepartmentName(e.target.value)
                                    }
                                    maxLength={100}
                                    required
                                  />
                                  <button
                                    type="submit"
                                    className="primary-button btn-sm"
                                    disabled={savingAdminAction}
                                  >
                                    Kaydet
                                  </button>
                                  <button
                                    type="button"
                                    className="secondary-button btn-sm"
                                    onClick={() => setEditingDepartment(null)}
                                  >
                                    İptal
                                  </button>
                                </form>
                              ) : (
                                <strong>{dept.name}</strong>
                              )}
                            </td>
                            <td>
                              <span className="role-badge">
                                {dept.userCount ??
                                  users.filter((u) => u.departmentId === dept.id)
                                    .length}{' '}
                                Personel
                              </span>
                            </td>
                            <td>
                              <div className="action-btn-group">
                                <button
                                  type="button"
                                  className="secondary-button btn-sm"
                                  onClick={() => {
                                    setEditingDepartment(dept)
                                    setEditDepartmentName(dept.name)
                                  }}
                                >
                                  Düzenle
                                </button>
                                <button
                                  type="button"
                                  className="secondary-button btn-sm"
                                  onClick={() => {
                                    setSelectedDepartment(String(dept.id))
                                    setPage('users')
                                  }}
                                >
                                  Personelleri Gör
                                </button>
                                <button
                                  type="button"
                                  className="icon-button danger-button"
                                  title="Bölümü sil"
                                  disabled={savingAdminAction}
                                  onClick={() =>
                                    void handleDeleteDepartment(dept)
                                  }
                                >
                                  ×
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </JQueryDataTable>
                )}
              </section>
            </>
          )}

          {/* ==================== ADMİN PERSONEL & YETKİ YÖNETİM PANELİ ==================== */}
          {page === 'users' && isAdmin && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Admin Personel Yönetim Paneli</h1>
                  <p className="page-subtitle">
                    Personel bilgilerini, maaş ve izin haklarını, terfi/yetki
                    durumlarını, fotoğraflarını ve sistem erişimlerini yönetin.
                  </p>
                </div>
                <div className="heading-actions">
                  <button
                    className="secondary-button"
                    onClick={() => setPage('departments')}
                  >
                    ⊞ Bölüm Ekle / Yönet
                  </button>
                  <button
                    className="primary-button"
                    onClick={() => {
                      setShowTaskForm(true)
                      setPage('tasks')
                    }}
                  >
                    ＋ Görev Ata
                  </button>
                  <button
                    className="secondary-button"
                    onClick={() => void loadUsers(selectedDepartment)}
                    disabled={loadingUsers}
                  >
                    ↻ Yenile
                  </button>
                </div>
              </div>

              <section className="stats-grid">
                <article className="stat-card compact-stat">
                  <span className="stat-label">Toplam Personel</span>
                  <strong className="stat-value">{users.length}</strong>
                  <span className="stat-caption">Kayıtlı tüm çalışanlar</span>
                </article>
                <article className="stat-card compact-stat">
                  <span className="stat-label">Aktif Çalışan</span>
                  <strong className="stat-value">{activeUsersCount}</strong>
                  <span className="stat-caption">Erişimi açık personel</span>
                </article>
                <article className="stat-card compact-stat">
                  <span className="stat-label">İşten Ayrılan / Kapalı</span>
                  <strong className="stat-value">{inactiveUsersCount}</strong>
                  <span className="stat-caption">Erişimi kapatılanlar</span>
                </article>
                <article className="stat-card compact-stat">
                  <span className="stat-label">Toplam Bölüm</span>
                  <strong className="stat-value">{departments.length}</strong>
                  <span className="stat-caption">Aktif departmanlar</span>
                </article>
              </section>

              {/* Hızlı Yeni Bölüm Ekleme Çubuğu */}
              <section className="content-card compact-dept-bar">
                <form
                  className="inline-department-form"
                  onSubmit={handleCreateDepartment}
                >
                  <strong>Hızlı Bölüm Ekle:</strong>
                  <input
                    value={newDepartmentName}
                    onChange={(e) => setNewDepartmentName(e.target.value)}
                    placeholder="Yeni bölüm adı yazın (Örn. Ar-Ge, Finans)..."
                    maxLength={100}
                    required
                  />
                  <button
                    type="submit"
                    className="primary-button btn-sm"
                    disabled={savingAdminAction}
                  >
                    ＋ Ekle
                  </button>
                </form>
              </section>

              <section className="content-card">
                <div className="section-heading">
                  <div>
                    <h2>Personel Listesi ({filteredUsers.length})</h2>
                    <p>
                      Personel bilgilerini güncelleyebilir, terfi/yetki
                      verebilir, fotoğraf ekleyip silebilir veya işten ayrılan
                      personelin erişimini kapatabilirsiniz.
                    </p>
                  </div>
                </div>

                <div className="table-toolbar user-toolbar">
                  <div className="search-field">
                    <span>⌕</span>
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Ad, soyad, e-posta, unvan veya bölüm ara..."
                      aria-label="Personel ara"
                    />
                  </div>
                  <select
                    className="filter-select"
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                    aria-label="Bölüme göre filtrele"
                  >
                    <option value="">Tüm bölümler</option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="filter-select"
                    value={userAccessFilter}
                    onChange={(e) =>
                      setUserAccessFilter(
                        e.target.value as 'all' | 'active' | 'inactive',
                      )
                    }
                    aria-label="Erişim durumuna göre filtrele"
                  >
                    <option value="all">Tüm erişim durumları</option>
                    <option value="active">Aktif Çalışanlar</option>
                    <option value="inactive">
                      Erişimi Kapatılanlar (İşten Ayrılan)
                    </option>
                  </select>
                </div>

                {loadingUsers ? (
                  <div className="table-message">
                    <span className="spinner" /> Personeller yükleniyor...
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon">♙</span>
                    <strong>Personel bulunamadı</strong>
                    <p>Arama kriterlerini veya filtreleri değiştirin.</p>
                  </div>
                ) : (
                  <JQueryDataTable
                    dataKey={`users-${filteredUsers.map((u) => `${u.id}:${u.firstName}:${u.lastName}:${u.title}:${u.departmentId}:${u.salary}:${u.remainingLeaveDays}:${u.workStartTime}:${u.isActive}:${(u.roles ?? []).join(',')}:${Boolean(u.profilePictureUrl)}`).join('|')}`}
                    pageLength={10}
                  >
                    <table className="data-table users-table">
                      <thead>
                        <tr>
                          <th>Personel</th>
                          <th>Bölüm & Unvan</th>
                          <th>Yetki</th>
                          <th>Maaş & İzin & Mesai</th>
                          <th>Erişim Durumu</th>
                          <th>Yönetim İşlemleri</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map((user) => {
                          const isUserActive = user.isActive !== false
                          return (
                            <tr
                              key={user.id}
                              className={!isUserActive ? 'row-inactive' : ''}
                            >
                              <td>
                                <div className="user-cell">
                                  <button
                                    type="button"
                                    className="avatar-trigger"
                                    title="Personel resmini ekle / güncelle / sil"
                                    onClick={() => openPhotoModal(user)}
                                  >
                                    {renderUserAvatar(user, 'user-avatar')}
                                  </button>
                                  <div className="user-cell-copy">
                                    <strong>
                                      {`${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() ||
                                        'İsimsiz personel'}
                                    </strong>
                                    <span>{user.email ?? 'E-posta yok'}</span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <div className="user-cell-copy">
                                  <strong>{user.title || 'Unvan yok'}</strong>
                                  <span>
                                    {user.departmentName || 'Bölüm atanmamış'}
                                  </span>
                                </div>
                              </td>
                              <td>
                                <span className="role-badge">
                                  {getRoleLabel(user.roles)}
                                </span>
                              </td>
                              <td>
                                <div className="user-cell-copy">
                                  <strong>{formatCurrency(user.salary)}</strong>
                                  <span>
                                    İzin: {user.remainingLeaveDays ?? 14} gün •
                                    Saat: {user.workStartTime || '09:00'}
                                  </span>
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`access-badge ${isUserActive ? 'active' : 'inactive'}`}
                                >
                                  {isUserActive
                                    ? 'Aktif'
                                    : 'Erişim Kapalı (Ayrıldı)'}
                                </span>
                              </td>
                              <td>
                                <div className="action-btn-group">
                                  <button
                                    type="button"
                                    className="secondary-button btn-sm"
                                    onClick={() => openEditUserModal(user)}
                                    title="Maaş, kalan izin, işe başlama saati ve kişisel bilgileri düzenle"
                                  >
                                    Bilgileri Güncelle
                                  </button>
                                  <button
                                    type="button"
                                    className="secondary-button btn-sm"
                                    onClick={() => openPromoteModal(user)}
                                    title="Terfi ve Yetkilendirme"
                                  >
                                    Terfi & Yetki
                                  </button>
                                  <button
                                    type="button"
                                    className="secondary-button btn-sm"
                                    onClick={() => openPhotoModal(user)}
                                    title="Personel resmi ekle, güncelle veya sil"
                                  >
                                    Resim
                                  </button>
                                  <button
                                    type="button"
                                    className="secondary-button btn-sm"
                                    disabled={!isUserActive}
                                    onClick={() => openAssignTaskForUser(user)}
                                    title="Bu personele görev ata"
                                  >
                                    Görev Ata
                                  </button>
                                  <button
                                    type="button"
                                    className={`btn-sm ${isUserActive ? 'danger-outline-button' : 'success-outline-button'}`}
                                    disabled={busyUserId === user.id}
                                    onClick={() =>
                                      void handleToggleUserAccess(user)
                                    }
                                    title={
                                      isUserActive
                                        ? 'İşten çıkan/çıkarılan personelin erişimini kapat'
                                        : 'Personelin erişimini yeniden aç'
                                    }
                                  >
                                    {isUserActive
                                      ? 'Erişimi Kapat'
                                      : 'Erişimi Aç'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </JQueryDataTable>
                )}
              </section>
            </>
          )}

          {(page === 'users' || page === 'departments') && !isAdmin && (
            <section className="content-card">
              <div className="empty-state">
                <span className="empty-icon">⌁</span>
                <strong>Bu sayfaya erişim izniniz yok.</strong>
              </div>
            </section>
          )}

          {/* ==================== MODALLAR ==================== */}

          {/* 1. Personel Bilgilerini Güncelleme Modalı */}
          {editingUser && (
            <div
              className="modal-backdrop"
              onClick={() => setEditingUser(null)}
            >
              <div
                className="modal-card modal-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-header">
                  <div>
                    <h2>Personel Bilgilerini Güncelle</h2>
                    <p>
                      {editingUser.firstName} {editingUser.lastName} ({editingUser.email})
                    </p>
                  </div>
                  <button
                    type="button"
                    className="alert-dismiss"
                    onClick={() => setEditingUser(null)}
                  >
                    ×
                  </button>
                </div>

                <form className="ticket-form" onSubmit={handleSaveUserDetails}>
                  <div className="form-grid">
                    <div className="field">
                      <label>Ad</label>
                      <input
                        value={editFirstName}
                        onChange={(e) => setEditFirstName(e.target.value)}
                        maxLength={50}
                        required
                      />
                    </div>
                    <div className="field">
                      <label>Soyad</label>
                      <input
                        value={editLastName}
                        onChange={(e) => setEditLastName(e.target.value)}
                        maxLength={50}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="field">
                      <label>Unvan / Pozisyon</label>
                      <input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Örn. Kıdemli Yazılım Uzmanı"
                        maxLength={100}
                      />
                    </div>
                    <div className="field">
                      <label>Bölüm (Departman)</label>
                      <select
                        value={editDepartmentId}
                        onChange={(e) => setEditDepartmentId(e.target.value)}
                      >
                        <option value="">Bölüm atanmamış</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="field">
                      <label>Maaş (TL)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editSalary}
                        onChange={(e) => setEditSalary(e.target.value)}
                        placeholder="Örn. 55000"
                      />
                    </div>
                    <div className="field">
                      <label>Kalan İzin Hakkı (Gün)</label>
                      <input
                        type="number"
                        min="0"
                        max="365"
                        value={editLeaveDays}
                        onChange={(e) => setEditLeaveDays(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="field">
                      <label>İşe Başlama Saati (Mesai Saati)</label>
                      <input
                        value={editWorkStartTime}
                        onChange={(e) => setEditWorkStartTime(e.target.value)}
                        placeholder="Örn. 09:00 veya 08:30 - 17:30"
                        maxLength={50}
                      />
                    </div>
                    <div className="field">
                      <label>İşe Başlama Tarihi</label>
                      <input
                        type="date"
                        value={editHireDate}
                        onChange={(e) => setEditHireDate(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="field">
                      <label>Telefon Numarası</label>
                      <input
                        value={editPhoneNumber}
                        onChange={(e) => setEditPhoneNumber(e.target.value)}
                        placeholder="Örn. +90 555 000 00 00"
                      />
                    </div>
                    <div className="field">
                      <label>Sistem Yetkisi (Rol)</label>
                      <select
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                      >
                        {availableRoles.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="field">
                    <label>Hakkında / Personel Notu</label>
                    <textarea
                      rows={3}
                      value={editAbout}
                      onChange={(e) => setEditAbout(e.target.value)}
                      placeholder="Personelin kendi Hakkımda sayfasında göreceği açıklama veya görev tanımı..."
                      maxLength={1000}
                    />
                  </div>

                  <div className="field checkbox-field">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={editIsActive}
                        onChange={(e) => setEditIsActive(e.target.checked)}
                      />
                      <span>
                        Hesap Aktif (İşten ayrılan/çıkarılan personelin erişimini
                        kapatmak için işareti kaldırın)
                      </span>
                    </label>
                  </div>

                  <div className="form-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setEditingUser(null)}
                    >
                      Vazgeç
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={savingAdminAction}
                    >
                      {savingAdminAction
                        ? 'Kaydediliyor...'
                        : 'Bilgileri Kaydet'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 2. Terfi & Yetkilendirme Modalı */}
          {promotingUser && (
            <div
              className="modal-backdrop"
              onClick={() => setPromotingUser(null)}
            >
              <div
                className="modal-card"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-header">
                  <div>
                    <h2>Terfi ve Yetkilendirme</h2>
                    <p>
                      {promotingUser.firstName} {promotingUser.lastName} için
                      yeni unvan, yetki rolü, bölüm ve maaş belirleyin.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="alert-dismiss"
                    onClick={() => setPromotingUser(null)}
                  >
                    ×
                  </button>
                </div>

                <form className="ticket-form" onSubmit={handleSavePromotion}>
                  <div className="field">
                    <label>Yeni Unvan / Pozisyon (Terfi)</label>
                    <input
                      value={promoteTitle}
                      onChange={(e) => setPromoteTitle(e.target.value)}
                      placeholder="Örn. Takım Lideri, Kıdemli Uzman, Bölüm Müdürü"
                      maxLength={100}
                    />
                  </div>

                  <div className="field">
                    <label>Yetki Seviyesi (Rol)</label>
                    <select
                      value={promoteRole}
                      onChange={(e) => setPromoteRole(e.target.value)}
                    >
                      {availableRoles.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Bölüm / Departman Ataması</label>
                    <select
                      value={promoteDepartmentId}
                      onChange={(e) => setPromoteDepartmentId(e.target.value)}
                    >
                      <option value="">Bölüm seçiniz</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Güncel Maaş (TL)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={promoteSalary}
                      onChange={(e) => setPromoteSalary(e.target.value)}
                      placeholder="Örn. 65000"
                    />
                  </div>

                  <div className="form-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setPromotingUser(null)}
                    >
                      Vazgeç
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={savingAdminAction}
                    >
                      {savingAdminAction
                        ? 'Uygulanıyor...'
                        : 'Terfi ve Yetkiyi Onayla'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 3. Personel Resim Ekle / Güncelle / Sil Modalı */}
          {photoUser && (
            <div
              className="modal-backdrop"
              onClick={() => setPhotoUser(null)}
            >
              <div
                className="modal-card"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-header">
                  <div>
                    <h2>Personel Resmi Yönetimi</h2>
                    <p>
                      {photoUser.firstName} {photoUser.lastName} için fotoğraf
                      ekleyin, güncelleyin veya kaldırın.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="alert-dismiss"
                    onClick={() => setPhotoUser(null)}
                  >
                    ×
                  </button>
                </div>

                <form className="ticket-form" onSubmit={handleSavePhoto}>
                  <div className="photo-preview-box">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Önizleme"
                        className="avatar-img avatar-xl"
                      />
                    ) : (
                      <div className="avatar avatar-xl">
                        {getInitials(photoUser)}
                      </div>
                    )}
                    <span>
                      {photoPreview
                        ? 'Fotoğraf Önizlemesi'
                        : 'Kayıtlı fotoğraf bulunmuyor'}
                    </span>
                  </div>

                  <div className="field">
                    <label>Bilgisayardan Resim Seç (PNG, JPG, WEBP)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                  </div>

                  <div className="field">
                    <label>Veya Resim Bağlantısı (URL) Girin</label>
                    <input
                      value={
                        photoPreview.startsWith('data:') ? '' : photoPreview
                      }
                      onChange={(e) => setPhotoPreview(e.target.value)}
                      placeholder="https://ornek.com/profil.jpg"
                    />
                  </div>

                  <div className="form-actions photo-modal-actions">
                    {photoUser.profilePictureUrl && (
                      <button
                        type="button"
                        className="danger-outline-button"
                        disabled={savingAdminAction}
                        onClick={() => void handleDeletePhoto(photoUser)}
                      >
                        Mevcut Resmi Sil
                      </button>
                    )}
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setPhotoUser(null)}
                    >
                      Kapat
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={savingAdminAction || !photoPreview.trim()}
                    >
                      {savingAdminAction
                        ? 'Kaydediliyor...'
                        : photoUser.profilePictureUrl
                          ? 'Resmi Güncelle'
                          : 'Resmi Ekle'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 4. CKEditor ile Hizmet / İş Tamamlama Yorumu Modalı */}
          {(commentingTask || commentingTicket) && (
            <div
              className="modal-backdrop"
              onClick={() => {
                setCommentingTask(null)
                setCommentingTicket(null)
              }}
            >
              <div
                className="modal-card modal-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-header">
                  <div>
                    <h2>
                      {commentingTask
                        ? 'İş Tamamlama ve Hizmet Değerlendirme Yorumu (CKEditor)'
                        : 'Destek Hizmeti Değerlendirme Yorumu (CKEditor)'}
                    </h2>
                    <p>
                      {commentingTask
                        ? `"${commentingTask.title}" işi tamamlandığında yapılan çalışmaları ve hizmet değerlendirmenizi zengin metin editörü (CKEditor) ile yazın.`
                        : `#${commentingTicket?.id} - "${commentingTicket?.title ?? commentingTicket?.subject}" hizmeti için yorumunuzu yazın.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="alert-dismiss"
                    onClick={() => {
                      setCommentingTask(null)
                      setCommentingTicket(null)
                    }}
                  >
                    ×
                  </button>
                </div>

                <form
                  className="ticket-form"
                  onSubmit={
                    commentingTask
                      ? handleSaveTaskComment
                      : handleSaveTicketComment
                  }
                >
                  <div className="field">
                    <label>Hizmet / Tamamlama Yorumu (CKEditor 5)</label>
                    <CKEditorBox
                      value={commentHtml}
                      onChange={setCommentHtml}
                      placeholder="Yapılan işlemi, sonucu veya hizmete dair değerlendirmenizi detaylıca yazın..."
                    />
                  </div>

                  {commentingTask && (
                    <div className="field checkbox-field">
                      <label className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={markTaskCompleted}
                          onChange={(e) =>
                            setMarkTaskCompleted(e.target.checked)
                          }
                        />
                        <span>
                          Yorumu kaydederken işin durumunu{' '}
                          <strong>"Tamamlandı"</strong> olarak işaretle
                        </span>
                      </label>
                    </div>
                  )}

                  <div className="form-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        setCommentingTask(null)
                        setCommentingTicket(null)
                      }}
                    >
                      Vazgeç
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={savingAdminAction}
                    >
                      {savingAdminAction
                        ? 'Kaydediliyor...'
                        : 'Yorumu Kaydet'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <footer className="page-footer">
            <span>© {new Date().getFullYear()} IT Kurumsal Yönetim</span>
            <span>
              <span className="footer-status-dot" /> Sistem aktif
            </span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default Dashboard
