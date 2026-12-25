"use strict";

// JSONファイルの読み込み
async function loadJson(path) {
    const response = await fetch(path);

    if (!response.ok) {
        throw new Error("データを読み込めませんでした。");
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
        throw new Error("データ形式が正しくありません。");
    }

    return data;
}

// カテゴリー・教材マスターの取得
async function loadCatalog() {
    const [categories, lessons] = await Promise.all([
        loadJson("./data/categories.json"),
        loadJson("./data/lessons.json")
    ]);

    return {
        categories,
        lessons
    };
}

// 指定カテゴリーの公開済み教材を取得
function getPublishedLessons(lessons, categoryId) {
    return lessons.filter(
        lesson =>
            lesson.categoryId === categoryId &&
            lesson.published === true
    );
}

// カテゴリーが利用可能か判定
function isCategoryAvailable(lessons, categoryId) {
    return getPublishedLessons(lessons, categoryId).length > 0;
}
