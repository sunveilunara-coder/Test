(() => {
  const MAKE_WEBHOOK_URL = "https://hook.us2.make.com/0ui2m50llkpdmavgc4rwbr7eya3xxhkh";
  const SUMMARY_STEP = 7;
  const TOTAL_QUESTIONS = 7;

  const RESULT_MOSTLY_YES =
    "I'll talk to you more, if you said yes to everything + I'll ask for your insta so I can send u random reels >:)";
  const RESULT_MOSTLY_NO =
    "I appreciate the response, I shall ask someone else!";

  const pagesContainer = document.getElementById("pages");
  const pages = Array.from(document.querySelectorAll(".page"));
  const dots = Array.from(document.querySelectorAll(".dot"));
  const progressEl = document.getElementById("progress");
  const backBtn = document.getElementById("backBtn");
  const continueFromIntro = document.getElementById("continueFromIntro");
  const thoughtsInput = document.getElementById("thoughtsInput");
  const continueFromThoughts = document.getElementById("continueFromThoughts");
  const requestInput = document.getElementById("requestInput");
  const continueFromRequest = document.getElementById("continueFromRequest");
  const resultCard = document.getElementById("resultCard");
  const resultText = document.getElementById("resultText");
  const summaryFoolery = document.getElementById("summaryFoolery");
  const summaryThoughts = document.getElementById("summaryThoughts");
  const summaryHelp = document.getElementById("summaryHelp");
  const summarySpeakMind = document.getElementById("summarySpeakMind");
  const summaryVoiceClips = document.getElementById("summaryVoiceClips");
  const summaryRequest = document.getElementById("summaryRequest");
  const webhookStatus = document.getElementById("webhookStatus");
  const webhookStatusText = document.getElementById("webhookStatusText");
  const retrySendBtn = document.getElementById("retrySendBtn");
  const copyBtn = document.getElementById("copyBtn");
  const restartBtn = document.getElementById("restartBtn");
  const toast = document.getElementById("toast");
  const cursorGlow = document.getElementById("cursorGlow");

  const answers = {
    tomFoolery: "",
    thoughts: "",
    helpOut: "",
    speakMind: "",
    voiceClips: "",
    request: "",
  };

  let currentStep = 0;
  let isTransitioning = false;
  let isSending = false;
  let lastSentSignature = null;
  let toastTimer = null;

  function computeOutcome() {
    const yesFlags = [
      answers.tomFoolery === "Yes",
      answers.helpOut === "Yes",
      answers.speakMind === "Yes",
      answers.voiceClips === "Sure",
    ];
    const yesCount = yesFlags.filter(Boolean).length;

    // 3 or 4 yeses out of 4 = mostly yes (change >= 3 to >= 2 if you want a 2-2 tie to count as yes)
    const isMostlyYes = yesCount >= 3;

    return {
      yesCount,
      isMostlyYes,
      label: isMostlyYes ? "Mostly Yes" : "Mostly No",
      message: isMostlyYes ? RESULT_MOSTLY_YES : RESULT_MOSTLY_NO,
    };
  }

  function updateIndicators(step) {
    document.body.dataset.step = String(step);
    backBtn.classList.toggle("is-hidden", step === 0);

    const progressVal = Math.min(step + 1, TOTAL_QUESTIONS);
    progressEl.setAttribute("aria-valuenow", String(progressVal));

    dots.forEach((dot, idx) => {
      dot.classList.toggle("is-active", idx === step);
      dot.classList.toggle("is-done", idx < step);
    });
  }

  function renderSummary() {
    const outcome = computeOutcome();

    document.body.dataset.outcome = outcome.isMostlyYes ? "yes" : "no";
    resultCard.classList.toggle("is-yes", outcome.isMostlyYes);
    resultCard.classList.toggle("is-no", !outcome.isMostlyYes);
    resultText.textContent = outcome.message;

    summaryFoolery.textContent = answers.tomFoolery || "No answer selected";
    summaryThoughts.textContent = answers.thoughts.trim() || "No answer written";
    summaryHelp.textContent = answers.helpOut || "No answer selected";
    summarySpeakMind.textContent = answers.speakMind || "No answer selected";
    summaryVoiceClips.textContent = answers.voiceClips || "No answer selected";
    summaryRequest.textContent = answers.request.trim() || "No request written";
  }

  function setWebhookStatus(state, message = "", showRetry = false) {
    if (!webhookStatus || !webhookStatusText || !retrySendBtn) return;

    webhookStatus.classList.remove(
      "is-hidden",
      "is-idle",
      "is-sending",
      "is-sent",
      "is-error"
    );

    if (state === "hidden") {
      webhookStatus.classList.add("is-hidden");
      retrySendBtn.classList.add("is-hidden");
      return;
    }

    webhookStatus.classList.add(`is-${state}`);
    webhookStatusText.textContent = message;
    retrySendBtn.classList.toggle("is-hidden", !showRetry);
  }

  function getAnswersPayload() {
    const outcome = computeOutcome();
    return {
      tom_foolery: answers.tomFoolery || "No answer selected",
      trapping_thoughts: answers.thoughts.trim() || "No answer written",
      help_out: answers.helpOut || "No answer selected",
      speak_mind: answers.speakMind || "No answer selected",
      voice_clips: answers.voiceClips || "No answer selected",
      one_request: answers.request.trim() || "No request written",
      yes_count: `${outcome.yesCount}/4`,
      result_outcome: outcome.label,
      result_message: outcome.message,
    };
  }

  async function sendToMake(force = false) {
    const url = MAKE_WEBHOOK_URL.trim();
    if (!url) {
      setWebhookStatus("idle", "Missing Make.com webhook URL", false);
      return;
    }

    const baseData = getAnswersPayload();
    const signature = JSON.stringify(baseData);

    if (!force && signature === lastSentSignature) {
      setWebhookStatus("sent", "Response saved", false);
      return;
    }

    if (isSending) return;
    isSending = true;
    setWebhookStatus("sending", "Sending response...", false);

    try {
      const formBody = new URLSearchParams({
        ...baseData,
        submitted_at: new Date().toISOString(),
        source: "hello-pretty-rgb-princess",
      });

      const response = await fetch(url, {
        method: "POST",
        body: formBody,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      lastSentSignature = signature;
      setWebhookStatus("sent", "Response sent!", false);
    } catch (error) {
      console.error("Make.com webhook error:", error);
      setWebhookStatus("error", "Couldn't send automatically", true);
    } finally {
      isSending = false;
    }
  }

  function autoResizeTextarea(el) {
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, 112), 220);
    el.style.height = `${nextHeight}px`;
  }

  function goToStep(nextStep) {
    if (
      isTransitioning ||
      nextStep === currentStep ||
      nextStep < 0 ||
      nextStep >= pages.length
    ) {
      return;
    }

    isTransitioning = true;
    const goingForward = nextStep > currentStep;
    const currentPage = pages[currentStep];
    const nextPage = pages[nextStep];

    if (nextStep === SUMMARY_STEP) {
      renderSummary();
      sendToMake(false);
    }

    const startHeight = pagesContainer.offsetHeight;
    pagesContainer.style.height = `${startHeight}px`;
    pagesContainer.classList.add("is-animating");

    currentPage.classList.remove("is-visible");
    currentPage.classList.add(goingForward ? "is-exiting-up" : "is-exiting-down");

    updateIndicators(nextStep);

    window.setTimeout(() => {
      currentPage.classList.remove("is-active", "is-exiting-up", "is-exiting-down");

      nextPage.classList.add(
        "is-active",
        goingForward ? "is-entering-from-bottom" : "is-entering-from-top"
      );

      if (nextStep === 2) {
        autoResizeTextarea(thoughtsInput);
      } else if (nextStep === 6) {
        autoResizeTextarea(requestInput);
      }
      const endHeight = nextPage.offsetHeight;
      pagesContainer.style.height = `${endHeight}px`;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          nextPage.classList.remove("is-entering-from-bottom", "is-entering-from-top");
          nextPage.classList.add("is-visible");
        });
      });

      currentStep = nextStep;

      window.setTimeout(() => {
        pagesContainer.style.height = "";
        pagesContainer.classList.remove("is-animating");
        isTransitioning = false;

        if (currentStep === 2) {
          thoughtsInput.focus({ preventScroll: true });
        } else if (currentStep === 6) {
          requestInput.focus({ preventScroll: true });
        }
      }, 450);
    }, 240);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-shown");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.remove("is-shown");
    }, 2200);
  }

  function fallbackCopy(text) {
    const temp = document.createElement("textarea");
    temp.value = text;
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    temp.style.pointerEvents = "none";
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand("copy");
      showToast("Copied to clipboard");
    } catch {
      showToast("Could not copy automatically");
    }
    document.body.removeChild(temp);
  }

  // Event listeners
  continueFromIntro.addEventListener("click", () => goToStep(1));

  document.querySelectorAll("[data-answer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.answer;
      answers[key] = btn.dataset.value;
      goToStep(currentStep + 1);
    });
  });

  thoughtsInput.addEventListener("input", () => {
    answers.thoughts = thoughtsInput.value;
    autoResizeTextarea(thoughtsInput);
  });

  continueFromThoughts.addEventListener("click", () => {
    answers.thoughts = thoughtsInput.value;
    goToStep(3);
  });

  requestInput.addEventListener("input", () => {
    answers.request = requestInput.value;
    autoResizeTextarea(requestInput);
  });

  continueFromRequest.addEventListener("click", () => {
    answers.request = requestInput.value;
    goToStep(SUMMARY_STEP);
  });

  backBtn.addEventListener("click", () => goToStep(currentStep - 1));

  if (retrySendBtn) {
    retrySendBtn.addEventListener("click", () => sendToMake(true));
  }

  copyBtn.addEventListener("click", () => {
    const outcome = computeOutcome();
    const summaryText = [
      `Would you like to indulge in my tom foolery?: ${answers.tomFoolery || "No answer selected"}`,
      `What are your thoughts on trapping people? (catfishing): ${answers.thoughts.trim() || "No answer written"}`,
      `Would YOU like to help me with those bullshit?: ${answers.helpOut || "No answer selected"}`,
      `Will you allow me to speak my mind even if its some inappropriate shit?: ${answers.speakMind || "No answer selected"}`,
      `What I meant by helping was voice clips: ${answers.voiceClips || "No answer selected"}`,
      `One request I'll do: ${answers.request.trim() || "No request written"}`,
      `Result (${outcome.yesCount}/4 Yes — ${outcome.label}): ${outcome.message}`,
    ].join("\n\n");

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard
        .writeText(summaryText)
        .then(() => showToast("Copied to clipboard"))
        .catch(() => fallbackCopy(summaryText));
    } else {
      fallbackCopy(summaryText);
    }
  });

  restartBtn.addEventListener("click", () => {
    answers.tomFoolery = "";
    answers.thoughts = "";
    answers.helpOut = "";
    answers.speakMind = "";
    answers.voiceClips = "";
    answers.request = "";
    lastSentSignature = null;
    delete document.body.dataset.outcome;
    thoughtsInput.value = "";
    requestInput.value = "";
    autoResizeTextarea(thoughtsInput);
    autoResizeTextarea(requestInput);
    setWebhookStatus("hidden");
    goToStep(0);
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (event) => {
    if (currentStep === 0 && event.key === "Enter") {
      event.preventDefault();
      goToStep(1);
    } else if (
      currentStep === 2 &&
      event.key === "Enter" &&
      (event.ctrlKey || event.metaKey)
    ) {
      event.preventDefault();
      answers.thoughts = thoughtsInput.value;
      goToStep(3);
    } else if (
      currentStep === 6 &&
      event.key === "Enter" &&
      (event.ctrlKey || event.metaKey)
    ) {
      event.preventDefault();
      answers.request = requestInput.value;
      goToStep(SUMMARY_STEP);
    }
  });

  // Silky cursor-follow ambient glow (desktop pointers only)
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (canHover && !reducedMotion && cursorGlow) {
    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let currentX = targetX;
    let currentY = targetY;

    window.addEventListener("pointermove", (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
    });

    function animateGlow() {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      cursorGlow.style.transform = `translate3d(${currentX - 170}px, ${currentY - 170}px, 0)`;
      requestAnimationFrame(animateGlow);
    }

    animateGlow();
  } else if (cursorGlow) {
    cursorGlow.style.display = "none";
  }

  updateIndicators(0);
})();
