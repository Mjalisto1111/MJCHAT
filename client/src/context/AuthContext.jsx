import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'

const AuthContext = createContext(null)

const normalizeUser = (candidate) => {
  if (!candidate) {
    return candidate
  }

  if (candidate._id) {
    return candidate
  }

  if (candidate.id) {
    return { ...candidate, _id: candidate.id }
  }

  return candidate
}

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const bootstrap = async () => {
      if (!token) {
        setLoading(false)
        return
      }

      try {
        const { data } = await api.get('/auth/me')
        setUser(normalizeUser(data.user))
      } catch (_error) {
        localStorage.removeItem('token')
        setToken(null)
      } finally {
        setLoading(false)
      }
    }

    bootstrap()
  }, [token])

  const login = (nextToken, nextUser) => {
    localStorage.setItem('token', nextToken)
    setToken(nextToken)
    setUser(normalizeUser(nextUser))
  }

  const logout = () => {
    localStorage.removeItem('token')
    setToken(null)
    setUser(null)
  }

  const updateUser = (nextUser) => {
    setUser(normalizeUser(nextUser))
  }

  const value = useMemo(
    () => ({ token, user, loading, login, logout, updateUser }),
    [token, user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
