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

  const presets = document.querySelectorAll('[data-gap]')
  const syncGap = () => presets.forEach(b => b.setAttribute('aria-pressed', b.dataset.gap === pore.value))
  presets.forEach(b => b.onclick = () => {
    pore.value = b.dataset.gap
    pore.dispatchEvent(new Event('input'))
  })
  pore.addEventListener('input', syncGap)
  syncGap()
  $('reset').onclick = () => {
    size()
    presets[1].click()
    draw()
  }

  // Unrelated protein pairs that each test calls linked, per 100, from the
  // epistasis-gap results table (rows: test; columns: 40, 120, 320 sequences).
  const CALLED = [[56, 69, 75], [6, 5, 6]]
  const TEST = ['The obvious test', 'The tree-aware test']
  const pairs = $('pairs'), chosen = { test: 0, n: 1 }
  // A fixed scatter, so changing a setting adds or removes dots in place.
  const rank = Array.from({ length: 100 }, (_, i) => (i * 37 + 11) % 100)
  pairs.append(...rank.map((_,i) => { const dot = document.createElement('i'); dot.style.transitionDelay = (i%20)*10+'ms'; return dot }))
  const paint = () => {
    const called = CALLED[chosen.test][chosen.n]
    rank.forEach((place, i) => pairs.children[i].classList.toggle('on', place < called))
    $('labsay').innerHTML = `${TEST[chosen.test]} calls <b class="nb">${called} in 100</b> linked.`
    $('ratio').textContent = chosen.test ? "Near the 5% chance rate" : Math.round(called/5)+"× the 5% chance rate"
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
const one = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function filter(index) {
  filters.forEach((b,i) => b.setAttribute('aria-pressed', i === index))
  projects.forEach((project,i) => {
    project.hidden = !!index && !topics[i].includes(index)
    project.classList.remove('adjacent')
  })
  const visible = [...projects].filter(p => !p.hidden)
  visible.forEach((p,i) => p.classList.toggle('adjacent', i>0 && !p.matches('.dark') && !visible[i-1].matches('.dark')))
  one('#total').textContent = visible.length+' of '+projects.length
  track()
}
filters.forEach((button,index) => button.onclick = () => {
  if (!reduced.matches && document.startViewTransition) document.startViewTransition(() => filter(index))
  else filter(index)
})
function revealLinkedProject() {
  const project = [...projects].find(item => item.id && '#'+item.id === location.hash)
  if (project?.hidden) {
    filter(0)
    project.scrollIntoView()
  }
}
window.addEventListener('hashchange', revealLinkedProject)
all('a[href^="#"]').forEach(a => a.addEventListener('click', () => {
  if(document.getElementById(a.hash.slice(1))?.hidden) filter(0)
}))

const modal = one('#dialysisDialog')
one('#demo').onclick = () => modal.showModal()
modal.addEventListener('click', e => {
  const r = modal.getBoundingClientRect()
  if (e.target === modal && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) modal.close()
})

const score = one('#pdScore'), chart = one('.tube')
score.oninput = () => {
  const n = +score.value
  const a = n >= 8 && n <= 30.3, b = n >= 24 && n <= 40.3
  chart.style.setProperty('--score',n*2+'%')
  one('#score').textContent = n.toFixed(1)+'%'
  one('#range').textContent = a && b ? 'Within both ranges. The score alone cannot distinguish the groups.'
    : a ? 'Within the range of the 113 bags from asymptomatic visits only.'
    : b ? 'Within the range of the four other bags only.' : 'Outside both observed ranges.'
}
function pointScore(e) {
  const r = chart.getBoundingClientRect()
  score.value = 50*(e.clientX-r.left)/r.width
  score.oninput()
}
chart.onpointerdown = e => { chart.setPointerCapture(e.pointerId); pointScore(e) }
chart.onpointermove = e => { if(chart.hasPointerCapture(e.pointerId)) pointScore(e) }
score.oninput()

function choose(selector, action) {
  const buttons = all(selector+' button')
  buttons.forEach((b,i) => b.onclick = () => {
    buttons.forEach(other => other.setAttribute('aria-pressed',other === b))
    action(i)
  })
  buttons[0].click()
}
// Ensembl 1000GENOMES:phase_3 pooled AFR, independent of the five displayed panels.
const variants = [
  ['rs73885319',25.9,'0.3865','Local selection'],
  ['rs71785313',12.9,'0.0512','Local selection'],
  ['rs1050828',13.5,'0.1099','Local selection'],
  ['rs334',10,'0.0020','Balancing selection'],
  ['rs2814778',96.4,'0.0000','Near fixation'],
  ['rs145946881',1.3,'0.0812','Local selection']
]
const matrix = one('.mx')
const afr = document.createElement('th')
afr.textContent = 'AFR (%)'
afr.scope = 'col'
matrix.tHead.rows[0].append(afr)
all('.mx tbody tr').forEach((row,i) => {
  const [rs,freq,fst,regime] = variants[i]
  const cell = row.insertCell()
  cell.innerHTML = '<i></i><span>'+freq.toFixed(1)+'</span>'
  cell.style.setProperty('--v', Math.sqrt(freq/100))
  const th = row.cells[0], button = document.createElement('button')
  button.className = 'locus-btn'
  button.append(...th.childNodes)
  th.append(button)
  row.onclick = () => {
    all('.locus-btn').forEach(b => b.setAttribute('aria-pressed',b === button))
    const ratio = (+fst/0.008).toFixed(1)
    one('#locus').textContent = rs+' · '+regime+' hypothesis. Maximum FST '+fst+' ('+ratio+'× benchmark).'+
      (i<2 ? ' Under Hardy–Weinberg assumptions, estimated shares with two APOL1 risk copies range from 28.0% in the Nigerian samples to 2.1% in the Kenyan sample. These are genotype estimates, not disease rates.' : '')
  }
})
choose('#genCtl', pooled => {
  for (const row of matrix.rows) Array.from(row.cells).forEach((c,i) => c.hidden = i>0 && (pooled ? i!==6 : i===6))
  matrix.classList.toggle('pooled', !!pooled)
  one('#poolNote').textContent = pooled ? '1000 Genomes Phase 3 AFR includes diaspora samples beyond these five populations. Choose a variant below.' : 'Select a variant to explore population differences.'
})
one('.locus-btn').click()

const split = one('#mapSplit')
const modes = all('#mapctl button')
split.oninput = () => {
  const n = +split.value
  one('.lay').style.setProperty('--split',n+'%')
  one('#perTile').setAttribute('aria-hidden',n===0)
  one('#perPerson').setAttribute('aria-hidden',n===100)
  one('.tileTag').hidden = n<35
  one('.personTag').hidden = n>65
  split.setAttribute('aria-valuetext', n+'% GDP per tile, '+(100-n)+'% per person')
  modes.forEach((b,i)=>b.setAttribute('aria-pressed',i===(n===100?0:n===0?2:1)))
}
modes.forEach((b,i) => b.onclick = () => { split.value = [100,50,0][i]; split.oninput() })
split.oninput()
for (const [label,n,color] of [['Unchanged',1684,'#9bb8ee'],['Accepted',415,'#51d8ba'],['Refused',32,'#ff876b'],['Held',8,'#ffda74']]) {
  const segment = document.createElement('i'), item = document.createElement('li')
  segment.style.flexGrow = n
  segment.style.background = color
  item.style.setProperty('--key',color)
  item.textContent = label+' '+n.toLocaleString('en-US')
  one('.audit').append(segment)
  one('#counts').append(item)
}

// BCE years decrease with time. Each layer can occupy any year in its interval.
const layers = [[1611,1611],[1586,1586],[1555,1562],[1550,1550],[1538,1538]]
const axis = year => (1630-year)/120*100+'%'
function dateLayers() {
  const c = one('#carbon').selectedIndex, k = one('#king').selectedIndex
  const [low,high] = [[1510,1610],[1600,1627],[1510,1630]][c]
  const limit = Math.min(high,[1569,1538,1630][k])
  const possible = layers.map(([a,b]) => Math.max(a,low)<=Math.min(b,limit))
  const count = possible.filter(Boolean).length
  const plot = one('.thera')
  plot.style.setProperty('--start',axis(Math.max(low,limit)))
  plot.style.setProperty('--end',axis(Math.min(low,limit)))
  plot.classList.toggle('conflict',!count)
  plot.classList.toggle('unique',count===1)
  all('.thera li').forEach((row,i) => {
    const [a,b] = layers[i], dot = row.querySelector('i')
    dot.style.left = axis((a+b)/2)
    dot.style.width = (b-a)/120*100+'%'
    row.classList.toggle('in', possible[i])
    row.querySelector('em').textContent = !count ? 'Conflict' : !possible[i] ? 'Ruled out' : count===1 ? 'Required' : 'Possible'
  })
  const verdict = !count ? 'Contradiction. The date windows cannot overlap. Hatching marks the gap.'
    : count===1 ? 'Proved within this model only. '+(possible[0] ? '1611' : 'About 1538')+' BCE is the sole surviving layer.'
    : 'Undecided. '+count+' layers remain possible.'
  one('#verdict').textContent = ['2023 · 1610–1510 BCE. ','2006 · 1627–1600 BCE. ','No radiocarbon limit. '][c]+verdict+
    (!c && k===2 ? ' The 1611 exclusion depends on a single year and is fragile.' : '')
}
one('#carbon').onchange = one('#king').onchange = dateLayers
dateLayers()
choose('#unsettledSample', index => all('#unsettledSample article').forEach((a,i) => a.hidden = i!==index))

const links = all('nav a')
function track() {
  const max = document.documentElement.scrollHeight-innerHeight
  one('#progress').style.transform = 'scaleX('+Math.min(1,scrollY/Math.max(max,1))+')'
  const active = scrollY >= max-2 ? links.at(-1) : links.filter(a => one(a.hash).getBoundingClientRect().top<=125).pop()
  links.forEach(a => {
    if(a===active) a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  })
}
window.addEventListener('scroll',track,{passive:true})
window.addEventListener('resize',track)
window.addEventListener('load',track)
filter(0)
one('#copyMail').onclick = async () => {
  const status = one('.copy-wrap span'), email = one('.mail')
  try {
    await navigator.clipboard.writeText(email.textContent.trim())
    status.textContent = 'Copied'
  } catch {
    const range = document.createRange()
    range.selectNodeContents(email)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    status.textContent = 'Email selected. Use Copy.'
  }
}
