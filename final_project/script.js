const isMobile = window.matchMedia('(max-width: 768px)').matches;
const legendLabels = isMobile ? { boxWidth: 12, boxHeight: 12, padding: 8, font: { size: 11 } } : {};

// Age × Gender × Diagnosis chart
// Each age group gets two side-by-side stacked bars:
//   left  = diagnosed (split by gender)
//   right = not diagnosed (split by gender)

 
const AGE_GROUPS = [
  { label: '0–5',   min: 0,  max: 5 },
  { label: '6–10',  min: 6,  max: 10 },
  { label: '11–15', min: 11, max: 15 },
  { label: '16–20', min: 16, max: 20 },
  { label: '21–30', min: 21, max: 30 },
  { label: '31+',   min: 31, max: 200 }
];

const COLORS = {
  femaleYes: '#b033cf',
  maleYes:   '#2f5fd0',
  femaleNo:  '#d4b2dd',
  maleNo:    '#a9bdf0'
};

// Count how many people fall in an age group for a gender + diagnosis combo
function countFor(data, group, gender, diagnosed) {
  return data.filter(row => {
    const age = Number(row.Age);
    return (
      age >= group.min && age <= group.max &&
      row.Gender === gender &&
      row.Disease_Diagnose === (diagnosed ? 'yes' : 'no')
    );
  }).length;
}

function makeDataset(data, label, gender, diagnosed, stack, color) {
  return {
    label,
    stack,                      // datasets with the same stack name sit in one bar
    backgroundColor: color,
    data: AGE_GROUPS.map(g => countFor(data, g, gender, diagnosed))
  };
}

fetch('data.json')
  .then(res => res.json())
  .then(data => {
    const ctx = document.getElementById('ageChart');
    Chart.defaults.font.family = '"Charis SIL", serif'; 

    new Chart(ctx, {
      type: 'bar',
      data: {
        labels: AGE_GROUPS.map(g => g.label),
        datasets: [
          makeDataset(data, 'Female – diagnosed',     'Female', true,  'Diagnosed',     COLORS.femaleYes),
          makeDataset(data, 'Male – diagnosed',       'Male',   true,  'Diagnosed',     COLORS.maleYes),
          makeDataset(data, 'Female – not diagnosed', 'Female', false, 'Not diagnosed', COLORS.femaleNo),
          makeDataset(data, 'Male – not diagnosed',   'Male',   false, 'Not diagnosed', COLORS.maleNo)
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: { display: true, text: 'Celiac diagnosis by age group and gender' },
          legend: { position: 'bottom' }
        },
        scales: {
          x: { stacked: true, title: { display: true, text: 'Age group (years)' } },
          y: { stacked: true, beginAtZero: true, title: { display: true, text: 'Number of patients' } }
        }
      }
    });
  })
  .catch(err => console.error('Could not load data.json', err));


  // Arrow navigation between chart "steps", with Scrollama tracking which one is in view

const steps = Array.from(document.querySelectorAll('.step'));

// Hide the up arrow on the first step and the down arrow on the last
steps.forEach((step, i) => {
  step.querySelector('.arrow--up').disabled = (i === 0);
  step.querySelector('.arrow--down').disabled = (i === steps.length - 1);
});

