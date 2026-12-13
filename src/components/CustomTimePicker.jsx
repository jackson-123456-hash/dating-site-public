import { useEffect, useMemo, useRef, useState } from 'react'

function pad(value) {
  return String(value).padStart(2, '0')
}

function parseTimeValue(value) {
  if (!value) return { hour: 0, minute: 0 }
  const [hourText, minuteText] = value.split(':')
  return { hour: Number(hourText) || 0, minute: Number(minuteText) || 0 }
}

function CustomTimePicker({ value, onChange, onSelectSound, onConfirmSound, disabled }) {
  const [open, setOpen] = useState(false)
  const [hour, setHour] = useState(0)
  const [minute, setMinute] = useState(0)
  const dialogRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const handleClickOutside = (event) => {
      if (dialogRef.current && !dialogRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [open])

  const hours = useMemo(() => Array.from({ length: 24 }, (_, index) => index), [])
  const minutes = useMemo(() => Array.from({ length: 12 }, (_, index) => index * 5), [])

  const openPanel = () => {
    if (disabled) return
    setOpen(true)
    onSelectSound?.()
    if (value) {
      const parsed = parseTimeValue(value)
      setHour(parsed.hour)
      setMinute(parsed.minute)
    } else {
      const now = new Date()
      const nextHour = now.getHours()
      const nextMinute = Math.floor(now.getMinutes() / 5) * 5
      setHour(nextHour)
      setMinute(nextMinute)
    }
  }

  const handleConfirm = () => {
    const nextValue = `${pad(hour)}:${pad(minute)}`
    onChange(nextValue)
    onConfirmSound?.()
    setOpen(false)
  }

  const handleCancel = () => {
    const parsed = parseTimeValue(value)
    setHour(parsed.hour)
    setMinute(parsed.minute)
    setOpen(false)
  }

  return (
    <div className="custom-picker-wrapper">
      <button
        className={`custom-picker-trigger ${open ? 'is-open' : ''}`}
        type="button"
        aria-label={value ? `选择时间，当前为${value}` : '选择时间'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={openPanel}
      >
        <span className="picker-label">
          <span className="picker-icon" aria-hidden="true">⏰</span>
          <span>{value || '选择时间'}</span>
        </span>
        <span className="picker-chevron" aria-hidden="true">▾</span>
      </button>

      {open && (
        <div className="picker-overlay" role="presentation">
          <div className="picker-dialog picker-dialog--time" ref={dialogRef} role="dialog" aria-label="时间选择器">
            <div className="picker-time-columns" aria-label="时间选择列表">
              <div className="picker-scroll-column">
                <div className="picker-scroll-spacer" />
                {hours.map((item) => (
                  <button
                    key={item}
                    className={`picker-scroll-option ${hour === item ? 'is-active' : ''}`}
                    type="button"
                    onClick={() => {
                      setHour(item)
                      onSelectSound?.()
                    }}
                  >
                    {pad(item)}
                  </button>
                ))}
                <div className="picker-scroll-spacer" />
              </div>
              <div className="picker-scroll-column">
                <div className="picker-scroll-spacer" />
                {minutes.map((item) => (
                  <button
                    key={item}
                    className={`picker-scroll-option ${minute === item ? 'is-active' : ''}`}
                    type="button"
                    onClick={() => {
                      setMinute(item)
                      onSelectSound?.()
                    }}
                  >
                    {pad(item)}
                  </button>
                ))}
                <div className="picker-scroll-spacer" />
              </div>
            </div>

            <div className="picker-actions">
              <button className="picker-action secondary" type="button" onClick={handleCancel}>取消</button>
              <button className="picker-action primary" type="button" onClick={handleConfirm}>确认</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CustomTimePicker
