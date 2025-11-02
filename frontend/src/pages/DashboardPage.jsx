import React, { useState, useEffect } from 'react'
import { Plus, RefreshCw, BarChart3, Users, FileText, Upload as UploadIcon } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import UploadForm from '../components/UploadForm'
import DocumentsTable from '../components/DocumentsTable'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'
import clsx from 'clsx'

const DashboardPage = () => {
  const { api, user, hasRole, hasAnyRole } = useAuth()
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState(null)
  const [showUploadForm, setShowUploadForm] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    fetchDocuments()
    if (hasRole('admin')) {
      fetchStats()
    }
  }, [])

  const fetchDocuments = async () => {
    try {
      const response = await api.get('/documents')
      setDocuments(response.data.documents || [])
    } catch (error) {
      console.error('Fetch documents error:', error)
      const errorMessage = error.response?.data?.message || 'Failed to load documents'
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const fetchStats = async () => {
    try {
      const response = await api.get('/documents/stats/summary')
      setStats(response.data)
    } catch (error) {
      console.error('Fetch stats error:', error)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await fetchDocuments()
      if (hasRole('admin')) {
        await fetchStats()
      }
      toast.success('Documents refreshed')
    } catch (error) {
      console.error('Refresh error:', error)
    } finally {
      setRefreshing(false)
    }
  }

  const handleUploadSuccess = (newDocument) => {
    setDocuments(prev => [newDocument, ...prev])
    setShowUploadForm(false)
    if (hasRole('admin')) {
      fetchStats()
    }
  }

  const handleDocumentDelete = (documentId) => {
    setDocuments(prev => prev.filter(doc => doc.documentId !== documentId))
    if (hasRole('admin')) {
      fetchStats()
    }
  }

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const StatsCard = ({ title, value, icon: Icon, color = 'primary', subtitle }) => (
    <div className="bg-white overflow-hidden shadow rounded-lg">
      <div className="p-5">
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <div className={clsx(
              'w-8 h-8 rounded-md flex items-center justify-center',
              color === 'primary' && 'bg-primary-100',
              color === 'success' && 'bg-success-100',
              color === 'warning' && 'bg-warning-100',
              color === 'error' && 'bg-error-100'
            )}>
              <Icon className={clsx(
                'w-5 h-5',
                color === 'primary' && 'text-primary-600',
                color === 'success' && 'text-success-600',
                color === 'warning' && 'text-warning-600',
                color === 'error' && 'text-error-600'
              )} />
            </div>
          </div>
          <div className="ml-5 w-0 flex-1">
            <dl>
              <dt className="text-sm font-medium text-gray-500 truncate">
                {title}
              </dt>
              <dd className="text-lg font-medium text-gray-900">
                {value}
              </dd>
              {subtitle && (
                <dd className="text-xs text-gray-500 mt-1">
                  {subtitle}
                </dd>
              )}
            </dl>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome back, {user?.username}!
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage your research documents in the cloud
            </p>
          </div>

          <div className="mt-4 sm:mt-0 flex items-center space-x-3">
            {/* Refresh button */}
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="btn-outline flex items-center"
            >
              <RefreshCw className={clsx(
                'w-4 h-4 mr-2',
                refreshing && 'animate-spin'
              )} />
              Refresh
            </button>

            {/* Upload button (hidden for viewers) */}
            {hasAnyRole(['admin', 'researcher']) && (
              <button
                onClick={() => setShowUploadForm(true)}
                className="btn-primary flex items-center"
              >
                <Plus className="w-4 h-4 mr-2" />
                Upload Document
              </button>
            )}
          </div>
        </div>

        {/* Stats cards (admin only) */}
        {hasRole('admin') && stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
            <StatsCard
              title="Total Documents"
              value={stats.totalDocuments.toLocaleString()}
              icon={FileText}
              color="primary"
            />
            <StatsCard
              title="Total Size"
              value={formatFileSize(stats.totalSize)}
              icon={BarChart3}
              color="success"
            />
            <StatsCard
              title="Active Uploaders"
              value={Object.keys(stats.documentsByUploader || {}).length}
              icon={Users}
              color="warning"
            />
            <StatsCard
              title="Recent Uploads"
              value={stats.recentUploads?.length || 0}
              icon={UploadIcon}
              color="error"
              subtitle="Last 5 uploads"
            />
          </div>
        )}

        {/* Role-specific info */}
        <div className="mb-6">
          <div className={clsx(
            'rounded-md p-4',
            user?.role === 'admin' && 'bg-error-50 border border-error-200',
            user?.role === 'researcher' && 'bg-primary-50 border border-primary-200',
            user?.role === 'viewer' && 'bg-secondary-50 border border-secondary-200'
          )}>
            <div className="flex">
              <div className="flex-shrink-0">
                {user?.role === 'admin' && <BarChart3 className="h-5 w-5 text-error-400" />}
                {user?.role === 'researcher' && <FileText className="h-5 w-5 text-primary-400" />}
                {user?.role === 'viewer' && <Users className="h-5 w-5 text-secondary-400" />}
              </div>
              <div className="ml-3">
                <h3 className={clsx(
                  'text-sm font-medium',
                  user?.role === 'admin' && 'text-error-800',
                  user?.role === 'researcher' && 'text-primary-800',
                  user?.role === 'viewer' && 'text-secondary-800'
                )}>
                  {user?.role === 'admin' && 'Administrator Access'}
                  {user?.role === 'researcher' && 'Researcher Access'}
                  {user?.role === 'viewer' && 'Viewer Access'}
                </h3>
                <div className={clsx(
                  'mt-2 text-sm',
                  user?.role === 'admin' && 'text-error-700',
                  user?.role === 'researcher' && 'text-primary-700',
                  user?.role === 'viewer' && 'text-secondary-700'
                )}>
                  <p>
                    {user?.role === 'admin' && 'You have full access to all documents and can delete any document.'}
                    {user?.role === 'researcher' && 'You can upload new documents and view your own uploads.'}
                    {user?.role === 'viewer' && 'You can view and download all documents but cannot upload new ones.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Upload form modal */}
        {showUploadForm && (
          <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <UploadForm
                onUploadSuccess={handleUploadSuccess}
                onCancel={() => setShowUploadForm(false)}
              />
            </div>
          </div>
        )}

        {/* Documents table */}
        <DocumentsTable
          documents={documents}
          loading={loading}
          onRefresh={handleRefresh}
          onDelete={handleDocumentDelete}
        />

        {/* Recent uploads section (admin only) */}
        {hasRole('admin') && stats?.recentUploads?.length > 0 && (
          <div className="mt-8">
            <div className="bg-white shadow rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                  Recent Uploads
                </h3>
                <div className="space-y-3">
                  {stats.recentUploads.map((upload) => (
                    <div key={upload.documentId} className="flex items-center justify-between p-3 bg-gray-50 rounded-md">
                      <div className="flex items-center space-x-3">
                        <FileText className="w-5 h-5 text-primary-600" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {upload.title}
                          </p>
                          <p className="text-xs text-gray-500">
                            by {upload.uploader}
                          </p>
                        </div>
                      </div>
                      <div className="text-xs text-gray-500">
                        {new Date(upload.uploadedAt).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Empty state for no documents */}
        {!loading && documents.length === 0 && (
          <div className="text-center py-12">
            <FileText className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No documents yet</h3>
            <p className="mt-1 text-sm text-gray-500">
              {hasAnyRole(['admin', 'researcher'])
                ? 'Get started by uploading your first document.'
                : 'No documents have been uploaded yet.'
              }
            </p>
            {hasAnyRole(['admin', 'researcher']) && (
              <div className="mt-6">
                <button
                  onClick={() => setShowUploadForm(true)}
                  className="btn-primary"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Upload First Document
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default DashboardPage
