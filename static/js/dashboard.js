/* ===== AZQR Dashboard JavaScript ===== */

// ========== Color Palette ==========
const COLORS = {
    primary: '#0078d4',
    danger: '#d13438',
    warning: '#ca5010',
    success: '#0e7a0d',
    info: '#005a9e',
    purple: '#8764b8',
    teal: '#038387',
    magenta: '#881798',
};

const CHART_COLORS = [
    '#0078d4', '#d13438', '#ca5010', '#0e7a0d', '#8764b8',
    '#038387', '#881798', '#005a9e', '#c239b3', '#00b7c3',
    '#e3008c', '#498205', '#da3b01', '#005b70', '#8e562e',
    '#69797e', '#7a7574', '#486860', '#525e54', '#4a5459',
];

// ========== Utility Functions ==========

function getSheetData(sheetName) { return AZQR_DATA[sheetName] || []; }

function getColumns(rows) {
    if (!rows.length) return [];
    return Object.keys(rows[0]);
}

function findColumn(columns, ...candidates) {
    const lower = columns.map(c => c.toLowerCase());
    for (const c of candidates) {
        const idx = lower.indexOf(c.toLowerCase());
        if (idx !== -1) return columns[idx];
    }
    for (const c of candidates) {
        const idx = lower.findIndex(l => l.includes(c.toLowerCase()));
        if (idx !== -1) return columns[idx];
    }
    return null;
}

function findImpactColumn(rows) {
    if (!rows.length) return null;
    const cols = getColumns(rows);
    return findColumn(cols, 'Impact', 'Severity', 'impact', 'severity');
}

function countByColumn(rows, colName) {
    const counts = {};
    for (const row of rows) {
        const val = String(row[colName] || 'Unknown');
        counts[val] = (counts[val] || 0) + 1;
    }
    return counts;
}

function sortedEntries(obj, limit = 15) {
    return Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, limit);
}

function truncateLabel(label, maxLen = 40) {
    return label.length > maxLen ? label.substring(0, maxLen) + '…' : label;
}

function escapeHtml(val) {
    const div = document.createElement('div');
    div.textContent = String(val);
    return div.innerHTML;
}

function formatCellValue(val, colName) {
    if (val === '' || val === null || val === undefined) return '<span class="text-muted">—</span>';
    const s = String(val);
    const lower = colName.toLowerCase();

    if (lower.includes('impact') || lower.includes('severity')) {
        const sl = s.toLowerCase();
        if (sl === 'high' || sl === 'critical') return `<span class="badge-pill severity-high">${escapeHtml(s)}</span>`;
        if (sl === 'medium') return `<span class="badge-pill severity-medium">${escapeHtml(s)}</span>`;
        if (sl === 'low') return `<span class="badge-pill severity-low">${escapeHtml(s)}</span>`;
    }

    if (lower.includes('complian')) {
        const sl = s.toLowerCase();
        if (sl.includes('non')) return `<span class="badge-pill severity-high">${escapeHtml(s)}</span>`;
        if (sl.includes('compliant')) return `<span class="badge-pill severity-low">${escapeHtml(s)}</span>`;
    }

    if (s.toLowerCase() === 'true') return '<i class="bi bi-check-circle-fill text-success"></i>';
    if (s.toLowerCase() === 'false') return '<i class="bi bi-x-circle-fill text-danger"></i>';

    return escapeHtml(s);
}

// ========== Table Builder with Impact Filter ==========

const tableStates = {};

