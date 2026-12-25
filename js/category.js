"use strict";

// カテゴリー別教材一覧の表示
async function renderCategory() {

    const message = document.getElementById("category-message");
    const content = document.getElementById("category-content");

    try {

        // URLからカテゴリーIDを取得
        const params = new URLSearchParams(window.location.search);
        const categoryId = params.get("id");

        // カテゴリー・教材マスターの取得
        const { categories, lessons } = await loadCatalog();

        // 指定されたカテゴリーを検索
        const category = categories.find(
            item => item.id === categoryId
        );

        // 存在しないカテゴリーの場合
        if (!category) {
            message.textContent =
                "カテゴリーが見つかりませんでした。ホームへ戻って選び直してください。";
            return;
        }

        // 公開済み教材だけを取得
        const publishedLessons = getPublishedLessons(
            lessons,
            categoryId
        );

        // 公開済み教材がない場合は工事中画面へ
        if (publishedLessons.length === 0) {
            window.location.replace("./construction.html");
            return;
        }

        // カテゴリー名と画像の表示
        document.getElementById("category-title").textContent =
            category.name;

        document.getElementById("category-image").src =
            "./" + category.image;

        // ブラウザのタイトルを変更
        document.title =
            category.name + " | くらしのしおり";

        // 教材一覧の生成
        const list = document.getElementById("lesson-list");
        const fragment = document.createDocumentFragment();

        for (const lesson of publishedLessons) {

            const li = document.createElement("li");

            const link = document.createElement("a");

            link.className = "lesson-card";

            link.href =
                "./lesson.html?id=" + encodeURIComponent(lesson.id);

            link.textContent = lesson.name;

            li.appendChild(link);
            fragment.appendChild(li);
        }

        list.replaceChildren(fragment);

        // 読み込み完了後に教材一覧を表示
        message.hidden = true;
        content.hidden = false;

    } catch (error) {

        // データ読み込み失敗時の案内
        console.error("教材一覧の読み込みに失敗しました。", error);

        content.hidden = true;
        message.hidden = false;

        message.textContent =
            "教材情報を読み込めませんでした。ホームへ戻って、もう一度お試しください。";
    }
}

// HTMLの読み込み完了後に実行
document.addEventListener("DOMContentLoaded", renderCategory);
