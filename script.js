// Google Gemini API Key (Replace with your actual key)
const GEMINI_API_KEY = 'AIzaSyB-DMKIay_OYpYpHbBHzDaZw8TVmiWomIY';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent';

// Quiz State Management
let currentUser = '';
let questions = [];
let currentQuestion = 0;
let score = 0;
let previousScores = JSON.parse(localStorage.getItem('medQuizScores')) || {};

// Cache DOM elements to avoid repeated queries
const domCache = {
  loginContainer: null,
  quizContainer: null,
  resultContainer: null,
  username: null,
  topicSelect: null,
  questionNumber: null,
  question: null,
  options: null,
  score: null,
  finalScore: null,
  previousScore: null
};

// Initialize DOM cache
function initDomCache() {
  domCache.loginContainer = document.getElementById('loginContainer');
  domCache.quizContainer = document.getElementById('quizContainer');
  domCache.resultContainer = document.getElementById('resultContainer');
  domCache.username = document.getElementById('username');
  domCache.topicSelect = document.getElementById('topicSelect');
  domCache.questionNumber = document.getElementById('questionNumber');
  domCache.question = document.getElementById('question');
  domCache.options = document.getElementById('options');
  domCache.score = document.getElementById('score');
  domCache.finalScore = document.getElementById('finalScore');
  domCache.previousScore = document.getElementById('previousScore');
}

// Question cache to avoid redundant API calls
const questionCache = new Map();

// Fetch Questions from Google Gemini API with caching
async function fetchQuestions(topic) {
  // Check cache first
  if (questionCache.has(topic)) {
    return questionCache.get(topic);
  }

  const prompt = `Generate 10 medical multiple-choice questions about ${topic}. Format response as a JSON array containing objects with:
    - "question": string
    - "options": array of 4 strings
    - "correct": number (0-3 index)
    Example: 
    [{
        "question": "What is...?",
        "options": ["A", "B", "C", "D"],
        "correct": 0
    }]`;

  try {
    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const rawContent = data.candidates[0].content.parts[0].text;

    // Clean and parse JSON response
    const cleanedContent = rawContent
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();

    const parsedQuestions = JSON.parse(cleanedContent);
    
    // Cache the questions
    questionCache.set(topic, parsedQuestions);
    
    return parsedQuestions;
  } catch (error) {
    console.error('API Error:', error);
    alert('Failed to load questions. Using backup questions.');
    return backupQuestions();
  }
}

// Backup Question System
function backupQuestions() {
  return [
    { question: "What is the medical term for a heart attack?", options: ["Myocardial infarction", "Angina pectoris", "Cardiac arrest", "Atherosclerosis"], correct: 0 },
    { question: "Which part of the brain is responsible for motor control?", options: ["Cerebellum", "Frontal lobe", "Brain stem", "Occipital lobe"], correct: 0 },
    { question: "Which vitamin deficiency causes scurvy?", options: ["Vitamin C", "Vitamin D", "Vitamin B12", "Vitamin K"], correct: 0 },
    { question: "What is the normal range for blood pH?", options: ["7.35-7.45", "7.0-7.2", "7.5-7.8", "6.9-7.1"], correct: 0 },
    { question: "Which organ produces insulin?", options: ["Pancreas", "Liver", "Kidney", "Spleen"], correct: 0 }
    ];
}

// Attach function to global scope to avoid "startQuiz is not defined" error
window.startQuiz = async function() {
  // Initialize DOM cache on first run
  if (!domCache.username) {
    initDomCache();
  }

  currentUser = domCache.username.value.trim();
  if (!currentUser) {
    alert('Please enter your name');
    return;
  }

  const topic = domCache.topicSelect.value;

  try {
    questions = await fetchQuestions(topic);
    if (questions.length < 10) {
      alert(`Warning: Only ${questions.length} questions available`);
    }
    questions = questions.slice(0, 10);
  } catch (error) {
    console.error('Error loading questions:', error);
    questions = backupQuestions();
  }

  domCache.loginContainer.classList.add('hidden');
  domCache.quizContainer.classList.remove('hidden');
  showQuestion();
};

// Function to display a question using DocumentFragment for better performance
function showQuestion() {
  const question = questions[currentQuestion];
  domCache.questionNumber.textContent = `Question ${currentQuestion + 1} of ${questions.length}`;
  domCache.question.textContent = question.question;

  // Clear previous options
  domCache.options.innerHTML = '';

  // Use DocumentFragment for efficient batch DOM insertion
  const fragment = document.createDocumentFragment();

  question.options.forEach((option, index) => {
    const optionDiv = document.createElement('div');
    optionDiv.className = 'option';
    optionDiv.textContent = option;
    optionDiv.dataset.index = index;
    fragment.appendChild(optionDiv);
  });

  domCache.options.appendChild(fragment);
  domCache.score.textContent = `Current Score: ${score}`;
}

// Event delegation for option clicks - more efficient than individual handlers
document.addEventListener('DOMContentLoaded', () => {
  initDomCache();
  
  const optionsContainer = document.getElementById('options');
  if (optionsContainer) {
    optionsContainer.addEventListener('click', (event) => {
      const optionElement = event.target.closest('.option');
      if (optionElement && !optionElement.classList.contains('correct') && !optionElement.classList.contains('wrong')) {
        checkAnswer(parseInt(optionElement.dataset.index));
      }
    });
  }
});

// Function to check the user's answer - optimized to reduce DOM queries
function checkAnswer(selectedIndex) {
  const question = questions[currentQuestion];
  const options = domCache.options.children;

  // Show correct/wrong answers
  options[question.correct].classList.add('correct');
  if (selectedIndex !== question.correct) {
    options[selectedIndex].classList.add('wrong');
  }

  // Update score
  if (selectedIndex === question.correct) {
    score += 10;
  }

  // Progress to next question
  setTimeout(() => {
    currentQuestion++;
    if (currentQuestion < questions.length) {
      showQuestion();
    } else {
      endQuiz();
    }
  }, 1500);
}

// Function to end the quiz - optimized with cached DOM elements
function endQuiz() {
  domCache.quizContainer.classList.add('hidden');
  domCache.resultContainer.classList.remove('hidden');

  // Display final score
  domCache.finalScore.textContent = `Final Score: ${score}/100`;

  // Compare with previous score
  const previousScore = previousScores[currentUser] || 0;
  domCache.previousScore.textContent = `Previous Best: ${previousScore}/100`;
  domCache.previousScore.style.color = score > previousScore ? "#2ecc71" : "#e74c3c";

  // Update local storage if new high score
  if (score > previousScore) {
    previousScores[currentUser] = score;
    localStorage.setItem('medQuizScores', JSON.stringify(previousScores));
  }
}
