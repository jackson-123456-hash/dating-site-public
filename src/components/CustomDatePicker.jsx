import { useEffect, useMemo, useRef, useState } from 'react'

function formatDisplayDate(value) {
  if (!value) return ''

  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return ''
  return `${year}年${month}月${day}日`
}

function getMonthDays(year, month) {
  const firstDay = new Date(year, month - 1, 1)
  const lastDay = new Date(year, month, 0)
  const daysInMonth = lastDay.getDate()
  const leading = firstDay.getDay()
  return { daysInMonth, leading }
}

function isSameDay(a, b) {
  if (!a || !b) return false
  const [aYear, aMonth, aDay] = a.split('-').map(Number)
  const [bYear, bMonth, bDay] = b.split('-').map(Number)
  return aYear === bYear && aMonth === bMonth && aDay === bDay
}

function parseDateValue(value) {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  return { year, month, day }
}

function createDateValue(year, month, day) {
  const mm = String(month).padStart(2, '0')
  const dd = String(day).padStart(2, '0')
  return `${year}-${mm}-${dd}`
}

function CustomDatePicker({ value, onChange, minDate, onSelectSound, onConfirmSound, disabled }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value || '')
  const [viewDate, setViewDate] = useState(() => {
    if (value) {
      const [year, month] = value.split('-').map(Number)
      return { year, month }
    }
    const today = new Date()
    return { year: today.getFullYear(), month: today.getMonth() + 1 }
  })
  const dialogRef = useRef(null)
  const triggerRef = useRef(null)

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

  const openPanel = () => {
    if (disabled) return
    setDraft(value || '')
    setOpen(true)
    onSelectSound?.()
    if (value) {
      const [year, month] = value.split('-').map(Number)
      setViewDate({ year, month })
    } else {
      const today = new Date()
      setViewDate({ year: today.getFullYear(), month: today.getMonth() + 1 })
    }
  }

  const handleConfirm = () => {
    onChange(draft)
    onConfirmSound?.()
    setOpen(false)
  }

  const handleCancel = () => {
    setDraft(value || '')
    setOpen(false)
  }

  const monthLabel = `${viewDate.year}年${viewDate.month}月`

  const displayDays = useMemo(() => {
    const { daysInMonth, leading } = getMonthDays(viewDate.year, viewDate.month)
    const items = []
    for (let i = 0; i < leading; i += 1) {
      items.push({ day: null, disabled: true, key: `empty-${i}` })
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const candidate = createDateValue(viewDate.year, viewDate.month, day)
      const parsedMin = parseDateValue(minDate)
      const minDateValue = minDate ? new Date(parsedMin.year, parsedMin.month - 1, parsedMin.day) : null
      const candidateDate = new Date(viewDate.year, viewDate.month - 1, day)
      const disabled = !!(minDateValue && candidateDate < minDateValue)
      items.push({ day, disabled, dateValue: candidate, key: `day-${day}` })
    }

    return items
  }, [minDate, viewDate])

  const todayValue = useMemo(() => {
    const today = new Date()
    return createDateValue(today.getFullYear(), today.getMonth() + 1, today.getDate())
  }, [])

  return (
    <div className="custom-picker-wrapper">
      <button
        ref={triggerRef}
        className={`custom-picker-trigger ${open ? 'is-open' : ''}`}
        type="button"
        aria-label={value ? `选择日期，当前为${formatDisplayDate(value)}` : '选择日期'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={openPanel}
      >
        <span className="picker-label">
          <span className="picker-icon" aria-hidden="true">📅</span>
          <span>{value ? formatDisplayDate(value) : '选择日期'}</span>
        </span>
        <span className="picker-chevron" aria-hidden="true">▾</span>
      </button>

      {open && (
        <div className="picker-overlay" role="presentation">
          <div className="picker-dialog" ref={dialogRef} role="dialog" aria-label="日期选择器">
            <div className="picker-header">
              <button className="picker-nav" type="button" onClick={() => setViewDate((current) => ({ ...current, month: current.month === 1 ? 12 : current.month - 1, year: current.month === 1 ? current.year - 1 : current.year }))} aria-label="上个月">
                ←
              </button>
              <div className="picker-title">{monthLabel}</div>
              <button className="picker-nav" type="button" onClick={() => setViewDate((current) => ({ ...current, month: current.month === 12 ? 1 : current.month + 1, year: current.month === 12 ? current.year + 1 : current.year }))} aria-label="下个月">
                →
              </button>
            </div>

            <div className="picker-weekdays" aria-hidden="true">
              {['日', '一', '二', '三', '四', '五', '六'].map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className="picker-grid">
              {displayDays.map((item) => (
                <button
                  key={item.key}
                  className={[
                    'picker-cell',
                    item.day === null ? 'is-empty' : '',
                    item.disabled ? 'is-disabled' : '',
                    draft && item.dateValue && isSameDay(draft, item.dateValue) ? 'is-selected' : '',
                    item.dateValue === todayValue ? 'is-today' : '',
                  ].filter(Boolean).join(' ')}
                  type="button"
                  disabled={item.day === null || item.disabled}
                  onClick={() => {
                    if (item.day === null || item.disabled) return
                    setDraft(item.dateValue)
                    onSelectSound?.()
                  }}
                >
                  {item.day}
                </button>
              ))}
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

export default CustomDatePicker
