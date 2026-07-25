import { useState, useEffect, useCallback, useRef } from 'react'
import { chapter1, chapter2, chapter3, chapter4, chapter5, chapter6, chapter7, chapter8, chapter9, chapter10 } from './data.js'
import { Game } from './game.js'
import { db } from './firebase.js'
import { doc, getDoc, setDoc, increment } from 'firebase/firestore'

const STORAGE_KEY = 'revelation-blank-progress'

function getProgress(chapterNum) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    return data.chapter === String(chapterNum) ? data : null
  } catch {
    return null
  }
}

function setProgress(chapterNum, verseIndex) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      chapter: String(chapterNum),
      verseIndex: Number(verseIndex)
    }))
  } catch {}
}

function clearProgress(chapterNum) {
  try {
    const cur = getProgress(chapterNum)
    if (cur) localStorage.removeItem(STORAGE_KEY)
  } catch {}
}

function useDarkMode() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  // 시스템 테마 변경 감지 (저장된 값 없을 때만)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (e) => {
      if (!localStorage.getItem('theme')) setDark(e.matches)
    }
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  return [dark, setDark]
}

function App() {
  const [dark, setDark] = useDarkMode()
  const [game, setGame] = useState(null)
  const [chapterId, setChapterId] = useState(null)
  const [currentVerse, setCurrentVerse] = useState(null)
  const [screen, setScreen] = useState('start') // 'start', 'verse', 'result', 'final'
  const [result, setResult] = useState(null)
  const [userAnswers, setUserAnswers] = useState([])
  const [resumeModal, setResumeModal] = useState({
    open: false,
    chapterNum: null,
    verseIndex: 0
  })
  const lastEnterAtRef = useRef(0)

  const startGame = useCallback((chapterNum, options = {}) => {
    let chapter
    switch (chapterNum) {
      case '1':
        chapter = chapter1
        break
      case '2':
        chapter = chapter2
        break
      case '3':
        chapter = chapter3
        break
      case '4':
        chapter = chapter4
        break
      case '5':
        chapter = chapter5
        break
      case '6':
        chapter = chapter6
        break
      case '7':
        chapter = chapter7
        break
      case '8':
        chapter = chapter8
        break
      case '9':
        chapter = chapter9
        break
      case '10':
        chapter = chapter10
        break
      default:
        chapter = chapter1
    }

    const newGame = new Game(chapter)
    const startVerseIndex = options.startVerseIndex ?? 0
    if (startVerseIndex > 0) {
      newGame.currentVerseIndex = startVerseIndex
    }
    setChapterId(chapterNum)
    setGame(newGame)
    setCurrentVerse(newGame.getCurrentVerse())
    setScreen('verse')
    setResult(null)
    setUserAnswers([])
    setProgress(chapterNum, newGame.currentVerseIndex)
  }, [])

  const handleChapterSelect = useCallback((chapterNum) => {
    let chapter
    switch (chapterNum) {
      case '1':
        chapter = chapter1
        break
      case '2':
        chapter = chapter2
        break
      case '3':
        chapter = chapter3
        break
      case '4':
        chapter = chapter4
        break
      case '5':
        chapter = chapter5
        break
      case '6':
        chapter = chapter6
        break
      case '7':
        chapter = chapter7
        break
      case '8':
        chapter = chapter8
        break
      case '9':
        chapter = chapter9
        break
      case '10':
        chapter = chapter10
        break
      default:
        chapter = chapter1
    }
    const totalVerses = chapter.verses.length
    const progress = getProgress(chapterNum)

    if (progress != null && progress.verseIndex > 0 && progress.verseIndex < totalVerses) {
      setResumeModal({
        open: true,
        chapterNum,
        verseIndex: progress.verseIndex
      })
    } else {
      if (progress != null && progress.verseIndex >= totalVerses) clearProgress(chapterNum)
      startGame(chapterNum)
    }
  }, [startGame])

  const closeResumeModal = useCallback(() => {
    setResumeModal({ open: false, chapterNum: null, verseIndex: 0 })
  }, [])

  const handleResumeConfirm = useCallback(() => {
    if (!resumeModal.chapterNum) return
    startGame(resumeModal.chapterNum, { startVerseIndex: resumeModal.verseIndex })
    closeResumeModal()
  }, [resumeModal.chapterNum, resumeModal.verseIndex, startGame, closeResumeModal])

  const handleResumeCancel = useCallback(() => {
    if (!resumeModal.chapterNum) return
    clearProgress(resumeModal.chapterNum)
    startGame(resumeModal.chapterNum)
    closeResumeModal()
  }, [resumeModal.chapterNum, startGame, closeResumeModal])

  // 다음 절로 이동
  const nextVerse = useCallback(() => {
    if (game && game.nextVerse()) {
      setCurrentVerse(game.getCurrentVerse())
      setScreen('verse')
      setResult(null)
      setUserAnswers([])
      if (chapterId != null) setProgress(chapterId, game.currentVerseIndex)
    } else {
      if (chapterId != null) clearProgress(chapterId)
      setScreen('final')
    }
  }, [game, chapterId])

  // 이전 절로 이동
  const prevVerse = useCallback(() => {
    if (game && game.prevVerse()) {
      setCurrentVerse(game.getCurrentVerse())
      setScreen('verse')
      setResult(null)
      setUserAnswers([])
      if (chapterId != null) setProgress(chapterId, game.currentVerseIndex)
    }
  }, [game, chapterId])

  // 답안 제출
  const handleSubmit = useCallback(() => {
    if (!game || !currentVerse) return

    const answers = []

    if (currentVerse.isFullBlank) {
      const answer = document.getElementById('answer-0')?.value || ''
      answers.push(answer)
    } else if (currentVerse.blanks.length === 0) {
      // 빈칸이 없는 경우 바로 다음으로
      nextVerse()
      return
    } else {
      currentVerse.blanks.forEach((blank, index) => {
        const answer = document.getElementById(`answer-${index}`)?.value || ''
        answers.push(answer)
      })
    }

    const checkResult = game.checkAnswer(currentVerse, answers)
    setResult(checkResult)
    setScreen('result')
    if (chapterId != null) setProgress(chapterId, game.currentVerseIndex)
  }, [game, currentVerse, chapterId])

  // 다시 풀기
  const handleRetry = () => {
    if (game) {
      game.removeLastResult()
      setResult(null)
      setScreen('verse')
      setUserAnswers([])
    }
  }


  // PC 단축키 처리
  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target
      const isTypingTarget = target instanceof HTMLElement && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      )

      if (e.key === 'Enter' && !e.shiftKey) {
        if (e.repeat) return
        const now = Date.now()
        if (now - lastEnterAtRef.current < 250) return
        lastEnterAtRef.current = now
        e.preventDefault()
        if (screen === 'verse') {
          handleSubmit()
        } else if (screen === 'result') {
          nextVerse()
        }
        return
      }

      const isRetryKey = e.code === 'KeyR' || e.key?.toLowerCase() === 'r' || e.key === 'ㄱ'
      if (isRetryKey && screen === 'result' && !isTypingTarget) {
        e.preventDefault()
        handleRetry()
      }
    }

    if (screen === 'verse' || screen === 'result') {
      document.addEventListener('keydown', handleKeyDown)
      return () => document.removeEventListener('keydown', handleKeyDown)
    }
  }, [screen, handleSubmit, nextVerse, handleRetry])

  if (screen === 'start') {
    return (
      <StartScreen
        onChapterSelect={handleChapterSelect}
        resumeModal={resumeModal}
        onResumeConfirm={handleResumeConfirm}
        onResumeCancel={handleResumeCancel}
        dark={dark}
        onToggleDark={() => setDark(d => !d)}
      />
    )
  }

  if (screen === 'final') {
    return <FinalResult game={game} onRestart={() => setScreen('start')} />
  }

  const goToMain = () => {
    setScreen('start')
    setGame(null)
    setCurrentVerse(null)
    setResult(null)
    setChapterId(null)
  }

  if (screen === 'result' && result) {
    return (
      <VerseScreen
        game={game}
        currentVerse={currentVerse}
        chapterId={chapterId}
        result={result}
        onNext={nextVerse}
        onPrev={prevVerse}
        onRetry={handleRetry}
        onBack={goToMain}
      />
    )
  }

  if (screen === 'verse' && currentVerse) {
    return (
      <VerseScreen
        game={game}
        currentVerse={currentVerse}
        chapterId={chapterId}
        onSubmit={handleSubmit}
        onNext={nextVerse}
        onPrev={prevVerse}
        onBack={goToMain}
      />
    )
  }

  return null
}

