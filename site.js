// Dialysis sketch. Blood flows up on the left of the membrane and clean fluid
// flows down on the right. Molecules wander at random and cross only where a
// pore is wide enough, so the pore size decides what is removed.
{
  const $ = id => document.getElementById(id)
  const canvas = $('cell'), ctx = canvas.getContext('2d'), pore = $('pore')
  const KINDS = [
    { r: 2.4, share: .66, jump: 1.5, colour: '#a9c6ff' },  // urea
    { r: 5, share: .22, jump: 1, colour: '#ffffff' },       // mid-size toxins
    { r: 10, share: .12, jump: .55, colour: '#ff7d5c' }     // albumin
  ]
  const PITCH = 44, WALL = 7
  let w, h, left, wall, dots = [], removed = [0, 0, 0], running = false, visible = true, frame = 0
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let paused = still

  const spawn = (kind, y) => ({ kind, x: left + Math.random() * (wall - left - 20), y })
  const pick = () => { const u = Math.random(); return u < KINDS[0].share ? 0 : u < KINDS[0].share + KINDS[1].share ? 1 : 2 }

  const size = () => {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2)
    w = box.width; h = box.height
    canvas.width = w * dpr; canvas.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    wall = w * .5
    left = 0
    dots = Array.from({ length: Math.round((wall - left) * h / 900) }, () => spawn(pick(), Math.random() * h))
  }

  const step = () => {
    const gap = +pore.value
    for (const d of dots) {
      const { r, jump } = KINDS[d.kind], inBlood = d.x < wall
      let x = d.x + (Math.random() - .5) * 3.4 * jump + (inBlood ? .24 * jump : .3)
      d.y += (Math.random() - .5) * 3 * jump + (inBlood ? -.55 : .8)
      const near = WALL / 2 + r
      const offset = Math.abs(((d.y % PITCH) + PITCH) % PITCH - PITCH / 2)
      const fits = offset + r <= gap / 2 + .6
      if (!fits && Math.abs(x - wall) < near) x = inBlood ? wall - near : wall + near
      // Inside a pore the opening guides the molecule through.
      if (fits && inBlood && x > wall - near) x = wall + near
      d.x = Math.max(left + r, x)
      if (inBlood && d.y < -r) d.y = h + r
      if (inBlood && d.y > h + r * 2) d.y = -r
      if (d.x > wall && (d.y > h + r || d.x > w + r)) {
        removed[d.kind]++
        Object.assign(d, spawn(d.kind, h + r))
      }
      if (d.x > wall && d.y < -r) d.y = 0
    }
  }

  const draw = () => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#0f2148'
    ctx.fillRect(wall, 0, w - wall, h)
    const gap = +pore.value
    ctx.fillStyle = '#6f9dff'
    for (let y = -PITCH / 2; y < h + PITCH; y += PITCH) {
      ctx.beginPath(); ctx.roundRect(wall - WALL / 2, y + gap / 2, WALL, PITCH - gap, 3); ctx.fill()
    }
    const fade = Math.max(1, (wall - left) * .45)
    for (const d of dots) {
      const k = KINDS[d.kind]
      ctx.globalAlpha = left ? Math.min(1, Math.max(0, (d.x - left) / fade)) : 1
      ctx.fillStyle = k.colour
      ctx.beginPath(); ctx.arc(d.x, d.y, k.r, 0, 7); ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  const count = () => removed.forEach((n, i) => { $('n' + i).textContent = n })
  const loop = () => {
    if (paused || !visible) { running = false; return }
    step(); draw()
    if (++frame % 15 === 0) count()
    requestAnimationFrame(loop)
  }
  const go = () => { if (!running && !paused && visible) { running = true; requestAnimationFrame(loop) } }

  const tell = () => {
    const gap = +pore.value
    const text = gap < 9 ? 'Tight pores: urea gets out, but larger toxins stay in the blood.'
      : gap < 19 ? 'Medium pores: urea and mid-size toxins get out. Albumin, a protein the body needs, stays.'
      : 'Wide pores: toxins clear fast, but the blood loses albumin too.'
    if ($('tell').textContent !== text) $('tell').textContent = text
  }
  const label = () => { $('play').textContent = paused ? 'Play' : 'Pause' }

  pore.addEventListener('input', () => { 
    // Start the count afresh, without molecules that crossed at the old size.
    dots = dots.map(d => d.x > wall ? spawn(d.kind, Math.random() * h) : d)
    removed = [0, 0, 0]; count(); tell(); if (paused) draw()
  })
  $('play').addEventListener('click', () => { paused = !paused; label(); go() })
  let lastWidth = 0
  const resized = new ResizeObserver(() => {
    if (canvas.clientWidth === lastWidth) return
    lastWidth = canvas.clientWidth
    size()
    for (let i = 0; i < 900; i++) step()
    removed = [0, 0, 0]; count(); draw()
  })
  resized.observe(canvas)
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; go() })
  seen.observe(canvas)
  tell(); label()

  // Atlas map: GDP per tile, or the same tiles divided by population.
  const show = person => {
    $('perTile').classList.toggle('off', person)
    $('perPerson').classList.toggle('off', !person)
    $('perTile').setAttribute('aria-hidden', person)
    $('perPerson').setAttribute('aria-hidden', !person)
    $('showTile').setAttribute('aria-pressed', !person)
    $('showPerson').setAttribute('aria-pressed', person)
  }
  $('mapctl').hidden = false
  $('showTile').addEventListener('click', () => show(false))
  $('showPerson').addEventListener('click', () => show(true))

  // Unrelated protein pairs that each test calls linked, per 100, from the
  // epistasis-gap results table (rows: test; columns: 40, 120, 320 sequences).
  const CALLED = [[56, 69, 75], [6, 5, 6]]
  const TEST = ['The obvious test', 'The tree-aware test']
  const pairs = $('pairs'), chosen = { test: 0, n: 1 }
  // A fixed scatter, so changing a setting adds or removes dots in place.
  const rank = Array.from({ length: 100 }, (_, i) => (i * 37 + 11) % 100)
  pairs.append(...rank.map(() => document.createElement('i')))
  const paint = () => {
    const called = CALLED[chosen.test][chosen.n]
    rank.forEach((place, i) => pairs.children[i].classList.toggle('on', place < called))
    $('labsay').innerHTML = `${TEST[chosen.test]} calls <b class="nb">${called} in 100</b> linked.`
    for (const button of $('labctl').querySelectorAll('button')) {
      const key = button.dataset.test ? 'test' : 'n'
      button.setAttribute('aria-pressed', +button.dataset[key] === chosen[key])
    }
  }
  $('labctl').hidden = false
  $('labsay').setAttribute('aria-live', 'polite')
  $('labctl').addEventListener('click', event => {
    const { test, n } = event.target.dataset
    if (test) chosen.test = +test
    if (n) chosen.n = +n
    paint()
  })
  paint()
}

