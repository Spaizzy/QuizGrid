// Add missing selectors
const imageQuizContainer = document.querySelector(".image-quiz-container");
const imageSection = document.getElementById("image-section");
const quizImgElement = document.querySelector(".quiz-image");
const imageAnswerOptions = document.querySelector(".image-answer-options");
const nextImageQuestionBtn = document.querySelector(".next-image-question-btn");

let currentImageCategory = "car-logo";
let imageQuestionsList = [];
let currentImgQuestionIndex = 0;
let imageCorrectCount = 0;
let imageTimer = null;
let imageTimeLeft = 15;


// --- Lifeline Functions ---

document.getElementById("img-lifeline-5050").addEventListener("click", () => {
    if (lifelinesUsed['5050']) return;
    const currentQuestion = imageQuestionsList[currentImgQuestionIndex];
    const options = Array.from(imageAnswerOptions.querySelectorAll(".answer-option"));
    let wrongOptions = options.filter((_, i) => i !== currentQuestion.correctAnswer);

    wrongOptions.sort(() => 0.5 - Math.random()).slice(0, 2).forEach(opt => {
        opt.style.visibility = "hidden";
        opt.style.pointerEvents = "none";
    });

    lifelinesUsed['5050'] = true;
    document.getElementById("img-lifeline-5050").disabled = true;
});

document.getElementById("img-lifeline-hint").addEventListener("click", () => {
    if (lifelinesUsed['hint']) return;
    const currentQuestion = imageQuestionsList[currentImgQuestionIndex];
    const correctOption = imageAnswerOptions.querySelectorAll(".answer-option")[currentQuestion.correctAnswer];
    if(correctOption) correctOption.style.border = "2px dashed #FFD700";

    lifelinesUsed['hint'] = true;
    document.getElementById("img-lifeline-hint").disabled = true;
});

document.getElementById("img-lifeline-time").addEventListener("click", () => {
    if (lifelinesUsed['time']) return;
    imageTimeLeft += 5;
    imageQuizContainer.querySelector(".time-duration").textContent = `${imageTimeLeft}s`;
    lifelinesUsed['time'] = true;
    document.getElementById("img-lifeline-time").disabled = true;
});

document.getElementById("img-lifeline-host").addEventListener("click", () => {
    if (lifelinesUsed['host']) return;
    lifelinesUsed['host'] = true;
    document.getElementById("img-lifeline-host").disabled = true;

    // Get the current image question object
    const currentImgQuestion = imageQuestionsList[currentImgQuestionIndex];
    
    // Call the new logic
    triggerAdvancedHost(currentImgQuestion);
});


const resetImgLifelines = () => {
    lifelinesUsed = { '5050': false, 'hint': false, 'time': false, 'host': false };
    imageQuizContainer.querySelectorAll(".lifeline-btn").forEach(btn => {
        btn.disabled = false;
        btn.style.pointerEvents = "auto";
        btn.style.opacity = "1";
    });
};

const startImageQuiz = async () => {
    appState = "image";
    
    // 🔊 REDUCE MUSIC VOLUME
    if (currentBgTrack) {
        fadeVolume(currentBgTrack, GAME_VOLUME); 
    }

    // 1. Identify selected category and number of questions
    const activeCategoryBtn = document.querySelector("#image-section .category-option.active");
    const activeQuestionBtn = document.querySelector("#image-section .question-option.active");

    if (!activeCategoryBtn || !activeQuestionBtn) {
        alert("Please select a category and number of questions first!");
        return;
    }

    currentImageCategory = activeCategoryBtn.dataset.category;
    // Get the number from the clicked button (e.g., "5", "10")
    const numQuestions = parseInt(activeQuestionBtn.textContent);

    // 2. Validate Data Source
    if (typeof imageQuestions === 'undefined' || !imageQuestions[currentImageCategory]) {
        alert("Error: Quiz data not found for " + currentImageCategory);
        return;
    }

    // 3. UI Transition
    imageSection.style.display = "none";
    imageQuizContainer.style.display = "block";

    // 4. Filter and Shuffle Questions
    // We take the full list, shuffle it, and slice it to the user's chosen number
    imageQuestionsList = [...imageQuestions[currentImageCategory]]
        .sort(() => Math.random() - 0.5)
        .slice(0, numQuestions);

    // 5. Reset and Render
    resetImgLifelines();
    currentImgQuestionIndex = 0;
    imageCorrectCount = 0;
    
    renderImageQuestion();
};

