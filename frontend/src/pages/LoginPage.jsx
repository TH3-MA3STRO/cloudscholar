import React, { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { Eye, EyeOff, LogIn, BookOpen, Shield, User } from 'lucide-react'
import LoadingSpinner from '../components/LoadingSpinner'
import clsx from 'clsx'

const LoginPage = () => {
  const { login } = useAuth()
  const [formData, setFormData] = useState({
    username: '',
    password: ''
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }))
    }
  }

  const validateForm = () => {
    const newErrors = {}

    if (!formData.username.trim()) {
      newErrors.username = 'Username is required'
    }

    if (!formData.password) {
      newErrors.password = 'Password is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const result = await login(formData.username, formData.password)

      if (!result.success) {
        setErrors({
          general: result.error
        })
      }
    } catch (error) {
      setErrors({
        general: 'An unexpected error occurred. Please try again.'
      })
    } finally {
      setLoading(false)
    }
  }

  const demoUsers = [
    {
      username: 'admin',
      password: 'Admin@123',
      role: 'admin',
      icon: <Shield className="w-4 h-4" />,
      description: 'Full access to all documents and admin features'
    },
    {
      username: 'r1',
      password: 'Researcher@123',
      role: 'researcher',
      icon: <BookOpen className="w-4 h-4" />,
      description: 'Can upload and view own documents'
    },
    {
      username: 'v1',
      password: 'Viewer@123',
      role: 'viewer',
      icon: <User className="w-4 h-4" />,
      description: 'Can view and download all documents'
    }
  ]

  const handleDemoLogin = (username, password) => {
    setFormData({ username, password })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Logo and title */}
        <div className="flex justify-center">
          <div className="w-12 h-12 bg-primary-600 rounded-lg flex items-center justify-center">
            <BookOpen className="w-7 h-7 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-gray-900">
          CloudScholar
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          Sign in to your research repository
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-medium sm:rounded-lg sm:px-10">
          {/* Login form */}
          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* General error */}
            {errors.general && (
              <div className="alert-error">
                <p className="text-sm text-error-600">{errors.general}</p>
              </div>
            )}

            {/* Username field */}
            <div className="form-group">
              <label htmlFor="username" className="form-label">
                Username
              </label>
              <div className="mt-1">
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={formData.username}
                  onChange={handleInputChange}
                  className={clsx(
                    'input',
                    errors.username && 'input-error'
                  )}
                  placeholder="Enter your username"
                />
              </div>
              {errors.username && (
                <p className="form-error">{errors.username}</p>
              )}
            </div>

            {/* Password field */}
            <div className="form-group">
              <label htmlFor="password" className="form-label">
                Password
              </label>
              <div className="mt-1 relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={formData.password}
                  onChange={handleInputChange}
                  className={clsx(
                    'input pr-10',
                    errors.password && 'input-error'
                  )}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                  ) : (
                    <Eye className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="form-error">{errors.password}</p>
              )}
            </div>

            {/* Submit button */}
            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary justify-center"
              >
                {loading ? (
                  <LoadingSpinner size="sm" color="white" text="Signing in..." />
                ) : (
                  <>
                    <LogIn className="w-4 h-4 mr-2" />
                    Sign In
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Demo accounts section */}
          <div className="mt-8">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">Demo Accounts</span>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {demoUsers.map((user) => (
                <button
                  key={user.username}
                  type="button"
                  onClick={() => handleDemoLogin(user.username, user.password)}
                  className="w-full text-left p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors group"
                >
                  <div className="flex items-start space-x-3">
                    <div className={clsx(
                      'p-2 rounded-md',
                      user.role === 'admin' ? 'bg-error-100 text-error-600' :
                      user.role === 'researcher' ? 'bg-primary-100 text-primary-600' :
                      'bg-secondary-100 text-secondary-600'
                    )}>
                      {user.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium text-gray-900">
                          {user.username}
                        </p>
                        <span className={clsx(
                          'badge text-xs',
                          user.role === 'admin' ? 'badge-error' :
                          user.role === 'researcher' ? 'badge-primary' :
                          'badge-secondary'
                        )}>
                          {user.role}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {user.description}
                      </p>
                      <p className="text-xs text-gray-400 mt-1 font-mono">
                        Password: {user.password}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-4 text-xs text-gray-500 text-center">
              Click on any demo account to auto-fill credentials
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="mt-8 text-center">
          <p className="text-xs text-gray-500">
            CloudScholar v1.0.0 - AWS Research Document Repository
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Powered by React, Node.js, S3, and DynamoDB
          </p>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
