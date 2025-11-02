import React from 'react'
import { Loader2 } from 'lucide-react'
import clsx from 'clsx'

const LoadingSpinner = ({
  size = 'md',
  color = 'primary',
  text = '',
  className = '',
  fullScreen = false
}) => {
  const sizeClasses = {
    xs: 'w-3 h-3',
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
    xl: 'w-12 h-12'
  }

  const colorClasses = {
    primary: 'text-primary-600',
    secondary: 'text-secondary-600',
    white: 'text-white',
    gray: 'text-gray-600'
  }

  const spinnerElement = (
    <div className={clsx('flex items-center justify-center', className)}>
      <Loader2
        className={clsx(
          'animate-spin',
          sizeClasses[size],
          colorClasses[color]
        )}
      />
      {text && (
        <span className={clsx(
          'ml-2 text-sm font-medium',
          colorClasses[color]
        )}>
          {text}
        </span>
      )}
    </div>
  )

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-white bg-opacity-75 flex items-center justify-center z-50">
        {spinnerElement}
      </div>
    )
  }

  return spinnerElement
}

export default LoadingSpinner
