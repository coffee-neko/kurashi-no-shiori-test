"use strict";

(() => {

    // 教材と画面の一時状態
    let lesson = null;
    let category = null;
    let catalog = null;
    let currentStage = "intro";
    let consultationReturnState = null;
    let healthConsultationReturnState = null;

    // チェックした項目を一時保持
    const selectedItems = new Set();

    // ストップウォッチ教材の一時状態
    let selectedActionIndex = null;
    let predictionMinutes = null;
    let predictionInputValue = "";
    let measuredSeconds = null;
    let stopwatchStartedAt = null;
    let stopwatchTimerId = null;

    // CAT04-01専用の一時状態（既存ストップウォッチとは独立）
    let countdownController = null;

    // 時刻計算教材の一時状態
    let timeHourValue = "";
    let timeMinuteValue = "";
    let timeIsUndecided = false;
    let savedTimeHourValue = "";
    let savedTimeMinuteValue = "";

    // 状況選択教材の一時状態
    let selectedSituationId = null;
    const selectedScenarioActions = new Set();

    const scenarioSituationIds = ["on-time", "likely-late", "unsure"];
    const scenarioActionIds = ["ACT01", "ACT02", "ACT03", "ACT04"];
    const contactSituationIds = ["late", "absence", "unsure"];
    const phoneSituationIds = ["cannot-hear", "cannot-answer", "check-first", "unsure"];
    const awarenessSituationIds = ["routine", "body-mood", "sleep-meals", "unsure"];
    const healthContactSituationIds = ["difference", "when", "daily-life", "unsure"];
    let selectedContactSituationId = null;

    const stage = document.getElementById("lesson-stage");
    const actions = document.getElementById("lesson-actions");
    const content = document.getElementById("lesson-content");
    const message = document.getElementById("lesson-message");

    // 要素を作成する共通処理
    function createElement(tag, text, className) {
        const element = document.createElement(tag);

        if (text !== undefined) {
            element.textContent = text;
        }

        if (className) {
            element.className = className;
        }

        return element;
    }

    // 操作ボタンの作成
    function addButton(text, handler, primary = false) {
        const button = createElement(
            "button",
            text,
            primary
                ? "button button-primary"
                : "button button-secondary"
        );

        button.type = "button";
        button.addEventListener("click", handler);

        actions.appendChild(button);
    }

    // 移動用リンクの作成
    function addLink(text, href, primary = false) {
        const link = createElement(
            "a",
            text,
            primary
                ? "button button-primary"
                : "button button-secondary"
        );

        link.href = href;
        actions.appendChild(link);
    }

    // 教材一覧へのURL
    function categoryUrl() {
        return "./category.html?id=" +
            encodeURIComponent(category.id);
    }

    function getAvailableContactLesson() {
        const contact = catalog && catalog.lessons.find(item =>
            item.id === "CAT06-01" && item.published === true);
        return contact && isValidLesson(contact) ? contact : null;
    }

    function isContactConsultation() {
        return consultationReturnState !== null &&
            lesson && lesson.id === "CAT06-01";
    }

    function restoreConsultationSource() {
        if (!isContactConsultation()) {
            return;
        }

        const source = consultationReturnState;
        const validSource = source && source.lesson && source.category &&
            source.lesson.id === "CAT01-05" &&
            source.lesson.categoryId === source.category.id &&
            (source.stage === "practice" || source.stage === "result") &&
            (source.situationId === null ||
                scenarioSituationIds.includes(source.situationId)) &&
            Array.isArray(source.actionIds) &&
            source.actionIds.every(id => scenarioActionIds.includes(id));

        if (!validSource) {
            consultationReturnState = null;
            resetContactPracticeState();
            return;
        }

        lesson = source.lesson;
        category = source.category;
        currentStage = source.stage;
        selectedSituationId = source.situationId;
        selectedScenarioActions.clear();
        source.actionIds.forEach(id => selectedScenarioActions.add(id));
        consultationReturnState = null;
        resetContactPracticeState();
        document.getElementById("lesson-category").textContent = category.name;
        document.getElementById("lesson-title").textContent = lesson.name;
        document.title = lesson.name + " | くらしのしおり";
        showStage(currentStage);
    }

    function startContactConsultation() {
        const contact = getAvailableContactLesson();
        if (!contact || lesson.id !== "CAT01-05") {
            return;
        }

        consultationReturnState = {
            lesson,
            category,
            stage: currentStage,
            situationId: selectedSituationId,
            actionIds: Array.from(selectedScenarioActions)
        };
        lesson = contact;
        category = catalog.categories.find(item => item.id === contact.categoryId);
        currentStage = "practice";
        resetContactPracticeState();
        document.getElementById("lesson-category").textContent = category.name;
        document.getElementById("lesson-title").textContent = lesson.name;
        document.title = lesson.name + " | くらしのしおり";
        showStage("practice");
    }

    // 体調教材からの相談練習も、画面内の一時状態だけで往復する。
    function isHealthSource(data) {
        return data.id === "CAT02-06" || data.id === "CAT02-07";
    }

    function getAvailableHealthContactLesson() {
        const contact = catalog && catalog.lessons.find(item =>
            item && item.id === "CAT06-02" && item.published === true);
        return contact && isValidLesson(contact) &&
            catalog.categories.some(item => item.id === "CAT06") ? contact : null;
    }

    function isHealthConsultation() {
        return healthConsultationReturnState !== null && lesson &&
            lesson.id === "CAT06-02";
    }

    function updateHealthLessonHeading() {
        document.getElementById("lesson-category").textContent = category.name;
        document.getElementById("lesson-title").textContent = lesson.name;
        document.getElementById("category-back-link").href = categoryUrl();
        document.title = lesson.name + " | くらしのしおり";
    }

    function startHealthConsultation() {
        const contact = getAvailableHealthContactLesson();
        if (!contact || !isHealthSource(lesson) || healthConsultationReturnState) {
            return;
        }

        healthConsultationReturnState = {
            lesson,
            category,
            stage: currentStage,
            situationId: selectedContactSituationId,
            itemIndexes: Array.from(selectedItems)
        };
        selectedItems.clear();
        resetContactPracticeState();
        lesson = contact;
        category = catalog.categories.find(item => item.id === contact.categoryId);
        updateHealthLessonHeading();
        showStage("practice");
    }

    function restoreHealthConsultationSource() {
        if (!isHealthConsultation()) {
            return;
        }

        const source = healthConsultationReturnState;
        lesson = source.lesson;
        category = source.category;
        healthConsultationReturnState = null;
        resetContactPracticeState();
        selectedContactSituationId = source.situationId;
        selectedItems.clear();
        source.itemIndexes.forEach(index => selectedItems.add(index));
        updateHealthLessonHeading();
        showStage(source.stage);
    }

    function hasUnfinishedHealthConsultation() {
        const source = healthConsultationReturnState;
        return isHealthConsultation() && source.stage !== "result" &&
            (source.situationId !== null || source.itemIndexes.length > 0);
    }

    function addConsultationLink() {
        if (lesson.id === "CAT01-05" && getAvailableContactLesson()) {
            addButton("相談の練習をする", startContactConsultation);
        } else if (isHealthSource(lesson) && getAvailableHealthContactLesson()) {
            addButton("体調について相談する練習へ", startHealthConsultation);
        }
    }

    function isCleaningChecklist(data) {
        return data.id === "CAT04-02" || data.id === "CAT04-06";
    }

    function isExtendedChecklist(data) {
        return data.id === "CAT02-07" || isCleaningChecklist(data) || data.id === "CAT03-06";
    }

    function appendChecklistNotice() {
        stage.appendChild(createElement("p", lesson.practiceNotice, "note"));
        stage.appendChild(createElement("p", lesson.priorityNotice, "warning"));
    }

    // 教材説明
    function renderIntro() {

        stage.appendChild(
            createElement("h2", "この教材について")
        );

        const description = createElement("p");
        lesson.description.split("\n").forEach((line, index) => {
            if (index > 0) {
                description.appendChild(document.createElement("br"));
            }
            description.appendChild(document.createTextNode(line));
        });
        stage.appendChild(description);

        if (isExtendedChecklist(lesson)) {
            appendChecklistNotice();
        }

        if (lesson.type === "time-calculation") {
            stage.appendChild(
                createElement(
                    "p",
                    "出発する時間から、準備にかかる時間を引いて考えてみましょう。"
                )
            );
        }

        stage.appendChild(
            createElement(
                "p",
                "自分のペースで取り組んでください。",
                "note"
            )
        );

        addButton(
            "はじめる",
            () => showStage("practice"),
            true
        );

        addLink("教材一覧へ戻る", categoryUrl());
        addLink("ホームへ戻る", "./index.html");
    }

    // チェックリスト形式の練習
    function renderChecklistPractice() {

        const extendedChecklist = isExtendedChecklist(lesson);
        stage.appendChild(
            createElement("h2", extendedChecklist ? lesson.practiceHeading : "持ち物を確認しよう")
        );
        if (extendedChecklist) {
            appendChecklistNotice();
        }

        stage.appendChild(
            createElement("p", lesson.instruction)
        );

        const list = createElement(
            "div",
            undefined,
            "checklist"
        );

        lesson.items.forEach((item, index) => {

            const label = createElement(
                "label",
                undefined,
                "checklist-item"
            );

            const checkbox = document.createElement("input");

            checkbox.type = "checkbox";
            checkbox.checked = selectedItems.has(index);

            checkbox.addEventListener("change", () => {

                if (checkbox.checked) {
                    selectedItems.add(index);
                } else {
                    selectedItems.delete(index);
                }

            });

            label.appendChild(checkbox);
            label.appendChild(createElement("span", item));

            list.appendChild(label);
        });

        stage.appendChild(list);

        stage.appendChild(
            createElement(
                "p",
                extendedChecklist ? lesson.note : "すべてチェックしなくても進めます。",
                "note"
            )
        );
    }

    // チェック結果の表示
    function renderChecklistResult() {

        stage.appendChild(
            createElement("h2", "振り返ってみよう")
        );

        const checked = lesson.items.filter(
            (_, index) => selectedItems.has(index)
        );

        const unchecked = lesson.items.filter(
            (_, index) => !selectedItems.has(index)
        );

        if (isExtendedChecklist(lesson)) {
            appendChecklistNotice();
            if (checked.length > 0) {
                appendResultList((isCleaningChecklist(lesson) || lesson.id === "CAT03-06") ?
                    lesson.resultHeading : "選んだ確認の観点", checked);
            } else {
                stage.appendChild(createElement("p", lesson.unansweredGuidance));
            }
            stage.appendChild(createElement("p", lesson.note, "note"));
        } else {
            appendResultList("選んだ項目", checked);
            appendResultList("選ばなかった項目", unchecked);
        }

        stage.appendChild(
            createElement(
                "p",
                lesson.reflection,
                "note"
            )
        );
    }

    // 振り返り用の一覧表示
    function appendResultList(title, items) {

        stage.appendChild(createElement("h3", title));

        if (items.length === 0) {
            stage.appendChild(createElement("p", "なし"));
            return;
        }

        const list = createElement(
            "ul",
            undefined,
            "result-list"
        );

        items.forEach(item => {
            list.appendChild(createElement("li", item));
        });

        stage.appendChild(list);
    }

    // ストップウォッチの表示用に秒数を整形
    function formatDuration(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;

        return minutes + "分" +
            String(remainingSeconds).padStart(2, "0") + "秒";
    }

    // 計測中の経過秒数を取得（小数点以下は切り捨て）
    function getElapsedSeconds() {
        return Math.floor(
            (performance.now() - stopwatchStartedAt) / 1000
        );
    }

    // 表示更新用タイマーを解除
    function clearStopwatchTimer() {
        if (stopwatchTimerId !== null) {
            window.clearInterval(stopwatchTimerId);
            stopwatchTimerId = null;
        }
    }

    // ストップウォッチ教材の状態を初期化
    function resetStopwatchState() {
        clearStopwatchTimer();
        selectedActionIndex = null;
        predictionMinutes = null;
        predictionInputValue = "";
        measuredSeconds = null;
        stopwatchStartedAt = null;
    }

    function resetTimeCalculationState() {
        timeHourValue = "";
        timeMinuteValue = "";
        timeIsUndecided = false;
        savedTimeHourValue = "";
        savedTimeMinuteValue = "";
    }

    function resetScenarioChoiceState() {
        selectedSituationId = null;
        selectedScenarioActions.clear();
    }

    function hasScenarioChoiceProgress() {
        return selectedSituationId !== null || selectedScenarioActions.size > 0;
    }

    function resetContactPracticeState() {
        selectedContactSituationId = null;
    }

    function getContactSituationIds(data) {
        switch (data.id) {
            case "CAT06-05": return phoneSituationIds;
            case "CAT02-06": return awarenessSituationIds;
            case "CAT06-02": return healthContactSituationIds;
            case "CAT01-04": return ["early-prep", "travel-buffer", "prepare-ahead", "check-time"];
            case "CAT01-06": return ["check-change", "replan", "consult", "pause"];
            case "CAT04-04": return ["near-use", "return-place", "visible-cue", "try-adjust"];
            case "CAT04-05": return ["one-item", "one-area", "one-kind", "pause-help"];
            case "CAT06-03": return ["payment", "living-money", "consult", "words"];
            case "CAT06-04": return ["start", "clarify", "help", "pause"];
            case "CAT05-01": return ["seat-space", "topic-choice", "ask-preference", "alone-time"];
            case "CAT05-02": return ["say-words", "write-note", "not-now", "consult"];
            case "CAT05-04": return ["ask-again", "confirm-detail", "think-time", "pause-talk"];
            case "CAT05-03": return ["decline-words", "decline-note", "hold-reply", "seek-advice"];
            case "CAT05-05": return ["express-view", "check-view", "keep-difference", "pause-discussion"];
            case "CAT05-06": return ["move-seat", "pause-contact", "adjust-time", "seek-support"];
            case "CAT02-01": return ["first-activity", "prepare-items", "adapt-day", "support-morning"];
            case "CAT02-02": return ["meal-opportunity", "meal-place", "meal-preparation", "meal-support"];
            case "CAT02-03": return ["drink-available", "drink-place", "drink-opportunity", "drink-support"];
            case "CAT02-04": return ["rest-place", "rest-opportunity", "bedtime-environment", "rest-support"];
            case "CAT02-05": return ["movement-everyday", "movement-access", "movement-rest", "movement-support"];
            case "CAT03-01": return ["money-in-hand", "reserved-money", "available-example", "hold-decision"];
            case "CAT03-03": return ["spent-some", "spent-all", "spent-none", "spent-unknown"];
            case "CAT03-04": return ["think-use", "check-amount", "take-time", "think-together"];
            case "CAT03-05": return ["check-purpose", "check-amount-date", "pause-decision", "ask-for-help"];
            case "CAT04-03": return ["paper-example", "container-example", "mixed-example", "check-local"];
            case "CAT06-06": return ["familiar-person", "life-support", "public-consultation", "not-sure"];
            default: return contactSituationIds;
        }
    }

    function isExtendedContactPractice(data) {
        return ["CAT06-05", "CAT02-06", "CAT06-02", "CAT01-06", "CAT04-04", "CAT04-05", "CAT06-04", "CAT06-03", "CAT01-04", "CAT05-01", "CAT05-02", "CAT05-04", "CAT05-03", "CAT05-05", "CAT05-06", "CAT02-01", "CAT02-02", "CAT02-03", "CAT02-04", "CAT02-05", "CAT03-01", "CAT03-03", "CAT03-04", "CAT03-05", "CAT04-03", "CAT06-06"].includes(data.id);
    }

    function renderContactPracticePractice() {
        const extendedPractice = isExtendedContactPractice(lesson);
        stage.appendChild(createElement("h2", lesson.situationQuestion));
        stage.appendChild(createElement("p", lesson.practiceNotice, "note"));
        if (extendedPractice) {
            stage.appendChild(createElement("p", lesson.priorityNotice, "warning"));
            stage.appendChild(createElement("p", lesson.description));
        }

        const group = createElement("div", undefined, "contact-situations");
        const buttons = [];
        const response = createElement("section", undefined, "contact-response");
        const responseHeading = createElement("h3");
        const responseText = createElement("p");
        const exampleNotice = createElement("p", lesson.exampleNotice, "note");

        if (extendedPractice) {
            response.setAttribute("aria-live", "polite");
            response.setAttribute("aria-atomic", "true");
        }
        response.appendChild(responseHeading);
        response.appendChild(responseText);
        response.appendChild(exampleNotice);

        const updateResponse = () => {
            const situation = lesson.situations.find(item =>
                item.id === selectedContactSituationId);
            responseHeading.textContent = situation
                ? lesson.exampleHeading : lesson.unansweredHeading;
            responseText.textContent = situation
                ? situation.example : lesson.unansweredGuidance;
        };

        orderedScenarioItems(lesson.situations, getContactSituationIds(lesson)).forEach(situation => {
            const button = createElement("button", situation.label,
                "button button-secondary");
            button.type = "button";
            const update = () => {
                const selected = selectedContactSituationId === situation.id;
                button.classList.toggle("button-primary", selected);
                button.classList.toggle("button-secondary", !selected);
                button.setAttribute("aria-pressed", String(selected));
            };
            button.addEventListener("click", () => {
                selectedContactSituationId = selectedContactSituationId === situation.id
                    ? null : situation.id;
                buttons.forEach(item => item.update());
                updateResponse();
            });
            buttons.push({ update });
            update();
            group.appendChild(button);
        });
        stage.appendChild(group);
        stage.appendChild(createElement("p", lesson.note, "note"));
        stage.appendChild(response);
        if (extendedPractice) {
            stage.appendChild(createElement("h3", "振り返り"));
            stage.appendChild(createElement("p", lesson.reflection, "note"));
        } else {
            stage.appendChild(createElement("p", lesson.priorityNotice, "warning"));
        }
        updateResponse();
    }

    function orderedScenarioItems(items, ids) {
        return ids.map(id => items.find(item => item.id === id));
    }

    function renderScenarioChoicePractice() {
        stage.appendChild(createElement("h2", lesson.instruction));
        stage.appendChild(createElement("h3", lesson.situationQuestion));

        const situationGroup = createElement("div", undefined, "scenario-situations");
        const situationButtons = [];
        orderedScenarioItems(lesson.situations, scenarioSituationIds).forEach(situation => {
            const button = createElement("button", situation.label, "button button-secondary");
            button.type = "button";
            const update = () => {
                const selected = selectedSituationId === situation.id;
                button.classList.toggle("button-primary", selected);
                button.classList.toggle("button-secondary", !selected);
                button.setAttribute("aria-pressed", String(selected));
            };
            button.addEventListener("click", () => {
                selectedSituationId = selectedSituationId === situation.id
                    ? null : situation.id;
                situationButtons.forEach(item => item.update());
            });
            situationButtons.push({ update });
            update();
            situationGroup.appendChild(button);
        });
        stage.appendChild(situationGroup);

        stage.appendChild(createElement("h3", lesson.actionQuestion));
        const actionList = createElement("div", undefined, "checklist");
        orderedScenarioItems(lesson.actions, scenarioActionIds).forEach(action => {
            const label = createElement("label", undefined, "checklist-item");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = selectedScenarioActions.has(action.id);
            checkbox.addEventListener("change", () => {
                if (checkbox.checked) {
                    selectedScenarioActions.add(action.id);
                } else {
                    selectedScenarioActions.delete(action.id);
                }
            });
            label.appendChild(checkbox);
            label.appendChild(createElement("span", action.label));
            actionList.appendChild(label);
        });
        stage.appendChild(actionList);
        stage.appendChild(createElement("p", lesson.note, "note"));
    }

    function renderScenarioChoiceResult() {
        stage.appendChild(createElement("h2", "振り返ってみよう"));
        const situation = lesson.situations.find(item => item.id === selectedSituationId);
        stage.appendChild(createElement("h3", "選んだ状況"));
        stage.appendChild(createElement("p", situation ? situation.label : "回答なし"));
        stage.appendChild(createElement("h3", "状況別参考案内"));
        stage.appendChild(createElement("p", situation ? situation.guidance : lesson.unansweredGuidance, "note"));

        const actions = orderedScenarioItems(lesson.actions, scenarioActionIds);
        const chosenActions = actions.filter(action => selectedScenarioActions.has(action.id));
        stage.appendChild(createElement("h3", "選んだ行動"));
        if (chosenActions.length === 0) {
            stage.appendChild(createElement("p", "選んだ行動：なし"));
            stage.appendChild(createElement("h3", "今できることの例"));
        } else {
            stage.appendChild(createElement("h3", "今できること"));
            appendResultList("行動別参考ポイント", chosenActions.map(action =>
                action.label + "：" + action.guidance));
        }
        if (chosenActions.length === 0) {
            appendResultList("行動別参考ポイント", actions.map(action =>
                action.label + "：" + action.guidance));
        }
        stage.appendChild(createElement("h3", "振り返り"));
        stage.appendChild(createElement("p", lesson.reflection, "note"));
    }

    function isTimeCalculationValue(value, minimum, maximum) {
        return /^\d{1,2}$/.test(value) &&
            Number(value) >= minimum && Number(value) <= maximum;
    }

    function getTimeAnswerState() {
        if (timeIsUndecided) {
            return { type: "undecided" };
        }

        if (timeHourValue === "" && timeMinuteValue === "") {
            return { type: "empty" };
        }

        if (!isTimeCalculationValue(timeHourValue, 0, 23) ||
            !isTimeCalculationValue(timeMinuteValue, 0, 59)) {
            return { type: "invalid" };
        }

        return {
            type: "answer",
            minutes: Number(timeHourValue) * 60 + Number(timeMinuteValue)
        };
    }

    function getTimeCalculation() {
        const departure = lesson.departureHour * 60 +
            lesson.departureMinute;
        const start = departure - lesson.preparationMinutes;

        return {
            departure,
            start,
            hour: Math.floor(start / 60),
            minute: start % 60
        };
    }

    function formatTime(hour, minute) {
        return hour + "時" + String(minute).padStart(2, "0") + "分";
    }

    function hasTimeCalculationProgress() {
        return timeHourValue !== "" || timeMinuteValue !== "" ||
            timeIsUndecided;
    }

    function renderTimeCalculationPractice() {
        stage.appendChild(createElement("h2", lesson.instruction));

        const calculation = getTimeCalculation();
        const conditions = createElement("dl", undefined, "time-conditions");
        [["出発する時間", formatTime(lesson.departureHour, lesson.departureMinute)],
            ["準備にかかる時間", lesson.preparationMinutes + "分"]]
            .forEach(([label, value]) => {
                conditions.appendChild(createElement("dt", label));
                conditions.appendChild(createElement("dd", value));
            });
        stage.appendChild(conditions);

        const group = createElement("div", undefined, "time-answer-group");
        group.appendChild(createElement("h3", "準備を始める時間（任意）"));
        const fields = createElement("div", undefined, "time-inputs");
        const error = createElement("p", undefined, "time-input-error");
        error.id = "time-input-error";
        error.hidden = true;
        error.setAttribute("role", "alert");

        const createInput = (labelText, value, minimum, maximum, update) => {
            const label = createElement("label", labelText);
            const input = document.createElement("input");
            input.type = "text";
            input.inputMode = "numeric";
            input.autocomplete = "off";
            input.value = value;
            input.disabled = timeIsUndecided;
            input.setAttribute("aria-describedby", error.id);
            input.addEventListener("input", () => {
                update(input.value);
                error.hidden = true;
                input.removeAttribute("aria-invalid");
            });
            label.appendChild(input);
            fields.appendChild(label);
            return input;
        };

        const hourInput = createInput("時（0～23）", timeHourValue, 0, 23,
            value => { timeHourValue = value; });
        const minuteInput = createInput("分（0～59）", timeMinuteValue, 0, 59,
            value => { timeMinuteValue = value; });
        group.appendChild(fields);

        const undecidedLabel = createElement("label", undefined, "time-undecided");
        const undecided = document.createElement("input");
        undecided.type = "checkbox";
        undecided.checked = timeIsUndecided;
        undecided.addEventListener("change", () => {
            if (undecided.checked) {
                savedTimeHourValue = timeHourValue;
                savedTimeMinuteValue = timeMinuteValue;
                timeIsUndecided = true;
                hourInput.disabled = true;
                minuteInput.disabled = true;
            } else {
                timeIsUndecided = false;
                timeHourValue = savedTimeHourValue;
                timeMinuteValue = savedTimeMinuteValue;
                hourInput.value = timeHourValue;
                minuteInput.value = timeMinuteValue;
                hourInput.disabled = false;
                minuteInput.disabled = false;
            }
            error.hidden = true;
        });
        undecidedLabel.appendChild(undecided);
        undecidedLabel.appendChild(createElement("span", "まだ分からない"));
        group.appendChild(undecidedLabel);
        group.appendChild(error);
        stage.appendChild(group);
        stage.appendChild(createElement("p", lesson.note, "note"));

        return { hourInput, minuteInput, error, calculation };
    }

    function renderTimeCalculationResult() {
        const calculation = getTimeCalculation();
        const answer = getTimeAnswerState();
        stage.appendChild(createElement("h2", "振り返ってみよう"));
        stage.appendChild(createElement("p", "出発する時間：" +
            formatTime(lesson.departureHour, lesson.departureMinute)));
        stage.appendChild(createElement("p", "準備にかかる時間：" +
            lesson.preparationMinutes + "分"));

        let answerText = "回答なし";
        let guidance = "分からなくても大丈夫です。一緒に考え方を確認してみましょう。";
        if (answer.type === "undecided") {
            answerText = "まだ分からない";
        } else if (answer.type === "answer") {
            answerText = formatTime(Number(timeHourValue), Number(timeMinuteValue));
            if (answer.minutes === calculation.start) {
                guidance = "同じ時刻になりましたね。";
            } else if (answer.minutes < calculation.start) {
                guidance = "必要な準備時間より早めの時刻ですね。";
            } else {
                guidance = formatTime(lesson.departureHour, lesson.departureMinute) +
                    "に出発するには、もう少し早く準備を始めるとよいですね。";
            }
        }

        stage.appendChild(createElement("p", "あなたの回答：" + answerText));
        stage.appendChild(createElement("p", "準備を始める時間（正答）：" +
            formatTime(calculation.hour, calculation.minute)));
        stage.appendChild(createElement("h3", "計算の理由"));
        stage.appendChild(createElement("p", formatTime(lesson.departureHour,
            lesson.departureMinute) + " − " + lesson.preparationMinutes +
            "分 ＝ " + formatTime(calculation.hour, calculation.minute)));
        stage.appendChild(createElement("p", guidance, "note"));
        stage.appendChild(createElement("h3", "振り返り"));
        stage.appendChild(createElement("p", lesson.reflection, "note"));
    }

    // 予想時間を確認し、値または修正案内を更新
    function validatePrediction(value, message) {
        predictionInputValue = value;

        if (value === "") {
            predictionMinutes = null;
            message.textContent = "";
            return;
        }

        if (!/^\d+$/.test(value)) {
            predictionMinutes = null;
            message.textContent = "予想時間は" + lesson.predictionMin +
                "〜" + lesson.predictionMax + "分の整数で入力してください。";
            return;
        }

        const minutes = Number(value);

        if (minutes < lesson.predictionMin ||
            minutes > lesson.predictionMax) {
            predictionMinutes = null;
            message.textContent = "予想時間は" + lesson.predictionMin +
                "〜" + lesson.predictionMax + "分で入力してください。";
            return;
        }

        predictionMinutes = minutes;
        message.textContent = "";
    }

    // 入力値があるが、予想時間として確定できていないか確認
    function hasInvalidPrediction() {
        return predictionInputValue !== "" && predictionMinutes === null;
    }

    // 中断確認が必要なストップウォッチ教材の操作があるか確認
    function hasStopwatchProgress() {
        return selectedActionIndex !== null ||
            predictionInputValue !== "" ||
            measuredSeconds !== null ||
            stopwatchStartedAt !== null;
    }

    // 計測中は画面移動せず、停止してから進むよう案内
    function showStopwatchRunningNotice() {
        const notice = stage.querySelector(".stopwatch-notice");

        if (notice) {
            notice.focus();
            return;
        }

        const message = createElement(
            "p",
            "計測中です。「停止」を押してから画面を移動してください。",
            "note stopwatch-notice"
        );

        message.tabIndex = -1;
        stage.appendChild(message);
        message.focus();
    }

    // 不正な予想入力を修正してから振り返りへ進むよう案内
    function showInvalidPredictionNotice() {
        const notice = stage.querySelector(".prediction-notice");

        if (notice) {
            notice.focus();
            return;
        }

        const message = createElement(
            "p",
            "予想時間を修正するか、入力欄を空にしてから確認してください。",
            "note prediction-notice"
        );

        message.tabIndex = -1;
        stage.appendChild(message);
        message.focus();
    }

    // ストップウォッチ形式の練習
    function renderStopwatchPractice() {
        stage.appendChild(createElement("h2", lesson.instruction));

        const actionGroup = createElement("div");
        actionGroup.appendChild(createElement("h3", "行動を選ぶ"));
        const actionButtons = [];

        lesson.actions.forEach((action, index) => {
            const button = createElement(
                "button", action, "button button-secondary"
            );

            button.type = "button";
            button.setAttribute("aria-pressed", "false");
            button.addEventListener("click", () => {
                selectedActionIndex = selectedActionIndex === index
                    ? null
                    : index;

                actionButtons.forEach((item, itemIndex) => {
                    const selected = itemIndex === selectedActionIndex;
                    item.classList.toggle("button-primary", selected);
                    item.classList.toggle("button-secondary", !selected);
                    item.setAttribute("aria-pressed", String(selected));
                });
            });

            if (selectedActionIndex === index) {
                button.classList.remove("button-secondary");
                button.classList.add("button-primary");
                button.setAttribute("aria-pressed", "true");
            }

            actionButtons.push(button);
            actionGroup.appendChild(button);
        });

        stage.appendChild(actionGroup);

        const predictionGroup = createElement("div");

        const predictionLabel = createElement(
            "label", "予想時間（分）"
        );
        const predictionInput = document.createElement("input");
        const predictionMessage = createElement("p", undefined, "note");

        predictionInput.type = "number";
        predictionInput.min = String(lesson.predictionMin);
        predictionInput.max = String(lesson.predictionMax);
        predictionInput.step = "1";
        predictionInput.inputMode = "numeric";
        predictionInput.value = predictionInputValue;
        predictionInput.addEventListener("input", () => {
            validatePrediction(predictionInput.value.trim(), predictionMessage);
        });

        if (predictionInputValue !== "") {
            validatePrediction(predictionInputValue, predictionMessage);
        }

        predictionLabel.appendChild(predictionInput);
        predictionGroup.appendChild(predictionLabel);
        predictionGroup.appendChild(predictionMessage);
        stage.appendChild(predictionGroup);

        const stopwatchGroup = createElement("div");
        stopwatchGroup.appendChild(createElement("h3", "ストップウォッチ"));

        const timeDisplay = createElement(
            "p",
            measuredSeconds === null
                ? "未計測"
                : formatDuration(measuredSeconds)
        );
        timeDisplay.setAttribute("role", "timer");

        const startButton = createElement(
            "button", "開始", "button button-primary"
        );
        const stopButton = createElement(
            "button", "停止", "button button-secondary"
        );

        startButton.type = "button";
        stopButton.type = "button";
        stopButton.disabled = true;

        startButton.addEventListener("click", () => {
            if (stopwatchStartedAt !== null) {
                return;
            }

            // 再計測時は前回の計測値を置き換える
            measuredSeconds = null;
            stopwatchStartedAt = performance.now();
            timeDisplay.textContent = formatDuration(0);
            startButton.disabled = true;
            stopButton.disabled = false;

            clearStopwatchTimer();
            stopwatchTimerId = window.setInterval(() => {
                timeDisplay.textContent = formatDuration(getElapsedSeconds());
            }, 250);
        });

        stopButton.addEventListener("click", () => {
            if (stopwatchStartedAt === null) {
                return;
            }

            measuredSeconds = getElapsedSeconds();
            stopwatchStartedAt = null;
            clearStopwatchTimer();
            timeDisplay.textContent = formatDuration(measuredSeconds);
            startButton.disabled = false;
            stopButton.disabled = true;
        });

        stopwatchGroup.appendChild(timeDisplay);
        stopwatchGroup.appendChild(startButton);
        stopwatchGroup.appendChild(stopButton);
        stage.appendChild(stopwatchGroup);
        stage.appendChild(createElement("p", lesson.note, "note"));
    }

    // ストップウォッチ形式の振り返り
    function renderStopwatchResult() {
        stage.appendChild(createElement("h2", "振り返ってみよう"));

        const action = selectedActionIndex === null
            ? "選択なし"
            : lesson.actions[selectedActionIndex];
        const prediction = predictionMinutes === null
            ? "予想なし"
            : predictionMinutes + "分";
        const measurement = measuredSeconds === null
            ? "計測なし"
            : formatDuration(measuredSeconds);

        stage.appendChild(createElement("p", "行動：" + action));
        stage.appendChild(createElement("p", "予想：" + prediction));
        stage.appendChild(createElement("p", "計測：" + measurement));

        if (predictionMinutes !== null && measuredSeconds !== null) {
            const difference = measuredSeconds - predictionMinutes * 60;
            const sign = difference > 0 ? "+" : difference < 0 ? "-" : "±";

            stage.appendChild(
                createElement(
                    "p",
                    "予想との差：" + sign +
                        formatDuration(Math.abs(difference))
                )
            );
        }

        stage.appendChild(createElement("p", lesson.reflection, "note"));
    }

    // CAT04-01 専用：ストップウォッチの計測状態・タイマーを共用しない。
    function isCountdownLesson(data) {
        return data && data.id === "CAT04-01" && data.type === "countdown-practice";
    }

    function disposeCountdown() {
        if (countdownController) {
            countdownController.dispose();
            countdownController = null;
        }
    }

    function renderCountdownPractice() {
        disposeCountdown();
        const data = lesson;
        const fullMs = data.durationSeconds * 1000;
        let state = "ready";
        let remainingMs = fullMs;
        let startedAt = null;
        let lastClock = null;
        let intervalId = null;
        let generation = 0;
        let disposed = false;

        stage.appendChild(createElement("h2", data.practiceHeading));
        stage.appendChild(createElement("p", data.description));
        stage.appendChild(createElement("h3", data.exampleHeading));
        stage.appendChild(createElement("p", data.exampleText));
        stage.appendChild(createElement("p", data.practiceNotice, "note"));
        stage.appendChild(createElement("p", data.priorityNotice, "warning"));
        data.timerDescription.split("\n\n").forEach(text => {
            stage.appendChild(createElement("p", text));
        });

        const group = createElement("div");
        group.appendChild(createElement("h3", data.timerHeading));
        const display = createElement("p");
        display.setAttribute("role", "timer");
        display.setAttribute("aria-label", "残り時間");
        display.setAttribute("aria-live", "off");
        group.appendChild(display);
        const primary = createElement("button", undefined, "button button-primary");
        const secondary = createElement("button", undefined, "button button-secondary");
        primary.type = secondary.type = "button";
        group.appendChild(primary);
        group.appendChild(secondary);
        stage.appendChild(group);
        const notice = createElement("p", undefined, "note");
        notice.setAttribute("role", "status");
        notice.setAttribute("aria-live", "polite");
        notice.setAttribute("aria-atomic", "true");
        stage.appendChild(notice);
        const reflection = createElement("h3", data.reflectionHeading);
        reflection.tabIndex = -1;
        stage.appendChild(reflection);
        stage.appendChild(createElement("p", data.reflection, "note"));

        // 表示更新は差分があるときだけ。毎秒の状態通知をしない。
        function setText(element, value) {
            if (element.textContent !== value) {
                element.textContent = value;
            }
        }

        function showRemaining(ms) {
            setText(display, formatDuration(Math.ceil(Math.max(0, ms) / 1000)));
        }

        function syncView() {
            const wording = data.timerStates[state];
            if (state === "running" || state === "pausedManual" || state === "pausedOther") {
                showRemaining(remainingMs);
            } else {
                setText(display, wording.display);
            }
            setText(notice, wording.message);
            setText(primary, wording.primary);
            setText(secondary, wording.secondary);
            primary.disabled = state === "unavailable";
        }

        function readClock() {
            try {
                const value = performance.now();
                return Number.isFinite(value) && value >= 0 ? value : null;
            } catch (error) {
                return null;
            }
        }

        function canTime() {
            return typeof window.setInterval === "function" &&
                typeof window.clearInterval === "function" &&
                (document.visibilityState === "visible" || document.visibilityState === "hidden") &&
                readClock() !== null;
        }

        // 世代を先に無効にし、解除済みの遅延コールバックを無害化する。
        function clearUpdate() {
            generation++;
            if (intervalId !== null) {
                window.clearInterval(intervalId);
                intervalId = null;
            }
            startedAt = null;
            lastClock = null;
        }

        function finish(next) {
            clearUpdate();
            remainingMs = 0;
            state = next;
            syncView();
        }

        // 計時区間の実時間差を使用。intervalの呼出回数は数えない。
        function sample() {
            if (state !== "running" || disposed) return null;
            const now = readClock();
            if (now === null || now < lastClock) {
                finish("unavailable");
                return null;
            }
            lastClock = now;
            const ms = Math.max(0, remainingMs - (now - startedAt));
            if (ms === 0) {
                finish("finishedTime");
                return null;
            }
            return ms;
        }

        function pause(reason) {
            if (state !== "running" || disposed) return;
            const ms = sample();
            // 0到達や利用不可を、停止・再開で上書きしない。
            if (ms === null) return;
            remainingMs = ms;
            clearUpdate();
            state = reason;
            syncView();
        }

        function begin() {
            if (disposed || (state !== "ready" && state !== "pausedManual" && state !== "pausedOther")) return;
            if (!canTime()) {
                finish("unavailable");
                return;
            }
            if (document.visibilityState !== "visible") return;
            const now = readClock();
            if (now === null) {
                finish("unavailable");
                return;
            }
            clearUpdate();
            startedAt = lastClock = now;
            state = "running";
            syncView();
            const token = generation;
            try {
                intervalId = window.setInterval(() => {
                    if (disposed || state !== "running" || token !== generation) return;
                    // 非表示イベントの処理が遅れた場合も、自動再開・継続を前提としない。
                    if (document.visibilityState !== "visible") {
                        pause("pausedOther");
                        return;
                    }
                    const ms = sample();
                    if (ms !== null) showRemaining(ms);
                }, 250);
            } catch (error) {
                finish("unavailable");
            }
        }

        function retry() {
            clearUpdate();
            remainingMs = fullMs;
            state = canTime() ? "ready" : "unavailable";
            syncView();
        }

        primary.addEventListener("click", () => {
            if (disposed) return;
            if (state === "running") {
                pause("pausedManual");
            } else if (state === "ready" || state === "pausedManual" || state === "pausedOther") {
                begin();
            } else if (state !== "unavailable") {
                retry();
            }
        });
        secondary.addEventListener("click", () => {
            if (disposed) return;
            if (state === "ready") {
                finish("finishedUnused");
            } else if (state === "running") {
                if (sample() !== null) finish("finishedManual");
            } else if (state === "pausedManual" || state === "pausedOther") {
                finish("finishedManual");
            }
            reflection.focus();
        });

        state = canTime() ? "ready" : "unavailable";
        syncView();
        countdownController = {
            pauseForVisibility() {
                if (document.visibilityState !== "visible") pause("pausedOther");
            },
            prepareLeave() {
                pause("pausedOther");
                return state === "pausedManual" || state === "pausedOther";
            },
            dispose() {
                disposed = true;
                clearUpdate();
                remainingMs = fullMs;
                state = "ready";
            }
        };
    }

    function isValidCountdown(data) {
        const nonempty = value => typeof value === "string" && value.trim() !== "";
        const keys = ["ready", "running", "pausedManual", "pausedOther", "finishedTime",
            "finishedManual", "finishedUnused", "unavailable"];
        return isCountdownLesson(data) && data.categoryId === "CAT04" &&
            data.durationSeconds === 180 &&
            [data.name, data.practiceHeading, data.description, data.exampleHeading,
                data.exampleText, data.practiceNotice, data.priorityNotice, data.timerHeading,
                data.timerDescription, data.reflectionHeading, data.reflection,
                data.countdownLeaveNotice].every(nonempty) &&
            data.timerStates && typeof data.timerStates === "object" &&
            !Array.isArray(data.timerStates) && Object.keys(data.timerStates).length === keys.length &&
            keys.every(key => {
                const item = data.timerStates[key];
                return item && [item.display, item.message, item.primary, item.secondary].every(nonempty);
            });
    }

    // CAT03-02専用処理
    function isMoneyShopping(data) {
        return data && data.id === "CAT03-02" && data.type === "money-shopping";
    }

    const moneyProductIds = ["notebook", "pen", "folder"];

    function isValidMoneyShopping(data) {
        const nonempty = value => typeof value === "string" && value.trim() !== "";
        if (!isMoneyShopping(data) || data.categoryId !== "CAT03" ||
            data.name !== "お買い物の練習" ||
            !Number.isSafeInteger(data.budgetYen) || data.budgetYen !== 800 ||
            ![data.practiceHeading, data.practiceNotice, data.priorityNotice,
                data.description, data.budgetLabel, data.itemsHeading, data.instruction,
                data.note, data.summaryHeading, data.summaryNotice, data.reflection,
                data.emptyNotice, data.selectedNotice, data.totalLabel,
                data.underTemplate, data.equalNotice, data.overTemplate].every(nonempty) ||
            data.underTemplate !== "予定の金額より［差］円少ないです。" ||
            data.equalNotice !== "予定の金額と同じです。" ||
            data.overTemplate !== "予定の金額を［差］円上回っています。" ||
            !Array.isArray(data.products) || data.products.length !== moneyProductIds.length) {
            return false;
        }
        const expected = [["ノート", 500], ["ペン", 300], ["ファイル", 200]];
        return moneyProductIds.every((id, index) => {
            const matches = data.products.filter(item => item && item.id === id);
            return matches.length === 1 && matches[0].name === expected[index][0] &&
                Number.isSafeInteger(matches[0].priceYen) &&
                matches[0].priceYen === expected[index][1];
        });
    }

    function moneyNumber(value) {
        return value.toLocaleString("ja-JP");
    }

    function renderMoneyShoppingPractice() {
        const data = lesson;
        const products = orderedScenarioItems(data.products, moneyProductIds);
        stage.appendChild(createElement("h2", data.practiceHeading));
        stage.appendChild(createElement("p", data.practiceNotice, "note"));
        stage.appendChild(createElement("p", data.priorityNotice, "warning"));
        stage.appendChild(createElement("p", data.description));
        stage.appendChild(createElement("p", data.budgetLabel + moneyNumber(data.budgetYen) + "円"));
        stage.appendChild(createElement("h3", data.itemsHeading));
        stage.appendChild(createElement("p", data.instruction));

        const list = createElement("div", undefined, "checklist");
        const summary = createElement("section", undefined, "contact-response");
        summary.appendChild(createElement("h3", data.summaryHeading));
        const live = createElement("div");
        live.setAttribute("aria-live", "polite");
        live.setAttribute("aria-atomic", "true");
        const stateText = createElement("p");
        const totalText = createElement("p");
        const differenceText = createElement("p");
        live.appendChild(stateText);
        live.appendChild(totalText);
        live.appendChild(differenceText);
        summary.appendChild(live);
        summary.appendChild(createElement("p", data.summaryNotice, "note"));

        const updateSummary = () => {
            const total = products.reduce((sum, product, index) =>
                sum + (selectedItems.has(index) ? product.priceYen : 0), 0);
            const difference = data.budgetYen - total;
            stateText.textContent = selectedItems.size ? data.selectedNotice : data.emptyNotice;
            totalText.textContent = data.totalLabel + moneyNumber(total) + "円";
            differenceText.textContent = difference > 0
                ? data.underTemplate.replace("［差］", moneyNumber(difference))
                : difference === 0 ? data.equalNotice
                    : data.overTemplate.replace("［差］", moneyNumber(-difference));
        };

        products.forEach((product, index) => {
            const label = createElement("label", undefined, "checklist-item");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = selectedItems.has(index);
            checkbox.addEventListener("change", () => {
                if (lesson !== data || currentStage !== "practice" ||
                    !list.contains(checkbox) || !stage.contains(list)) return;
                if (checkbox.checked) selectedItems.add(index);
                else selectedItems.delete(index);
                updateSummary();
            });
            label.appendChild(checkbox);
            label.appendChild(createElement("span", product.name + "（" +
                moneyNumber(product.priceYen) + "円）"));
            list.appendChild(label);
        });
        stage.appendChild(list);
        stage.appendChild(createElement("p", data.note, "note"));
        stage.appendChild(summary);
        stage.appendChild(createElement("h3", "振り返り"));
        stage.appendChild(createElement("p", data.reflection, "note"));
        updateSummary();
    }
    // CAT03-02専用処理ここまで

    // 教材形式ごとの処理
    const lessonTypes = {
        checklist: {
            practice: renderChecklistPractice,
            result: renderChecklistResult
        },
        stopwatch: {
            practice: renderStopwatchPractice,
            result: renderStopwatchResult
        },
        "time-calculation": {
            practice: renderTimeCalculationPractice,
            result: renderTimeCalculationResult
        },
        "scenario-choice": {
            practice: renderScenarioChoicePractice,
            result: renderScenarioChoiceResult
        },
        "contact-practice": {
            practice: renderContactPracticePractice
        },
        "countdown-practice": {
            practice: renderCountdownPractice
        },
        "money-shopping": {
            practice: renderMoneyShoppingPractice
        }
    };

    // 共通教材の画面切り替え
    function showStage(nextStage, moveFocus = true) {

        if (lesson.type === "stopwatch" &&
            currentStage === "practice" &&
            stopwatchStartedAt !== null &&
            (nextStage === "intro" || nextStage === "result")) {
            showStopwatchRunningNotice();
            return;
        }

        if (lesson.type === "stopwatch" &&
            currentStage === "practice" &&
            nextStage === "result" &&
            hasInvalidPrediction()) {
            showInvalidPredictionNotice();
            return;
        }

        if (lesson.type === "time-calculation" &&
            currentStage === "practice" && nextStage === "result") {
            const answer = getTimeAnswerState();
            if (answer.type === "invalid") {
                const error = stage.querySelector(".time-input-error");
                const firstInvalid = !isTimeCalculationValue(timeHourValue, 0, 23)
                    ? stage.querySelector(".time-inputs input")
                    : stage.querySelectorAll(".time-inputs input")[1];
                error.textContent = "時は0～23、分は0～59の整数を入力してください。回答しない場合は、両方を空欄にしてください。";
                error.hidden = false;
                firstInvalid.setAttribute("aria-invalid", "true");
                firstInvalid.focus();
                return;
            }
        }

        currentStage = nextStage;

        stage.replaceChildren();
        actions.replaceChildren();

        const renderer = lessonTypes[lesson.type];

        switch (currentStage) {

            case "intro":

                renderIntro();
                break;

            case "practice":

                renderer.practice();

                if (isCountdownLesson(lesson)) {
                    addLink("教材一覧へ戻る", categoryUrl());
                    addLink("ホームへ戻る", "./index.html");
                    break;
                }

                if (isMoneyShopping(lesson)) {
                    addButton("もう一度やってみる", () => {
                        selectedItems.clear();
                        showStage("practice");
                    });
                    addLink("教材一覧へ戻る", categoryUrl());
                    addLink("ホームへ戻る", "./index.html");
                    break;
                }

                if (lesson.type !== "contact-practice") {
                    addButton(
                        "確認する",
                        () => showStage("result"),
                        true
                    );
                }

                if (lesson.type !== "contact-practice") {
                    addButton(
                        "前へ",
                        () => showStage("intro")
                    );
                }

                if (isContactConsultation()) {
                    addButton("元の教材に戻る", restoreConsultationSource);
                } else if (isHealthConsultation()) {
                    addButton("元の教材に戻る", restoreHealthConsultationSource);
                } else {
                    addConsultationLink();
                }

                if (isExtendedContactPractice(lesson)) {
                    addButton("もう一度やってみる", () => {
                        resetContactPracticeState();
                        showStage("practice");
                    });
                    addLink("教材一覧へ戻る", categoryUrl());
                } else if (isExtendedChecklist(lesson)) {
                    addLink("教材一覧へ戻る", categoryUrl());
                }

                addLink("ホームへ戻る", "./index.html");

                break;

            case "result":

                renderer.result();

                addButton("もう一度やってみる", () => {

                    if (lesson.type === "stopwatch") {
                        resetStopwatchState();
                    } else if (lesson.type === "time-calculation") {
                        resetTimeCalculationState();
                    } else if (lesson.type === "scenario-choice") {
                        resetScenarioChoiceState();
                    } else if (lesson.type === "contact-practice") {
                        resetContactPracticeState();
                    } else {
                        selectedItems.clear();
                    }
                    showStage("practice");

                }, true);

                addButton(
                    "前へ",
                    () => showStage("practice")
                );

                addConsultationLink();

                addLink("教材一覧へ戻る", categoryUrl());
                addLink("ホームへ戻る", "./index.html");

                break;
        }

        // 画面切り替え後の読み上げ・操作への配慮
        if (moveFocus) {

            const heading = stage.querySelector("h2");

            if (heading) {
                heading.tabIndex = -1;
                heading.focus();
            }
        }
    }

    // 中断時の確認ダイアログ
    function confirmLeave(href, countdownLink = null) {

        const dialog = document.createElement("dialog");

        dialog.className = "leave-dialog";

        const heading = createElement(
            "h2",
            "教材を中断しますか？"
        );

        heading.id = "leave-dialog-title";

        dialog.setAttribute(
            "aria-labelledby",
            heading.id
        );

        dialog.appendChild(heading);

        dialog.appendChild(
            createElement(
                "p",
                "ここまでの操作内容は保存されません。"
            )
        );

        if (countdownLink) {
            dialog.appendChild(createElement("p", lesson.countdownLeaveNotice));
        }

        const buttons = createElement(
            "div",
            undefined,
            "lesson-actions"
        );

        const continueButton = createElement(
            "button",
            "続ける",
            "button button-primary"
        );

        continueButton.type = "button";

        continueButton.addEventListener("click", () => {
            dialog.close();
        });

        const leaveButton = createElement(
            "button",
            "やめる",
            "button button-secondary"
        );

        leaveButton.type = "button";

        leaveButton.addEventListener("click", () => {

            selectedItems.clear();
            resetStopwatchState();
            resetTimeCalculationState();
            resetScenarioChoiceState();
            resetContactPracticeState();
            consultationReturnState = null;
            healthConsultationReturnState = null;
            if (countdownLink) disposeCountdown();
            window.location.assign(href);

        });

        buttons.appendChild(continueButton);
        buttons.appendChild(leaveButton);
        dialog.appendChild(buttons);

        dialog.addEventListener("close", () => {
            dialog.remove();
            if (countdownLink && countdownController) countdownLink.focus();
        }, { once: true });

        document.body.appendChild(dialog);

        dialog.showModal();
        continueButton.focus();
    }

    // 未確認の入力がある場合のみ中断確認
    document.addEventListener("click", event => {

        const link = event.target.closest("a[href]");

        if (!link || event.defaultPrevented) {
            return;
        }

        if (event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey) {
            return;
        }

        if (countdownController) {
            // 確認の前に時刻差を確定して停止。既に0なら通常の移動。
            if (countdownController.prepareLeave()) {
                event.preventDefault();
                if (!document.querySelector(".leave-dialog")) confirmLeave(link.href, link);
            }
            return;
        }

        const hasUnfinishedProgress = selectedItems.size > 0 ||
            (lesson && lesson.type === "stopwatch" && hasStopwatchProgress()) ||
            (lesson && lesson.type === "time-calculation" &&
                hasTimeCalculationProgress()) ||
            (lesson && lesson.type === "scenario-choice" &&
                hasScenarioChoiceProgress()) ||
            (lesson && lesson.type === "contact-practice" &&
                (selectedContactSituationId !== null ||
                    (consultationReturnState &&
                        consultationReturnState.stage !== "result" &&
                        (consultationReturnState.situationId !== null ||
                            consultationReturnState.actionIds.length > 0)))) ||
            hasUnfinishedHealthConsultation();

        if (currentStage !== "result" && hasUnfinishedProgress) {

            event.preventDefault();

            confirmLeave(link.href);
        }
    });

    // 教材データの確認
    function isValidLesson(data) {
        if (data.id === "CAT03-02" || data.type === "money-shopping") {
            return isValidMoneyShopping(data);
        }

        if (data.id === "CAT04-01" || data.type === "countdown-practice") {
            return isValidCountdown(data);
        }

        const newLessonDefinitions = {
            "CAT06-05": ["CAT06", "contact-practice"],
            "CAT02-06": ["CAT02", "contact-practice"],
            "CAT02-07": ["CAT02", "checklist"],
            "CAT06-02": ["CAT06", "contact-practice"],
            "CAT01-04": ["CAT01", "contact-practice"],
            "CAT01-06": ["CAT01", "contact-practice"],
            "CAT04-04": ["CAT04", "contact-practice"],
            "CAT04-05": ["CAT04", "contact-practice"],
            "CAT04-02": ["CAT04", "checklist"],
            "CAT04-06": ["CAT04", "checklist"],
            "CAT06-03": ["CAT06", "contact-practice"],
            "CAT06-04": ["CAT06", "contact-practice"],
            "CAT05-01": ["CAT05", "contact-practice"],
            "CAT05-02": ["CAT05", "contact-practice"],
            "CAT05-04": ["CAT05", "contact-practice"],
            "CAT05-03": ["CAT05", "contact-practice"],
            "CAT05-05": ["CAT05", "contact-practice"],
            "CAT05-06": ["CAT05", "contact-practice"],
            "CAT02-01": ["CAT02", "contact-practice"],
            "CAT02-02": ["CAT02", "contact-practice"],
            "CAT02-03": ["CAT02", "contact-practice"],
            "CAT02-04": ["CAT02", "contact-practice"],
            "CAT02-05": ["CAT02", "contact-practice"],
            "CAT03-01": ["CAT03", "contact-practice"],
            "CAT03-03": ["CAT03", "contact-practice"],
            "CAT03-04": ["CAT03", "contact-practice"],
            "CAT03-05": ["CAT03", "contact-practice"],
            "CAT03-06": ["CAT03", "checklist"],
            "CAT04-03": ["CAT04", "contact-practice"],
            "CAT06-06": ["CAT06", "contact-practice"]
        };
        const expected = newLessonDefinitions[data.id];
        if (expected &&
            (data.categoryId !== expected[0] || data.type !== expected[1])) {
            return false;
        }

        if (isHealthSource(data) || data.id === "CAT06-02" ||
            data.id === "CAT01-06" || data.id === "CAT04-04" || data.id === "CAT04-05" ||
            data.id === "CAT06-04" || data.id === "CAT06-03" || data.id === "CAT01-04" ||
            data.id === "CAT05-01" || data.id === "CAT05-02" || data.id === "CAT05-04" ||
            data.id === "CAT05-03" || data.id === "CAT05-05" || data.id === "CAT05-06" ||
            data.id === "CAT02-01" || data.id === "CAT02-02" || data.id === "CAT02-03" || data.id === "CAT02-04" || data.id === "CAT02-05" ||
            data.id === "CAT03-01" || data.id === "CAT03-03" || data.id === "CAT03-04" || data.id === "CAT03-05" || data.id === "CAT04-03" || data.id === "CAT06-06") {
            if (typeof data.name !== "string" || !data.name.trim()) {
                return false;
            }
        }

        if (data.id === "CAT02-07") {
            const nonempty = value => typeof value === "string" && value.trim() !== "";
            return [data.description, data.practiceNotice, data.priorityNotice,
                data.practiceHeading, data.instruction, data.note,
                data.unansweredGuidance, data.reflection].every(nonempty) &&
                Array.isArray(data.items) && data.items.length === 5 &&
                data.items.every(nonempty) && new Set(data.items).size === 5;
        }

        if (isCleaningChecklist(data) || data.id === "CAT03-06") {
            const nonempty = value => typeof value === "string" && value.trim() !== "";
            return [data.name, data.description, data.practiceNotice, data.priorityNotice,
                data.practiceHeading, data.instruction, data.note, data.resultHeading,
                data.unansweredGuidance, data.reflection].every(nonempty) &&
                Array.isArray(data.items) && data.items.length === 4 &&
                data.items.every(nonempty) && new Set(data.items).size === 4;
        }

        if (data.type === "scenario-choice") {
            const requiredString = value => typeof value === "string" &&
                value.trim() !== "";
            const hasApprovedIds = (items, ids) => Array.isArray(items) &&
                items.length === ids.length &&
                items.every(item => item && requiredString(item.id) &&
                    requiredString(item.label) && requiredString(item.guidance)) &&
                new Set(items.map(item => item.id)).size === ids.length &&
                ids.every(id => items.some(item => item.id === id));
            return requiredString(data.description) &&
                requiredString(data.instruction) &&
                requiredString(data.situationQuestion) &&
                requiredString(data.actionQuestion) &&
                requiredString(data.unansweredGuidance) &&
                requiredString(data.note) &&
                requiredString(data.reflection) &&
                hasApprovedIds(data.situations, scenarioSituationIds) &&
                hasApprovedIds(data.actions, scenarioActionIds);
        }

        if (data.type === "contact-practice") {
            const requiredString = value => typeof value === "string" &&
                value.trim() !== "";
            const situationIds = getContactSituationIds(data);
            return (!isExtendedContactPractice(data) || requiredString(data.reflection)) &&
                requiredString(data.description) &&
                requiredString(data.practiceNotice) &&
                requiredString(data.situationQuestion) &&
                requiredString(data.note) &&
                requiredString(data.exampleHeading) &&
                requiredString(data.exampleNotice) &&
                requiredString(data.unansweredHeading) &&
                requiredString(data.unansweredGuidance) &&
                requiredString(data.priorityNotice) &&
                Array.isArray(data.situations) &&
                data.situations.length === situationIds.length &&
                data.situations.every(item => item && typeof item === "object") &&
                new Set(data.situations.map(item => item.id)).size ===
                    situationIds.length &&
                situationIds.every(id => data.situations.some(item =>
                    item && item.id === id && requiredString(item.label) &&
                    requiredString(item.example)));
        }

        if (data.type === "stopwatch") {
            return (
                typeof data.description === "string" &&
                typeof data.instruction === "string" &&
                typeof data.reflection === "string" &&
                typeof data.note === "string" &&
                Array.isArray(data.actions) &&
                data.actions.length > 0 &&
                data.actions.every(
                    action => typeof action === "string" &&
                        action.trim() !== ""
                ) &&
                Number.isInteger(data.predictionMin) &&
                Number.isInteger(data.predictionMax) &&
                data.predictionMin >= 1 &&
                data.predictionMin <= data.predictionMax
            );
        }

        if (data.type === "time-calculation") {
            const validInteger = (value, min, max) =>
                Number.isInteger(value) && value >= min && value <= max;
            const start = data.departureHour * 60 + data.departureMinute -
                data.preparationMinutes;
            return typeof data.description === "string" &&
                typeof data.instruction === "string" &&
                typeof data.note === "string" &&
                typeof data.reflection === "string" &&
                validInteger(data.departureHour, 0, 23) &&
                validInteger(data.departureMinute, 0, 59) &&
                validInteger(data.preparationMinutes, 1, 1439) &&
                start >= 0 && start <= 1439;
        }

        return (
            data.type === "checklist" &&
            typeof data.description === "string" &&
            typeof data.instruction === "string" &&
            typeof data.reflection === "string" &&
            Array.isArray(data.items) &&
            data.items.length > 0 &&
            data.items.every(
                item => typeof item === "string" &&
                    item.trim() !== ""
            )
        );
    }

    // 教材の初期表示
    async function initializeLesson() {

        try {

            const params = new URLSearchParams(
                window.location.search
            );

            const lessonId = params.get("id");

            catalog = await loadCatalog();

            lesson = catalog.lessons.find(
                item =>
                    item.id === lessonId &&
                    item.published === true
            );

            // 未公開・存在しない教材は表示しない
            if (!lesson) {

                message.textContent =
                    "この教材は現在利用できません。ホームへ戻って選び直してください。";

                return;
            }

            category = catalog.categories.find(
                item => item.id === lesson.categoryId
            );

            if (!category || !isValidLesson(lesson)) {
                throw new Error("教材データが正しくありません。");
            }

            document.getElementById(
                "lesson-category"
            ).textContent = category.name;

            document.getElementById(
                "lesson-title"
            ).textContent = lesson.name;

            const backLink = document.getElementById(
                "category-back-link"
            );

            backLink.href = categoryUrl();
            backLink.hidden = false;

            document.title =
                lesson.name + " | くらしのしおり";

            selectedItems.clear();
            resetStopwatchState();
            resetTimeCalculationState();
            resetScenarioChoiceState();
            resetContactPracticeState();

            currentStage = lesson.type === "contact-practice" || isCountdownLesson(lesson) || isMoneyShopping(lesson) ?
                "practice" : "intro";
            showStage(currentStage, false);

            message.hidden = true;
            content.hidden = false;

        } catch (error) {

            console.error("教材の読み込みに失敗しました。", error);

            content.hidden = true;
            message.hidden = false;

            message.textContent =
                "教材情報を読み込めませんでした。ホームへ戻って、もう一度お試しください。";
        }
    }

    // 画面非表示時の処理は新規カウントダウン専用。
    document.addEventListener("visibilitychange", () => {
        if (countdownController) countdownController.pauseForVisibility();
    });

    // 別ページへ移動するときは入力を破棄
    window.addEventListener("pagehide", () => {
        disposeCountdown();
        selectedItems.clear();
        resetStopwatchState();
        resetTimeCalculationState();
        resetScenarioChoiceState();
        resetContactPracticeState();
        consultationReturnState = null;
        healthConsultationReturnState = null;
    });

    // ブラウザの履歴から復帰した場合も初期化
    window.addEventListener("pageshow", event => {

        if (event.persisted) {
            window.location.reload();
        }

    });

    document.addEventListener(
        "DOMContentLoaded",
        initializeLesson
    );

})();
