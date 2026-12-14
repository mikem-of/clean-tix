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

        function mergeMatrixRows(matrixContainer$) {
            const matrix$ = matrixContainer$.find('.matrix-component:eq(0)');
            const titlePaddingProperty = '--clean-tix-title-padding';
            matrix$.find('.clean-tix-prefix').remove();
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
                const node = { row, title, children: [] };
                if (parent) {
                    parent.children.push(node);
                }
                path.push(node);
                rows.push(node);
            });

            /* Parents come first, so each child inherits the full path up to the last fork. */
            for (const node of rows) {
                const { row, title, children } = node;
                if (children.length !== 1 || !title?.textContent.trim()) {
                    continue;
                }
                const child = children[0];
                if (!child.title?.textContent.trim()) {
                    continue;
                }
                $('<span class="clean-tix-prefix"></span>').text(title.textContent.trim() + ' > ').prependTo(child.title);
                const parentCell = title.closest('.matrix-cell-component');
                const childCell = child.title.closest('.matrix-cell-component');
                if (parentCell && childCell) {
                    child.titlePadding = node.titlePadding ?? getComputedStyle(parentCell).paddingInlineStart;
                    childCell.style.setProperty(titlePaddingProperty, child.titlePadding);
                    childCell.classList.add('clean-tix-promoted-title');
                }
                row.classList.add('clean-tix-merged');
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
            const observerOptions = {
                attributes: true,
                childList: true,
                subtree: true
            };

            /* Pause the observer while merging: hiding rows mutates attributes, which
               would otherwise retrigger the observer in an endless loop. */
            const observer = new MutationObserver((mutationsList) => {
                if (mutationsList.some(m => m.target.classList.contains('matrix-component') ||
                    (m.type === 'childList' && m.target.matches('.matrix-component-body, .type-of-work-title, .is-title-part-item-description')))) {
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

            matrixContainer$.on('focus', '.matrix-component .input', (el) => {
                const index = $(el.currentTarget).parents('.matrix-cell-component').index() + 1;
                $('.matrix-cell-component:nth-child(' + index + ')').addClass('is-focussed')
            });

            matrixContainer$.on('blur', '.matrix-component .input', () => {
                $('.matrix-cell-component').removeClass('is-focussed');
            });

            const sidePanel$ = $('.webGrid-side-panel');

            const toggleSidePanelBtn$ = $('<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAABNklEQVR4nN2VMUvDQBSAn6DiKCg4FMQ4urkHBMVqIAFDSELI5lgbu4ilv6MWlOZXCA7i4hwJGTIEB4cUMgRCL3eY+UkiSms7JVaID771++5ueAfwrwYRlwkhO2ma7paBEMLljrlyxtgZpZQyxrAKhJB313XPf558KU3T8d3tPbZb/dJYF320hw+YJEnGcdzWd4BSupHXL9s3+DrGSnSsQXET0zSbk8+zWQSsQSnp1fMnkwFd14WFBlRVPZ0JdH4xoGnayUIDiqI0FxqQZfm43gFJkmoeEEXxqN4BQRAO/y5ACFn/WnZemKE3KkmYFY7cxfP8wdTKjuP47enxBXtdG3vXw3J0bcwdYRiOAGBvKuA4zn4QBG4URXEVfN/3DMNoAcDazK8GAKsA0ACA7Qo0AGBlnrye8wEJv1lwNJJMtQAAAABJRU5ErkJggg==">');
            toggleSidePanelBtn$.on('click', () => sidePanel$.toggle());

            const ufoBtn$ = $('<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAABHNCSVQICAgIfAhkiAAAAAFzUkdCAK7OHOkAAAAEZ0FNQQAAsY8L/GEFAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAGXRFWHRTb2Z0d2FyZQB3d3cuaW5rc2NhcGUub3Jnm+48GgAABJBJREFUSEu9lXtMW1Ucx7+3LwoFWkpfDLDtaMd4bDyKwswQx5RgNgGZi9MMEreRJZK4DUWzmP2jic6o8xkx0S1mW9grbokOZZsgKJBtEEAynLyFUug2qIAtr5Zez32wUQYsUeMn+eWe8/2dc37nnN/93UvhwWwGRRUoteaNQQrdQ4zgHL9lddg762maPk66PzLacqwUQC+SBB6LSt2Z+XDGTmg04bzM4Ryzo63hFJprv66ZnZrYRaQ+zuPLcgHWB2nWXrHkvKWJi46Hn5+Ul33xuGfgsHfh8umDI7etN7KI1MJ57rFUALVMtbrFmLon3N1zEjQlRsaOMgSFhPFuDtfEHfxUvhcCegZ6yy40VX9pHx3qSCIuOzeCQ8g/76JPKXzO/NjLBZOD9UhLiIBOq8LwqAeaiFh+BEdfezWMqmkYDQZ09dqwcWtpYPvVM+E07f2GH8Ky+ASRxrSiNkt2iSJ4zo6ac6/DKh2CzOEPuSIcngAnhAIBRC4Zxhw2TKgmETmpQ8az70CpNaHyRIn3t8YLa8g6Pdxy95/gRWPa7jyj3gyFXIkIczqaLpaBzjch+VA+El/IgjFvAyKeXgda5IH9UjPy9pxAiNrIThZLZdTNxgs20qxnBYKAf86ToghPRICEi1t78TCoNzLxZHEhwpU6VmMQSiWILczGE2Wl+KXiXV4FwgxMCpDCdnh8AlAisVoslUMkoDD8Rws6VnVjzaMWuGo7WP/cjJs1hoGqJqjXR8EvWYjB7musJvGTQeIfpGE7PL4BIOS2TjLT1foDkGWGMVAHt3OKlX9+5VPUHvgYpMBYjfbSMG97HJ2t37N+BiEl8llz8RXdZWx0gKRcDoU0CKb8DFbb9FkJMj9/lRQ2hajcdAj9xAjS6zDusLL+pVg2gJeeIyeh2MVWgvXTXr53P8sG+K/4vwN4MTU+hInRQXhmp4HbTrhsI3Da7qxoHvc0JhyDrLFXu4CFF5ylD407vzoiTiYS//OD9d/6farT2rqdNCuY/nyAJJMmpe6lLUcCZEoKN/quIsaQguAAJe/m6LA2w+v1IkbvU0twTo2hve864oypkEoCcOTsvum2nnrm1bvObFUU7K86XpjxZoAqLBhHL5Ui+pEqHK3cx06e59fuOvS6PoDN8wmaOqp5leOrygOITq0izxKIhGIUP3NYqpKHMT8j9i62bYotiNdqNRCQCvbCBUtiGARirrjm+WvyT0SbQrGWGNP2QTAJSwL5nAtcbFcmDUbuxqJo0nyeqdzXdmw4lKDWySEQUuSbsw4nz3QgM2E3QhZUfYTahGtNDtgHtNhs2Q4BdS9POkU8ys92ISu5CIpAFatplZH4ruGYm8nB3jRT7hcmfQz+TXIXYxvpxZWm0/vnk2whNr/d4px0w5aCnBgI1bIHVjID8206db4d5769eZl0P+JUjBBrXGo2c237E82qg4W5MaHZT0VDH0XeJpKfxczOzqGmoR9vf1jnaGwZfo9I7xPzsE6elbbnT2wrsaxValmSQR9iCAyUKJgZLpd7vN861u/2eCtUCr/y9i5HPxk3yUzyBfgbuDWFeeKABJ8AAAAASUVORK5CYII=">');
            ufoBtn$.on('click', () => body$.toggleClass('ufo'));

            const ufoTitle$ = $('<span class="ufo-title"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABEAAAAPCAMAAAA1b9QjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAASUExURcDAwAD//////wAAAICAgAAAAOyIeQwAAAAGdFJOU///////ALO/pL8AAAAJcEhZcwAAFiQAABYkAZsVxhQAAABSSURBVChTXc3RFkAhBERRxP//8p0hqXueamdF4h9FUN1YiqqO9gyQ2mJGhJYsZIxYgvnWmSFegsOZ8S1si18iXPmI+9mF8LzwRUaN1DygkiniA5isAyT9Q9fKAAAAAElFTkSuQmCC" /> UFO</span>');

            const contentHeader = document.querySelector('afas-content-header');
            if (contentHeader) {
                const actions$ = $('<span class="clean-tix-actions" slot="suffix-actions"></span>').append([ufoTitle$, ufoBtn$, toggleSidePanelBtn$]);
                $(contentHeader).prepend(actions$);
            } else {
                $('.icons-right').prepend([ufoTitle$, ufoBtn$, toggleSidePanelBtn$]);
            }

            const cleanTixVersion$ = $('<div class="clean-tix-version"><a href="https://waterstraal.github.io/clean-tix/" target="_blank">Clean TIX ' + version + '</a></div>');
            $('body').append([cleanTixVersion$]);

            const styles =
                '.matrix-row-component.clean-tix-merged { display: none !important; } ' +
                '.matrix-cell-component.clean-tix-promoted-title { padding-inline-start: var(--clean-tix-title-padding) !important; } ' +
                '.weeknr { background-color: antiquewhite !important; font-size: 0.7em !important; font-style: italic; } ' +
                '.type-of-work-title .toggle {visibility: hidden !important; pointer-events: none !important;} ' +
                '.is-focussed, .is-focussed .input { background-color: lightyellow !important;} ' +
                '.input { transition: none !important;} ' +
                '.input:focus, .input:hover { outline-style: auto !important; outline-offset: -2px !important; box-shadow: none !important;}' +
                '.input:focus { background-color: white !important; }  ' +
                '.matrix-cell-component-column-title { overflow: hidden !important; }  ' +
                '.title__day-name { visibility: hidden !important; }  ' +
                '.title__day-name:first-letter { visibility: visible !important; }  ' +
                '.enlarge-icon { display: none !important; }  ' +
                '.icons-right > *, .clean-tix-actions > * { cursor: pointer !important; }  ' +
                '.clean-tix-actions { display: inline-flex; align-items: center; gap: 8px; margin-right: 8px; }  ' +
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