function buildTable(tableId, rows, searchId, filterConfig) {
    const table = document.getElementById(tableId);
    if (!table) return;
    const thead = table.querySelector('thead tr');
    const tbody = table.querySelector('tbody');
    const columns = rows.length ? getColumns(rows) : [];
    const impactCol = findImpactColumn(rows);

    // Store state for re-filtering
    tableStates[tableId] = { rows, columns, impactCol, searchId, filterConfig };

    if (!rows.length) {
        thead.innerHTML = '';
        tbody.innerHTML = `<tr><td colspan="100" class="empty-state"><i class="bi bi-inbox"></i><p>No data available for this section</p></td></tr>`;
        return;
    }

    thead.innerHTML = columns.map(c =>
        `<th title="${escapeHtml(c)}">${escapeHtml(truncateLabel(c, 35))}</th>`
    ).join('');

    function renderRows(filteredRows) {
        const maxRows = 500;
        const display = filteredRows.slice(0, maxRows);
        tbody.innerHTML = display.map(row =>
            '<tr>' + columns.map(c => `<td title="${escapeHtml(row[c])}">${formatCellValue(row[c], c)}</td>`).join('') + '</tr>'
        ).join('');
        if (filteredRows.length > maxRows) {
            tbody.innerHTML += `<tr><td colspan="${columns.length}" class="text-center text-muted py-3">
                Showing ${maxRows} of ${filteredRows.length} rows. Use search/filters to narrow results.</td></tr>`;
        }
        if (filteredRows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${columns.length}" class="empty-state">
                <i class="bi bi-funnel"></i><p>No matching results</p></td></tr>`;
        }
    }

    function applyFilters() {
        const searchInput = document.getElementById(searchId);
        const query = searchInput ? searchInput.value.toLowerCase() : '';
        const filterSelect = filterConfig ? document.getElementById(filterConfig.selectId) : null;
        const filterVal = filterSelect ? filterSelect.value : '';

        // Get active impact chip
        let impactFilter = '';
        const parentSection = table.closest('.tab-section');
        if (parentSection) {
            const activeChip = parentSection.querySelector('.impact-chip.active');
            if (activeChip) impactFilter = activeChip.dataset.impact || '';
        }

        let filtered = rows;
        if (query) {
            filtered = filtered.filter(row => columns.some(c => String(row[c]).toLowerCase().includes(query)));
        }
        if (filterVal && filterConfig) {
            filtered = filtered.filter(row => String(row[filterConfig.column]) === filterVal);
        }
        if (impactFilter && impactCol) {
            filtered = filtered.filter(row => String(row[impactCol]).toLowerCase() === impactFilter.toLowerCase());
        }
        renderRows(filtered);
    }

    tableStates[tableId].applyFilters = applyFilters;
    renderRows(rows);

    // Search
    if (searchId) {
        const el = document.getElementById(searchId);
        if (el) el.addEventListener('input', applyFilters);
    }

    // Dropdown filter
    if (filterConfig && filterConfig.selectId && filterConfig.column) {
        const select = document.getElementById(filterConfig.selectId);
        if (select) {
            const vals = [...new Set(rows.map(r => String(r[filterConfig.column] || '')))].filter(Boolean).sort();
            vals.forEach(v => {
                const opt = document.createElement('option');
                opt.value = v; opt.textContent = truncateLabel(v, 55);
                select.appendChild(opt);
            });
            select.addEventListener('change', applyFilters);
        }
    }
}

// ========== Impact Chip Filters ==========

function initImpactChips() {
    document.querySelectorAll('.impact-filters').forEach(container => {
        container.querySelectorAll('.impact-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                container.querySelectorAll('.impact-chip').forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                // Find the table in the same tab section and re-filter
                const section = container.closest('.tab-section');
                if (section) {
                    const table = section.querySelector('.azqr-table');
                    if (table && tableStates[table.id] && tableStates[table.id].applyFilters) {
                        tableStates[table.id].applyFilters();
                    }
                }
            });
        });
    });
}

// ========== CSV Export ==========

function exportCsv(rows, filename) {
    if (!rows.length) return;
    const columns = getColumns(rows);
    const csv = [
        columns.join(','),
        ...rows.map(row => columns.map(c => `"${String(row[c] || '').replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
}

function setupExport(buttonId, sheetName, filename) {
    const btn = document.getElementById(buttonId);
    if (btn) btn.addEventListener('click', () => exportCsv(getSheetData(sheetName), filename));
}

// ========== Chart Builders ==========

function createDoughnutChart(canvasId, labels, data) {
    const ctx = document.getElementById(canvasId);
    if (!ctx || !data.length) return null;
    return new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels.map(l => truncateLabel(l, 30)),
            datasets: [{ data, backgroundColor: CHART_COLORS.slice(0, data.length), borderWidth: 2, borderColor: '#fff' }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            cutout: '55%',
            plugins: {
                legend: { position: 'right', labels: { font: { size: 11 }, padding: 6, usePointStyle: true, boxWidth: 8 } }
            }
        }
    });
}

