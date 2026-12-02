const Container = document.querySelector(".container");
const quizContainer = document.querySelector(".quiz-container");
const configContainer = document.querySelector(".config-container");
const answerOptions = document.querySelector(".answer-options");
const nextQuestionBtn = document.querySelector(".next-question-btn");
const questionStatus = document.querySelector(".question-status");
const timerDisplay = document.querySelector(".time-duration");
const resultContainer = document.querySelector(".result-container");
const backBtns = document.querySelectorAll(".back-btn");
const offlineBadge = document.getElementById("offlineBadge");


//Sound Effects
const soundCorrect = document.getElementById("sound-correct");
const soundWrong = document.getElementById("sound-wrong");

let appState = "home"; // home | config | quiz | result

appState = "config";
Container.style.display = "none";


const QUIZ_TIME_LIMIT = 15;
let currentTime = QUIZ_TIME_LIMIT;
let timer = null;
let currentQuestion = null;
let onlineQuestions = [];
const questionsIndexHistory = [];
let correctAnswersCount = 0;

const backgroundTracks = [
    document.getElementById("bg-music-1"),
    document.getElementById("bg-music-2"),
    document.getElementById("bg-music-3"),
    document.getElementById("bg-music-4")
];

let currentBgTrack = null;

// volume levels
const NORMAL_VOLUME = 0.6;
const GAME_VOLUME = 0.2;


// Track used lifelines
let lifelinesUsed = {
  '5050': false,
  'hint': false,
  'time': false,
  'host': false
};


const getCacheKey = (category, amount) => {
    return `quiz_cache_${category}_${amount}`;
};

const saveQuestionsToCache = (category, amount, questions) => {
    const key = getCacheKey(category, amount);
    localStorage.setItem(key, JSON.stringify({
        timestamp: Date.now(),
        questions
    }));
};

const loadQuestionsFromCache = (category, amount) => {
    const key = getCacheKey(category, amount);
    const cached = localStorage.getItem(key);
    if (!cached) return null;

    try {
        return JSON.parse(cached).questions;
    } catch {
        return null;
    }
};

const shuffleArray = (array) => {
    const arr = [...array]; // clone to avoid mutation
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
};

const shuffleLocalQuestions = (questions) => {
    return shuffleArray(questions).map(q => {

        const options = q.options.map((opt, index) => ({
            text: opt,
            isCorrect: index === q.correctAnswer
        }));

        const shuffledOptions = shuffleArray(options);

        return {
            ...q,
            options: shuffledOptions.map(o => o.text),
            correctAnswer: shuffledOptions.findIndex(o => o.isCorrect)
        };
    });
};


// 50/50 - remove 2 wrong options
document.getElementById("lifeline-5050").addEventListener("click", () => {
    if (lifelinesUsed['5050']) return;
    lifelinesUsed['5050'] = true;

    const options = Array.from(answerOptions.querySelectorAll(".answer-option"));
    const wrongOptions = options.filter((_, i) => i !== currentQuestion.correctAnswer);

    // Pick 2 random wrong options to hide
    wrongOptions.sort(() => 0.5 - Math.random()).slice(0, 2).forEach(opt => {
        opt.style.visibility = "hidden";
    });

    document.getElementById("lifeline-5050").disabled = true;
});

// Hint - highlight correct option
document.getElementById("lifeline-hint").addEventListener("click", () => {
    if (lifelinesUsed['hint']) return;
    lifelinesUsed['hint'] = true;

    const correctOption = answerOptions.querySelectorAll(".answer-option")[currentQuestion.correctAnswer];
    correctOption.style.border = "2px dashed #FFD700"; // golden hint border

    document.getElementById("lifeline-hint").disabled = true;
});

// Extra Time
document.getElementById("lifeline-time").addEventListener("click", () => {
    if (lifelinesUsed['time']) return;
    lifelinesUsed['time'] = true;

    currentTime += 5;
    timerDisplay.textContent = `${currentTime}s`;

    document.getElementById("lifeline-time").disabled = true;
});