// 시작 화면 컴포넌트
function StartScreen({ onChapterSelect, resumeModal, onResumeConfirm, onResumeCancel, dark, onToggleDark }) {
  const [todayVisitors, setTodayVisitors] = useState(null)

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10)
    const sessionKey = `visited-${today}`
    const docRef = doc(db, 'visitors', today)

    const alreadyCounted = sessionStorage.getItem(sessionKey)

    async function updateAndFetch() {
      try {
        if (!alreadyCounted) {
          await setDoc(docRef, { count: increment(1) }, { merge: true })
          sessionStorage.setItem(sessionKey, '1')
        }
        const snap = await getDoc(docRef)
        if (snap.exists()) {
          setTodayVisitors(snap.data().count)
        }
      } catch {}
    }

    updateAndFetch()
  }, [])

  return (
    <div className="container container--start screen-fade-in">
      <button
        type="button"
        className={`theme-toggle${dark ? ' theme-toggle--dark' : ''}`}
        onClick={onToggleDark}
        aria-label={dark ? '라이트 모드로 전환' : '다크 모드로 전환'}
      >
        <span className="theme-toggle__track">
          <span className="theme-toggle__icon theme-toggle__icon--sun">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5"/>
              <line x1="12" y1="1" x2="12" y2="3"/>
              <line x1="12" y1="21" x2="12" y2="23"/>
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
              <line x1="1" y1="12" x2="3" y2="12"/>
              <line x1="21" y1="12" x2="23" y2="12"/>
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
            </svg>
          </span>
          <span className="theme-toggle__icon theme-toggle__icon--moon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
          </span>
          <span className="theme-toggle__thumb"/>
        </span>
      </button>
      <h1>요한계시록 빈칸 퀴즈</h1>
      <div className="start-screen">
        <p>띄어쓰기 틀려도 정답 처리됩니다 🙌</p>
        <div className="chapter-select">
          <button className="chapter-btn" onClick={() => onChapterSelect('1')}>
            1장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('2')}>
            2장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('3')}>
            3장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('4')}>
            4장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('5')}>
            5장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('6')}>
            6장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('7')}>
            7장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('8')}>
            8장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('9')}>
            9장
          </button>
          <button className="chapter-btn" onClick={() => onChapterSelect('10')}>
            10장
          </button>
        </div>
      </div>
      <div className="shortcut-bottom-sheet">
        <div className="shortcut-title">PC 단축키</div>
        <div className="shortcut-content">
          <div className="shortcut-list">
            <div className="shortcut-item">
              <kbd>Enter</kbd>
              <span>제출 / 다음 절</span>
            </div>
            <div className="shortcut-item">
              <kbd>Tab</kbd>
              <span>빈칸 이동</span>
            </div>
            <div className="shortcut-item">
              <kbd>R</kbd>
              <span>다시 풀기</span>
            </div>
          </div>
          <div className="credit-inline">
            <span className="visitor-counter">오늘 방문자 {todayVisitors !== null ? todayVisitors : '–'}명</span>
            <span className="credit-divider"/>
            powered by{' '}
            <a href="https://github.com/limpanda7" target="_blank" rel="noreferrer">
              limpanda7
            </a>
          </div>
        </div>
      </div>
      {resumeModal?.open && (
        <ResumeConfirmModal
          verseIndex={resumeModal.verseIndex}
          onConfirm={onResumeConfirm}
          onCancel={onResumeCancel}
        />
      )}
    </div>
  )
}

