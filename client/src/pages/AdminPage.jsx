import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

const statuses = ['approved', 'rejected', 'banned']

const AdminPage = () => {
  const { logout } = useAuth()
  const [users, setUsers] = useState([])

  const loadUsers = async () => {
    const { data } = await api.get('/admin/users')
    setUsers(data.users)
  }

  useEffect(() => {
    loadUsers()
  }, [])

  const setStatus = async (userId, status) => {
    await api.patch(`/admin/users/${userId}/status`, { status })
    await loadUsers()
  }

  const deleteUser = async (userId, email) => {
    const confirmed = window.confirm(`Delete ${email}? This cannot be undone.`)
    if (!confirmed) {
      return
    }

    await api.delete(`/admin/users/${userId}`)
    await loadUsers()
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-6 text-slate-100">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="title-font text-3xl">Admin Dashboard</h1>
        <div className="flex gap-3">
          <Link to="/" className="chip rounded-lg px-3 py-2 text-sm text-slate-200 hover:border-teal-300">
            Chat
          </Link>
          <button onClick={logout} className="rounded-lg bg-rose-400 px-3 py-2 text-sm font-semibold text-slate-900">
            Logout
          </button>
        </div>
      </div>

      <section className="glass rounded-2xl p-4">
        <h2 className="mb-3 text-lg font-semibold">Registered Users</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-slate-300">
                <th className="p-2">Username</th>
                <th className="p-2">Email</th>
                <th className="p-2">Role</th>
                <th className="p-2">Status</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => (
                <tr key={item._id} className="border-b border-slate-800/80">
                  <td className="p-2">{item.username}</td>
                  <td className="p-2 text-slate-300">{item.email}</td>
                  <td className="p-2">{item.role}</td>
                  <td className="p-2">{item.accountStatus}</td>
                  <td className="p-2">
                    <div className="flex flex-wrap gap-2">
                      {statuses.map((status) => (
                        <button
                          key={status}
                          onClick={() => setStatus(item._id, status)}
                          className="chip rounded-md px-2 py-1 text-xs hover:border-amber-300"
                        >
                          {status}
                        </button>
                      ))}
                      <button
                        onClick={() => deleteUser(item._id, item.email)}
                        className="rounded-md border border-rose-400/50 px-2 py-1 text-xs text-rose-300 hover:border-rose-300"
                      >
                        Delete user
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}

export default AdminPage