// Ask the Host
document.getElementById("lifeline-host").addEventListener("click", () => {
    if (lifelinesUsed.host) return;
    lifelinesUsed.host = true;
    document.getElementById("lifeline-host").disabled = true;

    // Call the new logic
    triggerAdvancedHost(currentQuestion); 
});

// Show host message popup
const showHostMessage = (text) => {
    const popup = document.createElement("div");
    popup.className = "host-popup";
    popup.textContent = text;

    document.body.appendChild(popup);

    setTimeout(() => popup.remove(), 3500);
};


const disableLifelines = () => {
    document.querySelectorAll(".lifeline-btn").forEach(btn => {
        btn.disabled = true;
    });
};

const resetLifelinesAfterNext = () => {
    document.querySelectorAll(".lifeline-btn").forEach(btn => {
        const id = btn.id.replace("lifeline-", "");
        // Only enable if it was NOT used
        if (!lifelinesUsed[id]) btn.disabled = false;
    });
};

const triggerAdvancedHost = (currentQuestion) => {
    const hostBox = document.getElementById("host-message-box");
    const hostText = document.getElementById("host-text");

    // 1. Logic: 90% accuracy.
    const isCorrect = Math.random() < 0.90;
    const correctAns = currentQuestion.options[currentQuestion.correctAnswer];
    const wrongOptions = currentQuestion.options.filter((_, i) => i !== currentQuestion.correctAnswer);
    const suggestedAns = isCorrect ? correctAns : wrongOptions[Math.floor(Math.random() * wrongOptions.length)];

    // 2. Personality phrases
    const phrases = [
        `Looking at the details, I'm fairly certain it's "${suggestedAns}".`,
        `This one's a classic! My money is on "${suggestedAns}".`,
        `Hmm... if I had to guess, I'd say "${suggestedAns}".`,
        `I recall reading about this! It's definitely "${suggestedAns}".`
    ];

    // 3. Display the message
    hostText.textContent = phrases[Math.floor(Math.random() * phrases.length)];
    hostBox.style.display = "block";
    hostBox.classList.remove("host-fade-out");

    // 4. Auto-hide after 4 seconds
    setTimeout(() => {
        hostBox.classList.add("host-fade-out");
        setTimeout(() => { hostBox.style.display = "none"; }, 500);
    }, 5000);
};


let shuffledTracks = [];
let currentTrackIndex = 0;

const shuffleTracks = () => {
    shuffledTracks = [...backgroundTracks].sort(() => Math.random() - 0.5);
    currentTrackIndex = 0;
};

const playNextTrack = () => {
    // Shuffle ONLY if starting a new cycle
    if (shuffledTracks.length === 0 || currentTrackIndex >= shuffledTracks.length) {
        shuffleTracks();
    }

    // Stop current track
    if (currentBgTrack) {
        currentBgTrack.pause();
        currentBgTrack.currentTime = 0;
        currentBgTrack.removeEventListener("ended", playNextTrack);
    }

    // Play next track
    currentBgTrack = shuffledTracks[currentTrackIndex];
    currentBgTrack.volume = NORMAL_VOLUME;
    currentBgTrack.play().catch(() => {});

    currentBgTrack.addEventListener("ended", playNextTrack);

    // Move index AFTER playing
    currentTrackIndex++;
};


let fadeInterval;

const fadeVolume = (track, target) => {
    clearInterval(fadeInterval);

    fadeInterval = setInterval(() => {
        const step = target > track.volume ? 0.02 : -0.02;
        track.volume = Math.max(0, Math.min(1, track.volume + step));

        if (Math.abs(track.volume - target) < 0.02) {
            track.volume = target;
            clearInterval(fadeInterval);
        }
    }, 50);
};

const startBackgroundMusicOnce = () => {
    if (!currentBgTrack) {
        shuffleTracks();
    }

    document.removeEventListener("click", startBackgroundMusicOnce);
    document.removeEventListener("keydown", startBackgroundMusicOnce);
    document.removeEventListener("touchstart", startBackgroundMusicOnce);
};

// 🔊 Start music as soon as user interacts
document.addEventListener("click", startBackgroundMusicOnce);
document.addEventListener("keydown", startBackgroundMusicOnce);
document.addEventListener("touchstart", startBackgroundMusicOnce);