// Arrow clicks: smooth-scroll to the previous / next step
document.querySelectorAll('.arrow').forEach(btn => {
  btn.addEventListener('click', () => {
    const i = steps.indexOf(btn.closest('.step'));
    const target = btn.classList.contains('arrow--down') ? steps[i + 1] : steps[i - 1];
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

// Scrollama: highlight whichever step is currently in view
const scroller = scrollama();

scroller
  .setup({ step: '.step', offset: 0.5 })
  .onStepEnter(({ element }) => {
    steps.forEach(s => s.classList.remove('is-active'));
    element.classList.add('is-active');
  });

window.addEventListener('resize', scroller.resize);


// Symptom pie chart with a dropdown to switch between the five symptoms

// true  = only patients with Disease_Diagnose "yes"
// false = every patient in the dataset
const ONLY_DIAGNOSED = true;

// The five symptom fields in data.json, with a readable name for the dropdown/title
const SYMPTOMS = {
  Diarrhoea:     'Diarrhea type',
  Abdominal:     'Abdominal symptoms',
  Short_Stature: 'Short stature type',
  Sticky_Stool:  'Sticky stool',
  Weight_loss:   'Weight loss'
};



const SLICE_COLORS = ['#2f5fd0', '#b033cf', '#f2b134', '#5aa469'];

// Tally how many rows have each value for one field, e.g. { yes: 120, no: 30 }
function tally(data, field) {
  const counts = {};
  data.forEach(row => {
    counts[row[field]] = (counts[row[field]] || 0) + 1;
  });
  return counts;
}

// Make labels look nice: "yes" -> "Yes", "fatty" -> "Fatty", "PSS" stays "PSS"
function prettyLabel(text) {
  return text === text.toLowerCase()
    ? text.charAt(0).toUpperCase() + text.slice(1)
    : text;
}

fetch('data.json')
  .then(res => res.json())
  .then(allData => {
    const data = ONLY_DIAGNOSED
      ? allData.filter(row => row.Disease_Diagnose === 'yes')
      : allData;

    const select = document.getElementById('symptomSelect');
    const ctx = document.getElementById('symptomChart');

    // Fill the dropdown
    Object.entries(SYMPTOMS).forEach(([field, name]) => {
      select.add(new Option(name, field));
    });

    function chartInfo(field) {
      const counts = tally(data, field);
      const labels = Object.keys(counts);
      return {
        labels: labels.map(prettyLabel),
        values: labels.map(l => counts[l]),
        title: `${SYMPTOMS[field]} (${ONLY_DIAGNOSED ? 'diagnosed patients' : 'all patients'}, n = ${data.length})`
      };
    }

    const first = chartInfo(select.value);

    const chart = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: first.labels,
        datasets: [{
          data: first.values,
          backgroundColor: SLICE_COLORS,
          borderColor: '#fff',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: { display: true, text: first.title },
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              // Show count and percentage, e.g. "Yes: 1,612 (87.5%)"
              label: item => {
                const total = item.dataset.data.reduce((a, b) => a + b, 0);
                const pct = (item.parsed / total * 100).toFixed(1);
                return `${item.label}: ${item.parsed.toLocaleString()} (${pct}%)`;
              }
            }
          }
        }
      }
    });

    // Update the pie when the dropdown changes
    select.addEventListener('change', () => {
      const info = chartInfo(select.value);
      chart.data.labels = info.labels;
      chart.data.datasets[0].data = info.values;
      chart.options.plugins.title.text = info.title;
      chart.update();
    });
  })
  .catch(err => console.error('Could not load data.json', err));


  // Zoomable circle packing: diagnosed patients -> celiac type -> Marsh stage
// Adapted from the D3 "zoomable circle packing" example, loading data.json

const PACK_SIZE = 928;   // internal drawing size; the SVG scales down to fit its container

// Turn "yes"/"typical" etc. into nicer labels
const capitalize = s => s.charAt(0).toUpperCase() + s.slice(1);
const marshLabel = s => s.replace('marsh type', 'Marsh');   // "marsh type 3a" -> "Marsh 3a"

// Build { name, children: [...] } from the flat patient list
function buildHierarchy(patients) {
  const grouped = d3.rollup(
    patients,
    group => group.length,   // leaf value = number of patients
    d => d.cd_type,          // level 1: celiac type
    d => d.Marsh             // level 2: Marsh stage
  );

  return {
    name: 'Diagnosed patients',
    children: Array.from(grouped, ([type, marshMap]) => ({
      name: capitalize(type),
      children: Array.from(marshMap, ([marsh, count]) => ({
        name: marshLabel(marsh),
        value: count
      }))
    }))
  };
}