const renderImageQuestion = () => {
    if (currentImgQuestionIndex >= imageQuestionsList.length) return showImageResult();

    const question = imageQuestionsList[currentImgQuestionIndex];
    resetImageTimer();
    startImageTimer();

    updateProgressBar(".image-quiz-container", currentImgQuestionIndex, imageQuestionsList.length);
    quizImgElement.src = question.image;
    imageAnswerOptions.innerHTML = "";
    nextImageQuestionBtn.style.visibility = "hidden";
    imageQuizContainer.querySelector(".answer-explanation").style.display = "none";
    imageQuizContainer.querySelector(".question-status").innerHTML = `<b>${currentImgQuestionIndex + 1}</b> of <b>${imageQuestionsList.length}</b> Questions`;

    question.options.forEach((option, index) => {
        const li = document.createElement("li");
        li.classList.add("answer-option");
        li.textContent = option;
        li.addEventListener("click", () => handleImageAnswer(li, index));
        imageAnswerOptions.appendChild(li);
    });

    // Refresh lifeline button visual states
    imageQuizContainer.querySelectorAll(".lifeline-btn").forEach(btn => {
        const type = btn.id.replace("img-lifeline-", "");
        btn.disabled = lifelinesUsed[type];
        btn.style.opacity = lifelinesUsed[type] ? "0.5" : "1";
        btn.style.pointerEvents = lifelinesUsed[type] ? "none" : "auto";
    });
};

const handleImageAnswer = (selectedLi, index) => {
    clearInterval(imageTimer);
    
    imageQuizContainer.querySelectorAll(".lifeline-btn").forEach(btn => btn.style.pointerEvents = "none");

    const question = imageQuestionsList[currentImgQuestionIndex];
    const isCorrect = index === question.correctAnswer;

    if (isCorrect) {
        if(selectedLi.classList) selectedLi.classList.add("correct");
        if (soundCorrect) soundCorrect.play();
        imageCorrectCount++;
    } else {
        if(selectedLi.classList) selectedLi.classList.add("incorrect");
        if (soundWrong) soundWrong.play();
        const correctOpt = imageAnswerOptions.querySelectorAll(".answer-option")[question.correctAnswer];
        if(correctOpt) correctOpt.classList.add("correct");
    }

    const explanationEl = imageQuizContainer.querySelector(".answer-explanation");
    // Add "Explanation: " prefix here
    explanationEl.textContent = `Explanation: ${question.explanation}`;
    explanationEl.style.display = "block";

    imageAnswerOptions.querySelectorAll(".answer-option").forEach(opt => opt.style.pointerEvents = "none");
    disableLifelines();
    timerDisplay.classList.remove("timer-warning");
    nextImageQuestionBtn.style.visibility = "visible";
};

const startImageTimer = () => {
    const timerDisplay = imageQuizContainer.querySelector(".time-duration");
    imageTimer = setInterval(() => {
        imageTimeLeft--;
        timerDisplay.textContent = `${imageTimeLeft}s`;

         // Add animation if 5 seconds or less
        if (imageTimeLeft <= 5) {
            timerDisplay.classList.add("timer-warning");
        }

        // Remove animation if time > 5
        if (imageTimeLeft > 5) {
            timerDisplay.classList.remove("timer-warning");
        }

        if (imageTimeLeft <= 0) {
            clearInterval(imageTimer);
            handleImageAnswer({}, -1); 
            timerDisplay.classList.remove("timer-warning");
            timerDisplay.style.color = "#fff";
            imageQuizContainer.querySelector(".quiz-timer").style.background = "#c31402";
        }
    }, 1000);
};

const resetImageTimer = () => {
    clearInterval(imageTimer);
    imageTimeLeft = 15;
    imageQuizContainer.querySelector(".time-duration").textContent = "15s";

    timerDisplay.style.color = "#fff";
    imageQuizContainer.querySelector(".quiz-timer").style.background = "#000000";
};

const showImageResult = () => {
    imageQuizContainer.style.display = "none";
    resultContainer.style.display = "block";

    // 🔊 RESTORE NORMAL VOLUME
    if (currentBgTrack) {
        fadeVolume(currentBgTrack, NORMAL_VOLUME);
    }

    document.querySelector(".result-message").innerHTML = `You got <b>${imageCorrectCount}</b> out of <b>${imageQuestionsList.length}</b> questions correctly.Great effort!`
};

document.querySelector(".start-image-quiz-btn").addEventListener("click", startImageQuiz);
nextImageQuestionBtn.addEventListener("click", () => {
    currentImgQuestionIndex++;
    renderImageQuestion();
});
