// A history restore reuses the document, including partially played entrances.
// Clear those animations before the browser captures the restored page.
addEventListener("pageshow", event => {
    if (!event.persisted) return;
    const root = document.documentElement;
    root.classList.add("restoring");
    document.getAnimations(); // Commit the reset before reinstating the keyframes.
    root.classList.remove("restoring");
});

function syncVisibility() {
    document.documentElement.classList.toggle("away", document.hidden);
}

syncVisibility();
document.addEventListener("visibilitychange", syncVisibility);

// Contact's line and echo share one clock. A late frame can advance it
// by at most 1/30 second, so a busy tab can't skip the entire drawing.
const signal = document.querySelector(".signal");
if (signal) {
    const echo = document.querySelector(".echo");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const travel = 800;
    const ripple = 740;
    let frame, previous, elapsed;

    function draw(now) {
        if (document.hidden || document.activeViewTransition) {
            previous = undefined;
        } else {
            elapsed += Math.min(now - (previous ?? now), 1000 / 30);
            previous = now;
            signal.style.strokeDashoffset = Math.max(0, 1 - elapsed / travel);
            if (elapsed >= travel) {
                const remaining = Math.max(0, 1 - (elapsed - travel) / ripple);
                echo.setAttribute("r", 9 + 62 * (1 - remaining ** 2));
                echo.style.opacity = remaining;
            }
        }
        if (elapsed < travel + ripple) frame = requestAnimationFrame(draw);
    }

    function startSignal() {
        cancelAnimationFrame(frame);
        previous = undefined;
        elapsed = 0;
        echo.style.opacity = 0;
        signal.style.strokeDashoffset = reduced.matches ? 0 : 1;
        if (!reduced.matches) frame = requestAnimationFrame(draw);
    }

    startSignal();
    reduced.addEventListener("change", startSignal);
    addEventListener("pageshow", event => {
        if (event.persisted) startSignal();
    });
}

// Link the visible project name to its heading, including on history traversal.
// The other project names stay in the page snapshot.
function matchProjectTitle(transition, otherURL) {
    if (!transition || !otherURL) return;

    const visible = element => {
        const rect = element.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight;
    };
    const link = [...document.querySelectorAll(".project-name")].find(name =>
        name.closest("a").href === otherURL && visible(name)
    );
    const title = link || document.querySelector(".project-head h1");
    if (!title || !visible(title)) return;

    transition.types?.add("project");
    title.style.viewTransitionName = "project-title";
    // A restored document can still carry the outgoing inline style.
    transition.finished.finally(() => title.style.removeProperty("view-transition-name"));
}

addEventListener("pageswap", event => {
    matchProjectTitle(event.viewTransition, event.activation?.entry.url);
});

addEventListener("pagereveal", event => {
    matchProjectTitle(event.viewTransition, window.navigation?.activation?.from?.url);
});