function drawCirclePack(data, container) {
  const width = PACK_SIZE;
  const height = PACK_SIZE;

  // Color scale: depth 0 = light mint, deeper = darker blue
  const color = d3.scaleLinear()
    .domain([0, 5])
    .range(['#c7e4cf', 'hsl(286, 19%, 58%)'])
    .interpolate(d3.interpolateHcl);

  // Compute the layout
  const root = d3.pack()
    .size([width, height])
    .padding(3)(
      d3.hierarchy(data)
        .sum(d => d.value)
        .sort((a, b) => b.value - a.value)
    );

  // SVG container
  const svg = d3.create('svg')
    .attr('viewBox', `-${width / 2} -${height / 2} ${width} ${height}`)
    .attr('width', width)
    .attr('height', height)
    .attr('style', `max-width: 100%; height: auto; display: block; background: ${color(0)}; cursor: pointer;`);

  // Circles
  const node = svg.append('g')
    .selectAll('circle')
    .data(root.descendants().slice(1))
    .join('circle')
      .attr('fill', d => d.children ? color(d.depth) : 'white')
      .attr('pointer-events', d => !d.children ? 'none' : null)
      .on('mouseover', function () { d3.select(this).attr('stroke', '#000'); })
      .on('mouseout',  function () { d3.select(this).attr('stroke', null); })
      .on('click', (event, d) => focus !== d && (zoom(event, d), event.stopPropagation()));

  // Text labels (name and patient count)
  const label = svg.append('g')
    .style('font', "16px 'Charis SIL', serif")
    .attr('pointer-events', 'none')
    .attr('aria-hidden', 'true')
    .attr('text-anchor', 'middle')
    .selectAll('text')
    .data(root.descendants())
    .join('text')
      .style('fill-opacity', d => d.parent === root ? 1 : 0)
      .style('display', d => d.parent === root ? 'inline' : 'none')
      .text(d => `${d.data.name} (${d.value.toLocaleString()})`);

  // The SVG shrinks on phones, so grow the label font to keep it readable
  const labelGroup = d3.select(label.node().parentNode);
  function updateLabelFont() {
    const px = container.clientWidth || width;
    const size = Math.max(16, 11 * width / px);
    labelGroup.style('font', `${size}px 'Charis SIL', serif`);
  }
  updateLabelFont();
  window.addEventListener('resize', updateLabelFont);

  // Click the background to zoom back out
  svg.on('click', event => zoom(event, root));

  let focus = root;
  let view;
  zoomTo([focus.x, focus.y, focus.r * 2]);

  function zoomTo(v) {
    const k = width / v[2];
    view = v;
    label.attr('transform', d => `translate(${(d.x - v[0]) * k},${(d.y - v[1]) * k})`);
    node.attr('transform',  d => `translate(${(d.x - v[0]) * k},${(d.y - v[1]) * k})`);
    node.attr('r', d => d.r * k);
  }

  function zoom(event, d) {
    focus = d;

    const transition = svg.transition()
      .duration(event.altKey ? 7500 : 750)
      .tween('zoom', () => {
        const i = d3.interpolateZoom(view, [focus.x, focus.y, focus.r * 2]);
        return t => zoomTo(i(t));
      });

    label
      .filter(function (d) { return d.parent === focus || this.style.display === 'inline'; })
      .transition(transition)
        .style('fill-opacity', d => d.parent === focus ? 1 : 0)
        .on('start', function (d) { if (d.parent === focus) this.style.display = 'inline'; })
        .on('end',   function (d) { if (d.parent !== focus) this.style.display = 'none'; });
  }

  container.appendChild(svg.node());
}

fetch('data.json')
  .then(res => res.json())
  .then(rows => {
    const diagnosed = rows.filter(r => r.Disease_Diagnose === 'yes');
    drawCirclePack(buildHierarchy(diagnosed), document.getElementById('circlePack'));
  })
  .catch(err => console.error('Could not load data.json', err));

// Mobile menu button
const navButton = document.getElementById('nav-button');
const navLinks = document.getElementById('nav-links');

function setMenu(open) {
  navLinks.classList.toggle('is-open', open);
  navButton.setAttribute('aria-expanded', String(open));
}
navButton.addEventListener('click', () => setMenu(!navLinks.classList.contains('is-open')));
navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navLinks.classList.contains('is-open')) {
    setMenu(false);
    navButton.focus();
  }
});


      