function ResumeConfirmModal({ verseIndex, onConfirm, onCancel }) {
  const resumeVerseNumber = Number(verseIndex) + 1

  return (
    <div className="resume-modal-overlay" role="dialog" aria-modal="true">
      <div className="resume-modal">
        <h3 className="resume-modal-title">{resumeVerseNumber}절부터 이어서 풀까요?</h3>
        <p className="resume-modal-desc">이전에 저장된 진행 기록이 있어요.</p>
        <div className="resume-modal-buttons">
          <button type="button" className="resume-modal-btn resume-modal-btn-cancel" onClick={onCancel}>
            처음부터
          </button>
          <button type="button" className="resume-modal-btn resume-modal-btn-confirm" onClick={onConfirm}>
            이어서 풀기
          </button>
        </div>
      </div>
    </div>
  )
}

// 절 화면 컴포넌트
const CHOSEONG = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ']

function toConsonants(text) {
  return text.split('').map(ch => {
    const code = ch.charCodeAt(0)
    if (code >= 0xAC00 && code <= 0xD7A3) {
      return CHOSEONG[Math.floor((code - 0xAC00) / 28 / 21)]
    }
    if (ch === ' ') return ' '
    // 구두점·숫자·영문 등은 그대로
    return ch
  }).join('')
}

