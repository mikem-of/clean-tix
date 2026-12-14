const bookmarkletCode = () => {
    const version = 'v4.0.0';

    const loadjQuery = (callback) => {
        const script = document.createElement('script');
        script.src = 'https://code.jquery.com/jquery-3.7.1.slim.js';
        script.type = 'text/javascript';
        script.onload = callback;
        document.head.appendChild(script);
    };

    const cleanTix = () => {
        const body$ = $('body');
        const cleaned = body$.data('cleaned');
        const categoryColors = new Map();
        const palette = [
            '#0072b2', '#c45300', '#00845f', '#96567e', '#947500', '#6042a6',
            '#ae3848', '#007987', '#785034', '#4d782e', '#36598c', '#b04085'
        ];

        function mergeMatrixRows(matrixContainer$) {
            const matrix$ = matrixContainer$.find('.matrix-component:eq(0)');
            const titlePaddingProperty = '--clean-tix-title-padding';
            matrix$.find('.clean-tix-path, .clean-tix-category-dot').remove();
            matrix$.find('.clean-tix-original-title-item').removeClass('clean-tix-original-title-item');
            matrix$.find('.clean-tix-merged').removeClass('clean-tix-merged');
            matrix$.find('.clean-tix-promoted-title').removeClass('clean-tix-promoted-title').each((_, cell) => {
                cell.style.removeProperty(titlePaddingProperty);
            });

            /* AFAS renders the hierarchy as siblings in depth-first order. */
            const path = [];
            const rows = [];
            matrix$.find('.matrix-row-component').each((_, row) => {
                const match = row.className.match(/\bnested-matrix-row-component-level-(\d+)\b/);
                if (!match) {
                    path.length = 0;
                    return;
                }
                const level = Number(match[1]);
                path.length = level;
                const parent = path[level - 1];
                const title = row.querySelector('.type-of-work-title .is-title-part-item-description');
                const category = parent?.category || row.dataset.rowKey || title?.textContent.trim();
                const codeElement = row.querySelector('.type-of-work-title .is-title-part-item-code');
                const node = { row, title, category, codeElement, children: [] };
                if (parent) {
                    parent.children.push(node);
                }
                path.push(node);
                rows.push(node);
            });

            /* Pass the path and indentation down before hiding each group. */
            for (const node of rows) {
                const { row, title, category, codeElement, children, ancestors = [], titlePadding } = node;
                const description = title?.textContent.trim();
                if (!description) {
                    continue;
                }
                const titleCell = title.closest('.matrix-cell-component');
                if (children.length && children.every(child => child.title?.textContent.trim())) {
                    const childAncestors = [...ancestors, node];
                    const childPadding = titlePadding ?? (titleCell && getComputedStyle(titleCell).paddingInlineStart);
                    for (const child of children) {
                        child.ancestors = childAncestors;
                        child.titlePadding = childPadding;
                    }
                    row.classList.add('clean-tix-merged');
                    continue;
                }

                let label = title;
                if (ancestors.length) {
                    const pathItems = description === 'Direct hours' ? ancestors : [...ancestors, node];
                    const columns = document.createElement('span');
                    columns.className = 'clean-tix-path';
                    const project = document.createElement('span');
                    project.className = 'clean-tix-project';
                    const activity = document.createElement('span');
                    activity.className = 'clean-tix-activity';
                    columns.append(project, activity);
                    pathItems.forEach(({ title: source, codeElement: code }, index) => {
                        const column = index === 0 ? project : activity;
                        if (index > 1) {
                            const separator = document.createElement('span');
                            separator.className = 'clean-tix-path-separator';
                            separator.textContent = '\u00a0\u2022\u00a0';
                            column.append(separator);
                        }
                        const part = source.textContent.trim();
                        const segment = source.cloneNode(false);
                        segment.removeAttribute('id');
                        segment.classList.add('clean-tix-path-segment');
                        if (index === 1) {
                            const activity = document.createElement('b');
                            activity.textContent = part;
                            segment.append(activity);
                        } else {
                            segment.textContent = part;
                        }
                        if (code) {
                            const badge = code.cloneNode(true);
                            badge.removeAttribute('id');
                            badge.classList.add('clean-tix-path-code');
                            column.append(badge);
                        }
                        column.append(segment);
                    });
                    title.before(columns);
                    title.classList.add('clean-tix-original-title-item');
                    if (pathItems.includes(node)) {
                        codeElement?.classList.add('clean-tix-original-title-item');
                    }
                    label = project;
                    if (titleCell && titlePadding) {
                        titleCell.style.setProperty(titlePaddingProperty, titlePadding);
                        titleCell.classList.add('clean-tix-promoted-title');
                    }
                }
                if (!categoryColors.has(category)) {
                    const index = categoryColors.size;
                    categoryColors.set(category, palette[index] ?? `hsl(${index * 137.508 % 360} 65% 36%)`);
                }
                const dot = document.createElement('span');
                dot.className = 'clean-tix-category-dot';
                dot.setAttribute('aria-hidden', 'true');
                dot.style.backgroundColor = categoryColors.get(category);
                label.prepend(dot);
            }
        }

        function navigateHourCells(event) {
            const { key, target } = event;
            const vertical = key === 'ArrowUp' || key === 'ArrowDown';
            const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
            if ((!vertical && !horizontal) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) {
                return;
            }
            const editableInput = 'input.input:not(:disabled):not([readonly])';
            if (!target.matches(editableInput)) {
                return;
            }
            const cell = target.closest('.matrix-cell-component');
            const row = cell?.parentElement;
            if (!row?.matches('.matrix-component-body > .matrix-row-component')) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            const direction = key === 'ArrowUp' || key === 'ArrowLeft' ? 'previousElementSibling' : 'nextElementSibling';
            const column = vertical ? [...row.children].indexOf(cell) : -1;
            for (let sibling = (vertical ? row : cell)[direction]; sibling; sibling = sibling[direction]) {
                const nextCell = vertical ? sibling.children[column] : sibling;
                const input = nextCell?.querySelector(editableInput);
                if (input?.getClientRects().length && getComputedStyle(input).visibility === 'visible') {
                    input.focus();
                    return;
                }
            }
        }

        const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

        /* Pressing the header "toggle all" button twice opens every row. If the second
           press reduced the visible work-type rows, it closed them, so press once more.
           Use block comments only: bookmarklets are flattened to a single line. */
        async function expandAllRows(matrixContainer$) {
            const visibleRows = () => matrixContainer$.find('.type-of-work-title:visible').length;
            const toggleAll = () => matrixContainer$.find('.matrix-cell-component-filter > .toggle').get(0);

            if (!toggleAll()) {
                return;
            }
            toggleAll().click();
            await wait(300);
            const afterFirst = visibleRows();
            toggleAll()?.click();
            await wait(300);
            if (visibleRows() < afterFirst) {
                toggleAll()?.click();
                await wait(300);
            }
        }

        if (!cleaned) {

            const matrixContainer$ = $('.webGrid:eq(0)');
            const webGrid = document.getElementsByClassName('webGrid')[0];
            webGrid.classList.add('clean-tix-hide-codes');
            const observerOptions = {
                attributes: true,
                childList: true,
                subtree: true
            };

            /* Pause the observer while merging: hiding rows mutates attributes, which
               would otherwise retrigger the observer in an endless loop. */
            const observer = new MutationObserver((mutationsList) => {
                if (mutationsList.some(m => m.target.classList.contains('matrix-component') ||
                    (m.type === 'childList' && m.target.matches('.matrix-component-body, .type-of-work-title, .title-part, .is-title-part-item-description')) ||
                    (m.attributeName === 'shortcut' && m.target.matches('.is-title-part-item-code:not(.clean-tix-path-code)')))) {
                    safeMerge();
                }
            });
            const safeMerge = () => {
                observer.disconnect();
                try {
                    mergeMatrixRows(matrixContainer$);
                } finally {
                    observer.takeRecords();
                    observer.observe(webGrid, observerOptions);
                }
            };

            safeMerge();
            expandAllRows(matrixContainer$).then(safeMerge);

            /* Capture plain arrows before AFAS handles them using the unflattened grid. */
            webGrid.addEventListener('keydown', navigateHourCells, true);

            const sidePanel$ = $('.webGrid-side-panel');

            const toggleSidePanelBtn$ = $('<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAABNklEQVR4nN2VMUvDQBSAn6DiKCg4FMQ4urkHBMVqIAFDSELI5lgbu4ilv6MWlOZXCA7i4hwJGTIEB4cUMgRCL3eY+UkiSms7JVaID771++5ueAfwrwYRlwkhO2ma7paBEMLljrlyxtgZpZQyxrAKhJB313XPf558KU3T8d3tPbZb/dJYF320hw+YJEnGcdzWd4BSupHXL9s3+DrGSnSsQXET0zSbk8+zWQSsQSnp1fMnkwFd14WFBlRVPZ0JdH4xoGnayUIDiqI0FxqQZfm43gFJkmoeEEXxqN4BQRAO/y5ACFn/WnZemKE3KkmYFY7cxfP8wdTKjuP47enxBXtdG3vXw3J0bcwdYRiOAGBvKuA4zn4QBG4URXEVfN/3DMNoAcDazK8GAKsA0ACA7Qo0AGBlnrye8wEJv1lwNJJMtQAAAABJRU5ErkJggg==">');
            toggleSidePanelBtn$.on('click', () => sidePanel$.toggle());

            const ufoBtn$ = $('<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAABHNCSVQICAgIfAhkiAAAAAFzUkdCAK7OHOkAAAAEZ0FNQQAAsY8L/GEFAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAGXRFWHRTb2Z0d2FyZQB3d3cuaW5rc2NhcGUub3Jnm+48GgAABJBJREFUSEu9lXtMW1Ucx7+3LwoFWkpfDLDtaMd4bDyKwswQx5RgNgGZi9MMEreRJZK4DUWzmP2jic6o8xkx0S1mW9grbokOZZsgKJBtEEAynLyFUug2qIAtr5Zez32wUQYsUeMn+eWe8/2dc37nnN/93UvhwWwGRRUoteaNQQrdQ4zgHL9lddg762maPk66PzLacqwUQC+SBB6LSt2Z+XDGTmg04bzM4Ryzo63hFJprv66ZnZrYRaQ+zuPLcgHWB2nWXrHkvKWJi46Hn5+Ul33xuGfgsHfh8umDI7etN7KI1MJ57rFUALVMtbrFmLon3N1zEjQlRsaOMgSFhPFuDtfEHfxUvhcCegZ6yy40VX9pHx3qSCIuOzeCQ8g/76JPKXzO/NjLBZOD9UhLiIBOq8LwqAeaiFh+BEdfezWMqmkYDQZ09dqwcWtpYPvVM+E07f2GH8Ky+ASRxrSiNkt2iSJ4zo6ac6/DKh2CzOEPuSIcngAnhAIBRC4Zxhw2TKgmETmpQ8az70CpNaHyRIn3t8YLa8g6Pdxy95/gRWPa7jyj3gyFXIkIczqaLpaBzjch+VA+El/IgjFvAyKeXgda5IH9UjPy9pxAiNrIThZLZdTNxgs20qxnBYKAf86ToghPRICEi1t78TCoNzLxZHEhwpU6VmMQSiWILczGE2Wl+KXiXV4FwgxMCpDCdnh8AlAisVoslUMkoDD8Rws6VnVjzaMWuGo7WP/cjJs1hoGqJqjXR8EvWYjB7musJvGTQeIfpGE7PL4BIOS2TjLT1foDkGWGMVAHt3OKlX9+5VPUHvgYpMBYjfbSMG97HJ2t37N+BiEl8llz8RXdZWx0gKRcDoU0CKb8DFbb9FkJMj9/lRQ2hajcdAj9xAjS6zDusLL+pVg2gJeeIyeh2MVWgvXTXr53P8sG+K/4vwN4MTU+hInRQXhmp4HbTrhsI3Da7qxoHvc0JhyDrLFXu4CFF5ylD407vzoiTiYS//OD9d/6farT2rqdNCuY/nyAJJMmpe6lLUcCZEoKN/quIsaQguAAJe/m6LA2w+v1IkbvU0twTo2hve864oypkEoCcOTsvum2nnrm1bvObFUU7K86XpjxZoAqLBhHL5Ui+pEqHK3cx06e59fuOvS6PoDN8wmaOqp5leOrygOITq0izxKIhGIUP3NYqpKHMT8j9i62bYotiNdqNRCQCvbCBUtiGARirrjm+WvyT0SbQrGWGNP2QTAJSwL5nAtcbFcmDUbuxqJo0nyeqdzXdmw4lKDWySEQUuSbsw4nz3QgM2E3QhZUfYTahGtNDtgHtNhs2Q4BdS9POkU8ys92ISu5CIpAFatplZH4ruGYm8nB3jRT7hcmfQz+TXIXYxvpxZWm0/vnk2whNr/d4px0w5aCnBgI1bIHVjID8206db4d5769eZl0P+JUjBBrXGo2c237E82qg4W5MaHZT0VDH0XeJpKfxczOzqGmoR9vf1jnaGwZfo9I7xPzsE6elbbnT2wrsaxValmSQR9iCAyUKJgZLpd7vN861u/2eCtUCr/y9i5HPxk3yUzyBfgbuDWFeeKABJ8AAAAASUVORK5CYII=">');
            ufoBtn$.on('click', () => body$.toggleClass('ufo'));

            const eyeIcon = contents => 'data:image/svg+xml,' + encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1f2e38" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
                contents + '</svg>'
            );
            const shownIcon = eyeIcon('<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>');
            const hiddenIcon = eyeIcon('<path d="m3 3 18 18M10 6.2c.6-.1 1.3-.2 2-.2 6.4 0 10 6 10 6a17 17 0 0 1-3.3 3.6M6.1 7.9A18.2 18.2 0 0 0 2 12s3.6 6 10 6c1.3 0 2.5-.3 3.6-.7"/>');
            const codesIcon = document.createElement('img');
            codesIcon.alt = '';
            codesIcon.src = hiddenIcon;
            const codesToggle$ = $('<button type="button" class="clean-tix-codes-toggle" aria-label="Show codes" aria-pressed="false" title="Show codes"></button>').append(codesIcon);
            codesToggle$.on('click', event => {
                const button = event.currentTarget;
                const hidden = webGrid.classList.toggle('clean-tix-hide-codes');
                button.setAttribute('aria-pressed', String(!hidden));
                button.title = hidden ? 'Show codes' : 'Hide codes';
                codesIcon.src = hidden ? hiddenIcon : shownIcon;
            });

            const ufoTitle$ = $('<span class="ufo-title"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABEAAAAPCAMAAAA1b9QjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAASUExURcDAwAD//////wAAAICAgAAAAOyIeQwAAAAGdFJOU///////ALO/pL8AAAAJcEhZcwAAFiQAABYkAZsVxhQAAABSSURBVChTXc3RFkAhBERRxP//8p0hqXueamdF4h9FUN1YiqqO9gyQ2mJGhJYsZIxYgvnWmSFegsOZ8S1si18iXPmI+9mF8LzwRUaN1DygkiniA5isAyT9Q9fKAAAAAElFTkSuQmCC" /> UFO</span>');

            const contentHeader = document.querySelector('afas-content-header');
            if (contentHeader) {
                const actions$ = $('<span class="clean-tix-actions" slot="suffix-actions"></span>').append([ufoTitle$, ufoBtn$, codesToggle$, toggleSidePanelBtn$]);
                $(contentHeader).prepend(actions$);
            } else {
                $('.icons-right').prepend([ufoTitle$, ufoBtn$, codesToggle$, toggleSidePanelBtn$]);
            }

            const cleanTixVersion$ = $('<div class="clean-tix-version"><a href="https://waterstraal.github.io/clean-tix/" target="_blank">Clean TIX ' + version + '</a></div>');
            $('body').append([cleanTixVersion$]);

            const styles =
                '.matrix-row-component.clean-tix-merged { display: none !important; } ' +
                '.clean-tix-path { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); flex: 1 1 100%; min-width: 0; } ' +
                '.clean-tix-project, .clean-tix-activity { display: flex; align-items: center; min-width: 0; } ' +
                '.clean-tix-project { padding-inline-end: 8px; } ' +
                '.clean-tix-activity { border-inline-start: 1px solid color-mix(in srgb, currentColor 20%, transparent); padding-inline-start: 8px; } ' +
                '.clean-tix-path-segment { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } ' +
                '.clean-tix-path .clean-tix-category-dot { flex-shrink: 0; } ' +
                '.clean-tix-original-title-item { display: none !important; } ' +
                '.clean-tix-hide-codes .type-of-work-title .is-title-part-item-code { display: none !important; } ' +
                '.clean-tix-path-code { flex-shrink: 0; margin-inline: 4px 6px; } ' +
                '.clean-tix-path-separator { flex: 0 0 auto; } ' +
                '.clean-tix-category-dot { display: inline-block; width: 8px; height: 8px; margin-inline-end: 6px; border-radius: 50%; vertical-align: 0.05em; } ' +
                '.matrix-cell-component.clean-tix-promoted-title { padding-inline-start: var(--clean-tix-title-padding) !important; } ' +
                '.weeknr { background-color: antiquewhite !important; font-size: 0.7em !important; font-style: italic; } ' +
                '.type-of-work-title .toggle {visibility: hidden !important; pointer-events: none !important;} ' +
                '.input { transition: none !important;} ' +
                '.input:focus, .input:hover { outline-style: auto !important; outline-offset: -2px !important; box-shadow: none !important;}' +
                '.matrix-cell-component-column-title { overflow: hidden !important; }  ' +
                '.title__day-name { visibility: hidden !important; }  ' +
                '.title__day-name:first-letter { visibility: visible !important; }  ' +
                '.enlarge-icon { display: none !important; }  ' +
                '.icons-right > *, .clean-tix-actions > * { cursor: pointer !important; }  ' +
                '.clean-tix-actions { display: inline-flex; align-items: center; gap: 8px; margin-right: 8px; }  ' +
                '.clean-tix-codes-toggle { display: inline-grid; place-items: center; box-sizing: border-box; inline-size: 24px; block-size: 24px; padding: 2px; border: 0; border-radius: 4px; background: transparent; color: inherit; vertical-align: middle; } ' +
                '.clean-tix-codes-toggle:hover { background: color-mix(in srgb, currentColor 12%, transparent); } ' +
                '.clean-tix-codes-toggle:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; } ' +
                '.clean-tix-codes-toggle img { inline-size: 100%; block-size: 100%; } ' +
                '.clean-tix-version { text-align:center; padding: 4px; }  ' +
                '.clean-tix-version a { color:lightgray; font-size:10px; }  ' +
                '.rea-list-icon.remove, .ufo-title { display:none; } ' +
                '.ufo.sitebackground { background: #FFC080 }' +
                '.ufo #P_C_W_Gridform_Grid { border: 1px solid #343434; border-radius: 10px; overflow: hidden; }' +
                '.ufo .partheader, .ufo .pagetitle, .ufo .masterheaderback { display: none; }' +
                '.ufo .ufo-title { display: initial; position: absolute; left: 8px; padding-top: 3px; }' +
                '.ufo .clean-tix-actions .ufo-title { display: inline-flex; align-items: center; gap: 4px; position: static; padding-top: 0; }' +
                '.ufo .ufo-title img { display: inline-block; }' +
                '.ufo .webGrid-header-bar, .ufo afas-content-header { position: relative; }' +
                '.ufo .matrix-row-component:not(.nested-matrix-row-component-level-last), .ufo .is-aggregation, .ufo .webGrid .matrix-component>.matrix-row-component.header, .ufo .matrix-component-header .matrix-row-component { background: #F0F0F0 !important; color: #000000 !important; } ' +
                '.ufo .calendar-header-day-title, .ufo .matrix-cell-component-title { color: inherit !important; } ' +
                '.ufo .webGrid-header-bar { height: 32px; margin: 0; background: rgb(255,255,255); background: linear-gradient(0deg, rgba(255,255,255,1) 0%, rgba(152,180,208,1) 1%, rgba(164,190,217,1) 50%, rgba(185,209,234,1) 100%); }';

            $('<style>').text(styles).appendTo(document.head);

            body$.data('cleaned', true);
        }
    };

    if (typeof jQuery === 'undefined') {
        loadjQuery(cleanTix);
    } else {
        cleanTix();
    }
};