document.addEventListener("click", playNextTrack, { once: true });
document.addEventListener("keydown", playNextTrack, { once: true });
document.addEventListener("touchstart", playNextTrack, { once: true });


const showQuizResult = () => {
    quizContainer.style.display = "none";
    resultContainer.style.display = "block";

    const resultText = `You got <b>${correctAnswersCount}</b> out of <b>${numberOfQuestions}</b> questions correctly.Great effort!`
    document.querySelector(".result-message").innerHTML = resultText;

    if (currentBgTrack) {
    fadeVolume(currentBgTrack, NORMAL_VOLUME);
}
}

const resetTimer = () => {
    clearInterval(timer);
    currentTime = QUIZ_TIME_LIMIT;
    timerDisplay.textContent = `${currentTime}s`;
}

const startTimer = () => {
    timer = setInterval(() => {
        currentTime--;
        timerDisplay.textContent = `${currentTime}s`;

        // Add animation if 5 seconds or less
        if (currentTime <= 5) {
            timerDisplay.classList.add("timer-warning");
        }

        // Remove animation if time > 5
        if (currentTime > 5) {
            timerDisplay.classList.remove("timer-warning");
        }

        if(currentTime <= 0) {
            clearInterval(timer);
            highlightCorrectAnswer();
            disableLifelines();
            nextQuestionBtn.style.visibility = "visible";
            timerDisplay.classList.remove("timer-warning");
            timerDisplay.style.color = "#fff";
            quizContainer.querySelector(".quiz-timer").style.background = "#c31402";

            answerOptions.querySelectorAll(".answer-option").forEach(option => option.style.pointerEvents = "none");
        }
    }, 1000);
}

const updateProgressBar = (containerSelector, currentIndex, totalQuestions) => {
    const progressBar = document.querySelector(`${containerSelector} .progress-bar`);
    const percentage = ((currentIndex + 1) / totalQuestions) * 100;
    progressBar.style.width = `${percentage}%`;
};

// Get the list of seen questions from storage
const getSeenQuestions = () => {
    const seen = localStorage.getItem("quiz_seen_questions");
    return seen ? JSON.parse(seen) : [];
};

// Add a question to the seen list
const markQuestionAsSeen = (questionText) => {
    let seen = getSeenQuestions();
    seen.push(questionText);
    
    // Safety: If the list gets too huge (e.g., > 500), clear it to prevent storage errors
    if (seen.length > 500) seen = []; 
    
    localStorage.setItem("quiz_seen_questions", JSON.stringify(seen));
};

// Clear history (optional, call this when all questions are used up)
const clearQuestionHistory = () => {
    localStorage.removeItem("quiz_seen_questions");
};


const fetchOnlineQuestions = async () => {
    let apiQuestions = [];
    let cachedQuestions = [];
    let localQuestions = getLocalQuestionsByCategory(quizCategory, numberOfQuestions * 2); // Pull extra for filtering

    const cached = loadQuestionsFromCache(quizCategory, numberOfQuestions);
    if (cached) cachedQuestions = cached;

    if (navigator.onLine && quizCategory !== "Riddle") {
        const categoryMap = { Science: 17, Mathematics: 19, Geography: 22, Sports: 21, Entertainment: 11, Arts: 25, "General Studies": 9 };
        const categoryId = categoryMap[quizCategory] || 9;
        // Request more than needed to ensure we have enough after filtering
        const url = `https://opentdb.com/api.php?amount=20&category=${categoryId}&type=multiple`;

        try {
            const res = await fetch(url);
            const data = await res.json();
            if (data.results) {
                apiQuestions = data.results.map(q => {
                    const options = [...q.incorrect_answers];
                    const correctIndex = Math.floor(Math.random() * 4);
                    options.splice(correctIndex, 0, q.correct_answer);
                    return {
                        question: decodeHTML(q.question),
                        options: options.map(o => decodeHTML(o)),
                        correctAnswer: correctIndex,
                        explanation: `The correct answer is "${decodeHTML(q.correct_answer)}".`
                    };
                });
            }
        } catch (err) { console.warn("API Fetch failed", err); }
    }

    // --- NEW: FILTERING LOGIC ---
    const seenList = getSeenQuestions();
    const fullPool = [...localQuestions, ...cachedQuestions, ...apiQuestions];

    // Filter out questions that have been seen in previous sessions
    let filteredPool = fullPool.filter(q => !seenList.includes(q.question));

    // Fallback: If we filtered out EVERYTHING (all questions used), reset the history
    if (filteredPool.length < numberOfQuestions) {
        console.log("All questions seen! Resetting history...");
        clearQuestionHistory();
        filteredPool = fullPool; 
    }

    // Shuffle and pick
    onlineQuestions = shuffleArray(filteredPool).slice(0, numberOfQuestions);
};


