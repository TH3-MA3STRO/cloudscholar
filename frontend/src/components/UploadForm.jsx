import React, { useState, useRef } from 'react'
import { Upload, FileText, X, AlertCircle } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import LoadingSpinner from './LoadingSpinner'
import toast from 'react-hot-toast'
import clsx from 'clsx'

const UploadForm = ({ onUploadSuccess, onCancel }) => {
  const { api, user } = useAuth()
  const fileInputRef = useRef(null)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    author: '',
    file: null
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [dragActive, setDragActive] = useState(false)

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

  const validateFile = (file) => {
    const errors = []

    if (!file) {
      errors.push('Please select a file')
      return errors
    }

    // Check file type
    if (file.type !== 'application/pdf') {
      errors.push('Only PDF files are allowed')
    }

    // Check file size (10MB limit)
    const maxSize = 10 * 1024 * 1024 // 10MB
    if (file.size > maxSize) {
      errors.push('File size must be less than 10MB')
    }

    return errors
  }

  const handleFileSelect = (file) => {
    const fileErrors = validateFile(file)

    if (fileErrors.length > 0) {
      setErrors(prev => ({
        ...prev,
        file: fileErrors[0]
      }))
      return
    }

    setFormData(prev => ({
      ...prev,
      file
    }))

    // Clear file error
    if (errors.file) {
      setErrors(prev => ({
        ...prev,
        file: ''
      }))
    }
  }

  const handleFileInputChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDragIn = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setDragActive(true)
    }
  }

  const handleDragOut = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0]
      handleFileSelect(file)
      e.dataTransfer.clearData()
    }
  }

  const validateForm = () => {
    const newErrors = {}

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required'
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required'
    }

    if (!formData.author.trim()) {
      newErrors.author = 'Author is required'
    }

    if (!formData.file) {
      newErrors.file = 'Please select a PDF file'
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
      const uploadData = new FormData()
      uploadData.append('file', formData.file)
      uploadData.append('title', formData.title.trim())
      uploadData.append('description', formData.description.trim())
      uploadData.append('author', formData.author.trim())

      const response = await api.post('/documents', uploadData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })

      toast.success('Document uploaded successfully!')

      // Reset form
      setFormData({
        title: '',
        description: '',
        author: '',
        file: null
      })

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      // Call success callback
      if (onUploadSuccess) {
        onUploadSuccess(response.data.document)
      }

    } catch (error) {
      console.error('Upload error:', error)

      const errorMessage = error.response?.data?.message || 'Upload failed. Please try again.'
      toast.error(errorMessage)

      setErrors({
        general: errorMessage
      })
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    setFormData({
      title: '',
      description: '',
      author: '',
      file: null
    })
    setErrors({})

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }

    if (onCancel) {
      onCancel()
    }
  }

  const removeFile = () => {
    setFormData(prev => ({
      ...prev,
      file: null
    }))

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div className="bg-white shadow-medium rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-900">
          Upload New Document
        </h3>
        {onCancel && (
          <button
            onClick={handleCancel}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* General error */}
        {errors.general && (
          <div className="alert-error">
            <AlertCircle className="w-4 h-4 text-error-600 mr-2" />
            <p className="text-sm text-error-600">{errors.general}</p>
          </div>
        )}

        {/* File upload area */}
        <div className="form-group">
          <label className="form-label">
            Document File (PDF only)
          </label>

          {!formData.file ? (
            <div
              className={clsx(
                'mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md transition-colors',
                dragActive
                  ? 'border-primary-400 bg-primary-50'
                  : errors.file
                    ? 'border-error-300 bg-error-50'
                    : 'border-gray-300 hover:border-gray-400'
              )}
              onDragEnter={handleDragIn}
              onDragLeave={handleDragOut}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <div className="space-y-1 text-center">
                <Upload className={clsx(
                  'mx-auto h-12 w-12',
                  dragActive ? 'text-primary-400' : 'text-gray-400'
                )} />
                <div className="flex text-sm text-gray-600">
                  <label
                    htmlFor="file-upload"
                    className="relative cursor-pointer bg-white rounded-md font-medium text-primary-600 hover:text-primary-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-primary-500"
                  >
                    <span>Upload a file</span>
                    <input
                      id="file-upload"
                      ref={fileInputRef}
                      name="file-upload"
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleFileInputChange}
                      className="sr-only"
                    />
                  </label>
                  <p className="pl-1">or drag and drop</p>
                </div>
                <p className="text-xs text-gray-500">
                  PDF files up to 10MB
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-1 flex items-center justify-between p-3 border border-gray-300 rounded-md bg-gray-50">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5 text-error-600" />
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {formData.file.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatFileSize(formData.file.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={removeFile}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {errors.file && (
            <p className="form-error">{errors.file}</p>
          )}
        </div>

        {/* Title field */}
        <div className="form-group">
          <label htmlFor="title" className="form-label">
            Title *
          </label>
          <input
            type="text"
            id="title"
            name="title"
            value={formData.title}
            onChange={handleInputChange}
            className={clsx(
              'input',
              errors.title && 'input-error'
            )}
            placeholder="Enter document title"
          />
          {errors.title && (
            <p className="form-error">{errors.title}</p>
          )}
        </div>

        {/* Description field */}
        <div className="form-group">
          <label htmlFor="description" className="form-label">
            Description *
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            value={formData.description}
            onChange={handleInputChange}
            className={clsx(
              'input',
              errors.description && 'input-error'
            )}
            placeholder="Enter document description"
          />
          {errors.description && (
            <p className="form-error">{errors.description}</p>
          )}
        </div>

        {/* Author field */}
        <div className="form-group">
          <label htmlFor="author" className="form-label">
            Author *
          </label>
          <input
            type="text"
            id="author"
            name="author"
            value={formData.author}
            onChange={handleInputChange}
            className={clsx(
              'input',
              errors.author && 'input-error'
            )}
            placeholder="Enter author name"
          />
          {errors.author && (
            <p className="form-error">{errors.author}</p>
          )}
        </div>

        {/* Form actions */}
        <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
          {onCancel && (
            <button
              type="button"
              onClick={handleCancel}
              className="btn-outline"
              disabled={loading}
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary"
          >
            {loading ? (
              <LoadingSpinner size="sm" color="white" text="Uploading..." />
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload Document
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}

export default UploadForm