const projects = document.querySelectorAll('main > .case,main > .dark')
const topics = [[1],[1,2],[2],[3],[4],[4]]
const filters = document.querySelectorAll('.filters button')
filters.forEach((button,index) => button.onclick = () => {
  filters.forEach(b => b.setAttribute('aria-pressed', b === button))
  projects.forEach((project,i) => project.hidden = index !== 0 && !topics[i].includes(index))
})
document.querySelector('#demo').onclick = () => document.querySelector('dialog').showModal()

const overlap = document.querySelector('.overlap')
overlap.onclick = () => {
  const range = document.querySelector('#range')
  range.hidden = !range.hidden
  overlap.setAttribute('aria-pressed', String(!range.hidden))
  overlap.textContent = range.hidden ? 'Highlight overlapping scores' : 'Hide overlapping scores'
}

const gallery = document.querySelector('#gallery')
if (gallery) {
  const photos = [['poster.webp','Presenting the PD app study']]
  const image = gallery.querySelector('img')
  const [prev,next] = gallery.querySelectorAll('.pager button')
  let current = 0
  function displayPhoto(index) {
    current = (index + photos.length) % photos.length
    const [src,description] = photos[current]
    image.src = src
    image.alt = description
    gallery.querySelector('span').textContent = description + ' · ' + (current+1) + ' / ' + photos.length
    prev.hidden = next.hidden = photos.length === 1
  }
  document.querySelector('#expand').onclick = () => { displayPhoto(0); gallery.showModal() }
  prev.onclick = () => displayPhoto(current-1)
  next.onclick = () => displayPhoto(current+1)
  gallery.onkeydown = e => {
    if(e.key === 'ArrowLeft') prev.click()
    if(e.key === 'ArrowRight') next.click()
  }
}

function revealLinkedProject() {
  const project = Array.from(projects).find(item => '#' + item.id === location.hash)
  if (project && project.hidden) {
    filters[0].click()
    project.scrollIntoView()
  }
}
window.addEventListener('hashchange', revealLinkedProject)