const decodeHTML = (text) => {
    const txt = document.createElement("textarea");
    txt.innerHTML = text;
    return txt.value;
};

const getLocalQuestionsByCategory = (category, limit) => {
    const categoryBlock = questions.find(q => q.category === category);
    if (!categoryBlock) return [];

    // 🔥 Shuffle FULL pool first
    const shuffledPool = shuffleArray(categoryBlock.questions);

    // ✂️ Then take a random subset
    return shuffledPool.slice(0, limit).map(q => ({
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: `The correct answer is "${q.options[q.correctAnswer]}".`
    }));
};



const getRandomQuestion = () => {
    if (questionsIndexHistory.length >= onlineQuestions.length) {
        return showQuizResult();
    }

    const question = onlineQuestions[questionsIndexHistory.length];
    questionsIndexHistory.push(questionsIndexHistory.length);
    return question;
};


const highlightCorrectAnswer = () => {
    const correctOption = answerOptions.querySelectorAll(".answer-option")[currentQuestion.correctAnswer];
    correctOption.classList.add("correct");
    const iconHTML = `<span class="material-symbols-rounded">check_circle</span>`;
    correctOption.insertAdjacentHTML("beforeend", iconHTML);

    // Show explanation
    const explanationEl = document.querySelector(".answer-explanation");
    explanationEl.style.display = "block";
    explanationEl.textContent = `Explanation: ${currentQuestion.explanation}`;
}

const handleAnswer = (option, answerIndex) => {
    clearInterval(timer);

    // Mark this question as seen so it doesn't appear in future sessions
    markQuestionAsSeen(currentQuestion.question);


    const isCorrect = currentQuestion.correctAnswer === answerIndex;
    option.classList.add(isCorrect ? 'correct' : 'incorrect');

    if (isCorrect) {
        soundCorrect.play();
        correctAnswersCount++;
    } else {
        soundWrong.play();
        highlightCorrectAnswer();
    }

    // Show explanation
    const explanationEl = document.querySelector(".answer-explanation");
    explanationEl.style.display = "block";
    explanationEl.textContent = `Explanation: ${currentQuestion.explanation}`;

    answerOptions.querySelectorAll(".answer-option").forEach(opt => opt.style.pointerEvents = "none");
    disableLifelines();
    timerDisplay.classList.remove("timer-warning");
    nextQuestionBtn.style.visibility = "visible";
}


const renderQuestion = () => {
    currentQuestion = getRandomQuestion();
    if(!currentQuestion) return;

    resetTimer();
    startTimer();
    resetLifelinesAfterNext();

    updateProgressBar(".quiz-container", questionsIndexHistory.length - 1, numberOfQuestions);
    answerOptions.innerHTML = "";
    nextQuestionBtn.style.visibility = "hidden";

    // Hide explanation
    const explanationEl = document.querySelector(".answer-explanation");
    explanationEl.style.display = "none";

    quizContainer.querySelector(".quiz-timer").style.background = "#32313C";
    document.querySelector(".question-text").textContent = currentQuestion.question;
    questionStatus.innerHTML = `<b>${questionsIndexHistory.length}</b> of <b>${numberOfQuestions}</b> Questions`;

    currentQuestion.options.forEach((option, index) => {
        const li = document.createElement("li");
        li.classList.add("answer-option");
        li.textContent = option;
        answerOptions.appendChild(li);
        li.addEventListener("click", () => handleAnswer(li, index));
    });
}

