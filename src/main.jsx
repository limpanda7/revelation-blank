import React from 'react'
import ReactDOM from 'react-dom/client'
import './style.css'
import './firebase'
import App from './App'

// 모바일 브라우저의 동적 주소표시줄 문제 해결
// dvh를 지원하지 않는 브라우저를 위한 fallback
function setViewportHeight() {
  const vh = window.innerHeight * 0.01
  document.documentElement.style.setProperty('--vh', `${vh}px`)
}

// 초기 설정
setViewportHeight()

// 리사이즈 및 스크롤 이벤트에서 업데이트
window.addEventListener('resize', setViewportHeight)
window.addEventListener('orientationchange', setViewportHeight)
// iOS Safari에서 주소표시줄이 사라질 때를 감지하기 위한 스크롤 이벤트
let ticking = false
window.addEventListener('scroll', () => {
  if (!ticking) {
    window.requestAnimationFrame(() => {
      setViewportHeight()
      ticking = false
    })
    ticking = true
  }
}, { passive: true })

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
