import React, {useEffect, useRef, useState, Suspense, lazy} from 'react'
const KWChart = lazy(() => import('./ChartViews').then(m => ({ default: m.KWChart })))
const CurrentsChart = lazy(() => import('./ChartViews').then(m => ({ default: m.CurrentsChart })))
const RateChart = lazy(() => import('./ChartViews').then(m => ({ default: m.RateChart })))
const VoltageChart = lazy(() => import('./ChartViews').then(m => ({ default: m.VoltageChart })))
const Sparkline = lazy(() => import('./ChartViews').then(m => ({ default: m.Sparkline })))

const WINDOW_SEC = 300 // default visible window (5min)

function toCSV(arr){
  if(!arr.length) return ''
  const keys = Object.keys(arr[0])
  const rows = [keys.join(',')]
  for(const r of arr) rows.push(keys.map(k=>JSON.stringify(r[k] ?? '')).join(','))
  return rows.join('\n')
}

function downloadFile(text, name, type='text/csv'){
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url)
}

function formatTime(ts){ return new Date(ts).toLocaleTimeString() }

export default function App(){
  const [mode, setMode] = useState('replay') // 'live' or 'replay'
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [data, setData] = useState([])
  const [replayLines, setReplayLines] = useState(null)
  const [windowSec, setWindowSec] = useState(WINDOW_SEC)
  const [lastMsgAt, setLastMsgAt] = useState(null)
  const idxRef = useRef(0)
  const tickRef = useRef(null)
  const esRef = useRef(null)

  useEffect(()=>{ // load replay-data when app starts
    // prefer /api/replay-data (Vercel) falling back to /replay-data (local server)
    const fetchPath = window.location.origin.includes('localhost') ? '/replay-data' : '/api/replay-data'
    fetch(fetchPath).then(r=>r.json()).then(arr=>setReplayLines(arr)).catch(()=>{
      // fallback try both
      fetch('/replay-data').then(r=>r.json()).then(arr=>setReplayLines(arr)).catch(()=>setReplayLines([]))
    });
  },[])

  // support file upload for replay
  function handleFile(e){
    const f = e.target.files && e.target.files[0]
    if(!f) return
    f.text().then(txt=>{
      try{
        const arr = txt.trim().split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l))
        // populate an initial window so the UI shows data immediately; then start playback
        const initialWindow = Math.min(arr.length, 120)
        const initSlice = arr.slice(0, initialWindow).map(p => ({...p, _recv: Date.now()}))
        setReplayLines(arr)
        idxRef.current = initialWindow % (arr.length || 1)
        setData(initSlice)
        setLastMsgAt(Date.now())
        // start playing so charts animate immediately after upload
        setPlaying(true)
      }catch(err){ alert('Invalid JSONL file') }
    })
  }

  useEffect(()=>{ // live mode: connect SSE
    if(mode!=='live') return
    if(esRef.current) esRef.current.close()
    const es = new EventSource('/stream')
    es.onmessage = e => { try{ const p=JSON.parse(e.data); p._recv=Date.now(); setData(d=>[...d,p].slice(-5000)); setLastMsgAt(Date.now()); }catch(e){} }
    es.onerror = () => { es.close() }
    esRef.current = es
    return ()=> es.close()
  },[mode])

  useEffect(()=>{ // replay controller
    if(mode!=='replay' || !replayLines) return
    if(playing){
      tickRef.current = setInterval(()=>{
        const p = replayLines[idxRef.current % replayLines.length]
        p._recv = Date.now();
        setData(d=>[...d,p].slice(-5000));
        setLastMsgAt(Date.now());
        idxRef.current = (idxRef.current+1)%replayLines.length;
      }, 1000 / speed)
    } else {
      clearInterval(tickRef.current)
    }
    return ()=> clearInterval(tickRef.current)
  },[playing, speed, mode, replayLines])

  // No-data badge
  const noData = lastMsgAt && (Date.now() - lastMsgAt) > 10000

  // Visible window — prefer received timestamp (_recv) for playback/live so uploaded / replayed files appear as recent
  const now = Date.now()
  const getMs = (p) => (p && p._recv) ? (typeof p._recv === 'number' ? p._recv : new Date(p._recv).getTime()) : new Date(p.ts).getTime()
  const visible = data.filter(d => (now - getMs(d)) <= windowSec * 1000)

  // KPIs
  const windowDurationSec = windowSec
  const totals = {RUN:0,IDLE:0,OFF:0}
  visible.forEach((d, i)=>{
    const prev = visible[i-1]
    const delta = prev ? (getMs(d) - getMs(prev)) / 1000 : 1
    totals[d.state] += Math.max(0, delta)
  })
  const uptimePct = 100* (totals.RUN/ windowDurationSec)
  const idlePct = 100* (totals.IDLE/ windowDurationSec)
  const offPct = 100* (totals.OFF/ windowDurationSec)
  const avgKW = visible.length ? (visible.reduce((s,x)=>s+x.kw,0)/visible.length) : 0
  const energy = visible.length ? (Math.max(...visible.map(x=>x.kwh_total)) - Math.min(...visible.map(x=>x.kwh_total))) : 0
  const pfSamples = visible.filter(x=>x.state!=='OFF').map(x=>x.pf)
  const avgPF = pfSamples.length ? pfSamples.reduce((s,x)=>s+x,0)/pfSamples.length : 0
  const throughput = (()=>{
    if(!visible.length) return 0
    const min = Math.min(...visible.map(x=>x.count_total))
    const max = Math.max(...visible.map(x=>x.count_total))
    const minutes = windowDurationSec/60
    return minutes>0 ? (max - min) / minutes : 0
  })()
  const imbalance = visible.length ? ((Math.max(...visible.map(x=>Math.max(x.ir,x.iy,x.ib))) - Math.min(...visible.map(x=>Math.min(x.ir,x.iy,x.ib)))) / (visible.reduce((s,x)=>s+(x.ir+x.iy+x.ib)/3,0)/visible.length))*100 : 0

  function exportCSV(){ const csv = toCSV(visible); downloadFile(csv, 'visible-window.csv') }

  // --- Insights (3 picks)
  // 1) Peak rolling 15-min average of kw
  function rollingAvg(arr, spanSec){
    const res = []
    for(let i=0;i<arr.length;i++){
      const t = new Date(arr[i].ts).getTime()
      const window = arr.filter(x=> (t - new Date(x.ts).getTime()) <= spanSec*1000)
      if(window.length) res.push({ts: arr[i].ts, avg: window.reduce((s,x)=>s+x.kw,0)/window.length})
    }
    return res
  }
  const roll15 = rollingAvg(data, 15*60)
  const peak15 = roll15.length ? roll15.reduce((m,x)=> x.avg>m.avg?x:m, roll15[0]) : null

  // 2) Idle stretches >= threshold (we relax to >=5min for this 20min sample)
  function findIdleStretches(arr, thresholdSec){
    const stretches = []
    let start = null, prev = null
    for(const p of arr){
      if(p.state==='IDLE'){
        if(!start) start = p.ts
        prev = p.ts
      } else {
        if(start){
          const dur = (new Date(prev) - new Date(start))/1000
          if(dur >= thresholdSec) stretches.push({start, end: prev, durationSec: dur})
          start = null; prev = null
        }
      }
    }
    if(start && prev){ const dur = (new Date(prev) - new Date(start))/1000; if(dur>=thresholdSec) stretches.push({start,end:prev,durationSec:dur}) }
    return stretches
  }
  const idleStretches = findIdleStretches(data, 5*60)

  // 3) Low PF windows <0.8 for >=5min
  function findLowPF(arr, thresholdPF, durationSec){
    const out = []
    let start=null, prev=null
    for(const p of arr){
      if(p.pf < thresholdPF){ if(!start) start=p.ts; prev=p.ts; } else { if(start){ const dur=(new Date(prev)-new Date(start))/1000; if(dur>=durationSec) out.push({start,end:prev,durationSec:dur}); start=null; prev=null } }
    }
    if(start && prev){ const dur=(new Date(prev)-new Date(start))/1000; if(dur>=durationSec) out.push({start,end:prev,durationSec:dur}) }
    return out
  }
  const lowPF = findLowPF(data, 0.8, 5*60)

  // Error boundary to show runtime errors instead of a blank screen
  class ErrorBoundary extends React.Component{
    constructor(props){ super(props); this.state={err:null} }
    static getDerivedStateFromError(error){ return {err:error} }
    componentDidCatch(err, info){ console.error('App render error', err, info) }
    render(){ if(this.state.err) return (<div style={{padding:20,background:'#fff',margin:20,borderRadius:8}}><h2>App failed to load</h2><pre style={{whiteSpace:'pre-wrap'}}>{String(this.state.err)}</pre></div>); return this.props.children }
  }

  return (<ErrorBoundary><div className="app-root">
    <a className="skip-link" href="#main">Skip to main content</a>
    <header className="topbar" role="banner">
      <div className="brand">Device Stream Dashboard</div>
      <div className="controls">
        <label><input type="radio" checked={mode==='replay'} onChange={()=>setMode('replay')}/> Replay</label>
        <label><input type="radio" checked={mode==='live'} onChange={()=>setMode('live')}/> Live SSE</label>
        {mode==='replay' && <>
          <label style={{display:'flex',alignItems:'center',gap:6}}>Window
            <select value={windowSec} onChange={e=>setWindowSec(parseInt(e.target.value,10))}>
              <option value={300}>5min</option>
              <option value={900}>15min</option>
              <option value={1800}>30min</option>
            </select>
          </label>
          <label style={{display:'flex',alignItems:'center',gap:6}}>Load JSONL <input aria-label="Upload JSONL file for replay" type="file" accept=".jsonl,.txt" onChange={handleFile}/></label>
          {replayLines && <small style={{color:'#333',marginLeft:6}}>Loaded {replayLines.length} records</small>}
          <button aria-pressed={playing} title={playing? 'Pause playback' : 'Start playback'} onClick={()=>setPlaying(p=>!p)}>{playing? 'Pause' : 'Play'}</button>
          <label>Speed <input value={speed} step={0.1} onChange={e=>setSpeed(parseFloat(e.target.value)||1)} type="number" min="0.1"/></label>
        </>}
        <button onClick={exportCSV} aria-label="Export visible window as CSV">Export visible CSV</button>
        <span role="status" aria-live="polite" className={`badge ${noData?'bad':''}`}>{noData ? 'No data >10s' : 'Streaming'}</span>
      </div>
    </header>

    <main id="main" role="main">
      <section className="kpi-row" aria-label="Key performance indicators" aria-live="polite">
        <div className="kpi"> <div className="val">{uptimePct.toFixed(1)}%</div><div className="label">Uptime %</div></div>
        <div className="kpi"> <div className="val">{idlePct.toFixed(1)}%</div><div className="label">Idle %</div></div>
        <div className="kpi"> <div className="val">{offPct.toFixed(1)}%</div><div className="label">Off %</div></div>
        <div className="kpi"> <div className="val">{avgKW.toFixed(2)} kW</div><div className="label">Avg kW</div></div>
        <div className="kpi"> <div className="val">{energy.toFixed(3)} kWh</div><div className="label">Energy (window)</div></div>
        <div className="kpi"> <div className="val">{avgPF.toFixed(3)}</div><div className="label">PF (avg)</div></div>
        <div className="kpi"> <div className="val">{throughput.toFixed(2)} /min</div><div className="label">Throughput</div></div>
        <div className="kpi"> <div className="val">{imbalance.toFixed(1)}%</div><div className="label">Phase imbalance</div></div>
      </section>

      <section className="charts" aria-label="Charts area">
        <div className="chart-card">
          <h3>kW trend + state band</h3>
          <Suspense fallback={<div className="chart-fallback">Loading chart…</div>}>
            <KWChart data={visible.map(d=>({time: formatTime(d.ts), kw: d.kw, state: d.state}))} />
          </Suspense>
          <div style={{display:'flex',height:12,marginTop:8,borderRadius:4,overflow:'hidden'}} aria-hidden>
            {visible.map((v,i)=>{
              const color = v.state==='RUN'? '#10b981' : v.state==='IDLE'? '#f59e0b' : '#9ca3af'
              return <div key={i} title={`${formatTime(v.ts)} ${v.state}`} style={{flex:1,background:color}}></div>
            })}
          </div>
        </div>

        <div className="chart-card small">
          <h4>Phase currents (ir,iy,ib)</h4>
          <Suspense fallback={<div className="chart-fallback">Loading small chart…</div>}>
            <CurrentsChart data={visible.map(d=>({t:formatTime(d.ts),ir:d.ir,iy:d.iy,ib:d.ib}))} />
          </Suspense>
        </div>

        <div className="chart-card small">
          <h4>Phase voltages (vr,vy,vb)</h4>
          <Suspense fallback={<div className="chart-fallback">Loading voltages…</div>}>
            <VoltageChart data={visible.map(d=>({t:formatTime(d.ts),vr:d.vr,vy:d.vy,vb:d.vb}))} />
          </Suspense>
        </div>

        <div className="chart-card small">
          <h4>count rate (last 60s)</h4>
          <Suspense fallback={<div className="chart-fallback">Loading rate…</div>}>
            <RateChart rate={(function(){
                const last60 = visible.filter(v => (now - getMs(v)) <= 60000)
                if(last60.length < 2) return 0
                const first = last60[0]
                const last = last60[last60.length-1]
                const dtMin = Math.max(0.001, (getMs(last) - getMs(first))/60000)
                return (last.count_total - first.count_total) / dtMin
            })()} />
          </Suspense>
          <div style={{height:8}}/>
          <div style={{background:'#fff',padding:6,borderRadius:6}}>
            <h5 style={{margin:0,fontSize:12}}>Units/min (sparkline)</h5>
            <Suspense fallback={<div className="chart-fallback">Loading sparkline…</div>}>
              <Sparkline data={(function(){
                // compute per-sample rate points
                const pts = []
                for(let i=1;i<visible.length;i++){
                  const a = visible[i-1], b = visible[i]
                  const dt = (getMs(b) - getMs(a))/1000
                  if(dt<=0) continue
                  const rate = ((b.count_total - a.count_total)/dt)*60
                  pts.push({t: formatTime(b.ts), rate: Math.max(0, rate)})
                }
                // keep last 120 points
                return pts.slice(-120)
              })()} />
            </Suspense>
          </div>
        </div>
      </section>

      <section className="log" aria-label="Recent events and insights">
        <h4>Quick insights</h4>
        <div style={{background:'#fff',padding:12,borderRadius:8,marginBottom:10}}>
          <ul>
            <li><strong>Peak 15-min avg</strong>: {peak15 ? `${peak15.avg.toFixed(2)} kW around ${new Date(peak15.ts).toLocaleTimeString()}` : 'N/A'}</li>
            <li><strong>Idle stretches ≥5min</strong>: {idleStretches.length ? idleStretches.map(s=>`${s.durationSec.toFixed(0)}s from ${new Date(s.start).toLocaleTimeString()} to ${new Date(s.end).toLocaleTimeString()}`).join('; ') : 'None detected'}</li>
            <li><strong>Low PF &lt; 0.8 (≥5min)</strong>: {lowPF.length ? lowPF.map(s=>`${s.durationSec.toFixed(0)}s @ ${new Date(s.start).toLocaleTimeString()}`).join('; ') : 'None detected'}</li>
          </ul>
        </div>
        <h4>Most recent</h4>
        <pre role="log" aria-live="polite">{JSON.stringify(data.slice(-10), null, 2)}</pre>
      </section>
    </main>
  </div></ErrorBoundary>)
}
