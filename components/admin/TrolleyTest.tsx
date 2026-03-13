'use client'

import { useState } from 'react'
import { CheckCircle2, XCircle, AlertCircle, Loader2, RefreshCw, Wifi, Key, DollarSign, Webhook } from 'lucide-react'

export default function TrolleyTest() {
  const [results, setResults] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const runTest = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/payments/test-trolley')
      const data = await res.json()
      setResults(data)
    } catch (err) {
      setResults({ error: 'Failed to run test' })
    } finally {
      setLoading(false)
    }
  }

  const StatusIcon = ({ ok }: { ok: boolean | string }) => {
    if (ok === true || ok === 'success' || ok === 'ready') return <CheckCircle2 className="w-5 h-5 text-[#10F981]" />
    if (ok === 'skipped') return <AlertCircle className="w-5 h-5 text-yellow-400" />
    return <XCircle className="w-5 h-5 text-red-400" />
  }

  return (
    <div className="bg-[#1A1F3A] border border-[#2D3B5F] rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <Wifi className="w-5 h-5 text-[#0EA5E9]" /> Trolley Connection Test
          </h3>
          <p className="text-[#64748B] text-sm">Verify your Trolley API integration</p>
        </div>
        <button
          onClick={runTest}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-[#0EA5E9] text-white rounded-lg hover:bg-[#0EA5E9]/80 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Run Test
        </button>
      </div>

      {results && (
        <div className="space-y-4">
          {/* Overall Status */}
          <div className={`p-4 rounded-lg ${results.overallStatus === 'ready' ? 'bg-[#10F981]/10 border border-[#10F981]/30' : 'bg-red-500/10 border border-red-500/30'}`}>
            <div className="flex items-center gap-3">
              <StatusIcon ok={results.overallStatus === 'ready'} />
              <span className={`font-medium ${results.overallStatus === 'ready' ? 'text-[#10F981]' : 'text-red-400'}`}>
                {results.overallStatus === 'ready' ? 'Trolley Integration Ready!' : 'Configuration Needed'}
              </span>
            </div>
          </div>

          {/* Environment Variables */}
          {results.checks?.envVars && (
            <div className="bg-[#0A0F2C] rounded-lg p-4">
              <h4 className="text-white font-medium mb-3 flex items-center gap-2"><Key className="w-4 h-4" /> Environment Variables</h4>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(results.checks.envVars).map(([key, value]: [string, any]) => (
                  <div key={key} className="flex items-center gap-2">
                    <StatusIcon ok={value === true || (typeof value === 'string' && value !== 'not set')} />
                    <span className="text-[#94A3B8] text-sm">{key}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* API Connection */}
          {results.checks?.apiConnection && (
            <div className="bg-[#0A0F2C] rounded-lg p-4">
              <h4 className="text-white font-medium mb-3 flex items-center gap-2"><DollarSign className="w-4 h-4" /> API Connection</h4>
              <div className="flex items-center gap-2 mb-2">
                <StatusIcon ok={results.checks.apiConnection.status} />
                <span className="text-[#94A3B8]">Status: {results.checks.apiConnection.status}</span>
              </div>
              {results.checks.apiConnection.balances && (
                <div className="mt-2 text-sm">
                  <span className="text-[#64748B]">Account Balances:</span>
                  <pre className="mt-1 p-2 bg-[#1A1F3A] rounded text-[#0EA5E9] text-xs overflow-x-auto">
                    {JSON.stringify(results.checks.apiConnection.balances, null, 2)}
                  </pre>
                </div>
              )}
              {results.checks.apiConnection.error && (
                <div className="mt-2 text-red-400 text-sm">{results.checks.apiConnection.error}</div>
              )}
            </div>
          )}

          {/* Timestamp */}
          <div className="text-[#64748B] text-xs text-right">
            Tested at: {new Date(results.timestamp).toLocaleString()}
          </div>
        </div>
      )}

      {!results && !loading && (
        <div className="text-center py-8 text-[#64748B]">
          Click "Run Test" to verify your Trolley configuration
        </div>
      )}
    </div>
  )
}
