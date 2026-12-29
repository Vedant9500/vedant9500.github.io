// Apply the saved choice before the stylesheet paints the page.
(() => {
    const root = document.documentElement;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    function apply(night) {
        root.classList.toggle("night", night);
        themeColor.content = night ? "#121c24" : "#fdfbf6";
        document.querySelector(".theme")?.setAttribute("aria-pressed", String(night));
    }

    function restore() {
        try {
            apply(localStorage.getItem("night") === "true");
        } catch {
            apply(root.classList.contains("night"));
        }
    }

    restore();
    addEventListener("pageshow", restore);
    addEventListener("DOMContentLoaded", () => {
        const button = document.querySelector(".theme");
        button.hidden = false;
        button.setAttribute("aria-pressed", String(root.classList.contains("night")));
        button.addEventListener("click", () => {
            const night = !root.classList.contains("night");
            apply(night);
            try {
                localStorage.setItem("night", String(night));
            } catch {
                // Still allow switching on this page when storage is disabled.
            }
        });
    });
})();
