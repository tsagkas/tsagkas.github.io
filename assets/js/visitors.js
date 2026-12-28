(function () {
    var tab = document.querySelector('.main-tab[data-panel="visitors"]');
    var root = document.querySelector('.visitors');
    if (!tab || !root) return;
    var SVG = 'http://www.w3.org/2000/svg';
    var HOME = [61, 8]; /* Amsterdam on the dot grid: the map fills in outwards from here */
    var data, range = '30d';
    var PROJECTS = { afa: 'AFA', affgrasp: 'Aff-Grasp', click2grasp: 'Click to Grasp', pvrobo: 'PVRobo', te: 'Temporal Trap', 'vl-fields': 'VL-Fields', w2vla: 'w\u00b2VLA' };
    function $(sel) { return root.querySelector(sel); }
    var pixel = root.classList.contains('visitors--pixel');
    var svg = $('.visitors__map'), tip = $('.visitors__tip');

    function flag(code) {
        return /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(127397 + code.charCodeAt(0), 127397 + code.charCodeAt(1)) : '';
    }
    function num(n) { return n.toLocaleString('en-GB'); }
    function html(tag, cls, text) {
        var node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function rect(x, y, size, cls) {
        var node = document.createElementNS(SVG, 'rect');
        var attrs = { x: x - size / 2, y: y - size / 2, width: size, height: size, rx: pixel ? 0 : root.classList.contains('visitors--page') ? .41 : .22 };
        Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
        if (cls) node.setAttribute('class', cls);
        return node;
    }
    function hover(node, text) {
        node.addEventListener('pointerenter', show);
        node.addEventListener('pointerleave', function () { tip.hidden = true; });
        function show() {
            var box = node.getBoundingClientRect(), base = root.getBoundingClientRect();
            tip.textContent = text;
            tip.style.left = box.left + box.width / 2 - base.left + 'px';
            tip.style.top = box.top - base.top + 'px';
            tip.hidden = false;
        }
    }
    function countUp(node, to) {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { node.textContent = num(to); return; }
        var start;
        requestAnimationFrame(function step(now) {
            start = start || now;
            var t = Math.min(1, (now - start) / 600);
            node.textContent = num(Math.round(to * (1 - Math.pow(1 - t, 3))));
            if (t < 1) requestAnimationFrame(step);
        });
    }

    function drawMap(countries, ranked, enter) {
        var map = window.WORLD_DOTS, max = Math.log(ranked.length ? ranked[0][1] : 1) || 1;
        svg.textContent = '';
        svg.setAttribute('viewBox', '-.5 -.5 ' + map.cols + ' ' + map.rows);
        svg.classList.toggle('enter', enter);
        var home = {};
        map.dots.forEach(function (d) {
            var n = countries[d[2]];
            if (d[3] && !n) return; /* tiny places only appear once someone visits from them */
            var level = n ? 1 + Math.min(3, Math.floor(4 * Math.log(Math.max(n, 1)) / max)) : 0;
            var node = rect(d[0], d[1], .82, level ? 'seen l' + level : '');
            node.style.animationDelay = Math.round(Math.hypot(d[0] - HOME[0], d[1] - HOME[1]) * 9) + 'ms';
            if (n) {
                hover(node, flag(d[2]) + ' ' + map.names[d[2]] + ' · ' + num(n));
                var best = home[d[2]], dist = Math.hypot(d[0] - HOME[0], d[1] - HOME[1]);
                if (!best || dist < best[2]) home[d[2]] = [d[0], d[1], dist];
            }
            svg.appendChild(node);
        });
        ranked.slice(0, 3).forEach(function (c, i) {
            var at = home[c[0]];
            if (!at) return;
            var ring = rect(at[0], at[1], .82, 'pulse');
            ring.style.animationDelay = i * .7 + 's';
            svg.appendChild(ring);
        });
    }

    function render(enter) {
        var w = data.windows[range];
        var ranked = Object.keys(w.countries).map(function (c) { return [c, w.countries[c]]; })
            .sort(function (a, b) { return b[1] - a[1]; });
        root.querySelectorAll('.visitors__ranges button').forEach(function (b) {
            b.setAttribute('aria-pressed', b.dataset.range === range);
        });
        countUp($('[data-stat="visitors"]'), w.visitors);
        countUp($('[data-stat="views"]'), w.views);
        countUp($('[data-stat="countries"]'), ranked.length);
        /* words used by the sentence layout */
        var words = { period: { '7d': 'In the last week', '30d': 'In the last 30 days', '12m': 'In the last year', all: 'So far' }[range],
            visitors: w.visitors === 1 ? 'visitor' : 'visitors', views: w.views === 1 ? 'time' : 'times', countries: ranked.length === 1 ? 'country' : 'countries' };
        root.querySelectorAll('[data-word]').forEach(function (node) { node.textContent = words[node.dataset.word]; });
        drawMap(w.countries, ranked, enter);

        var list = $('.visitors__top');
        list.textContent = '';
        ranked.slice(0, root.classList.contains('visitors--page') ? 6 : 5).forEach(function (c) {
            var row = html('li'), track = html('span'), bar = html('span', 'bar');
            bar.style.width = 100 * c[1] / ranked[0][1] + '%';
            track.appendChild(bar);
            row.append(html('span', '', flag(c[0])), html('span', 'name', window.WORLD_DOTS.names[c[0]] || c[0]), track, html('span', 'count', num(c[1])));
            list.appendChild(row);
        });

        var projects = $('.visitors__pages');
        if (projects) {
            projects.parentNode.hidden = !w.pages;
            projects.textContent = '';
            var order = Object.keys(w.pages || {}).filter(function (k) { return PROJECTS[k]; })
                .sort(function (a, b) { return w.pages[b] - w.pages[a]; });
            order.forEach(function (k) {
                var row = html('li'), link = html('a', 'name', PROJECTS[k]), track = html('span'), bar = html('span', 'bar');
                link.href = k + '/';
                bar.style.width = 100 * w.pages[k] / (w.pages[order[0]] || 1) + '%';
                track.appendChild(bar);
                row.append(html('span', 'count', num(w.pages[k])), link, track);
                projects.appendChild(row);
            });
        }

        var bars = $('.visitors__bars'), top = Math.max.apply(null, w.series.map(function (p) { return p[1]; }).concat(1));
        bars.textContent = '';
        if (root.classList.contains('visitors--page')) {
            /* y axis: two round steps above zero, whole visitors only */
            var half = Math.max(1, top / 2), unit = Math.pow(10, Math.floor(Math.log10(half)));
            var step = [1, 2, 5, 10].map(function (m) { return m * unit; }).filter(function (v) { return v >= half; })[0];
            top = step * 2;
            [0, step, top].forEach(function (value) {
                var line = html('div', 'visitors__tick');
                line.style.bottom = 100 * value / top + '%';
                line.appendChild(html('b', '', num(value)));
                bars.appendChild(line);
            });
        }
        w.series.forEach(function (p) {
            var slot = html('span'), bar = html('i');
            /* pixel style: whole 8px blocks only */
            bar.style.height = pixel ? (p[1] ? Math.max(1, Math.round(14 * p[1] / top)) * 8 : 0) + 'px' : 100 * p[1] / top + '%';
            slot.appendChild(bar);
            hover(slot, p[0] + ' · ' + num(p[1]));
            bars.appendChild(slot);
        });
        $('.visitors__axis').replaceChildren(
            html('span', '', w.series.length ? w.series[0][0] : ''),
            html('span', '', w.series.length ? w.series[w.series.length - 1][0] : ''));
        $('.visitors__note').textContent = 'Updated ' + data.updated;
    }

    function load() {
        tab.removeEventListener('click', load);
        var script = document.createElement('script');
        script.src = 'assets/js/world-map.js';
        script.onload = function () {
            var source = window.VISITORS_SAMPLE ? Promise.resolve(window.VISITORS_SAMPLE)
                : fetch('assets/data/visitors.json').then(function (r) { if (!r.ok) throw r; return r.json(); });
            source.then(function (json) {
                data = json;
                root.querySelectorAll('.visitors__ranges button').forEach(function (b) {
                    b.addEventListener('click', function () { range = b.dataset.range; tip.hidden = true; render(false); });
                });
                render(true);
            }).catch(function () { root.classList.add('visitors--empty'); $('.visitors__note').textContent = 'No visit data yet.'; });
        };
        document.head.appendChild(script);
    }
    tab.addEventListener('click', load);
})();
