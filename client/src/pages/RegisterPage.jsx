import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'

const RegisterPage = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const { data } = await api.post('/auth/register', form)
      setSuccess(data.message)
      setTimeout(() => navigate('/login'), 1300)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-8">
      <section className="glass animate-float-up w-full max-w-md rounded-3xl p-8 text-slate-100 shadow-2xl">
        <p className="mb-1 text-sm uppercase tracking-[0.22em] text-amber-300">Create Account</p>
        <h1 className="title-font mb-6 text-3xl font-bold">Join the network</h1>

        <form onSubmit={onSubmit} className="space-y-4">
          <input
            className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-4 py-3 outline-none focus:border-amber-300"
            placeholder="Username"
            value={form.username}
            onChange={(event) => setForm((prev) => ({ ...prev, username: event.target.value }))}
            required
          />
          <input
            className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-4 py-3 outline-none focus:border-amber-300"
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
            required
          />
          <input
            className="w-full rounded-xl border border-slate-600 bg-slate-900/70 px-4 py-3 outline-none focus:border-amber-300"
            placeholder="Password"
            type="password"
            value={form.password}
            onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
            required
          />

          {error && <p className="text-sm text-rose-300">{error}</p>}
          {success && <p className="text-sm text-emerald-300">{success}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-amber-300 px-4 py-3 font-semibold text-slate-900 transition hover:bg-amber-200 disabled:opacity-60"
          >
            {loading ? 'Creating...' : 'Register'}
          </button>
        </form>

        <p className="mt-6 text-sm text-slate-300">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-teal-300 hover:text-teal-200">
            Login
          </Link>
        </p>
      </section>
    </main>
  )
}

export default RegisterPage
