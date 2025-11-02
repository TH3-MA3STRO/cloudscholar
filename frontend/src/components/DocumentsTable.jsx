import React, { useState } from 'react'
import { Download, Trash2, Eye, Calendar, User, FileText, Search, Filter, ChevronDown } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import LoadingSpinner from './LoadingSpinner'
import toast from 'react-hot-toast'
import clsx from 'clsx'

const DocumentsTable = ({ documents, loading, onRefresh, onDelete }) => {
  const { api, user, hasRole } = useAuth()
  const [downloadingId, setDownloadingId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [sortField, setSortField] = useState('uploadedAt')
  const [sortDirection, setSortDirection] = useState('desc')
  const [filterAuthor, setFilterAuthor] = useState('')

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatFileSize = (bytes) => {
    if (!bytes) return 'Unknown'
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const handleDownload = async (document) => {
    setDownloadingId(document.documentId)

    try {
      const response = await api.get(`/documents/${document.documentId}/download`)
      const { downloadUrl, fileName } = response.data

      // Create a temporary link and trigger download
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = fileName || document.originalFileName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      toast.success('Download started')
    } catch (error) {
      console.error('Download error:', error)
      const errorMessage = error.response?.data?.message || 'Download failed'
      toast.error(errorMessage)
    } finally {
      setDownloadingId(null)
    }
  }

  const handleDelete = async (document) => {
    if (!hasRole('admin')) {
      toast.error('Only admins can delete documents')
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${document.title}"? This action cannot be undone.`
    )

    if (!confirmed) return

    setDeletingId(document.documentId)

    try {
      await api.delete(`/documents/${document.documentId}`)
      toast.success('Document deleted successfully')

      if (onDelete) {
        onDelete(document.documentId)
      }

      if (onRefresh) {
        onRefresh()
      }
    } catch (error) {
      console.error('Delete error:', error)
      const errorMessage = error.response?.data?.message || 'Delete failed'
      toast.error(errorMessage)
    } finally {
      setDeletingId(null)
    }
  }

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('desc')
    }
  }

  // Filter and sort documents
  const filteredAndSortedDocuments = React.useMemo(() => {
    let filtered = documents

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(doc =>
        doc.title.toLowerCase().includes(term) ||
        doc.description.toLowerCase().includes(term) ||
        doc.author.toLowerCase().includes(term) ||
        doc.uploader.toLowerCase().includes(term)
      )
    }

    // Apply author filter
    if (filterAuthor) {
      const author = filterAuthor.toLowerCase()
      filtered = filtered.filter(doc =>
        doc.author.toLowerCase().includes(author)
      )
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue = a[sortField]
      let bValue = b[sortField]

      if (sortField === 'uploadedAt') {
        aValue = new Date(aValue)
        bValue = new Date(bValue)
      } else if (typeof aValue === 'string') {
        aValue = aValue.toLowerCase()
        bValue = bValue.toLowerCase()
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1
      return 0
    })

    return filtered
  }, [documents, searchTerm, filterAuthor, sortField, sortDirection])

  // Get unique authors for filter dropdown
  const uniqueAuthors = React.useMemo(() => {
    const authors = [...new Set(documents.map(doc => doc.author))]
    return authors.sort()
  }, [documents])

  const SortButton = ({ field, children }) => (
    <button
      onClick={() => handleSort(field)}
      className="flex items-center space-x-1 hover:text-gray-900 transition-colors"
    >
      <span>{children}</span>
      {sortField === field && (
        <ChevronDown
          className={clsx(
            'w-4 h-4 transition-transform',
            sortDirection === 'asc' && 'rotate-180'
          )}
        />
      )}
    </button>
  )

  if (loading) {
    return (
      <div className="bg-white shadow-medium rounded-lg p-8">
        <div className="flex items-center justify-center">
          <LoadingSpinner size="lg" text="Loading documents..." />
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white shadow-medium rounded-lg overflow-hidden">
      {/* Header with search and filters */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
          <h3 className="text-lg font-semibold text-gray-900">
            Documents ({filteredAndSortedDocuments.length})
          </h3>

          <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3">
            {/* Search input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search documents..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md text-sm focus:ring-primary-500 focus:border-primary-500"
              />
            </div>

            {/* Author filter */}
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <select
                value={filterAuthor}
                onChange={(e) => setFilterAuthor(e.target.value)}
                className="pl-10 pr-8 py-2 border border-gray-300 rounded-md text-sm focus:ring-primary-500 focus:border-primary-500 appearance-none bg-white"
              >
                <option value="">All Authors</option>
                {uniqueAuthors.map(author => (
                  <option key={author} value={author}>{author}</option>
                ))}
              </select>
            </div>

            {/* Refresh button */}
            {onRefresh && (
              <button
                onClick={onRefresh}
                className="btn-outline text-sm"
              >
                Refresh
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      {filteredAndSortedDocuments.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <FileText className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No documents found</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchTerm || filterAuthor
              ? 'Try adjusting your search or filter criteria.'
              : 'Get started by uploading your first document.'
            }
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table">
            <thead className="table-header">
              <tr>
                <th className="table-header-cell">
                  <SortButton field="title">Title</SortButton>
                </th>
                <th className="table-header-cell">
                  <SortButton field="author">Author</SortButton>
                </th>
                <th className="table-header-cell">
                  <SortButton field="uploader">Uploaded By</SortButton>
                </th>
                <th className="table-header-cell">
                  <SortButton field="uploadedAt">Date</SortButton>
                </th>
                <th className="table-header-cell">
                  <SortButton field="fileSize">Size</SortButton>
                </th>
                <th className="table-header-cell">Actions</th>
              </tr>
            </thead>
            <tbody className="table-body">
              {filteredAndSortedDocuments.map((document) => (
                <tr key={document.documentId} className="table-row">
                  <td className="table-cell">
                    <div className="flex items-start space-x-3">
                      <div className="flex-shrink-0">
                        <FileText className="w-5 h-5 text-error-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {document.title}
                        </p>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                          {document.description}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="table-cell">
                    <div className="flex items-center space-x-2">
                      <User className="w-4 h-4 text-gray-400" />
                      <span className="text-sm text-gray-900">{document.author}</span>
                    </div>
                  </td>
                  <td className="table-cell">
                    <span className="text-sm text-gray-900">{document.uploader}</span>
                  </td>
                  <td className="table-cell">
                    <div className="flex items-center space-x-2">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      <span className="text-sm text-gray-900">
                        {formatDate(document.uploadedAt)}
                      </span>
                    </div>
                  </td>
                  <td className="table-cell">
                    <span className="text-sm text-gray-500">
                      {formatFileSize(document.fileSize)}
                    </span>
                  </td>
                  <td className="table-cell">
                    <div className="flex items-center space-x-2">
                      {/* Download button */}
                      <button
                        onClick={() => handleDownload(document)}
                        disabled={downloadingId === document.documentId}
                        className="p-1 text-primary-600 hover:text-primary-900 hover:bg-primary-50 rounded transition-colors"
                        title="Download"
                      >
                        {downloadingId === document.documentId ? (
                          <LoadingSpinner size="xs" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                      </button>

                      {/* Delete button (admin only) */}
                      {hasRole('admin') && (
                        <button
                          onClick={() => handleDelete(document)}
                          disabled={deletingId === document.documentId}
                          className="p-1 text-error-600 hover:text-error-900 hover:bg-error-50 rounded transition-colors"
                          title="Delete"
                        >
                          {deletingId === document.documentId ? (
                            <LoadingSpinner size="xs" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default DocumentsTable
