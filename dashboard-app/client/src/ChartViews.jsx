import React from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Area } from 'recharts'

export function KWChart({data}){
  return (
    <div role="img" aria-label="kW trend with state band" tabIndex={0}>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data.map(d=>({time: d.time, kw: d.kw}))}>
          <XAxis dataKey="time" minTickGap={20} />
          <YAxis domain={[0,'dataMax + 1']} />
          <Tooltip />
          <Area dataKey="kw" fill="#e6f7ff" stroke="transparent" />
          <Line type="monotone" dataKey="kw" stroke="#0077cc" dot={false} strokeWidth={2}/>
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CurrentsChart({data}){
  return (
    <div role="img" aria-label="Phase currents chart" tabIndex={0}>
      <ResponsiveContainer width="100%" height={140}>
        <LineChart data={data.map(d=>({t:d.t,ir:d.ir,iy:d.iy,ib:d.ib}))}>
          <XAxis dataKey="t"/> <YAxis/> <Tooltip/>
          <Line dataKey="ir" stroke="#ff6b6b" dot={false} />
          <Line dataKey="iy" stroke="#ffd166" dot={false} />
          <Line dataKey="ib" stroke="#06d6a0" dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function RateChart({rate}){
  return (
    <div role="img" aria-label="Throughput in units per minute" tabIndex={0}>
      <ResponsiveContainer width="100%" height={140}>
        <LineChart data={[{x:1,rate}]}> <YAxis /> <Tooltip/>
          <Line dataKey="rate" stroke="#5c6ac4" dot={false}/>
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function VoltageChart({data}){
  return (
    <div role="img" aria-label="Phase voltages chart" tabIndex={0}>
      <ResponsiveContainer width="100%" height={140}>
        <LineChart data={data.map(d=>({t:d.t,vr:d.vr,vy:d.vy,vb:d.vb}))}>
          <XAxis dataKey="t"/> <YAxis/> <Tooltip/>
          <Line dataKey="vr" stroke="#0077cc" dot={false} />
          <Line dataKey="vy" stroke="#ff6b6b" dot={false} />
          <Line dataKey="vb" stroke="#06d6a0" dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Sparkline({data}){
  return (
    <div role="img" aria-label="Units per minute sparkline" tabIndex={0}>
      <ResponsiveContainer width="100%" height={80}>
        <LineChart data={data}>
          <XAxis dataKey="t" hide />
          <YAxis hide domain={[0,'dataMax + 1']} />
          <Tooltip />
          <Line dataKey="rate" stroke="#8b5cf6" dot={false} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default { KWChart, CurrentsChart, RateChart, VoltageChart, Sparkline }
