import React, { createContext, useContext, useState, useEffect } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'

const AuthContext = createContext({})

// Axios instance with interceptors
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
})

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('cloudscholar_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor to handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('cloudscholar_token')
      localStorage.removeItem('cloudscholar_user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Initialize auth state on mount
  useEffect(() => {
    initializeAuth()
  }, [])

  const initializeAuth = async () => {
    try {
      const token = localStorage.getItem('cloudscholar_token')
      const savedUser = localStorage.getItem('cloudscholar_user')

      if (token && savedUser) {
        // Verify token with backend
        const response = await api.get('/auth/verify')
        if (response.data.valid) {
          setUser(JSON.parse(savedUser))
        } else {
          // Invalid token, clear storage
          localStorage.removeItem('cloudscholar_token')
          localStorage.removeItem('cloudscholar_user')
        }
      }
    } catch (error) {
      console.error('Auth initialization failed:', error)
      // Clear invalid tokens
      localStorage.removeItem('cloudscholar_token')
      localStorage.removeItem('cloudscholar_user')
    } finally {
      setLoading(false)
    }
  }

  const login = async (username, password) => {
    try {
      const response = await api.post('/auth/login', {
        username,
        password
      })

      const { token, user: userData } = response.data

      // Store token and user data
      localStorage.setItem('cloudscholar_token', token)
      localStorage.setItem('cloudscholar_user', JSON.stringify(userData))

      setUser(userData)

      toast.success(`Welcome back, ${userData.username}!`)
      return { success: true }

    } catch (error) {
      console.error('Login failed:', error)

      const errorMessage = error.response?.data?.message || 'Login failed. Please try again.'
      toast.error(errorMessage)

      return {
        success: false,
        error: errorMessage
      }
    }
  }

  const logout = async () => {
    try {
      // Call logout endpoint (optional, since JWT is stateless)
      await api.post('/auth/logout')
    } catch (error) {
      console.error('Logout request failed:', error)
    } finally {
      // Clear local storage regardless of API response
      localStorage.removeItem('cloudscholar_token')
      localStorage.removeItem('cloudscholar_user')
      setUser(null)
      toast.success('Logged out successfully')
    }
  }

  const refreshAuth = async () => {
    try {
      const response = await api.get('/auth/verify')
      if (response.data.valid) {
        const updatedUser = response.data.user
        localStorage.setItem('cloudscholar_user', JSON.stringify(updatedUser))
        setUser(updatedUser)
        return true
      }
      return false
    } catch (error) {
      console.error('Auth refresh failed:', error)
      return false
    }
  }

  const isAuthenticated = () => {
    return !!user && !!localStorage.getItem('cloudscholar_token')
  }

  const hasRole = (role) => {
    return user?.role === role
  }

  const hasAnyRole = (roles) => {
    return roles.includes(user?.role)
  }

  const getAuthHeaders = () => {
    const token = localStorage.getItem('cloudscholar_token')
    return token ? { Authorization: `Bearer ${token}` } : {}
  }

  const value = {
    user,
    loading,
    login,
    logout,
    refreshAuth,
    isAuthenticated,
    hasRole,
    hasAnyRole,
    getAuthHeaders,
    api // Export configured axios instance
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export default AuthContext