window.addEventListener("offline", () => {
    console.warn("Offline mode activated");

    if (!quizCategory || !numberOfQuestions) return;

    const cached = loadQuestionsFromCache(
        quizCategory,
        numberOfQuestions
    );

    onlineQuestions = cached || shuffleLocalQuestions(
    getLocalQuestionsByCategory(
        quizCategory,
        numberOfQuestions
    )
);

    questionsIndexHistory.length = 0;
    renderQuestion();
});


const updateOfflineBadge = () => {
    offlineBadge.style.display = navigator.onLine ? "none" : "flex";
};

// Initial state
updateOfflineBadge();

// Listen for connection changes
window.addEventListener("offline", updateOfflineBadge);
window.addEventListener("online", updateOfflineBadge);


const startQuiz = async () => {
    appState = "word";
    updateOfflineBadge();

    if (currentBgTrack) fadeVolume(currentBgTrack, GAME_VOLUME);

    configContainer.style.display = "none";
    quizContainer.style.display = "block";

    quizCategory = configContainer.querySelector(".category-option.active").dataset.category;
    numberOfQuestions = parseInt(configContainer.querySelector(".question-option.active").textContent);

    // This one call now handles Offline, Cache, and Online mix simultaneously
    await fetchOnlineQuestions();

    renderQuestion();
};


document.querySelectorAll(".category-option, .question-option").forEach(option => {
    option.addEventListener("click", () => {
        option.parentNode.querySelector(".active").classList.remove("active");
        option.classList.add("active");
    });
});

const resetQuiz = () => {
    resetTimer();
    correctAnswersCount = 0;
    questionsIndexHistory.length = 0;

    // Hide result container
    resultContainer.style.display = "none";
    quizContainer.style.display = "none";

    // Logic to determine which config to show:
    // If you want it to always go back to the Image Config after an Image Quiz:
    if (appState === "image") {
        document.getElementById("image-section").style.display = "block";
        document.getElementById("image-section").querySelector(".config-container").style.display = "block";
    } else {
        document.getElementById("word-section").style.display = "block";
        configContainer.style.display = "block";
    }

    // Reset UI elements
    const explanationEls = document.querySelectorAll(".answer-explanation");
    explanationEls.forEach(el => el.style.display = "none");

    // Reset all lifelines
    lifelinesUsed = { '5050': false, 'hint': false, 'time': false, 'host': false };
    document.querySelectorAll(".lifeline-btn").forEach(btn => btn.disabled = false);
};




window.addEventListener("load", () => {
    const intro = document.getElementById("introOverlay");

    // Hide config initially
    Container.style.display = "none";

    setTimeout(() => {
        intro.remove();
        
    }, 5000); // 5 seconds
});

document.getElementById("enterQuizBtn").addEventListener("click", () => {
    playNextTrack();
    document.getElementById("introOverlay").remove();
    Container.style.display = "block";
});


document.querySelectorAll(".section-btn").forEach(btn => {
    btn.addEventListener("click", () => {

        // 🚫 Always hide landing page
        Container.style.display = "none";

        // Hide all quiz sections
        document.querySelectorAll(".quiz-section").forEach(sec => {
            sec.style.display = "none";
        });

        // Show target section
        const target = btn.dataset.target;
        const section = document.getElementById(target);
        section.style.display = "block";

        // Ensure config is visible
        const config = section.querySelector(".config-container");
        if (config) config.style.display = "block";
    });
});



nextQuestionBtn.addEventListener("click", renderQuestion);
document.querySelector(".try-again-btn").addEventListener("click", resetQuiz);
document.querySelector(".start-quiz-btn").addEventListener("click", startQuiz);

backBtns.forEach(btn => {
  btn.addEventListener("click", () => {

    // Hide everything
    quizContainer.style.display = "none";
    resultContainer.style.display = "none";

    document.querySelectorAll(".quiz-section").forEach(sec => {
      sec.style.display = "none";
    });

    // Show landing page
    Container.style.display = "block";
  });
});