function VerseScreen({ game, currentVerse, chapterId, result, onSubmit, onNext, onPrev, onRetry, onBack }) {
  if (!game || !currentVerse) return null

  const [showHint, setShowHint] = useState(false)

  const isResultMode = !!result
  const hasNoBlanks = !currentVerse.isFullBlank && currentVerse.blanks.length === 0
  const canGoPrev = game.currentVerseIndex > 0
  const canGoNext = game.currentVerseIndex < game.totalVerses - 1

  const screenKey = result ? `result-${currentVerse.number}` : `verse-${currentVerse.number}`

  // 절 바뀌면 힌트 초기화
  useEffect(() => {
    setShowHint(false)
  }, [currentVerse?.number])

  // 결과에서 다음 절로 넘어온 뒤 첫 빈칸에 포커스
  useEffect(() => {
    if (isResultMode || hasNoBlanks) return
    const t = setTimeout(() => {
      const first = document.getElementById('answer-0')
      if (first) first.focus()
    }, 0)
    return () => clearTimeout(t)
  }, [isResultMode, hasNoBlanks, currentVerse?.number])

  return (
    <div className="container">
      <div className="progress">
        <button type="button" className="back-btn" onClick={onBack} aria-label="메인으로">
          뒤로
        </button>
        <span>진행: {game.currentVerseIndex + 1} / {game.totalVerses}</span>
      </div>
      <div key={screenKey} className="verse-container screen-fade-in">
        <div className="verse-header">
          <button
            type="button"
            className="verse-nav-btn"
            onClick={onPrev}
            disabled={!canGoPrev}
            aria-label="이전 절"
          >
            ‹
          </button>
          <h2>{chapterId}장 {currentVerse.number}절</h2>
          <button
            type="button"
            className="verse-nav-btn"
            onClick={onNext}
            disabled={!canGoNext}
            aria-label="다음 절"
          >
            ›
          </button>
        </div>
        <div className="verse-content">
          {currentVerse.isFullBlank ? (
            <>
              {isResultMode && result ? (
                <FullBlankResultDisplay feedback={result.feedback[0]} />
              ) : (
                <>
                  <p className="instruction">전문을 입력하세요:</p>
                  <p className={`hint-text${showHint ? '' : ' hint-text--hidden'}`}>{toConsonants(currentVerse.fullText)}</p>
                  <textarea
                    id="answer-0"
                    className="answer-input full-blank"
                    rows="4"
                    disabled={isResultMode}
                  />
                </>
              )}
            </>
          ) : hasNoBlanks ? (
            <>
              <p className="verse-text">{currentVerse.fullText}</p>
              <p className="instruction">이 절은 빈칸이 없습니다.</p>
            </>
          ) : (
            <VerseTextWithBlanks
              currentVerse={currentVerse}
              result={result}
              isResultMode={isResultMode}
            />
          )}
        </div>

        {isResultMode && (
          <ResultDisplay result={result} />
        )}

        <div className="verse-buttons">
          {isResultMode ? (
            <div className="button-group">
              <button id="retry-btn" className="retry-btn" onClick={onRetry}>
                다시 풀기
              </button>
              <button id="next-btn" className="next-btn" onClick={onNext}>
                다음 절
              </button>
            </div>
          ) : hasNoBlanks ? (
            <button id="next-btn" className="next-btn" onClick={onNext}>
              다음 절
            </button>
          ) : (
            <div className="button-group">
              {currentVerse.isFullBlank && (
                <button
                  type="button"
                  className="hint-btn"
                  onClick={() => setShowHint(h => !h)}
                  onMouseDown={e => e.preventDefault()}
                >
                  {showHint ? '힌트 숨기기' : '힌트'}
                </button>
              )}
              <button id="submit-btn" className="submit-btn" onClick={onSubmit}>
                제출
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// 전문 입력 결과: 내 입력(틀린 부분 빨강) + 정답 (띄어쓰기 무시 채점 반영)
function FullBlankResultDisplay({ feedback }) {
  if (!feedback?.wordAnalysis) return null

  const correctAnswer = feedback.correctAnswer ?? ''
  const userAnswer = feedback.userAnswer ?? ''
  const wordAnalysis = feedback.wordAnalysis.wordAnalysis || []
  const isFullyCorrect = feedback.wordAnalysis.isFullyCorrect ?? false

  const myParts = wordAnalysis
    .filter((w) => w.type === 'correct' || w.type === 'extra')
    .map((w, i) =>
      w.type === 'extra' ? (
        <span key={i} className="word-incorrect">{w.word}</span>
      ) : (
        <span key={i}>{w.word}</span>
      )
    )

  // 입력값이 있는지 확인
  const hasInput = (userAnswer && userAnswer.trim() !== '') || myParts.length > 0

  // 정답 부분: missing 단어를 강조 표시
  const correctWords = correctAnswer.trim().split(/\s+/).filter(w => w.length > 0)
  const correctParts = correctWords.map((word, i) => {
    const missingWord = wordAnalysis.find(w => w.type === 'missing' && w.position === i)
    if (missingWord) {
      return <span key={i} className="word-missing-inline">{word}</span>
    }
    return <span key={i}>{word}</span>
  })

  return (
    <>
      {hasInput && (
        <>
          <p className="instruction">입력</p>
          <div className={`verse-text verse-text--my-answer verse-text--my-answer-inline ${isFullyCorrect ? 'verse-text--fully-correct' : ''}`}>
            {myParts.reduce((arr, el, i) => (i === 0 ? [el] : [...arr, ' ', el]), [])}
          </div>
        </>
      )}
      <p className="instruction">정답</p>
      <div className="verse-text verse-text--correct-answer">
        {correctParts.reduce((arr, el, i) => (i === 0 ? [el] : [...arr, ' ', el]), [])}
      </div>
    </>
  )
}

// HTML 이스케이프
function escapeHtml(s) {
  if (!s) return ''
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// 단어별 글자 단위 비교 → 틀린 글자만 취소선용 HTML
// 빠진 글자는 취소선을 그리지 않고, 사용자 입력에 있는 글자만 비교
function wordToCharCompareHtml(userWord, correctWord) {
  let html = ''
  const userLen = (userWord || '').length
  const correctLen = (correctWord || '').length

  // 사용자 입력에 있는 글자만 비교
  for (let i = 0; i < userLen; i++) {
    const u = (userWord || '')[i] || ''
    const c = (correctWord || '')[i] || ''
    const wrong = u !== c
    const cls = wrong ? 'char-incorrect' : 'char-correct'
    html += `<span class="${cls}">${escapeHtml(u)}</span>`
  }

  return html
}

function getInlineBlankWidth(blankAnswer) {
  const text = (blankAnswer || '').trim()
  if (!text) return '10ch'

  let weightedLen = 0
  for (const ch of Array.from(text)) {
    // 한글/한자/가나/전각 문자는 input에서 더 넓게 보이므로 가중치 상향
    if (/[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u4E00-\u9FFF\u3040-\u30FF\uFF00-\uFFEF]/.test(ch)) {
      weightedLen += 1.85
    } else if (/\s/.test(ch)) {
      weightedLen += 0.65
    } else {
      weightedLen += 1
    }
  }

  const paddedLen = weightedLen + 2
  const clampedLen = Math.min(44, Math.max(8, paddedLen))
  return `${clampedLen.toFixed(1)}ch`
}

// 빈칸이 있는 절 텍스트 컴포넌트
function VerseTextWithBlanks({ currentVerse, result, isResultMode }) {
  if (isResultMode && result) {
    // 결과 모드: 빈칸을 결과로 표시 (틀린 글자만 취소선)
    let displayText = currentVerse.template
    result.feedback.forEach((fb, index) => {
      const userAnswer = fb.userAnswer || ''
      const correctAnswer = fb.correctAnswer || ''
      const isCorrect = fb.correct
      const wc = fb.wordComparison?.wordComparison

      let blankResultHtml = ''
      // 입력값이 없는지 확인
      const hasNoInput = !userAnswer || userAnswer.trim() === '' ||
        (Array.isArray(wc) && wc.length > 0 && wc.every(w => !w.userWord || w.userWord === '(빈칸)' || w.userWord.trim() === ''))

      if (isCorrect) {
        blankResultHtml = `<span class="blank-result correct-blank">${escapeHtml(userAnswer)}</span>`
      } else if (hasNoInput) {
        // 입력값이 없으면 정답만 표시
        blankResultHtml = `<span class="blank-result incorrect-blank"><span class="correct-answer-hint">${escapeHtml(correctAnswer)}</span></span>`
      } else if (Array.isArray(wc) && wc.length > 0) {
        const userPart = wc.map((w) => wordToCharCompareHtml(w.userWord, w.correctWord)).join(' ')
        blankResultHtml = `
          <span class="blank-result incorrect-blank">
            <span class="user-answer-chars">${userPart}</span>
            <span class="correct-answer-hint">→ ${escapeHtml(correctAnswer)}</span>
          </span>
        `
      } else {
        blankResultHtml = `
          <span class="blank-result incorrect-blank">
            <span class="user-answer-text">${escapeHtml(userAnswer)}</span>
            <span class="correct-answer-hint">→ ${escapeHtml(correctAnswer)}</span>
          </span>
        `
      }

      displayText = displayText.replace(`{${index}}`, blankResultHtml)
    })

    return (
      <p
        className="verse-text"
        dangerouslySetInnerHTML={{ __html: displayText }}
      />
    )
  } else {
    // 입력 모드: 빈칸 위치에 입력 필드 배치
    const parts = []
    let template = currentVerse.template
    let lastIndex = 0

    // 템플릿에서 {0}, {1} 등의 패턴을 찾아서 분할
    const regex = /\{(\d+)\}/g
    let match
    let partIndex = 0

    while ((match = regex.exec(template)) !== null) {
      // 빈칸 이전 텍스트 추가
      if (match.index > lastIndex) {
        parts.push(
          <span key={`text-${partIndex}`}>
            {template.substring(lastIndex, match.index)}
          </span>
        )
        partIndex++
      }

      // 입력 필드 추가
      const blankIndex = parseInt(match[1])
      parts.push(
        <input
          key={`input-${blankIndex}`}
          type="text"
          id={`answer-${blankIndex}`}
          className="answer-input inline-blank"
          data-blank-index={blankIndex}
          style={{ width: getInlineBlankWidth(currentVerse.blanks[blankIndex]) }}
        />
      )

      lastIndex = match.index + match[0].length
    }

    // 마지막 텍스트 추가
    if (lastIndex < template.length) {
      parts.push(
        <span key={`text-${partIndex}`}>
          {template.substring(lastIndex)}
        </span>
      )
    }

    return <p className="verse-text">{parts}</p>
  }
}

// 결과 피드백만 표시 (버튼은 verse-buttons로 분리)
function ResultDisplay({ result }) {
  if (!result) return null

  const isFullBlank = result.feedback[0]?.wordAnalysis != null
  if (isFullBlank) return null

  return (
    <div className="feedback">
      {result.feedback.map((fb, index) => (
        <FeedbackItem key={index} feedback={fb} index={index} />
      ))}
    </div>
  )
}

// 피드백 아이템 컴포넌트
function FeedbackItem({ feedback, index }) {
  if (feedback.wordAnalysis) {
    // 전문 입력인 경우
    const wordAnalysis = feedback.wordAnalysis.wordAnalysis
    const reorderedElements = []
    const processedIndices = new Set()

    // position이 숫자인 정답들을 먼저 추출하고 정렬
    const correctWordsWithPosition = wordAnalysis
      .map((w, idx) => ({ ...w, originalIndex: idx }))
      .filter(w => typeof w.position === 'number' && (w.type === 'correct' || w.type === 'missing'))
      .sort((a, b) => a.position - b.position)

    // 각 정답 위치별로 처리
    correctWordsWithPosition.forEach((correctWordData, correctIdx) => {
      const correctPosition = correctWordData.position
      const correctOriginalIndex = correctWordData.originalIndex

      // 이 정답 위치에 해당하는 틀린 단어 찾기
      // wordAnalysis 배열에서 이 정답 바로 다음에 오는 extra 타입 찾기
      // 또는 position이 'after-missing'이고 이 정답과 관련된 extra 찾기
      const relatedExtras = []

      // wordAnalysis 배열을 순회하면서 이 정답과 관련된 extra 찾기
      for (let i = correctOriginalIndex + 1; i < wordAnalysis.length; i++) {
        if (processedIndices.has(i)) continue

        const nextWord = wordAnalysis[i]

        // 다음 정답을 만나면 중단
        if ((nextWord.type === 'correct' || nextWord.type === 'missing') &&
            typeof nextWord.position === 'number' &&
            nextWord.position > correctPosition) {
          break
        }

        // 틀린 단어를 찾으면 추가
        if (nextWord.type === 'extra') {
          relatedExtras.push({ ...nextWord, originalIndex: i })
          processedIndices.add(i)
        }
      }

      // 틀린 단어들을 먼저 추가
      relatedExtras.forEach(extra => {
        reorderedElements.push(extra)
      })

      // 정답 추가
      reorderedElements.push(correctWordData)
      processedIndices.add(correctOriginalIndex)
    })

    // 남은 틀린 단어들 (position이 'end' 등인 경우) 추가
    wordAnalysis.forEach((wordData, idx) => {
      if (!processedIndices.has(idx) && wordData.type === 'extra') {
        reorderedElements.push({ ...wordData, originalIndex: idx })
        processedIndices.add(idx)
      }
    })

    const wordElements = reorderedElements.map((wordData, wordIndex) => {
      let className = ''
      if (wordData.type === 'correct') {
        className = 'word-correct'
      } else if (wordData.type === 'extra') {
        className = 'word-extra'
      } else if (wordData.type === 'missing') {
        className = 'word-missing-inline'
      }

      return (
        <span key={wordIndex} className={className}>
          {wordData.word}
        </span>
      )
    })

    return (
      <div className={`feedback-item ${feedback.correct ? 'correct' : 'incorrect'}`}>
        <div className="feedback-answer">
          <div className="word-comparison">{wordElements}</div>
        </div>
      </div>
    )
  }
}

// 최종 결과 컴포넌트
function FinalResult({ game, onRestart }) {
  if (!game) return null

  return (
    <div className="container screen-fade-in">
      <div className="final-result">
        <h1>퀴즈 완료!</h1>
        <div className="result-details">
          <h3>상세 결과</h3>
          <div className="result-list">
            {game.results.map((r, idx) => (
              <div
                key={idx}
                className={`result-item ${r.correct ? 'correct' : 'incorrect'}`}
              >
                <span>{r.verseNumber}절</span>
                <span>{r.correctCount}/{r.totalBlanks}</span>
                <span>{r.correct ? '✓' : '✗'}</span>
              </div>
            ))}
          </div>
        </div>
        <button id="restart-btn" className="restart-btn" onClick={onRestart}>
          다시 시작
        </button>
      </div>
    </div>
  )
}

export default App
