import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

const LoginPage = () => {
  const navigate = useNavigate()
  const { user, login } = useAuth()

  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { data } = await api.post('/auth/login', form)
      login(data.token, data.user)
      navigate(data.user.role === 'admin' ? '/admin' : '/')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-8">
      <section className="glass animate-float-up w-full max-w-md rounded-3xl p-8 text-slate-100 shadow-2xl">
        <p className="mb-1 text-sm uppercase tracking-[0.22em] text-teal-300">Realtime Chat</p>
        <h1 className="title-font mb-6 text-3xl font-bold">Welcome back</h1>

        <form onSubmit={onSubmit} className="space-y-4">
          <input
            className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-4 py-3 outline-none focus:border-teal-300"
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
            required
          />
          <input
            className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-4 py-3 outline-none focus:border-teal-300"
            placeholder="Password"
            type="password"
            value={form.password}
            onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
            required
          />

          {error && <p className="text-sm text-rose-300">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-teal-400 px-4 py-3 font-semibold text-slate-900 transition hover:bg-teal-300 disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-sm text-slate-300">
          Need an account?{' '}
          <Link to="/register" className="font-semibold text-amber-300 hover:text-amber-200">
            Register
          </Link>
        </p>
      </section>
    </main>
  )
}

export default LoginPage