function createBarChart(canvasId, labels, data, label, color) {
    const ctx = document.getElementById(canvasId);
    if (!ctx || !data.length) return null;
    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels.map(l => truncateLabel(l, 25)),
            datasets: [{ label, data, backgroundColor: color || COLORS.primary, borderRadius: 4, barPercentage: 0.7 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, indexAxis: 'y',
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, ticks: { font: { size: 11 } } },
                y: { grid: { display: false }, ticks: { font: { size: 11 } } }
            }
        }
    });
}

function createVerticalBarChart(canvasId, labels, data, label, colors) {
    const ctx = document.getElementById(canvasId);
    if (!ctx || !data.length) return null;
    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels.map(l => truncateLabel(l, 20)),
            datasets: [{ label, data, backgroundColor: colors || CHART_COLORS.slice(0, data.length), borderRadius: 4, barPercentage: 0.6 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 45 } },
                y: { grid: { color: '#f0f0f0' }, ticks: { font: { size: 11 } } }
            }
        }
    });
}

// ========== Navigation ==========

function initNavigation() {
    document.querySelectorAll('.sidebar .nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const tabName = link.dataset.tab;
            if (!tabName) return;
            document.querySelectorAll('.sidebar .nav-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
            const target = document.getElementById('tab-' + tabName);
            if (target) target.classList.add('active');
            document.getElementById('sidebar').classList.remove('show');
        });
    });

    const toggle = document.getElementById('sidebarToggle');
    if (toggle) toggle.addEventListener('click', () => document.getElementById('sidebar').classList.toggle('show'));
}

// ========== Overview Charts ==========

function initOverviewCharts() {
    // Impact distribution
    const impactData = AZQR_SUMMARY.recommendation_by_impact;
    if (impactData) {
        const entries = sortedEntries(impactData, 10);
        if (entries.length) createDoughnutChart('chartImpact', entries.map(e => e[0]), entries.map(e => e[1]));
    }

    // Top resource types
    const resTypes = getSheetData('ResourceTypes');
    if (resTypes.length) {
        const cols = getColumns(resTypes);
        const typeCol = findColumn(cols, 'Type', 'ResourceType', 'Resource Type');
        const countCol = findColumn(cols, 'Count', 'count', 'Total', 'Number');
        if (typeCol) {
            let entries;
            if (countCol) {
                entries = resTypes.map(r => [r[typeCol], parseFloat(r[countCol]) || 0]).sort((a, b) => b[1] - a[1]).slice(0, 10);
            } else {
                entries = sortedEntries(countByColumn(resTypes, typeCol), 10);
            }
            if (entries.length) createBarChart('chartResourceTypes', entries.map(e => e[0]), entries.map(e => e[1]), 'Count', COLORS.primary);
        }
    }

    // Cost breakdown
    const costs = getSheetData('Costs');
    if (costs.length) {
        const cols = getColumns(costs);
        const svcCol = findColumn(cols, 'ServiceName', 'Service', 'MeterCategory', 'ServiceType');
        const costCol = findColumn(cols, 'Cost', 'Total', 'Amount', 'PreTaxCost', 'CostInBillingCurrency');
        if (svcCol && costCol) {
            const svcCosts = {};
            for (const row of costs) {
                const svc = String(row[svcCol] || 'Other');
                svcCosts[svc] = (svcCosts[svc] || 0) + (parseFloat(row[costCol]) || 0);
            }
            const entries = sortedEntries(svcCosts, 10);
            if (entries.length) createBarChart('chartCosts', entries.map(e => e[0]), entries.map(e => e[1].toFixed(2)), 'Cost ($)', COLORS.success);
        }
    }

    // Data distribution
    const distData = {
        'Recommendations': AZQR_SUMMARY.total_recommendations || 0,
        'Impacted Resources': AZQR_SUMMARY.total_impacted_resources || 0,
        'Inventory': AZQR_SUMMARY.total_inventory || 0,
        'Policy Issues': AZQR_SUMMARY.total_policy_issues || 0,
        'Defender': AZQR_SUMMARY.total_defender_recommendations || 0,
        'Advisor': AZQR_SUMMARY.total_advisor || 0,
    };
    const distEntries = Object.entries(distData).filter(e => e[1] > 0);
    if (distEntries.length) createDoughnutChart('chartDistribution', distEntries.map(e => e[0]), distEntries.map(e => e[1]));
}

