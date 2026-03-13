'use client'

import { useState } from 'react'
import { DollarSign, Database } from 'lucide-react'

interface EarningsDataPoint {
  date: string
  total: number
  syx: number
  syh: number
  data_gb: number
}

interface PartnerEarningsChartProps {
  data: EarningsDataPoint[]
}

export default function PartnerEarningsChart({ data }: PartnerEarningsChartProps) {
  const [view, setView] = useState<'earnings' | 'data'>('earnings')

  const totalEarnings = data.reduce((sum, d) => sum + d.total, 0)
  const totalSyx = data.reduce((sum, d) => sum + d.syx, 0)
  const totalSyh = data.reduce((sum, d) => sum + d.syh, 0)
  const totalData = data.reduce((sum, d) => sum + d.data_gb, 0)
  const maxValue = view === 'earnings' ? Math.max(...data.map(d => d.total), 1) : Math.max(...data.map(d => d.data_gb), 1)

  return (
    <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl overflow-hidden">
      <div className="p-4 border-b border-[#2D3B5F]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Performance Trends</h3>
          <div className="flex items-center gap-2">
            <button onClick={() => setView('earnings')} className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${view === 'earnings' ? 'bg-[#0EA5E9] text-white' : 'bg-[#0A0F2C] text-[#64748B]'}`}>Earnings</button>
            <button onClick={() => setView('data')} className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${view === 'data' ? 'bg-[#0EA5E9] text-white' : 'bg-[#0A0F2C] text-[#64748B]'}`}>Data (GB)</button>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-4">
          <div className="p-3 bg-[#0A0F2C] rounded-lg">
            <div className="flex items-center gap-2 mb-1"><DollarSign className="w-4 h-4 text-emerald-400" /><span className="text-[#64748B] text-xs">Total Earnings</span></div>
            <p className="text-white font-bold">${totalEarnings.toFixed(2)}</p>
          </div>
          <div className="p-3 bg-[#0A0F2C] rounded-lg">
            <div className="flex items-center gap-2 mb-1"><span className="w-4 h-4 bg-[#0EA5E9] rounded text-[10px] flex items-center justify-center text-white font-bold">X</span><span className="text-[#64748B] text-xs">SYX</span></div>
            <p className="text-white font-bold">${totalSyx.toFixed(2)}</p>
          </div>
          <div className="p-3 bg-[#0A0F2C] rounded-lg">
            <div className="flex items-center gap-2 mb-1"><span className="w-4 h-4 bg-purple-500 rounded text-[10px] flex items-center justify-center text-white font-bold">H</span><span className="text-[#64748B] text-xs">SYH</span></div>
            <p className="text-white font-bold">${totalSyh.toFixed(2)}</p>
          </div>
          <div className="p-3 bg-[#0A0F2C] rounded-lg">
            <div className="flex items-center gap-2 mb-1"><Database className="w-4 h-4 text-cyan-400" /><span className="text-[#64748B] text-xs">Data Offloaded</span></div>
            <p className="text-white font-bold">{totalData.toFixed(2)} GB</p>
          </div>
        </div>
      </div>
      <div className="p-4">
        {data.length === 0 ? (
          <div className="h-48 flex items-center justify-center"><p className="text-[#64748B]">No data for selected period</p></div>
        ) : (
          <div className="h-48 flex items-end gap-1">
            {data.map((point, idx) => {
              const value = view === 'earnings' ? point.total : point.data_gb
              const height = (value / maxValue) * 100
              return (
                <div key={idx} className="flex-1 flex flex-col items-center group relative">
                  <div className="w-full bg-gradient-to-t from-[#0EA5E9] to-[#0EA5E9]/50 rounded-t hover:from-[#0EA5E9] hover:to-[#0EA5E9]/70" style={{ height: `${Math.max(height, 2)}%` }} />
                  <div className="absolute bottom-full mb-2 hidden group-hover:block z-10">
                    <div className="bg-[#0A0F2C] border border-[#2D3B5F] rounded-lg p-2 text-xs whitespace-nowrap">
                      <p className="text-white font-medium">{new Date(point.date).toLocaleDateString()}</p>
                      {view === 'earnings' ? (
                        <>
                          <p className="text-emerald-400">${point.total.toFixed(2)}</p>
                          <p className="text-[#64748B]">SYX: ${point.syx.toFixed(2)} | SYH: ${point.syh.toFixed(2)}</p>
                        </>
                      ) : (
                        <p className="text-cyan-400">{point.data_gb.toFixed(2)} GB</p>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
