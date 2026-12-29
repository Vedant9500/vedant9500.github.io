(() => {
    const plot = document.querySelector('.score-plot');
    // Use the same run/score pairs as the static chart, excluding the two
    // off-screen ends that close the shaded region.
    const points = Array.from(plot.querySelector('polyline').points).slice(1, -2);
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = 1;
    slider.max = points.at(-1).x;
    slider.value = slider.max;
    slider.setAttribute('aria-label', 'Best Glassbox score by run');
    const cursor = document.createElement('span');
    cursor.className = 'score-cursor';
    const label = document.createElement('span');
    label.className = 'score-readout';
    label.setAttribute('aria-hidden', 'true');
    plot.append(slider);

    function show() {
        const run = slider.valueAsNumber;
        if (cursor.isConnected && cursor.style.getPropertyValue('--run') === slider.value) return;
        const score = points.findLast(point => point.x <= run).y;
        label.textContent = 'Run ' + run + ' · ' + score + ' / 615';
        slider.setAttribute('aria-valuetext', label.textContent);
        cursor.style.setProperty('--run', slider.value);
        cursor.style.setProperty('--score', score);
        label.style.setProperty('--run', slider.value);
        if (!cursor.isConnected) plot.append(cursor, label);
    }

    function hide() {
        cursor.remove();
        label.remove();
    }

    slider.addEventListener('input', show);
    slider.addEventListener('focus', show);
    slider.addEventListener('blur', hide);
    slider.addEventListener('pointerdown', show);
    slider.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || event.buttons) return;
        const { left, width } = plot.getBoundingClientRect();
        slider.value = 1 + (event.clientX - left) / width * (slider.max - 1);
        show();
    });
    slider.addEventListener('pointerleave', event => {
        // Touch fires pointerleave as soon as the finger lifts.
        if (event.pointerType === 'mouse' && !slider.matches(':focus-visible')) hide();
    });
    slider.addEventListener('keydown', event => {
        if (event.key === 'Escape') hide();
    });
})();
