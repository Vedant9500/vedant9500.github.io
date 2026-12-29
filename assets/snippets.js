// The plain code block stays selectable when clipboard access is unavailable.
if (navigator.clipboard?.writeText) {
    for (const snippet of document.querySelectorAll('.snippet')) {
        const button = document.createElement('button');
        const code = snippet.querySelector('pre code');
        button.type = 'button';
        button.innerHTML = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20"
            fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
            <rect x="7" y="7" width="10" height="11" rx="2"/><path d="M4.5 13H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v.5"/>
        </svg><span aria-live="polite">Copy</span>`;
        const label = button.querySelector('span');
        let restore;
        button.addEventListener('click', async () => {
            clearTimeout(restore);
            try {
                await navigator.clipboard.writeText(code.textContent);
                label.textContent = 'Copied';
                button.setAttribute('data-copied', '');
            } catch {
                const selection = window.getSelection();
                selection.selectAllChildren(code);
                label.textContent = 'Selected';
                button.removeAttribute('data-copied');
            }
            restore = setTimeout(() => {
                label.textContent = 'Copy';
                button.removeAttribute('data-copied');
            }, 2000);
        });
        snippet.querySelector('.snippet-head').append(button);
    }
}