function initResourceTypeCharts() {
    const resTypes = getSheetData('ResourceTypes');
    if (!resTypes.length) return;
    const cols = getColumns(resTypes);
    const typeCol = findColumn(cols, 'Type', 'ResourceType', 'Resource Type');
    const countCol = findColumn(cols, 'Count', 'count', 'Total', 'Number');
    if (typeCol) {
        let entries;
        if (countCol) {
            entries = resTypes.map(r => [r[typeCol], parseFloat(r[countCol]) || 1]).sort((a, b) => b[1] - a[1]).slice(0, 12);
        } else {
            entries = resTypes.slice(0, 12).map(r => [r[typeCol], 1]);
        }
        createDoughnutChart('chartResourceTypesDetail', entries.map(e => e[0]), entries.map(e => e[1]));
        createVerticalBarChart('chartResourceTypesBar', entries.map(e => e[0]), entries.map(e => e[1]), 'Resources');
    }
}

function initCostCharts() {
    const costs = getSheetData('Costs');
    if (!costs.length) return;
    const cols = getColumns(costs);
    const svcCol = findColumn(cols, 'ServiceName', 'Service', 'MeterCategory', 'ServiceType');
    const costCol = findColumn(cols, 'Cost', 'Total', 'Amount', 'PreTaxCost', 'CostInBillingCurrency');
    if (svcCol && costCol) {
        const svcCosts = {};
        for (const row of costs) {
            const svc = String(row[svcCol] || 'Other');
            svcCosts[svc] = (svcCosts[svc] || 0) + (parseFloat(row[costCol]) || 0);
        }
        const entries = sortedEntries(svcCosts, 12);
        createVerticalBarChart('chartCostsByService', entries.map(e => e[0]), entries.map(e => parseFloat(e[1].toFixed(2))), 'Cost ($)');
        createDoughnutChart('chartCostsPie', entries.map(e => e[0]), entries.map(e => parseFloat(e[1].toFixed(2))));
    }
}

// ========== AI Chat Panel ==========

const chatState = {
    history: [],
    isOpen: false,
    isLoading: false,
};

