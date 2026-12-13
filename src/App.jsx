import { useEffect, useRef, useState } from 'react'
import './App.css'
import CustomDatePicker from './components/CustomDatePicker'
import CustomTimePicker from './components/CustomTimePicker'

const BUTTON_GAP = 12
const API_ENDPOINT = import.meta.env.VITE_SUBMIT_URL?.trim()
const FOOD_OPTIONS = ['火锅', '烤肉', '寿司', '披萨', '早茶', '拉面', '烧烤', '小龙虾', '麻辣烫', '其他']
const FOOD_EMOJIS = {
  火锅: '🍲',
  烤肉: '🥩',
  寿司: '🍣',
  披萨: '🍕',
  早茶: '🥟',
  拉面: '🍜',
  烧烤: '🍢',
  小龙虾: '🦞',
  麻辣烫: '🌶️',
  其他: '✨',
}
const MAYBE_EMOJIS = ['🥺', '😢', '😭', '😔', '🙈', '😳']

function getLocalToday() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDisplayDate(value) {
  if (!value) return ''
  const [year, month, day] = value.split('-').map(Number)
  return `${year}年${month}月${day}日`
}

function App() {
  const [step, setStep] = useState(1)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [food, setFood] = useState('')
  const [customFood, setCustomFood] = useState('')
  const [buttonPosition, setButtonPosition] = useState(null)
  const [maybeEmoji, setMaybeEmoji] = useState(MAYBE_EMOJIS[0])
  const [emojiVersion, setEmojiVersion] = useState(0)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [submissionStatus, setSubmissionStatus] = useState('idle')
  const [submissionId, setSubmissionId] = useState('')
  const [submissionMessage, setSubmissionMessage] = useState('')
  const actionsRef = useRef(null)
  const maybeButtonRef = useRef(null)
  const audioContextRef = useRef(null)

  const selectedFood = food === '其他' ? customFood.trim() : food
  const canSubmit = Boolean(date && time && selectedFood)

  const ensureAudioContext = () => {
    if (typeof window === 'undefined') return null
    if (!audioContextRef.current) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext
      if (!AudioContextCtor) return null
      audioContextRef.current = new AudioContextCtor()
    }

    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume().catch(() => undefined)
    }

    return audioContextRef.current
  }

  const playSound = (kind = 'tap') => {
    if (!soundEnabled) return

    const audioContext = ensureAudioContext()
    if (!audioContext) return

    const now = audioContext.currentTime
    const gainNode = audioContext.createGain()
    gainNode.gain.setValueAtTime(0.0001, now)
    gainNode.gain.exponentialRampToValueAtTime(kind === 'celebrate' ? 0.035 : 0.025, now + 0.01)
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.12)
    gainNode.connect(audioContext.destination)

    const oscillator = audioContext.createOscillator()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(kind === 'celebrate' ? 760 : 560, now)
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'celebrate' ? 540 : 420, now + 0.09)
    oscillator.connect(gainNode)
    oscillator.start(now)
    oscillator.stop(now + 0.12)
  }

  const playDoubleTone = () => {
    if (!soundEnabled) return

    const audioContext = ensureAudioContext()
    if (!audioContext) return

    const now = audioContext.currentTime
    const sequence = [680, 860]

    sequence.forEach((frequency, index) => {
      const gainNode = audioContext.createGain()
      gainNode.gain.setValueAtTime(0.0001, now + index * 0.06)
      gainNode.gain.exponentialRampToValueAtTime(0.028, now + index * 0.06 + 0.01)
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.06 + 0.12)
      gainNode.connect(audioContext.destination)

      const oscillator = audioContext.createOscillator()
      oscillator.type = 'triangle'
      oscillator.frequency.setValueAtTime(frequency, now + index * 0.06)
      oscillator.connect(gainNode)
      oscillator.start(now + index * 0.06)
      oscillator.stop(now + index * 0.06 + 0.12)
    })
  }

  const moveMaybeButton = () => {
    const actions = actionsRef.current
    const button = maybeButtonRef.current
    if (!actions || !button) return

    const nextPosition = {
      left: Math.round(Math.random() * Math.max(0, actions.clientWidth - button.offsetWidth)),
      top: Math.round(Math.random() * Math.max(0, actions.clientHeight - button.offsetHeight)),
    }

    setButtonPosition(nextPosition)

    setMaybeEmoji((current) => {
      const available = MAYBE_EMOJIS.filter((emoji) => emoji !== current)
      const nextEmoji = available[Math.floor(Math.random() * available.length)] ?? MAYBE_EMOJIS[0]
      return nextEmoji
    })
    setEmojiVersion((current) => current + 1)
  }

  const resetInvitation = () => {
    setStep(1)
    setDate('')
    setTime('')
    setFood('')
    setCustomFood('')
    setButtonPosition(null)
    setSubmissionStatus('idle')
    setSubmissionId('')
    setSubmissionMessage('')
  }

  const generateSubmissionId = () => {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return globalThis.crypto.randomUUID()
    }

    const timestamp = Date.now().toString(36)
    const randomPart = Math.random().toString(36).slice(2, 8)
    return `submission-${timestamp}-${randomPart}`
  }

  const handleSendInvitation = async () => {
    if (!canSubmit || submissionStatus === 'submitting' || submissionStatus === 'success') {
      return
    }

    if (!API_ENDPOINT) {
      try {
        await navigator.clipboard.writeText([formatDisplayDate(date), time, selectedFood].join(" · "))
        setSubmissionStatus("success")
        setSubmissionMessage("安排已复制，快发给对方吧。")
      } catch {
        setSubmissionStatus("error")
        setSubmissionMessage("请手动复制上方的日期、时间和菜单。")
      }
      return
    }
    const nextId = submissionId || generateSubmissionId()
    setSubmissionId(nextId)
    setSubmissionStatus('submitting')
    setSubmissionMessage('')

    try {
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nickname: '',
          date,
          time,
          menu: selectedFood,
          submissionId: nextId,
        }),
      })

      if (!response.ok) {
        throw new Error('request failed')
      }

      const result = await response.json().catch(() => ({}))
      if (!result.success) {
        throw new Error('request failed')
      }

      setSubmissionStatus('success')
      setSubmissionMessage('我已经收到你的约会选择啦。')
      playDoubleTone()
    } catch {
      setSubmissionStatus('error')
      setSubmissionMessage('发送失败，请检查网络后重试。')
    }
  }

  const handleGlobalInteraction = (event) => {
    const target = event.target
    if (target.closest('button') || target.closest('input')) {
      playSound('tap')
    }
  }

  const handleSoundToggle = (event) => {
    event.stopPropagation()
    setSoundEnabled((current) => !current)
  }

  const handleConfirmStep = () => {
    playDoubleTone()
    setStep(4)
  }

  useEffect(() => {
    const keepButtonInside = () => {
      if (!buttonPosition) return
      const actions = actionsRef.current
      const button = maybeButtonRef.current
      if (!actions || !button) return

      setButtonPosition((current) => ({
        left: Math.min(current.left, Math.max(0, actions.clientWidth - button.offsetWidth)),
        top: Math.min(current.top, Math.max(0, actions.clientHeight - button.offsetHeight)),
      }))
    }

    window.addEventListener('resize', keepButtonInside)
    return () => window.removeEventListener('resize', keepButtonInside)
  }, [buttonPosition])

  return (
    <main className="invitation-page" onClickCapture={handleGlobalInteraction}>
      <button
        className="sound-toggle"
        type="button"
        aria-label={soundEnabled ? '关闭声音' : '开启声音'}
        onClick={handleSoundToggle}
      >
        {soundEnabled ? '🔊' : '🔇'}
      </button>

      <div className="page-decor decor-hearts" aria-hidden="true">
        <span className="decor-item heart heart-a">♡</span>
        <span className="decor-item heart heart-b">♡</span>
        <span className="decor-item star star-a">✦</span>
        <span className="decor-item dot dot-a" />
        <span className="decor-item dot dot-b" />
        <span className="decor-item petal petal-a">✿</span>
        <span className="decor-item petal petal-b">✿</span>
      </div>

      <article className={`invitation-card step-${step}`}>
        {step === 1 && (
          <>
            <div className="photo-frame" aria-hidden="true">💌</div>
            <section className="invitation-content step-content">
              <span className="eyebrow">A LITTLE DATE</span>
              <h1>可以和我一起约会吗？</h1>
              <p>时间、地点和好吃的，我都已经认真想过啦。</p>
              <div className="actions" ref={actionsRef} style={{ '--button-gap': `${BUTTON_GAP}px` }}>
                <button className="primary-button yes-button" type="button" onClick={() => setStep(2)}>
                  好呀！
                </button>
                <button
                  className="maybe-button"
                  ref={maybeButtonRef}
                  type="button"
                  onPointerDown={moveMaybeButton}
                  onPointerEnter={moveMaybeButton}
                  onMouseEnter={moveMaybeButton}
                  onFocus={moveMaybeButton}
                  onClick={moveMaybeButton}
                  style={buttonPosition ? { left: buttonPosition.left, top: buttonPosition.top } : undefined}
                >
                  <span className="maybe-button__content">
                    <span key={emojiVersion} className={`maybe-button__emoji${emojiVersion > 0 ? ' is-animated' : ''}`} aria-hidden="true">
                      {maybeEmoji}
                    </span>
                    <span className="maybe-button__label">我再考虑一下</span>
                  </span>
                </button>
              </div>
            </section>
          </>
        )}

        {step > 1 && step < 4 && (
          <div className="step-indicator" aria-label={`第 ${step - 1} 步，共 2 步`}>
            <span className={step >= 2 ? 'active' : ''} />
            <span className={step >= 3 ? 'active' : ''} />
          </div>
        )}

        {step === 2 && (
          <section className="form-step step-content">
            <span className="step-icon" aria-hidden="true">♡</span>
            <span className="eyebrow">PICK A MOMENT</span>
            <h1>那我们什么时候见面？</h1>
            <p className="step-description">选一个值得期待的日子吧。</p>

            <div className="field-group">
              <label htmlFor="date-picker">
                <span className="field-icon" aria-hidden="true">📅</span>
                <span>日期</span>
              </label>
              <CustomDatePicker
                value={date}
                onChange={setDate}
                minDate={getLocalToday()}
                onSelectSound={() => playSound('tap')}
                onConfirmSound={() => playDoubleTone()}
              />
            </div>
            <div className="field-group">
              <label htmlFor="time-picker">
                <span className="field-icon" aria-hidden="true">⏰</span>
                <span>时间</span>
              </label>
              <CustomTimePicker
                value={time}
                onChange={setTime}
                onSelectSound={() => playSound('tap')}
                onConfirmSound={() => playDoubleTone()}
              />
            </div>

            <div className="navigation-buttons">
              <button className="secondary-button" type="button" onClick={() => setStep(1)}>返回</button>
              <button className="primary-button" type="button" disabled={!date || !time} onClick={() => setStep(3)}>下一步</button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="form-step food-step step-content">
            <span className="step-icon" aria-hidden="true">🍽️</span>
            <span className="eyebrow">CHOOSE THE MENU</span>
            <h1>约会想吃什么？</h1>
            <p className="step-description">今天想把快乐做成什么口味？</p>

            <div className="food-grid" role="group" aria-label="选择约会食物">
              {FOOD_OPTIONS.map((option) => (
                <button
                  key={option}
                  className={food === option ? 'selected' : ''}
                  type="button"
                  aria-pressed={food === option}
                  onClick={() => setFood(option)}
                >
                  <span aria-hidden="true">{FOOD_EMOJIS[option]}</span>
                  <span>{option}</span>
                </button>
              ))}
            </div>

            {food === '其他' && (
              <div className="field-group custom-food">
                <label htmlFor="custom-food">想吃什么？</label>
                <input
                  id="custom-food"
                  type="text"
                  maxLength="30"
                  placeholder="输入你想吃的美食"
                  value={customFood}
                  onChange={(event) => setCustomFood(event.target.value)}
                  autoFocus
                />
              </div>
            )}

            <div className="navigation-buttons">
              <button className="secondary-button" type="button" onClick={() => setStep(2)}>返回</button>
              <button className="primary-button" type="button" disabled={!selectedFood} onClick={handleConfirmStep}>确认约会</button>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="confirmation-step step-content" aria-live="polite">
            <span className="success-icon" aria-hidden="true">💗</span>
            <span className="eyebrow">IT'S A DATE</span>
            <h1>约会安排完成！</h1>
            <p className="step-description">已经开始期待和你见面啦。</p>

            <div className="date-summary">
              <div className="summary-card">
                <span className="summary-icon" aria-hidden="true">📅</span>
                <div>
                  <dt>DATE</dt>
                  <dd>{formatDisplayDate(date)}</dd>
                </div>
              </div>
              <div className="summary-card">
                <span className="summary-icon" aria-hidden="true">⏰</span>
                <div>
                  <dt>TIME</dt>
                  <dd>{time}</dd>
                </div>
              </div>
              <div className="summary-card">
                <span className="summary-icon" aria-hidden="true">🍽️</span>
                <div>
                  <dt>MENU</dt>
                  <dd>{selectedFood}</dd>
                </div>
              </div>
            </div>

            <div className="confirmation-actions">
              <button
                className="primary-button submit-button"
                type="button"
                disabled={!canSubmit || submissionStatus === 'submitting' || submissionStatus === 'success'}
                onClick={handleSendInvitation}
              >
                {!API_ENDPOINT ? '复制约会安排' : submissionStatus === 'submitting' ? '正在发送…' : submissionStatus === 'success' ? '已经发送给我啦 💗' : '确认并发送给我 💌'}
              </button>
              {submissionMessage && (
                <p className={`submit-message ${submissionStatus === 'success' ? 'is-success' : 'is-error'}`}>
                  {submissionMessage}
                </p>
              )}
              <button className="secondary-button subtle-button" type="button" onClick={resetInvitation}>重新选择</button>
            </div>
          </section>
        )}
      </article>
    </main>
  )
}

export default App
