/*
  Расчет матричной игры для варианта 25.
  Модель: игрок A максимизирует индекс рентабельности, игрок B минимизирует выигрыш A.
*/

const game = {
  rows: [
    'A1: локальный деплой',
    'A2: облачный API'
  ],
  cols: [
    'B1: стабильный спрос',
    'B2: вирусный рост',
    'B3: регуляторные ограничения'
  ],
  matrix: [
    [12, 24, 9],
    [21, 9, 18]
  ]
};

const reduced = {
  rows: game.rows,
  cols: [game.cols[1], game.cols[2]],
  matrix: [
    [24, 9],
    [9, 18]
  ]
};

const exactSolution = {
  pLocal: 3 / 8,
  pCloud: 5 / 8,
  qStable: 0,
  qViral: 3 / 8,
  qReg: 5 / 8,
  value: 117 / 8
};

function formatNumber(value, digits = 3) {
  const rounded = Number(value.toFixed(digits));
  return rounded.toLocaleString('ru-RU', { maximumFractionDigits: digits });
}

function percent(value) {
  return `${formatNumber(value * 100, 2)} %`;
}

function matrixTable(data) {
  const header = data.cols.map(col => `<th>${col}</th>`).join('');
  const rows = data.matrix.map((row, i) => {
    const cells = row.map(value => `<td>${value}</td>`).join('');
    return `<tr><th class="left">${data.rows[i]}</th>${cells}</tr>`;
  }).join('');

  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th class="left">Стратегии A / сценарии B</th>${header}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function dominanceAnalysis(data) {
  const rowDominance = [];
  const colDominance = [];

  // Для игрока A доминирование строк проверяется по принципу "не меньше во всех столбцах".
  for (let i = 0; i < data.rows.length; i += 1) {
    for (let k = 0; k < data.rows.length; k += 1) {
      if (i === k) continue;
      const weak = data.cols.every((_, j) => data.matrix[i][j] >= data.matrix[k][j]);
      const strict = data.cols.some((_, j) => data.matrix[i][j] > data.matrix[k][j]);
      if (weak && strict) {
        rowDominance.push({ dominator: i, dominated: k });
      }
    }
  }

  // Для игрока B доминирование столбцов проверяется по принципу "не больше во всех строках".
  for (let j = 0; j < data.cols.length; j += 1) {
    for (let k = 0; k < data.cols.length; k += 1) {
      if (j === k) continue;
      const weak = data.rows.every((_, i) => data.matrix[i][j] <= data.matrix[i][k]);
      const strict = data.rows.some((_, i) => data.matrix[i][j] < data.matrix[i][k]);
      if (weak && strict) {
        colDominance.push({ dominator: j, dominated: k });
      }
    }
  }

  return { rowDominance, colDominance };
}

function saddlePoint(data) {
  const rowMinima = data.matrix.map(row => Math.min(...row));
  const maximin = Math.max(...rowMinima);
  const colMaxima = data.cols.map((_, j) => Math.max(...data.matrix.map(row => row[j])));
  const minimax = Math.min(...colMaxima);

  return { rowMinima, maximin, colMaxima, minimax, hasSaddle: maximin === minimax };
}

function solveReduced2x2(data) {
  const [[a, b], [c, d]] = data.matrix;
  const denominator = a - b - c + d;
  const pRow1 = (d - c) / denominator;
  const qCol1 = (d - b) / denominator;
  const value = (a * d - b * c) / denominator;

  return {
    pRow1,
    pRow2: 1 - pRow1,
    qCol1,
    qCol2: 1 - qCol1,
    value
  };
}

function brownRobinson(data, iterations) {
  const rowCount = new Array(data.rows.length).fill(0);
  const colCount = new Array(data.cols.length).fill(0);
  const history = [];

  for (let step = 1; step <= iterations; step += 1) {
    // Игрок A выбирает строку с максимальным накопленным выигрышем против частот B.
    const rowScoresBefore = data.rows.map((_, i) => (
      data.cols.reduce((sum, _col, j) => sum + data.matrix[i][j] * colCount[j], 0)
    ));
    const selectedRow = firstIndexOf(rowScoresBefore, Math.max(...rowScoresBefore));
    rowCount[selectedRow] += 1;

    // Игрок B выбирает столбец с минимальным накопленным выигрышем A против частот A.
    const colScoresBefore = data.cols.map((_, j) => (
      data.rows.reduce((sum, _row, i) => sum + data.matrix[i][j] * rowCount[i], 0)
    ));
    const selectedCol = firstIndexOf(colScoresBefore, Math.min(...colScoresBefore));
    colCount[selectedCol] += 1;

    const rowScoresAfter = data.rows.map((_, i) => (
      data.cols.reduce((sum, _col, j) => sum + data.matrix[i][j] * colCount[j], 0)
    ));
    const colScoresAfter = data.cols.map((_, j) => (
      data.rows.reduce((sum, _row, i) => sum + data.matrix[i][j] * rowCount[i], 0)
    ));

    const lower = Math.min(...colScoresAfter) / step;
    const upper = Math.max(...rowScoresAfter) / step;

    history.push({
      step,
      selectedRow,
      selectedCol,
      rowCount: [...rowCount],
      colCount: [...colCount],
      lower,
      upper,
      estimate: (lower + upper) / 2
    });
  }

  return { rowCount, colCount, history, last: history[history.length - 1] };
}

function firstIndexOf(values, target) {
  const eps = 1e-12;
  return values.findIndex(value => Math.abs(value - target) < eps);
}

function renderInitialMatrix() {
  document.getElementById('matrix-table').innerHTML = matrixTable(game);
  document.getElementById('matrix-explanation').innerHTML = `
    <strong>Обоснование элементов:</strong>
    <ul class="clean">
      <li>A1B1 = 12: локальные серверы дают умеренную рентабельность при стабильном спросе.</li>
      <li>A1B2 = 24: вирусный рост полностью амортизирует арендованное оборудование.</li>
      <li>A1B3 = 9: ограничения снижают нагрузку, но серверы можно использовать в смежных задачах.</li>
      <li>A2B1 = 21: облачный API выгоден при стабильном спросе за счет отсутствия капитальных затрат.</li>
      <li>A2B2 = 9: масштабируемость сохраняется, но счета провайдера обнуляют маржу.</li>
      <li>A2B3 = 18: требуется аудит облачных хранилищ, однако инфраструктурная гибкость сохраняет часть прибыли.</li>
    </ul>`;
}

function renderDominance() {
  const result = dominanceAnalysis(game);
  const rowText = result.rowDominance.length === 0
    ? 'Доминируемых стратегий игрока A нет: локальный деплой лучше при вирусном росте, облачный API лучше при стабильном спросе и ограничениях.'
    : result.rowDominance.map(item => `${game.rows[item.dominator]} доминирует ${game.rows[item.dominated]}`).join('<br>');

  const colText = result.colDominance.map(item => {
    const left = game.matrix.map(row => row[item.dominator]).join('; ');
    const right = game.matrix.map(row => row[item.dominated]).join('; ');
    return `${game.cols[item.dominator]} доминирует ${game.cols[item.dominated]}, так как (${left}) <= (${right}) по всем стратегиям A.`;
  }).join('<br>');

  document.getElementById('dominance-output').innerHTML = `
    <p>${rowText}</p>
    <div class="warning-box">${colText}</div>
    <p>После удаления доминируемого столбца B1 остается матрица:</p>
    ${matrixTable(reduced)}`;
}

function renderSaddle() {
  const full = saddlePoint(game);
  const red = saddlePoint(reduced);

  document.getElementById('saddle-output').innerHTML = `
    <h3>Исходная матрица</h3>
    <p>Минимумы строк: ${full.rowMinima.join(', ')}; maximin = ${full.maximin}.</p>
    <p>Максимумы столбцов: ${full.colMaxima.join(', ')}; minimax = ${full.minimax}.</p>
    <div class="result-box">Так как ${full.maximin} != ${full.minimax}, седловой точки в чистых стратегиях нет.</div>
    <h3>Сокращенная матрица</h3>
    <p>Минимумы строк: ${red.rowMinima.join(', ')}; maximin = ${red.maximin}.</p>
    <p>Максимумы столбцов: ${red.colMaxima.join(', ')}; minimax = ${red.minimax}.</p>
    <div class="result-box">После удаления B1 седловой точки также нет: ${red.maximin} != ${red.minimax}.</div>`;
}

function renderMixed() {
  const sol = solveReduced2x2(reduced);

  document.getElementById('mixed-output').innerHTML = `
    <div class="kpi-grid">
      <div class="kpi"><span class="label">P(A1)</span><span class="value">3/8</span><span>${percent(sol.pRow1)}</span></div>
      <div class="kpi"><span class="label">P(A2)</span><span class="value">5/8</span><span>${percent(sol.pRow2)}</span></div>
      <div class="kpi"><span class="label">Цена игры</span><span class="value">117/8</span><span>${formatNumber(sol.value)}</span></div>
    </div>
    <p class="math">x* = (3/8; 5/8), y* = (0; 3/8; 5/8), V = 117/8 = ${formatNumber(sol.value)}.</p>
    <p>Вероятность стабильного спроса в оптимальной стратегии B равна нулю, потому что этот столбец доминируется регуляторным сценарием.</p>`;
}

function renderGraphText() {
  document.getElementById('graph-output').innerHTML = `
    <p class="math">H1(p) = 12p + 21(1 - p) = 21 - 9p.</p>
    <p class="math">H2(p) = 24p + 9(1 - p) = 9 + 15p.</p>
    <p class="math">H3(p) = 9p + 18(1 - p) = 18 - 9p.</p>
    <p>Так как H3(p) <= H1(p), линия стабильного спроса не влияет на нижнюю огибающую.</p>
    <p class="math">9 + 15p = 18 - 9p => p = 3/8, V = 117/8 = ${formatNumber(exactSolution.value)}.</p>`;
}

function renderSimplex() {
  document.getElementById('simplex-output').innerHTML = `
    <p>Для положительной сокращенной матрицы используется стандартная замена переменных.</p>
    <div class="formula-box math">
      max G = z1 + z2<br>
      24z1 + 9z2 <= 1,<br>
      9z1 + 18z2 <= 1,<br>
      z1, z2 >= 0.
    </div>
    <p>Начальная симплекс-таблица для двойственной задачи:</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Базис</th><th>b</th><th>z1</th><th>z2</th><th>s1</th><th>s2</th></tr></thead>
        <tbody>
          <tr><td>s1</td><td>1</td><td>24</td><td>9</td><td>1</td><td>0</td></tr>
          <tr><td>s2</td><td>1</td><td>9</td><td>18</td><td>0</td><td>1</td></tr>
          <tr><td>Cj - Zj</td><td>0</td><td>1</td><td>1</td><td>0</td><td>0</td></tr>
        </tbody>
      </table>
    </div>
    <p>После двух ведущих преобразований получается оптимальная таблица:</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Базис</th><th>b</th><th>z1</th><th>z2</th><th>s1</th><th>s2</th></tr></thead>
        <tbody>
          <tr><td>z1</td><td>1/39</td><td>1</td><td>0</td><td>2/39</td><td>-1/39</td></tr>
          <tr><td>z2</td><td>5/117</td><td>0</td><td>1</td><td>-1/39</td><td>8/117</td></tr>
          <tr><td>Cj - Zj</td><td>8/117</td><td>0</td><td>0</td><td>-1/39</td><td>-5/117</td></tr>
        </tbody>
      </table>
    </div>
    <div class="result-box math">G* = 8/117, V = 1 / G* = 117/8 = ${formatNumber(exactSolution.value)}.</div>`;
}

function renderComparison(brResult) {
  const last = brResult.last;
  const x = brResult.rowCount.map(count => count / last.step);
  const y = brResult.colCount.map(count => count / last.step);

  document.getElementById('comparison-output').innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Метод</th><th>Стратегия A</th><th>Стратегия B</th><th>Цена игры</th></tr></thead>
        <tbody>
          <tr>
            <td>Графоаналитический</td>
            <td>(3/8; 5/8)</td>
            <td>(0; 3/8; 5/8)</td>
            <td>117/8</td>
          </tr>
          <tr>
            <td>Симплекс-метод</td>
            <td>(3/8; 5/8)</td>
            <td>(0; 3/8; 5/8)</td>
            <td>117/8</td>
          </tr>
          <tr>
            <td>Браун–Робинсон, ${last.step} ит.</td>
            <td>(${formatNumber(x[0], 4)}; ${formatNumber(x[1], 4)})</td>
            <td>(${formatNumber(y[0], 4)}; ${formatNumber(y[1], 4)}; ${formatNumber(y[2], 4)})</td>
            <td>[${formatNumber(last.lower, 4)}; ${formatNumber(last.upper, 4)}]</td>
          </tr>
        </tbody>
      </table>
    </div>`;
}

function drawPayoffGraph() {
  const canvas = document.getElementById('payoff-canvas');
  const ctx = setupCanvas(canvas);
  const width = canvas._logicalWidth;
  const height = canvas._logicalHeight;
  const margin = { left: 70, right: 24, top: 24, bottom: 58 };
  const minY = 6;
  const maxY = 26;

  const xScale = p => margin.left + p * (width - margin.left - margin.right);
  const yScale = y => height - margin.bottom - ((y - minY) / (maxY - minY)) * (height - margin.top - margin.bottom);

  ctx.clearRect(0, 0, width, height);
  drawGrid(ctx, width, height, margin, xScale, yScale, minY, maxY);

  const lines = [
    { label: 'B1: 21 - 9p', color: '#7a8794', fn: p => 21 - 9 * p },
    { label: 'B2: 9 + 15p', color: '#1f5f8b', fn: p => 9 + 15 * p },
    { label: 'B3: 18 - 9p', color: '#b64a2c', fn: p => 18 - 9 * p }
  ];

  lines.forEach(line => drawLine(ctx, xScale, yScale, line.fn, line.color, 3));
  drawEnvelope(ctx, xScale, yScale, lines.map(line => line.fn));

  const pStar = exactSolution.pLocal;
  const vStar = exactSolution.value;
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(xScale(pStar), yScale(vStar), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '15px Arial';
  ctx.fillText('p* = 3/8; V = 117/8', xScale(pStar) + 12, yScale(vStar) - 12);

  ctx.font = '14px Arial';
  lines.forEach((line, index) => {
    ctx.fillStyle = line.color;
    ctx.fillText(line.label, margin.left + 12, margin.top + 22 + index * 22);
  });
}

function drawBrownGraph(history) {
  const canvas = document.getElementById('brown-canvas');
  const ctx = setupCanvas(canvas);
  const width = canvas._logicalWidth;
  const height = canvas._logicalHeight;
  const margin = { left: 70, right: 24, top: 24, bottom: 48 };
  const minY = 8;
  const maxY = 19;
  const maxStep = history.length;

  const xScale = step => margin.left + ((step - 1) / Math.max(1, maxStep - 1)) * (width - margin.left - margin.right);
  const yScale = value => height - margin.bottom - ((value - minY) / (maxY - minY)) * (height - margin.top - margin.bottom);

  ctx.clearRect(0, 0, width, height);
  drawGrid(ctx, width, height, margin, xScale, yScale, minY, maxY, maxStep);
  drawHistoryLine(ctx, history, item => item.lower, xScale, yScale, '#2d7d46');
  drawHistoryLine(ctx, history, item => item.upper, xScale, yScale, '#b64a2c');

  ctx.strokeStyle = '#1f2933';
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(margin.left, yScale(exactSolution.value));
  ctx.lineTo(width - margin.right, yScale(exactSolution.value));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#1f2933';
  ctx.font = '14px Arial';
  ctx.fillText('нижняя оценка', margin.left + 12, margin.top + 20);
  ctx.fillText('верхняя оценка', margin.left + 12, margin.top + 42);
  ctx.fillText('V = 14,625', width - margin.right - 92, yScale(exactSolution.value) - 8);
}

function setupCanvas(canvas) {
  // Логический размер берется из исходных атрибутов, чтобы масштабирование DPI не меняло расчет координат.
  if (!canvas.dataset.logicalWidth) {
    canvas.dataset.logicalWidth = canvas.getAttribute('width');
    canvas.dataset.logicalHeight = canvas.getAttribute('height');
  }
  const ratio = window.devicePixelRatio || 1;
  const cssWidth = Number(canvas.dataset.logicalWidth);
  const cssHeight = Number(canvas.dataset.logicalHeight);
  canvas.style.width = '100%';
  canvas.style.height = 'auto';
  canvas.width = cssWidth * ratio;
  canvas.height = cssHeight * ratio;
  canvas._logicalWidth = cssWidth;
  canvas._logicalHeight = cssHeight;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

function drawGrid(ctx, width, height, margin, xScale, yScale, minY, maxY, maxStep = null) {
  ctx.strokeStyle = '#d6dde5';
  ctx.lineWidth = 1;
  ctx.font = '13px Arial';
  ctx.fillStyle = '#5b6775';

  for (let y = Math.ceil(minY); y <= maxY; y += 2) {
    ctx.beginPath();
    ctx.moveTo(margin.left, yScale(y));
    ctx.lineTo(width - margin.right, yScale(y));
    ctx.stroke();
    ctx.fillText(String(y), 24, yScale(y) + 4);
  }

  const xTicks = maxStep === null ? [0, 0.25, 0.5, 0.75, 1] : [1, Math.round(maxStep / 4), Math.round(maxStep / 2), Math.round(3 * maxStep / 4), maxStep];
  xTicks.forEach(tick => {
    const x = maxStep === null ? xScale(tick) : xScale(tick);
    ctx.beginPath();
    ctx.moveTo(x, margin.top);
    ctx.lineTo(x, height - margin.bottom);
    ctx.stroke();
    ctx.fillText(maxStep === null ? String(tick) : String(tick), x - 10, height - margin.bottom + 24);
  });

  ctx.strokeStyle = '#1f2933';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(margin.left, margin.top);
  ctx.lineTo(margin.left, height - margin.bottom);
  ctx.lineTo(width - margin.right, height - margin.bottom);
  ctx.stroke();
}

function drawLine(ctx, xScale, yScale, fn, color, lineWidth) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let i = 0; i <= 100; i += 1) {
    const p = i / 100;
    const x = xScale(p);
    const y = yScale(fn(p));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawEnvelope(ctx, xScale, yScale, functions) {
  // Нижняя огибающая определяет гарантированный выигрыш игрока A при фиксированном p.
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 5]);
  ctx.beginPath();
  for (let i = 0; i <= 120; i += 1) {
    const p = i / 120;
    const yValue = Math.min(...functions.map(fn => fn(p)));
    const x = xScale(p);
    const y = yScale(yValue);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawHistoryLine(ctx, history, accessor, xScale, yScale, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  history.forEach((item, index) => {
    const x = xScale(item.step);
    const y = yScale(accessor(item));
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function renderBrown() {
  const input = document.getElementById('iterations');
  const iterations = Math.max(8, Math.min(10000, Number(input.value) || 1000));
  input.value = iterations;

  const result = brownRobinson(game, iterations);
  const last = result.last;
  const x = result.rowCount.map(count => count / iterations);
  const y = result.colCount.map(count => count / iterations);

  document.getElementById('brown-summary').innerHTML = `
    <div class="kpi-grid">
      <div class="kpi"><span class="label">Частоты A</span><span class="value">(${formatNumber(x[0], 4)}; ${formatNumber(x[1], 4)})</span></div>
      <div class="kpi"><span class="label">Частоты B</span><span class="value">(${formatNumber(y[0], 4)}; ${formatNumber(y[1], 4)}; ${formatNumber(y[2], 4)})</span></div>
      <div class="kpi"><span class="label">Интервал цены</span><span class="value">[${formatNumber(last.lower, 4)}; ${formatNumber(last.upper, 4)}]</span></div>
    </div>`;

  drawBrownGraph(result.history);
  renderBrownTable(result.history, iterations);
  renderComparison(result);
}

function renderBrownTable(history, iterations) {
  const rowsToShow = history.slice(0, Math.min(12, history.length));
  const last = history[history.length - 1];
  const rows = rowsToShow.map(item => brownRow(item)).join('');
  const separator = iterations > rowsToShow.length ? `<tr><td colspan="8">...</td></tr>${brownRow(last)}` : '';

  document.getElementById('brown-table').innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>k</th><th>A(k)</th><th>B(k)</th><th>m(A1;A2)</th><th>n(B1;B2;B3)</th><th>v-</th><th>v+</th><th>Оценка</th>
          </tr>
        </thead>
        <tbody>${rows}${separator}</tbody>
      </table>
    </div>`;
}

function brownRow(item) {
  return `
    <tr>
      <td>${item.step}</td>
      <td>${game.rows[item.selectedRow].split(':')[0]}</td>
      <td>${game.cols[item.selectedCol].split(':')[0]}</td>
      <td>(${item.rowCount.join('; ')})</td>
      <td>(${item.colCount.join('; ')})</td>
      <td>${formatNumber(item.lower, 4)}</td>
      <td>${formatNumber(item.upper, 4)}</td>
      <td>${formatNumber(item.estimate, 4)}</td>
    </tr>`;
}

function init() {
  renderInitialMatrix();
  renderDominance();
  renderSaddle();
  renderGraphText();
  renderMixed();
  renderSimplex();
  drawPayoffGraph();
  renderBrown();

  document.getElementById('recalculate').addEventListener('click', renderBrown);
  window.addEventListener('resize', () => {
    drawPayoffGraph();
    renderBrown();
  });
}

document.addEventListener('DOMContentLoaded', init);