function initChat() {
    const panel = document.getElementById('chatPanel');
    const input = document.getElementById('chatInput');
    const sendBtn = document.getElementById('chatSend');
    const messagesDiv = document.getElementById('chatMessages');

    if (!panel || !input) return;

    // Send message
    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // Auto-resize textarea
    input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });

    // Quick suggestions
    document.querySelectorAll('.ai-suggestion-card').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            input.value = btn.dataset.msg;
            sendMessage();
        });
    });

    async function sendMessage() {
        const msg = input.value.trim();
        if (!msg || chatState.isLoading) return;

        // Hide welcome screen
        const welcome = messagesDiv.querySelector('.ai-welcome');
        if (welcome) welcome.remove();

        // Add user message
        appendMessage('user', msg);
        chatState.history.push({ role: 'user', content: msg });
        input.value = '';
        input.style.height = 'auto';

        // Show typing indicator
        chatState.isLoading = true;
        sendBtn.disabled = true;
        const typingEl = showTyping();

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: msg,
                    history: chatState.history.slice(-20),
                }),
            });

            const data = await response.json();
            typingEl.remove();

            if (data.error) {
                appendMessage('assistant', '⚠️ ' + data.error);
            } else {
                appendMessage('assistant', data.reply, true);
                chatState.history.push({ role: 'assistant', content: data.reply });
            }
        } catch (err) {
            typingEl.remove();
            appendMessage('assistant', '⚠️ Failed to connect to AI service. Please try again.');
        }

        chatState.isLoading = false;
        sendBtn.disabled = false;
        input.focus();
    }

    function appendMessage(role, content, isMarkdown = false) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `chat-msg ${role}`;

        const avatar = document.createElement('div');
        avatar.className = 'chat-msg-avatar';
        avatar.innerHTML = role === 'user' ? '<i class="bi bi-person-fill"></i>' : '<i class="bi bi-robot"></i>';

        const bubble = document.createElement('div');
        bubble.className = 'chat-msg-bubble';
        if (isMarkdown && typeof marked !== 'undefined') {
            bubble.innerHTML = marked.parse(content);
        } else {
            bubble.textContent = content;
        }

        msgDiv.appendChild(avatar);
        msgDiv.appendChild(bubble);
        messagesDiv.appendChild(msgDiv);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }

    function showTyping() {
        const typingDiv = document.createElement('div');
        typingDiv.className = 'chat-msg assistant';
        typingDiv.innerHTML = `
            <div class="chat-msg-avatar"><i class="bi bi-robot"></i></div>
            <div class="chat-msg-bubble">
                <div class="chat-typing">
                    <div class="chat-typing-dot"></div>
                    <div class="chat-typing-dot"></div>
                    <div class="chat-typing-dot"></div>
                </div>
            </div>`;
        messagesDiv.appendChild(typingDiv);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
        return typingDiv;
    }
}

// ========== Initialize All ==========

function initTables() {
    const recs = getSheetData('Recommendations');
    const recCols = getColumns(recs);
    const impactCol = findColumn(recCols, 'Impact', 'Severity', 'Category');
    buildTable('tableRecommendations', recs, 'searchRecommendations',
        impactCol ? { selectId: 'filterImpact', column: impactCol } : null);

    const impacted = getSheetData('ImpactedResources');
    const impCols = getColumns(impacted);
    const resTypeCol = findColumn(impCols, 'Type', 'ResourceType', 'Resource Type');
    buildTable('tableImpacted', impacted, 'searchImpacted',
        resTypeCol ? { selectId: 'filterResourceType', column: resTypeCol } : null);

    buildTable('tableResourceTypes', getSheetData('ResourceTypes'), 'searchResourceTypes');

    const inv = getSheetData('Inventory');
    const invCols = getColumns(inv);
    const invTypeCol = findColumn(invCols, 'Type', 'ResourceType', 'Resource Type');
    buildTable('tableInventory', inv, 'searchInventory',
        invTypeCol ? { selectId: 'filterInventoryType', column: invTypeCol } : null);

    buildTable('tablePolicy', getSheetData('Azure Policy'), 'searchPolicy');
    buildTable('tableDefender', getSheetData('DefenderRecommendations'), 'searchDefender');
    buildTable('tableCosts', getSheetData('Costs'), 'searchCosts');
    buildTable('tableAdvisor', getSheetData('Advisor'), 'searchAdvisor');
}

function initExports() {
    setupExport('exportRecommendations', 'Recommendations', 'azqr-recommendations.csv');
    setupExport('exportImpacted', 'ImpactedResources', 'azqr-impacted-resources.csv');
    setupExport('exportInventory', 'Inventory', 'azqr-inventory.csv');
    setupExport('exportPolicy', 'Azure Policy', 'azqr-policy.csv');
    setupExport('exportDefender', 'DefenderRecommendations', 'azqr-defender.csv');
    setupExport('exportCosts', 'Costs', 'azqr-costs.csv');
    setupExport('exportAdvisor', 'Advisor', 'azqr-advisor.csv');
}

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initOverviewCharts();
    initResourceTypeCharts();
    initCostCharts();
    initTables();
    initExports();
    initImpactChips();
    initChat();
});
