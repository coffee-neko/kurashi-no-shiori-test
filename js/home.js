"use strict";

// カテゴリーごとの既存CSSクラス
const categoryClasses = {
    CAT01: "category-time",
    CAT02: "category-health",
    CAT03: "category-money",
    CAT04: "category-cleaning",
    CAT05: "category-relationship",
    CAT06: "category-contact"
};

// ホーム画面のカテゴリー一覧を作成
async function renderHome() {
    const grid = document.querySelector(".category-grid");

    try {
        const { categories, lessons } = await loadCatalog();

        const sortedCategories = [...categories].sort(
            (a, b) => a.order - b.order
        );

        const fragment = document.createDocumentFragment();

        for (const category of sortedCategories) {

            // 公開済み教材があるか確認
            const available = isCategoryAvailable(
                lessons,
                category.id
            );

            // リスト項目
            const li = document.createElement("li");

            // カテゴリーカード
            const link = document.createElement("a");

            link.className = "category-card";

            if (categoryClasses[category.id]) {
                link.classList.add(categoryClasses[category.id]);
            }

            // 公開状態に応じて移動先を変更
            link.href = available
                ? "./category.html?id=" + encodeURIComponent(category.id)
                : "./construction.html";

            // 未実装カテゴリーには工事中ラベルを表示
            if (!available) {
                const status = document.createElement("span");

                status.className = "category-status";
                status.textContent = "工事中";

                link.appendChild(status);
            }

            // カテゴリー画像
            const image = document.createElement("img");

            image.className = "category-icon";
            image.src = "./" + category.image;
            image.alt = "";
            image.width = 80;
            image.height = 80;

            link.appendChild(image);

            // カテゴリー名称
            const name = document.createElement("span");

            name.className = "category-name";
            name.textContent = category.name;

            link.appendChild(name);

            li.appendChild(link);
            fragment.appendChild(li);
        }

        // 作成したカテゴリー一覧に置き換える
        grid.replaceChildren(fragment);

    } catch (error) {

        // 読み込み失敗時は既存の工事中表示を維持
        console.error("カテゴリーの読み込みに失敗しました。", error);

        grid.querySelectorAll(".category-status").forEach(status => {
            status.textContent = "工事中";
        });

        const message = document.createElement("p");

        message.className = "note";
        message.setAttribute("role", "status");
        message.textContent =
            "教材情報を読み込めませんでした。時間をおいて、もう一度お試しください。";

        grid.before(message);
    }
}

// HTMLの読み込み完了後に実行
document.addEventListener("DOMContentLoaded", renderHome);
