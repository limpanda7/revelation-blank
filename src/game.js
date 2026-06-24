// 게임 상태 관리
export class Game {
  constructor(chapter) {
    this.chapter = chapter;
    this.currentVerseIndex = 0;
    this.totalVerses = chapter.verses.length;
    this.results = [];
  }

  getCurrentVerse() {
    return this.chapter.verses[this.currentVerseIndex];
  }

  checkAnswer(verse, userAnswers) {
    const verseData = this.chapter.verses.find(v => v.number === verse.number);
    if (!verseData) return { correct: false };

    let correctCount = 0;
    const totalBlanks = verseData.blanks.length;
    const feedback = [];

    if (verseData.isFullBlank) {
      // 전문을 써야 하는 경우 (1-3절) - 순서 무관 비교
      const userText = userAnswers[0]?.trim() || '';
      const correctText = verseData.fullText.trim();
      const wordAnalysis = this.compareWordsFlexible(userText, correctText);
      
      if (wordAnalysis.isFullyCorrect) {
        correctCount = 1;
      }
      
      feedback.push({
        blankIndex: 0,
        correct: wordAnalysis.isFullyCorrect,
        userAnswer: userText,
        correctAnswer: correctText,
        wordAnalysis: wordAnalysis // 순서 무관 분석 결과
      });
    } else {
      // 일부만 빈칸인 경우
      verseData.blanks.forEach((blank, index) => {
        const userAnswer = (userAnswers[index] || '').trim();
        const correctAnswer = blank.trim();
        const wordComparison = this.compareWordByWord(userAnswer, correctAnswer);
        
        if (wordComparison.isFullyCorrect) {
          correctCount++;
        }
        
        feedback.push({
          blankIndex: index,
          correct: wordComparison.isFullyCorrect,
          userAnswer: userAnswer,
          correctAnswer: correctAnswer,
          wordComparison: wordComparison
        });
      });
      
      if (totalBlanks === 0) {
        correctCount = 1;
      }
    }

    // 단어 단위 정확도 계산
    let wordAccuracy = 0;
    if (verseData.isFullBlank && feedback[0]?.wordAnalysis) {
      wordAccuracy = feedback[0].wordAnalysis.accuracy;
    } else if (totalBlanks > 0) {
      const totalWordAccuracy = feedback.reduce((sum, fb) => {
        return sum + (fb.wordComparison?.accuracy || 0);
      }, 0);
      wordAccuracy = totalWordAccuracy / totalBlanks;
    } else {
      wordAccuracy = 1;
    }

    const result = {
      verseNumber: verse.number,
      correct: totalBlanks === 0 ? true : correctCount === totalBlanks,
      correctCount: totalBlanks === 0 ? 1 : correctCount,
      totalBlanks: totalBlanks === 0 ? 1 : totalBlanks,
      feedback: feedback,
      wordAccuracy: wordAccuracy
    };

    this.results.push(result);
    return result;
  }

  normalizeText(text) {
    // 공백 정규화 및 특수문자 제거
    return text.replace(/\s+/g, ' ').trim();
  }

