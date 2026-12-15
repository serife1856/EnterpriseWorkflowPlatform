
import { useEffect, useState, type FormEvent } from 'react'
import './App.css'
import Dashboard from './Dashboard'

const API_URL = import.meta.env.VITE_API_BASE_URL

type Department = {
  id: number
  name: string
}

function App() {
  const [isRegister, setIsRegister] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [title, setTitle] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [departments, setDepartments] = useState<Department[]>([])
  const [departmentId, setDepartmentId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isLoggedIn, setIsLoggedIn] = useState(
    Boolean(localStorage.getItem('token')),
  )

  useEffect(() => {
    async function loadDepartments() {
      try {
        const response = await fetch(`${API_URL}/Departments`)
        if (!response.ok) return
        const data: Department[] = await response.json()
        setDepartments(data)
      } catch (err) {
        console.error('Departman listesi alınamadı:', err)
      }
    }

    void loadDepartments()
  }, [])

  function switchMode(register: boolean) {
    setIsRegister(register)
    setError('')
    setSuccess('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const endpoint = isRegister ? 'register' : 'login'

      const body = isRegister
        ? {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim(),
            password,
            title: title.trim() || null,
            departmentId: departmentId ? Number(departmentId) : null,
          }
        : {
            email: email.trim(),
            password,
          }

      const response = await fetch(`${API_URL}/Auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const messages = Array.isArray(data.errors)
          ? data.errors.join(' ')
          : typeof data.errors === 'object' && data.errors !== null
            ? Object.values(data.errors).flat().join(' ')
            : data.message

        setError(
          messages || (isRegister ? 'Kayıt başarısız.' : 'Giriş başarısız.'),
        )
        return
      }

      if (isRegister) {
        setSuccess('Kayıt başarılı. Şimdi giriş yapabilirsiniz.')
        setPassword('')
        setIsRegister(false)
        setDepartmentId('')
      } else {
        if (!data.token) {
          setError('Giriş yanıtında oturum anahtarı bulunamadı.')
          return
        }

        localStorage.setItem('token', data.token)
        localStorage.setItem('userId', data.id ?? '')
        localStorage.setItem('email', data.email ?? email.trim())
        localStorage.setItem('firstName', data.firstName ?? '')
        localStorage.setItem('lastName', data.lastName ?? '')
        localStorage.setItem('title', data.title ?? '')
        localStorage.setItem('profilePictureUrl', data.profilePictureUrl ?? '')
        localStorage.setItem('roles', JSON.stringify(data.roles ?? []))

        setIsLoggedIn(true)
      }
    } catch {
      setError(
        'API bağlantısı kurulamadı. Backend sunucusunu ve HTTPS sertifikasını kontrol edin.',
      )
    } finally {
      setLoading(false)
    }
  }

  function handleLogout() {
    localStorage.removeItem('token')
    localStorage.removeItem('userId')
    localStorage.removeItem('email')
    localStorage.removeItem('firstName')
    localStorage.removeItem('lastName')
    localStorage.removeItem('title')
    localStorage.removeItem('profilePictureUrl')
    localStorage.removeItem('roles')
    setIsLoggedIn(false)
  }

  if (isLoggedIn) {
    return <Dashboard onLogout={handleLogout} />
  }

  return (
    <main className="auth-page">
      <div className="auth-decoration auth-decoration-one" />
      <div className="auth-decoration auth-decoration-two" />

      <section className="auth-layout">
        <div className="auth-intro">
          <div className="brand-mark brand-mark-large">IT</div>
          <h1>Destek taleplerinizi tek yerden yönetin.</h1>
          <p className="auth-intro-text">
            IT, ekibinizin taleplerini açmasını, takip etmesini ve
            çözmesini kolaylaştırır.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature">
              <span className="feature-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></span>
              <div>
                <strong>Tek panel</strong>
                <span>Tüm talepleriniz tek ekranda.</span>
              </div>
            </div>
            <div className="auth-feature">
              <span className="feature-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>
              <div>
                <strong>Güvenli erişim</strong>
                <span>Herkes yalnızca yetkisi olanı görür.</span>
              </div>
            </div>
            <div className="auth-feature">
              <span className="feature-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>
              <div>
                <strong>Anlık durum</strong>
                <span>Talebin aşamasını hemen görün.</span>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-card">
          <div className="auth-card-heading">
            <div className="brand-mark">IT</div>
            <span className="status-indicator">
              <span /> Güvenli oturum
            </span>
          </div>
          <h2>{isRegister ? 'Hesap oluşturun' : 'Tekrar hoş geldiniz'}</h2>
          <p className="muted-text">
            {isRegister
              ? 'Platforma katılmak için bilgilerinizi girin.'
              : 'Devam etmek için hesabınıza giriş yapın.'}
          </p>

          <div className="auth-tabs">
            <button
              type="button"
              className={!isRegister ? 'auth-tab active' : 'auth-tab'}
              onClick={() => switchMode(false)}
            >
              Giriş yap
            </button>
            <button
              type="button"
              className={isRegister ? 'auth-tab active' : 'auth-tab'}
              onClick={() => switchMode(true)}
            >
              Kayıt ol
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="firstName">Ad</label>
                    <input
                      id="firstName"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Adınız"
                      maxLength={50}
                      autoComplete="given-name"
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="lastName">Soyad</label>
                    <input
                      id="lastName"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Soyadınız"
                      maxLength={50}
                      autoComplete="family-name"
                      required
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="title">Unvan</label>
                  <input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Örn. Yazılım Mühendisi"
                    maxLength={100}
                    autoComplete="organization-title"
                  />
                </div>

                <div className="field">
                  <label htmlFor="departmentId">Departman</label>
                  <select
                    id="departmentId"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                  >
                    <option value="">Departman seçiniz (isteğe bağlı)</option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="field">
              <label htmlFor="email">E-posta</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@firma.com"
                autoComplete="username"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="password">Şifre</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'En az 8 karakter' : 'Şifreniz'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                minLength={isRegister ? 8 : undefined}
                required
              />
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                <span>!</span> {error}
              </div>
            )}

            {success && (
              <div className="alert alert-success" role="status">
                <span>✓</span> {success}
              </div>
            )}

            <button className="primary-button auth-submit" disabled={loading}>
              {loading
                ? 'İşlem yapılıyor...'
                : isRegister
                  ? 'Hesap oluştur'
                  : 'Giriş yap'}
                          </button>
          </form>

          <p className="auth-footer">
            IT destek merkezi
          </p>
        </div>
      </section>
    </main>
  )
}

export default App