  // 단어 단위로 비교 (빈칸이 문장이면 띄어쓰기 무시)
  // 글자 단위로 순차적으로 매칭하여 한 글자가 빠져도 이후 글자가 잘못 정렬되지 않도록 함
  compareWordByWord(userText, correctText) {
    const userStr = (userText || '').replace(/[\s,]+/g, '').trim();
    const correctStr = (correctText || '').replace(/[\s,]+/g, '').trim();
    const correctWords = (correctText || '').trim().split(/[\s,]+/).filter(w => w.length > 0);

    const wordComparison = [];
    let userIndex = 0;

    for (let i = 0; i < correctWords.length; i++) {
      const correctWord = correctWords[i];
      let matchedUserWord = '';
      let matchedLength = 0;
      
      // 글자 단위로 순차적으로 매칭
      for (let j = 0; j < correctWord.length; j++) {
        if (userIndex + j < userStr.length && userStr[userIndex + j] === correctWord[j]) {
          matchedUserWord += userStr[userIndex + j];
          matchedLength++;
        } else {
          // 더 이상 매칭되지 않으면 중단
          break;
        }
      }
      
      // 정답 단어와 매칭된 후, 사용자 입력에 추가 글자가 있으면 포함
      // 다음 정답 단어가 있는지 확인
      const nextCorrectWord = i < correctWords.length - 1 ? correctWords[i + 1] : null;
      let extraChars = '';
      
      if (nextCorrectWord) {
        // 다음 정답 단어의 첫 글자와 매칭되지 않는 한, 추가 글자로 간주
        const nextStartIndex = userIndex + matchedLength;
        let extraIndex = nextStartIndex;
        while (extraIndex < userStr.length) {
          const nextChar = userStr[extraIndex];
          // 다음 정답 단어의 첫 글자와 같으면 중단
          if (nextChar === nextCorrectWord[0]) {
            break;
          }
          extraChars += nextChar;
          extraIndex++;
        }
      } else {
        // 마지막 단어인 경우, 남은 모든 글자를 포함
        extraChars = userStr.slice(userIndex + matchedLength);
      }
      
      // 전체 사용자 입력 단어 (매칭된 부분 + 추가 글자)
      const fullUserWord = matchedUserWord + extraChars;
      
      // 매칭된 부분이 정답 단어와 같으면 정답, 아니면 부분 정답 또는 오답
      const isCorrect = matchedUserWord === correctWord && extraChars === '';
      
      wordComparison.push({
        userWord: fullUserWord || '(빈칸)',
        correctWord: correctWord,
        isCorrect: isCorrect,
        index: i
      });
      
      // 사용자 입력 인덱스를 전체 매칭된 길이(매칭 + 추가)만큼 이동
      userIndex += matchedLength + extraChars.length;
    }

    const correctCount = wordComparison.filter(w => w.isCorrect).length;
    const totalWords = correctWords.length;
    const accuracy = totalWords > 0 ? correctCount / totalWords : 0;

    return {
      wordComparison: wordComparison,
      correctCount: correctCount,
      totalWords: totalWords,
      accuracy: accuracy,
      isFullyCorrect: userStr === correctStr
    };
  }

  // 전문 입력용 비교 (띄어쓰기 무시)
  compareWordsFlexible(userText, correctText) {
    const userStr = (userText || '').replace(/[\s,]+/g, '').trim();
    const correctWords = (correctText || '').trim().split(/[\s,]+/).filter(w => w.length > 0);
    const correctStr = correctWords.join('');

    const wordAnalysisWithMissing = [];
    let pos = 0;
    let matchedCount = 0;

    correctWords.forEach((correctWord, correctIndex) => {
      if (userStr.slice(pos, pos + correctWord.length) === correctWord) {
        wordAnalysisWithMissing.push({ word: correctWord, type: 'correct', position: correctIndex });
        pos += correctWord.length;
        matchedCount++;
      } else {
        const foundIdx = userStr.indexOf(correctWord, pos);
        if (foundIdx > pos) {
          const extra = userStr.slice(pos, foundIdx);
          if (extra.length > 0) {
            wordAnalysisWithMissing.push({ word: extra, type: 'extra', position: 'before-' + correctIndex });
          }
          wordAnalysisWithMissing.push({ word: correctWord, type: 'correct', position: correctIndex });
          pos = foundIdx + correctWord.length;
          matchedCount++;
        } else if (foundIdx === -1) {
          wordAnalysisWithMissing.push({ word: correctWord, type: 'missing', position: correctIndex });
        }
      }
    });

    if (pos < userStr.length) {
      wordAnalysisWithMissing.push({ word: userStr.slice(pos), type: 'extra', position: 'end' });
    }

    const totalCorrectWords = correctWords.length;
    const accuracy = totalCorrectWords > 0 ? matchedCount / totalCorrectWords : 0;
    const isFullyCorrect = userStr === correctStr;

    return {
      wordAnalysis: wordAnalysisWithMissing,
      missingWords: wordAnalysisWithMissing.filter(w => w.type === 'missing').map(w => w.word),
      correctCount: matchedCount,
      totalWords: totalCorrectWords,
      accuracy: accuracy,
      isFullyCorrect: isFullyCorrect
    };
  }

  nextVerse() {
    if (this.currentVerseIndex < this.totalVerses - 1) {
      this.currentVerseIndex++;
      return true;
    }
    return false;
  }

  prevVerse() {
    if (this.currentVerseIndex > 0) {
      this.currentVerseIndex--;
      return true;
    }
    return false;
  }

  isFinished() {
    return this.currentVerseIndex >= this.totalVerses - 1;
  }

  removeLastResult() {
    if (this.results.length > 0) {
      return this.results.pop();
    }
    return null;
  }
}
